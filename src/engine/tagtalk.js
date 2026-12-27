// 12-25 다른 플러그인이나 모듈이 요청을 다시 만들면서 '채팅의 어느 말인지' 표식(memo)을 지우면, 지난 대화를 대화로 못 알아봐 매 턴 깨졌다.
// → 채팅 원문이 그대로 들어 있는 칸에 처리하는 동안만 표식을 붙인다(보낼 때 뗀다). 순서대로, 원문이 통째로 든 칸만. 순수 함수
const TG = Symbol("tagged"), own = (m) => typeof m?.memo === "string" && m.memo !== "" && !/^(dusk|NewChat|supaMemory|hypaMemory)/i.test(m.memo);
// 12-26 정규식이 옛 답의 낱말을 바꾸거나 줄이면 원문이 통째로 들어 있지 않다 → 그 답을 '새 지침'으로 보고 매 턴 다시 붙였다(지난 대화가 통째로 두 번).
// 고르게 뽑은 10글자 조각 10개 중 4개가 그대로 있으면 같은 말로 본다. 앞의 다섯 조각에 하나도 없으면 그만 본다
const N = 10, L = 10, NEED = 4;
export function alike(raw, t) {
  if (raw.length < 30 || t.length < raw.length * 0.3 || t.length > raw.length * 1.5 + 400) return false; let hit = 0;
  for (let k = 0; k < N; k++) { const at = Math.floor(((raw.length - L) * ((k * 3) % N)) / (N - 1)); if (t.includes(raw.slice(at, at + L))) hit++; if (hit >= NEED) return true; if ((k === 4 && !hit) || hit + N - 1 - k < NEED) return false; }
  return false;
}
// 짧은 말에서 낱말 하나가 바뀐 것: 앞뒤로 같은 글자가 원문의 60% 이상
const ends = (raw, t) => { if (raw.length < 8 || t.length > raw.length * 1.5 + 80) return false; let p = 0, q = 0; const m = Math.min(raw.length, t.length); while (p < m && raw[p] === t[p]) p++; while (q < m - p && raw[raw.length - 1 - q] === t[t.length - 1 - q]) q++; return p + q >= raw.length * 0.6; };
// 내 말이 줄째로(앞뒤가 줄 끝이거나 태그) 들어 있나
const block = (raw, t) => { for (let i = t.lastIndexOf(raw); i >= 0; i = i ? t.lastIndexOf(raw, i - 1) : -1) if ((!i || /[\n>][ \t]{0,4}$/.test(t.slice(Math.max(0, i - 6), i))) && (i + raw.length === t.length || /^[ \t]{0,4}[\n<]/.test(t.slice(i + raw.length, i + raw.length + 6)))) return true; return false; };
export function tagTalk(list, chat) {
  const none = { messages: list, n: 0 }; if (!Array.isArray(list)) return none;
  let all = Array.isArray(chat?.message) ? chat.message : []; all = all.slice(all.findLastIndex((m) => m?.disabled === "allBefore") + 1).filter((m) => m && !m.disabled && !m.isComment && typeof m.chatId === "string" && m.chatId && String(m.data ?? "").trim());
  const have = new Set(list.filter(own).map((m) => m.memo)); if (all.length < 3 || have.size * 2 > Math.min(all.length, list.length)) return none;
  const tags = new Map(); let i = list.length - 1, lost = 0;   // 뒤에서부터: 앞은 리스가 잘랐을 수 있다
  for (let k = all.length - 1; k >= 0 && i >= 0; k--) { const m = all[k], raw = String(m.data).trim(), role = m.role === "user" ? "user" : "assistant"; if (have.has(m.chatId)) { const at = list.findIndex((c) => c.memo === m.chatId); if (at >= 0) i = Math.min(i, at - 1); continue; }
    let j = i, near = lost === 0 && k < all.length - 1; for (; j >= 0; j--) { const c = list[j]; if (own(c) || c?.role !== role || typeof c.content !== "string" || /^\s*\[(Dusk|System · Dusk)/.test(c.content)) continue; const t = c.content.trim(); if (t === raw || (raw.length >= 12 && t.length <= raw.length * 1.5 + 400 && t.includes(raw)) || (lost < 30 && alike(raw, t)) || (near && raw.length >= 2 && ((raw.length < 12 && t.length <= raw.length + 80 && t.includes(raw)) || ends(raw, t)))) break; near = false; }   // near: 짧은 말("응")에 이름·태그가 붙은 것은 바로 앞 자리일 때만
    if (j < 0 && k === all.length - 1 && role === "user") for (j = i; j >= 0 && !(list[j]?.role === "user" && !own(list[j]) && typeof list[j].content === "string" && !/^\s*\[(Dusk|System · Dusk)/.test(list[j].content) && !list[j].multimodals?.length && block(raw, list[j].content.trim())); j--);   // 12-27 신고 #366: 이번 내 말에 큰 글 묶음(로어북 등)이 붙어 온 칸
    if (j < 0) { lost++; continue; } lost = 0; tags.set(j, m.chatId); i = j - 1; }
  if (tags.size < 2) return none;
  return { n: tags.size, messages: list.map((m, k) => (tags.has(k) ? { ...m, memo: tags.get(k), [TG]: { memo: m.memo } } : m)) };
}
export const untag = (list) => (Array.isArray(list) && list.some((m) => m?.[TG]) ? list.map((m) => { if (!m?.[TG]) return m; const { [TG]: t, memo, ...o } = m; return t.memo === undefined ? o : { ...o, memo: t.memo }; }) : list);
