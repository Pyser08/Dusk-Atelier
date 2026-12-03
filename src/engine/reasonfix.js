// 2.4.0 딥시크 '추론 끔'이 실제로 꺼지게(순수). 기록 쪽 기본 코드(engine/pot, 자동 생성·수정 금지)는 DeepSeek 공식 API + 'deepseek-v4' 모델만 끄고,
// 그 밖에는 reasoning_effort:"disabled"를 보내는데 DeepSeek가 받는 끄기 값은 "none"이라 생각이 그대로 돌아 출력이 수천 토큰씩 늘었다.
//  · OpenRouter → reasoning:{enabled:false}   · DeepSeek 공식·deepseek 주소의 프록시 → reasoning_effort:"none"
//  · 늘 생각하는 모델(reasoner·r1·:thinking)은 끌 수 없다 → 그대로 두고 알림만(hint)
// 반환: { preset, hint } — 바꿀 게 없으면 원래 preset
const isDeepSeek = (m) => /deepseek/i.test(String(m ?? ""));
export const alwaysThinks = (m) => /(reasoner|(^|[\/\-_])r1([\-_:]|$)|:thinking)/i.test(String(m ?? ""));
const isV4Official = (p) => p?.provider === "deepseek" && /(?:^|\/)deepseek-v4(?:-|$)/i.test(String(p?.model ?? ""));
function mergeJson(json, add) {
  let o = {}; try { o = json ? JSON.parse(json) : {}; if (!o || typeof o !== "object" || Array.isArray(o)) o = {}; } catch { o = {}; }
  return JSON.stringify({ ...o, ...add });
}
export function fixReasoning(preset) {
  if (!preset || preset.reasoningQuickSetting !== "disabled" || !isDeepSeek(preset.model) || isV4Official(preset)) return { preset, hint: "" };
  if (alwaysThinks(preset.model)) return { preset, hint: `‘${preset.model}’은 늘 생각하는 모델이라 추론을 끌 수 없어요. 기록에는 생각 없는 모델(예: deepseek-chat·deepseek-flash, OpenRouter는 :thinking 없는 이름)을 권해요.` };
  const or = preset.provider === "openrouter" || /openrouter\.ai/i.test(String(preset.baseUrl ?? ""));
  const ds = preset.provider === "deepseek" || /deepseek/i.test(String(preset.baseUrl ?? ""));
  if (!or && !ds) return { preset, hint: "" };   // 모르는 프록시는 건드리지 않는다(알 수 없는 칸으로 400이 날 수 있음)
  return { preset: { ...preset, reasoningQuickSetting: "default", extraBodyJson: mergeJson(preset.extraBodyJson, or ? { reasoning: { enabled: false } } : { reasoning_effort: "none" }) }, hint: "" };
}
