// 12-13 캐시 엔진을 갈아 끼우는 자리(장기기억 쪽). 캐싱 애드온이 켜지면 use(kit), 꺼지면 drop() → 장기기억에 든 예비 엔진으로.
// 새 엔진이 켜지다 실패하거나 요청을 다루다 오류를 내면 바로 예비 엔진으로 돌아간다(캐시 때문에 요청이 막히지 않게).
import { KIT_API } from "./cachekit.js";
// builtin: 예비 묶음, injector: 주입기(useTail), makeView(kit, tail): 표시 만들기, onView(view): 지금 표시를 알림
export function createCacheSlot({ builtin, injector, makeView, onView = () => {}, log = () => {} }) {
  let kit = builtin, view = null, started = false, queue = Promise.resolve();
  const job = (f) => { const p = queue.then(f, f); queue = p.catch(() => {}); return p; };
  async function swap(next) {
    const tail = next.createGemTail && injector.makeTail(next.createGemTail), v = makeView(next, tail);   // 여기서 실패하면 지금 엔진은 그대로다
    const old = view; if (old && started) await old.stop().catch(() => {});
    injector.useTail(tail); kit = next; view = v; onView(v);
    if (started) await v.start();
  }
  const back = () => swap(builtin);
  const slot = {
    init() { const tail = injector.gemTail; view = makeView(builtin, tail); onView(view); return view; },
    start: () => job(async () => { started = true; await view.start(); }),
    stop: () => job(async () => { started = false; await view?.stop(); }),
    use: (next) => job(async () => {
      if (next?.api !== KIT_API) throw new Error("캐싱 애드온과 장기기억의 버전이 안 맞아요 — 둘 다 업데이트해 주세요");
      try { await swap(next); log(`캐싱 애드온 v${next.version} 사용`); } catch (e) { await back().catch(() => {}); throw e; }
    }),
    drop: (only = null) => job(async () => { if (kit === builtin || (only && kit !== only)) return false; await back(); log("장기기억에 든 캐시 엔진으로 돌아감"); return true; }),
    version: () => (kit === builtin ? "" : kit.version),
    view: () => view
  };
  injector.onTailError = (e) => { if (kit !== builtin) { log(`캐싱 애드온 오류 → 장기기억에 든 엔진으로: ${e?.message ?? e}`); slot.drop().catch(() => {}); } };
  return slot;
}
