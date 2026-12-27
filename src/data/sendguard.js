// 12-13 보내기 직전 검사(사용자 결정 '자가학습' 1단계): 캐시 맞춤을 다 거친 요청을 직전에 실제로 보낸 요청과 견줘, 채팅 원문은 그대로인데 글만 달라진 지난 말을 직전에 보낸 글로 되돌린다.
// keepsent·revive의 기록과 일부러 따로 둔다 — 신고 #171은 그 기록 자체가 잘못돼(400개 한도) 깨졌고, 같은 기록을 보는 검사로는 못 잡는다.
// 되돌리지 않는 것: 고치거나 새로 온 말, 가장 최근의 지난 내 말(요청 끝이라 괜찮음), 원문을 모르는 칸, 한 번에 여러 개(NEW_MAX 넘게)가 새로 바뀐 턴(토글·이름 바꾸기처럼 일부러 바꾼 것).
// 30% 넘게 줄어든 AI 응답(큰 상태창 등을 떼는 정규식)도 되돌린다(사용자 결정 12-13). keepsent·revive의 30% 기준은 원문을 안 보고 글 모양만으로 가리던 때의 것이고, 여기선 원문이 그대로인지 확인한다
// 되돌린 글이 BATCH개 모이면 한꺼번에 지금 글로 보낸다(revive와 같은 규칙, 사용자 결정 12-12). 장기기억 애드온 전용(data/)
import { BATCH } from "../engine/revive.js";
import { digitsOnly } from "../engine/keepsent.js";
export const NEW_MAX = 2;
const hash = (t) => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return `${t.length}:${h >>> 0}`; };
const isCell = (m) => (m?.role === "user" || m?.role === "assistant") && typeof m.memo === "string" && m.memo !== "" && typeof m.content === "string";
export const createGuard = () => ({ last: new Map(), held: new Set() });
// 요청에 든 말의 원문 지문만(12-28 신고 #368: 요청에 없는 옛 말까지 매 턴 두 번씩 모두 계산했다)
const rawsOf = (chat, list) => { const want = new Set(list.filter(isCell).map((m) => m.memo)); return new Map((Array.isArray(chat?.message) ? chat.message : []).filter((m) => typeof m?.chatId === "string" && want.has(m.chatId)).map((m) => [m.chatId, hash(String(m.data ?? ""))])); };

// pass: 이번 턴은 바뀐 글을 그대로 보낸다(캐시가 이미 식었거나, 되살리기가 모인 글을 적용하는 턴). 반환 { messages, n: 되돌린 수, drop: 한꺼번에 적용한 수 }
export function guardSend(messages, chat, G, { pass = false, batch = BATCH } = {}) {   // batch: 12-15 자동 맞춤이 켜져 있으면 무한(캐시가 식은 턴에만 한꺼번에 — 허브 #344)
  const list = Array.isArray(messages) ? messages : [], none = (drop = 0) => { G.held.clear(); return { messages: list, n: 0, drop }; };
  if (!G.last.size || pass) return none();
  const raws = rawsOf(chat, list), users = list.filter((m) => isCell(m) && m.role === "user"), skip = new Set(users.slice(-2).map((m) => m.memo)), hit = new Map();
  for (const m of list) { if (!isCell(m) || skip.has(m.memo)) continue; const p = G.last.get(m.memo), r = raws.get(m.memo); if (p && r && p.r === r && p.role === m.role && p.c !== m.content) hit.set(m.memo, p.c); }
  if (!hit.size) return none();
  // 12-16 (캐시 사용자 쪽 B): 숫자만 바뀐 칸(옛 메시지의 시간·카운터 표시)은 한 턴에 여러 개가 한꺼번에 바뀌는 게 보통이라 NEW_MAX에 세지 않는다.
  //   NEW_MAX는 이름 바꾸기·토글처럼 일부러 바꾼 걸 존중하려는 것 — 숫자만 바뀐 건 그런 경우가 아니다.
  const cur = new Map(list.filter(isCell).map((m) => [m.memo, m.content]));
  if ([...hit.keys()].filter((k) => !G.held.has(k) && !digitsOnly(hit.get(k), cur.get(k), { runs: 6 })).length > NEW_MAX) return none();
  if (hit.size >= batch) return none(hit.size);
  G.held = new Set(hit.keys());
  return { messages: list.map((m) => (isCell(m) && hit.has(m.memo) ? { ...m, content: hit.get(m.memo) } : m)), n: hit.size, drop: 0 };
}
// 실제로 보낸 요청을 기억한다(메모리에만)
export function guardSent(messages, chat, G) { const list = Array.isArray(messages) ? messages : [], raws = rawsOf(chat, list); G.last = new Map(list.filter((m) => isCell(m) && raws.has(m.memo)).map((m) => [m.memo, { c: m.content, r: raws.get(m.memo), role: m.role }])); }

