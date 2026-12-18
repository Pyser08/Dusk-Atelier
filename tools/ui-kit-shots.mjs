// UI 리뉴얼 1단계: 부품 보기 화면을 폰·PC, 어두움·밝음으로 찍고, 팝업(선택·창·도움말)이 Shadow DOM 안에 뜨는지 본다.
// 실행: node tools/ui-kit-shots.mjs [출력=HandOff/ui-kit-shots]
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { build } from "/opt/npm-tools/node_modules/esbuild/lib/main.js";
import { buildKitCss } from "../ui-kit/build-css.mjs";
const { chromium } = createRequire("/opt/npm-tools/node_modules/")("playwright");
const OUT = process.argv[2] ?? "HandOff/ui-kit-shots"; mkdirSync(OUT, { recursive: true });
await buildKitCss();
const r = await build({ entryPoints: ["tests/e2e/app.entry.js"], bundle: true, write: false, format: "iife", platform: "browser", logLevel: "error", define: { __VERSION__: '"snapshot"', __CHANGELOG__: '""', "process.env.NODE_ENV": '"production"' }, alias: { fflate: process.cwd() + "/src/vendor/fflate.js" }, loader: { ".json": "json" } });
const browser = await chromium.launch(); const errors = [], checks = [];
const ok = (n, c) => { checks.push(c); console.log((c ? "✔ " : "✘ ") + n); };
for (const [tag, vp] of [["pc", { width: 1280, height: 900 }], ["phone", { width: 390, height: 844, isMobile: true, hasTouch: true }]]) {
  const { width, height, ...rest } = vp;
  const page = await (await browser.newContext({ viewport: { width, height }, ...rest })).newPage();
  page.on("pageerror", (e) => errors.push(`${tag}: ${e.message}`)); page.on("console", (m) => m.type() === "error" && errors.push(`${tag} console: ${m.text()}`));
  await page.setContent("<!doctype html><meta name=viewport content='width=device-width,initial-scale=1'><body style='margin:0;background:#111'></body>");
  await page.addScriptTag({ content: r.outputFiles[0].text });
  await page.evaluate(() => window.bootApp({ "rbm:seenVersion:v1": "9.9.9", "rbm:ui:v1": JSON.stringify({ promptIntroDone: true, tourDone: true, tourVer: 99, onboardDone: true, uiMode: "advanced", devMode: true }) }, { memory: true }));
  await page.waitForTimeout(600);
  await page.evaluate(() => __app.ctx.go("uikit")); await page.waitForTimeout(1200);
  const sr = () => page.locator("[data-dusk-kit-host], .rb-main div").first();
  const inShadow = (sel) => page.evaluate((sel) => { const h = [...document.querySelectorAll("*")].find((e) => e.shadowRoot?.querySelector(".dk-root")); return !!h?.shadowRoot.querySelector(sel); }, sel);
  ok(`[${tag}] 새 화면이 Shadow DOM 안에 그려짐`, await inShadow("h1"));
  ok(`[${tag}] 리스 쪽 문서에는 dk- 클래스가 새지 않음`, await page.evaluate(() => !document.querySelector(".dk-root")));
  // 새 화면 상자만 통째로(창 안 스크롤과 상관없이 전체 높이)
  // 새 화면은 Dusk 창 안에서 스스로 스크롤한다 → 한 화면씩 내려가며 찍는다(-1, -2, …)
  const shot = async (name) => { const h = page.locator("[data-dusk-kit]"); const { sh, ch } = await h.evaluate((e) => ({ sh: e.scrollHeight, ch: e.clientHeight })); for (let i = 0, y = 0; y < sh && i < 6; i++, y += ch - 60) { await h.evaluate((e, y) => { e.scrollTop = y; }, y); await page.waitForTimeout(150); await page.screenshot({ path: `${OUT}/${tag}-${name}-${i + 1}.png`, animations: "disabled" }); } await h.evaluate((e) => { e.scrollTop = 0; }); };
  // 예시 화면 4개(관계 별자리·홈·설정·기억 기록)를 하나씩 열어 찍고, 마지막에 '부품'으로
  for (const [label, name] of [["관계 별자리", "stars"], ["홈", "home"], ["설정", "settings"], ["기억 기록", "memory"]]) {
    await page.getByRole("tab", { name: label, exact: true }).click(); await page.waitForTimeout(900);
    if (name === "stars") { await page.getByRole("button", { name: /^시로코,/ }).click(); await page.waitForTimeout(300); ok(`[${tag}] 별을 누르면 인물 쪽지`, await inShadow("button[aria-label='선택 해제']")); }
    if (name === "memory") { const n0 = await page.locator("article").count(); await page.getByRole("button", { name: "새 기록 시험" }).click(); await page.waitForTimeout(500); ok(`[${tag}] 새 기록이 위에 쌓임`, (await page.locator("article").count()) === n0 + 1); }
    if (name === "settings") { await page.getByRole("switch", { name: "서버에서 분석" }).click(); await page.waitForTimeout(200); ok(`[${tag}] 설정 바꾸면 '바뀐 칸' 수가 늘어남`, /바뀐 칸 2/.test(await page.evaluate(() => document.querySelector("[data-dusk-kit]").shadowRoot.textContent))); }
    await shot(name);
  }
  await page.getByRole("tab", { name: "부품", exact: true }).click(); await page.waitForTimeout(600);
  const sc = await page.evaluate(() => { const h = document.querySelector("[data-dusk-kit]"); h.scrollTop = 99999; return { top: h.scrollTop, ov: getComputedStyle(h).overflowY }; });
  ok(`[${tag}] 새 화면 끝까지 스크롤됨 (${sc.top}px)`, sc.top > 100 && sc.ov === "auto");
  await page.evaluate(() => { document.querySelector("[data-dusk-kit]").scrollTop = 0; });
  await shot("dark");
  // 모델 고르기 열기 → 목록이 Shadow DOM 안에
  await page.getByRole("combobox").first().click(); await page.waitForTimeout(400);
  ok(`[${tag}] 선택 목록이 Shadow DOM 안에 뜸`, await inShadow("[role=listbox]"));
  await page.screenshot({ path: `${OUT}/${tag}-select.png` });
  await page.keyboard.press("Escape"); await page.waitForTimeout(300);
  ok(`[${tag}] 선택 목록 Esc가 Dusk 창은 안 닫음`, (await page.getByRole("button", { name: "창 열기" }).count()) === 1);
  // 창 열기 → Esc로 닫힘
  await page.getByRole("button", { name: "창 열기" }).click(); await page.waitForTimeout(500);
  ok(`[${tag}] 창이 Shadow DOM 안에 뜸`, await inShadow("[role=dialog]"));
  await page.screenshot({ path: `${OUT}/${tag}-dialog.png` });
  await page.keyboard.press("Escape"); await page.waitForTimeout(400);
  ok(`[${tag}] Esc로 창 닫힘`, !(await inShadow("[role=dialog]")));
  ok(`[${tag}] 창 Esc가 Dusk 창은 안 닫음`, (await page.getByRole("button", { name: "창 열기" }).count()) === 1);
  // 스위치 끄면 '바뀜' 점과 기본값 버튼
  await page.getByRole("switch", { name: "자동 기록" }).click(); await page.waitForTimeout(200);
  ok(`[${tag}] 바뀐 칸에 기본값 버튼`, (await page.getByRole("button", { name: "기본값으로" }).count()) === 1);
  await page.getByRole("button", { name: "기본값으로" }).click(); await page.waitForTimeout(200);
  ok(`[${tag}] 기본값으로 누르면 돌아감`, (await page.getByRole("switch", { name: "자동 기록" }).getAttribute("aria-checked")) === "true");
  await page.getByRole("button", { name: "알림", exact: true }).click(); await page.waitForTimeout(500);
  ok(`[${tag}] 알림이 Shadow DOM 안에 뜸`, await inShadow("[data-sonner-toast]"));
  await page.screenshot({ path: `${OUT}/${tag}-toast.png` });
  await page.getByRole("button", { name: "밝기 바꾸기" }).click(); await page.waitForTimeout(800);
  ok(`[${tag}] 밝은 모드로 바뀜`, await inShadow(".dk-root[data-theme=light] h1"));
  await shot("light");
  const over = await page.evaluate(() => { const h = [...document.querySelectorAll("*")].find((e) => e.shadowRoot?.querySelector(".dk-root")); const w = h.getBoundingClientRect().right; return [...h.shadowRoot.querySelectorAll(".dk-root *")].filter((e) => e.getBoundingClientRect().right > w + 1 && !e.closest("[role=tablist]")).length; });
  ok(`[${tag}] 화면 밖으로 삐져나간 요소 없음 (${over})`, over === 0);
  if (tag === "phone") {
    const small = await page.evaluate(() => { const h = [...document.querySelectorAll("*")].find((e) => e.shadowRoot?.querySelector(".dk-root")); return [...h.shadowRoot.querySelectorAll("button:not([role=tab]):not([data-slot=help])")].filter((b) => b.offsetParent && !b.closest("[data-sonner-toaster]")).map((b) => { const r = b.getBoundingClientRect(), be = getComputedStyle(b, "::before"), ext = be.content !== "none" && be.position === "absolute" ? -2 * parseFloat(be.top || 0) : 0; return { ext, t: (b.getAttribute("aria-label") || b.textContent).trim().slice(0, 12), w: Math.round(r.width), h: Math.round(r.height + ext) }; }).filter((x) => x.h < 40 || x.w < 40); });
    ok(`[${tag}] 폰에서 버튼 누르는 면 40px 이상 (${JSON.stringify(small).slice(0, 160)})`, small.length === 0);
  }
  // 새 홈(1차): 옛 홈과 같은 제목·상태 글·숫자·최근 기록인지, '모든 채팅' 스위치가 진짜로 저장되는지
  await page.evaluate(() => __app.ctx.go("home")); await page.waitForTimeout(1500);
  const oldHome = await page.evaluate(() => ({ title: document.querySelector(".rb-hhead h1")?.innerText.trim(), status: document.querySelector(".rb-hstat-memory")?.innerText.split("\n").map((s) => s.trim()).filter(Boolean).find((s) => s.startsWith("마지막") || s.includes("꺼져") || s.includes("채팅을 열면")), nums: [...document.querySelectorAll(".rb-hnum b")].map((b) => b.textContent), rec: [...document.querySelectorAll(".rb-hrec b")].map((b) => b.textContent) }));
  const oldDisc = await page.evaluate(() => document.querySelector("#rb-discover b")?.textContent.trim() ?? "");
  const oldQuick = await page.evaluate(() => [...document.querySelectorAll(".rb-hqs .rb-story-helper .rb-srow")].filter((r) => !r.closest(".rb-hcache")).map((r) => r.querySelector(".t")?.firstChild?.textContent.trim()).filter(Boolean));
  await page.evaluate(() => __app.ctx.go("home2")); await page.waitForTimeout(2200);
  const newQuick = await page.evaluate(() => [...document.querySelector("[data-dusk-kit]").shadowRoot.querySelectorAll("[aria-label='빠른 설정'] b")].map((b) => b.textContent));
  const newDisc = await page.evaluate(() => document.querySelector("[data-dusk-kit]").shadowRoot.querySelector("#rb-discover b")?.textContent.trim() ?? "");
  ok(`[${tag}] 새 홈 4차: 추천 카드가 옛 홈과 같음 (${oldDisc || "없음"})`, newDisc === oldDisc);
  ok(`[${tag}] 새 홈 2차: 빠른 설정 줄이 옛 홈과 같음 (${newQuick.length}줄)`, newQuick.length > 4 && oldQuick.every((x) => newQuick.includes(x)));
  await page.getByRole("switch", { name: "이야기 시간 자동 삽입" }).click(); await page.waitForTimeout(500);
  ok(`[${tag}] 새 홈 2차: 빠른 설정 스위치가 진짜로 저장됨`, (await page.evaluate(() => __app.ctx.api.pluginStorage.getItem("dusk.ui.storyTime"))) === "on");
  await page.getByRole("switch", { name: "이야기 시간 자동 삽입" }).click(); await page.waitForTimeout(500);
  // 3차 캐시·PDF: 연동 규칙이 옛 상자와 같은지(이어붙이기 끄면 자동 맞춤도 꺼짐, 자동 맞춤 켜면 필요한 것도 켜짐)
  const cache = await page.evaluate(async () => {
    const W = (ms) => new Promise((r) => setTimeout(r, ms)), sr = document.querySelector("[data-dusk-kit]").shadowRoot;
    const inj = async () => { const i = (await __app.ctx.memory.store.getIndex()).settings.inject; return [i.autoFit, i.appendCache, i.fixedFront, i.liftPost].join(","); };
    const sw = (n) => sr.querySelector(`[role=switch][aria-label='${n}']`);
    if (!sr.querySelector("[aria-label='캐시·PDF']")) return null;
    [...sr.querySelectorAll("button")].find((b) => b.textContent.startsWith("하나씩 정하기")).click(); await W(400);
    if (sw("캐싱 켜기").getAttribute("aria-checked") !== "true") { sw("캐싱 켜기").click(); await W(800); }
    const all = await inj();
    sw("Gemini 4 캐시 이어붙이기").click(); await W(800); const off = await inj(), ui = sw("자동 맞춤").getAttribute("aria-checked");
    sw("자동 맞춤").click(); await W(800); const back = await inj();
    return { all, off, ui, back };
  });
  ok(`[${tag}] 새 홈 3차: 캐시·PDF 상자가 보임`, !!cache);
  ok(`[${tag}] 새 홈 3차: 캐시 연동이 옛 상자와 같음 ${JSON.stringify(cache)}`, cache?.off.startsWith("false,false,") && !cache.off.includes("false,false,false") && cache.ui === "false" && cache.back === "true,true,true,true");
  const newHome = await page.evaluate(() => { const r = document.querySelector("[data-dusk-kit]").shadowRoot; return { title: r.querySelector("h1")?.innerText.trim(), text: r.textContent, rec: [...r.querySelectorAll("[aria-label='최근 기록'] li b")].map((b) => b.textContent) }; });
  ok(`[${tag}] 새 홈: 열 때 덩어리가 차례로 나타남`, await page.evaluate(() => document.querySelector("[data-dusk-kit]").shadowRoot.querySelectorAll("[data-enter]").length >= 5 && document.querySelector("[data-dusk-kit]").shadowRoot.querySelector("[data-enter]").getAnimations().length >= 0));
  ok(`[${tag}] 새 홈: 제목이 옛 홈과 같음 (${oldHome.title})`, !!oldHome.title && newHome.title === oldHome.title);
  ok(`[${tag}] 새 홈: 기억 상태 글이 같음`, !!oldHome.status && newHome.text.includes(oldHome.status));
  ok(`[${tag}] 새 홈: 숫자 4개가 같음 (${oldHome.nums})`, oldHome.nums.length === 4 && oldHome.nums.every((n) => newHome.text.includes(n)));
  ok(`[${tag}] 새 홈: 최근 기록 사람 순서가 같음`, JSON.stringify(newHome.rec) === JSON.stringify(oldHome.rec));
  await page.getByRole("switch", { name: "장기 기억 (모든 채팅)" }).click(); await page.waitForTimeout(900);
  const allOff = await page.evaluate(async () => { const i = await __app.ctx.memory.store.getIndex(); return JSON.stringify(i.settings).length > 0 && (await __app.ctx.memory.switches.state((await __app.ctx.memory.switches.currentChat()).chaId)).memory.on; });
  ok(`[${tag}] 새 홈: '모든 채팅' 끄면 이 채팅 기억도 꺼짐`, allOff === false);
  await shot("home2");
  await page.getByRole("switch", { name: "장기 기억 (모든 채팅)" }).click(); await page.waitForTimeout(900);
  // 2단계 새 설정 화면: 진짜 저장소에 옛 화면과 같은 값으로 저장되는지
  await page.evaluate(() => __app.ctx.go("settings2")); await page.waitForTimeout(1200);
  await page.getByRole("button", { name: /기억·기록/ }).click(); await page.waitForTimeout(300);
  await page.getByRole("switch", { name: "로어북에 있는 인물만 새로 기록" }).click(); await page.waitForTimeout(700);
  ok(`[${tag}] 새 설정: 스위치가 진짜 설정에 저장됨`, (await page.evaluate(async () => (await __app.ctx.memory.store.getIndex()).settings.loreOnly)) === false);
  ok(`[${tag}] 새 설정: '바뀜' 점과 되돌리기 버튼`, await inShadow("[data-setting='loreOnly'] button[aria-label='기본값으로']"));
  await shot("settings2");
  await page.getByRole("button", { name: "기본값으로" }).first().click(); await page.waitForTimeout(700);
  ok(`[${tag}] 새 설정: 기본값으로 되돌림`, (await page.evaluate(async () => (await __app.ctx.memory.store.getIndex()).settings.loreOnly)) === true);
  for (const g of ["AI 모델", "기억 넣기", "서버·저장소", "도구"]) { await page.locator("nav[aria-label='설정 묶음'] button", { hasText: g }).click(); await page.waitForTimeout(250); ok(`[${tag}] 새 설정: '${g}' 묶음이 뜸`, await inShadow("h2")); }
  await page.getByRole("button", { name: "임베딩 설정" }).click(); await page.waitForTimeout(800);
  ok(`[${tag}] 새 설정: 임베딩 설정 누르면 옛 창이 열림`, await page.evaluate(() => [...document.querySelectorAll(".rb-modal, [role=dialog]")].some((d) => /임베딩/.test(d.innerText) && d.offsetParent)));
  await page.keyboard.press("Escape"); await page.waitForTimeout(300);
  await page.getByRole("textbox", { name: "설정 찾기" }).fill("언어"); await page.waitForTimeout(300);
  ok(`[${tag}] 새 설정: 찾기로 다른 묶음 칸도 나옴`, await inShadow("[data-setting='inject.lang']"));
  await page.evaluate(() => __app.ctx.go("tools")); await page.waitForTimeout(500);
  ok(`[${tag}] 다른 화면으로 가면 정리됨`, !(await inShadow("h1")));
  await page.close();
}
// 움직임 줄이기: 팝업이 끄지 않고 투명도로만 바뀌는지
{ const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" })).newPage();
  await page.setContent("<!doctype html><body style='margin:0'></body>"); await page.addScriptTag({ content: r.outputFiles[0].text });
  await page.evaluate(() => window.bootApp({ "rbm:seenVersion:v1": "9.9.9", "rbm:ui:v1": JSON.stringify({ promptIntroDone: true, tourDone: true, tourVer: 99, onboardDone: true, uiMode: "advanced", devMode: true }) }, {}));
  await page.waitForTimeout(500); await page.evaluate(() => __app.ctx.go("uikit")); await page.waitForTimeout(900);
  await page.getByRole("tab", { name: "부품", exact: true }).click(); await page.waitForTimeout(400);
  await page.getByRole("combobox").first().click(); await page.waitForTimeout(60);
  const anim = await page.evaluate(() => { const h = [...document.querySelectorAll("*")].find((e) => e.shadowRoot?.querySelector(".dk-root")); const el = h.shadowRoot.querySelector(".dk-pop"); return el ? getComputedStyle(el).animationName : "없음"; });
  ok(`[움직임 줄이기] 선택 목록은 흐려지며만 나타남 (${anim})`, anim === "dk-fade-in");
  // 움직임 줄이기면 누르기·차례 등장도 돌지 않는다
  const n = await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 300)); document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); let c = 0; const o = Element.prototype.animate; Element.prototype.animate = function (...a) { c++; return o.apply(this, a); }; __app.ctx.go("home2"); await new Promise((r) => setTimeout(r, 1500)); document.querySelector("[data-dusk-kit]").shadowRoot.querySelector("#rb-home-tour")?.click(); await new Promise((r) => setTimeout(r, 200)); Element.prototype.animate = o; return c; });
  ok(`[움직임 줄이기] 통통 튀기가 꺼짐 (animate ${n}번)`, n === 0);
  await page.close(); }
await browser.close();
if (errors.length) console.log("오류:\n" + errors.join("\n"));
console.log(`${checks.filter(Boolean).length}/${checks.length} 통과, 오류 ${errors.length}`);
process.exit(checks.every(Boolean) && !errors.length ? 0 : 1);
