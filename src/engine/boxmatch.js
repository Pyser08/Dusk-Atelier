// 12-13 ⚡ 상자 자리 찾기: 리스는 출력 정규식(생각·상태창 지우기)을 돌리기 전 글을 출력 훅에 주므로, 긴 생각을 지우는 프리셋에선
// 머리·꼬리·30% 지점(matchRecord)이 모두 지워진 글이라 화면에서 짝을 못 찾아 상자가 안 떴다 → 글 곳곳에서 짧게 뽑아 두고, 못 찾았을 때만 둘 이상 맞는 응답을 고른다
import { headKey, midKey, squashed, tailKey } from "./lorelog.js";
const plain = (t) => String(t ?? "").replace(/<[^>]*>/g, "").replace(/[^\p{L}\p{N}]+/gu, "").toLowerCase();
const POINTS = 16, LEN = 20;
// 12-28 신고 #368: 생각은 화면에서 숨겨지거나 앞 답을 그대로 옮겨 쓰기도 해서, 거기서 뽑은 열쇠·조각은 제 답에 안 맞고 옛 답에 맞았다 → 생각을 뺀 본문에서만 뽑는다. 본문이 아직 없으면 전체 글
const THINK = /<(thoughts?|think(?:ing)?|reasoning)>[\s\S]*?<\/\1>/gi, THINK_END = /^[\s\S]*<\/(?:thoughts?|think(?:ing)?|reasoning)>/i, THINK_OPEN = /<(?:thoughts?|think(?:ing)?|reasoning)>[\s\S]*$/i;
export function bodyOf(text) { const t = String(text ?? ""); if (!/<\/?(?:thought|think|reasoning)/i.test(t)) return t; const b = t.replace(THINK, "").replace(THINK_END, "").replace(THINK_OPEN, ""); return squashed(b).length >= 4 ? b : t; }
export const keysOf = (text) => { const b = bodyOf(text); return { head: headKey(b), tail: tailKey(b), mid: midKey(b) }; };
// prev: 바로 앞 응답. 거기에도 있는 조각(매번 똑같이 붙는 안내·상태창 틀)은 다른 응답과 헷갈리므로 뺀다
export function picksOf(text, prev = "") {
  const t = plain(bodyOf(text)), b = plain(prev), out = []; if (t.length < LEN * 4) return out;
  for (let i = 0; i < POINTS; i++) { const at = Math.floor((t.length - LEN) * (i + 0.5) / POINTS), s = t.slice(at, at + LEN); if (!b.includes(s) && !out.includes(s)) out.push(s); }
  return out;
}
// 12-23 신고 #323-3: 머리·꼬리·30% 지점 가운데 하나만 맞아도 짝으로 봐서, 답마다 똑같이 붙는 상태창·머리말이 열쇠가 되면 예전 답의 상자가 새 답(다른 봇·다른 채팅까지)에 붙었다
//   → 글 곳곳에서 뽑은 조각까지 함께 세어 가장 많이 맞는 기록을 고른다. 긴 글인데 조각이 둘도 안 맞으면 열쇠 하나로는 못 믿는다(틀에서 뽑힌 것일 수 있다). 조각이 없는 옛 기록·짧은 글은 다른 답의 기록과 겹치지 않는 열쇠만 믿는다
// 화면 글에 생각이 보이면 본문끼리 먼저 견준다(생각이 앞 답을 옮겨 썼으면 두 답 모두에 맞는다). 못 찾으면 전체 글로(예전 기록의 열쇠는 생각에서 뽑혔을 수 있다)
export function matchBox(recs, text) { const b = bodyOf(text); return matchIn(recs, b) ?? (b !== text ? matchIn(recs, text) : null); }
function matchIn(recs, text) {
  const list = (Array.isArray(recs) ? recs : []).filter((r) => r?.head?.length >= 4), sq = squashed(text), t = plain(text); if (sq.length < 4 || !list.length) return null;
  const all = (r) => [r.head, r.tail, r.mid].filter(Boolean), hitKey = (k, r) => (sq.includes(k) ? k : k === r.head && k.length > 24 && sq.includes(k.slice(0, 24)) ? k.slice(0, 24) : "");
  const twin = (a, b) => a.head === b.head && (a.tail ?? "") === (b.tail ?? "") && (a.mid ?? "") === (b.mid ?? "");   // 글이 똑같은 답
  // 기록마다 긴 글을 처음부터 훑지 않게 글의 20자 토막을 한 번만 모아 둔다(조각은 모두 20자)
  const cuts = new Set(); if (list.length > 6) for (let i = 0; i + LEN <= t.length; i++) cuts.add(t.slice(i, i + LEN)); const has = (s) => (cuts.size && s.length === LEN ? cuts.has(s) : t.includes(s));
  let best = null, top = 0, tied = false;
  for (let i = list.length - 1; i >= 0; i--) {
    const r = list[i], P = r.picks ?? [], got = P.filter(has).length; if (got * 2 + 3 < top) continue;   // 열쇠가 다 맞아도 못 이긴다
    const hit = all(r).map((k) => hitKey(k, r)).filter(Boolean), head = r.head && hitKey(r.head, r);
    // 긴 글이면 같은 채팅의 다른 기록과 견줘 '되풀이되는 문구가 아님'이 드러난 열쇠만(본문이 번역되고 첫 줄만 그대로 보이는 답). solo: 기록할 때 앞 답들에 없던 첫 줄임을 확인했다
    const others = list.filter((x) => x !== r && !twin(x, r)), sure = (P.length < 4 && !r.thin) || t.length < LEN * 8 || others.some((x) => x.key === r.key), lone = (k) => !others.some((x) => all(x).some((y) => y.includes(k)));
    let ok = got > 1 || (got === 1 && P.length < 4 && hit.length > 0);
    // 30% 지점 열쇠(mid)는 상태창에 걸리기 쉽다 → 조각이 있는 기록에서 본문 조각이 하나도 안 맞으면 그것만으로는 짝으로 보지 않는다(#368)
    if (!ok && sure) ok = hit.some((k) => (k !== r.mid || !(P.length || r.thin)) && lone(k));
    if (!ok && r.solo && head) ok = lone(head);
    const score = got * 2 + hit.length; if (!ok || score < top) continue;
    if (score > top) { best = r; top = score; tied = false; } else if (best.head !== r.head) tied = true;   // 똑같이 맞는 다른 답이 있으면 가릴 수 없다. 첫 줄까지 같으면 앞 답을 이어 쓴 것이거나 같은 글이라 새 기록이 맞다
  }
  return tied ? null : best;
}
// 첫 답은 견줄 앞 답이 없어 틀에서 뽑은 조각이 섞인다 → 다음 답이 오면 거기에도 있는 조각을 뺀다. 12-28 #368: 바로 앞 기록 하나만이 아니라 옛 기록 모두에서(rec.thin = 뺀 적이 있음)
//   조각이 모두 들어 있고 첫 줄도 같으면 앞 답을 이어 쓴 것(또는 같은 글)이라 그대로 둔다
export function prunePicks(recs, next) {
  const t = plain(bodyOf(next)), head = headKey(bodyOf(next)), cuts = new Set(); if (!t) return 0; if (recs.length > 6) for (let i = 0; i + LEN <= t.length; i++) cuts.add(t.slice(i, i + LEN));
  let n = 0; for (const r of recs) { if (!r?.picks?.length) continue; const l = r.picks.filter((s) => !(cuts.size && s.length === LEN ? cuts.has(s) : t.includes(s))); if (l.length === r.picks.length || (!l.length && r.head === head)) continue; r.picks = l; r.thin = 1; n++; }
  return n;
}
// 앱을 막 켜서 앞 답을 모를 때: 채팅에 있는 지난 답들(olds)과 견줘 되풀이되는 조각을 뺀다. 거의 다 들어 있는 글은 이번 답 자신(또는 이어 쓴 앞 답)이라 견주지 않는다. solo: 첫 줄이 지난 답들에 없다
export function againstOlds(text, picks, olds) {
  let l = picks; const head = headKey(bodyOf(text)), me = plain(text), body = plain(bodyOf(text)); let seen = 0, solo = head.length >= 12;
  for (const o of olds) { const t = plain(o); if (!t || me.startsWith(t) || body.startsWith(t)) continue; const n = picks.filter((s) => t.includes(s)).length; if (picks.length ? n > picks.length * 0.7 : squashed(o).includes(tailKey(bodyOf(text)) || head)) continue; seen++; l = l.filter((s) => !t.includes(s)); if (squashed(o).includes(head.slice(0, 24))) solo = false; }
  return { picks: l, thin: l.length < picks.length, solo: seen > 0 && solo };
}
