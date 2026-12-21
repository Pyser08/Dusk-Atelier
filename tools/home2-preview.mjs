// 새 홈(home2) 미리보기 페이지: 가짜 리스 api(시험용 app.entry.js, 예시 봇·채팅)로 진짜 앱을 띄우고 새 홈을 연다.
// 사용자가 폰에서 단계마다 눌러 보는 용도(12-18 홈 5차). 실제 사용자 데이터는 없다.
// 실행: node tools/home2-preview.mjs [출력 폴더=tools/home2-preview/out] [단계 이름]
import fs from "node:fs";
import path from "node:path";
import { build } from "esbuild";
import { buildKitCss } from "../ui-kit/build-css.mjs";
const OUT = process.argv[2] ?? "tools/home2-preview/out", STEP = process.argv[3] ?? "", START = process.argv[4] ?? "home";   // 처음 열 화면(예: memory)
fs.mkdirSync(OUT, { recursive: true });
await buildKitCss();
const r = await build({ entryPoints: ["tests/e2e/app.entry.js"], bundle: true, write: false, format: "iife", platform: "browser", minify: true, logLevel: "error",
  define: { __VERSION__: '"preview"', __CHANGELOG__: '""', "process.env.NODE_ENV": '"production"' }, alias: { fflate: path.resolve("src/vendor/fflate.js") }, loader: { ".json": "json" } });
