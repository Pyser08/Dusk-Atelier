// 신고 #53(장기기억 애드온, 순수): 간단 설정 '내 API'는 주소 칸이 없는 공급자(OpenRouter 등)의 주소를 비워 저장한다.
// 인물 위키 모델로 옮길 때(potModels) 공급자 기본 주소를 채운다 — 비어 있으면 People metric·성격 AI 고치기 등이
// 'Endpoint와 Model을 설정해주세요'로 멈췄다. modelcfg·llm-client는 본체 모듈이라 애드온 쪽에서 감싼다(본체 v2.3.0에 withDefaultBaseUrl 있음).
import { potModels, withDefaultBaseUrl } from "./modelcfg.js";

export function potModelsFilled(cfg) {
  const m = potModels(cfg);
  if (m.useRisuSubmodel) return m;
  const fill = (p) => (p && p.provider !== "risuai" ? withDefaultBaseUrl(p) : p);
  return { ...m, shared: fill(m.shared), stages: Object.fromEntries(Object.entries(m.stages ?? {}).map(([k, v]) => [k, v?.mode === "dedicated" ? { ...v, preset: fill(v.preset) } : v])) };
}
