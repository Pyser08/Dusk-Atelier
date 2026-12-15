// 채팅 메뉴 정리(본체): 리스 채팅 입력창 ☰ 메뉴(.risu-chat-menu)가 열리면 항목마다 순서(order)·숨김(display)을 단다.
// 리스 화면은 SafeElement(비동기)로만 만질 수 있다. 메뉴는 열 때마다 새로 그려지므로, 열린 메뉴에 표시(x-dusk-cm)가 없으면 다시 적용한다.
// 12-15 성능: 0.25초마다 찾던 것을 리스 화면을 누를 때만 찾는다(☰를 눌러야 메뉴가 열리므로).
//   ☰ 버튼은 click을 stopPropagation해서 문서까지 안 올라온다 → pointerup을 받고, 메뉴가 그려질 때까지 0·0.15·0.4초 뒤 세 번 본다.
// 적용 전 잠깐 원래 모양이 보이지 않게, 설정이 있을 때만 표시 없는 메뉴를 투명하게 둔다(0.5초 뒤엔 실패해도 보임).
import { planMenu, normCfg, isDefault, mergeSeen } from "../engine/menuorder.js";
// 신고 #210: .risu-chat-menu는 리스에 11-28에야 생겼다 → 그 전 리스(같은 자리·클래스 조합)·PocketRisu(드롭다운, role=menu)도 찾는다
const MENUS = [".risu-chat-menu", "div.right-2.bottom-16.z-30.flex-col", '[role="menu"][data-side="top"]'];
const MENU = MENUS.join(","), ATTR = "x-dusk-cm";
const UNMARKED = MENUS.map((m) => `${m}:not([${ATTR}])`).join(",");
const CSS = `${UNMARKED}{opacity:0;animation:dusk-cm-show 0s .5s forwards}@keyframes dusk-cm-show{to{opacity:1}}`;
async function arr(v, limit = 60) { if (Array.isArray(v)) return v.slice(0, limit); if (!v) return []; const out = [], n = Math.min(limit, Number(await v.length()) || 0); for (let i = 0; i < n; i++) out.push(await v.at(i)); return out; }

export const MENU_ORDER_KEY = "dusk.ui.menuOrder.v1";   // { used, order, hidden, seen }
// 런타임: 열린 메뉴에 적용 + 본 항목 모으기. 저장은 아래 createMenuOrder가 한다.
export function createMenuRunner(api, { getCfg, onSeen = () => {}, onDenied = () => {}, retryMs = [150, 400], scheduler = globalThis, log = () => {} } = {}) {
  let doc = null, denied = false, listen = null, busy = false, on = false;
  const stat = { checks: 0, found: 0, err: "", at: 0 };   // 신고 #210: 창에 보여 줄 감지 상태
  async function getDoc() {
    if (denied || typeof api?.getRootDocument !== "function") return null;
    if (doc) return doc;
    try {
      if (typeof api.requestPluginPermission === "function" && !await api.requestPluginPermission("mainDom")) { denied = true; onDenied(); return null; }
      doc = await api.getRootDocument();
      if (!doc) { denied = true; onDenied(); return null; }   // 신고 #210: 허락이 없으면 오류 없이 null만 온다 → 거절로 알린다
    } catch (e) { log(`화면 접근 실패 ${e?.message ?? e}`); doc = null; }
    return doc;
  }
  async function syncCss(d) {
    const want = on && !isDefault(normCfg(getCfg())), cur = await d.querySelector(`style[${ATTR}]`);
    if (want && !cur) { const s = await d.createElement("style"); await s.setAttribute(ATTR, "css"); await s.setInnerText(CSS); await ((await d.querySelector("head")) ?? (await d.querySelector("body"))).appendChild(s); }
    else if (!want && cur) await cur.remove();
  }
  // 열린 메뉴 하나에 적용. force면 이미 표시가 있어도 다시.
  async function apply(d, force = false) {
    stat.checks++;
    const menu = await d.querySelector(force ? MENU : UNMARKED);
    if (!menu) return false;
    stat.found++; stat.at = Date.now();
    const kids = await arr(await menu.getChildren());
    const labels = [];
    for (const k of kids) { try { labels.push(String((await k.innerText()) ?? "")); } catch { labels.push(""); } }
    const plan = planMenu(labels, on ? getCfg() : {});
    // 순서(order)는 세로 flex 안에서만 먹는다(PocketRisu 드롭다운은 flex가 아님)
    if (plan.some((p) => p.order !== "")) { try { await menu.setStyle("display", "flex"); await menu.setStyle("flexDirection", "column"); } catch { /* 닫힘 */ } }
    for (const [i, k] of kids.entries()) {
      try { await k.setStyle("order", plan[i].order); await k.setStyle("display", plan[i].hidden ? "none" : ""); } catch { /* 다시 그려짐 */ }
    }
    try { await menu.setAttribute(ATTR, "1"); } catch { /* 닫힘 */ }
    onSeen(labels);
    return true;
  }
  async function tick() {
    if (busy) return; busy = true;
    try {
      if (globalThis.document?.visibilityState === "hidden") return;
      const d = await getDoc(); if (d) await apply(d);
    } catch (e) { stat.err = String(e?.message ?? e).slice(0, 120); log(`적용 실패 ${stat.err}`); doc = null; }
    finally { busy = false; }
  }
  return {
    isDenied: () => denied,
    status: () => ({ ...stat, listening: !!listen, on }),
    retry() { denied = false; },
    async setEnabled(v) {
      on = !!v;
      if (listen) { try { await listen.el.removeEventListener(listen.type, listen.id); } catch { /* 이미 없음 */ } listen = null; }
      const d = await getDoc();
      if (d) { try { await syncCss(d); await apply(d, true); } catch { /* 메뉴 없음 */ } }
      if (on && d) {
        const onClick = () => { void tick(); for (const ms of retryMs) scheduler.setTimeout(() => void tick(), ms); };
        try { const el = typeof d.addEventListener === "function" ? d : await d.querySelector("body"); listen = { el, type: "pointerup", id: await el.addEventListener("pointerup", onClick) }; }
        catch (e) { log(`클릭 감지 실패 ${e?.message ?? e}`); }
      }
    },
    // 설정을 바꿨을 때: 열린 메뉴에 바로 다시 적용
    async refresh() { const d = doc ?? await getDoc(); if (!d) return; try { await syncCss(d); await apply(d, true); } catch { /* 메뉴 없음 */ } },
    async dispose() { await this.setEnabled(false); doc = null; },
    tickForTest: tick
  };
}

