// 캐시 통계 동의(12-12): 홈에서 한 번 묻기, 거절·수락 저장, 설정에서 바꾸기, 보낼 내용 보기, 서버 관리 화면 '캐시' 탭
import { createRequire } from "node:module";
import http from "node:http"; import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { build } from "/opt/npm-tools/node_modules/esbuild/lib/main.js";
const req = createRequire("/opt/npm-tools/node_modules/"), { chromium } = req("playwright"), { createHub } = createRequire(import.meta.url)("../../server/dusk-hub/hub.cjs");
const shots = process.env.SHOTS || os.tmpdir(), alias = { fflate: process.cwd() + "/src/vendor/fflate.js" };
const common = { bundle: true, write: false, format: "iife", platform: "browser", logLevel: "error", define: { __VERSION__: '"test"', __CHANGELOG__: '""' }, alias };
const r = await build({ ...common, entryPoints: ["tests/e2e/app.entry.js"] }), hubJs = await build({ ...common, globalName: "HubLib", stdin: { contents: 'export { createHub } from "./src/data/hub.js"; export { cacheStats } from "./src/engine/cachestats.js";', resolveDir: process.cwd() } });
const out = [], ok = (n, c, x = "") => { out.push(!!c); console.log((c ? "✔ " : "✘ ") + n + (c ? "" : "  → " + x)); };
const browser = await chromium.launch();
for (const [tag, viewport] of [["PC", { width: 1280, height: 800 }], ["모바일", { width: 390, height: 844 }]]) {
  const page = await (await browser.newContext({ viewport })).newPage(); page.setDefaultTimeout(6000); const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.setContent("<!doctype html><body style='margin:0'></body>"); await page.addScriptTag({ content: r.outputFiles[0].text }); await page.addScriptTag({ content: hubJs.outputFiles[0].text });
  await page.evaluate(() => window.bootApp({ "rbm:seenVersion:v1": "9.9.9", "rbm:ui:v1": JSON.stringify({ promptIntroDone: true, tourDone: true, tourVer: 99, simpleNoticeDone: true }) }, { memory: true, host: true })); await page.waitForTimeout(900);
  await page.evaluate(async () => { const m = window.M = new Map([["dusk.hub.url", "https://hub.test"]]); __app.ctx.hub = HubLib.createHub({ pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => void m.set(k, v) } }, { version: "t" });
    globalThis.__duskCacheStats = () => HubLib.cacheStats([{ mv: "1.3.28", model: "gemini-4-pro", route: "openrouter", n: 5, gap: 6e4, input: 9000, cached: 8000, vd: "ok" }]); });
  const home = async () => { await page.evaluate(async () => { await __app.ctx.go("settings"); await __app.ctx.go("home"); }); await page.waitForTimeout(500); };
  const card = page.locator("#rb-cache-consent"); await home();
  ok(`[${tag}] 홈에서 묻고 버그 찾기에 도움 된다고 알림`, (await card.count()) === 1 && /버그를 찾는 데/.test(await card.innerText()), String(await card.count()));
  const bw = await card.evaluate((e) => [e.scrollWidth, e.clientWidth]); ok(`[${tag}] 카드가 옆으로 넘치지 않음`, bw[0] <= bw[1] + 1, bw.join("/"));
  await page.screenshot({ path: path.join(shots, `consent-${tag}.png`) });
  await card.getByText("보낼 내용 보기").click(); const pre = page.locator(".rb-dialog pre"); ok(`[${tag}] 보낼 내용 보기`, /"gemini-4"/.test(await pre.innerText())); await page.locator(".rb-dialog").getByText("닫기").click();
  ok(`[${tag}] 보기만 해선 켜지지 않음`, await page.evaluate(() => !M.get("dusk.hub.cacheStats")));
  await card.getByText("보내지 않을게요").click(); await page.waitForTimeout(300); ok(`[${tag}] 거절 저장`, await page.evaluate(() => M.get("dusk.hub.cacheStats") === "off")); await home(); ok(`[${tag}] 다시 묻지 않음`, (await card.count()) === 0);
  await page.evaluate(() => __app.ctx.go("settings")); await page.waitForTimeout(500); const row = page.locator(".rb-set-cachestats"); await row.scrollIntoViewIfNeeded();
  ok(`[${tag}] 간단 모드 설정에 있음`, await row.isVisible()); await page.screenshot({ path: path.join(shots, `setting-${tag}.png`) });
  await row.getByText("보내기", { exact: true }).click(); await page.waitForTimeout(200); ok(`[${tag}] 설정에서 켜짐`, await page.evaluate(() => M.get("dusk.hub.cacheStats") === "on" && !!M.get("dusk.hub.cacheId")));
  await row.getByText("보내지 않기", { exact: true }).click(); await page.waitForTimeout(200); ok(`[${tag}] 설정에서 꺼지고 ID 지움`, await page.evaluate(() => M.get("dusk.hub.cacheStats") === "off" && !M.get("dusk.hub.cacheId")));
  // 12-13 예전에 숫자만 동의한 사람: 늘어난 항목(자세한 항목 + 깨진 모양)을 한 카드로 한 번 묻는다
  await page.evaluate(() => { M.set("dusk.hub.cacheStats", "on"); M.set("dusk.hub.cacheShape", ""); M.set("dusk.hub.cacheMore", ""); globalThis.__duskCacheShapes = () => [{ mv: "1.4.1", k: "front.user.shorter.text.step.c400", n: 2 }]; }); await home(); const sc = page.locator("#rb-cache-more");
  ok(`[${tag}] 이미 켠 사람에게 늘어난 항목을 한 카드로 물음`, (await sc.count()) === 1 && /깨진 모양/.test(await sc.innerText()) && /켜져 있었는지/.test(await sc.innerText()) && (await card.count()) === 0); const sw = await sc.evaluate((e) => [e.scrollWidth, e.clientWidth]); ok(`[${tag}] 새 카드가 넘치지 않음`, sw[0] <= sw[1] + 1, sw.join("/")); await sc.screenshot({ path: path.join(shots, `shape-${tag}.png`) });
  await sc.getByText("지금처럼 보낼게요").click(); await page.waitForTimeout(300); ok(`[${tag}] 숫자만 저장하고 통계는 켜진 채`, await page.evaluate(() => M.get("dusk.hub.cacheShape") === "off" && M.get("dusk.hub.cacheMore") === "off" && M.get("dusk.hub.cacheStats") === "on")); await home(); ok(`[${tag}] 모양도 다시 묻지 않음`, (await sc.count()) === 0);
  await page.evaluate(() => { M.set("dusk.hub.cacheMore", ""); M.set("dusk.hub.cacheShape", "on"); }); await home(); ok(`[${tag}] 모양에 이미 답한 사람에겐 새 항목만`, (await sc.count()) === 1 && !/깨진 모양/.test(await sc.innerText()));
  await sc.getByText("보낼게요", { exact: true }).click(); await page.waitForTimeout(300); ok(`[${tag}] 동의 저장`, await page.evaluate(() => M.get("dusk.hub.cacheMore") === "on" && M.get("dusk.hub.cacheMoreAt") === "1" && M.get("dusk.hub.cacheShape") === "on")); await home(); ok(`[${tag}] 새 항목도 다시 묻지 않음`, (await sc.count()) === 0);
  await page.evaluate(() => { globalThis.__duskCacheCauses = () => [{ mv: "1.4.5", model: "gemini-4", route: "vertex", k: "loremod.on.cont.front.ok.on", n: 2 }]; M.set("dusk.hub.cacheWhy", ""); }); await home(); ok(`[${tag}] 다 답한 사람에겐 깨진 원인만 물음`, (await sc.count()) === 1 && /정규식/.test(await sc.innerText()) && !/켜져 있었는지, 적중률/.test(await sc.innerText()), await sc.innerText().catch(() => "없음"));
  { const w = await sc.evaluate((e) => [e.scrollWidth, e.clientWidth]); ok(`[${tag}] 원인 카드가 넘치지 않음`, w[0] <= w[1] + 1, w.join("/")); await sc.screenshot({ path: path.join(shots, `why-${tag}.png`) }); }
  await sc.getByText("보낼 내용 보기").click(); ok(`[${tag}] 원인도 미리보기에 보임`, /loremod\.on/.test(await pre.innerText())); await page.locator(".rb-dialog").getByText("닫기").click();
  await sc.getByText("보낼게요", { exact: true }).click(); await page.waitForTimeout(300); ok(`[${tag}] 원인 동의 저장`, await page.evaluate(() => M.get("dusk.hub.cacheWhy") === "on")); await home(); ok(`[${tag}] 원인도 다시 묻지 않음`, (await sc.count()) === 0);
  // 12-14 깨진 순간의 정보: 통계에 다 답한 사람에게 따로 한 번, 글만 뺄 수 있음
  await page.evaluate(() => { globalThis.__duskCacheBreaks = () => [{ at: 5, mv: "1.4.8", route: "other", diag: { pct: 3 }, shape: { out: ["u12m"] }, names: { mods: ["모듈1"] }, text: { same: "", was: "옛 글", now: "새 글" } }]; }); await home(); const bc = page.locator("#rb-cache-break");
  ok(`[${tag}] 깨진 순간의 정보를 따로 물음`, (await bc.count()) === 1 && /대화, 프롬프트, 로어북, 기억 내용이 그대로/.test(await bc.innerText())); { const w = await bc.evaluate((e) => [e.scrollWidth, e.clientWidth]); ok(`[${tag}] 깨짐 카드가 넘치지 않음`, w[0] <= w[1] + 1, w.join("/")); await bc.screenshot({ path: path.join(shots, `break-${tag}.png`) }); }
  await bc.getByText("보낼 내용 보기").click(); ok(`[${tag}] 깨짐 정보 미리보기에 글이 그대로 보임`, /새 글/.test(await pre.innerText()) && /모듈1/.test(await pre.innerText())); await page.locator(".rb-dialog").getByText("닫기").click(); ok(`[${tag}] 보기만 해선 안 켜짐`, await page.evaluate(() => !M.get("dusk.hub.cacheBreak")));
  await bc.getByText("글은 빼고 보낼게요").click(); await page.waitForTimeout(300); ok(`[${tag}] 글 빼고 저장`, await page.evaluate(() => M.get("dusk.hub.cacheBreak") === "notext")); await home(); ok(`[${tag}] 깨짐 정보도 다시 묻지 않음`, (await bc.count()) === 0);
  await page.evaluate(() => __app.ctx.go("settings")); await page.waitForTimeout(500); { const br = page.locator(".rb-set-cachebreak"); await br.scrollIntoViewIfNeeded(); await page.screenshot({ path: path.join(shots, `break-set-${tag}.png`) }); await br.getByText("보내지 않기", { exact: true }).click(); await page.waitForTimeout(300); ok(`[${tag}] 설정에서 깨짐 정보 끔`, await page.evaluate(() => M.get("dusk.hub.cacheBreak") === "off" && !M.get("dusk.hub.cacheBreakId") && M.get("dusk.hub.cacheStats") === "on")); }
  ok(`[${tag}] 페이지 오류 없음`, !errs.length, errs.join(" | ")); await page.close();
}
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hube-")), hub = createHub({ adminToken: "test-token-1234567890", readToken: "", dataDir: dir, repo: "o/r", githubToken: "", webhookSecret: "", discordWebhook: "", publicUrl: "", trustProxy: false, pollMinutes: 0 });
  const srv = http.createServer((q, s) => hub.handle(q, s)); await new Promise((f) => srv.listen(0, "127.0.0.1", f)); const base = `http://127.0.0.1:${srv.address().port}`;
  hub.onCacheStats({ s: 1, id: "cache-id-0001", to: Date.now(), rows: [{ mv: "1.3.28", model: "gemini-4", route: "openrouter", t: 12, i: 9e5, c: 6e5, w: { t: 9, i: 7e5, c: 6e5, m: 2 }, v: { gen4tail: 2 }, r: { t: 3, i: 2e5, c: 1.8e5 }, d: 1, u: 1, x: { f: { append: [7, 1], off: [2, 1] }, b: [2, 1, 2, 4], y: { plugin: 1 }, p: [8, 6e5, 5.4e5, 3e5, 1], e: { first: [2, 2], long: [1, 1] }, z: { head: [1, 1], fallback: [1, 0] } } }], shapes: [{ mv: "1.4.1", k: "front.user.shorter.text.step.c400", n: 2 }, { mv: "99.0.0+99.0.0", k: "tail.system.edited.tag.step.c150", n: 1 }], causes: [{ mv: "1.4.5+0.1.3", model: "gemini-4", route: "vertex", k: "loremod.on.cont.front.ok.on", n: 3 }, { mv: "1.4.5+0.1.3", model: "gemini-4", route: "other", k: "cut.off.cont.front.late.on", n: 1 }] });
  hub.onCacheBreaks({ s: 1, id: "break-id-0001", items: [{ at: Date.now(), mv: "1.4.8+0.1.6", core: "2.4.37", route: "other", diag: { model: "gemini-4-argon", pct: 3, cause: "dusk.on.cont.mid.ok.on" }, shape: { out: ["a366m=", "u1200"] }, names: { mods: ["<img src=x onerror=alert(1)>"], plugins: ["유미 1.2"] }, text: { same: "앞", was: "<b>옛 글</b>", now: "새 글" } }] });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage(), errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.request.post(base + "/login", { form: { token: "test-token-1234567890" } }); await page.goto(base + "/#tab-cache"); await page.waitForSelector("table"); const t = await page.locator("#main").innerText();
  ok("[허브] 캐시 탭 표", /v1\.3\.28/.test(t) && /86%/.test(t) && /2\/9/.test(t) && /직전 요청과 안 이어짐 2/.test(t), t.slice(0, 400)); ok("[허브] 페이지 오류 없음", !errs.length, errs.join(" | "));
  ok("[허브] 자세한 항목", /이어붙이기 1\/7/.test(t) && /90% → 50%/.test(t) && /첫 두 턴 2\/2/.test(t) && /첫 대화가 바뀜 1\/1/.test(t) && /2 \/ 1 \/ 2 \/ 4/.test(t) && /플러그인 1/.test(t), t.slice(0, 1500));
  ok("[허브] 캐시를 깬 원인 표", /캐시를 깬 원인/i.test(t) && /모듈 로어북\s+3\s+75%\s+1/.test(t) && /리스가 옛 대화를 자름/.test(t), t.slice(0, 1500));
  ok("[허브] 깨진 모양 표", /끝쪽 · system · 고쳐짐/.test(t) && /고치기 전 버전에서 온 모양 1개/.test(t) && !/맨 앞 · 내 말 · 짧아짐/.test(t), t.slice(-300));
  await page.getByText("고치기 전 버전에서 온 모양 1개").click(); ok("[허브] 옛 버전 모양은 펼치면 보임", /맨 앞 · 내 말 · 짧아짐/.test(await page.locator("#main").innerText()));
  await page.getByText("#1 · v1.4.8+0.1.6").click(); ok("[허브] 깨진 순간의 정보: 펼쳐 보기·받은 글은 글자로만", /<b>옛 글<\/b>/.test(await page.locator("#main").innerText()) && (await page.locator("#main img").count()) === 0);
  await page.screenshot({ path: path.join(shots, "hub-cache.png"), fullPage: true }); await page.close(); srv.close(); hub.store.flush(); fs.rmSync(dir, { recursive: true, force: true });
}
await browser.close(); process.exit(out.every(Boolean) ? 0 : 1);
