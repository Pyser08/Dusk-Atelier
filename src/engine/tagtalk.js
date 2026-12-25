// 12-25 다른 플러그인이나 모듈이 요청을 다시 만들면서 '채팅의 어느 말인지' 표식(memo)을 지우면, 지난 대화를 대화로 못 알아봐 매 턴 깨졌다.
// → 채팅 원문이 그대로 들어 있는 칸에 처리하는 동안만 표식을 붙인다(보낼 때 뗀다). 순서대로, 원문이 통째로 든 칸만. 순수 함수
const TG = Symbol("tagged"), own = (m) => typeof m?.memo === "string" && m.memo !== "" && !/^(dusk|NewChat|supaMemory|hypaMemory)/i.test(m.memo);
export function tagTalk(list, chat) {
  const none = { messages: list, n: 0 }; if (!Array.isArray(list)) return none;
  let all = Array.isArray(chat?.message) ? chat.message : []; all = all.slice(all.findLastIndex((m) => m?.disabled === "allBefore") + 1).filter((m) => m && !m.disabled && !m.isComment && typeof m.chatId === "string" && m.chatId && String(m.data ?? "").trim());
  const have = new Set(list.filter(own).map((m) => m.memo)); if (all.length < 3 || have.size * 2 > Math.min(all.length, list.length)) return none;
  const tags = new Map(); let i = list.length - 1;   // 뒤에서부터: 앞은 리스가 잘랐을 수 있다
  for (let k = all.length - 1; k >= 0 && i >= 0; k--) { const m = all[k], raw = String(m.data).trim(), role = m.role === "user" ? "user" : "assistant"; if (have.has(m.chatId)) { const at = list.findIndex((c) => c.memo === m.chatId); if (at >= 0) i = Math.min(i, at - 1); continue; }
    let j = i; for (; j >= 0; j--) { const c = list[j]; if (own(c) || c?.role !== role || typeof c.content !== "string" || /^\s*\[(Dusk|System · Dusk)/.test(c.content)) continue; const t = c.content.trim(); if (t === raw || (raw.length >= 12 && t.length <= raw.length * 1.5 + 400 && t.includes(raw))) break; }
    if (j < 0) continue; tags.set(j, m.chatId); i = j - 1; }
  if (tags.size < 2) return none;
  return { n: tags.size, messages: list.map((m, k) => (tags.has(k) ? { ...m, memo: tags.get(k), [TG]: { memo: m.memo } } : m)) };
}
export const untag = (list) => (Array.isArray(list) && list.some((m) => m?.[TG]) ? list.map((m) => { if (!m?.[TG]) return m; const { [TG]: t, memo, ...o } = m; return t.memo === undefined ? o : { ...o, memo: t.memo }; }) : list);
