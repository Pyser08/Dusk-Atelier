// 유미 사용량 통계 읽기(engine/pmstats.js 설명). 보낼 때마다 앞 합계를 적어 두고, 답이 끝나면 다시 읽어 차이를 본다. 저장소는 읽기만 한다
import { PM_STATS_KEY, PM_SAVE_MS, unpackStats, statDelta, pickStat } from "../engine/pmstats.js";
export function createPmStats(api, { now = () => Date.now(), sleep = (ms) => new Promise((r) => { const t = setTimeout(r, ms); t?.unref?.(); }), log = () => {} } = {}) {
  let store, base = null, last = { raw: null, j: null }, off = false;
  // 유미는 통계를 어디에 둘지 고를 수 있다(기본: 이 기기, 또는 세이브 데이터) → 둘 다 본다
  async function raw() {
    if (store === undefined) { try { const s = await api.getLocalPluginStorage?.(); store = typeof s?.getItem === "function" ? s : null; } catch { store = null; } }
    for (const s of [store, api.pluginStorage]) { try { const v = await s?.getItem?.(PM_STATS_KEY); if (v) return v; } catch { /* 다음 */ } }
    return null;
  }
  async function snap() { const r = await raw(); if (!r) return null; if (typeof r === "string" && r === last.raw) return last.j; const j = await unpackStats(r); last = { raw: typeof r === "string" ? r : null, j }; return j; }
  const absent = () => globalThis.__duskPmHook?.why === "absent";
  return {
    // 요청을 넘길 때(기다리지 않는다). 유미는 앞 답을 2초 뒤에 저장하므로, 보낸 지 2초 남짓에 한 번 더 읽어 앞 요청의 늦은 저장을 앞 합계에 넣는다(그때까지 저장된 것은 모두 이번 요청 전의 것)
    mark(sentAt) {
      if (off || absent()) return;
      const b = base = { sentAt, j: null, ready: null };
      const take = async () => { const j = await snap(); if (base === b) b.j = j; };
      b.ready = take().catch(() => {});
      sleep(PM_SAVE_MS + 150).then(() => { if (base === b && !b.done) return take(); }).catch(() => {});
    },
    // 12-25 답이 막 끝났을 때(유미가 저장하기 전 2초 안): 앞 답의 기억 분석이 이번 답 도중에 끝나 저장됐으면 여기까지는 모두 이번 답이 아닌 것 → 그 뒤에 늘어난 것만 이번 답
    near(sentAt) { const b = base; if (off || absent() || !b || b.sentAt !== sentAt || b.done) return; snap().then((j) => { if (base === b && !b.done && j) b.k = j; }).catch(() => {}); },
    // 답이 끝난 뒤. 아직 저장 전이면 null(부르는 쪽이 다시 읽는다)
    async take(sentAt, doneAt, name = "") {
      const b = base; if (!b || b.sentAt !== sentAt || !(doneAt > sentAt) || absent() || now() < doneAt + PM_SAVE_MS) return null;
      try { b.done = true; await b.ready; const j = await snap(); const o = { sentAt, doneAt, name }; return j ? (b.k ? pickStat(statDelta(b.k, j), o) : null) ?? pickStat(statDelta(b.j, j), o) : null; }
      catch (e) { log("유미 통계 읽기 건너뜀", e?.message ?? e); return null; }
    },
    has: () => !!last.j,   // 이번 실행에서 유미 통계를 읽은 적이 있는가
    stop() { off = true; base = null; },
  };
}
