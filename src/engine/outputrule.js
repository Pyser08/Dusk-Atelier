// 2.4.0 기록 AI 과출력 방지(순수). 기록 줄 지침 끝에 '줄만 쓰기' 규칙을 붙이고, 기록 호출의 출력 한도를 정한다.
// 추론을 끈 모델도 줄 앞뒤에 분석·설명·요약·같은 줄 반복을 길게 써서 출력이 5천 토큰을 넘던 일이 있었다.
export const WRITER_MAX_OUT = 4096, WRITER_MAX_OUT_BOOST = 6144, WRITER_LONG_OUT = 2500;
export const OUTPUT_RULE = "\n\nOutput rules: reply with the lines only, in the formats above. No thinking, analysis, notes, explanations, headings, markdown or code fences; never repeat a line. Most replies need only a few lines (whole reply at most about 40 lines; at most about 15 per character). If nothing changed, reply NONE.";
// 첫 system 칸 끝에 한 번만 붙인다(이미 있으면 그대로 — 같은 글이라 보조 모델 캐시는 유지)
export function withOutputRule(msgs) {
  if (!Array.isArray(msgs) || !msgs.length) return msgs;
  const i = msgs.findIndex((m) => m?.role === "system" && typeof m.content === "string");
  if (i < 0 || msgs[i].content.includes(OUTPUT_RULE.trim())) return msgs;
  return msgs.map((m, j) => (j === i ? { ...m, content: m.content + OUTPUT_RULE } : m));
}
