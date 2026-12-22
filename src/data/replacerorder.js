// 요청 훅(addRisuReplacer) 등록 알림 (2.1.4).
// 리스는 beforeRequest 훅을 등록한 순서대로 부른다. '모델 호출 표시'는 최종 프롬프트를 세야 하므로,
// 다른 훅(장기 기억 애드온 등)이 나중에 붙으면 알려 줘서 맨 뒤로 다시 붙을 수 있게 한다.
// 12-21 wrapBefore(fn): beforeRequest 훅을 리스에 달 때 감쌀 함수(hostreads.js의 본 요청 동안 읽기 나누기). 같은 fn에는 늘 같은 감싼 함수를 써서
//   다시 달기·떼기가 예전과 똑같이 맞물린다. 알림을 받는 쪽(맨 뒤로 다시 붙는 훅)은 원래 fn을 받는다.
export function createReplacerWatch(raw, { wrapBefore = null } = {}) {
  const subs = new Set();
  const wrappers = new WeakMap();
  const regOf = (type, fn) => {
    if (type !== "beforeRequest" || typeof wrapBefore !== "function" || typeof fn !== "function") return fn;
    let w = wrappers.get(fn); if (!w) { w = wrapBefore(fn) ?? fn; wrappers.set(fn, w); }
    return w;
  };
  async function add(type, fn, ...rest) {
    const r = await raw.addRisuReplacer(type, regOf(type, fn), ...rest);
    for (const cb of [...subs]) { try { cb(type, fn); } catch { /* 알림 오류는 등록을 막지 않는다 */ } }
    return r;
  }
  const remove = (type, fn, ...rest) => raw.removeRisuReplacer(type, (typeof fn === "function" && wrappers.get(fn)) || fn, ...rest);
  const onAdded = (cb) => { subs.add(cb); return () => subs.delete(cb); };
  return { add, remove, onAdded };
}
