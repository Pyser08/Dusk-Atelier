// 신고 #166: 설정 왼쪽 목차의 긴 이름('버그 신고 · 기능 건의 · 사용 통계')이 상자 밖으로 나가지 않는다. 휴대폰 가로 목차는 한 줄 그대로
import { createRequire } from "node:module";
import { build } from "/opt/npm-tools/node_modules/esbuild/lib/main.js";
const { chromium } = createRequire("/opt/npm-tools/node_modules/")("playwright");
const r = await build({ entryPoints: ["tests/e2e/app.entry.js"], bundle: true, write: false, format: "iife", platform: "browser", logLevel: "error", define: { __VERSION__: '"test"', __CHANGELOG__: '""' }, alias: { fflate: process.cwd() + "/src/vendor/fflate.js" }, loader: { ".json": "json" } });
const out = [], ok = (n, c, x = "") => { out.push(!!c); console.log((c ? "✔ " : "✘ ") + n + "  " + x); };
const browser = await chromium.launch();
for (const [tag, width, height, zoom] of [["PC", 1920, 1080, 1], ["PC 글자 크게", 1920, 1080, 1.3], ["좁은 PC", 900, 800, 1], ["휴대폰", 390, 844, 1]]) {
  const page = await (await browser.newContext({ viewport: { width, height } })).newPage(); page.setDefaultTimeout(6000);
  await page.setContent("<!doctype html><body style='margin:0'></body>"); await page.addScriptTag({ content: r.outputFiles[0].text });
  await page.evaluate(() => window.bootApp({ "rbm:seenVersion:v1": "9.9.9", "rbm:ui:v1": JSON.stringify({ promptIntroDone: true, tourDone: true, tourVer: 99 }) }, { host: true })); await page.waitForTimeout(400);
  await page.evaluate(() => __app.ctx.go("settings")); await page.waitForSelector(".rb-settoc-i");
  await page.evaluate(() => [...document.querySelectorAll(".rb-scard button")].find((b) => b.textContent.trim() === "고급")?.click());   // 긴 이름은 고급 모드에만 있다
  await page.waitForFunction(() => [...document.querySelectorAll(".rb-settoc-i")].some((b) => b.textContent.includes("사용 통계"))).catch(() => {}); await page.waitForTimeout(500);
  if (zoom !== 1) await page.evaluate((z) => document.querySelectorAll(".rb-settoc-i").forEach((b) => { b.style.fontSize = 13.5 * z + "px"; }), zoom);
  const m = await page.evaluate(() => { const box = document.querySelector(".rb-settoc").getBoundingClientRect(), over = (b) => { const g = document.createRange(); g.selectNodeContents(b); const t = g.getBoundingClientRect(); return Math.round(t.right - box.right); }, L = [...document.querySelectorAll(".rb-settoc-i")]; return { n: L.length, worst: Math.max(...L.map(over)), h: L.map((b) => Math.round(b.getBoundingClientRect().height)) }; });
  if (width > 760) ok(`[${tag}] 글자가 상자 안`, m.n > 4 && m.worst <= 0, `가장 많이 나간 글자 ${m.worst}px · 높이 ${m.h}`); else ok(`[${tag}] 가로 목차는 한 줄`, Math.max(...m.h) - Math.min(...m.h) <= 1, `높이 ${m.h}`);
  await page.screenshot({ path: `${process.env.SHOT_DIR ?? "/tmp"}/settoc-${tag}.png` }); await page.close();
}
await browser.close(); process.exit(out.every(Boolean) ? 0 : 1);
