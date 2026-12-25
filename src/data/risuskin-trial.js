// 리스 새 단장 — 체험판(Dusk 본체와 따로 설치하는 작은 플러그인). 켜면 리스 설정(theme·guiHTML·customCSS)에 꾸밈을 저장하고, 끄면 보관해 둔 원래 값을 돌려놓는다.
// 켜져 있는 동안 이 플러그인이 하는 일은 없다 → 리스가 켜질 때 스스로 불러오므로 기다림이 없다.
import { buildSkin, isSkin, normLayout, PALETTES } from "./risuskin.js";
import { openSkinEdit } from "./risuskin-edit.js";
const api = globalThis.risuai ?? globalThis.Risuai, KEYS = ["theme", "guiHTML", "customCSS"], ST = "skin", OLD = "before", NAME = "리스 새 단장";
const load = async (k) => { try { return JSON.parse((await api.pluginStorage.getItem(k)) || "null"); } catch { return null; } }, save = (k, v) => api.pluginStorage.setItem(k, JSON.stringify(v));

/** 저장한 꾸밈을 새로고침 없이 바로 보이게: 지금 글자색을 그대로 다시 고르면 리스가 꾸밈도 다시 읽는다 */
async function refresh() { const t = await api.getTextTheme(); if (t.name === "custom") await api.setCustomTextTheme(t.customTheme); else await api.changeTextTheme(t.name); }
async function put(v) { if (await api.setDatabaseLite(v) === false) throw new Error("저장 허락을 받지 못했어요"); await refresh(); const now = await api.getDatabase(KEYS); if (!now || KEYS.some((k) => (now[k] ?? "") !== v[k])) throw new Error("저장되지 않았어요"); }

export async function turnOn(s) {
  const now = await api.getDatabase(KEYS); if (!now) throw new Error("허락을 받지 못했어요");
  if (!isSkin(now.customCSS)) { const old = Object.fromEntries(KEYS.map((k) => [k, now[k] ?? ""])); await save(OLD, old); if (JSON.stringify(await load(OLD)) !== JSON.stringify(old)) throw new Error("쓰던 꾸밈을 보관하지 못해서 켜지 않았어요"); }   // 보관을 확인한 뒤에만 덮는다
  const k = buildSkin(s); await put({ theme: k.theme, guiHTML: k.html, customCSS: k.css });
}
export async function turnOff() {
  const now = await api.getDatabase(KEYS); if (!now) throw new Error("허락을 받지 못했어요"); if (!isSkin(now.customCSS)) return "other";   // 그사이 다른 꾸밈이 들어왔으면 건드리지 않는다
  const old = await load(OLD); await put(Object.fromEntries(KEYS.map((k) => [k, old?.[k] ?? ""]))); return "ok";
}

