// 기록 언어(순수, 12-01): 본문이 영어여도 보조 모델이 쓰는 기억·위키 글은 한국어로. 설정 inject.recordKo(기본 켬, false면 원문 언어).
// 인용(exact quote)과 인물 이름은 원문 그대로 둔다 — 기록은 원문과 대조해 검증하므로 번역하면 버려진다.
// 고정 문장이라 설정이 같으면 매 턴 같은 글(보조 모델 캐시도 그대로).
export const RECORD_KO = "Language for everything you write: Korean. Even when the story is in English or another language, write acts, states, summaries, traits and wiki fields in natural Korean. Keep character names exactly as they appear in the story, and copy any exact quote fields verbatim in the original language (do not translate quotes).";
export const recordKoOn = (settings) => settings?.inject?.recordKo !== false;
// Writer 단계(기억 기록기·인물 위키 Writer)만. Director는 내부 메모를 영어로 쓰는 규칙이 있고, 라우터는 글을 쓰지 않는다
export const withRecordLang = (prompt, stage, on) => (on && stage === "writer" ? `${prompt}\n\n${RECORD_KO}` : prompt);
// 예전 기록 경로(memoryprompt.withCustom): 사용자 규칙 칸(back) 뒤에 붙인다
export function customWithLang(c, on) {
  if (!on) return c;
  const o = { ...(c ?? {}) };
  o.back = o.back ? `${o.back}\n\n${RECORD_KO}` : RECORD_KO;
  return o;
}
