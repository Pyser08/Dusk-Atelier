// 채팅 메뉴 정리 런타임: 리스 채팅 입력창 ☰ 메뉴(.risu-chat-menu)가 열리면 항목마다 순서(order)·숨김(display)을 단다.
// 리스 화면은 SafeElement(비동기)로만 만질 수 있다. 메뉴는 열 때마다 새로 그려지므로, 열린 메뉴에 표시(x-dusk-cm)가 없으면 다시 적용한다.
// 적용 전 잠깐 원래 모양이 보이지 않게, 설정이 있을 때만 표시 없는 메뉴를 투명하게 둔다(0.5초 뒤엔 실패해도 보임).
import { planMenu, normCfg, isDefault } from "../../src/engine/menuorder.js";
const MENU = ".risu-chat-menu", ATTR = "x-dusk-cm";
const CSS = `${MENU}:not([${ATTR}]){opacity:0;animation:dusk-cm-show 0s .5s forwards}@keyframes dusk-cm-show{to{opacity:1}}`;
async function arr(v, limit = 60) { if (Array.isArray(v)) return v.slice(0, limit); if (!v) return []; const out = [], n = Math.min(limit, Number(await v.length()) || 0); for (let i = 0; i < n; i++) out.push(await v.at(i)); return out; }

export function createChatMenu(api, { getCfg, onSeen = () => {}, onDenied = () => {}, pollMs = 250, scheduler = globalThis, log = () => {} } = {}) {
  let doc = null, denied = false, timer = null, busy = false, on = false;
  async function getDoc() {
    if (denied || typeof api?.getRootDocument !== "function") return null;
    if (doc) return doc;
    try {
      if (typeof api.requestPluginPermission === "function" && !await api.requestPluginPermission("mainDom")) { denied = true; onDenied(); return null; }
      doc = await api.getRootDocument();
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
    const menu = await d.querySelector(force ? MENU : `${MENU}:not([${ATTR}])`);
    if (!menu) return false;
    const kids = await arr(await menu.getChildren());
    const labels = [];
    for (const k of kids) { try { labels.push(String((await k.innerText()) ?? "")); } catch { labels.push(""); } }
    const plan = planMenu(labels, on ? getCfg() : {});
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
    } catch (e) { log(`적용 실패 ${e?.message ?? e}`); doc = null; }
    finally { busy = false; }
  }
  return {
    isDenied: () => denied,
    retry() { denied = false; },
    async setEnabled(v) {
      on = !!v;
      if (timer) { scheduler.clearInterval(timer); timer = null; }
      const d = await getDoc();
      if (d) { try { await syncCss(d); await apply(d, true); } catch { /* 메뉴 없음 */ } }
      if (on) timer = scheduler.setInterval(tick, pollMs);
    },
    // 설정을 바꿨을 때: 열린 메뉴에 바로 다시 적용
    async refresh() { const d = doc ?? await getDoc(); if (!d) return; try { await syncCss(d); await apply(d, true); } catch { /* 메뉴 없음 */ } },
    async dispose() { await this.setEnabled(false); doc = null; },
    tickForTest: tick
  };
}
