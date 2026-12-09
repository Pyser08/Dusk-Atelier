// 12-10 속도(사용자): 서로 기다릴 필요 없는 AI 호출을 최대 n개씩 동시에. 결과는 넣은 순서대로. 무료 키 분당 한도(429)는 runAI가 기다렸다 다시 보낸다.
export const PAR_CALLS = 3;
export async function pool(jobs, n = PAR_CALLS) {
  const out = new Array(jobs.length); let next = 0;
  const lane = async () => { while (next < jobs.length) { const k = next++; out[k] = await jobs[k](); } };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(n, jobs.length)) }, lane));
  return out;
}
