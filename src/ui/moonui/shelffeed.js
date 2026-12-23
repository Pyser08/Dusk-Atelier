// '달' 로어북 책장의 데이터 쪽: 폴더 관리/쉬운 로어북 애드온이 내놓은 저장소(addons/easylore/store.js)를 그대로 쓴다. 봇 = 책, 폴더 = 책장.
import { KIND_NAME } from "../../engine/easyfolder.js";
const HUE = { "블루 아카이브": 205, "무협": 15, "판타지": 262, "SF": 185, "호러": 350, "현대": 35, "로맨스": 330, "일상": 145, "기타": 220 };
const seed = (id) => { let x = 0; for (const c of String(id)) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x; };
export function createShelfFeed(ctx, { changed }) {
  let sub = null, saw = null;
  const S = () => ctx.ext?.get("svc", "easylore") ?? null;
  const book = (b) => ({ id: b.id, n: b.name, g: b.genre, k: KIND_NAME[b.kind] ?? "", todo: b.todo ?? [], maybe: b.maybe ?? [], other: b.other ?? [], on: b.on ?? [], busy: b.busy ?? [], c: `hsl(${HUE[b.genre] ?? 220} 38% 47%)`, h: .72 + (seed(b.id) % 6) * .056 });
  const out = () => {
    const s = S(); if (!s) return changed({ el: null });
    const B = s.cache?.bots ?? {}, seen = new Set(), L = [], free = [], has = (id) => B[id] && !seen.has(id) && (seen.add(id), true);
    for (const x of s.order ?? []) if (x && typeof x === "object" && Array.isArray(x.data)) L.push({ id: x.id, n: x.name || "이름 없는 책장", b: x.data.filter(has).map((id) => book(B[id])) });
    for (const x of s.order ?? []) if (typeof x === "string" && has(x)) free.push(book(B[x]));
    for (const id of Object.keys(B)) if (has(id)) free.push(book(B[id]));
    if (free.length || !L.length) L.push({ id: null, n: "아직 안 정한 책", b: free });
    changed({ el: { sh: L, busy: s.busy } });
  };
  const all = (f) => async (ids, step) => { let n = 0, i = 0; for (const id of ids) { step?.(`${++i}/${ids.length}`); n += await f(S())(id); } return n; };
  return {
    can: () => !!S(),
    load: async () => { const s = S(); if (!s) return out(); if (saw !== s) { sub?.(); saw = s; sub = s.subscribe(out); } await s.load(); out(); await s.refresh(); out(); },
    again: () => S().refresh({ force: true }), peek: (id) => S().refreshBot(id),
    on: all((s) => s.applyBot), off: all((s) => s.revertBot), kind: (id, ek, v) => S().setKind(id, ek, v), ask: (id) => S().aiJudge(id), calm: (id, eks) => S().calmBot(id, eks),
    put: (ids, fid) => S().moveTo(ids, fid), add: (n) => S().newShelf(n), name: (fid, n) => S().renameShelf(fid, n), del: (fid) => S().unshelve(fid),
    plan: (m, keep) => S().plan(m, keep), planGo: (p) => S().applyAutoPlan(p), planBack: () => S().undoPlan(),
    offAll: () => S().revertEverything(),
  };
}
