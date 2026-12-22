// 신고 #318·#319: 채팅 본문 안 상자에 넣는 글(프롬프트 조각·로어북 이름)은 봇·프리셋·모듈의 표시 정규식도 지나간다.
//   그 글이 정규식에 걸려 줄이 지워지면 상자를 닫는 태그까지 사라져 뒤 상자들이 안에 갇힌다 → 글자마다 숫자 표기로 적어 어떤 규칙에도 안 걸리게 한다(화면에는 똑같이 보인다).
export const hard = (s) => { let o = ""; for (const c of String(s ?? "")) o += c === " " ? " " : c === "\u200b" ? "" : `&#x${c.codePointAt(0).toString(16)};`; return o; };
// 이름처럼 짧은 글: 규칙에 걸릴 만한 기호·줄바꿈이 있을 때만
const PLAIN = /^[\p{L}\p{N} ·.,\-]*$/u;
export const hardName = (s) => { const t = String(s ?? ""); return PLAIN.test(t) ? t : hard(t); };
