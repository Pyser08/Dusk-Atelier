// 대화를 한 칸으로 합쳐 보내는 프리셋(NoAss류, 순수, 12-13 사용자 요청): 칸에 말 표식이 없어 이어붙이기가 지난 턴 글을 제자리에 다시 못 넣었다 → 옮긴 로어북·기억이 매 턴 자리를 바꿔 Gemini 4 캐시가 0%.
// → 처리하는 동안만 채팅 원문과 글자까지 같은 말을 찾아 말 단위로 나눠 보고(unpack), 보내기 직전에 이웃한 조각을 원래 글자 그대로 다시 합친다(repack). 사이에 낀 Dusk 글만 따로 칸이 된다.
// 원문과 못 맞춘 말(정규식이 바꾼 응답 등)은 옆 조각에 붙은 채 그대로 간다. 내 말을 절반 넘게 못 찾거나 3개 미만이면 손대지 않는다
export const PK = "__duskPk";
const MISS = 24, MIN = 3;
const edge = (t, i, n) => (i === 0 || /[\n:：>\])]/.test(t[i - 1]) || (/\s/.test(t[i - 1]) && /[\n:：>\]*)）】」』|]/.test(t[i - 2] ?? "\n"))) && (i + n === t.length || /[\s<]/.test(t[i + n]));
const own = (m) => typeof m?.memo === "string" && m.memo !== "" && m.memo !== "dusk-lore" && (m.role === "user" || m.role === "assistant");
// 뒤에서부터 순서대로 찾는다. 반환 [{ m, at, len }] 앞→뒤
function find(text, msgs) {
  const out = []; let end = text.length, miss = 0;
  for (let k = msgs.length - 1; k >= 0 && miss < MISS; k--) { const d = String(msgs[k].data ?? "").trim(); if (!d) continue;
    let i = end - d.length < 0 ? -1 : text.lastIndexOf(d, end - d.length); for (let n = 0; i >= 0 && !edge(text, i, d.length) && n < 20; n++) i = i ? text.lastIndexOf(d, i - 1) : -1;
    if (i < 0 || !edge(text, i, d.length)) { miss++; continue; } miss = 0; out.push({ m: msgs[k], at: i, len: d.length, k }); end = i; }
  return out.reverse();
}
export function unpack(messages, chat) {
  const list = Array.isArray(messages) ? messages : [], none = { messages: list, n: 0 };
  let all = Array.isArray(chat?.message) ? chat.message : []; all = all.slice(all.findLastIndex((m) => m?.disabled === "allBefore") + 1).filter((m) => m && !m.disabled && !m.isComment && typeof m.chatId === "string" && m.chatId);
  const mine = all.at(-1), side = mine?.role === "user" ? "user" : "assistant"; if (!mine || all.length < MIN + 1 || list.filter(own).length > 1) return none;   // 12-26 이어쓰기(마지막이 AI 답)도 나눈다 — 안 나누면 합친 대화 전체가 '바뀐 지침'으로 한 번 더 붙었다
    // 말마다 칸이 따로 있으면 할 일이 없다
  const old = all.slice(0, -1), said = String(mine.data ?? "").trim(); if (!said) return none;
  let best = null; list.forEach((m, i) => { if ((m?.role !== "user" && m?.role !== "assistant") || typeof m.content !== "string" || own(m) || m.multimodals?.length || m.cachePoint || /^\s*\[(Dusk|System · Dusk)/.test(m.content)) return;
    const f = find(m.content, old); if (f.length >= MIN && (!best || f.length > best.f.length)) best = { i, f }; });
  if (!best) return none;
  const span = old.slice(best.f[0].k), users = span.filter((m) => m.role === "user" && String(m.data ?? "").trim()); if (best.f.filter((x) => x.m.role === "user").length * 2 < users.length) return none;
  const cell = list[best.i], text = cell.content, { f } = best; if (cell.memo) return none;
  // 이번 내 말: 자기 칸이 있거나(뒤쪽 칸), 합친 칸의 맨 뒤에 들어 있다. 어느 쪽도 아니면 그대로
  let at = list.findIndex((m) => own(m) && m.memo === mine.chatId), tag = null;
  if (at < 0) { at = list.findLastIndex((m, i) => i > best.i && m?.role === side && typeof m.content === "string" && m.content.includes(said)); if (at >= 0) tag = { i: at }; }
  if (at >= 0 && at < best.i) return none;
  const hits = f.slice(); if (at < 0) { const from = f.at(-1).at + f.at(-1).len, i = text.lastIndexOf(said); if (i < from || !edge(text, i, said.length)) return none; hits.push({ m: mine, at: i, len: said.length }); }
  const parts = [], id = `${best.i}.${Math.random().toString(36).slice(2, 8)}`, bare = cell; let pos = text.lastIndexOf("\n", hits[0].at - 1) + 1; if (!hits[0].at) pos = 0;   // 첫 말의 이름표(User: )는 그 말에 붙여 둔다
  if (pos) parts.push({ ...bare, content: text.slice(0, pos), [PK]: { id, pre: "" } });
  hits.forEach((h, n) => { parts.push({ ...bare, role: cell.role, content: text.slice(h.at, h.at + h.len), memo: h.m.chatId, [PK]: { id, pre: text.slice(pos, h.at) } }); pos = h.at + h.len; });
  if (pos < text.length) parts.push({ ...bare, content: text.slice(pos), [PK]: { id, pre: "" } });
  return { messages: list.flatMap((m, i) => (i === best.i ? parts : tag?.i === i ? [{ ...m, memo: mine.chatId, [PK]: { id: -1, pre: "", memo: m.memo } }] : [m])), n: hits.length };
}
// 이웃한 조각을 원래 글자 그대로 합치고, 붙였던 표식을 지운다
export function repack(messages) {
  if (Array.isArray(messages) && !messages.some((m) => m?.[PK])) return messages;   // 나눈 적이 없으면 받은 그대로(다른 단계가 '같은 목록이면 안 바뀐 것'으로 본다)
  const out = []; let last = null;
  for (const m of Array.isArray(messages) ? messages : []) { const p = m?.[PK]; if (!p) { out.push(m); last = null; continue; }
    const { [PK]: _, memo: __, ...c } = m; if (p.id === -1) { out.push(p.memo === undefined ? c : { ...c, memo: p.memo }); last = null; continue; }
    if (last?.id === p.id) { last.c.content += p.pre + c.content; continue; }
    if (!(p.pre + c.content).trim()) { last = null; continue; }   // 빈 줄만 남은 조각은 칸으로 만들지 않는다
    const n = { ...c, content: p.pre + c.content }; out.push(n); last = { id: p.id, c: n }; }
  return out;
}
