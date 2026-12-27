// 읽기 전용 getDatabase 짧은 캐시 (v1.8.1 최적화).
// getDatabase(["characters", …])는 호스트가 DB를 통째로 복사해 넘기므로(봇·모듈이 많을수록 수백 ms, 리스 화면까지 멈춤)
// 탭을 오갈 때마다 다시 부르면 부담이 크다. 같은 키 묶음은 TTL 동안 한 번만 읽고, 동시에 부른 것도 하나로 합친다.
// · 돌려줄 때는 복사본을 줘서 부른 쪽이 고쳐도 캐시가 오염되지 않는다.
// · 쓰기 계열 호출이 있거나 invalidate()가 불리면(Dusk 창을 열 때 등) 바로 비운다.
// · 새 봇·모듈 감지처럼 항상 최신이어야 하는 곳은 fresh()를 쓴다.
const clone = (v) => (typeof structuredClone === "function" ? structuredClone(v) : v);
// 화면 목록·상태처럼 '읽기 전용'으로 쓰는 곳이 부른다. 캐시가 없는 환경(시험 등)에서는 그냥 getDatabase.
// shared:true — 읽기 전용으로 쓰는 호출이라 복사본을 만들지 않는다(v1.8.3: 봇·모듈이 많을 때 통째 복사가 화면을 멈추던 원인).
// 받은 값을 고치면 안 된다(최상위 객체는 새로 만들어 줘서 db.characters = … 같은 교체는 괜찮다).
// include(신고 #312): 필요한 칸만 받는다({characters: ["name"]}). 2026-12-20 이후 리스만 알아듣고, 옛 리스는 둘째 인자를 무시하고 전부 준다.
// ⚠️ 이렇게 받은 봇·모듈은 칸이 빠져 있다. 보여 주기만 하고 setCharacter*·setDatabase*로 돌려보내지 말 것(빠진 칸이 지워진다).
export const dbRead = (api, keys, include) => (typeof api.getDatabaseCached === "function" ? api.getDatabaseCached(keys, include ? { shared: true, include } : { shared: true }) : include ? dbLite(api, keys, include) : api.getDatabase(keys));
// 캐시 없이 필요한 칸만 새로 읽기
export const dbLite = (api, keys, include) => api.getDatabase(keys, { include });
// 받은 목록에 빠진 칸이 없다고 확실할 때만 true: 리스가 '일부' 표시(__partialKeys)를 안 달았고, 부탁하지 않은 칸도 들어 있다(= 옛 리스가 전부 준 것)
const KEPT = ["chaId", "id", "coldstorage"];
export const isWhole = (res, key, fields) => { if (res?.__partialKeys?.includes?.(key)) return false; const list = res?.[key]; return Array.isArray(list) && list.some((x) => x && typeof x === "object" && Object.keys(x).some((f) => !fields.includes(f) && !KEPT.includes(f))); };
// 화면용 짧은 캐시 전체의 세대 번호. 쓰기 계열 호출·invalidate 때 올라가고, 다른 캐시(열린 채팅 등)는 이 값이 바뀌면 버린다.
let GEN = 0;
export const cacheGen = () => GEN;
export const bumpCacheGen = () => ++GEN;
export const WRITE_RE = /^(set|add|remove|delete|create|import|update|save|replace|move|rename|trash|restore)/i;

