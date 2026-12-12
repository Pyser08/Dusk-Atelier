// 12-12 새 기능 화면: 설정 › 목표·전개의 스위치 6개(기본 켜짐) · 세계 탭 여파·일과 보기·지우기. OUT=폴더면 스크린샷
import { createRequire } from "node:module";
import { build } from "/opt/npm-tools/node_modules/esbuild/lib/main.js";
const { chromium } = createRequire("/opt/npm-tools/node_modules/")("playwright");
const OUT = process.env.OUT || "";
const r = await build({ entryPoints: ["tests/e2e/app.entry.js"], bundle: true, write: false, format: "iife", platform: "browser", logLevel: "error", define: { __VERSION__: '"test"', __CHANGELOG__: '""' }, alias: { fflate: process.cwd() + "/src/vendor/fflate.js" }, loader: { ".json": "json" } });
const browser = await chromium.launch(); let bad = 0; const ok = (n, c, x = "") => { if (!c) bad++; console.log(`${c ? "✔" : "✘"} ${n}${c ? "" : `  → ${x}`}`); };
for (const [tag, vp] of [["PC", { width: 1280, height: 900 }], ["모바일", { width: 390, height: 844 }]]) {
  const page = await (await browser.newContext({ viewport: vp })).newPage(), errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.setContent("<!doctype html><body style='margin:0'></body>"); await page.addScriptTag({ content: r.outputFiles[0].text });
  await page.evaluate(() => window.bootApp({ "rbm:seenVersion:v1": "9.9.9", "rbm:ui:v1": JSON.stringify({ promptIntroDone: true, tourDone: true, tourVer: 99, uiMode: "advanced" }) }, { memory: true, story: true, host: true })); await page.waitForTimeout(400);
  await page.evaluate(async () => { const L = window.__testLib, w = L.createBlankPerson(L.createEmptyWikiScope({ characterId: "c1", chatKey: "t1" }), "시로코");
    await __app.ctx.memory.store.updateFolder("c1", "t1", (f) => { f.wiki = w; f.cursor = { at: 30 }; f.people["시로코"] = { name: "시로코", records: [{ id: "a1", act: "도시락을 먹었다", g: "A", at: 3, at_ms: 1, orphan: false }] };
      f.ripples = [{ where: "시장", what: "불이 나 장이 닫힘", who: "상인들", lv: 2, days: 20, at: 28, when: "" }, { where: "성문", what: "밤 통행금지", who: "everyone", lv: 3, days: 0, at: 10, when: "" }];
      f.routine = { 시로코: { name: "시로코", list: [{ part: "night", what: "성벽 순찰", at: 9 }, { part: "morning", what: "훈련장에서 검을 닦음", at: 8 }] } }; }); });
  const go = async (o) => { await page.evaluate((o) => { Object.assign(__app.ctx.state.mem ??= {}, { botId: "c1", chatIndex: 0, personKey: "" }, o); __app.ctx.go("memory"); }, o); await page.waitForTimeout(1200); };
  const root = page.locator(".rb-root").first(), shot = (n) => OUT && page.screenshot({ path: `${OUT}/living-${tag}-${n}.png` });
  await go({ tab: "world", page: "detail", worldSec: "ripple" });
  ok(`[${tag}] 여파: 세계 탭을 꺼 둔 기본 설정에서도 보임`, (await root.getByText("불이 나 장이 닫힘").count()) === 1 && (await root.getByText("오래 남음").count()) === 1); await shot("ripple");
  await page.locator(".rb-mem-rec", { hasText: "시장" }).locator("button", { hasText: "지우기" }).click(); await page.waitForTimeout(600);
  ok(`[${tag}] 여파 지우기`, (await root.getByText("불이 나 장이 닫힘").count()) === 0 && (await page.evaluate(async () => (await __app.ctx.memory.store.getFolder("c1", "t1")).ripples.length)) === 1);
  await page.locator(".rb-seg button", { hasText: "일과" }).first().click(); await page.waitForTimeout(300);
  const t = await page.locator(".rb-mem-rec").allInnerTexts(); ok(`[${tag}] 일과: 시간 순서`, t.length === 2 && /아침/.test(t[0]) && /밤/.test(t[1]), t.join("|")); await shot("routine");
  await page.locator(".rb-mem-rec", { hasText: "밤" }).locator("button", { hasText: "지우기" }).click(); await page.waitForTimeout(600);
  ok(`[${tag}] 일과 지우기`, (await page.locator(".rb-mem-rec").count()) === 1);
  ok(`[${tag}] 가로로 안 넘침`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await go({ page: "home", memTab: "opt" });
  for (const n of ["좌절과 전환점", "화면 밖 계획", "사건의 여파", "인물의 하루", "우연한 일", "이번 판의 결"]) {
    const row = page.locator(`.rb-mem-options [aria-label="${n}"], .rb-root [aria-label="${n}"]`).first(), seen = (await row.count()) > 0;
    const v = seen ? await row.evaluate((e) => (e.tagName === "SELECT" ? e.value : e.checked ?? e.getAttribute("aria-checked"))) : null;
    ok(`[${tag}] 설정 ${n}: 기본 켜짐`, v === true || v === "true" || v === "weak" || v === "normal", `값 ${v}`);
    if (n === "우연한 일" && seen) { await row.scrollIntoViewIfNeeded(); await shot("settings"); }
  }
  ok(`[${tag}] 전역 오류 없음`, !errs.length, errs.join(" | ")); await page.close();
}
await browser.close(); process.exit(bad ? 1 : 0);
