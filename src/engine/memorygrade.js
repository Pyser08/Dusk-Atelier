// 장기기억 등급 D < C < B < A < S < EX. 모델은 p·s·r(0~3)만 내고 등급은 여기서 계산한다.
export const GRADES = ["D", "C", "B", "A", "S", "EX"];
export const GRADE_WEIGHT = { D: 1, C: 2, B: 4, A: 8, S: 16, EX: 32 };
// 합계(0~9) → 등급. 0~1은 기록 안 함.
export const SCORE_TABLE = [null, null, "D", "D", "C", "C", "B", "A", "S", "EX"];
// 한 응답에서 허용하는 최대 개수(넘치면 점수 낮은 것부터 한 단계 강등).
export const GRADE_CAP = { EX: 1, S: 2, A: 3 };
export const MAX_PER_RESPONSE = 6, MAX_PER_PERSON_PER_RESPONSE = 2;

export const clampAxis = (v) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(3, Math.max(0, n)) : 0; };
export const scoreToGrade = (score) => SCORE_TABLE[Math.min(9, Math.max(0, Math.round(score) || 0))] ?? null;
export const gradeRank = (g) => GRADES.indexOf(g);
export const atLeast = (g, min) => gradeRank(g) >= gradeRank(min);

export function scoreEntry(e) {
  const p = clampAxis(e?.p), s = clampAxis(e?.s), r = clampAxis(e?.r);
  const score = p + s + r;
  return { p, s, r, score, g: scoreToGrade(score) };
}

const norm = (t) => String(t ?? "").toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, "");
const tokens = (t) => { const n = norm(t); const set = new Set(); for (let i = 0; i < n.length - 1; i++) set.add(n.slice(i, i + 2)); if (n.length === 1) set.add(n); return set; };
export function similarity(a, b) {
  const A = tokens(a), B = tokens(b);
  if (!A.size && !B.size) return 1;
  let inter = 0; for (const x of A) if (B.has(x)) inter++;
  return inter / (A.size + B.size - inter);
}

// 한 응답의 후보를 점수화·상한 적용. entries: [{name, act, p, s, r}] → 기록할 것만 반환.
// 12-16 #227: 긴 응답을 조각으로 나눠 읽었으면 상한도 조각 수만큼(최대 3배) 늘린다 — 뒤쪽 조각 사건이 상한에 밀려 버려졌다
export function gradeResponse(entries, { parts = 1 } = {}) {
  const x = Math.max(1, Math.min(3, Math.floor(Number(parts) || 1))), perMax = MAX_PER_PERSON_PER_RESPONSE * x, allMax = MAX_PER_RESPONSE * x;
  const scored = (entries ?? []).map((e) => ({ ...e, ...scoreEntry(e) })).filter((e) => e.g && String(e.act ?? "").trim());
  scored.sort((a, b) => b.score - a.score);
  const perPerson = new Map(), out = [];
  for (const e of scored) {
    const k = norm(e.name); const n = perPerson.get(k) ?? 0;
    if (n >= perMax) continue;
    perPerson.set(k, n + 1); out.push(e);
    if (out.length >= allMax) break;
  }
  // 상위 등급부터 상한 적용, 넘친 것은 한 단계 강등 후 아래 등급 상한에서 다시 센다.
  for (const g of ["EX", "S", "A"]) {
    const over = out.filter((e) => e.g === g).sort((a, b) => b.score - a.score).slice(GRADE_CAP[g]);
    for (const e of over) e.g = GRADES[gradeRank(g) - 1];
  }
  return out;
}

