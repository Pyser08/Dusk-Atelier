// 12-12 신고 #169 (사용자 결정: 감지되면 알리고 자동으로, 같은 프롬프트를 쓰는 동안 계속): 프롬프트 정규식이 오래된 '내 말'을 요청에서 지우거나 바꾸면
// 직전 요청이 통째로 이어져야 하는 Gemini 4 캐시가 매 턴 0이 된다. 채팅에는 그대로 있는 내 말만, 마지막으로 보낸 글 그대로 되돌린다. 채팅 원본·프롬프트는 바꾸지 않는다.
// 12-12 누렁이 '쉼표쭈거'(사용자 결정): 최근 몇 개보다 오래된 'AI 응답'의 글을 매 턴 바꾸는 정규식도 같은 방법으로 되돌린다. 빠진 응답은 안 살리고, 30% 넘게 줄어든 응답은 새 글로 본다(keepsent.js와 같은 기준).
// 되살리지 않는 것: 사용자가 지우거나 고치거나 비활성화한 말, 앞에서부터 잘린 옛 대화, 앞뒤 응답이 요청에 없는 말, 한 번도 보낸 기록이 없는 말.
import { dropOnly, DROP_MAX } from "./keepsent.js";
// 12-12 사용자 결정: 전부 되살리지 않고, 프롬프트가 빼거나 바꾸려는 글이 BATCH개 모이면 한꺼번에 그대로 적용한다({{lastmessageid}}-N처럼 매 턴 움직이는 경계를 묶음 경계로 바꾸는 효과).
// 10개는 너무 자주 깨지고 30·40개는 20개보다 뚜렷이 낫지 않았다(80턴 시뮬)
export const BATCH = 20, REVIVE_MOST = 80, REVIVE_RUN = 2, KNOWN_HIT = 0.6, KNOWN_STAY = 0.3, MIN_LINES = 8, HELD_MAX = 20000,   // 12-13 #171: 400개를 넘는 채팅에서 매 턴 오래된 기록이 빠져 그 자리부터 깨졌다. 채팅에 없는 글은 holdSent가 따로 뺀다
  HELD_CHARS = 200000;
const hash = (t) => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const rawOf = (m) => { const t = String(m?.data ?? ""); return `${t.length}:${hash(t)}`; };
const isCell = (m) => (m?.role === "user" || m?.role === "assistant") && typeof m.memo === "string" && m.memo !== "" && m.memo !== "dusk-lore" && typeof m.content === "string";

// 살펴볼 지난 글: [{ bot(AI 응답), m, q(요청의 칸 또는 null), next(바로 뒤에 있는 응답의 id), latest(가장 최근의 지난 내 말) }]
function pastOf(list, chat) {
  const cells = new Map(); for (const c of list) if (isCell(c)) cells.set(c.memo, c);
  let all = Array.isArray(chat?.message) ? chat.message : [];
  const cut = all.findLastIndex((m) => m?.disabled === "allBefore"); all = all.slice(cut + 1).filter((m) => m && !m.disabled && !m.isComment);
  const lastUser = all.findLastIndex((m) => m.role === "user"); if (lastUser < 0) return [];
  const bots = all.map((m, i) => (m.role !== "user" ? i : -1)).filter((i) => i >= 0), out = [];
  for (let i = 0, b = 0; i < lastUser; i++) {   // b: i보다 뒤에 있는 첫 응답의 차례. 12-28 신고 #368: 내 말마다 응답 전체를 훑어 채팅이 두 배면 네 배 걸렸다
    const m = all[i]; if (m.role !== "user" || typeof m.chatId !== "string" || !m.chatId) continue;
    while (b < bots.length && bots[b] < i) b++;
    const p = bots[b - 1], n = bots[b];
    if (p == null || n == null || !cells.has(all[p].chatId) || !cells.has(all[n].chatId)) continue;
    let k = i + 1; while (k < n && !cells.has(all[k].chatId)) k++;   // 연달아 보낸 내 말은 다음에 실제로 있는 칸 앞에
    out.push({ m, q: cells.get(m.chatId) ?? null, next: all[k].chatId, latest: false });
  }
  if (out.length) { const prev = all.findLast((m, i) => i < lastUser && m.role === "user"); const l = out.at(-1); l.latest = l.m === prev; }
  for (const i of bots) { const m = all[i]; if (i < lastUser && typeof m.chatId === "string" && cells.has(m.chatId)) out.push({ bot: true, m, q: cells.get(m.chatId), next: "", latest: false }); }
  return out;
}
const known = (held, m) => { const h = held.get(m.chatId); return h && h.h === rawOf(m) ? h : null; };
// 가장 최근의 지난 내 말은 감싸기(번호 태그 등)로 한 번 바뀌는 게 정상이고 요청 끝이라 캐시를 깨지 않는다
const altered = (x, h) => !!x.q && !x.latest && x.q.content !== h.s && !(x.bot && x.q.content.length < h.s.length * (1 - DROP_MAX));

