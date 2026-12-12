// 홈 캐시·PDF 상자(12-12): 시험 스위치 '바뀐 줄만' 저장, 캐시 맞춤을 끄면 딸린 줄에 '작동하지 않아요' 표시
import { createRequire } from "node:module";
import { build } from "/opt/npm-tools/node_modules/esbuild/lib/main.js";
const { chromium } = createRequire("/opt/npm-tools/node_modules/")("playwright");
const r = await build({ entryPoints: ["tests/e2e/app.entry.js"], bundle: true, write: false, format: "iife", platform: "browser", logLevel: "error", define: { __VERSION__: '"test"', __CHANGELOG__: '""' }, alias: { fflate: process.cwd() + "/src/vendor/fflate.js" }, loader: { ".json": "json" } });
const out = [], ok = (n, c, x = "") => { out.push(!!c); console.log((c ? "✔ " : "✘ ") + n + (c ? "" : "  → " + x)); };
const browser = await chromium.launch();
for (const [tag, viewport] of [["PC", { width: 1280, height: 800 }], ["모바일", { width: 390, height: 844 }]]) {
  const page = await (await browser.newContext({ viewport })).newPage(); page.setDefaultTimeout(6000); const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.setContent("<!doctype html><body style='margin:0'></body>"); await page.addScriptTag({ content: r.outputFiles[0].text });
  await page.evaluate(() => window.bootApp({ "rbm:seenVersion:v1": "9.9.9", "rbm:ui:v1": JSON.stringify({ promptIntroDone: true, tourDone: true, tourVer: 99 }) }, { memory: true, host: true })); await page.waitForTimeout(900);
  // 가짜 환경엔 캐시 기록 장치(cacheView)가 없을 수 있다 → 스위치 값만 흉내
  await page.evaluate(async () => { const V = __app.ctx.memory.cacheView ?? (__app.ctx.memory.cacheView = {}); let on = true; V.fitOn = () => on; V.setFit = async (v) => { on = v; }; await __app.ctx.go("memory"); await __app.ctx.go("home"); }); await page.waitForTimeout(900);
  const box = page.locator(".rb-hcache"), d = box.locator("[role=switch][aria-label='프리셋·로어북 글도 바뀐 줄만 (시험)']"), fit = box.locator("[role=switch][aria-label='Gemini 캐시 맞춤']");
  ok(`[${tag}] 시험 스위치가 있고 꺼져 있음`, (await d.count()) === 1 && (await d.getAttribute("aria-checked")) === "false", String(await d.count()));
  await d.click(); await page.waitForTimeout(400);
  ok(`[${tag}] 켜면 저장`, await page.evaluate(async () => (await __app.ctx.memory.store.getIndex()).settings.inject?.cellDiff === true));
  const shown = () => box.locator("[data-needfit]:not([hidden])").count(), a = await shown(); await fit.click(); await page.waitForTimeout(200); const b = await shown();
  await d.scrollIntoViewIfNeeded(); await page.screenshot({ path: `/tmp/cachebox-${tag}.png` });
  await fit.click(); await page.waitForTimeout(200); ok(`[${tag}] 맞춤을 끄면 네 줄에 표시, 켜면 사라짐`, a === 0 && b === 4 && (await shown()) === 0, `${a}/${b}`);
  ok(`[${tag}] 페이지 오류 없음`, !errs.length, errs.join(" | ")); await page.close();
}
await browser.close(); process.exit(out.every(Boolean) ? 0 : 1);
