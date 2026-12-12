// 이야기 날짜(YYYY-MM-DD) 차이(일). 둘 중 하나라도 없으면 null. 날짜가 없을 땐 메시지 6개를 하루로 본다
export const TURNS_PER_DAY = 6;
export function dayGap(a, b) {
  const d = (s) => { const m = String(s ?? "").match(/(\d{3,4})-(\d{1,2})-(\d{1,2})/); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null; };
  const x = d(a), y = d(b); return x == null || y == null ? null : Math.round((y - x) / 86400000);
}