let ui = null;
async function open() {
  if (ui) return; ui = document.createElement("div"); let s = { palette: "night", size: 16, pos: null, ...(await load(ST)) }, busy = false, note = "", on = false, okRisu = true;
  const root = await api.getRootDocument().catch(() => null), db = await api.getDatabase(KEYS).catch(() => null); on = isSkin(db?.customCSS);
  if (!root || !db) note = "허락해 주셔야 쓸 수 있어요. 닫았다가 다시 열어 주세요."; else if (!await root.querySelector(".risu-main-stage")) note = "2026.12.240 이상의 리스에서만 쓸 수 있어요."; okRisu = !note;
  const E = document.createElement("style"); E.textContent = `html,body{margin:0;background:transparent!important}
.sk{position:fixed;inset:0;font:15px/1.45 -apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;color:#eef0f4;display:grid;place-items:end center;background:rgba(8,10,15,.28);animation:f .2s}@keyframes f{from{opacity:0}}
.sk .c{box-sizing:border-box;width:min(440px,calc(100vw - 24px));max-height:calc(100dvh - 24px);overflow-y:auto;margin:12px 12px calc(12px + env(safe-area-inset-bottom));padding:16px;border-radius:24px;background:#1d222d;box-shadow:0 20px 50px -12px rgba(0,0,0,.6);display:grid;gap:12px;animation:u .36s cubic-bezier(.3,1.25,.5,1)}@keyframes u{from{transform:translateY(40px)}}
@media(min-width:1025px){.sk{place-items:center end}.sk .c{margin-right:24px}@keyframes u{from{transform:translateX(40px)}}}
.sk button{font:inherit;color:inherit;border:0;background:none;min-height:44px;border-radius:14px;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform .28s cubic-bezier(.3,1.5,.5,1),background-color .15s}.sk button:active{transform:scale(.96)}.sk button:focus-visible{outline:2px solid #f3dca8;outline-offset:2px}.sk button:disabled{opacity:.4;pointer-events:none}
.sk .t{display:flex;align-items:center;justify-content:space-between}.sk h1{margin:0;font-size:17px;letter-spacing:-.02em}.sk .x{width:44px;color:#a2aab8;font-size:15px}.sk p{margin:0;font-size:13px;color:#a2aab8}.sk .main{background:#f3dca8;color:#2a2110;font-weight:700;min-height:48px}.sk .r{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:44px}
.sk .g{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(64px,1fr);gap:4px;padding:4px;border-radius:18px;background:#12161f}.sk .g button{font-size:14px;font-weight:600;color:#a2aab8;padding:0 8px}.sk .g button[aria-pressed=true]{background:#333b4b;color:#eef0f4}.sk .w{background:#333b4b;font-weight:600}.sk .off{color:#a2aab8;font-weight:600}
@media(prefers-reduced-motion:reduce){.sk,.sk *{animation:none!important;transition:none!important}}`;
  ui.className = "sk"; ui.setAttribute("role", "dialog"); ui.setAttribute("aria-label", NAME); document.head.append(E); document.body.append(ui);
  const seg = (k, L) => `<div class="g">${L.map(([v, n]) => `<button data-k="${k}" data-v="${v}" aria-pressed="${String(s[k]) === String(v)}">${n}</button>`).join("")}</div>`;
  const draw = () => { ui.innerHTML = `<div class="c"><div class="t"><h1>${NAME} <small style="font-weight:500;color:#a2aab8">체험판</small></h1><button class="x" data-a="close">닫기</button></div>${note ? `<p role="status">${note}</p>` : ""}${!okRisu ? "" : on ? `<div class="r"><span>색</span>${seg("palette", [["night", "밤"], ["day", "낮"]])}</div><div class="r"><span>글자 크기</span>${seg("size", [[15, "작게"], [16, "보통"], [18, "크게"]])}</div><button class="w" data-a="edit">버튼 자리와 순서 바꾸기</button><button class="off" data-a="off">끄고 원래 화면으로</button>` : `<p>지금 쓰는 꾸밈은 보관해 두었다가, 끄면 그대로 돌려놓아요.</p><button class="main" data-a="on">켜기</button>`}</div>`; for (const b of ui.querySelectorAll("button:not([data-a=close])")) b.disabled = busy; };
  const run = async (f) => { if (busy) return; busy = true; note = ""; draw(); try { await f(); } catch (e) { note = `안 됐어요: ${e?.message ?? e}`; } busy = false; on = isSkin((await api.getDatabase(KEYS).catch(() => null))?.customCSS); draw(); };
  const close = async () => { ui.remove(); E.remove(); ui = null; await api.hideContainer(); };
  const rects = async () => {
    const B = ".risu-chat-input-bar", T = ".chat-message-container:first-of-type .dn-t", q = async (x) => { const e = await root.querySelector(x); const r = e && await e.getBoundingClientRect(); return r && r.width ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height } : null; };
    const [side, menu, send, un, re, row, pill, stage] = await Promise.all([".risu-main-stage>button.absolute", `${B}>button:last-of-type:not(.button-icon-send)`, `${B}>.button-icon-send`, `${T} .button-icon-unreroll`, `${T} .button-icon-reroll`, `${T} .button-icon-menu`, `${B}>textarea`, ".risu-main-stage"].map(q));
    const L = [un, re].filter(Boolean), roll = L.length ? { left: Math.min(...L.map((x) => x.left)), top: Math.min(...L.map((x) => x.top)), right: Math.max(...L.map((x) => x.right)), bottom: Math.max(...L.map((x) => x.bottom)) } : null; if (roll) { roll.width = roll.right - roll.left; roll.height = roll.bottom - roll.top; }
    return { side, menu, send, roll, row, pill, stage };
  };
  const edit = async () => {
    const R = await rects(); if (!R.pill || !R.stage) { note = "채팅을 하나 연 다음에 눌러 주세요."; return draw(); }
    ui.style.display = "none"; const c = PALETTES[s.palette] ?? PALETTES.night; let q = Promise.resolve(), fail = "";
    openSkinEdit({ rects, apply: (pos) => (q = q.then(() => { s.pos = pos; return turnOn(s); }).catch((e) => { fail = String(e?.message ?? e); })), done: async (pos) => { await q; s.pos = normLayout(pos); await save(ST, s); note = fail ? `안 됐어요: ${fail}` : ""; ui.style.display = ""; draw(); } }, { pos: s.pos, dark: s.palette !== "day", accent: c.accent, on: c.on });
  };
  ui.addEventListener("click", (e) => { if (e.target === ui) return close(); const b = e.target.closest("button"); if (!b) return; const a = b.dataset.a;
    if (a === "close") return close(); if (a === "on") return run(async () => { await turnOn(s); await save(ST, s); }); if (a === "off") return run(async () => { note = await turnOff() === "other" ? "다른 꾸밈이 들어와 있어서 건드리지 않았어요." : ""; });
    if (a === "edit") return edit(); if (b.dataset.k) { const k = b.dataset.k, v = k === "size" ? Number(b.dataset.v) : b.dataset.v; if (s[k] !== v) run(async () => { const n = { ...s, [k]: v }; await turnOn(n); s = n; await save(ST, s); }); } });
  ui.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  draw(); await api.showContainer("fullscreen");
}
await api.registerSetting(NAME, open, "🎨", "html"); await api.registerButton({ name: NAME, icon: "🎨", iconType: "html", location: "chat", id: "dusk-risu-skin-open" }, open);
