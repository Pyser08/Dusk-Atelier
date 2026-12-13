// 내 마지막 말에 붙은 큰 지침 떼어 놓기 (순수, 12-13 사용자 요청): 정규식·모듈이 '마지막 내 말'에만 긴 지침을 붙이면, 다음 턴엔 그 말에서 지침이 사라져
// 직전 요청이 이번 요청의 앞부분이 못 된다(Gemini 4는 끝 약 2천 토큰만 봐준다 → 매 턴 0%). → 지침을 바로 옆 칸으로 나눈다. 그러면 이어붙이기가 다른 '내 말 뒤 글'처럼 다룬다.
// · 채팅에 저장된 내 말이 칸의 맨 앞(또는 맨 뒤)에 글자 그대로 있고, 붙은 글과 빈 줄로 나뉠 때만. 애매하면 그대로 · 글과 순서는 그대로(사이 빈 줄만 칸 나눔이 된다)
// · 태그가 한쪽에만 걸리거나(<입력>…</입력>로 감싼 말), 그림이 달렸거나, 붙은 글이 작으면 그대로
export const EXTRA_MIN = 1200;   // 어림 토큰. 봐주는 끝(약 2,050)에서 내 말·Dusk 글 몫을 뺀 것
const estTok = (t) => { let n = 0; for (const c of t) n += c.charCodeAt(0) > 0x2e80 ? 1 : 0.28; return n; };
// 여닫는 태그가 이 글 안에서 짝이 맞나
function closed(t) { const open = []; for (const [, c, name, self] of t.matchAll(/<(\/?)([A-Za-z가-힣][^<>\n]{0,80}?)(\/?)>/g)) { if (self) continue; const n = name.trim().split(/\s/)[0]; if (!c) open.push(n); else if (open.pop() !== n) return false; } return !open.length; }
export function splitLast(messages, chat) {
  const list = Array.isArray(messages) ? messages : [], none = { messages: list, n: 0 };
  const i = list.findLastIndex((m) => m?.role === "user" && typeof m.memo === "string" && m.memo && m.memo !== "dusk-lore"), m = list[i]; if (!m || typeof m.content !== "string" || m.multimodals?.length || m.cachePoint) return none;
  const raw = (Array.isArray(chat?.message) ? chat.message : []).findLast((x) => x?.role === "user"); if (!raw || raw.chatId !== m.memo) return none;
  const said = String(raw.data ?? "").trim(), text = m.content.trim(); if (!said || text.length <= said.length) return none;
  // 내 말만 든 문단(앞뒤 짧은 태그 포함: <input>말</input>)과 나머지로 나눈다
  const k = text.indexOf(said); if (k < 0 || k !== text.lastIndexOf(said)) return none;
  const gap = /\n[ \t]*\n/g; gap.lastIndex = k + said.length; const a = gap.exec(text)?.index ?? text.length, b = Math.max(0, ...[...text.slice(0, k).matchAll(/\n[ \t]*\n/g)].map((x) => x.index + x[0].length));
  const pre = !text.slice(0, b).trim(), part = text.slice(b, a), rest = pre ? text.slice(a) : a >= text.length ? text.slice(0, b) : "";
  if (!rest.trim() || part.length - said.length > 200 || !closed(rest) || !closed(part) || estTok(rest) < EXTRA_MIN) return none;
  const extra = { role: "user", content: rest.trim() }, mine = { ...m, content: part.trim() };
  return { messages: [...list.slice(0, i), ...(pre ? [mine, extra] : [extra, mine]), ...list.slice(i + 1)], n: 1 };
}