fs.writeFileSync(path.join(OUT, "app.js"), r.outputFiles[0].text);
const esc = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
fs.writeFileSync(path.join(OUT, "index.html"), `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Dusk 새 홈 미리보기</title>
<meta name="claude:search" content="Dusk Atelier 플러그인의 새 홈 화면을 예시 데이터로 띄운 미리보기. 위젯 격자로 놓인 바로가기·숫자·최근 기록·빠른 설정을 눌러 보고 홈 꾸미기를 시험한다. 어두운 무채색 바탕에 산호색 포인트.">
<style>html,body{margin:0;background:#0f0f11;color:#e8e8ea;font:14px/1.5 system-ui,sans-serif}
#bar{position:sticky;top:0;z-index:2147483000;display:flex;gap:8px;align-items:center;padding:8px 12px;background:#18181b;border-bottom:1px solid #2a2a2f;font-size:13px}
#bar{flex-wrap:wrap}#bar b{color:#ff8a6b;white-space:nowrap}#bar>span:not(#vsel){color:#a1a1aa;min-width:0;flex:1 1 120px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#vsel{flex-wrap:wrap}#wait{padding:40px;text-align:center;color:#a1a1aa}</style></head>
<body><div id="bar"><b>미리보기</b><span>${esc(STEP || "새 홈")} · 예시 데이터</span>${START === "memory" ? '<span style="margin-left:auto;display:flex;gap:6px" id="vsel">' + [["hub", "기억 개요 (새)"], ["hubold", "기억 개요 (원래)"], ["", "장기 기억 첫 화면"], ["wiki5", "위키 시안 5"], ["wiki4", "위키 시안 4"], ["story", "이야기"], ["tools", "도구"], ["settings", "설정"]].map(([v, l], i) => `<button data-v="${v}" style="border:1px solid #3a3a40;background:${v !== "" ? "#232328" : "#ff8a6b"};color:${v !== "" ? "#e8e8ea" : "#111"};border-radius:999px;padding:4px 10px;font:inherit;font-size:12px;cursor:pointer;white-space:nowrap">${l}</button>`).join("") + "</span>" : ""}${START === "manage-home" ? '<span style="margin-left:auto;display:flex;gap:6px" id="msel">' + [["hub", "관리 개요"], ["characters", "캐릭터"], ["modules", "모듈"], ["plugins", "플러그인"]].map(([v, l]) => `<span style="display:inline-flex;border:1px solid #3a3a40;border-radius:999px;overflow:hidden"><button data-m="${v}" data-new="1" style="border:0;background:${v === "hub" ? "#ff8a6b" : "#232328"};color:${v === "hub" ? "#111" : "#e8e8ea"};padding:4px 10px;font:inherit;font-size:12px;cursor:pointer;white-space:nowrap">${l} (새)</button><button data-m="${v}" style="border:0;border-left:1px solid #3a3a40;background:#232328;color:#a1a1aa;padding:4px 8px;font:inherit;font-size:12px;cursor:pointer;white-space:nowrap">원래</button></span>`).join("") + "</span>" : ""}</div><div id="wait">불러오는 중…</div>
<script src="app.js"></script>
<script>document.getElementById("vsel")?.addEventListener("click", (e) => { const b = e.target.closest("button[data-v]"); if (!b) return; const v = b.dataset.v; const ctx = window.__app.ctx; if (v === "hub" || v === "hubold") { window.__duskMemHubDraft = v === "hub"; ctx.go("memory-home"); } else { if (ctx.state.tab !== "memory") ctx.go("memory"); window.__duskMemPage = v === "wiki4" ? "" : v; window.dispatchEvent(new Event("dusk:memvariant")); if (v === "wiki4") setTimeout(() => { const find = (r) => { const e = r.querySelector?.("#rb-mem-go-wiki"); if (e) return e; for (const x of r.querySelectorAll?.("*") ?? []) if (x.shadowRoot) { const f = find(x.shadowRoot); if (f) return f; } return null; }; find(document)?.click(); }, 350); } for (const x of document.querySelectorAll("#vsel button")) { const on = x === b; x.style.background = on ? "#ff8a6b" : "#232328"; x.style.color = on ? "#111" : "#e8e8ea"; } });</script>
<script>{
  const TAB = { hub: "manage-home", characters: "characters", modules: "modules", plugins: "plugins" };
  const paint = (v, nw) => { for (const x of document.querySelectorAll("#msel button")) { const on = x.dataset.m === v && !!x.dataset.new === nw; x.style.background = on ? "#ff8a6b" : "#232328"; x.style.color = on ? "#111" : (x.dataset.new ? "#e8e8ea" : "#a1a1aa"); } };
  const show = (v, nw) => { const ctx = window.__app.ctx; ctx.go(TAB[v]); paint(v, nw); if (!nw) return; setTimeout(() => { const host = document.createElement("div"); ctx.main.replaceChildren(host); window.__duskDrafts.manage(ctx, host, v, (k) => show(k === "protlink" ? "hub" : k, true)); const hide = () => { ctx.detail?.replaceChildren(); if (ctx.detail) ctx.detail.hidden = true; }; hide(); setTimeout(hide, 900); }, 350); };
  window.__duskManShow = show;
  document.getElementById("msel")?.addEventListener("click", (e) => { const b = e.target.closest("button[data-m]"); if (b) show(b.dataset.m, !!b.dataset.new); });
}</script>
<script>{
  window.__duskMemHubDraft = !/[?&]old/.test(location.search);   // 기억 개요: 새 화면이 기본, 주소 끝에 ?old면 원래 화면
  const ui = { promptIntroDone: true, tourDone: true, tourVer: 99, onboardDone: true, onboardVer: 99, uiMode: "advanced", devMode: true, simpleNoticeDone: true };
  window.bootApp({ "rbm:seenVersion:v1": "9.9.9", "rbm:ui:v1": JSON.stringify(ui) }, { memory: true, story: true, onboard: true })
    .then(() => { document.getElementById("wait").remove(); window.__app.ctx.go(${JSON.stringify(START)}); if (${JSON.stringify(START)} === "manage-home") window.__duskManShow("hub", true); })
    .catch((e) => { document.getElementById("wait").textContent = "열지 못했어요: " + (e && e.message || e); });
}</script></body></html>
`);
console.log(`미리보기: ${OUT}/index.html (${(r.outputFiles[0].text.length / 1024).toFixed(0)} KB)`);
