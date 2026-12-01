// 요청 훅을 늘 맨 뒤로 유지한다 (12-01). 리스는 등록한 순서대로 부르므로, 다른 훅이 나중에 붙으면 다시 단다.
// 같은 일을 하는 '모델 호출 표시' 훅과 서로 밀어내지 않게 LAST 표시가 있는 훅의 등록은 무시한다.
export const LAST = Symbol.for("dusk.lastHook");
export function createLastHook(api, fn, { watch = null, delays = [6000, 20000, 60000], relastMs = 400, log = () => {} } = {}) {
  let on = false, busy = false, timer = null, unwatch = null; const timers = [];
  const hook = (m, t) => fn(m, t); hook[LAST] = true;
  async function relast() {
    if (!on || busy || typeof api.removeRisuReplacer !== "function") return; busy = true;
    try { await api.removeRisuReplacer("beforeRequest", hook); await api.addRisuReplacer("beforeRequest", hook); } catch (e) { log("맨 뒤 훅 다시 달기 실패", e?.message ?? e); } finally { busy = false; }
  }
  const soon = () => { clearTimeout(timer); timer = setTimeout(relast, relastMs); };
  async function start() {
    if (on || typeof api.addRisuReplacer !== "function") return on;
    await api.addRisuReplacer("beforeRequest", hook); on = true;
    if (typeof watch === "function") unwatch = watch((type, f) => { if (type === "beforeRequest" && !f?.[LAST]) soon(); });
    for (const ms of delays) timers.push(setTimeout(relast, ms));   // 알림이 없는 옛 본체에서도 늦게 켜지는 애드온 뒤로
    return true;
  }
  async function stop() { on = false; clearTimeout(timer); timers.splice(0).forEach(clearTimeout); unwatch?.(); unwatch = null; try { await api.removeRisuReplacer?.("beforeRequest", hook); } catch { /* 이미 없음 */ } }
  return { start, stop, relast, hook };
}
