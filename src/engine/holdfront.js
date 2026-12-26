// 12-25 허브 깨짐 기록: 리스가 최대 컨텍스트에 맞추느라 맨 앞 대화를 턴마다 한두 개씩 빼면, 직전 요청의 첫 대화부터 달라져 그 턴 캐시가 통째로 0이 된다(서버 탓을 뺀 깨짐의 다섯에 하나).
// → 직전 요청에 있던 앞 대화가 리스 때문에 빠졌으면, 정해 둔 양(HOLD_SHARE)까지는 보낸 글자 그대로 붙들어 둔다. 넘으면 한꺼번에 놓는다(매 턴 깨질 것을 여러 턴에 한 번으로).
// 붙들지 않는 말: 사용자가 지운 말 · 고친 말 · 숨긴 말(disabled) · Dusk가 일부러 자른 말(cutAt까지)
// 순수 함수. 요청 사본만 만들고 채팅은 건드리지 않는다
export const HOLD_SHARE = 0.3;
const isChat = (m) => typeof m?.memo === "string" && m.memo !== "" && (m.role === "user" || m.role === "assistant" || m.role === "model") && typeof m.content === "string";
const same = (a, b) => a.role === b.role && (a.memo === b.memo || a.content === b.content);
const tok = (t) => { let n = 0; for (const c of String(t)) n += c.charCodeAt(0) > 0x2e80 ? 1 : 0.28; return n; };
export const listTok = (l) => (Array.isArray(l) ? l : []).reduce((n, m) => n + (typeof m?.content === "string" ? tok(m.content) : 0), 0);
// 붙들 양: 더 붙들수록 덜 깨지지만 캐시로 읽는 양이 는다. 둘을 더한 값이 가장 싼 자리(√(2·0.9/0.1·전체·한 턴)), 리스 최대 컨텍스트의 HOLD_SHARE까지만
export function holdBudget(list, max) {
  const l = (Array.isArray(list) ? list : []).filter((m) => typeof m?.content === "string"), all = l.reduce((n, m) => n + tok(m.content), 0), C = l.filter(isChat), per = C.length ? (C.reduce((n, m) => n + tok(m.content), 0) / C.length) * 2 : 0;
  return Math.round(Math.min(max * HOLD_SHARE, Math.sqrt(18 * all * per)));
}
/** 이번 요청에서 앞이 밀린 대화. 밀린 게 아니면 빈 배열 */
export function slidOff(list, prev) {
  const one = (l) => (Array.isArray(l) ? l : []).filter(isChat).filter((m, i, a) => !i || a[i - 1].memo !== m.memo), C = one(list), P = one(prev); if (!C.length || !P.length || same(P[0], C[0])) return [];
  const j = P.findIndex((m) => same(m, C[0])); if (j <= 0) return [];
  // 12-26: 프롬프트가 지워 이번 요청에 없는 내 말(되살리기 engine/revive.js가 도로 넣는 말)은 건너뛰고 견준다 — 예전엔 거기서 어긋나 한 번도 못 붙들었다
  const have = new Set(C.map((m) => m.memo)); let q = j;
  for (let k = 0; k < 3 && k < C.length; k++, q++) { while (q < P.length - 1 && !same(P[q], C[k]) && P[q].role === "user" && !have.has(P[q].memo)) q++; if (q >= P.length) break; if (!same(P[q], C[k]) && q < P.length - 1) return []; }   // 마지막 말은 고쳐 다시 보낼 수 있다
  return prev.slice(0, prev.indexOf(P[j])).filter(isChat);   // 이어쓰기로 나눠 보낸 답변은 두 칸 다
}
/** room: 붙들어도 되는 토큰(어림). intact(id, 글): 그 말이 채팅에 고치지 않은 채 있는지 */
export function holdFront(list, prev, { chat = null, cutAt = -1, room = 0, intact = () => true } = {}) {
  const none = { messages: list, n: 0, tok: 0 }, off = room > 0 ? slidOff(list, prev) : []; if (!off.length) return none;
  const all = Array.isArray(chat?.message) ? chat.message : [], at = new Map(all.map((m, i) => [m?.chatId, i])), hidden = all.findLastIndex((m) => m?.disabled === "allBefore");
  let n = 0; for (const m of off) { const i = at.get(m.memo); if (!m.content || i == null || i <= cutAt || i <= hidden || all[i].disabled || !intact(m.memo, String(all[i].data ?? ""))) return none; n += tok(m.content); }
  if (n > room) return { ...none, over: Math.round(n), ids: off.map((m) => m.memo) };
  const to = list.findIndex(isChat); return { messages: [...list.slice(0, to), ...off.map((m) => ({ ...m })), ...list.slice(to)], n: off.length, tok: Math.round(n) };
}
