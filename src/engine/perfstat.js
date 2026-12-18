// 12-11 성능 진단(순수): 이름별로 몇 번·총 몇 ms·가장 오래 걸린 ms를 센다. 글·내용은 남기지 않는다.
// 느린 한 번(slowMs 이상)은 onSlow로 알린다(같은 이름은 quietMs 동안 한 번만).
export function createPerfStat({ slowMs = 80, quietMs = 15e3, onSlow = null, now = () => Date.now(), clock = () => globalThis.performance?.now?.() ?? Date.now() } = {}) {
  const rows = new Map(), lastSlow = new Map();
  const heap = () => { const b = globalThis.performance?.memory?.usedJSHeapSize; return Number.isFinite(b) ? Math.round(b / 1048576) : null; };
  const since = now();
  function add(name, ms) {
    let r = rows.get(name);
    if (!r) rows.set(name, (r = { n: 0, ms: 0, max: 0, slow: 0 }));
    r.n++; r.ms += ms; if (ms > r.max) r.max = ms;
    // 12-18 OOM 신고: 그 단계가 끝날 때의 메모리(크로미움만) 최댓값 — 어느 단계 뒤에 메모리가 커지는지 보려고(MB)
    const h = heap(); if (h != null && !(r.heap >= h)) r.heap = h;
    if (ms >= slowMs) {
      r.slow++;
      const t = now();
      if (onSlow && !(t - (lastSlow.get(name) ?? -Infinity) < quietMs)) { lastSlow.set(name, t); try { onSlow(name, ms); } catch { /* 알림 실패는 무시 */ } }
    }
  }
  // fn을 재며 부른다(약속이면 끝날 때까지)
  function time(name, fn) {
    const t0 = clock();
    let r;
    try { r = fn(); } catch (e) { add(name, clock() - t0); throw e; }
    if (r && typeof r.then === "function") return r.finally(() => add(name, clock() - t0));
    add(name, clock() - t0);
    return r;
  }
  // 보고용: 총 시간이 큰 순서. ms는 소수 한 자리
  function report(limit = 30) {
    const r1 = (x) => Math.round(x * 10) / 10;
    return {
      sinceMin: Math.round((now() - since) / 6e4),
      rows: [...rows.entries()].map(([name, r]) => ({ name, n: r.n, totalMs: r1(r.ms), avgMs: r1(r.ms / r.n), maxMs: r1(r.max), slow: r.slow, ...(r.heap != null ? { heapMaxMB: r.heap } : {}) }))
        .sort((a, b) => b.totalMs - a.totalMs).slice(0, limit)
    };
  }
  return { add, time, report, reset: () => { rows.clear(); lastSlow.clear(); } };
}
