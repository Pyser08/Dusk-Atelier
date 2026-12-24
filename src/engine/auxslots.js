// 2.5.7부터 2번 안(사용자: 분석이 2번 넘게 돈다): 응답 뒤 기록 1번 + 남는 자리 하나(응답 앞 정리 노트 또는 밀린 일). 성인 기록은 일반과 한 호출이라 자리를 따로 안 잡는다 — 거절당한 응답만 한 번 더 묻는다.
// 12-11 보조 호출 3번 안(사용자: PDF를 써도 호출이 많으면 부답이 난다): 응답 하나(턴)마다 보조 모델 호출 자리(AUX_MAX).
// 예약 자리: 응답 앞(더 정확하게의 정리 노트) · 기록. 남는 자리는 밀린 일 하나 — 우선순위가 높은 일부터.
// 자리를 못 받은 일은 '기다림'으로 남고, 기다리는 일이 있으면 그다음 턴은 응답 앞 호출을 건너뛰어 자리를 낸다.
// 버튼(사용자가 누른 일)은 여기에 묶지 않는다. 코어·애드온이 같은 장부를 쓰게 globalThis에 둔다.
export const AUX_MAX = 2;
export const BACKLOG_ORDER = ["retry", "memory", "profile", "gauge", "general", "adult", "fill", "digest"];
const STALE = 3;   // 이 턴 수 동안 다시 묻지 않은 기다림은 지운다(조건이 사라진 일이 자리를 막지 않게)

export function createAuxSlots({ max = AUX_MAX } = {}) {
  let turn = 0, used = [], reserved = 0, preNext = false, halted = false;
  const wants = new Map();   // 종류 → 마지막으로 자리를 못 받은 턴
  const prio = (k) => { const i = BACKLOG_ORDER.indexOf(k); return i < 0 ? 99 : i; };
  const free = () => halted ? 0 : Math.max(0, max - reserved - used.length);
  return {
    // 응답 앞 호출을 해도 되는지(기다리는 일이 있으면 이번 턴은 건너뛴다)
    allowPre() { const ok = wants.size === 0; preNext = ok; return ok; },
    // 응답이 끝나 턴을 연다: 예약 자리를 잡는다
    begin({ general = true } = {}) {
      turn++; used = []; halted = false; reserved = Number(preNext) + Number(!!general); preNext = false;
      for (const [k, t] of wants) if (turn - t > STALE) wants.delete(k);
      return turn;
    },
    free,
    halted: () => halted,
    halt() { halted = true; },   // 생성 중지: 다음 턴까지 새 일을 시작하지 않는다
    take(kind) {
      const higher = [...wants.keys()].some((k) => k !== kind && prio(k) < prio(kind));
      if (free() > 0 && !higher) { used.push(kind); wants.delete(kind); return true; }
      wants.set(kind, turn);
      return false;
    },
    state() { return { turn, max, reserved, used: [...used], wants: [...wants.keys()] }; },
  };
}
export const auxSlots = () => (globalThis.__duskAuxSlots ??= createAuxSlots());
