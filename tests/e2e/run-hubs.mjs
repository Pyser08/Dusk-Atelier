// 홈·개요(1.8.3 목업 1): 상태 카드 숫자, 작은 바로가기 4칸, 이어서 하기 칩, 개요 목록 행 (실제 클릭)
import { createRequire } from "node:module";
import { build } from "/opt/npm-tools/node_modules/esbuild/lib/main.js";
const { chromium } = createRequire("/opt/npm-tools/node_modules/")("playwright");
const r = await build({ entryPoints: ["tests/e2e/app.entry.js"], bundle: true, write: false, format: "iife", platform: "browser", logLevel: "error", define: { __VERSION__: '"test"', __CHANGELOG__: '""' }, alias: { fflate: process.cwd() + "/src/vendor/fflate.js" }, loader: { ".json": "json" } });
const out = [], ok = (n, c, x = "") => { out.push(c); console.log((c ? "✔ " : "✘ ") + n + (c ? "" : "  → " + x)); };
const browser = await chromium.launch();
const errs = [];
for (const [tag, vp] of [["PC", { width: 1280, height: 800 }], ["모바일", { width: 390, height: 844 }]]) {
  const page = await (await browser.newContext({ viewport: vp, ...tag === "모바일" ? { hasTouch: true, isMobile: true } : {} })).newPage(); page.setDefaultTimeout(5000);
  page.on("pageerror", (e) => errs.push(e.message));
  await page.setContent("<!doctype html><meta name=viewport content=\"width=device-width,initial-scale=1\"><body style='margin:0'></body>"); await page.addScriptTag({ content: r.outputFiles[0].text });
  await page.evaluate(() => window.bootApp({ "rbm:seenVersion:v1": "9.9.9", "rbm:ui:v1": JSON.stringify({ promptIntroDone: true, tourDone: true, tourVer: 99, onboardDone: true }) }, { memory: true, story: true, mods: true }));
  await page.waitForTimeout(600);
  const vis = (sel) => page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.offsetParent).length, sel);
  const nav = async (label) => { await page.evaluate((l) => [...document.querySelectorAll(".rb-nav a, .rb-tabbar a")].filter((a) => a.offsetParent).find((a) => a.textContent.trim().startsWith(l)).click(), label); await page.waitForTimeout(600); };
  ok(`[${tag}] 홈 숫자 위젯 4칸(2.2.0)`, (await vis(".rb-hnum")) === 4, String(await vis(".rb-hnum")));
  ok(`[${tag}] 저장된 기억 숫자 = 6`, (await page.locator(".rb-hnum b").first().textContent()) === "6");
  ok(`[${tag}] 바로가기 위젯 4칸`, (await vis(".rb-hgrid2 .rb-htile")) === 4);
  ok(`[${tag}] 이어서 하기 칩(인물 위키 2 · 분석 · 가져오기)`, (await page.locator(".rb-hcont .rb-chip").allTextContents()).join("|") === "호시노 인물 위키|시로코 인물 위키|지난 대화 분석|봇·모듈 가져오기", (await page.locator(".rb-hcont .rb-chip").allTextContents()).join("|"));
  ok(`[${tag}] 빠른 설정 토글 유지 + 처음 둘러보기 유지`, (await page.locator(".rb-story-helper [role=switch]").count()) >= 2 && (await page.locator(".rb-story-helper #rb-dice-row").count()) === 1 && (await page.locator("#rb-home-tour").count()) === 1);
  await page.locator(".rb-hcont .rb-chip", { hasText: "시로코 인물 위키" }).click(); await page.waitForTimeout(700);
  ok(`[${tag}] 인물 위키 칩 → 기억 기록 보기`, await page.evaluate(() => !!document.querySelector(".rb-mem2[data-page=detail]")));
  await nav("홈");
  if (tag === "모바일") {
    await nav("기억");
    // 12-21 4안(새 UI, 그림자 DOM 안): 기능 다섯 칸(칸마다 열기) + 이 채팅 카드 + 처음이라면 세 걸음. playwright 로케이터는 열린 그림자 DOM을 뚫는다
    const hubN = await page.locator("button.rb-hubrow[data-tab]").count(), hubT = await page.locator("text=어디로 갈까요?").count(), hubS = await page.locator("text=처음이라면 이렇게 시작해요").count();
    ok(`[모바일] 기억 개요(12-21 4안): 기능 5칸 + 처음이라면, 위 칩 줄 숨김`, hubN === 5 && hubT === 1 && hubS === 1 && (await vis(".rb-morenav")) === 0, `칸 ${hubN} 제목 ${hubT} 걸음 ${hubS} chip ${await vis(".rb-morenav")}`);
    await nav("작업실");
    ok(`[모바일] 작업실 개요(2.2.0): 하는 일별 묶음 + 최근·고정`, (await vis(".rb-wgroups .rb-wgroup")) >= 3 && (await vis(".rb-wgroups .rb-hubrow")) >= 5 && (await vis(".rb-wgroup.k-recent")) === 1 && (await vis(".rb-wgroup.k-pin")) === 1);
    await nav("관리");
    ok(`[모바일] 관리 개요: 개수 표시`, /\d+\s*명/.test(await page.locator(".rb-mantile.k-characters .big").textContent()));
    await page.locator(".rb-hubrow", { hasText: /^모듈/ }).first().click(); await page.waitForTimeout(500);
    ok(`[모바일] 안쪽 화면에서는 위 칩 줄 보임`, (await vis(".rb-morenav")) === 1);
  }
  await page.close();
}
ok("오류 없음", !errs.length, errs.join(";"));
await browser.close();
process.exit(out.every(Boolean) ? 0 : 1);