// 12-13 새로고침 대비: 새로고침하면 이 기록이 비어, 되돌리던 글이 그 턴에 한꺼번에 바뀌며 깨졌다(시뮬: 5턴마다 새로고침 24/30) → 채팅 원문과 다른 부분만 저장한다.
// 원문 그대로 보낸 글은 글 없이 구간 지문 하나로. 그 구간의 원문이 하나라도 바뀌었거나 모양이 이상하면 안 쓴다(예전처럼 빈 기록에서 시작)
export const GUARD_CHARS = 60000;
const listOf = (chat) => (Array.isArray(chat?.message) ? chat.message : []).filter((m) => typeof m?.chatId === "string" && m.chatId);
const roleOf = (m) => (m.role === "user" ? "user" : "assistant");
const digest = (ms) => hash(ms.map((m) => `${m.chatId}:${roleOf(m)}:${hash(String(m.data ?? ""))}`).join("|"));
export function guardToJSON(G, chat) {
  const all = listOf(chat), ok = (m) => { const p = G?.last.get(m.chatId); return !!p && p.role === roleOf(m) && p.r === hash(String(m.data ?? "")); };
  const a = all.findIndex(ok), b = all.findLastIndex(ok); if (a < 0) return null;
  const range = all.slice(a, b + 1), x = [], c = []; let room = GUARD_CHARS;
  for (const m of [...range].reverse()) {   // 자리가 모자라면 최근 글부터
    if (!ok(m)) { x.push(m.chatId); continue; }
    const s = G.last.get(m.chatId).c, d = String(m.data ?? "").trim(); if (s === d) continue;
    const max = Math.min(s.length, d.length); let i = 0, j = 0; while (i < max && s[i] === d[i]) i++; while (j < max - i && s[s.length - 1 - j] === d[d.length - 1 - j]) j++;
    const mid = s.slice(i, s.length - j); if (mid.length > room) { x.push(m.chatId); continue; } room -= mid.length; c.push([m.chatId, i, j, mid]);
  }
  return { f: range[0].chatId, e: range.at(-1).chatId, d: digest(range), x, c, h: [...G.held] };
}
export function guardFromJSON(j, chat) {
  const strs = (l) => Array.isArray(l) && l.every((k) => typeof k === "string");
  if (!j || typeof j !== "object" || !strs(j.x) || !strs(j.h) || !Array.isArray(j.c) || !j.c.every((e) => Array.isArray(e) && typeof e[0] === "string" && Number.isInteger(e[1]) && e[1] >= 0 && Number.isInteger(e[2]) && e[2] >= 0 && typeof e[3] === "string")) return null;
  const all = listOf(chat), a = all.findIndex((m) => m.chatId === j.f), b = all.findIndex((m) => m.chatId === j.e); if (a < 0 || b < a) return null;
  const range = all.slice(a, b + 1); if (digest(range) !== j.d) return null;
  const G = createGuard(), skip = new Set(j.x), cut = new Map(j.c.map((e) => [e[0], e]));
  for (const m of range) { if (skip.has(m.chatId)) continue; const d = String(m.data ?? "").trim(), e = cut.get(m.chatId); G.last.set(m.chatId, { c: e ? d.slice(0, e[1]) + e[3] + d.slice(d.length - e[2]) : d, r: hash(String(m.data ?? "")), role: roleOf(m) }); }
  G.held = new Set(j.h.filter((k) => G.last.has(k))); return G;
}
