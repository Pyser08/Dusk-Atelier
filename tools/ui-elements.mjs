// UI 리뉴얼: 지금 화면의 '모든 요소'를 기록한다(0단계는 입력 칸만 셌다).
// 화면(탭)·하위 탭마다 본문(ctx.main) 안의 제목·접이식·입력 칸·버튼·링크·안내 글을 순서대로 뽑는다. 틀(위 막대·옆 메뉴)은 'frame'으로 한 번만.
// 팝업 창은 눌러서 열지 않고 소스에서 찾는다(지우기·초기화 같은 버튼을 누르지 않으려고) → popups.
// 실행: node tools/ui-elements.mjs  → HandOff/ui-elements/elements.json · ELEMENTS.md(상태표는 status.json과 합쳐 만든다)
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { build } from "/opt/npm-tools/node_modules/esbuild/lib/main.js";
const { chromium } = createRequire("/opt/npm-tools/node_modules/")("playwright");

const OUT = "HandOff/ui-elements";
mkdirSync(OUT, { recursive: true });
const r = await build({ entryPoints: ["tests/e2e/app.entry.js"], bundle: true, write: false, format: "iife", platform: "browser", logLevel: "error", define: { __VERSION__: '"snapshot"', __CHANGELOG__: '""' }, alias: { fflate: process.cwd() + "/src/vendor/fflate.js" }, loader: { ".json": "json" } });
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
page.setDefaultTimeout(4000);
const errors = []; page.on("pageerror", (e) => errors.push(e.message));
await page.setContent("<!doctype html><body style='margin:0'></body>");
await page.addScriptTag({ content: r.outputFiles[0].text });
await page.evaluate(() => window.bootApp(
  { "rbm:seenVersion:v1": "9.9.9", "rbm:ui:v1": JSON.stringify({ promptIntroDone: true, tourDone: true, tourVer: 99, onboardDone: true, uiMode: "advanced", devMode: true, experimental: true }) },
  { memory: true, story: true, mods: true, cards: true, host: true, erosync: true, provider: true, protlink: true, stealth: true, modcompat: true, easylore: true, innerthought: true, widgetHome: true, skills: true }));
await page.waitForTimeout(800);

