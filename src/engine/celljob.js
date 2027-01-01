// 서버 백업 작업(Dusk Cellar의 job)을 읽는 법. 애드온이 저마다 품는다(build-addons.mjs PRIVATE) — 관리 애드온이 새 코어를 요구하지 않게
// 도는 중인 작업인지와, 지금 무엇을 하는지(신고 #384: DB를 담는 동안 내내 0/0으로 보였다). job.db는 Cellar 0.1.5부터
export const isRunning = (job) => !!job && !job.finishedAt;
const mb = (n) => (n >= 1073741824 ? `${(n / 1073741824).toFixed(1)}GB` : `${Math.round(n / 1048576).toLocaleString()}MB`);
export function jobText(job, now = Date.now()) {
  if (!job) return "";
  const d = job.db, n = job.total ? `${(job.done ?? 0).toLocaleString()} / ${job.total.toLocaleString()}개` : "";
  if (d?.total) return `데이터베이스를 담는 중 ${Math.min(100, Math.floor((d.done ?? 0) / d.total * 100))}% (${mb(d.done ?? 0)} / ${mb(d.total)})`;
  if (n) return n;
  // 아직 개수를 모른다. 예전 Cellar는 DB를 다 담을 때까지 여기 머물고, 리스가 자주 저장하면 끝나지 않았다
  const min = Math.floor((now - (job.startedAt || now)) / 6e4);
  return min < 3 ? "파일을 살펴보는 중" : `파일을 살펴보는 중, ${min}분째예요. 오래 그대로면 Dusk Cellar를 업데이트하고 다시 켜 주세요`;
}
