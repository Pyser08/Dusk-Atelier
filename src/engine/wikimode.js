// 인물 위키 흐름(리수폿 llm-client)이 쓸 리스 모델 모드(애드온 전용).
// 12-11 신고 #152(리스바드): 장기기억에서 '보조 모델'을 골라도 위키 흐름(기본 성격·성향·성인 프로필 등)만 '기타 보조 작업(otherAx)'으로 가서,
// 그 칸에 키가 없으면 'API key 없음'으로 실패했다(루네·Dusk 기록기는 'submodel'이라 됨) → 고른 그대로 'submodel'
export function wikiRisuMode(m, { noMemorySlot = false } = {}) {
  if (m?.mode === "memory" && noMemorySlot) return "submodel";   // 12-17 #248·#251: 리스바드는 메모리 칸이 바드위키로 감
  if (!m?.mode || m.mode === "submodel" || m.mode === "static") return "submodel";   // 12-17: 메모리 모델도 그대로(키 오류면 부르는 쪽이 보조 모델로 다시)
  return m.mode;
}
