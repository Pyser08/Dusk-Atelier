// 절반 값 요금 등급(순수, 12-30). 애드온이 저마다 품는다(tools/build-addons.mjs PRIVATE) — costcalc.js는 코어 것을 빌려 쓰므로 거기에 새 함수를 더하지 않는다
// 플렉스(12-18 신고 #269) · Deferred: 24시간 안에 답을 주는 Vertex 등급. 구글 요금표에서 둘 다 입력·출력·생각이 표준가의 절반이고 자동 캐시 할인도 그 위에 겹친다
//   https://docs.cloud.google.com/gemini/platform/models/deferred-tier — 응답의 등급 값은 "deferred". 다른 칸처럼 앞에 말이 붙어 와도(…_DEFERRED) 알아본다
export const halfTier = (tier) => { const t = String(tier ?? ""); return /deferred/i.test(t) ? "deferred" : /flex/i.test(t) ? "flex" : ""; };   // 절반 값 등급의 이름(아니면 "")
export const TIER_KO = { flex: "플렉스", deferred: "Deferred" };
