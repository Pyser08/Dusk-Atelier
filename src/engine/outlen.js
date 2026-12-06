// 12-07 출력량(사용자 요청): 요청 맨 앞에 '본문 글자 수 몇 자 이상 몇 자 이하'(추론 제외) 지침 한 줄. 순수 로직.
// 값이 같으면 글이 늘 같아서 맨 앞에 둬도 캐시를 깨지 않는다.
export const OUTLEN_MARK = "[Output length]";
const clampN = (v) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n > 0 ? Math.min(n, 100000) : 0; };
// {min, max} → 0은 '제한 없음'. 둘 다 0이면 null. min > max면 서로 바꾼다
export function normalizeOutLen(v) {
  let min = clampN(v?.min), max = clampN(v?.max);
  if (min && max && min > max) [min, max] = [max, min];
  return min || max ? { min, max } : null;
}
const n = (x) => x.toLocaleString("en-US");
export function outLenText(v) {
  const r = normalizeOutLen(v); if (!r) return "";
  const range = r.min && r.max ? `between ${n(r.min)} and ${n(r.max)} characters` : r.min ? `at least ${n(r.min)} characters` : `at most ${n(r.max)} characters`;
  return `${OUTLEN_MARK} Write the visible reply body ${range} long, counting spaces. Reasoning or thinking is not counted. Reach the length with story content, not padding, and never stop mid-sentence to fit the count.`;
}
// 맨 앞(0번)에 system 한 칸. 예전에 넣은 우리 칸은 빼고 다시 넣는다
export function insertOutLen(messages, v) {
  const list = (Array.isArray(messages) ? messages : []).filter((m) => !(m?.role === "system" && String(typeof m.content === "string" ? m.content : "").startsWith(OUTLEN_MARK)));
  const t = outLenText(v);
  return t ? [{ role: "system", content: t }, ...list] : list;
}