// 같은 인물의 최근 N건과 비교. 중복이면 {dup:record, upgrade:boolean}, 아니면 null.
// at: 지금 읽는 응답의 자리. 지난 대화를 다시 분석하면 옛 기록은 배열 끝이 아니라 가운데에 있어 같은 일이 두 벌로 쌓였다(12-27) → 그 자리 둘레의 기록과도 비교한다
export const NEAR = 4;
export function findDuplicate(records, act, g, recent = 10, threshold = 0.8, at = null) {
  const all = records ?? [], last = all.slice(-recent);
  const near = Number.isInteger(at) ? all.slice(0, -recent).filter((r) => !r.orphan && Number.isInteger(r.at) && Math.abs(r.at - at) <= NEAR) : [];
  for (const r of [...last.reverse(), ...near.reverse()]) {
    if (similarity(r.act, act) >= threshold) return { dup: r, upgrade: gradeRank(g) > gradeRank(r.g) };
  }
  return null;
}

// 인물당 상한을 넘으면 D·C만 정리한다. A·B 이상·핀·사용자 수정은 보존.
// 12-27 사용자 제보(중간 대화의 기억이 저절로 사라지고, 다시 분석해도 진행하면 또 사라짐): 예전엔 쌓인 순서로 D를 전부, 그다음 C를 지웠다.
//   중요한 기록만으로 상한이 차면 새로 다시 분석한 D·C가 저장하는 순간 지워졌고(500턴이면 약 70%), 사라진 응답의 기록(orphan)도 자리를 차지했다.
//   → ① 살아 있는 기록만 센다 ② 요약(digest)에 이미 담긴 것부터 ③ 이야기에서 가장 많이 남은 구간부터 솎아 한 구간이 비지 않게 ④ 최근 것은 두고 넘겨도 된다
export const SIDE_CAP = 60;   // 속성 기록(side)은 행동 기록의 자리를 빼앗지 않고 따로 센다
export const PERSON_CAP = 1000, KEEP_RECENT = 60;
const PARTS = 20;
function thin(list, cap) {
  let excess = list.length - cap; const drop = new Set();
  if (excess <= 0) return drop;
  const pos = (r) => (Number.isInteger(r.at) ? r.at : -1), order = list.map((r, i) => ({ r, i })).sort((a, b) => pos(a.r) - pos(b.r) || a.i - b.i).map((x) => x.r);
  const old = cap >= 100 ? order.slice(0, Math.max(0, order.length - KEEP_RECENT)) : order;
  if (!old.length) return drop;
  // 이야기를 20구간으로 나눠 가장 많이 남은 구간에서 하나씩
  const lo = pos(old[0]), span = Math.max(1, pos(old.at(-1)) - lo + 1), partOf = (r) => Math.min(PARTS - 1, Math.floor((pos(r) - lo) / span * PARTS));
  const left = Array(PARTS).fill(0); for (const r of old) left[partOf(r)]++;
  for (const [g, dg] of [["D", true], ["C", true], ["D", false], ["C", false]]) {
    const cand = Array.from({ length: PARTS }, () => []);
    for (const r of old) if (r.g === g && !!r.digested === dg && !r.pin && !r.user) cand[partOf(r)].push(r);
    for (const c of cand) c.sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || pos(b) - pos(a));   // 끝에서 꺼낸다: 점수 낮은 것, 같으면 오래된 것
    while (excess > 0) {
      let k = -1; for (let i = 0; i < PARTS; i++) if (cand[i].length && (k < 0 || left[i] > left[k])) k = i;
      if (k < 0) break;
      drop.add(cand[k].pop()); left[k]--; excess--;
    }
    if (excess <= 0) break;
  }
  return drop;
}
export function pruneRecords(all, cap = PERSON_CAP) {
  const sides = all.filter((r) => r.side), rest = sides.length ? all.filter((r) => !r.side) : all;
  if (rest.length <= cap && sides.length <= SIDE_CAP) return all;
  const drop = new Set(sides.filter((r) => !r.pin && !r.user).slice(0, Math.max(0, sides.length - SIDE_CAP)));
  for (const r of thin(rest.filter((r) => !r.orphan), cap)) drop.add(r);
  for (const r of thin(rest.filter((r) => r.orphan), cap)) drop.add(r);   // 사라진 응답의 기록은 되살아날 수 있어 따로 센다
  return drop.size ? all.filter((r) => !drop.has(r)) : all;
}