// 한 화면에서 요소를 보이는 순서대로. root 밖(틀)은 따로.
const collect = (scope) => page.evaluate((scope) => {
  const main = __app.ctx.main, root = scope === "frame" ? main.closest(".rb-win") ?? document.body : main;
  // 시각·날짜는 화면을 열 때마다 바뀌므로 지운다(같은 요소가 다르게 보이지 않게)
  const clean = (s) => (s || "").replace(/\d{1,2}:\d{2}(:\d{2})?\s*(AM|PM)?/g, "{시각}").replace(/\d{4}[.-]\s?\d{1,2}[.-]\s?\d{1,2}\.?/g, "{날짜}").replace(/\s+/g, " ").trim().slice(0, 80);
  const inMain = (el) => main.contains(el);
  const labelOf = (el) => {
    const a = el.getAttribute("aria-label") || el.getAttribute("title"); if (a) return clean(a);
    if (el.id) { const l = document.querySelector(`label[for="${CSS.escape(el.id)}"]`); if (l) return clean(l.textContent); }
    // innerText: 줄로 나뉜 글('기록 보기' / '인물별 전체 기록')이 붙지 않게 — 첫 줄은 이름, 나머지는 설명으로
    if (/^(BUTTON|A|SUMMARY|H\d)$/.test(el.tagName) || el.getAttribute("role") === "button") { const [a, ...b] = (el.innerText || el.textContent).split("\n").map((x) => x.trim()).filter(Boolean); return clean(b.length ? `${a} — ${b.join(" ")}` : a); }
    const wrap = el.closest("label, .rb-mem-field, .rb-row, li, div");
    return clean(wrap?.querySelector("span, b, strong")?.innerText || wrap?.innerText || el.placeholder);
  };
  const kindOf = (el) => {
    const t = el.tagName, role = el.getAttribute("role");
    if (/^H[1-4]$/.test(t)) return "제목";
    if (t === "SUMMARY") return "접이식";
    if (role === "switch" || el.type === "checkbox") return "스위치";
    if (t === "SELECT") return "고르기";
    if (t === "TEXTAREA") return "긴 글 칸";
    if (t === "INPUT") return ({ number: "숫자 칸", range: "막대", search: "찾기 칸", file: "파일 칸", radio: "하나 고르기", color: "색 칸" })[el.type] ?? "글 칸";
    if (role === "tab") return "탭";
    if (t === "A") return "링크";
    if (t === "BUTTON" || role === "button") return "버튼";
    if (t === "P" || el.classList.contains("rb-muted")) return "안내 글";
    return "";
  };
  const sel = "h1,h2,h3,h4,summary,input,select,textarea,[role=switch],[role=tab],a[href],button,[role=button],p";
  const list = [], seen = new Set();
  for (const el of root.querySelectorAll(sel)) {
    if (scope === "frame" ? inMain(el) : false) continue;
    if (!el.getClientRects().length || el.type === "hidden" || seen.has(el)) continue;
    if (el.closest("[role=switch]") && el.getAttribute("role") !== "switch") continue;   // 스위치 안의 버튼 겹침
    if (el.tagName === "INPUT" && el.closest("[role=switch]")) continue;
    seen.add(el);
    const kind = kindOf(el); if (!kind) continue;
    // 옛 화면의 ‘기본 600’ 꼬리표(defHint)는 이름에서 떼어 def로
    let label = kindOf(el) === "안내 글" ? clean(el.innerText) : labelOf(el), def = "";
    label = label.replace(/\s*기본 ([\d,.]+)$/, (_, d) => { def = d; return ""; });
    if (kind === "안내 글" && label.length < 4) continue;
    const first = (x) => clean((x?.innerText || x?.textContent || "").split("\n").map((s) => s.trim()).filter(Boolean)[0]);
    // 묶음 이름의 숫자(‘시로코 · 4건’)는 데이터라 N으로
    const section = (first(el.closest("details")?.querySelector("summary")) || first(el.closest("section")?.querySelector("h2,h3,h4"))).replace(/\d[\d,]*/g, "N").slice(0, 40);
    const e = { kind, label: label || "(이름 없음)", section: section === label ? "" : section, ...(def ? { def } : {}) };
    // 같은 칸이 데이터 줄마다 되풀이되면(기록 줄·로어 줄) 한 번만 적고 개수만 센다
    const same = list.find((x) => x.kind === e.kind && x.label === e.label && x.section === e.section);
    if (same) { same.n = (same.n ?? 1) + 1; continue; }
    list.push(e);
  }
  return list;
}, scope);

