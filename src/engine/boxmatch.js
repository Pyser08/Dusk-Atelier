// 12-13 ⚡ 상자 자리 찾기: 리스는 출력 정규식(생각·상태창 지우기)을 돌리기 전 글을 출력 훅에 주므로, 긴 생각을 지우는 프리셋에선
// 머리·꼬리·30% 지점(matchRecord)이 모두 지워진 글이라 화면에서 짝을 못 찾아 상자가 안 떴다 → 글 곳곳에서 짧게 뽑아 두고, 못 찾았을 때만 둘 이상 맞는 응답을 고른다
const plain = (t) => String(t ?? "").replace(/<[^>]*>/g, "").replace(/[^\p{L}\p{N}]+/gu, "").toLowerCase();
const POINTS = 16, LEN = 20;
// prev: 바로 앞 응답. 거기에도 있는 조각(매번 똑같이 붙는 안내·상태창 틀)은 다른 응답과 헷갈리므로 뺀다
export function picksOf(text, prev = "") {
  const t = plain(text), b = plain(prev), out = []; if (t.length < LEN * 4) return out;
  for (let i = 0; i < POINTS; i++) { const at = Math.floor((t.length - LEN) * (i + 0.5) / POINTS), s = t.slice(at, at + LEN); if (!b.includes(s) && !out.includes(s)) out.push(s); }
  return out;
}
export function matchPicks(recs, text) {
  if (!recs.some((r) => r?.picks?.length)) return null;
  const t = plain(text); let best = null, top = 1;
  for (let i = recs.length - 1; i >= 0; i--) { const n = (recs[i]?.picks ?? []).filter((s) => t.includes(s)).length; if (n > top) { best = recs[i]; top = n; } }
  return best;
}
