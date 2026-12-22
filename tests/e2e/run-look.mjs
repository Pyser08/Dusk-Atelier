// 꾸미기 화면(12-20 새 홈에 맞춤): 밝기 라이트·다크 · 포인트 색 · 글자 크기 (실제 클릭)
import { createRequire } from "node:module";
import { build } from "/opt/npm-tools/node_modules/esbuild/lib/main.js";
const { chromium } = createRequire("/opt/npm-tools/node_modules/")("playwright");
const r = await build({ entryPoints: ["tests/e2e/app.entry.js"], bundle: true, write: false, format: "iife", platform: "browser", logLevel: "error", define: { __VERSION__: '"test"', __CHANGELOG__: '""' }, alias: { fflate: process.cwd() + "/src/vendor/fflate.js" }, loader: { ".json": "json" } });
const out = [], ok = (n, c, x = "") => { out.push(c); console.log((c ? "✔ " : "✘ ") + n + (c ? "" : "  → " + x)); };
const browser = await chromium.launch();
const errs = [];
for (const [tag, vp] of [["PC", { width: 1280, height: 800 }], ["모바일", { width: 390, height: 780 }]]) {
  const page = await (await browser.newContext({ viewport: vp, ...tag === "모바일" ? { hasTouch: true, isMobile: true } : {} })).newPage(); page.setDefaultTimeout(5000);
  page.on("pageerror", (e) => errs.push(e.message));
  await page.setContent("<!doctype html><meta name=viewport content=\"width=device-width,initial-scale=1\"><body style='margin:0'></body>"); await page.addScriptTag({ content: r.outputFiles[0].text });
  await page.evaluate(() => window.bootApp({ "rbm:seenVersion:v1": "9.9.9", "rbm:ui:v1": JSON.stringify({ promptIntroDone: true, tourDone: true, tourVer: 99 }) }));
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__app.ctx.go("look"));
  await page.waitForTimeout(300);
  const look = ".rb-mem2[data-page=look]";
  const ui = () => page.evaluate(() => JSON.parse(__api.store["rbm:ui:v1"] ?? "{}"));
  const flush = () => page.waitForTimeout(500);
  // 12-20 새 꾸미기: 밝기(라이트·다크) · 포인트 색 12 + 직접 고르기 · 글자 크기 4
  ok(`[${tag}] 꾸미기: 밝기 2칸 · 포인트 색 12 · 글자 크기 4칸`, (await page.locator(`${look} .rb-seg[aria-label=밝기] button`).allTextContents()).join("|") === "라이트|다크" && (await page.locator(`${look} .rb-points .rb-accpick`).count()) === 12 && (await page.locator(`${look} .rb-seg[aria-label='글자 크기'] button`).allTextContents()).join("|") === "작게|보통|크게|아주 크게");
  ok(`[${tag}] 예전 꾸미기(글래스 테마·테마 묶음·내 테마)는 없다`, (await page.locator(`${look} .rb-gpick, ${look} .rb-setpick, ${look} #rb-mine-save`).count()) === 0);
  await page.locator(`${look} .rb-seg[aria-label=밝기] button`, { hasText: "라이트" }).click(); await flush();
  ok(`[${tag}] 라이트를 누르면 저장·적용`, (await ui()).theme.mode === "light" && (await page.evaluate(() => getComputedStyle(document.querySelector(".rb-win")).getPropertyValue("--rb-win").trim())) === "#f7f7f8");
  await page.locator(`${look} .rb-points .rb-accpick`, { hasText: "파랑" }).click(); await flush();
  ok(`[${tag}] 포인트 색을 누르면 저장(v3)`, (await ui()).theme.point === "#3b82f6" && (await ui()).theme.v === 3);
  await page.locator(`${look} .rb-seg[aria-label=밝기] button`, { hasText: "다크" }).click(); await flush();
  ok(`[${tag}] 다크 바탕은 새 홈과 같은 색`, (await page.evaluate(() => getComputedStyle(document.querySelector(".rb-win")).getPropertyValue("--rb-win").trim())) === "#0f0f11");
  await page.locator(`${look} .rb-seg[aria-label='미리보기 밝기'] button`, { hasText: "라이트" }).click();
  ok(`[${tag}] 미리보기만 라이트로`, await page.evaluate(() => getComputedStyle(document.querySelector(".rb-look-prev")).getPropertyValue("--rb-surf").trim() === "#ffffff"));
  ok(`[${tag}] 오류 없음`, !errs.length, errs.join(";"));
  await page.close();
}
await browser.close();
process.exit(out.every(Boolean) ? 0 : 1);
