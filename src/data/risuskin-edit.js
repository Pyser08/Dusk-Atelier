// 리스 새 단장(견본): 버튼을 끌어서 옮기는 편집 화면. 진짜 버튼 위에 같은 모양의 '손잡이'를 덮어 그리고, 놓은 자리를 값(pos)으로 바꾼다.
// 리스 화면은 host로만 만진다 → 플러그인에서는 투명한 플러그인 창 위에 그리고 host.rects를 SafeElement로 바꾸면 된다.
//   host.rects() → { side, menu, send, roll, pill, stage, row, fix } (없으면 null, fix = 떠 있는 버튼의 기준 상자), host.apply(pos), host.done(pos)
import { normPos, normLayout, POS_PRESETS, POS_KEYS, LISTS } from "./risuskin.js";
import { LUCIDE } from "./risuskin-icons.js";
const TABS = { pos: "화면", menu: "＋ 메뉴", msg: "말 버튼", side: "옆 목록" }, svg = (n, k = 20) => `<svg width="${k}" height="${k}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${LUCIDE[n || "puzzle"]}</svg>`;
const SHEETS = { menu: [["menu", "", "글 쓰는 칸의 ＋를 누르면 이 순서로 나와요"]], msg: [["msg", "", "자리가 없는 버튼은 ☰ 안에 들어가요"]], side: [["row", "채팅마다 붙는 버튼"], ["foot", "목록 아래 버튼"], ["pop", "맨 앞 ☰ 메뉴"]] };
const NAMES = { side: "옆 목록", menu: "메뉴", send: "보내기", roll: "다시 뽑기" };
const P = { side: "<rect x='3' y='4' width='18' height='16' rx='3'/><path d='M9 4v16'/>", menu: "<path d='M12 5v14M5 12h14'/>", send: "<path d='M12 19V5M6 11l6-6 6 6'/>", roll: "<path d='M19 12H5M11 6l-6 6 6 6' transform='translate(-3 0) scale(.75) translate(0 4)'/><path d='M5 12h14M13 6l6 6-6 6' transform='translate(9 0) scale(.75) translate(0 4)'/>" };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), clone = (v) => JSON.parse(JSON.stringify(v)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** 손을 뗀 자리(cx, cy = 손잡이 가운데) → 저장할 값. R = 지금 화면의 자리들 */
export function dropPos(key, cx, cy, R, small, size = { w: 52, h: 52 }) {
  const p = R.pill, st = R.stage, fix = R.fix ?? { left: small ? 0 : R.stage.left, right: innerWidth, top: 0, bottom: innerHeight }, inBar = p && cy > p.top - 14 && cy < p.bottom + 24;
  if (key === "side" ? small && inBar && (cx < p.left + 30 || cx > p.right - 30) : key !== "roll" && inBar && cx > p.left - 30 && cx < p.right + 30) return cx < (p.left + p.right) / 2 ? "L" : "R";
  if (key === "roll" && R.row && cy > R.row.top - 22 && cy < R.row.bottom + 22) return cx < (st.left + st.right) / 2 ? "L" : "R";
  const box = key === "side" ? st : fix, g = 8, w = size.w, h = size.h;
  const x = clamp(cx - w / 2, box.left + g, box.right - w - g), y = clamp(cy - h / 2, box.top + g, box.bottom - h - g);
  const ax = key !== "side" && !small ? "r" : x + w / 2 < (box.left + box.right) / 2 ? "l" : "r", ay = y + h / 2 < (box.top + box.bottom) / 2 ? "t" : "b";   // 넓은 창에서는 옆 목록이 여닫혀도 안 가려지게 오른쪽을 기준으로
  return { ax, ay, x: Math.round(ax === "l" ? x - box.left : box.right - x - w), y: Math.round(ay === "t" ? y - box.top : box.bottom - y - h) };
}
/** 떠 있는 버튼끼리 겹치면 위(아래)로 비켜 놓는다 */
export function avoid(key, v, all) {
  if (typeof v === "string") return v; const o = { ...v }, W = (k) => (k === "roll" ? 106 : 52);
  for (let i = 0; i < 6; i++) { const hit = POS_KEYS.find((k) => k !== key && typeof all[k] === "object" && all[k].ax === o.ax && all[k].ay === o.ay && o.x < all[k].x + W(k) + 8 && all[k].x < o.x + W(key) + 8 && Math.abs(all[k].y - o.y) < 60); if (!hit) break; o.y = all[hit].y + 60; }
  return o;
}

export function openSkinEdit(host, { pos, base = null, dark = true, accent = "#f3dca8", on = "#2a2110" } = {}) {
  const B = normLayout(base), preset = (k) => (k === "basic" ? B : normPos(POS_PRESETS[k])), small = innerWidth <= 1024, dev = small ? "s" : "l", start = normLayout(pos); let now = clone(start), tab = "pos", R = null, drag = null, dead = false; const hist = [];
  const calm = matchMedia("(prefers-reduced-motion:reduce)").matches, el = document.createElement("div"), G = {}; el.className = "dke"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "버튼 자리와 순서 바꾸기");
  el.innerHTML = `<style>
.dke{position:fixed;inset:0;z-index:99990;touch-action:none;user-select:none;-webkit-user-select:none;font:15px/1.4 -apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;color:${dark ? "#eef0f4" : "#22252c"};--r:${dark ? "#1d222d" : "#fff"};--b:${dark ? "#12161f" : "#f3f1ea"};--h:${dark ? "#333b4b" : "#e6e3da"};--s:${dark ? "#a2aab8" : "#646a76"};background:${dark ? "rgba(8,10,15,.5)" : "rgba(240,238,232,.55)"};animation:dke-in .2s}
@keyframes dke-in{from{opacity:0}}
.dke button{font:inherit;color:inherit;border:0;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent}
.dke .bar{position:absolute;z-index:0;left:50%;top:calc(${small ? 12 : 24}px + env(safe-area-inset-top));transform:translateX(-50%);width:min(440px,calc(100vw - 24px));box-sizing:border-box;padding:16px;border-radius:24px;background:var(--r);box-shadow:0 20px 50px -12px rgba(0,0,0,.6);display:grid;gap:12px;transition:opacity .2s,top .35s cubic-bezier(.3,1.2,.5,1)}
.dke.mv .bar{opacity:.25;pointer-events:none}
.dke .top{display:flex;align-items:center;justify-content:space-between;gap:12px}.dke h2{margin:0;font-size:17px;font-weight:700;letter-spacing:-.02em}.dke p{margin:2px 0 0;font-size:13px;color:var(--s)}
.dke .ok{flex:none;min-height:44px;padding:0 20px;border-radius:14px;background:${accent};color:${on};font-weight:700;transition:transform .28s cubic-bezier(.3,1.5,.5,1)}.dke button:active{transform:scale(.95)}
.dke .seg{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}.dke .seg.tabs{grid-template-columns:repeat(4,1fr);padding:4px;border-radius:18px;background:var(--b)}.dke .seg.tabs button{padding:0;white-space:nowrap}.dke .act{display:flex;gap:4px;flex:none}.dke .act [data-undo]{width:44px;height:44px;border-radius:14px;color:var(--s);display:grid;place-items:center}.dke .act [data-undo]:disabled{opacity:.35}.dke .seg button{min-height:44px;border-radius:14px;font-weight:600;font-size:14px;color:var(--s);transition:background-color .2s,color .2s,transform .2s}.dke .seg button:is([aria-pressed=true],[aria-selected=true]){background:var(--h);color:inherit}.dke .seg button:disabled{opacity:.35}
.dke .z{position:absolute;border-radius:26px;border:2px dashed ${accent};opacity:0;transition:opacity .18s,background-color .15s;pointer-events:none;box-sizing:border-box}.dke .z.on{opacity:.55}.dke .z.hot{opacity:1;background:color-mix(in srgb,${accent} 26%,transparent)}
.dke .g{position:absolute;left:0;top:0;padding:0;border-radius:18px;background:var(--r)!important;box-shadow:0 0 0 2px ${accent},0 10px 26px -8px rgba(0,0,0,.6);display:grid;place-items:center;touch-action:none;cursor:grab;will-change:transform}
.dke .g svg{width:24px;height:24px;pointer-events:none}.dke .g[data-k=roll] svg{width:30px;height:30px}.dke .g b{position:absolute;bottom:calc(100% + 6px);left:50%;transform:translateX(-50%);white-space:nowrap;font-size:12px;font-weight:600;padding:3px 8px;border-radius:8px;background:var(--r);pointer-events:none}
.dke .g.up b{bottom:auto;top:calc(100% + 6px)}.dke .g.lift{cursor:grabbing;z-index:9999!important;box-shadow:0 0 0 2px ${accent},0 24px 44px -8px rgba(0,0,0,.75)}.dke .g:focus-visible,.dke button:focus-visible{outline:3px solid ${accent};outline-offset:4px}

.dke .list{overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;margin:0 -8px;padding:0 8px;max-height:min(${small ? "58dvh" : "60vh"},560px);scrollbar-width:thin;position:relative}.dke .list h3{margin:16px 0 4px;font-size:13px;font-weight:600;color:var(--s)}.dke .list h3:first-child{margin-top:0}.dke .list .n{margin:0 0 8px}
.dke .it{display:flex;align-items:center;gap:12px;height:48px;border-radius:14px;background:var(--r);position:relative}.dke .it>svg{flex:none;color:var(--s)}.dke .it span{flex:1;min-width:0;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.dke .it small{font-size:12px;color:var(--s);margin-left:8px}
.dke .it.off>svg,.dke .it.off span{opacity:.4}.dke .it button{flex:none;width:44px;height:44px;display:grid;place-items:center;border-radius:12px;color:var(--s)}.dke .it .gr{touch-action:none;cursor:grab}.dke .it i{flex:none;font-style:normal;font-size:12px;color:var(--s)}
.dke .it.lift{z-index:3;background:var(--h);box-shadow:0 16px 32px -8px rgba(0,0,0,.6)}.dke .it.lift .gr{cursor:grabbing}.dke .two{grid-template-columns:1fr 1fr!important}
.dke:not([data-tab=pos]) .g,.dke:not([data-tab=pos]) .z{display:none}.dke .re{min-height:44px;width:100%;margin-top:8px;border-radius:14px;color:var(--s);font-weight:600;font-size:14px}.dke .re:disabled{opacity:.35}
@media(hover:hover){.dke .it button:hover,.dke .re:not(:disabled):hover{background:var(--h)}}
</style><div class="z" data-z="L"></div><div class="z" data-z="R"></div><div class="bar"><div class="top"><div><h2>버튼 자리 바꾸기</h2><p></p></div><div class="act"><button data-undo aria-label="되돌리기">${svg("rotate-ccw")}</button><button class="ok">완료</button></div></div><div class="seg tabs" role="tablist">${Object.entries(TABS).map(([k, v]) => `<button role="tab" data-tab="${k}">${v}</button>`).join("")}</div><div class="body"></div></div>`;
  const $ = (q) => el.querySelector(q), at = (g, x, y, k = 1) => { g.x = x; g.y = y; g.el.style.transform = `translate3d(${x}px,${y}px,0) scale(${k})`; };
  const settle = (g, x, y, from = 1) => { const a = `translate3d(${g.x}px,${g.y}px,0) scale(${from})`; at(g, x, y); if (!calm) g.el.animate([{ transform: a }, { transform: g.el.style.transform }], { duration: 420, easing: "cubic-bezier(.3,1.35,.5,1)" }); };
  async function paint(first) {
    if (tab !== "pos") return body();
    R = await host.rects(); if (dead) return;
    for (const k of POS_KEYS) { const r = R[k]; let g = G[k]; if (!r) { if (g) { g.el.remove(); delete G[k]; } continue; }
      if (!g) { const b = document.createElement("button"); b.className = "g"; b.dataset.k = k; b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${P[k]}</svg><b>${NAMES[k]}</b>`; b.setAttribute("aria-label", `${NAMES[k]} 버튼. 화살표로 옮겨요`); el.append(b); g = G[k] = { el: b, x: r.left, y: r.top }; first = first || true; b.style.width = r.width + "px"; b.style.height = r.height + "px"; at(g, r.left, r.top); }
      g.w = r.width; g.h = r.height; g.el.style.width = r.width + "px"; g.el.style.height = r.height + "px"; g.el.classList.toggle("up", r.top < 40); if (Math.abs(g.x - r.left) + Math.abs(g.y - r.top) > 1) settle(g, r.left, r.top, drag ? 1 : 1); }
    for (const g of Object.values(G)) g.el.style.zIndex = String(1 + Math.max(0, Math.round(g.y)));   // 아래쪽 버튼의 이름이 위로 오게
    dodge();
    for (const b of el.querySelectorAll("[data-pre]")) b.setAttribute("aria-pressed", String(same(now[dev], preset(b.dataset.pre)[dev]))); $("[data-undo]").disabled = !hist.length;
  }
  // 안내 창은 버튼을 가리지 않는 높이로 비켜난다(가운데 자리는 리스 대화 칸 기준)
  function dodge() {
    const b = $(".bar"), w = b.offsetWidth, h = b.offsetHeight, cx = small || !R.stage ? innerWidth / 2 : (R.stage.left + R.stage.right) / 2, l = cx - w / 2, m = 12, L = Object.values(G), base = small ? 12 : 24;
    const cover = (t) => L.filter((g) => g.x < l + w + m && g.x + g.w > l - m && g.y - 28 < t + h && g.y + g.h + 28 > t).length;
    let best = base, n = cover(base); for (let t = base; n && t + h < innerHeight - 8; t += 16) { const c = cover(t); if (c < n) { n = c; best = t; } }
    b.style.left = cx + "px"; b.style.top = best === base ? "" : best + "px";
  }
  // 화면 탭이 아닌 곳: 줄 목록(끌어서 순서, 눈 버튼으로 숨기기)
  function body() {
    el.dataset.tab = tab; for (const b of el.querySelectorAll("[data-tab]")) b.setAttribute("aria-selected", String(b.dataset.tab === tab)); $("[data-undo]").disabled = !hist.length;
    $(".top p").textContent = tab === "pos" ? "끌어서 원하는 곳에 놓으세요" : "손잡이를 끌어 순서를 바꿔요"; const box = $(".body"), top = box.dataset.of === tab ? box.querySelector(".list")?.scrollTop ?? 0 : 0; box.dataset.of = tab;
    if (tab === "pos") { box.innerHTML = `<div class="seg">${Object.entries(POS_PRESETS).map(([k, v]) => `<button data-pre="${k}">${v.name}</button>`).join("")}</div>`; return; }
    const base = B.list, keys = SHEETS[tab].map((x) => x[0]), as = keys.every((k) => same(now.list[k], base[k])) && (tab !== "side" || now.list.newChat === base.newChat);
    box.innerHTML = `<div class="list">${tab === "side" ? `<h3>새 채팅 버튼</h3><div class="seg two">${[["top", "위"], ["bottom", "아래"]].map(([k, v]) => `<button data-new="${k}" aria-pressed="${now.list.newChat === k}">${v}</button>`).join("")}</div>` : ""}${SHEETS[tab].map(([k, h, note]) => `${h ? `<h3>${h}</h3>` : ""}${note ? `<p class="n">${note}</p>` : ""}<div data-list="${k}">${now.list[k].order.map((id) => { const [, ic, name, f = ""] = LISTS[k].find((x) => x[0] === id), off = now.list[k].hide.includes(id); return `<div class="it${off ? " off" : ""}" data-id="${id}">${svg(ic)}<span>${name}${f.includes("c") ? "<small>쓸 때만 나와요</small>" : ""}</span>${f.includes("l") ? "<i>늘 보여요</i>" : `<button data-eye aria-pressed="${!off}" aria-label="${name} ${off ? "보이기" : "숨기기"}">${svg(off ? "eye-off" : "eye")}</button>`}<button class="gr" aria-label="${name} 순서 바꾸기. 위아래 화살표로 옮겨요">${svg("grip-vertical")}</button></div>`; }).join("")}</div>`).join("")}<button class="re" data-reset${as ? " disabled" : ""}>처음 순서로</button></div>`; box.querySelector(".list").scrollTop = top;
  }
  const go = async (n, focus) => { if (same(n, now)) return body(); hist.push(clone(now)); now = n; body(); if (focus) $(focus)?.focus({ preventScroll: !focus.endsWith(".gr") }); await host.apply(clone(now)); };
  const reorder = (k, id, to) => { const n = clone(now), o = n.list[k].order; o.splice(o.indexOf(id), 1); o.splice(to, 0, id); return n; };
  let row = null; const ROW = 48;
  const rowMove = (y) => { const { list, it, i, L } = row, b = list.getBoundingClientRect(), dy = clamp(clamp(y, b.top + 24, b.bottom - 24) + list.scrollTop - row.y0, -i * ROW, (L.length - 1 - i) * ROW), to = Math.round(i + dy / ROW); row.y = y; row.to = to; it.style.transform = `translateY(${dy}px) scale(1.02)`; L.forEach((e, j) => { if (e !== it) e.style.transform = j > i && j <= to ? `translateY(${-ROW}px)` : j < i && j >= to ? `translateY(${ROW}px)` : ""; }); };
  el.addEventListener("pointerdown", (e) => { const b = e.target.closest?.(".gr"); if (!b || row || drag) return; e.preventDefault(); const it = b.closest(".it"), box = it.parentElement, L = [...box.children], list = $(".list"); b.setPointerCapture(e.pointerId); row = { id: e.pointerId, it, L, list, k: box.dataset.list, i: L.indexOf(it), to: L.indexOf(it), y0: e.clientY + list.scrollTop, y: e.clientY }; it.classList.add("lift"); if (!calm) for (const x of L) if (x !== it) x.style.transition = "transform .28s cubic-bezier(.3,1.35,.5,1)"; rowMove(e.clientY);
    const tick = () => { if (!row) return; const r = list.getBoundingClientRect(), d = row.y < r.top + 36 ? -6 : row.y > r.bottom - 36 ? 6 : 0; if (d) { list.scrollTop += d; rowMove(row.y); } requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
  el.addEventListener("pointermove", (e) => { if (row && e.pointerId === row.id) rowMove(e.clientY); });
  const rowEnd = (e, stop) => { if (!row || e.pointerId !== row.id) return; const { it, k, i, to } = row, y = it.getBoundingClientRect().top, id = it.dataset.id; row = null; if (stop || to === i) body(); else { navigator.vibrate?.(8); go(reorder(k, id, to)); } const n = $(`[data-list=${k}] [data-id=${id}]`), d = y - n.getBoundingClientRect().top; if (!calm && Math.abs(d) > 1) { n.style.zIndex = 2; n.animate([{ transform: `translateY(${d}px) scale(1.02)` }, { transform: "none" }], { duration: 320, easing: "cubic-bezier(.3,1.35,.5,1)" }).onfinish = () => (n.style.zIndex = ""); } };
  el.addEventListener("pointerup", (e) => rowEnd(e)); el.addEventListener("pointercancel", (e) => rowEnd(e, true));
  el.addEventListener("keydown", (e) => { const b = e.target.closest?.(".gr"), d = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (!b || !d) return; e.preventDefault(); const it = b.closest(".it"), k = it.parentElement.dataset.list, id = it.dataset.id, i = now.list[k].order.indexOf(id); if (i + d >= 0 && i + d < now.list[k].order.length) go(reorder(k, id, i + d), `[data-list=${k}] [data-id=${id}] .gr`); });
  const set = async (next, keep = true) => { if (same(next, now)) return paint(); if (keep) hist.push(clone(now)); now = next; await host.apply(clone(now)); await paint(); };
  // 놓을 수 있는 자리 보여 주기
  function zones(k, v) { const p = k === "roll" ? R.row && { left: R.pill.left, right: R.pill.right, top: R.row.top, bottom: R.row.bottom } : R.pill; for (const s of ["L", "R"]) { const z = $(`[data-z=${s}]`), show = !!(k && p && (k !== "side" || small)); z.classList.toggle("on", show); z.classList.toggle("hot", show && v === s); if (!show) continue; const mid = (p.left + p.right) / 2, w = k === "side" ? 60 : mid - p.left - 4, x = s === "L" ? p.left - (k === "side" ? 4 : 0) : p.right - w + (k === "side" ? 4 : 0); Object.assign(z.style, { left: x + "px", top: p.top - 4 + "px", width: w + "px", height: p.bottom - p.top + 8 + "px" }); } }
  const where = (g, k) => dropPos(k, g.x + g.w / 2, g.y + g.h / 2, R, small, { w: k === "roll" ? 106 : k === "side" ? 44 : 52, h: k === "side" ? 44 : 52 });
  el.addEventListener("pointerdown", (e) => { const b = e.target.closest?.(".g"); if (!b || drag) return; const k = b.dataset.k, g = G[k]; e.preventDefault(); b.setPointerCapture(e.pointerId); b.getAnimations().forEach((a) => a.cancel()); drag = { k, id: e.pointerId, dx: e.clientX - g.x, dy: e.clientY - g.y, sx: e.clientX, sy: e.clientY, mv: false }; b.classList.add("lift"); at(g, g.x, g.y, 1.12); });
  el.addEventListener("pointermove", (e) => { if (!drag || e.pointerId !== drag.id) return; const g = G[drag.k]; if (!g) return; if (!drag.mv && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 4) return; drag.mv = true; el.classList.add("mv"); at(g, e.clientX - drag.dx, e.clientY - drag.dy, 1.12); zones(drag.k, where(g, drag.k)); });
  const up = async (e, stop) => { if (!drag || e.pointerId !== drag.id) return; const { k, mv } = drag, g = G[k]; drag = null; el.classList.remove("mv"); g?.el.classList.remove("lift"); zones(null); if (!g || !mv || stop) return paint(); const v = avoid(k, where(g, k), now[dev]), n = clone(now); n[dev][k] = v; navigator.vibrate?.(8); await set(n); };
  el.addEventListener("pointerup", (e) => up(e)); el.addEventListener("pointercancel", (e) => up(e, true));
  // 키보드: ←→로 왼쪽·오른쪽, ↑로 떼어 띄우기, 떠 있으면 16px씩
  el.addEventListener("keydown", async (e) => { if (e.key === "Escape") { e.preventDefault(); return close(); } const b = e.target.closest?.(".g"), d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!b || !d) return; e.preventDefault(); const k = b.dataset.k, n = clone(now), v = n[dev][k], g = G[k];
    if (typeof v === "string") { if (d[0]) n[dev][k] = d[0] < 0 ? "L" : "R"; else if (d[1] < 0) n[dev][k] = avoid(k, dropPos(k, g.x + g.w / 2, g.y - 90, R, small), n[dev]); } else { const x = g.x + g.w / 2 + d[0] * 16, y = g.y + g.h / 2 + d[1] * 16; n[dev][k] = dropPos(k, x, y, R, small, { w: k === "roll" ? 106 : k === "side" ? 44 : 52, h: k === "side" ? 44 : 52 }); }
    await set(n); });
  el.addEventListener("click", async (e) => { const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.tab) { tab = b.dataset.tab; body(); if (!calm) $(".body").animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 220, easing: "cubic-bezier(.22,.9,.3,1)" }); return tab === "pos" ? paint() : (Object.assign($(".bar").style, { top: "" })); }
    if (b.dataset.new) { const n = clone(now); n.list.newChat = b.dataset.new; return go(n, `[data-new=${b.dataset.new}]`); }
    if ("eye" in b.dataset) { const it = b.closest(".it"), k = it.parentElement.dataset.list, id = it.dataset.id, n = clone(now), h = n.list[k].hide; if (h.includes(id)) h.splice(h.indexOf(id), 1); else h.push(id); n.list = normLayout(n).list; return go(n, `[data-list=${k}] [data-id=${id}] [data-eye]`); }
    if ("reset" in b.dataset) { const n = clone(now), d = clone(B.list); for (const [k] of SHEETS[tab]) n.list[k] = d[k]; if (tab === "side") n.list.newChat = d.newChat; return go(n); } if (b.classList.contains("ok")) return close(); if (b.dataset.pre) { const n = clone(now); n[dev] = clone(preset(b.dataset.pre)[dev]); return set(n); } if ("undo" in b.dataset && hist.length) { const n = hist.pop(); now = n; await host.apply(clone(n)); await paint(); } });
  const re = () => { if (dead) return; if ((innerWidth <= 1024) !== small) return close(); paint(); }; addEventListener("resize", re);
  function close() { if (dead) return; dead = true; removeEventListener("resize", re); el.remove(); host.done?.(clone(now)); }
  document.body.append(el); body(); paint(true); return { close, el, get pos() { return clone(now); } };
}
