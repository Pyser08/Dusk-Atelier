// 12-14 쌓인 기록의 등급을 AI로 다시 매기기(순수). 하이파에서 가져온 기록은 모두 B로 들어오고, 예전 지침은 B·A로 몰렸다.
// 사용자가 손댄 기록(user)·고정(pin)·속성(side)·출산 같은 자동 사건(cycle)·고아는 건드리지 않는다. 기록을 지우지 않고 글도 바꾸지 않는다.
import { IMPORTANCE_AXES } from "./importance.js";
import { PERSON_CAP } from "./memorygrade.js";

export const REGRADE_BATCH = 40;
const low = (g) => g === "D" || g === "C";
const key = (t) => String(t ?? "").trim();
const open = (r) => r && !r.orphan && !r.user && !r.pin && !r.side && !r.cycle && !!key(r.act);
const each = (folder, fn) => { for (const p of Object.values(folder?.people ?? {})) for (const r of p.records ?? []) fn(r, p); };

// 매길 것: 같은 글은 한 번만 묻는다(하이파는 한 사건이 인물마다 들어 있다). 이야기 순서대로.
// 아직 안 매긴 것이 있으면 그것만(중간에 멈춘 뒤 이어서), 모두 매겼으면 전부 다시. keep: 손대지 않는 기록 수
export function regradePlan(folder) {
  const rows = []; let keep = 0;
  each(folder, (r, p) => { if (open(r)) rows.push({ r, p }); else if (!r.orphan && !r.side) keep++; });
  const fresh = rows.filter((x) => !x.r.rg), again = !fresh.length && rows.length > 0, pick = again ? rows : fresh, by = new Map();
  for (const { r, p } of pick) { const k = key(r.act), x = by.get(k) ?? { act: k, who: [], at: r.at ?? -1, ms: r.at_ms ?? 0 }; if (!x.who.includes(p.name)) x.who.push(p.name); by.set(k, x); }
  const items = [...by.values()].sort((a, b) => a.at - b.at || a.ms - b.ms).map((x, i) => ({ id: String(i + 1), key: x.act, act: `${x.who.slice(0, 4).join(", ")}: ${x.act}` }));
  return { items, records: pick.length, keep, again, calls: Math.ceil(items.length / REGRADE_BATCH) };
}

// grades: Map(글 → {g, score}). 그 사이 사용자가 고쳤거나 글이 바뀐 기록은 그대로 둔다. 되돌릴 수 있게 전 등급을 남긴다.
export function applyRegrade(folder, grades, { cap = PERSON_CAP, now = Date.now() } = {}) {
  const rows = {}, out = { graded: 0, changed: 0, held: 0, count: {} };
  for (const p of Object.values(folder?.people ?? {})) {
    const before = new Map(), over = (p.records ?? []).filter((r) => !r.side).length > cap;
    for (const r of p.records ?? []) {
      const got = open(r) ? grades.get(key(r.act)) : null; if (!got) continue;
      const done = r.rg ? 1 : 0;
      // 인물당 한도를 이미 넘은 인물은 저장할 때 D·C가 바로 지워진다 → D·C로 내리지 않는다(전 등급 유지)
      if (over && low(got.g ?? "D") && !low(r.g)) { out.held++; r.rg = 1; rows[r.id] = [r.g, r.score ?? null, r.p ?? null, r.s ?? null, r.r ?? null, done, r.g]; continue; }
      before.set(r, [r.g, r.score ?? null, r.p ?? null, r.s ?? null, r.r ?? null, done]);
      const ax = IMPORTANCE_AXES.find((a) => a[0] + a[1] + a[2] === got.score) ?? [null, null, null];
      r.g = got.g ?? "D"; r.score = got.score; [r.p, r.s, r.r] = ax; r.rg = 1;   // 0점도 지우지 않고 D로 남긴다
    }
    for (const [r, b] of before) { out.graded++; out.count[r.g] = (out.count[r.g] ?? 0) + 1; if (r.g !== b[0]) out.changed++; rows[r.id] = [...b, r.g]; }
  }
  if (Object.keys(rows).length) folder.regrade = { at_ms: now, rows };
  return out;
}

// 마지막으로 매긴 것 되돌리기. 그 뒤 사용자가 고쳤거나 등급이 또 바뀐 기록은 그대로 둔다
export function undoRegrade(folder) {
  const rows = folder?.regrade?.rows; if (!rows) return 0;
  let n = 0;
  each(folder, (r) => {
    const b = rows[r.id]; if (!b || r.user || r.g !== b[6]) return;
    if (r.g !== b[0]) n++;
    [r.g, r.score, r.p, r.s, r.r] = b; if (!b[5]) delete r.rg;
  });
  delete folder.regrade;
  return n;
}
