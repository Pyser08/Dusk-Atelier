// 12-13 ⚡ 상자 자리 찾기: 리스는 출력 정규식(생각·상태창 지우기)을 돌리기 전 글을 출력 훅에 주므로, 긴 생각을 지우는 프리셋에선
// 머리·꼬리·30% 지점(matchRecord)이 모두 지워진 글이라 화면에서 짝을 못 찾아 상자가 안 떴다 → 글 곳곳에서 짧게 뽑아 두고, 못 찾았을 때만 둘 이상 맞는 응답을 고른다
import { squashed } from "./lorelog.js";
const plain = (t) => String(t ?? "").replace(/<[^>]*>/g, "").replace(/[^\p{L}\p{N}]+/gu, "").toLowerCase();
const POINTS = 16, LEN = 20;
// prev: 바로 앞 응답. 거기에도 있는 조각(매번 똑같이 붙는 안내·상태창 틀)은 다른 응답과 헷갈리므로 뺀다
export function picksOf(text, prev = "") {
  const t = plain(text), b = plain(prev), out = []; if (t.length < LEN * 4) return out;
  for (let i = 0; i < POINTS; i++) { const at = Math.floor((t.length - LEN) * (i + 0.5) / POINTS), s = t.slice(at, at + LEN); if (!b.includes(s) && !out.includes(s)) out.push(s); }
  return out;
}
// 12-23 신고 #323-3: 머리·꼬리·30% 지점 가운데 하나만 맞아도 짝으로 봐서, 답마다 똑같이 붙는 상태창·머리말이 열쇠가 되면 예전 답의 상자가 새 답(다른 봇·다른 채팅까지)에 붙었다
//   → 글 곳곳에서 뽑은 조각까지 함께 세어 가장 많이 맞는 기록을 고른다. 긴 글인데 조각이 둘도 안 맞으면 열쇠 하나로는 못 믿는다(틀에서 뽑힌 것일 수 있다). 조각이 없는 옛 기록·짧은 글은 다른 답의 기록과 겹치지 않는 열쇠만 믿는다
export function matchBox(recs, text) {
  const list = (Array.isArray(recs) ? recs : []).filter((r) => r?.head?.length >= 4), sq = squashed(text), t = plain(text); if (sq.length < 4 || !list.length) return null;
  const keysOf = (r) => [r.head, r.tail, r.mid].filter(Boolean), hitKey = (k, i) => (sq.includes(k) ? k : i === 0 && k.length > 24 && sq.includes(k.slice(0, 24)) ? k.slice(0, 24) : "");
  const twin = (a, b) => a.head === b.head && (a.tail ?? "") === (b.tail ?? "") && (a.mid ?? "") === (b.mid ?? "");   // 글이 똑같은 답
  // 기록마다 긴 글을 처음부터 훑지 않게 글의 20자 토막을 한 번만 모아 둔다(조각은 모두 20자)
  const cuts = new Set(); if (list.length > 6) for (let i = 0; i + LEN <= t.length; i++) cuts.add(t.slice(i, i + LEN)); const has = (s) => (cuts.size && s.length === LEN ? cuts.has(s) : t.includes(s));
  let best = null, top = 0;
  for (let i = list.length - 1; i >= 0; i--) {
    const r = list[i], P = r.picks ?? [], got = P.filter(has).length; if (got * 2 + 3 <= top) continue;   // 열쇠가 다 맞아도 못 이긴다
    const hit = keysOf(r).map(hitKey).filter(Boolean);
    // 긴 글이면 같은 채팅의 다른 기록과 견줘 '되풀이되는 문구가 아님'이 드러난 열쇠만(본문이 번역되고 첫 줄만 그대로 보이는 답)
    const others = list.filter((x) => x !== r && !twin(x, r)), sure = P.length < 4 || t.length < LEN * 8 || others.some((x) => x.key === r.key);
    let ok = got > 1; if (!ok && hit.length && sure) ok = hit.some((k) => !others.some((x) => keysOf(x).some((y) => y.includes(k))));
    const score = got * 2 + hit.length; if (ok && score > top) { best = r; top = score; }
  }
  return best;
}
// 첫 답은 견줄 앞 답이 없어 틀에서 뽑은 조각이 섞인다 → 다음 답이 오면 거기에도 있는 조각을 뺀다
export const prunePicks = (picks, next) => { const t = plain(next); return (picks ?? []).filter((s) => !t.includes(s)); };
