// 12-21 리뉴얼 둘러보기: 바뀐 화면을 한 번에 하나씩(이전/다음·몇 번째·한 줄 설명·원래/새 전환). 폰에서도.
//   새 = 이 브랜치, 원래 = 리뉴얼 전 코드(옛 작업 폴더를 인자로), 위젯 홈은 따로 띄운다. 모두 가짜 리스 api·예시 데이터.
// 실행: node tools/walk-preview.mjs <출력 폴더> <옛 작업 폴더(리뉴얼 전 커밋)>
import fs from "node:fs";
import path from "node:path";
import { build } from "esbuild";
import { buildKitCss } from "../ui-kit/build-css.mjs";
const [OUT = "tools/walk/out", OLD] = process.argv.slice(2);
const STEPS = JSON.parse(fs.readFileSync(new URL("./walk-steps.json", import.meta.url), "utf8"));
const bundle = async (root, entry) => (await build({ absWorkingDir: root, entryPoints: [entry], bundle: true, write: false, format: "iife", platform: "browser", minify: true, logLevel: "error",
  define: { __VERSION__: '"preview"', __CHANGELOG__: '""', "process.env.NODE_ENV": '"production"' }, alias: { fflate: path.join(root, "src/vendor/fflate.js") }, loader: { ".json": "json" } })).outputFiles[0].text;
