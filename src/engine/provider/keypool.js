// 키 풀 (v1.9.3, 순수): 여러 키 중 하나를 고르고, 실패한 키는 잠시 쉰다.
// 12-26: 서버 캐시는 키(프로젝트)마다 따로다. 같은 대화에 키를 바꿔 가며 쓰면 글이 그대로 이어져도 캐시를 놓친다. → 캐싱이 켜져 있으면(stick) '무작위'도 한 대화에서는 막힐 때까지 같은 키를 쓴다.
// 처음 고를 키는 대화 이름과 키로 셈한 순서로 정한다 — 앱을 다시 켜도 같은 키로 돌아가고(저장하지 않음), 대화마다 고르게 나뉜다. '돌아가며'는 사용자가 고른 대로 둔다.
const mix = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return h >>> 0; };
const homeKey = (keys, name) => keys.reduce((a, k) => { const v = mix(`${name}\n${k}`); return !a || v > a.v ? { k, v } : a; }, null).k;
export function createKeyPool(keys, { mode = "random", now = () => Date.now(), rand = Math.random } = {}) {
  const list = [...new Set((keys ?? []).map((k) => String(k).trim()).filter(Boolean))];
  const cool = new Map(); let turn = 0, cur = 0; const affinity = new Map();
  const ready = (k) => (cool.get(k) ?? 0) <= now();
  return {
    size: () => list.length,
    ready: () => list.filter(ready).length,
    pick(affKey = "", { stick = false } = {}) {
      const live = list.filter(ready);
      if (!live.length) return null;
      if ((mode === "affinity" || (mode === "random" && stick)) && affKey) { const a = affinity.get(affKey); if (a && live.includes(a)) return a; const k = homeKey(live, affKey); affinity.set(affKey, k); return k; }
      if (mode === "on-error") { for (let i = 0; i < list.length; i++) { const k = list[(cur + i) % list.length]; if (ready(k)) { cur = (cur + i) % list.length; return k; } } return null; }
      if (mode === "rotate") return live[turn++ % live.length];
      return live[Math.floor(rand() * live.length)];
    },
    fail(k, { ms = 60000 } = {}) { cool.set(k, now() + ms); if (mode === "on-error" && list[cur] === k) cur = (cur + 1) % list.length; for (const [a, v] of affinity) if (v === k) affinity.delete(a); },
    ok(k) { cool.delete(k); },
    nextReadyIn() { if (!list.length) return 0; const t = Math.min(...list.map((k) => cool.get(k) ?? 0)); return Math.max(0, t - now()); }
  };
}
