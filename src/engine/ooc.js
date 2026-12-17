// 신고 #253·#255 (순수): OOC(캐릭터 밖에서 작가와 나누는 상담·설정 점검)를 기억이 '읽는 사본'에서만 뺀다.
// 채팅 원문·보내는 요청·원문 대조값·회상 조각 해시는 그대로다(바꾸면 기록이 끊기거나 벡터를 다시 만든다). 표시가 확실한 것만 뺀다:
//   (OOC: …) · [OOC: …] · ((…)) · 줄 맨 앞 'OOC:'로 시작하는 줄. 그냥 괄호나 '(웃음)' 같은 건 건드리지 않는다.
// 섞인 입력(연출 지시 + 실제 RP)은 OOC 부분만 빠지고 RP는 남는다. OOC로 '다음 장면으로 넘겨 줘'라고 해도 답(실제 서사)은 그대로 기록된다.
const PAREN = /\(\s*OOC\s*[:：)][^)]*\)?|\[\s*OOC\s*[:：\]][^\]]*\]?|\(\([\s\S]*?\)\)/gi;
const LINE = /^[ \t>*_-]*OOC\s*[:：].*$/gim;
const HINT = /OOC|\(\(/i;
export function dropOoc(text) {
  const raw = String(text ?? ""); if (!HINT.test(raw)) return raw;
  const s = raw.replace(PAREN, "").replace(LINE, "");
  return s === raw ? raw : s.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}
// 글이 OOC뿐이었는지(빼고 나니 남은 글이 거의 없음)
export const onlyOoc = (text) => { const raw = String(text ?? "").trim(); return !!raw && HINT.test(raw) && dropOoc(raw).replace(/[\s.…!?~]/g, "").length < 4; };
// 기록 모델에게 주는 한 줄(OOC 빼기를 켠 때만). 표시 없는 상담 답도 사실로 적지 않게.
export const OOC_RULE = "\n- Out-of-character talk (author consultation, setting checks, plans proposed or rejected for later) is NOT story. Record only what actually happened in the story. If newest has no story events, output nothing.";
