// 12-26 신고 #347: 모듈·스크립트가 몇 턴 지난 답변의 저장된 원문을 매 턴 하나씩 줄여 쓰면(상태창 접기 등), 원문이 달라졌으니 '사용자가 고친 말'로 보고 새 글을 보내 매 턴 통째로 깨졌다.
// → 같은 깊이(뒤에 있는 내 말 수)의 답변이 서로 다른 두 턴에 저절로 바뀐 뒤부터는 스크립트가 한 일로 보고, 이미 보낸 글을 그대로 둔다. 다음에 캐시가 어차피 새로 시작하는 턴에 바뀐 글이 나간다.
// 사용자가 고친 말은 그대로 바로 나간다: 내 말 · 최근 답변(NEAR) · 크게 바뀐 글(CHANGE) · 한 턴에 여러 개(MANY)가 바뀐 것은 스크립트로 보지 않는다.
export const NEAR = 2, CHANGE = 0.4, MANY = 2, PROOF = 2, KEEP_EV = 8, KEEP_SAME = 200;
export const createScript = () => ({ ev: [], same: new Map() });   // ev: [턴, 깊이] · same: 말 번호 → [보낸 때 지문, 지금 지문]
const len = (p) => parseInt(p, 10) || 0;
/** sent: [[말 번호, 보낸 때 원문 지문]] · print(id): 지금 원문 지문(없으면 null) · 반환 print과 같은 함수(스크립트가 바꾼 말은 보낸 때 지문) */
export function scriptPrint(S, sent, chat, print, grew = () => "") {
  const all = Array.isArray(chat?.message) ? chat.message : [], at = new Map(all.map((m, i) => [m?.chatId, i])), turn = all.findLast((m) => m?.role === "user")?.chatId ?? "";
  const users = new Array(all.length + 1).fill(0); for (let i = all.length - 1; i >= 0; i--) users[i] = users[i + 1] + (all[i]?.role === "user" ? 1 : 0);
  const known = (id) => { const s = S.same.get(id), now = print(id); return s && s[1] === now ? s[0] : now; }, moved = [];
  for (const [id, was] of sent) { const i = at.get(id); if (i == null || was == null || all[i].role === "user") continue; const now = known(id); if (now == null || now === was || grew(id, was)) continue; moved.push([id, was, users[i]]); }
  if (moved.length && moved.length <= MANY) for (const [id, was, d] of moved) {
    const now = print(id); if (d <= NEAR || Math.abs(len(now) - len(was)) > len(was) * CHANGE) continue;
    const seen = new Set(S.ev.filter((e) => e[1] === d && e[0] !== turn).map((e) => e[0]));
    if (!S.ev.some((e) => e[0] === turn && e[1] === d)) S.ev = [...S.ev, [turn, d]].slice(-KEEP_EV);
    if (seen.size >= PROOF) { S.same.delete(id); S.same.set(id, [was, now]); }
  }
  for (const id of [...S.same.keys()]) if (!at.has(id) || S.same.size > KEEP_SAME) S.same.delete(id);
  return known;
}
export const scriptToJSON = (S) => (S && (S.ev.length || S.same.size) ? { ev: S.ev, same: [...S.same] } : null);
export const scriptFromJSON = (j) => { const S = createScript(); if (Array.isArray(j?.ev)) S.ev = j.ev.filter((e) => Array.isArray(e) && typeof e[0] === "string" && Number.isInteger(e[1])).slice(-KEEP_EV); if (Array.isArray(j?.same)) for (const [k, v] of j.same.filter((e) => Array.isArray(e) && typeof e[0] === "string" && Array.isArray(e[1]) && e[1].length === 2).slice(-KEEP_SAME)) S.same.set(k, v); return S; };
