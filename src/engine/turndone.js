// 신고 #54(본체 v2.3.1, 순수): 모델 호출 표시의 '완료' 판정과 모델 이름.
// ① 스트림은 '끝났다'는 신호가 없어서, 지금까지 청크 사이 가장 긴 간격의 3배(4~15초)를 기다린 뒤 완료로 본다(예전 1.5초).
//    완료 뒤 글이 더 오면 다시 '출력 중'으로. 스트림이 아니면 리스의 afterRequest가 오는 순간 완료.
// ② 리스 설정의 메인·보조 모델 이름은 플러그인이 못 읽는다 → 요청 기록(getFetchLogs)의 실제 모델 이름을 쓴다(표시만).
export const QUIET_MIN = 4000, QUIET_MAX = 15000;
export const quietWait = (maxGap = 0) => Math.min(QUIET_MAX, Math.max(QUIET_MIN, Math.round((Number(maxGap) || 0) * 3)));

// 요청 기록 → since 뒤 가장 늦은 모델 요청의 { model, input, cached }(응답에 적힌 실제 토큰). 캐시 토큰을 안 알려 주는 공급자는 cached 0.
import { usageIn } from "./gemtail.js";
export function callFromLogs(logs, since = 0) {
  let best = null;
  for (const l of Array.isArray(logs) ? logs : []) {
    if (!l || Number(l.timestamp) < since) continue;
    let m = "";
    try { m = String(JSON.parse(String(l.body ?? ""))?.model ?? ""); } catch { m = ""; }
    if (!m) m = String(l.url ?? "").match(/\/models\/([^/:?]+)/)?.[1] ?? "";
    if (!m || /embed|rerank/i.test(m + String(l.url ?? ""))) continue;
    if (!best || Number(l.timestamp) >= best.t) best = { t: Number(l.timestamp), m, l };
  }
  if (!best) return null;
  const u = usageIn(best.l.response);
  return { model: best.m, input: Number(u?.input) || 0, cached: Number(u?.cached) || 0 };
}
// 요청 기록 → since 뒤 가장 늦은 모델 요청의 모델 이름(본문 model 또는 주소 /models/<이름>). 없으면 "".
export function modelFromLogs(logs, since = 0) {
  let best = null;
  for (const l of Array.isArray(logs) ? logs : []) {
    if (!l || Number(l.timestamp) < since) continue;
    let m = "";
    try { m = String(JSON.parse(String(l.body ?? ""))?.model ?? ""); } catch { m = ""; }
    if (!m) m = String(l.url ?? "").match(/\/models\/([^/:?]+)/)?.[1] ?? "";
    if (!m || /embed|rerank/i.test(m + String(l.url ?? ""))) continue;   // 임베딩·재정렬 요청은 빼기
    if (!best || Number(l.timestamp) >= best.t) best = { t: Number(l.timestamp), m };
  }
  return best?.m ?? "";
}