// 저장·시작을 묶은 본체 서비스. 설정 창을 한 번 연 사람(used)만 리스 화면을 지켜본다(안 쓰는 사람에게 화면 접근 허락 창을 띄우지 않으려고).
export function createMenuOrder(api, { runner = null, log = (m) => console.log(`[Dusk 채팅 메뉴 정리] ${m}`), onDenied = () => {} } = {}) {
  let st = { used: false, order: [], hidden: [], seen: [] }, loaded = false;
  const subs = new Set();
  const emit = () => subs.forEach((f) => { try { f(); } catch { /* 무시 */ } });
  const persist = async () => { try { await api.pluginStorage.setItem(MENU_ORDER_KEY, JSON.stringify(st)); } catch (e) { log(`저장 실패 ${e?.message ?? e}`); throw new Error("저장하지 못했어요."); } };
  const R = runner ?? createMenuRunner(api, { getCfg: () => st, log, onDenied,
    onSeen: (labels) => { const n = mergeSeen(st.seen, labels); if (n) { st.seen = n; persist().catch(() => {}); emit(); } } });
  async function load() {
    if (loaded) return st;
    try { const raw = await api.pluginStorage.getItem(MENU_ORDER_KEY); const j = typeof raw === "string" && raw ? JSON.parse(raw) : raw && typeof raw === "object" ? raw : {}; const c = normCfg(j); st = { used: j?.used === true, ...c, seen: normCfg({ order: j?.seen }).order }; } catch { /* 기본값 */ }
    loaded = true; return st;
  }
  return {
    async start() { await load(); if (st.used) await R.setEnabled(true); return st.used; },
    async state() { await load(); return { ...st }; },
    // 설정 창을 열 때: 이때부터 작동(허락 창이 여기서 한 번 뜬다)
    async use() { await load(); if (!st.used) { st.used = true; await persist(); } await R.setEnabled(true); return !R.isDenied(); },
    async save({ order, hidden }) { await load(); Object.assign(st, normCfg({ order, hidden })); await persist(); emit(); await R.refresh().catch(() => {}); return { ...st }; },
    async reset() { return this.save({ order: [], hidden: [] }); },
    async clearSeen() { await load(); st.seen = [...st.order]; await persist(); emit(); },
    subscribe(f) { subs.add(f); return () => subs.delete(f); },
    isDenied: () => R.isDenied(),
    status: () => R.status?.() ?? null,
    retry: () => R.retry(),
    stop: () => R.dispose()
  };
}
