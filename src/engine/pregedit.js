// 12-05 임신 상태 직접 바꾸기(순수). 위키 '월경·임신' 칸(cycle.state)과 나의 주기(f.userCycle.state)가 같은 모양을 쓴다:
// { length, start, date, conception, partner, known, birth } — cycle-tracking.js parseCycleBody/formatCycleBody와 같다.
// 기준 날짜는 이야기 날짜(state.date). 모르면 바꾸지 않는다(임신 주차를 셀 기준이 없음).
const dn = (iso) => { const m = /^(\d{1,4})-(\d{2})-(\d{2})$/.exec(iso || ""); if (!m) return NaN; const t = new Date(0); t.setUTCFullYear(+m[1], +m[2] - 1, +m[3]); return Math.round(t.getTime() / 864e5); };
const iso = (n) => { const t = new Date(n * 864e5); return `${String(t.getUTCFullYear()).padStart(4, "0")}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(t.getUTCDate()).padStart(2, "0")}`; };
const addDays = (d, k) => iso(dn(d) + k);

export const PREG_MAX_WEEKS = 40;
// 지금 임신 몇 주인지(표시와 같은 셈: 수정일부터 지난 날 / 7, 0주부터). 임신이 아니거나 모르면 null
export function pregWeeks(st) {
  if (!st?.conception || !st?.date) return null;
  const d = dn(st.date) - dn(st.conception);
  return Number.isFinite(d) && d >= 0 ? Math.floor(d / 7) : null;
}

// act: "preg"(임신으로·주차 바꾸기) · "birth"(출산) · "loss"(유산) · "none"(임신 아님으로) · "known"(본인이 앎/모름) · "partner"(상대)
// opts: { weeks, partner, known } — 반환: 새 상태(못 바꾸면 null). 원래 객체는 건드리지 않는다.
export function editPregnancy(st, act, opts = {}) {
  if (!st || !(st.length >= 21 && st.length <= 45)) return null;
  const date = st.date;
  const next = { ...st };
  if (act === "preg") {
    if (!date || !Number.isFinite(dn(date))) return null;
    const w = Math.max(0, Math.min(PREG_MAX_WEEKS, Math.round(Number(opts.weeks ?? pregWeeks(st) ?? 0) || 0)));
    next.conception = addDays(date, -w * 7);
    if (opts.partner != null) next.partner = String(opts.partner).replace(/[·\n]/g, " ").trim().slice(0, 40);
    next.known = opts.known != null ? !!opts.known : !!st.known;
    next.birth = "";
    return next;
  }
  if (act === "birth" || act === "loss" || act === "none") {
    if (!st.conception) return act === "none" ? next : null;
    Object.assign(next, { conception: "", partner: "", known: false });
    if (act === "birth") { next.birth = date || ""; if (date) next.start = addDays(date, 42); }   // 출산 뒤 6주 회복 후 새 주기(nextCycleState와 같음)
    else if (date) next.start = date;   // 유산·아님: 그날부터 새 주기
    return next;
  }
  if (act === "known") { if (!st.conception) return null; next.known = opts.known != null ? !!opts.known : !st.known; return next; }
  if (act === "partner") { if (!st.conception) return null; next.partner = String(opts.partner ?? "").replace(/[·\n]/g, " ").trim().slice(0, 40); return next; }
  return null;
}

// 신고 #122: 월경 주기 직접 고치기 — 이야기 날짜(st.date)에 'day일째'가 되도록 시작일을 정하고, 주기 길이도 바꾼다(21~45일). 임신 중이면 바꾸지 않는다.
export function editCycleDay(st, { day, length } = {}) {
  if (!st?.date || st.conception) return null;
  const L = Math.round(Number(length ?? st.length)); if (!(L >= 21 && L <= 45)) return null;
  const d = Math.round(Number(day)); if (!(d >= 1 && d <= L)) return null;
  return { ...st, length: L, start: addDays(st.date, -(d - 1)) };
}
export function cycleDayNow(st) {
  if (!st?.date || !st.start) return null;
  const diff = dn(st.date) - dn(st.start); return Number.isFinite(diff) && diff >= 0 ? (diff % st.length) + 1 : null;
}
