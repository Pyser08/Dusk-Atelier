// 12-13 신고 #171·#175: 보낸 글 기록(engine/keepsent.js)의 저장 모양. 긴 채팅은 되살리는 글이 수백 개라 통째로 저장하면 한도(60만 자)를 넘어 저장이 조용히 빠졌다
// → '리스가 지금 보내는 글'에서 지워진 조각과 자리만 적는다. 리스가 보낸 글이 저장 때와 같을 때만(지문) 되살린다. 장기기억 애드온 전용(data/)
const hash = (t) => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return `${t.length}:${(h >>> 0).toString(36)}`; };
// s(보낸 글)에서 h(리스가 보내는 글)를 빼고 남는 조각: [[h에서의 자리, 조각]]. h가 s에서 지우기만 한 글이 아니면 null
export function cutsOf(s, h) {
  const out = []; let i = 0, gap = "";
  for (let j = 0; j < h.length; j++) { while (i < s.length && s[i] !== h[j]) gap += s[i++]; if (i >= s.length) return null; if (gap) { out.push([j, gap]); gap = ""; } i++; }
  if (i < s.length) out.push([h.length, s.slice(i)]);
  return out;
}
export function putBack(h, cuts) { let out = "", at = 0; for (const [j, t] of cuts) { out += h.slice(at, j) + t; at = j; } return out + h.slice(at); }
// sent: 보낸 글, kept: 되살리는 글의 id, base: 그 글을 되살리기 전 리스가 보낸 글. 반환 { full: 통째로 저장할 [id, 글], cuts: [id, 지문, 조각] }
export function packSent(sent, kept = new Set(), base = new Map(), { recent = 8, plain = false } = {}) {
  const all = [...sent], tail = new Set(all.slice(-recent).map(([k]) => k)), full = [], cuts = [];
  for (const [k, s] of all) {
    if (tail.has(k)) { full.push([k, s]); continue; } if (!kept.has(k)) continue;
    const h = plain ? null : base.get(k), c = h == null || h === s ? null : cutsOf(s, h);
    if (c) cuts.push([k, hash(h), c]); else full.push([k, s]);
  }
  return { full, cuts };
}
export const cutsFromJSON = (j) => new Map((Array.isArray(j) ? j : []).filter((e) => Array.isArray(e) && typeof e[0] === "string" && typeof e[1] === "string" && Array.isArray(e[2]) && e[2].every((c) => Array.isArray(c) && Number.isInteger(c[0]) && typeof c[1] === "string")).map(([k, h, c]) => [k, { h, c }]));
// 이번 요청의 칸에 저장해 둔 조각을 맞춰 보낸 글 기록을 되살린다(이미 기록이 있으면 그쪽 우선)
export function fillSent(list, cuts, sent) {
  if (!cuts?.size) return;
  for (const m of list) { const e = typeof m?.content === "string" && m.memo ? cuts.get(m.memo) : null; if (e && !sent.has(m.memo) && hash(m.content) === e.h) sent.set(m.memo, putBack(m.content, e.c)); }
  cuts.clear();
}