await buildKitCss();
for (const d of ["new", "old", "wh"]) fs.mkdirSync(path.join(OUT, d), { recursive: true });
fs.writeFileSync(path.join(OUT, "new/app.js"), await bundle(process.cwd(), "tests/e2e/app.entry.js"));
if (OLD) fs.writeFileSync(path.join(OUT, "old/app.js"), await bundle(OLD, "tests/e2e/app.entry.js"));
fs.writeFileSync(path.join(OUT, "wh/app.js"), await bundle(process.cwd(), "tests/e2e/widgethome.entry.js"));
// 안쪽 앱 페이지(새·원래 같은 글): 바깥에서 {go} 메시지를 받으면 그 화면으로
const inner = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;background:#0f0f11;color:#e8e8ea;font:14px system-ui}#wait{padding:40px;text-align:center;color:#a1a1aa}</style></head><body><div id="wait">불러오는 중…</div><script src="app.js"></script><script>{
  const OLD = /old/.test(location.pathname);
  window.__duskOldUI = false; window.__duskMemHubDraft = true;
  let ready = false, pending = null;
  const deep = (r, f) => { for (const e of r.querySelectorAll("*")) { if (f(e)) return e; if (e.shadowRoot) { const x = deep(e.shadowRoot, f); if (x) return x; } } return null; };
  const clickTab = (t) => { const vis = (e) => e.getClientRects().length > 0; const cands = []; const walk = (r) => { for (const e of r.querySelectorAll("[role=tab],[role=radio]")) if (vis(e)) cands.push(e); for (const e of r.querySelectorAll("*")) if (e.shadowRoot) walk(e.shadowRoot); }; walk(document);
    const txt = (e) => (e.textContent || "").replace(/[^\\p{L}\\p{N} ]/gu, "").trim(); const e = cands.find((e) => e.getAttribute("role") && txt(e) === t) ?? cands.find((e) => e.getAttribute("role") && txt(e).startsWith(t)); if (!e) return; e.click(); setTimeout(() => e.scrollIntoView?.({ block: "start", behavior: "smooth" }), 250); };
  const go = async (s) => { const ctx = window.__app.ctx; window.__duskMemPage = "";
    if (s.mem) { const m = (ctx.state.mem ??= {}); Object.assign(m, s.mem); if (s.mem.page === "detail") { m.personKey = ""; const cur = await ctx.memory?.switches?.currentChat?.().catch(() => null); if (cur) { m.botId = cur.chaId; m.chatIndex = cur.ti ?? 0; } } }
    if (s.tab === ctx.state.tab && !s.sub) ctx.go("home");
    setTimeout(() => { ctx.go(s.tab, s.sub ?? null);
      if (s.variant) setTimeout(() => { window.__duskMemPage = s.variant; dispatchEvent(new Event("dusk:memvariant")); }, 900);
      if (s.click) setTimeout(() => s.click.forEach((t, i) => setTimeout(() => clickTab(t), i * 500)), 1400);
    }, s.tab === ctx.state.tab ? 60 : 0); };
  addEventListener("message", (e) => { const s = e.data?.walk; if (!s) return; if (ready) go(s); else pending = s; });
  const seed = async () => { const ctx = window.__app.ctx, ps = ctx.api.pluginStorage, J = (k, v) => ps.setItem(k, JSON.stringify(v));
    await J("da_interop:reg:tr", { spec: 1, id: "tr", name: "번역기 플러스", pluginName: "tts_helper", version: "1.3.0", updatedAt: Date.now() - 864e5, appliedRev: 1, values: { lang: "ko", auto: true }, fields: [{ key: "lang", label: "번역할 언어", type: "select", options: [{ value: "ko", label: "한국어" }, { value: "ja", label: "일본어" }] }, { key: "auto", label: "자동 번역", type: "toggle" }], presets: [{ name: "기본", values: {} }] });
    await J("da_interop:reg:sum", { spec: 1, id: "sum", name: "자동 요약", pluginName: "risupot", version: "0.9.2", appliedRev: 1, values: { len: "짧게" }, fields: [{ key: "len", label: "요약 길이", type: "text" }], presets: [] });
    await J("da_interop:patch:sum", { rev: 2, values: { len: "길게" }, updatedAt: Date.now() });
    const perms = { tts_helper: { allow: true, at: Date.now() - 36e5 }, "unknown-tool": { allow: false, at: Date.now() - 864e5 } };
    // 12-21: 본체는 ctx.erosync를 더는 잇지 않는다 — 미리보기에서 NSFW 설정 화면을 보이려고 시험용 가짜를 붙인다
    {     const snap = { ok: true, scope: {}, turnIndex: 5, contentMode: "nsfw", people: [
      { id: "p1", name: "리안", aliases: [], role: "메인", axes: [{ axis: "initiative", base: 60, value: 80 }, { axis: "extremity", base: 30, value: 30 }], interest: 70, sexual: { eroticInterest: 70, sexualOpenness: 55 }, pref: { f: 40, m: 60, x: 0, total: 100 }, nonPerson: false, sfw: false },
      { id: "p2", name: "카엘", aliases: [], role: "주요", axes: [{ axis: "initiative", base: 40, value: 40 }], sexual: null, nonPerson: false, sfw: false },
      { id: "p3", name: "시로코", aliases: [], role: "메인", axes: [{ axis: "initiative", base: 60, value: 80 }, { axis: "extremity", base: 30, value: 30 }], sexual: { eroticInterest: 70, sexualOpenness: 55 }, pref: { f: 40, m: 60, x: 0, total: 100 }, nonPerson: false, sfw: false },
      { id: "p4", name: "호시노", aliases: [], role: "주요", axes: [{ axis: "initiative", base: 40, value: 40 }], sexual: null, nonPerson: false, sfw: false },
      { id: "p5", name: "엑스트라", aliases: [], axes: [], sexual: null }
    ], goals: [{ id: "g2", actor: "p3", actorName: "시로코", target: "p4", targetName: "호시노", type: "flirt", typeLabel: "플러팅", status: "active", priority: 55, objective: "순찰 끝나고 둘이 남기", nextMove: "" },{ id: "g1", actor: "p1", actorName: "리안", target: "p2", targetName: "카엘", type: "sexual_intercourse", typeLabel: "성관계 목표", status: "active", priority: 70, objective: "단둘이 되기", nextMove: "자리를 옮기자고 한다" }],
    rivalries: [{ actor: "p2", actorName: "카엘", rival: "p1", rivalName: "리안", intensity: 40, reason: "" }],
    relations: [{ from: "p3", fromName: "시로코", to: "p4", toName: "호시노", affection: 70, eroticAttraction: 60, hatred: 0 }],
    rests: [{ actor: "p3", actorName: "시로코", target: "p4", targetName: "호시노", until: 8, left: 3 }],
    temp: [{ from: "p3", fromName: "시로코", to: "p4", toName: "호시노", points: [{ turn: 1, a: 50, e: 40, h: 0 }, { turn: 3, a: 60, e: 50, h: 5 }, { turn: 5, a: 70, e: 60, h: 0 }] }] };
    window.__opened = 0;
    ctx.erosync ??= { isRunning: () => true, on: () => true, read: async () => snap, open: async () => true,
      config: async (patch) => { const st = (window.__cf ??= { mode: "normal", frequency: 55, autonomy: 70, goalPersistence: 70, cooldownTurns: 2, maxActorsPerTurn: 2, recentMessages: 14, progressiveFollowUp: true, autoVerifyCharacters: true, autoRefreshProfiles: false, developmentMode: "review" }); if (patch) Object.assign(st, patch); return { ok: true, maxActors: 10, values: { ...st } }; },
      prompts: async (patch) => { const st = (window.__pr ??= { changed: false, text: "기본 글" }); if (patch) { st.changed = !!patch.text; st.text = patch.text || "기본 글"; window.__prLast = patch; } return { ok: true, pages: [{ id: "director", name: "장면 판단", use: "", branchy: true, sections: [{ id: "director.role", title: "역할", desc: "", kind: "common", branches: ["common"], texts: { common: { text: st.text, base: "기본 글", changed: st.changed, missing: [] } } }] }] }; },
      profile: async (op, ...a) => { const w = window; w.__pf ??= { ov: {}, calls: [] }; w.__pf.calls.push([op, ...a]);
        if (op === "get") return { ok: true, id: a[0], name: "시로코", sfw: false, scalars: [{ key: "initiative", label: "주도성", base: 40, override: w.__pf.ov.initiative ?? null, sexual: false }, { key: "sexualOpenness", label: "성적 개방성", base: 55, override: null, sexual: true }],
          eroticInterest: { base: 50, override: null }, gender: { analysed: "여자", override: "" }, cycle: { override: "" }, pref: { base: { female: 10, male: 80, genderless: 10 }, override: null }, changed: false };
        if (op === "edit") { Object.assign(w.__pf.ov, a[1]); return { ok: true }; }
        if (op === "reset") { w.__pf.ov = {}; return { ok: true }; }
        if (op === "status") return { ok: true, running: false, message: "" };
        if (op === "start") return { ok: true, running: true };
        return { ok: true }; },
      guard: () => window.__gd ?? { on: false, obsessionCap: 20, sameTargetTurns: 3, restTurns: 4 }, loadGuard: async () => {}, setGuard: async (v) => { window.__gd = { ...(window.__gd ?? { on: false, obsessionCap: 20, sameTargetTurns: 3, restTurns: 4 }), ...v }; },
      presets: async () => (window.__ps ??= []).slice(),
      savePreset: async (name) => { if (!name.trim()) return { ok: false, reason: "이름을 적어 주세요" }; (window.__ps ??= []).push({ id: "x" + window.__ps.length, name, level: { contentMode: "nsfw" }, config: {}, guard: null }); return { ok: true, replaced: false, list: window.__ps.slice() }; },
      applyPreset: async (id) => { window.__psApplied = id; return { ok: true, name: id }; },
      deletePreset: async (id) => { window.__ps = (window.__ps ?? []).filter((p) => p.id !== id); return window.__ps.slice(); },
      tags: async (id) => (window.__tg ??= {})[id] ?? { likes: [], limits: [] },
      setTags: async (id, v) => { (window.__tg ??= {})[id] = v; window.__tgCalls = (window.__tgCalls ?? 0) + 1; return { ok: true, value: v }; },
      tempTrend: async (v) => { if (typeof v === "boolean") window.__tt = v; return window.__tt ?? true; },
      userTrack: async (v) => { if (typeof v === "boolean") window.__ut = v; return window.__ut ?? false; },
      review: async (op, id) => { const w = window; w.__rv ??= [{ id: "c1", actor: "p3", actorName: "시로코", target: "", targetName: "", scope: "global", trait: "initiative", label: "주도성", direction: "increase", pattern: "", motive: "", stage: "", confidence: 82, evidenceCount: 4, scenes: 3, step: 5, reasons: ["먼저 말을 걸었다"], status: "pending_review" }, { id: "c2", actor: "p3", actorName: "시로코", target: "p4", targetName: "호시노", scope: "relation", trait: "qualitative", label: "행동 경향", direction: "increase", pattern: "둘만 있을 때 말수가 늘어난다", motive: "", stage: "", confidence: 70, evidenceCount: 4, scenes: 3, step: 0, reasons: [], status: "pending_review" }];
        if (op === "list") return { ok: true, items: w.__rv.slice(), mode: "standard_auto" };
        w.__rvCalls = [...(w.__rvCalls ?? []), [op, id]]; w.__rv = w.__rv.filter((x) => x.id !== id); return { ok: true }; },
      undoScene: async () => { window.__undo = (window.__undo ?? 0) + 1; return { ok: true, left: 2, turnIndex: 4 }; },
      content: async (patch) => { const st = (window.__lv ??= { ok: true, contentMode: "nsfw", extremityLimit: "unlimited", nsfwPlus: false, recheck: false, limits: [{ key: "moderate", cap: 20, label: "대화 안에서만" }, { key: "unlimited", cap: 100, label: "제한 없음" }] }); if (patch) Object.assign(st, patch); return { ...st }; } };
    __app.ctx.openErosync = async () => { window.__opened++; return true; }; }
    ctx.bridge ??= { perms: async () => perms, setPerm: async (id, v) => { if (v == null) delete perms[id]; else perms[id] = { allow: v, at: Date.now() }; } }; };
  const ui = { promptIntroDone: true, tourDone: true, tourVer: 99, onboardDone: true, onboardVer: 99, uiMode: "advanced", devMode: true, simpleNoticeDone: true };
  window.bootApp({ "rbm:seenVersion:v1": "9.9.9", "rbm:ui:v1": JSON.stringify(ui) }, { memory: true, story: true, onboard: true, mods: true, widgetHome: true, easylore: true, modcompat: true, innerthought: true, protlink: true, protlinkKeepDb: true, stealth: true })
    .then(async () => { document.getElementById("wait").remove(); await seed().catch(() => {}); ready = true; parent.postMessage({ walkReady: OLD ? "old" : "new" }, "*"); if (pending) go(pending); })
    .catch((e) => { document.getElementById("wait").textContent = "열지 못했어요: " + (e && e.message || e); });
}</script></body></html>`;
fs.writeFileSync(path.join(OUT, "new/index.html"), inner);
fs.writeFileSync(path.join(OUT, "old/index.html"), inner);
fs.writeFileSync(path.join(OUT, "wh/index.html"), `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;background:#0f0f11}</style></head><body><script src="app.js"></script><script>(async () => {
  const api = makeApi({ localStorage: true });
  const chars = [{ chaId: "c1", name: "시로코", desc: "아비도스 학생", chats: [{ message: [{ role: "char", data: "오늘은 어디 가?" }], lastDate: Date.now() - 36e5 }] }, { chaId: "c2", name: "호시노", desc: "아비도스 선배", chats: [{ message: [{ role: "user", data: "선배, 일어나요" }], lastDate: Date.now() - 864e5 }] }];
  api.getDatabase = async () => ({ characters: chars }); api.getCharacterFromIndex = async (i) => chars[i] ?? null;
  const wh = makeWH(api); await wh.set(true); await wh.open();
  const set = (old) => { const sr = document.querySelector("[data-dusk-widgethome]").shadowRoot; sr.querySelector(".app").dataset.surface = old ? "navy" : "home"; const i = sr.querySelector(".wh-intro"); if (i) i.hidden = old; };
  addEventListener("message", (e) => { if (e.data && "whOld" in e.data) set(e.data.whOld); });
  set(/old/.test(location.hash)); parent.postMessage({ walkReady: "wh" }, "*");
})();</script></body></html>`);
// 바깥 둘러보기 페이지
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
fs.writeFileSync(path.join(OUT, "index.html"), `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Dusk 리뉴얼 둘러보기</title>
<meta name="claude:search" content="Dusk Atelier 새 UI 리뉴얼로 바뀐 화면을 하나씩 차례로 보는 둘러보기. 메인 홈, 장기 기억(위키·인물 위키 탭·기억 창), 관리, AI 제작, 채팅 테마, 쉬운 로어북, 작은 화면들, 위젯 홈. 이전·다음으로 넘기고 원래 화면과 바꿔 본다. 예시 데이터.">
<style>
*{box-sizing:border-box}html,body{margin:0;height:100%;background:#0f0f11;color:#ececee;font:14px/1.45 system-ui,-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif}
body{display:flex;flex-direction:column;height:100dvh}
#top{flex:none;display:flex;align-items:center;gap:10px;padding:8px 12px;background:#18181b;border-bottom:1px solid #2a2a2f}
#nav{display:flex;gap:6px;flex:none}
button{font:inherit;cursor:pointer;border-radius:999px;border:1px solid #3a3a40;background:#232328;color:#ececee;padding:7px 14px;transition:transform .15s,background .2s}
button:active{transform:scale(.95)}button:disabled{opacity:.35;cursor:default}
#next{background:#ff8a6b;border-color:#ff8a6b;color:#141414;font-weight:700}
#info{flex:1;min-width:0}
#info .k{display:flex;align-items:baseline;gap:8px;min-width:0}
#cnt{flex:none;font-variant-numeric:tabular-nums;color:#ff8a6b;font-weight:700;font-size:13px}
#grp{flex:none;color:#a1a1aa;font-size:12px}
#ttl{font-weight:800;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#cap{margin:2px 0 0;color:#b4b4bb;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#cap.open{white-space:normal}
#ui{flex:none;display:flex;padding:3px;border-radius:999px;background:#232328;border:1px solid #3a3a40}
#ui button{border:0;background:transparent;padding:5px 12px;font-size:12.5px;color:#a1a1aa}
#ui button.on{background:#ececee;color:#141414;font-weight:700}
#bar{flex:none;height:3px;background:#232328}#bar i{display:block;height:100%;background:#ff8a6b;transition:width .35s cubic-bezier(.2,.8,.2,1)}
#stage{flex:1;position:relative;min-height:0}
#stage iframe{position:absolute;inset:0;width:100%;height:100%;border:0;background:#0f0f11;visibility:hidden}
#stage iframe.on{visibility:visible}
#load{position:absolute;left:50%;top:40%;transform:translate(-50%,-50%);color:#a1a1aa;pointer-events:none}
#jump{flex:none;max-width:140px;background:#232328;color:#ececee;border:1px solid #3a3a40;border-radius:999px;padding:6px 10px;font:inherit;font-size:12.5px}
@media (max-width:720px){#top{flex-wrap:wrap;gap:6px 8px;padding:6px 8px}#info{order:-1;flex-basis:100%}#nav{order:1}#ui{order:2;margin-left:auto}#jump{order:3;max-width:96px}button{padding:6px 12px}#cap{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}}
</style></head><body>
<div id="top">
  <div id="info"><div class="k"><span id="cnt"></span><span id="grp"></span><span id="ttl"></span></div><p id="cap" title="눌러서 다 보기"></p></div>
  <select id="jump" aria-label="바로 가기">${STEPS.map((s, i) => `<option value="${i}">${i + 1}. ${esc(s[0])} · ${esc(s[1])}</option>`).join("")}</select>
  <div id="ui" role="group" aria-label="원래와 새 화면"><button data-o="0" class="on">새 화면</button><button data-o="1">원래</button></div>
  <div id="nav"><button id="prev" aria-label="이전 화면">‹ 이전</button><button id="next" aria-label="다음 화면">다음 ›</button></div>
</div>
<div id="bar"><i></i></div>
<div id="stage"><div id="load">불러오는 중… (처음엔 조금 걸려요)</div></div>
<script>{
  const S = ${JSON.stringify(STEPS)};
  let k = Math.max(0, Math.min(S.length - 1, (parseInt((location.hash.match(/s=(\\d+)/) || [])[1], 10) || 1) - 1)), old = /o=1/.test(location.hash);
  const fr = {}, ready = {};
  const frame = (id) => { if (fr[id]) return fr[id]; const f = document.createElement("iframe"); f.src = id + "/index.html" + (id === "wh" && old ? "#old" : ""); f.title = id === "wh" ? "위젯 홈" : id === "old" ? "원래 화면" : "새 화면"; document.getElementById("stage").append(f); return (fr[id] = f); };
  const $ = (id) => document.getElementById(id);
  const send = () => { const s = S[k][2]; if (s.wh) { const f = frame("wh"); if (ready.wh) f.contentWindow.postMessage({ whOld: old }, "*"); return; } const id = old ? "old" : "new"; const f = frame(id); if (ready[id]) f.contentWindow.postMessage({ walk: s }, "*"); };
  const show = () => { const s = S[k], id = s[2].wh ? "wh" : old ? "old" : "new"; frame(id);
    for (const [n, f] of Object.entries(fr)) f.classList.toggle("on", n === id);
    $("load").style.display = ready[id] ? "none" : "";
    $("cnt").textContent = (k + 1) + " / " + S.length; $("grp").textContent = s[0]; $("ttl").textContent = s[1]; $("cap").textContent = (old ? "원래 화면 · " : "") + s[3]; $("cap").classList.remove("open");
    $("bar").firstElementChild.style.width = ((k + 1) / S.length * 100) + "%"; $("prev").disabled = k === 0; $("next").disabled = k === S.length - 1; $("jump").value = String(k);
    for (const b of document.querySelectorAll("#ui button")) b.classList.toggle("on", (b.dataset.o === "1") === old);
    history.replaceState(null, "", "#s=" + (k + 1) + (old ? "&o=1" : "")); send(); };
  addEventListener("message", (e) => { const r = e.data?.walkReady; if (!r) return; ready[r] = true; if ((S[k][2].wh ? "wh" : old ? "old" : "new") === r) { $("load").style.display = "none"; send(); } });
  $("prev").onclick = () => { if (k > 0) { k--; show(); } }; $("next").onclick = () => { if (k < S.length - 1) { k++; show(); } };
  $("jump").onchange = (e) => { k = +e.target.value; show(); };
  $("ui").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; old = b.dataset.o === "1"; show(); };
  $("cap").onclick = () => $("cap").classList.toggle("open");
  addEventListener("keydown", (e) => { if (e.target.tagName === "SELECT") return; if (e.key === "ArrowRight") $("next").click(); if (e.key === "ArrowLeft") $("prev").click(); });
  show();
}</script></body></html>`);
console.log(`둘러보기: ${OUT}/index.html · ${STEPS.length}단계`);
