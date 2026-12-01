// 기억 화면 위 임베딩 띠: 꺼져 있으면 보이고, 누르면 설정 창이 열리고, 켜서 동작하면 사라진다. 휴대폰 폭에서 넘치지 않는다.
import { createRequire } from "node:module";
import { build } from "/opt/npm-tools/node_modules/esbuild/lib/main.js";
const { chromium } = createRequire("/opt/npm-tools/node_modules/")("playwright");
const r = await build({ entryPoints: ["tests/e2e/app.entry.js"], bundle: true, write: false, format: "iife", platform: "browser", logLevel: "error", define: { __VERSION__: '"test"', __CHANGELOG__: '""' }, alias: { fflate: process.cwd() + "/src/vendor/fflate.js" }, loader: { ".json": "json" } });
const out = [], ok = (n, c, x = "") => { out.push(!!c); console.log((c ? "✔ " : "✘ ") + n + (c ? "" : "  → " + x)); };
const browser = await chromium.launch();
for (const [name, width, height] of [["PC", 1280, 800], ["모바일", 390, 800], ["낮은 화면", 390, 560], ["아주 낮은 화면", 360, 420]]) {
  const page = await (await browser.newContext({ viewport: { width, height } })).newPage(); page.setDefaultTimeout(5000);
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.setContent("<!doctype html><body style='margin:0'></body>"); await page.addScriptTag({ content: r.outputFiles[0].text });
  await page.evaluate(() => window.bootApp({ "rbm:seenVersion:v1": "9.9.9", "rbm:ui:v1": JSON.stringify({ promptIntroDone: true, onboardDone: true, onboardVer: 99, tourDone: true, tourVer: 99, simpleNoticeDone: true }), "rbm:memoryEmbeddingGuide:shown:v1": "1" }, { memory: true, story: true, host: true }));
  await page.waitForTimeout(300);
  const open = () => page.evaluate(async () => { const c = __app.ctx; c.state.tab = "memory"; (c.go ?? c.render)?.("memory"); });
  await open(); await page.waitForTimeout(900);
  const b = page.locator("#rb-mem-embed-banner");
  ok(`[${name}] 꺼져 있으면 띠가 보인다`, await b.count() === 1, await page.locator("body").innerText().then((t) => t.slice(0, 200)));
  if (await b.count()) {
    const box = await b.boundingBox(); ok(`[${name}] 화면 밖으로 넘치지 않는다`, box && box.x >= 0 && box.x + box.width <= width + 1, JSON.stringify(box));
    const above = await page.evaluate(() => { const b = document.querySelector("#rb-mem-embed-banner"), t = document.querySelector(".rb-mem4-tabs"); return b && t ? b.compareDocumentPosition(t) & 4 : 0; });
    ok(`[${name}] 탭보다 위에 있다`, above);
    await b.locator("button").click(); await page.waitForTimeout(300);
    ok(`[${name}] 누르면 임베딩 설정 창이 열린다`, await page.locator('[role=dialog][aria-label="임베딩 설정"]').count() === 1);
    // 신고: 창이 화면보다 길면 위아래가 잘려 스크롤도 안 되고 갇혔다 → 창이 화면 안에 들어오고, 넘치면 창 안에서 스크롤
    const fit = await page.evaluate(() => { const d = document.querySelector('[role=dialog][aria-label="임베딩 설정"]'), r = d.getBoundingClientRect(), cs = getComputedStyle(d); return { top: r.top, bottom: r.bottom, vh: innerHeight, scroll: d.scrollHeight > d.clientHeight + 1, oy: cs.overflowY }; });
    ok(`[${name}] 창이 화면 안에 들어온다(잘리면 창 안에서 스크롤)`, fit.top >= 0 && fit.bottom <= fit.vh + 1 && (!fit.scroll || /auto|scroll/.test(fit.oy)), JSON.stringify(fit));
    // 창 안을 실제로 굴려 맨 아래 버튼(닫기)이 보이는지
    const reach = await page.evaluate(() => { const d = document.querySelector('[role=dialog][aria-label="임베딩 설정"]'); d.scrollTop = d.scrollHeight; const b = [...d.querySelectorAll("button")].find((x) => /닫기/.test(x.textContent)); const r = b.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, vh: innerHeight }; });
    ok(`[${name}] 굴리면 맨 아래 닫기 버튼에 닿는다`, reach.top >= 0 && reach.bottom <= reach.vh + 1, JSON.stringify(reach));
    await page.evaluate(async () => { await __app.ctx.memory.embedder.save({ on: true, key: "k" }); });
    await page.locator('[role=dialog][aria-label="임베딩 설정"] button', { hasText: "닫기" }).click(); await page.waitForTimeout(800);
    ok(`[${name}] 켜서 동작하면 띠가 사라진다`, await b.count() === 0);
  }
  ok(`[${name}] 오류 없음`, !errs.length, errs.join(";"));
  await page.close();
}
await browser.close(); process.exit(out.every(Boolean) ? 0 : 1);
