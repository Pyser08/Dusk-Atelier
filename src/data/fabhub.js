// 떠 있는 버튼 막대(코어). 장기기억(인물 관계도·채팅 이사)·Dusk Saga(전투·가방) 같은 애드온이 칸을 붙인다.
// 칸이 하나도 없으면 아무것도 그리지 않는다. 리스 화면 권한(mainDom)이 없으면 add()가 false를 알려 부른 쪽이 예전 방식(리스 버튼)으로 간다.
// 칸: { key, title, open, icon?, order? } — order가 작을수록 위(장기기억 10·20, Saga 30·40)
import { createDock } from "./fabdock.js";
import { createMoonFab } from "./fabmoon.js";

// 12-24 새 화면에서는 막대 대신 달 하나(fabmoon.js). 누르면 고른 버튼이 펼쳐진다. 무엇을 넣을지·순서는 이 기기에 적어 둔다
export const FAB_ITEMS_KEY = "dusk.ui.fabItems", FAB_MAX = 7;
export const FAB_FIRST = ["home", "ask", "relmap", "regress", "persona", "quick", "kitmove"];
// 달에서 보이는 짧은 이름과 그림(막대의 긴 이름은 그대로 둔다)
const FACE = { relmap: { name: "관계도", pic: "map" }, regress: { name: "채팅 이사", pic: "move" }, persona: { name: "이 봇에서의 나", pic: "me" }, ask: { name: "기억 묻기" } };
/** 저장값 정리: { on: 고른 순서, off: 직접 뺀 것, shown: 켬/끔(고른 적 없으면 null) } */
export function cleanFabItems(v) { const L = (x) => [...new Set((Array.isArray(x) ? x : []).filter((k) => typeof k === "string" && k))]; return { on: Array.isArray(v?.on) ? L(v.on) : null, off: L(v?.off), shown: typeof v?.shown === "boolean" ? v.shown : null }; }
/** 지금 보일 순서. 애드온이 새로 붙인 칸과 새로 생긴 기본 칸(fresh)은 뺀 적이 없으면 뒤에 저절로 붙는다(받은 기능이 안 보이는 일이 없게) */
export function fabOrder(choice, have, addonKeys) { const on = (choice.on ?? FAB_FIRST).filter((k) => have.has(k)); for (const k of addonKeys) if (!on.includes(k) && !choice.off.includes(k)) on.push(k); return on; }

