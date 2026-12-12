// 12-09 몸과 마음 엔진(folder.life·nsfw·drive) 되돌리기: 응답마다 반영 직전 상태를 그 응답 표시와 함께 저장해 두고,
// 끝쪽 응답들이 지워졌으면(삭제·리롤) 가장 먼저 지워진 응답의 직전 상태로 돌린다. 중간만 지운 경우(뒤 응답이 살아 있음)는 건드리지 않는다.
export const SNAP_MAX = 8;   // 폴더가 커지지 않게 최근 8응답만(그보다 많이 지우면 8응답 전까지만 되돌림)
const KEYS = ["life", "nsfw", "drive", "arc", "ripples", "routine"];   // arc: 좌절·전환점(engine/arc.js), ripples: 사건의 여파(engine/ripple.js)
const clone = (v) => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
// alive(src) → 그 응답이 채팅에 살아 있는가. 반환: 되돌린 응답 수(0이면 그대로)
export function restoreBody(f, alive) {
  const snaps = Array.isArray(f?.bodySnaps) ? f.bodySnaps : [];
  const first = snaps.findIndex((s) => !alive(s.src));
  if (first < 0 || snaps.slice(first).some((s) => alive(s.src))) return 0;
  const s = snaps[first];
  for (const k of KEYS) { if (!(k in s.state)) continue;   // 예전 판이 저장한 기록엔 새 칸이 없다 → 건드리지 않음
    if (s.state[k] == null) delete f[k]; else f[k] = s.state[k]; }
  const n = snaps.length - first; f.bodySnaps = snaps.slice(0, first); return n;
}
// 이번 응답(cursor)을 반영하기 직전에 부른다. 같은 응답을 다시 반영하면 처음 저장한 것을 그대로 둔다
export function saveBody(f, cursor) {
  if (!f || !cursor?.h) return false;
  const snaps = Array.isArray(f.bodySnaps) ? f.bodySnaps : [];
  if (snaps.some((s) => s.src.hash === cursor.h)) return false;
  snaps.push({ src: { chatId: cursor.mid ?? null, hash: cursor.h, at: cursor.at ?? null }, state: Object.fromEntries(KEYS.map((k) => [k, clone(f[k])])) });
  f.bodySnaps = snaps.slice(-SNAP_MAX); return true;
}
