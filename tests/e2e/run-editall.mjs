// 12-10 모든 기록 고치기: 홈 도구 → 인물별·칸별 창에서 고치기·잠금·되돌리기 · 인물 위키 ‘기록 고치기’·편집 모드 카드 버튼 · 모바일 넘침 없음
import { createRequire } from "node:module";
import { build } from "/opt/npm-tools/node_modules/esbuild/lib/main.js";
const { chromium } = createRequire("/opt/npm-tools/node_modules/")("playwright");
const r = await build({ entryPoints: ["tests/e2e/app.entry.js"], bundle: true, write: false, format: "iife", platform: "browser", logLevel: "error", define: { __VERSION__: '"test"', __CHANGELOG__: '""' }, alias: { fflate: process.cwd() + "/src/vendor/fflate.js" }, loader: { ".json": "json" } });
const browser = await chromium.launch();
let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { if (cond) pass++; else fail++; console.log(`${cond ? "✔" : "✘"} ${name}${cond ? "" : `  → ${extra}`}`); };
for (const [tag, vp] of [["PC", { width: 1280, height: 900 }], ["모바일", { width: 390, height: 844 }]]) {
  const page = await (await browser.newContext({ viewport: vp })).newPage();
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.setContent("<!doctype html><body style='margin:0'></body>"); await page.addScriptTag({ content: r.outputFiles[0].text });
  await page.evaluate(() => window.bootApp({ "rbm:seenVersion:v1": "9.9.9", "rbm:ui:v1": JSON.stringify({ promptIntroDone: true, tourDone: true, tourVer: 99, uiMode: "advanced" }) }, { memory: true, story: true, mods: true }));
  await page.waitForTimeout(400);
  await page.evaluate(async () => {
    const L = window.__testLib;
    let w = L.createEmptyWikiScope({ characterId: "c1", chatKey: "t1" }); w = L.createBlankPerson(w, "시로코");
    await __app.ctx.memory.store.updateFolder("c1", "t1", (f) => {
      f.wiki = w; f.cursor = { at: 30 };
      f.people["시로코"] = { name: "시로코", records: [{ id: "a1", act: "옥상에서 도시락을 먹었다", g: "A", at: 3, at_ms: 1, orphan: false }] };
      f.emo = { "시로코>{{user}}": { from: "시로코", to: "{{user}}", tags: { affection: 6 }, log: [] } };
      f.talk = { "시로코>{{user}}": { from: "시로코", to: "{{user}}", call: "선생님", tone: "casual" } };
    });
  });
  const open = async () => { await page.evaluate(() => { Object.assign(__app.ctx.state.mem ??= {}, { botId: "c1", chatIndex: 0, page: "home" }); __app.ctx.go("memory"); }); await page.waitForTimeout(1200); };
  await open();
  ok(`[${tag}] 홈 도구에 ‘기록 고치기’`, await page.locator("#rb-mem-go-editall").count() === 1);
  await page.locator("#rb-mem-go-editall").click(); await page.waitForTimeout(600);
  ok(`[${tag}] 창이 열리고 인물별로 시로코 기록이 보임`, await page.evaluate(() => !!document.querySelector(".rb-ea") && document.querySelector(".rb-ea-main").textContent.includes("옥상에서 도시락을 먹었다")));
  // 호칭 고치기
  const sec = (t) => `.rb-ea-sec:has(h5:text-is("${t}")), .rb-ea-sec:has(h5:has-text("${t}"))`;
  await page.locator(sec("호칭·말투")).first().locator(".rb-ea-ib").first().click();
  await page.locator(sec("호칭·말투")).first().locator(".rb-ea-form input[type=text]").first().fill("선생");
  await page.locator(sec("호칭·말투")).first().getByRole("button", { name: "저장" }).click(); await page.waitForTimeout(500);
  const talk = await page.evaluate(async () => (await __app.ctx.memory.store.getFolder("c1", "t1")).talk["시로코>{{user}}"]);
  ok(`[${tag}] 호칭을 고치면 저장되고 잠김`, talk.call === "선생" && talk.lock === true, JSON.stringify(talk));
  await page.locator(".rb-ea-foot").getByRole("button", { name: /되돌리기/ }).click(); await page.waitForTimeout(500);
  ok(`[${tag}] 되돌리기`, await page.evaluate(async () => (await __app.ctx.memory.store.getFolder("c1", "t1")).talk["시로코>{{user}}"].call === "선생님"));
  // 칸별 → 감정 수치
  await page.locator(".rb-ea-seg").getByRole("button", { name: "칸별" }).click(); await page.waitForTimeout(300);
  ok(`[${tag}] 칸별 보기`, await page.evaluate(() => document.querySelector(".rb-ea-main h4")?.textContent?.length > 0));
  ok(`[${tag}] 가로 넘침 없음`, await page.evaluate(() => { const m = document.querySelector(".rb-ea"); return m.scrollWidth <= m.clientWidth + 2; }));
  await page.locator(".rb-ea-head").getByRole("button", { name: "닫기" }).click(); await page.waitForTimeout(400);
  // 인물 위키
  await page.evaluate(() => { Object.assign(__app.ctx.state.mem, { botId: "c1", chatIndex: 0, tab: "people", personKey: "시로코", page: "detail" }); __app.ctx.go("memory"); }); await page.waitForTimeout(1500);
  ok(`[${tag}] 위키 인물 화면에 ‘기록 고치기’·‘편집 모드’`, await page.locator("#rb-wk-editall").count() === 1 && await page.locator("#rb-wk-editmode").count() === 1);
  await page.locator("#rb-wk-editmode").click(); await page.waitForTimeout(800);
  const n = await page.locator(".rb-ea-cardbtn").count();
  ok(`[${tag}] 편집 모드: 카드마다 ‘이 카드 기록 고치기’`, n >= 3, String(n));
  await page.locator(".rb-ea-cardbtn").first().click(); await page.waitForTimeout(600);
  ok(`[${tag}] 카드 버튼은 그 인물로 창을 연다`, await page.evaluate(() => document.querySelector(".rb-ea .rb-ea-ph b")?.textContent === "시로코"));
  ok(`[${tag}] 오류 없음`, !errs.length, errs.join(" | "));
}
await browser.close();
console.log(`\n${pass}/${pass + fail} 통과`); process.exit(fail ? 1 : 0);