export function createFabHub(api, { log = () => {}, style = "bar", paint, onEdit = null } = {}) {
  let doc = null, denied = false, job = null, closing = false; const items = new Map(), core = new Map(); let choice = cleanFabItems(null), chosen = null; let seq = 0, below = false, dock = null, q = Promise.resolve();
  const serial = (fn) => { const p = q.then(fn, fn); q = p.catch(() => {}); return p; };
  const ensureDoc = async () => {
    if (doc) return doc; if (denied || typeof api.getRootDocument !== "function") return null;
    return (job ??= (async () => { try { if (typeof api.requestPluginPermission === "function" && !(await api.requestPluginPermission("mainDom"))) { denied = true; return null; } doc = await api.getRootDocument(); return doc; } catch { return null; } finally { job = null; } })());
  };
  const addons = () => [...items.values()].sort((a, b) => (a.order ?? 50) - (b.order ?? 50) || a.n - b.n);
  const readChoice = () => (chosen ??= Promise.resolve().then(() => api.pluginStorage?.getItem?.(FAB_ITEMS_KEY)).then((v) => { choice = cleanFabItems(typeof v === "string" ? JSON.parse(v) : v); }).catch(() => {}));
  const saveChoice = async () => { await api.pluginStorage?.setItem?.(FAB_ITEMS_KEY, JSON.stringify(choice)); };
  const all = () => new Map([...core, ...addons().map((x) => [x.key, { ...core.get(x.key), ...x, ...FACE[x.key] }])]);
  const auto = () => [...addons(), ...(choice.on ? [...core.values()].filter((x) => x.fresh) : [])].map((x) => x.key);
  const visible = () => choice.shown ?? items.size > 0;   // 켜고 끈 적이 없으면 애드온이 칸을 붙였을 때만(권한을 갑자기 묻지 않게)
  const list = () => { if (style !== "moon") return addons(); if (!visible()) return []; const m = all(); return fabOrder(choice, m, auto()).map((k) => m.get(k)); };
  const sync = () => serial(async () => {
    if (closing) return false; if (style === "moon") await readChoice();
    const l = list(); if (!l.length) { if (dock) await dock.hide(); return true; }   // 달에서 다 빼도 아무것도 안 그린다
    if (!(await ensureDoc())) return false;
    if (!dock) dock = (style === "moon" ? createMoonFab : createDock)(api, { ensureDoc, items: l, log, posKey: "dusk.ui.fabPos", tag: "fab", paint, onEdit }); if (below) await dock.under(true);
    await dock.setItems(l); if (!dock.isOn()) return dock.show(); return true;
  });
  return {
    /** 칸 붙이기 → 떼기 함수(붙일 수 없으면 null: 권한 없음 등) */
    async add(item) { if (!item?.key || typeof item.open !== "function") return null; const id = ++seq; items.set(id, { ...item, n: id }); const ok = await sync(); if (!ok) { items.delete(id); return null; } return async () => { if (items.delete(id)) await sync(); }; },
    // 신고 #54: 이미 받아 둔 리스 화면 문서(권한을 새로 묻지 않음) — 끌 때 정리용
    docNow: async () => doc,
    // ── 새 화면(달) ──
    /** Dusk가 늘 갖고 있는 버튼들 [{ key, title, open } | { key, title, toggle: { get, set } }]. 달에서만 쓴다 */
    setCore(L) { core.clear(); for (const x of L) core.set(x.key, x); },
    style: () => style,
    /** 새 화면 ↔ 이전 화면: 지금 것을 내리고 다른 모양으로 */
    setStyle: (v) => { if (style === v) return Promise.resolve(true); style = v; return serial(async () => { const d = dock; dock = null; if (d) await d.hide(); }).then(sync); },
    async choice() { await readChoice(); const m = all(); return { items: fabOrder(choice, m, auto()), have: [...m.values()].map((x) => ({ key: x.key, title: x.name ?? x.title, toggle: !!x.toggle, addon: items.size > 0 && addons().some((y) => y.key === x.key) })), shown: visible() && !!dock?.isOn() }; },
    async setChoice(on) { await readChoice(); const keys = [...all().keys()]; choice = { ...choice, on: on.slice(0, FAB_MAX), off: keys.filter((k) => !on.includes(k)) }; await saveChoice(); return sync(); },
    /** 다른 설정에서 다시 켠 칸: 뺐던 것을 도로 넣는다 */
    async want(key) { await readChoice(); if (!choice.off.includes(key)) return; choice = { ...choice, off: choice.off.filter((k) => k !== key), on: choice.on && [...choice.on, key] }; await saveChoice(); return sync(); },
    /** 켜기·끄기. 켰는데 리스 화면 권한이 없으면 false */
    async setShown(v) { await readChoice(); choice = { ...choice, shown: !!v }; await saveChoice(); if (v) denied = false; return sync(); },
    repaint: () => serial(async () => dock?.repaint?.()),
    has: (key) => [...items.values()].some((x) => x.key === key),
    ready: async () => !!(await ensureDoc()),
    setLook: (look) => serial(async () => (dock ? dock.setLook(look) : false)),
    under: (v) => { below = !!v; return serial(async () => { if (dock) await dock.under(below); }); },   // Dusk 창이 떠 있는 동안 창 아래로
    hide: () => serial(async () => { if (dock) await dock.hide(); }),
    // 신고 #99: 끌 때 줄(serial)을 기다리지 않고 바로 지운다 — 뒤에 줄 선 그리기는 closing으로 막힌다
    killNow: () => { closing = true; return dock ? dock.killNow() : Promise.resolve(); },
  };
}
