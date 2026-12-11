// 12-11 성능 진단: 코어·애드온이 같이 쓰는 하나의 측정판(globalThis.__duskPerf). 신고의 진단(diag.perf)에 요약이 들어간다.
// 느린 한 번(80ms 이상)은 콘솔에 남긴다(이름마다 15초에 한 번).
import { createPerfStat } from "../engine/perfstat.js";

export function sharedPerf() {
  const g = globalThis;
  if (!g.__duskPerf) g.__duskPerf = createPerfStat({ onSlow: (name, ms) => console.log(`[Dusk 성능] 느림: ${name} ${Math.round(ms)}ms`) });
  return g.__duskPerf;
}
