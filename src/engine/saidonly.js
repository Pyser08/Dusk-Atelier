// 내 말에서 봇 Lua가 써넣은 글 빼기 (순수, 12-13 사용자 결정): Lua 봇이 이번 턴 자료(<!--…START-->…<!--…END-->)와 모델용 지시(<!--…OOC…--> 뒤)를 내 말 원문에 붙인다.
// 자료가 앞에 붙어 기억 분석(내 말 앞 3,000자까지)이 내 말을 통째로 놓쳤고, 회상 검색어도 거의 다 자료였다 → 기억이 '읽는 사본'에서만 뺀다.
// 채팅 원문·보내는 요청·원문 대조값(memanchor·messageText)·옛 대화 자르기는 그대로 둔다(바꾸면 기록이 끊기거나 캐시가 깨진다). 표시가 확실한 것만. 표시가 없는 글은 한 글자도 바꾸지 않는다
const PAIR = /<!--\s*([^<>\n]{0,60}?)(?:START|BEGIN)\s*-->[\s\S]*?<!--\s*\1END\s*-->/gi, OOC = /<!--\s*(?:[^<>\n]{0,40}[_\s:-])?OOC(?:[_\s:-][^<>\n]{0,40})?\s*-->[\s\S]*$/i;
export function saidOnly(text) {
  const raw = String(text ?? ""); if (!raw.includes("<!--")) return raw;
  const s = raw.replace(PAIR, "\n").replace(OOC, ""); return s === raw ? raw : s.replace(/\n{3,}/g, "\n\n").trim();
}
