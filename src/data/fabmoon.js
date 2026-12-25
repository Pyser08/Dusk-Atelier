// 떠 있는 달(새 화면): 동그란 달 하나를 누르면 고른 버튼들이 궤도를 따라 차례로 굴러 나온다. 막대(fabdock.js)와 쓰는 법이 같아 fabhub가 골라 쓴다.
// 리스의 setInnerHTML은 우리가 붙인 x-* 표시를 지운다(DOMPurify) → 안쪽 요소는 표시가 아니라 자리(몇 번째 자식)로 찾는다. 표시로 찾으면 못 찾아 버튼이 투명한 채 남는다(12-24)
// 리스 화면 요소는 한 번 부를 때마다 플러그인 경계를 넘으므로, 움직임은 모두 CSS 전환에 맡기고 여기서는 처음과 끝 모양만 정한다.
import { loadFabLook, FAB_LOOK_MOON, clampPos, cleanLook, presetSpots, pressGate } from "./floatbtn.js";
import { fabIcon } from "./fabicons.js";

const M = 12, LONG = 600, MOVE = 6, ITEM = 56;
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const NOTAP = "user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;touch-action:none;";
/** 펼친 자리(순수). 세로는 고르게, 가로는 달을 도는 궤도 위. side 1: 왼쪽으로 펼침 → [{ a: 각도, r: 거리 }], half: 위아래로 필요한 길이 */
export function fanSpots(n, side, view, item = ITEM) {
  const sp = Math.min(60, 540 / Math.max(1, n - 1), (view.h - 80) / Math.max(1, n)), half = (sp * (n - 1)) / 2, R = Math.max(172, half / 0.9);
  const rx = Math.max(96, Math.min(R, view.w - M - item / 2 - 26 - 128)), d = side ? -1 : 1;   // 128: 이름 자리
  return { sp, half: half + 42, rx, R, spots: Array.from({ length: n }, (_, i) => { const y = sp * (i - (n - 1) / 2), x = d * rx * Math.sqrt(Math.max(0, 1 - (y / R) ** 2)); return { x, y, r: Math.hypot(x, y), a: (Math.atan2(y, x) * 180) / Math.PI }; }) };
}

