// 12-23 모델 이름으로 캐시 방식을 가르는 곳은 여기 하나뿐이다(사용자: "이름 관계없이 작동해야 하지 않을까? 모델은 계속 추가될건데").
// 예전엔 '최신 방식인 이름'(gemini-4·carbon·neon…)을 줄줄이 적어, 새 이름(helium)이 나올 때마다 옛 방식으로 잘못 다뤘다
//   → 뒤집는다: 옛 방식이라고 확실히 아는 것(Gemini 1~3, 다른 회사 계열)만 적고, 모르는 이름은 모두 엄격한 방식('직전 요청 전체가 이어져야 캐시')으로 본다.
//   엄격하게 맞춘 요청은 옛 방식 모델에서도 캐시가 이어진다. 반대는 아니다.
const s = (m) => String(m ?? "");
export const OLD_GEMINI = /gemini[-_ ]?[123](?=[.\-_ ]|$)/i;
export const OTHER_FAMILY = /claude|gpt|\bo[1-9]\b|deepseek|grok|llama|qwen|mistral|glm|kimi|command|gemma/i;
// Gemini인지(이름으로): 표시·PDF 판정용 힌트일 뿐, 캐시 맞춤을 켜고 끄지 않는다. 뒤의 이름들은 'gemini' 없이 불리는 내부 이름
const HINT = /gemini|hydrogen|helium|argon|carbon|neon/i;
export const isGeminiName = (m) => HINT.test(s(m)) && !/gemma/i.test(s(m));
// 직전 요청 전체가 이어져야 캐시되는 방식으로 다룰지 — 모르는 이름은 그렇다고 본다
export const wholePrefix = (m) => !OLD_GEMINI.test(s(m)) && !OTHER_FAMILY.test(s(m));
// 그 방식이라고 말해도 되는지(판정 글·통계): 이름이 Gemini이거나, 요청·응답 모양이 Gemini(gem)
export const isGen4 = (m, gem = false) => (gem || isGeminiName(m)) && wholePrefix(m);