export function createDbCache(raw, { ttl = 45000, max = 12, now = () => Date.now() } = {}) {
  // 키(characters·modules…)마다 따로 담는다: 화면마다 키 묶음이 달라도 이미 읽은 키는 다시 읽지 않는다(v1.8.3).
  const map = new Map();    // key → { t, value }
  const pend = new Map();   // key → Promise<{[key]: value}> (읽는 중)
  let gen = 0;              // 쓰기·비우기 때마다 올려서, 그 전에 시작한 읽기가 캐시에 남지 않게 한다
  const isList = (keys) => Array.isArray(keys) && keys.length > 0 && keys.every((k) => typeof k === "string");
  const invalidate = () => { gen++; GEN++; map.clear(); pend.clear(); };
  // 창을 열 때: 방금(maxAge 안) 읽은 것은 남기고 오래된 것만 버린다. 쓰기가 있었다면 이미 hard invalidate로 비워졌다.
  const soften = (maxAge = 15000) => { const t = now(); for (const [k, e] of map) if (t - e.t >= maxAge) map.delete(k); };
  const fresh = (keys) => raw.getDatabase(keys);
  const out = (keys, src, shared) => { const o = {}; for (const k of keys) if (k in src) o[k] = shared ? src[k] : clone(src[k]); return o; };
  // 12-19 OOM: TTL이 지난 값(봇 전체 + 딸린 채팅, 큰 사용자는 수백 MB)도 다음 읽기 전까지 붙잡고 있었다 → TTL이 지나면 놓는다
  // 12-27: 값마다 타이머를 걸었더니 그 타이머가 값을 쥐고 있어서, 비우거나 새로 읽어도 옛 값이 45초씩 겹겹이 남았다(플러그인 목록 한 벌이 14MB).
  //   → 타이머는 하나만 두고 값은 쥐지 않는다. 비우면 바로 놓인다.
  let sweepT = null;
  const sweep = () => { sweepT = null; const t = Date.now(); let next = Infinity; for (const [k, e] of map) if (e.due <= t) map.delete(k); else next = Math.min(next, e.due); if (next < Infinity) arm(next - t); };
  const arm = (ms) => { if (sweepT !== null) return; try { sweepT = setTimeout(sweep, ms + 50); sweepT?.unref?.(); } catch { /* 타이머 없음 */ } };
  const put = (keys, value) => { if (!value || typeof value !== "object") return; const t = now(), due = Date.now() + ttl; for (const k of keys) if (k in value) { map.delete(k); map.set(k, { t, due, value: value[k] }); } while (map.size > max) map.delete(map.keys().next().value); if (map.size) arm(ttl); };
  // 플러그인 목록에는 플러그인마다 코드 전체가 딸려 온다(Dusk 하나만 수 MB). 칸을 골라 달라고 했는데 옛 리스가 다 줬으면 부탁한 칸만 남기고 코드는 버린다.
  const slim = (k, list, fields) => (k === "plugins" && Array.isArray(list) ? list.map((p) => (p && typeof p === "object" ? Object.fromEntries(fields.filter((f) => f in p).map((f) => [f, p[f]])) : p)) : list);

  // 필요한 칸만 읽기(#312): 온전한 값이 이미 있으면 그걸 쓰고, 일부만 받은 값은 'characters#name' 같은 다른 칸에 담는다.
  // 일부 값을 'characters' 칸에 담으면 채팅까지 필요한 화면이 채팅 없는 봇을 받게 된다.
  async function getLite(keys, include, shared) {
    const slot = (k) => (include[k] ? `${k}#${[...include[k]].sort().join(",")}` : k);
    const t = now(), src = {}, missing = [], wait = [];
    for (const k of keys) {
      const e = [map.get(k), map.get(slot(k))].find((x) => x && t - x.t < ttl);
      if (e) src[k] = e.value;
      else if (pend.has(k) || pend.has(slot(k))) wait.push([k, pend.get(k) ?? pend.get(slot(k))]);
      else missing.push(k);
    }
    let first;
    if (missing.length) {
      const g = gen, inc = Object.fromEntries(missing.filter((k) => include[k]).map((k) => [k, include[k]]));
      const p = Promise.resolve(Object.keys(inc).length ? raw.getDatabase(missing, { include: inc }) : raw.getDatabase(missing));
      for (const k of missing) pend.set(slot(k), p);
      try {
        const got = await p; first = got;
        if (got && typeof got === "object") { first = {}; for (const k of missing) if (k in got) { const cut = include[k] && k === "plugins", s = !cut && (!include[k] || isWhole(got, k, include[k])) ? k : slot(k); first[k] = cut ? slim(k, got[k], include[k]) : got[k]; if (g === gen) put([s], { [s]: first[k] }); } }
      } finally { for (const k of missing) if (pend.get(slot(k)) === p) pend.delete(slot(k)); }
      for (const k of missing) if (first && k in first) src[k] = first[k];
    }
    for (const [k, p] of wait) { const v = await p; if (v && k in v) src[k] = v[k]; }
    if (!Object.keys(src).length && missing.length && !first) return first;   // 읽기 권한 없음
    return out(keys, src, shared);
  }

  async function get(keys, { shared = false, include = null } = {}) {
    if (include && isList(keys)) return getLite(keys, include, shared);
    if (!isList(keys)) {   // 전체 읽기("*")는 캐시하지 않는다
      return raw.getDatabase(keys);
    }
    const t = now(), have = {}, wait = [];
    const missing = [];
    for (const k of keys) {
      const e = map.get(k);
      if (e && t - e.t < ttl) have[k] = e.value;
      else if (pend.has(k)) wait.push(pend.get(k));
      else missing.push(k);
    }
    if (missing.length) {
      const g = gen;
      const p = Promise.resolve(raw.getDatabase(missing));
      for (const k of missing) pend.set(k, p);
      const done = p.then((v) => { if (g === gen) put(missing, v); return v; });
      done.then(() => {}, () => {}).then(() => { for (const k of missing) if (pend.get(k) === p) pend.delete(k); });
      wait.push(done);
    }
    const parts = await Promise.all(wait);
    const merged = { ...have };
    for (const part of parts) if (part && typeof part === "object") for (const k of keys) if (k in part && !(k in merged)) merged[k] = part[k];
    // 읽기 권한이 없는 등으로 빈 값이 오면 그대로 돌려준다(호출한 쪽이 처리)
    if (!keys.some((k) => k in merged) && parts.length === 1 && !parts[0]) return parts[0];
    return out(keys, merged, shared);
  }
  // 감시처럼 '항상 최신'으로 읽어야 하는 곳이 읽은 결과도 캐시에 넣어 둔다(탭을 처음 열 때 다시 읽지 않게)
  async function warm(keys) { const g = gen, v = await raw.getDatabase(keys); if (g === gen && isList(keys)) put(keys, v); return v; }
  // 이미 (유효하게) 담겨 있는지 / 다른 경로로 읽은 값을 직접 담기(단계별로 읽은 봇 목록 등)
  const has = (keys) => isList(keys) && keys.every((k) => { const e = map.get(k); return e && now() - e.t < ttl; });
  const store = (keys, value) => { if (isList(keys)) put(keys, value); };
  return { get, fresh, warm, has, store, invalidate, soften, size: () => map.size };
}