const screens = [];
// 탭 하나 안에서 버튼으로 들어가는 안쪽 페이지(상태만 바꿔서 연다). 새로 찾으면 여기에 더한다.
const INNER = [
  ...["home", "settings", "adv"].map((k) => ({ tab: "memory", id: `memory/memory@pot:${k}`, label: `인물 위키 설정 · ${k}`, set: (k) => { __app.ctx.state.mem = { ...(__app.ctx.state.mem ?? {}), page: "pot", potTab: k }; }, arg: k, noSub: true })),
  ...["detail", "bots", "skills", "me", "erosync"].map((p) => ({ tab: "memory", id: `memory/memory@${p}`, label: `장기 기억 · ${p}`, set: (p) => { __app.ctx.state.mem = { ...(__app.ctx.state.mem ?? {}), page: p, potTab: undefined }; }, arg: p })),
];
const NEW_SCREENS = ["uikit", "settings2", "home2"];   // 리뉴얼로 새로 만든 화면은 '지금 화면' 기록에서 뺀다
const tabs0 = (await page.evaluate(() => (__app.ctx.tabs ?? []).map((t) => ({ id: t.id, label: t.label, section: t.section ?? "" })))).filter((t) => !NEW_SCREENS.includes(t.id));
const tabs = tabs0.flatMap((t) => [t, ...INNER.filter((x) => x.tab === t.id).map((x) => ({ ...t, inner: x }))]);
const SUB = "[role=tab], .rb-prov > .rb-seg button";
for (const t of tabs) {
  try {
    await page.evaluate(() => { if (__app.ctx.state.mem) __app.ctx.state.mem.page = "home"; });
    if (t.inner) await page.evaluate(`(${t.inner.set})(${JSON.stringify(t.inner.arg)})`);
    await page.evaluate((id) => __app.ctx.go(id), t.id); await page.waitForTimeout(900);
    const subs = t.inner?.noSub ? [] : await page.evaluate((S) => [...__app.ctx.main.querySelectorAll(S)].filter((b) => b.offsetParent).map((b, i) => ({ i, label: (b.textContent || "").trim().slice(0, 30) })), SUB);
    for (const v of subs.length ? subs : [{ i: -1, label: "" }]) {
      if (v.i >= 0) { await page.evaluate(([S, i]) => [...__app.ctx.main.querySelectorAll(S)].filter((b) => b.offsetParent)[i]?.click(), [SUB, v.i]); await page.waitForTimeout(500); }
      await page.evaluate(() => __app.ctx.main.querySelectorAll("details").forEach((d) => { d.open = true; })); await page.waitForTimeout(300);
      // 펼친 뒤 새로 생긴 접이식도 한 번 더
      await page.evaluate(() => __app.ctx.main.querySelectorAll("details").forEach((d) => { d.open = true; })); await page.waitForTimeout(200);
      const id = `${t.inner ? t.inner.id : `${t.section || "base"}/${t.id}`}${v.label ? "/" + v.label : ""}`;
      const els = await collect("main"), K = (e) => `${e.kind}|${e.section}|${e.label}`, ks = new Set(els.map(K));
      // 다른 길로 들어가도 90% 넘게 같은 화면이면 한 번만 적고, 더 있는 요소만 variants에
      const same = els.length && screens.find((s) => { const o = new Set(s.elements.map(K)); const common = [...ks].filter((k) => o.has(k)).length; return common / Math.max(ks.size, o.size) >= 0.9; });
      if (same) { const o = new Set(same.elements.map(K)); (same.variants ??= []).push({ id, extra: els.filter((e) => !o.has(K(e))) }); continue; }
      screens.push({ id, tab: t.inner ? t.inner.label : t.label, sub: v.label, elements: els });
    }
  } catch (e) { errors.push(`${t.id}: ${e.message.split("\n")[0]}`); }
}
await page.evaluate(() => __app.ctx.go("home")); await page.waitForTimeout(500);
screens.unshift({ id: "frame", tab: "틀(위 막대·옆 메뉴)", sub: "", elements: await collect("frame") });
await browser.close();

// 팝업: 소스에서 창을 여는 함수(open…/…Dialog/…Modal/…Sheet)와 그것을 부르는 화면 파일
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : /\.(js|jsx)$/.test(f) ? [p] : []; });
const files = [...walk("src/ui"), ...walk("addons").filter((p) => !p.includes("/dist/") && !p.endsWith("addons/core.js")   /* 빌드물 */)];
const defs = new Map();
for (const f of files) for (const m of readFileSync(f, "utf8").matchAll(/export (?:async )?function (open\w+|\w+(?:Dialog|Modal|Sheet))\s*\(/g)) defs.set(m[1], f);
const fieldsIn = (f) => (readFileSync(f, "utf8").match(/h\("(input|select|textarea)"|switchEl\(/g) ?? []).length;
const popups = [...defs].map(([name, file]) => ({ name, file, fieldsInFile: fieldsIn(file), usedIn: files.filter((f) => f !== file && new RegExp(`\\b${name}\\s*\\(`).test(readFileSync(f, "utf8"))) })).sort((a, b) => a.file.localeCompare(b.file));

const key = (s, e) => `${s}|${e.kind}|${e.section}|${e.label}`;
writeFileSync(`${OUT}/elements.json`, JSON.stringify({ at: new Date().toISOString().slice(0, 10), screens, popups }, null, 1));
console.log(`화면 ${screens.length}개 · 요소 ${screens.reduce((n, s) => n + s.elements.length, 0)}개 · 팝업 함수 ${popups.length}개 · 오류 ${errors.length}`);
if (errors.length) console.log(errors.slice(0, 10).join("\n"));
export { key };
