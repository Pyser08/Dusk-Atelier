// 시험(12-12, 기본 꺼짐 — 설정 inject.cellDiff, 홈 캐시·PDF 상자): 이어붙이기에서 매 턴 조금씩 바뀌는 프리셋·로어북 칸은 글 전체가 턴마다 쌓인다 → 지난번에 보낸 칸이 요청 안에 그대로 남아 있을 때만
// 바뀐 줄·빠진 줄만 보낸다. 비교는 '옛 글에 있던 줄인가'가 아니라 '바로 전 상태'와 한다(값이 A→B→A로 돌아와도 틀리지 않게).
// 줄이 적거나 많이 바뀐 글은 통째로 보낸다(지침문을 조각내지 않으려고).
export const DIFF_MIN = 1500, DIFF_LINES = 10;
export const DIFF_HEAD = "[Dusk · update — the earlier note that starts with the line quoted below still applies in full, except for these changes]";
export const DIFF_GONE = "[No longer applies:]";
const linesOf = (t) => String(t).split("\n").map((l) => l.trim()).filter(Boolean);
const count = (ls) => { const m = new Map(); for (const l of ls) m.set(l, (m.get(l) ?? 0) + 1); return m; };
const minus = (a, b) => { const left = count(b); return a.filter((l) => { const n = left.get(l) ?? 0; if (n) left.set(l, n - 1); return !n; }); };

// base: 지난번 상태(전체 글), anchor: 그 글이 처음 통째로 나갔을 때 첫 줄. 줄일 수 없으면 null
export function diffCell(base, anchor, next) {
  if (next.length < DIFF_MIN) return null;
  const a = linesOf(base), b = linesOf(next); if (b.length < DIFF_LINES) return null;
  const add = minus(b, a), gone = minus(a, b);
  const text = [DIFF_HEAD, `"${anchor}"`, ...(add.length || gone.length ? add : ["(no changes)"]), ...(gone.length ? [DIFF_GONE, ...gone] : [])].join("\n");
  return text.length <= next.length * 0.5 ? text : null;
}
export const firstLine = (t) => (linesOf(t)[0] ?? "").slice(0, 80);
export const sharedShare = (a, b) => { const B = linesOf(b); return B.length ? 1 - minus(B, linesOf(a)).length / B.length : 0; };
