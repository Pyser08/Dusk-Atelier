// 요청 훅(addRisuReplacer) 등록 알림 (2.1.4).
// 리스는 beforeRequest 훅을 등록한 순서대로 부른다. '모델 호출 표시'는 최종 프롬프트를 세야 하므로,
// 다른 훅(장기 기억 애드온 등)이 나중에 붙으면 알려 줘서 맨 뒤로 다시 붙을 수 있게 한다.
// 12-21 wrapBefore(fn): beforeRequest 훅을 리스에 달 때 감쌀 함수(hostreads.js의 본 요청 동안 읽기 나누기). 같은 fn에는 늘 같은 감싼 함수를 써서
//   다시 달기·떼기가 예전과 똑같이 맞물린다. 알림을 받는 쪽(맨 뒤로 다시 붙는 훅)은 원래 fn을 받는다.
// 12-22 신고 #320-24 묶기(join ms): 훅마다 리스와 한 번씩 주고받아 대화 전체가 매번 두 번 복사됐다(기능을 다 켜면 10번 넘게).
//   이어서 등록된 우리 요청 훅은 리스에 하나로 달고 안에서 등록 순서대로 부른다. 훅 사이에는 예전(리스가 넘겨줄 때)처럼 사본을 준다.
//   · 맨 뒤 훅(dusk.lastHook 표시)은 따로 단다 — 스스로 맨 뒤로 옮겨 다니므로
//   · join보다 늦게 붙은 훅(나중에 켠 기능·애드온)은 새 묶음으로 단다 — 그 사이 붙은 다른 플러그인보다 앞서지 않게
const LAST = Symbol.for("dusk.lastHook");
const copyOf = (v) => { if (v == null || typeof v !== "object") return v; try { return structuredClone(v); } catch { return v; } };
export function createReplacerWatch(raw, { wrapBefore = null, join = 0, now = () => Date.now() } = {}) {
  const subs = new Set();
  const wrappers = new WeakMap();
  const regOf = (type, fn) => {
    if (type !== "beforeRequest" || typeof wrapBefore !== "function" || typeof fn !== "function") return fn;
    let w = wrappers.get(fn); if (!w) { w = wrapBefore(fn) ?? fn; wrappers.set(fn, w); }
    return w;
  };
  const packs = [];   // { fns, at, run, ready }
  const packOf = (fn) => packs.find((p) => p.fns.includes(fn));
  const canJoin = (type, fn, rest) => join > 0 && type === "beforeRequest" && typeof fn === "function" && !fn[LAST] && !rest.length;
  async function addPacked(fn) {
    const had = packOf(fn); if (had) return had.ready;   // 리스도 같은 함수를 두 번 달지 않는다
    const p = packs.at(-1);
    if (p && now() - p.at < join) { p.fns.push(fn); p.at = now(); try { return await p.ready; } catch (e) { p.fns = p.fns.filter((x) => x !== fn); throw e; } }
    const n = { fns: [fn], at: now(), run: null, ready: null };
    n.run = async (messages, type, ...a) => {
      let cur = messages, first = true;
      for (const f of [...n.fns]) { if (!n.fns.includes(f)) continue; const r = await f(first ? cur : copyOf(cur), type, ...a); first = false; if (r !== undefined) cur = r; }
      return cur;
    };
    packs.push(n);
    n.ready = Promise.resolve().then(() => raw.addRisuReplacer("beforeRequest", regOf("beforeRequest", n.run)));
    try { return await n.ready; } catch (e) { const i = packs.indexOf(n); if (i >= 0) packs.splice(i, 1); throw e; }
  }
  async function removePacked(p, fn) {
    p.fns = p.fns.filter((x) => x !== fn);
    if (p.fns.length) return undefined;
    packs.splice(packs.indexOf(p), 1);
    await p.ready.catch(() => {});
    return raw.removeRisuReplacer("beforeRequest", wrappers.get(p.run) || p.run);
  }
  async function add(type, fn, ...rest) {
    const r = canJoin(type, fn, rest) ? await addPacked(fn) : await raw.addRisuReplacer(type, regOf(type, fn), ...rest);
    for (const cb of [...subs]) { try { cb(type, fn); } catch { /* 알림 오류는 등록을 막지 않는다 */ } }
    return r;
  }
  const remove = (type, fn, ...rest) => type === "beforeRequest" && packOf(fn) ? removePacked(packOf(fn), fn) : raw.removeRisuReplacer(type, (typeof fn === "function" && wrappers.get(fn)) || fn, ...rest);
  const onAdded = (cb) => { subs.add(cb); return () => subs.delete(cb); };
  return { add, remove, onAdded, packs: () => packs.map((p) => p.fns.length) };
}
