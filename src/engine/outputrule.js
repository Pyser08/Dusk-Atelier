// 2.4.0 기록 AI 과출력 방지(순수). 기록 줄 지침 끝에 '줄만 쓰기' 규칙을 붙이고, 기록 호출의 출력 한도를 정한다.
// 추론을 끈 모델도 줄 앞뒤에 분석·설명·요약·같은 줄 반복을 길게 써서 출력이 5천 토큰을 넘던 일이 있었다.
export const WRITER_MAX_OUT = 4096, WRITER_MAX_OUT_BOOST = 6144, WRITER_LONG_OUT = 2500;
// 신고 #65: 호출층·기록 지침이 출력 형식을 JSON {"lines":[…]}로 못박으므로 형식은 말하지 않고 길이·군말만 막는다(예전 문구의 'NONE으로 답하기'가 JSON 지시와 부딪혔다)
export const OUTPUT_RULE = "\n\nLength rules: write only the needed record lines — most replies need just a few (at most about 40 lines in all, about 15 per character). No thinking, analysis, notes, explanations or extra keys, and never repeat a line.";
// 첫 system 칸 끝에 한 번만 붙인다(이미 있으면 그대로 — 같은 글이라 보조 모델 캐시는 유지)
export function withOutputRule(msgs) {
  if (!Array.isArray(msgs) || !msgs.length) return msgs;
  const i = msgs.findIndex((m) => m?.role === "system" && typeof m.content === "string");
  if (i < 0 || msgs[i].content.includes(OUTPUT_RULE.trim())) return msgs;
  return msgs.map((m, j) => (j === i ? { ...m, content: m.content + OUTPUT_RULE } : m));
}
