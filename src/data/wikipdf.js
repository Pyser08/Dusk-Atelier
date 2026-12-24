// 12-06 장기기억 PDF(보조 모델, 기본 꺼짐): 리수폿·Dusk 기록기·라우터·디렉터 요청을 통째로(지침 포함) 글자 층 PDF로 리스 보조 모델에 싣는다
// (pot pdf-reference 'full' 모드 — 참고자료만으로는 기록기 지침 수천 토큰이 그대로라 거의 안 줄었다, 12-06 실기기). 리수폿 llm-client 패치(tools/pot-patches.json)가 이 스위치를 읽는다.
// 모델 판정은 하지 않는다 — 보조 모델이 Gemini 3일 때만 켜라고 안내(사용자 결정).
export function setRisuSubPdf(on) { globalThis.__duskRisuSubPdf = on === true ? () => true : () => false; if (on !== true) globalThis.__duskNoPdfSlots?.clear?.(); }   // 2.5.7 껐다 켜면 30분을 기다리지 않고 바로 PDF로 다시 해 본다
export const risuSubPdfOn = () => globalThis.__duskRisuSubPdf?.() === true;
