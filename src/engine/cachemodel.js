// 12-23 모델 이름으로 캐시 방식을 가르는 곳은 여기 하나뿐이다(사용자: "이름 관계없이 작동해야 하지 않을까? 모델은 계속 추가될건데").
// 예전엔 '최신 방식인 이름'(gemini-4·carbon·neon…)을 줄줄이 적어, 새 이름(helium)이 나올 때마다 옛 방식으로 잘못 다뤘다
//   → 뒤집는다: 옛 방식이라고 확실히 아는 것(Gemini 1~2, 다른 회사 계열)만 적고, 모르는 이름은 모두 엄격한 방식('직전 요청 전체가 이어져야 캐시')으로 본다.
//   엄격하게 맞춘 요청은 옛 방식 모델에서도 캐시가 이어진다. 반대는 아니다.
const s = (m) => String(m ?? "");
// 12-26 Gemini 3을 옛 방식에서 뺀다: 허브 깨짐 기록에서 앞부분만(9천 토큰~입력의 38%) 같은 Gemini 3 턴 34개 가운데 그만큼 걸린 턴이 0개였다(20개는 0토큰, 14개는 시스템 글 끝까지만 — Gemini 4는 192개 중 2개).
//   옛 방식으로 다룬 탓에 되감기·앞 대화 붙들기·로어북 칸 유지가 Gemini 3에서만 꺼져 있었다(허브 1.7.8 이상 적중 45%, Gemini 4는 61%). 12-01에 본 '4,090토큰 단위 부분 적중'(OpenRouter→Vertex)이 남아 있더라도 이어 보내서 손해 볼 것은 없다
export const OLD_GEMINI = /gemini[-_ ]?[12](?=[.\-_ ]|$)/i;
const BEFORE_4 = /gemini[-_ ]?[123](?=[.\-_ ]|$)/i;   // 이름표·통계용(4세대인지)
export const OTHER_FAMILY = /claude|gpt|\bo[1-9]\b|deepseek|grok|llama|qwen|mistral|glm|kimi|command|gemma/i;
// Gemini인지(이름으로): 표시·PDF 판정용 힌트일 뿐, 캐시 맞춤을 켜고 끄지 않는다. 뒤의 이름들은 'gemini' 없이 불리는 내부 이름
const HINT = /gemini|hydrogen|helium|argon|carbon|neon/i;
export const isGeminiName = (m) => HINT.test(s(m)) && !/gemma/i.test(s(m));
// 직전 요청 전체가 이어져야 캐시되는 방식으로 다룰지 — 모르는 이름은 그렇다고 본다
export const wholePrefix = (m) => !OLD_GEMINI.test(s(m)) && !OTHER_FAMILY.test(s(m));
// 그 방식이라고 말해도 되는지(판정 글·통계): 이름이 Gemini이거나, 요청·응답 모양이 Gemini(gem)
export const isGen4 = (m, gem = false) => (gem || isGeminiName(m)) && wholePrefix(m) && !BEFORE_4.test(s(m));
