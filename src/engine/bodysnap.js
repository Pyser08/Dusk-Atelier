// 12-09 몸과 마음 엔진(folder.life·nsfw·drive) 되돌리기: 응답마다 반영 직전 상태를 그 응답 표시와 함께 저장해 두고,
// 끝쪽 응답들이 지워졌으면(삭제·리롤) 가장 먼저 지워진 응답의 직전 상태로 돌린다. 중간만 지운 경우(뒤 응답이 살아 있음)는 건드리지 않는다.
export const SNAP_MAX = 8;   // 폴더가 커지지 않게 최근 8응답만(그보다 많이 지우면 8응답 전까지만 되돌림)
const KEYS = ["life", "nsfw", "drive", "arc", "ripples", "routine"];   // arc: 좌절·전환점(engine/arc.js), ripples: 사건의 여파(engine/ripple.js)
// 신고 #237: src·state가 빠진 기록 한 줄 때문에 매 턴 'reading hash'로 성인 프로필 반영이 통째로 멈췄다 → 모양이 틀린 기록은 버린다
const okSnap = (s) => !!s && typeof s === "object" && !!s.src && typeof s.src === "object" && !!s.state && typeof s.state === "object";
const snapsOf = (f) => (Array.isArray(f?.bodySnaps) ? f.bodySnaps.filter(okSnap) : []);
const clone = (v) => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
// alive(src) → 그 응답이 채팅에 살아 있는가. 반환: 되돌린 응답 수(0이면 그대로)
export function restoreBody(f, alive) {
  const snaps = snapsOf(f);
  const first = snaps.findIndex((s) => !alive(s.src));
  if (first < 0 || snaps.slice(first).some((s) => alive(s.src))) return 0;
  const s = snaps[first];
  for (const k of KEYS) { if (!(k in s.state)) continue;   // 예전 판이 저장한 기록엔 새 칸이 없다 → 건드리지 않음
    if (s.state[k] == null) delete f[k]; else f[k] = s.state[k]; }
  if (s.state.plans && f.extra?.plus) {   // 12-27 '곧 하려는 일'도: 사라진 답변이 끝낸 계획을 되돌린다. 그 사이 직접 고친 것은 지킨다
    const mine = Object.entries(f.extra.plus.plans ?? {}).filter(([, x]) => x?.user || x?.lock); f.extra.plus.plans = { ...s.state.plans, ...Object.fromEntries(mine) }; }
  const n = snaps.length - first; f.bodySnaps = snaps.slice(0, first); return n;
}
// 이번 응답(cursor)을 반영하기 직전에 부른다. 같은 응답을 다시 반영하면 처음 저장한 것을 그대로 둔다
export function saveBody(f, cursor) {
  if (!f || !cursor?.h) return false;
  const snaps = snapsOf(f);
  if (snaps.some((s) => s.src.hash === cursor.h)) { if (Array.isArray(f.bodySnaps) && snaps.length !== f.bodySnaps.length) f.bodySnaps = snaps; return false; }
  snaps.push({ src: { chatId: cursor.mid ?? null, hash: cursor.h, at: cursor.at ?? null }, state: { ...Object.fromEntries(KEYS.map((k) => [k, clone(f[k])])), plans: clone(f.extra?.plus?.plans) ?? {} } });
  f.bodySnaps = snaps.slice(-SNAP_MAX); return true;
}
