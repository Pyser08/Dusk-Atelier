// 장기 기억 홈 '기억 옵션': '옛 대화 30% 자르기'와 '대화 기록 한도'가 (12-09, 옛 '남길 최근 턴' 대신) '기억 넣기 토큰' 아래에 있고, 켜면 설정에 저장된다. PC·모바일.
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
  await page.evaluate(() => window.bootApp({ "rbm:seenVersion:v1": "9.9.9", "rbm:ui:v1": JSON.stringify({ promptIntroDone: true, tourDone: true, tourVer: 99 }) }, { memory: true, host: true }));
  await page.waitForTimeout(400);
  await page.evaluate(() => __app.ctx.go("memory")); await page.waitForTimeout(700);
  await page.locator("#rb-mem-tab-opt").click(); await page.waitForTimeout(200);
  // 2.4.0 설정 묶음: '비용·속도' 상자 안에서 30% 자르기 → 토큰 → 대화 기록 한도 순서
  const order = await page.evaluate(() => { const box = document.querySelector("#rb-sg-cost"); if (!box) return false; const t = box.querySelector("#rb-mem-tokens"), row = [...box.querySelectorAll(".rb-srow")].find((e) => e.textContent.includes("옛 대화 30% 자르기")), k = box.querySelector("#rb-mem-trimlimit"); return !!t && !!row && !!k && !!(row.compareDocumentPosition(t) & 4) && !!(t.compareDocumentPosition(k) & 4) && ![...document.querySelectorAll(".rb-mem-options .rb-srow")].some((e) => e.textContent.includes("리수폿 일괄 사용")); });
  ok(`[${tag}] 비용·속도 상자: 30% 자르기 → 토큰 → 대화 기록 한도, 리수폿 일괄 없음`, order);
  const row = page.locator(".rb-mem-options .rb-srow", { hasText: "옛 대화 30% 자르기" });
  ok(`[${tag}] 기본 켜짐`, (await row.locator("[role=switch]").getAttribute("aria-checked")) === "true");
  await row.locator("[role=switch]").click(); await page.waitForTimeout(500);
  ok(`[${tag}] 끄면 저장`, await page.evaluate(async () => (await __app.ctx.memory.store.getIndex()).settings.inject.trimOld === false));
  await page.locator("#rb-mem-trimlimit input").fill("150000"); await page.locator("#rb-mem-trimlimit input").dispatchEvent("change"); await page.waitForTimeout(500);
  ok(`[${tag}] 한도 저장`, await page.evaluate(async () => (await __app.ctx.memory.store.getIndex()).settings.inject.trimLimit === 150000));
  ok(`[${tag}] 옛 설정 줄 없음`, await page.evaluate(() => !document.querySelector("#rb-mem-trimkeep, #rb-mem-trimcold") && ![...document.querySelectorAll(".rb-srow")].some((e) => /남길 최근 턴|식었을 때만 빼기/.test(e.textContent))));
  ok(`[${tag}] 가로 넘침 없음`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  ok(`[${tag}] 오류 없음`, !errs.length, errs.join(";"));
  await page.close();
}
await browser.close(); process.exit(out.every(Boolean) ? 0 : 1);
