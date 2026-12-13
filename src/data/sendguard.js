// 12-13 보내기 직전 검사(사용자 결정 '자가학습' 1단계): 캐시 맞춤을 다 거친 요청을 직전에 실제로 보낸 요청과 견줘, 채팅 원문은 그대로인데 글만 달라진 지난 말을 직전에 보낸 글로 되돌린다.
// keepsent·revive의 기록과 일부러 따로 둔다 — 신고 #171은 그 기록 자체가 잘못돼(400개 한도) 깨졌고, 같은 기록을 보는 검사로는 못 잡는다.
// 되돌리지 않는 것: 고치거나 새로 온 말, 가장 최근의 지난 내 말(요청 끝이라 괜찮음), 원문을 모르는 칸, 한 번에 여러 개(NEW_MAX 넘게)가 새로 바뀐 턴(토글·이름 바꾸기처럼 일부러 바꾼 것).
// 30% 넘게 줄어든 AI 응답도 그대로 둔다(keepsent·revive와 같은 기준, 12-01 결정). big: 그것까지 되돌리는 비교 시험용
// 되돌린 글이 BATCH개 모이면 한꺼번에 지금 글로 보낸다(revive와 같은 규칙, 사용자 결정 12-12). 장기기억 애드온 전용(data/)
import { BATCH } from "../engine/revive.js";
import { DROP_MAX } from "../engine/keepsent.js";
export const NEW_MAX = 2;
const hash = (t) => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return `${t.length}:${h >>> 0}`; };
const isCell = (m) => (m?.role === "user" || m?.role === "assistant") && typeof m.memo === "string" && m.memo !== "" && typeof m.content === "string";
export const createGuard = () => ({ last: new Map(), held: new Set() });
const rawsOf = (chat) => new Map((Array.isArray(chat?.message) ? chat.message : []).filter((m) => typeof m?.chatId === "string" && m.chatId).map((m) => [m.chatId, hash(String(m.data ?? ""))]));

// pass: 이번 턴은 바뀐 글을 그대로 보낸다(캐시가 이미 식었거나, 되살리기가 모인 글을 적용하는 턴). 반환 { messages, n: 되돌린 수, drop: 한꺼번에 적용한 수 }
export function guardSend(messages, chat, G, { pass = false, big = false } = {}) {
  const list = Array.isArray(messages) ? messages : [], none = (drop = 0) => { G.held.clear(); return { messages: list, n: 0, drop }; };
  if (!G.last.size || pass) return none();
  const raws = rawsOf(chat), users = list.filter((m) => isCell(m) && m.role === "user"), skip = new Set(users.slice(-2).map((m) => m.memo)), hit = new Map();
  for (const m of list) { if (!isCell(m) || skip.has(m.memo)) continue; const p = G.last.get(m.memo), r = raws.get(m.memo); if (p && r && p.r === r && p.role === m.role && p.c !== m.content && (big || m.role === "user" || m.content.length >= p.c.length * (1 - DROP_MAX))) hit.set(m.memo, p.c); }
  if (!hit.size) return none();
  if ([...hit.keys()].filter((k) => !G.held.has(k)).length > NEW_MAX) return none();
  if (hit.size >= BATCH) return none(hit.size);
  G.held = new Set(hit.keys());
  return { messages: list.map((m) => (isCell(m) && hit.has(m.memo) ? { ...m, content: hit.get(m.memo) } : m)), n: hit.size, drop: 0 };
}
// 실제로 보낸 요청을 기억한다(메모리에만)
export function guardSent(messages, chat, G) { const raws = rawsOf(chat); G.last = new Map((Array.isArray(messages) ? messages : []).filter((m) => isCell(m) && raws.has(m.memo)).map((m) => [m.memo, { c: m.content, r: raws.get(m.memo), role: m.role }])); }
