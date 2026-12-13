// 12-13 캐시 엔진을 갈아 끼우는 자리(장기기억 쪽). 캐싱 애드온이 켜지면 use(kit), 꺼지면 drop() → 장기기억에 든 예비 엔진으로.
// 새 엔진이 켜지다 실패하거나 요청을 다루다 오류를 내면 바로 예비 엔진으로 돌아간다(캐시 때문에 요청이 막히지 않게).
import { KIT_API } from "./cachekit.js";
import { cmpVer } from "../engine/addons.js";
const soon = (p, ms = 3000) => { let t; return Promise.race([Promise.resolve(p).catch(() => {}), new Promise((r) => { t = setTimeout(r, ms); })]).finally(() => clearTimeout(t)); };   // 저장소가 멈춰도 교체는 한다
// builtin: 예비 묶음, injector: 주입기(useTail), makeView(kit, tail): 표시 만들기, onView(view): 지금 표시를 알림
export function createCacheSlot({ builtin, injector, makeView, onView = () => {}, log = () => {}, waitMs = 5000 }) {
  let kit = builtin, view = null, started = false, live = false, waiting = null, queue = Promise.resolve();
  const job = (f) => { const p = queue.then(f, f); queue = p.catch(() => {}); return p; };
  async function swap(next) {
    const tail = next.createGemTail && injector.makeTail(next.createGemTail), v = makeView(next, tail);   // 여기서 실패하면 지금 엔진은 그대로다
    const old = view; if (old && live) { live = false; await soon(old.stop()); }
    await soon(injector.gemTail?.flush?.());   // 미뤄 둔 기록을 저장한 뒤 넘긴다(새 엔진이 옛 기록을 읽지 않게)
    injector.useTail(tail); kit = next; view = v; onView(v);
    if (started) { live = true; await v.start(); }
  }
  const back = () => swap(builtin);
  // 12-13 사용자 결정: 캐싱 애드온이 설치돼 켜져 있으면 예비는 아예 켜지 않는다. 시작할 때는 애드온을 기다리고(요청도 같이 기다림),
  // waitMs 안에 안 오면(켜기 실패 등) 그때만 예비를 켠다
  const arrive = () => { const w = waiting; waiting = null; if (w) { clearTimeout(w.t); w.ok(); } injector.gate = null; };
  const goLive = async () => { if (started && !live) { live = true; await view.start(); } };
  const slot = {
    init() { const tail = injector.gemTail; view = makeView(builtin, tail); onView(view); return view; },
    start: ({ expect = false } = {}) => job(async () => {
      started = true; if (!expect || kit !== builtin) return goLive();
      let ok; injector.gate = new Promise((r) => { ok = r; });
      waiting = { ok, t: setTimeout(() => { if (!waiting) return; log("캐싱 애드온이 켜지지 않아 장기기억에 든 엔진을 켬"); job(goLive).catch(() => {}).finally(arrive); }, waitMs) };
    }),
    stop: () => job(async () => { started = false; arrive(); if (live) { live = false; await view?.stop(); } }),
    use: (next) => job(async () => {
      if (next?.api !== KIT_API) throw new Error("캐싱 애드온과 장기기억의 버전이 안 맞아요 — 둘 다 업데이트해 주세요");
      // 장기기억에 든 엔진보다 낡은 애드온은 쓰지 않는다(builtin.engine: 장기기억을 빌드할 때 함께 있던 캐싱 버전)
      if (builtin.engine && next.version && cmpVer(next.version, builtin.engine) < 0) { log(`캐싱 애드온 v${next.version}이 장기기억에 든 엔진(v${builtin.engine})보다 낡아 쓰지 않음 — 업데이트되면 켜져요`); await goLive(); arrive(); return false; }
      try { await swap(next); log(`캐싱 애드온 v${next.version} 사용`); return true; } catch (e) { await back().catch(() => {}); throw e; } finally { arrive(); }
    }),
    drop: (only = null) => job(async () => { if (kit === builtin || (only && kit !== only)) return false; await back(); log("장기기억에 든 캐시 엔진으로 돌아감"); return true; }),
    running: () => (live ? (kit === builtin ? "builtin" : "addon") : "none"),
    version: () => (kit === builtin ? "" : kit.version),
    view: () => view
  };
  injector.onTailError = (e) => { if (kit !== builtin) { log(`캐싱 애드온 오류 → 장기기억에 든 엔진으로: ${e?.message ?? e}`); const bad = kit; slot.drop(bad).catch(() => {}); } };
  return slot;
}