// 이번 요청에서 새로 빠지거나 바뀐 지난 글 수. sent: 직전 요청에 실제로 나간 글
export function lostCount(list, chat, held, sent) {
  let n = 0;
  for (const x of pastOf(list, chat)) { const h = known(held, x.m); if (!h || !sent?.has(x.m.chatId)) continue; if (!x.q || (altered(x, h) && !dropOnly(h.s, x.q.content))) n++; }
  return n;
}
// gone: 프롬프트 뜻대로 이미 뺀 글(다시 살리지 않는다). 반환 ids: 이번에 되돌린 글, lost: 그중 요청에 아예 없던 글
export function reviveUsers(list, chat, held, gone = new Set()) {
  const add = new Map(), swap = new Map(), bots = [], ids = [], lost = []; let n = 0;
  for (const x of pastOf(list, chat)) {
    const h = known(held, x.m); if (!h) continue;
    if (!x.q) { if (gone.has(x.m.chatId)) continue; ids.push(x.m.chatId); lost.push(x.m.chatId); const a = add.get(x.next) ?? []; a.push({ role: "user", content: h.s, memo: x.m.chatId }); add.set(x.next, a); n++; }
    else if (altered(x, h)) { ids.push(x.m.chatId); swap.set(x.m.chatId, h.s); if (x.bot) bots.push(x.m.chatId); else n++; }
  }
  if (!n && !bots.length) return { messages: list, n: 0, bots, ids, lost };
  return { n, bots, ids, lost, messages: list.flatMap((c) => { if (!isCell(c)) return [c]; const me = swap.has(c.memo) ? { ...c, content: swap.get(c.memo) } : c; const a = add.get(c.memo); add.delete(c.memo); return a ? [...a, me] : [me]; }) };
}
// 실제로 보낸 글을 기억(마지막으로 보낸 모양)
export function holdSent(messages, chat, held) {
  const raw = new Map((Array.isArray(chat?.message) ? chat.message : []).filter((m) => m?.chatId).map((m) => [m.chatId, m]));
  for (const id of [...held.keys()]) if (!raw.has(id)) held.delete(id);
  for (const c of messages) if (isCell(c) && raw.has(c.memo)) { const was = held.has(c.memo); held.set(c.memo, { h: rawOf(raw.get(c.memo)), s: c.content, ...(c.role === "user" ? {} : { bot: true }) }); if (!was && held.size > HELD_MAX) held.delete(held.keys().next().value); }
}
// AI 응답 글은 '보낸 글' 기록(sentToJSON)에 이미 저장되므로 원문 지문만 적고, 읽을 때 거기서 채운다
export function heldToJSON(held) { const out = []; let len = 0; for (const [k, v] of [...held].reverse()) { if (v.bot) { out.push([k, v.h]); continue; } len += v.s.length; if (len > HELD_CHARS) continue; out.push([k, v.h, v.s]); } return out.reverse(); }
export const heldFromJSON = (j, sent = new Map()) => new Map((Array.isArray(j) ? j : []).filter((e) => Array.isArray(e) && e.every((x) => typeof x === "string") && (e.length === 3 || (e.length === 2 && sent.has(e[0])))).map(([k, h, s]) => [k, s === undefined ? { h, s: sent.get(k), bot: true } : { h, s }]));

// 같은 프롬프트인지: 리스는 플러그인에 프리셋 이름을 주지 않는다 → 시스템 지침 줄의 지문(글 없음). 봇 설명·로어북 줄과 Dusk 글은 뺀다
const sq = (t) => String(t ?? "").replace(/\s+/g, "");
export function promptPrint(list, botTexts = []) {
  const own = []; for (const t of botTexts) for (const l of String(t ?? "").split("\n")) { const p = l.split(/\{\{[^{}]*\}\}/).map(sq).sort((a, b) => b.length - a.length)[0]; if (p?.length >= 8) own.push(p.slice(0, 60)); }
  const bot = own.join("\n"), pieces = new Set(own), out = new Set();
  for (const c of list) {
    if (c?.role !== "system" || typeof c.content !== "string" || /^\s*(\[(System · )?Dusk|<!-- RISUPOT_)/.test(c.content)) continue;
    for (const l of c.content.split("\n")) { const s = sq(l); if (s.length < 15) continue; const head = s.slice(0, 60);
      if (pieces.has(head) || bot.includes(head)) continue;
      out.add(hash(s)); if (out.size >= 400) return [...out]; }
  }
  return [...out];
}
export function printHit(saved, now) { if (!(saved?.length >= MIN_LINES)) return 0; const s = new Set(now); return saved.filter((x) => s.has(x)).length / saved.length; }
