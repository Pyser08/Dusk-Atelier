// 12-26 답을 받은 마지막 요청(순수). 오류·취소로 답을 못 받은 요청은 서버에 캐시가 안 남는다고 본다 → 그 요청과 견주면
// '7초 전 요청과 글이 같은데 0%'가 되어 서버 탓으로 보였다(허브: 1분 안에 다시 보낸 턴의 52%가 깨짐, 1~3분은 31%).
// 간격·글 비교·배우는 기능은 모두 마지막으로 답을 받은 요청을 기준으로 한다. 답을 받았는지 모르면 예전처럼 바로 앞 요청을 쓴다(추측하지 않음)
export const KEEP_SENDS = 8;
const talk = (chat) => (Array.isArray(chat?.message) ? chat.message : []).filter((m) => m && !m.disabled);
const idOf = (m, i) => String(m?.chatId || `#${i}`);
export const lastUserId = (chat) => { const l = talk(chat), i = l.findLastIndex((m) => m.role === "user"); return i < 0 ? "" : idOf(l[i], i); };
// 이 요청 뒤에 채팅이 이어졌나: 그때의 마지막 내 말 뒤에 답과 새 내 말이 있으면 답을 받은 것이다(토큰을 못 읽는 연결도 안다)
const movedOn = (chat, u) => { if (!u) return false; const l = talk(chat), i = l.findIndex((m, k) => idOf(m, k) === u); return i >= 0 && l[i + 1] != null && l[i + 1].role !== "user" && l.slice(i + 2).some((m) => m.role === "user"); };
export function noteSend(list, { at, chat = null }) {
  const l = Array.isArray(list) ? list : []; for (const e of l) if (!e.ok && movedOn(chat, e.u)) e.ok = true;
  if (!l.some((e) => e.at === at)) l.push({ at, u: lastUserId(chat), ok: false }); while (l.length > KEEP_SENDS) l.shift(); return l;
}
export function noteAnswer(list, at) { const e = (list ?? []).find((x) => x.at === at); if (e) e.ok = true; return !!e; }
// at에 보낸 요청의 기준: 그 앞에서 마지막으로 답을 받은 요청과, 그 사이에 답을 못 받은 요청 수. 답을 받은 기록이 없으면 null
export function baseOf(list, at) {
  const l = (list ?? []).filter((e) => e.at < at), i = l.findLastIndex((e) => e.ok); return i < 0 ? null : { at: l[i].at, lost: l.length - 1 - i, e: l[i] };
}
// 유미의 생각 서명 표식(본문에 안 보이는 주석). 유미는 기본값으로 최근 10개만 되살려 보낸다 → 11개부터는 턴마다 가장 오래된 서명이 빠져 그 자리부터 캐시가 깨진다
const SIGN = /<!--\s*pm:think:v1:[jgs]:/g;
export const SIGN_LIMIT = 10;
export const signCount = (messages) => (Array.isArray(messages) ? messages : []).reduce((n, m) => n + (m?.role === "assistant" && typeof m.content === "string" && m.content.includes("pm:think") ? (m.content.match(SIGN) ?? []).length : 0), 0);
