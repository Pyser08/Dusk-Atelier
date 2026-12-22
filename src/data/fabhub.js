// 떠 있는 버튼 막대(코어). 장기기억(인물 관계도·채팅 이사)·Dusk Saga(전투·가방) 같은 애드온이 칸을 붙인다.
// 칸이 하나도 없으면 아무것도 그리지 않는다. 리스 화면 권한(mainDom)이 없으면 add()가 false를 알려 부른 쪽이 예전 방식(리스 버튼)으로 간다.
// 칸: { key, title, open, icon?, order? } — order가 작을수록 위(장기기억 10·20, Saga 30·40)
import { createDock } from "./fabdock.js";

export function createFabHub(api, { log = () => {} } = {}) {
  let doc = null, denied = false, job = null, closing = false; const items = new Map(); let seq = 0, below = false, dock = null, q = Promise.resolve();
  const serial = (fn) => { const p = q.then(fn, fn); q = p.catch(() => {}); return p; };
  const ensureDoc = async () => {
    if (doc) return doc; if (denied || typeof api.getRootDocument !== "function") return null;
    return (job ??= (async () => { try { if (typeof api.requestPluginPermission === "function" && !(await api.requestPluginPermission("mainDom"))) { denied = true; return null; } doc = await api.getRootDocument(); return doc; } catch { return null; } finally { job = null; } })());
  };
  const list = () => [...items.values()].sort((a, b) => (a.order ?? 50) - (b.order ?? 50) || a.n - b.n);
  const sync = () => serial(async () => {
    if (closing) return false;
    const l = list(); if (!l.length) { if (dock) await dock.hide(); return true; }
    if (!(await ensureDoc())) return false;
    if (!dock) dock = createDock(api, { ensureDoc, items: l, log, posKey: "dusk.ui.fabPos", tag: "fab" }); if (below) await dock.under(true);
    await dock.setItems(l); if (!dock.isOn()) return dock.show(); return true;
  });
  return {
    /** 칸 붙이기 → 떼기 함수(붙일 수 없으면 null: 권한 없음 등) */
    async add(item) { if (!item?.key || typeof item.open !== "function") return null; const id = ++seq; items.set(id, { ...item, n: id }); const ok = await sync(); if (!ok) { items.delete(id); return null; } return async () => { if (items.delete(id)) await sync(); }; },
    // 신고 #54: 이미 받아 둔 리스 화면 문서(권한을 새로 묻지 않음) — 끌 때 정리용
    docNow: async () => doc,
    has: (key) => [...items.values()].some((x) => x.key === key),
    ready: async () => !!(await ensureDoc()),
    setLook: (look) => serial(async () => (dock ? dock.setLook(look) : false)),
    under: (v) => { below = !!v; return serial(async () => { if (dock) await dock.under(below); }); },   // Dusk 창이 떠 있는 동안 창 아래로
    hide: () => serial(async () => { if (dock) await dock.hide(); }),
    // 신고 #99: 끌 때 줄(serial)을 기다리지 않고 바로 지운다 — 뒤에 줄 선 그리기는 closing으로 막힌다
    killNow: () => { closing = true; return dock ? dock.killNow() : Promise.resolve(); },
  };
}
