// 인물 위키 ⋯(도구) → 등급 다시 매기기(AI) · 되돌리기 (12-14). PC·모바일.
import { createRequire } from "node:module";
import { build } from "/opt/npm-tools/node_modules/esbuild/lib/main.js";
const { chromium } = createRequire("/opt/npm-tools/node_modules/")("playwright");
const r = await build({ entryPoints: ["tests/e2e/app.entry.js"], bundle: true, write: false, format: "iife", platform: "browser", logLevel: "error", define: { __VERSION__: '"test"', __CHANGELOG__: '""' }, alias: { fflate: process.cwd() + "/src/vendor/fflate.js" }, loader: { ".json": "json" } });
const out = [], ok = (n, c, x = "") => { out.push(c); console.log((c ? "✔ " : "✘ ") + n + (c ? "" : "  → " + x)); };
const browser = await chromium.launch();
for (const [tag, vp] of [["PC", { width: 1280, height: 800 }], ["모바일", { width: 390, height: 800 }]]) {
  const page = await (await browser.newContext({ viewport: vp })).newPage(); page.setDefaultTimeout(5000);
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.setContent("<!doctype html><body style='margin:0'></body>"); await page.addScriptTag({ content: r.outputFiles[0].text });
  await page.evaluate(() => window.bootApp({ "rbm:seenVersion:v1": "9.9.9", "rbm:ui:v1": JSON.stringify({ promptIntroDone: true, tourDone: true, tourVer: 99 }) }, { memory: true, story: true }));
  await page.waitForTimeout(400);
  await page.evaluate(async () => {
    window.__calls = [];
    __app.ctx.api.runLLMModel = async (o) => { const t = o.messages.at(-1).content; window.__calls.push(t); return { type: "success", result: JSON.stringify({ items: JSON.parse(t).items.map((x, i) => ({ id: x.id, g: i % 6 + 1 })) }) }; };
    await __app.ctx.memory.store.updateFolder("c1", "t1", (f) => { f.people = { 리안: { name: "리안", aliases: [], records: Array.from({ length: 50 }, (_, i) => ({ id: "r" + i, act: "일 " + i, g: "B", score: 6, at: i, at_ms: 1, orphan: false, user: i === 0 })) } }; });
    Object.assign(__app.ctx.state.mem ??= {}, { botId: "c1", chatIndex: 0, page: "detail", tab: "people", personKey: "" }); __app.ctx.go("memory");
  });
  await page.waitForTimeout(1000);
  const menu = async (t) => { await page.getByRole("button", { name: "도구", exact: true }).first().click(); await page.waitForTimeout(150); return page.getByText(t, { exact: true }); };
  const grades = () => page.evaluate(async () => (await __app.ctx.memory.store.getFolder("c1", "t1")).people["리안"].records.map((x) => x.g).join(""));
  await (await menu("등급 다시 매기기(AI)")).click(); await page.waitForTimeout(300);
  const dlg = await page.locator("[role=dialog],[role=alertdialog]").last().textContent();
  ok(`[${tag}] 부르기 전에 개수와 호출 수를 알림`, /기록 49개/.test(dlg) && /AI 호출 2번/.test(dlg) && /1개는 그대로/.test(dlg) && (await page.evaluate(() => __calls.length)) === 0, dlg);
  await page.getByRole("button", { name: "다시 매기기", exact: true }).click(); await page.waitForTimeout(2600);
  const g = await grades();
  ok(`[${tag}] 두 번 부르고 여섯 등급으로 나뉨`, (await page.evaluate(() => __calls.length)) === 2 && /^BDCBASEX/.test(g), g);
  ok(`[${tag}] 결과 알림`, /49개를 매겼어요/.test(await page.evaluate(() => document.body.textContent)));
  await (await menu("다시 매긴 등급 되돌리기")).click(); await page.waitForTimeout(200);
  await page.getByRole("button", { name: "되돌리기", exact: true }).click(); await page.waitForTimeout(500);
  ok(`[${tag}] 되돌리면 모두 B`, (await grades()) === "B".repeat(50));
  ok(`[${tag}] 가로 넘침·오류 없음`, !errs.length && await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), errs.join(";"));
  await page.close();
}
await browser.close(); process.exit(out.every(Boolean) ? 0 : 1);
