// 12-06 장기기억 PDF(보조 모델, 기본 꺼짐): 리수폿 기록기·라우터·디렉터 요청의 참고자료(대화·위키·로어)를 글자 층 PDF로 리스 보조 모델에 싣는다.
// 지침·출력 형식은 글로 남는다(pot pdf-reference 'reference' 모드). 리수폿 llm-client 패치(tools/pot-patches.json)가 이 스위치를 읽는다.
// 모델 판정은 하지 않는다 — 보조 모델이 Gemini 3일 때만 켜라고 안내(사용자 결정).
export function setRisuSubPdf(on) { globalThis.__duskRisuSubPdf = on === true ? () => true : () => false; }
export const risuSubPdfOn = () => globalThis.__duskRisuSubPdf?.() === true;
