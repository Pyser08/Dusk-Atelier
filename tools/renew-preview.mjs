// 12-21 애드온 리뉴얼(관리·AI 제작·채팅 테마·쉬운 로어북·작은 화면들·위젯 홈) 미리보기: 가짜 리스 api로 진짜 앱을 띄우고
//   위 막대에서 화면을 고르고 '새 UI / 원래 UI'를 바꿔 하나씩 눌러 본다. 실제 사용자 데이터는 없다.
// 실행: node tools/renew-preview.mjs <출력 폴더>
import fs from "node:fs";
import path from "node:path";
import { build } from "esbuild";
import { buildKitCss } from "../ui-kit/build-css.mjs";
const OUT = process.argv[2] ?? "tools/renew-preview/out";
fs.mkdirSync(OUT, { recursive: true });
await buildKitCss();
const r = await build({ entryPoints: ["tests/e2e/app.entry.js"], bundle: true, write: false, format: "iife", platform: "browser", minify: true, logLevel: "error",
  define: { __VERSION__: '"preview"', __CHANGELOG__: '""', "process.env.NODE_ENV": '"production"' }, alias: { fflate: path.resolve("src/vendor/fflate.js") }, loader: { ".json": "json" } });
fs.writeFileSync(path.join(OUT, "app.js"), r.outputFiles[0].text);
// [애드온, [[탭 id, 이름], …]]
const GROUPS = JSON.parse(fs.readFileSync(new URL("./renew-tabs.json", import.meta.url), "utf8"));
const btn = (t, l) => `<button data-t="${t}">${l}</button>`;
fs.writeFileSync(path.join(OUT, "index.html"), `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Dusk 애드온 리뉴얼 미리보기</title>
<meta name="claude:search" content="Dusk Atelier 플러그인의 애드온 화면 리뉴얼(관리·AI 제작·채팅 테마·쉬운 로어북·작은 화면들·위젯 홈)을 예시 데이터로 띄운 미리보기. 위 막대에서 화면을 고르고 새 UI와 원래 UI를 바꿔 비교한다.">
<style>html,body{margin:0;background:#0f0f11;color:#e8e8ea;font:14px/1.5 system-ui,sans-serif}
#bar{position:sticky;top:0;z-index:2147483000;display:flex;flex-direction:column;gap:6px;padding:8px 10px;background:#18181b;border-bottom:1px solid #2a2a2f;font-size:12px}
#bar .r{display:flex;gap:6px;align-items:center;overflow-x:auto;scrollbar-width:none}#bar .r::-webkit-scrollbar{display:none}
#bar b{color:#ff8a6b;white-space:nowrap}#bar i{font-style:normal;color:#71717a;white-space:nowrap;margin-left:4px}
#bar button{border:1px solid #3a3a40;background:#232328;color:#e8e8ea;border-radius:999px;padding:4px 10px;font:inherit;cursor:pointer;white-space:nowrap}
#bar button.on{background:#ff8a6b;color:#111;border-color:#ff8a6b}#ui button.on{background:#e8e8ea;color:#111}
#wait{padding:40px;text-align:center;color:#a1a1aa}</style></head>
<body><div id="bar"><div class="r"><b>미리보기</b><span id="ui">${btn("new", "새 UI")}${btn("old", "원래 UI")}</span><i>예시 데이터 · 저장되지 않아요</i></div>
<div class="r" id="tabs">${GROUPS.map(([g, ts]) => `<i>${g}</i>` + ts.map(([t, l]) => btn(t, l)).join("")).join("")}</div></div><div id="wait">불러오는 중…</div>
<script src="app.js"></script>
<script>{
  let tab = ${JSON.stringify(GROUPS[0][1][0][0])}, old = /[?&]old/.test(location.search);
  const paint = () => { for (const b of document.querySelectorAll("#tabs button")) b.classList.toggle("on", b.dataset.t === tab); for (const b of document.querySelectorAll("#ui button")) b.classList.toggle("on", (b.dataset.t === "old") === old); };
  const show = () => { const ctx = window.__app?.ctx; if (!ctx) return; window.__duskOldUI = old; window.__duskMemHubDraft = !old; if (ctx.state._intro) ctx.state._intro = {}; ctx.win?.toggleAttribute?.("data-dk-old", old); const [t, sub] = tab.split("/"); ctx.go(t, sub ?? null); paint(); };
  window.__duskShow = (t, o) => { if (t) tab = t; if (o !== undefined) old = !!o; show(); };
  document.getElementById("tabs").addEventListener("click", (e) => { const b = e.target.closest("button[data-t]"); if (b) { tab = b.dataset.t; show(); } });
  document.getElementById("ui").addEventListener("click", (e) => { const b = e.target.closest("button[data-t]"); if (b) { old = b.dataset.t === "old"; show(); } });
  window.__duskOldUI = old;
  // 미리보기 전용 예시: 연동한 플러그인 둘(하나는 적용 대기)과 Dusk 기능 허용 둘
  const seed = async () => { const ctx = window.__app.ctx, ps = ctx.api.pluginStorage, J = (k, v) => ps.setItem(k, JSON.stringify(v));
    await J("da_interop:reg:tr", { spec: 1, id: "tr", name: "번역기 플러스", pluginName: "tts_helper", version: "1.3.0", updatedAt: Date.now() - 864e5, appliedRev: 1, values: { lang: "ko", auto: true, tone: "존댓말" },
      fields: [{ key: "lang", label: "번역할 언어", type: "select", options: [{ value: "ko", label: "한국어" }, { value: "ja", label: "일본어" }] }, { key: "auto", label: "자동 번역", type: "toggle" }, { key: "tone", label: "말투", type: "text" }], presets: [{ name: "기본", values: {} }, { name: "소설체", values: { tone: "소설체" } }] });
    await J("da_interop:reg:sum", { spec: 1, id: "sum", name: "자동 요약", pluginName: "risupot", version: "0.9.2", appliedRev: 1, values: { len: "짧게" }, fields: [{ key: "len", label: "요약 길이", type: "text" }], presets: [] });
    await J("da_interop:patch:sum", { rev: 2, values: { len: "길게" }, updatedAt: Date.now() });
    const perms = { "tts_helper": { allow: true, at: Date.now() - 36e5 }, "unknown-tool": { allow: false, at: Date.now() - 864e5 } };
    ctx.bridge ??= { perms: async () => perms, setPerm: async (id, v) => { if (v == null) delete perms[id]; else perms[id] = { allow: v, at: Date.now() }; } };
  };
  const ui = { promptIntroDone: true, tourDone: true, tourVer: 99, onboardDone: true, onboardVer: 99, uiMode: "advanced", devMode: true, simpleNoticeDone: true };
  window.bootApp({ "rbm:seenVersion:v1": "9.9.9", "rbm:ui:v1": JSON.stringify(ui) }, { memory: true, story: true, onboard: true, mods: true, widgetHome: true, easylore: true, modcompat: true, innerthought: true, protlink: true, protlinkKeepDb: true, stealth: true })
    .then(async () => { document.getElementById("wait").remove(); await seed(); show(); })
    .catch((e) => { document.getElementById("wait").textContent = "열지 못했어요: " + (e && e.message || e); });
}</script></body></html>
`);
console.log(`미리보기: ${OUT}/index.html (${(r.outputFiles[0].text.length / 1024).toFixed(0)} KB)`);