export function createMoonFab(api, { ensureDoc, items, log = () => {}, posKey = "dusk.ui.fabPos", tag = "fab", paint = () => ({ moon: "", c: {} }), onEdit = null, now = Date.now }) {
  let el = null, moonEl = null, fan = null, pos = null, view = { w: 390, h: 800 }, look = { ...FAB_LOOK_MOON }, release = null, list = items.slice(), below = false, closing = false, openAt = 0, openN = 0; const gate = pressGate(now);
  const opening = new Map(), fanOffs = [];
  const z = () => (below ? 999 : 2147482000), side = () => pos[0] + look.size / 2 > view.w / 2;
  const box = (x, y, anim) => `position:fixed;left:0;top:0;width:${look.size}px;height:${look.size}px;z-index:${z()};transform:translate3d(${Math.round(x)}px,${Math.round(y)}px,0);${anim ? `transition:transform ${anim}s cubic-bezier(.3,1.35,.5,1);` : ""}`;
  const face = (on, press) => { const p = paint(); return `position:absolute;inset:0;border-radius:50%;cursor:grab;${NOTAP}background:url(${p.moon}) center/104% no-repeat,#f7ecd4;box-shadow:0 8px 22px -6px rgba(0,0,0,.65),0 0 26px -4px ${p.c.gold ?? "#ecd9ae"}88,inset 0 0 0 1px rgba(255,255,255,.16);opacity:${on ? 1 : look.opacity};transform:scale(${press ? 0.9 : on ? 1.08 : 1});transition:transform ${press ? ".08s" : ".4s cubic-bezier(.3,1.6,.5,1)"},opacity .2s;`; };
  const save = () => { try { api.pluginStorage?.setItem?.(posKey, JSON.stringify(pos.map(Math.round))); } catch { /* 위치만 못 기억 */ } };
  const load = async () => { try { const v = JSON.parse((await api.pluginStorage?.getItem?.(posKey)) ?? "null"); return Array.isArray(v) && v.every(Number.isFinite) ? v : null; } catch { return null; } };
  const fit = (x, y) => clampPos(x, y, view.w, view.h, look.size);
  const place = async (anim) => { if (el) await el.setStyleAttribute(box(pos[0], pos[1], anim)); };
  const setFace = async (on, press) => { if (moonEl) await moonEl.setStyleAttribute(face(on, press)); };
  async function measure(d) {
    try { const b = await (await d.querySelector("body"))?.getBoundingClientRect?.(); if (b?.width > 100) view = { w: b.width, h: Math.max(b.height, 300) }; } catch { /* 기본 */ }
    try { const ih = await d.defaultView?.innerHeight; if (Number.isFinite(ih) && ih > 300) view.h = ih; } catch { /* 없음 */ }
  }
  const under = async (v) => { if (below === !!v) return; below = !!v; if (below) await shut(true); await place(); };

  // ── 펼치기 ──
  const at = (s, on) => on ? `rotate(${s.a.toFixed(2)}deg) translateX(${s.r.toFixed(1)}px) rotate(${(-s.a).toFixed(2)}deg) scale(1)` : `rotate(${(side() ? 268 : -88)}deg) translateX(26px) rotate(${(side() ? -268 : 88)}deg) scale(.4)`;
  const ang = (s) => (side() && s.a < 0 ? { ...s, a: s.a + 360 } : s);   // 왼쪽으로 펼칠 때는 위에서 아래로 한 방향으로만 돈다
  const cell = (s, i, on) => `position:absolute;left:${-ITEM / 2}px;top:${-ITEM / 2}px;width:${ITEM}px;height:${ITEM}px;cursor:pointer;${NOTAP}transform:${at(ang(s), on)};opacity:${on ? 1 : 0};`
    + (on ? `transition:transform .52s cubic-bezier(.3,1.32,.45,1) ${(i * 0.042).toFixed(3)}s,opacity .16s linear ${(i * 0.042).toFixed(3)}s;` : "transition:transform .2s cubic-bezier(.4,0,.8,.4),opacity .16s linear;");
  const disc = (it, on) => { const p = paint(); return it.toggle
    ? `position:absolute;inset:0;border-radius:50%;display:grid;place-items:center;background:${on ? `url(${p.moon}) center/104% no-repeat,#f7ecd4` : p.c.sky1 ?? "#17204d"};box-shadow:0 12px 26px -10px #000,${on ? `0 0 24px -2px ${p.c.gold ?? "#ecd9ae"}` : "inset 0 0 0 1.5px rgba(255,255,255,.32)"};color:${on ? "transparent" : p.c.gold ?? "#ecd9ae"};transition:background .3s,box-shadow .3s;`
    : `position:absolute;inset:0;border-radius:50%;display:grid;place-items:center;background:linear-gradient(160deg,${p.c.sky3 ?? "#3a4c9a"},${p.c.sky1 ?? "#17204d"});box-shadow:inset 0 0 0 1px rgba(255,255,255,.12),0 12px 26px -10px #000;color:${p.c.gold ?? "#ecd9ae"};`; };
  const word = () => `position:absolute;top:50%;${side() ? `right:${ITEM + 10}px` : `left:${ITEM + 10}px`};transform:translateY(-50%);white-space:nowrap;color:#fff;font-size:15px;font-weight:600;line-height:1.3;text-shadow:0 1px 8px rgba(0,0,0,.6);pointer-events:none;`;
  const dim = (on) => `position:fixed;inset:0;z-index:${z()};background:rgba(6,9,24,.76);opacity:${on ? 1 : 0};transition:opacity .22s linear;${on ? "" : "pointer-events:none;"}${NOTAP}`;
  const stage = (y) => `position:fixed;left:${Math.round(pos[0] + look.size / 2)}px;top:${Math.round(y)}px;width:0;height:0;z-index:${z()};`;
  async function spread() {
    const d = await ensureDoc(); if (!d || fan || !el || !list.length) return;
    const id = ++openN, L = list.slice(), body = await d.querySelector("body"); fan = { id, L };
    await measure(d); pos = fit(...pos);
    const F = fanSpots(L.length, side(), view), cy = Math.max(F.half, Math.min(view.h - F.half, pos[1] + look.size / 2)), states = await Promise.all(L.map((it) => (it.toggle ? Promise.resolve().then(it.toggle.get).catch(() => false) : null)));
    const back = await d.createElement("div"), box0 = await d.createElement("div"); await back.setAttribute("x-dusk", `${tag}dim`); await box0.setAttribute("x-dusk", `${tag}fan`);
    await back.setStyleAttribute(dim(false)); await box0.setStyleAttribute(stage(cy));
    const edit = onEdit ? `<div role="button" title="떠 있는 버튼 꾸미기" style="position:absolute;left:${Math.round((side() ? -1 : 1) * (F.rx / 2) - 22)}px;top:-22px;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;color:#fff;background:rgba(255,255,255,.16);cursor:pointer;opacity:0;transform:scale(.4);${NOTAP}">${fabIcon("edit", 18)}</div>` : "";
    await box0.setInnerHTML(edit + L.map((it, i) => `<div role="button" title="${esc(it.title)}" style="${cell(F.spots[i], i, false)}"><div style="${disc(it, states[i])}">${fabIcon(it.pic ?? it.key, 23) || it.icon || "◎"}</div><span style="${word()}">${esc(it.name ?? it.title)}</span></div>`).join(""));
    if (fan?.id !== id || closing) return;
    const skip = onEdit ? 1 : 0, nodes = await Promise.all(Array.from({ length: L.length + skip }, (_, i) => box0.querySelector(`:scope > :nth-child(${i + 1})`)));
    if (fan?.id !== id || closing) return;
    Object.assign(fan, { back, box0, kids: nodes.slice(skip), F, states, edit: skip ? nodes[0] : null });
    await body.appendChild(back); await body.appendChild(box0); try { await body.appendChild(el); } catch { /* 달이 뒤에 있어도 됨 */ }
    openAt = now(); const f = fan, hits = new Map();
    // 누르기 이벤트는 판마다 달라 여럿 받고, 한 번만 친다. 달을 누른 손이 떨어지며 바로 눌리는 것은 무시
    const tap = async (node, fn) => { if (!node) return; for (const t of ["click", "pointerup", "touchend"]) { try { const lid = await node.addEventListener(t, () => { const n = now(); if (n - openAt < 260 || (t === "click" && gate.stray()) || n - (hits.get(fn) ?? 0) < 500) return; hits.set(fn, n); fn(); }); if (lid != null) fanOffs.push([node, t, lid]); } catch { /* 그 이벤트가 없는 판 */ } } };
    await new Promise((r) => setTimeout(r, 24)); if (fan !== f) return;
    back.setStyleAttribute(dim(true)).catch(() => {}); setFace(true).catch(() => {});
    el.setStyleAttribute(box(pos[0], cy - look.size / 2, 0.42)).catch(() => {});
    f.kids.forEach((k, i) => k?.setStyleAttribute(cell(F.spots[i], i, true)).catch(() => {}));
    f.edit?.setStyleAttribute?.(`position:absolute;left:${Math.round((side() ? -1 : 1) * (F.rx / 2) - 22)}px;top:-22px;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;color:#fff;background:rgba(255,255,255,.16);cursor:pointer;opacity:1;transform:scale(1);transition:transform .4s cubic-bezier(.3,1.5,.5,1) .16s,opacity .2s .16s;${NOTAP}`)?.catch?.(() => {});
    await Promise.all([tap(back, () => shut()), tap(f.edit, () => { shut(); run({ key: "edit", open: onEdit }); }), ...f.kids.map((k, i) => tap(k, () => pick(i, f)))]);
  }
  async function pick(i, f) {
    const it = f.L[i]; if (!it) return;
    if (!it.toggle) { shut(); run(it); return; }
    const v = !f.states[i]; f.states[i] = v;
    const c = await f.kids[i].querySelector(":scope > div").catch(() => null); c?.setStyleAttribute(disc(it, v)).catch(() => {});
    Promise.resolve().then(() => it.toggle.set(v)).then((ok) => { if (ok === false) throw new Error("저장하지 못함"); }).catch((e) => { f.states[i] = !v; c?.setStyleAttribute(disc(it, !v)).catch(() => {}); log("켜고 끄기 실패", e?.message ?? e); });
  }
  async function shut(fast) {
    const f = fan; if (!f) return; fan = null; openN++;
    const offs = fanOffs.splice(0);
    if (el) { place(fast ? 0 : 0.34).catch(() => {}); setFace(false).catch(() => {}); }
    if (!fast) { f.back?.setStyleAttribute(dim(false)).catch(() => {}); f.edit?.setStyleAttribute?.("display:none")?.catch?.(() => {}); f.kids?.forEach((k, i) => k?.setStyleAttribute(cell(f.F.spots[i], i, false)).catch(() => {})); await new Promise((r) => setTimeout(r, 230)); }
    for (const [n, t, id] of offs) { try { await n.removeEventListener?.(t, id); } catch { /* 없음 */ } }
    for (const n of [f.back, f.box0]) { try { await n?.remove(); } catch { /* 이미 없음 */ } }
  }
  // 여는 중에 또 누르면 창이 두 개 겹쳤다(#320-5) → 끝날 때까지(길어도 8초) 한 번만
  const run = (it) => { if (now() < (opening.get(it.key) ?? 0)) return; opening.set(it.key, now() + 8000); Promise.resolve().then(it.open).catch((e) => log("열기 실패", e?.message ?? e)).finally(() => opening.delete(it.key)); };

  async function show() {
    if (closing) return false; const d = await ensureDoc(); if (!d) return false; if (el) return true;
    await measure(d); look = await loadFabLook(api, FAB_LOOK_MOON); pos = fit(...((await load()) ?? presetSpots(view.w, view.h, look.size)[1]));
    for (const t of [tag, `${tag}dim`, `${tag}fan`]) { const old = await d.querySelector(`[x-dusk="${t}"]`); if (old) await old.remove(); }
    el = await d.createElement("div"); await el.setAttribute("x-dusk", tag);
    await place(); await el.setInnerHTML('<div role="button" title="Dusk 바로가기" aria-label="Dusk 바로가기"></div>'); moonEl = await el.querySelector(":scope > div"); await setFace(false);
    const xy = (ev) => { const t = ev?.touches?.[0] ?? ev?.changedTouches?.[0] ?? ev; return Number.isFinite(t?.clientX) && Number.isFinite(t?.clientY) ? [t.clientX, t.clientY] : null; };
    let t0 = 0, drag = null, moved = false, handled = 0, longT = null, last = 0, armed = null; const offs = [];
    const toggle = () => { handled = now(); (fan ? shut() : spread()).catch((e) => { fan = null; log("펼치기 실패", e?.message ?? e); }); };
    const cycle = () => { const s = presetSpots(view.w, view.h, look.size), i = s.findIndex(([x, y]) => Math.abs(x - pos[0]) < 8 && Math.abs(y - pos[1]) < 8); pos = s[(i + 1) % s.length]; place(0.4).catch(() => {}); save(); };
    const start = (ev) => { if (!gate.start(ev)) return; const n = now(); if (n - last < 350) return; last = n; arm(); t0 = n; moved = false; const p = xy(ev); drag = p ? { sx: p[0], sy: p[1], ox: pos[0], oy: pos[1] } : null; setFace(!!fan, true).catch(() => {}); clearTimeout(longT); if (!drag) longT = setTimeout(() => { if (t0 && !moved && !fan) { handled = now(); t0 = 0; drag = null; disarm(); setFace(false).catch(() => {}); cycle(); } }, LONG); };
    const move = (ev) => { if (!t0 || !drag) return; const p = xy(ev); if (!p) return; const dx = p[0] - drag.sx, dy = p[1] - drag.sy; if (!moved && Math.hypot(dx, dy) < MOVE) return; if (!moved) { moved = true; clearTimeout(longT); if (fan) shut(true).catch(() => {}); } pos = fit(drag.ox + dx, drag.oy + dy); place().catch(() => {}); };
    const end = () => { disarm(); gate.up(); if (!t0) return; t0 = 0; clearTimeout(longT); drag = null; if (moved) { handled = now(); setFace(false).catch(() => {}); save(); return; } setFace(!fan).catch(() => {}); toggle(); };
    const on = async (target, t, fn) => { try { const id = await target.addEventListener(t, fn); if (id != null) offs.push([target, t, id]); } catch { /* 그 이벤트가 없는 판 */ } };
    const MV = ["pointermove", "touchmove", "mousemove"], can = typeof d.removeEventListener === "function";
    // 이동 이벤트는 누르는 동안에만(#83 2-3)
    const arm = () => { if (armed || !can) return; const mine = (armed = []); for (const t of MV) Promise.resolve(d.addEventListener(t, move)).then((id) => { if (id == null) return; if (armed === mine) mine.push([t, id]); else Promise.resolve(d.removeEventListener(t, id)).catch(() => {}); }).catch(() => {}); };
    const disarm = () => { const l = armed; armed = null; for (const [t, id] of l ?? []) Promise.resolve(d.removeEventListener(t, id)).catch(() => {}); };
    for (const t of ["pointerdown", "touchstart", "mousedown"]) await on(el, t, start);
    if (!can) for (const t of MV) await on(d, t, move);
    for (const t of ["pointerup", "touchend", "mouseup", "pointercancel", "touchcancel"]) await on(d, t, end);
    await on(el, "click", () => { setTimeout(() => { if (now() - handled > 400 && !t0 && !gate.stray()) toggle(); }, 60); });   // 누르기 이벤트가 하나도 안 오는 판
    release = async () => { t0 = 0; clearTimeout(longT); disarm(); for (const [tg, t, id] of offs.splice(0)) { try { await tg.removeEventListener?.(t, id); } catch { /* 없음 */ } } };
    await (await d.querySelector("body")).appendChild(el); return true;
  }
  async function hide() { await shut(true).catch(() => {}); const e = el, off = release; el = null; moonEl = null; release = null; if (off) await off().catch(() => {}); if (e) { try { await e.remove(); } catch { /* 이미 없음 */ } } }
  // 신고 #99: 끌 때는 기다리지 않고 들고 있는 요소부터 지운다
  function killNow() { closing = true; const f = fan, off = release, L = [el, f?.back, f?.box0]; el = null; moonEl = null; fan = null; release = null; if (off) off().catch(() => {}); return Promise.all(L.filter(Boolean).map((n) => Promise.resolve().then(() => n.remove()).catch(() => {}))); }
  async function setItems(next) { list = next.slice(); }   // 펼칠 때마다 새로 그린다
  async function setLook(next) { look = cleanLook(next); if (el) { pos = fit(...pos); await place(0.3); await setFace(!!fan); } return true; }
  return { show, hide, killNow, under, setItems, setLook, repaint: () => setFace(!!fan), isOn: () => !!el, isOpen: () => !!fan, items: () => list.slice() };
}
