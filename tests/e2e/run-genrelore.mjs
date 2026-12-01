// 장기기억 0.4.0 기억 옵션 ‘성적 취향 장르 로어’ 줄 → 설정 창(기본 장르·고치기·끄기·새 장르·AI로 쓰기 메인/보조·저장)
import { createRequire } from "node:module";
import { build } from "/opt/npm-tools/node_modules/esbuild/lib/main.js";
const { chromium } = createRequire("/opt/npm-tools/node_modules/")("playwright");
const r = await build({ entryPoints: ["tests/e2e/app.entry.js"], bundle: true, write: false, format: "iife", platform: "browser", logLevel: "error", define: { __VERSION__: '"test"', __CHANGELOG__: '""' }, alias: { fflate: process.cwd() + "/src/vendor/fflate.js" }, loader: { ".json": "json" } });
const out = [], ok = (n, c, x = "") => { out.push(c); console.log((c ? "✔ " : "✘ ") + n + (c ? "" : "  → " + x)); };
const browser = await chromium.launch();
for (const [tag, vp] of [["PC", { width: 1280, height: 900 }], ["모바일", { width: 390, height: 844 }]]) {
  const page = await (await browser.newContext({ viewport: vp, deviceScaleFactor: 1 })).newPage(); page.setDefaultTimeout(5000);
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.setContent("<!doctype html><body style='margin:0'></body>"); await page.addScriptTag({ content: r.outputFiles[0].text });
  await page.evaluate(() => window.bootApp({ "rbm:seenVersion:v1": "9.9.9", "rbm:ui:v1": JSON.stringify({ promptIntroDone: true, tourDone: true, tourVer: 99, uiMode: "advanced" }) }, { memory: true, story: true }));
  await page.waitForTimeout(500);
  await page.evaluate(() => __app.ctx.go("memory")); await page.waitForTimeout(700);
  await page.locator("#rb-mem-tab-opt").click(); await page.waitForTimeout(300);
  const calls = [];
  await page.exposeFunction("__noteAi", (m) => calls.push(m));
  await page.evaluate(() => { __app.ctx.api.runLLMModel = async (o) => { window.__noteAi(o.mode); return { type: "success", result: '{"keys":["임신","아이"],"text":"Build toward a pregnancy fantasy, consensual."}' }; }; });
  const row = page.locator("#rb-genre-row");
  ok(`[${tag}] 기억 옵션에 장르 로어 줄`, (await row.count()) === 1 && /켜짐/.test(await row.textContent()), await row.textContent().catch(() => ""));
  await row.click(); await page.waitForTimeout(300);
  ok(`[${tag}] 창이 열리고 기본 장르(욕망 7·이상성향 4)`, (await page.locator("#rb-genre-desire .rb-genre-card").count()) === 7 && (await page.locator("#rb-genre-kink .rb-genre-card").count()) === 4);
  ok(`[${tag}] 기본 장르에 로어 글이 들어 있음`, (await page.locator("#rb-genre-desire .rb-genre-card textarea").first().inputValue()).length > 40);
  await page.locator('.rb-genre-card[data-id="romance"] .rb-switch').click();   // 로맨스 끄기
  await page.locator('.rb-genre-card[data-id="ds"] textarea').fill("MY DS TEXT");
  await page.locator("#rb-genre-dlg [data-k=model]").click();   // 메인 모델
  await page.locator("#rb-genre-new-kink").click(); await page.waitForTimeout(100);
  const nc = page.locator("#rb-genre-kink .rb-genre-card").last();
  await nc.locator("input").first().fill("임신 환상");
  await nc.getByText("AI로 쓰기").click(); await page.waitForTimeout(600);
  ok(`[${tag}] AI로 쓰기가 고른 모델(메인)로 불리고 글·키워드가 채워짐`, calls.at(-1) === "model" && /pregnancy/.test(await nc.locator("textarea").inputValue()) && /임신/.test(await nc.locator("input").nth(1).inputValue()), JSON.stringify(calls));
  if (tag === "모바일") await page.screenshot({ path: `/tmp/genre-${tag}.png` });
  await page.locator("#rb-genre-save").click(); await page.waitForTimeout(300);
  const saved = await page.evaluate(async () => JSON.parse(await __app.ctx.api.pluginStorage.getItem("dusk.genreLore")));
  ok(`[${tag}] 저장됨(끈 것·고친 글·새 장르·모델)`, saved.off.includes("romance") && saved.edits.ds?.text === "MY DS TEXT" && saved.custom[0]?.label === "임신 환상" && saved.model === "model", JSON.stringify(saved));
  ok(`[${tag}] 줄 글자에 메인 모델`, /메인/.test(await row.textContent()));
  ok(`[${tag}] 페이지 오류 없음`, errs.length === 0, errs.join(" | "));
}
await browser.close();
const bad = out.filter((x) => !x).length;
console.log(bad ? `\n✘ 실패 ${bad}개` : `\n모두 통과 (${out.length})`);
process.exit(bad ? 1 : 0);
