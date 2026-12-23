// 12-21 리스 읽기 묶기(가볍게): 리스 api는 부를 때마다 리스와 한 번 주고받는다(채팅 읽기는 채팅 통째로).
// 시험대로 재 보니 요청 한 번에 본체·애드온 기능 10여 개가 각자 '지금 봇·채팅 번호'를 15쌍, 같은 채팅을 3번 읽었고,
// 채팅을 열 때는 메시지 하나 그릴 때마다 번호를 두 번씩 물었다. 그래서
//  (1) 같은 것을 동시에 물으면 한 번만 묻고 답을 나눈다(같은 순간의 답이라 달라지는 것 없음)
//  (2) 본 요청(type "model")의 요청 훅이 도는 동안(최대 3초) + 끝나고 300ms까지는, 처음 읽은 번호·채팅을 다시 쓴다
//      (예전 sidecheck.js가 이미 채팅을 300ms 나눠 쓰던 것을 api 전체로 넓힘). 쓰기가 지나가면 바로 버린다.
//  (3) 스크립트 훅(입력·출력·표시) 한 바퀴 안에서도 같다: 시작할 때 버리고, 그 바퀴 안의 기능들이 같은 번호를 나눠 본다(끝나면 바로 그침).
// 받은 쪽이 고쳐도 서로 새지 않게 객체(채팅·봇)는 나눌 때마다 사본을 준다. 번호처럼 단순한 값은 그대로.
export const SCOPE_GRACE = 300;
// 신고 #320-24: 요청 훅이 도는 중에도 0.3초가 지나면 같은 채팅을 또 읽었다(기억 고르기가 0.3초를 넘는 큰 채팅에서 오히려 더 자주) → 훅이 도는 동안은 3초까지 나눠 쓴다.
// 훅 안에서 AI를 부르고 기다리면(위키 디렉터 등) 그 사이 채팅이 바뀌었는지 다시 확인하는 곳이 있으므로, AI 답이 오면 버린다(main.js → invalidate).
export const SCOPE_HOLD = 3000;

export function createReadShare({ now = () => Date.now(), grace = SCOPE_GRACE, ttl = SCOPE_GRACE, hold = Math.max(SCOPE_HOLD, ttl), later = (f, ms) => { const t = setTimeout(f, ms); t?.unref?.(); }, clone = (v) => (v == null || typeof v !== "object" ? v : structuredClone(v)) } = {}) {
  let depth = 0, graceUntil = -Infinity, gen = 0, warming = false, used = new Set(), usedLast = new Set(), onScope = null;
  const cache = new Map();      // key → { at, gen, p }  (요청 훅 동안만 씀)
  const inflight = new Map();   // key → { p, n }
  const stats = { calls: 0, host: 0, joined: 0, scoped: 0 };
  const scopeOn = () => depth > 0 || now() < graceUntil;
  const keyOf = (name, a) => { try { return name + "|" + JSON.stringify(a); } catch { return null; } };

  function wrap(name, fn, { copy = false, scope = true } = {}) {
    if (typeof fn !== "function") return fn;
    return (...a) => {
      stats.calls++;
      const key = keyOf(name, a);
      if (key == null) return fn(...a);
      if (scope && scopeOn()) {
        if (!warming) used.add(name);
        const hit = cache.get(key);
        if (hit && hit.gen === gen && now() - hit.at < (depth > 0 ? hold : ttl)) { stats.scoped++; return copy ? hit.p.then(clone) : hit.p; }
      } else if (cache.size) cache.clear();
      const fl = inflight.get(key);
      if (fl) { stats.joined++; return copy ? fl.p.then(clone) : fl.p; }   // 먼저 부른 쪽보다 먼저 사본을 뜬다(반응 순서)
      stats.host++;
      const g = gen, scoped = scope && scopeOn(), at = now();
      let base;
      try { base = Promise.resolve(fn(...a)); } catch (e) { return Promise.reject(e); }
      // 요청 훅 동안 다시 쓸 원본 사본: 어떤 호출자 반응보다 먼저 붙여 손대기 전 값을 뜬다
      if (scoped) { const snap = copy ? base.then(clone) : base; snap.catch(() => {}); if (g === gen) cache.set(key, { at, gen: g, p: snap }); }
      const ent = { p: base };
      inflight.set(key, ent);
      const done = () => { if (inflight.get(key) === ent) inflight.delete(key); };
      base.then(done, () => { done(); if (cache.get(key)?.at === at) cache.delete(key); });
      // 처음 부른 쪽도 한 단계 늦게 받게 해서, 같이 기다린 쪽이 사본을 뜬 뒤에 원본을 손대게 한다
      return copy ? base.then((v) => v) : base;
    };
  }
  const invalidate = () => { gen++; cache.clear(); inflight.clear(); };   // 신고 #323-13: 쓰기 앞에 시작한 읽기에 쓰기 뒤의 읽기가 붙어 옛 글을 받았다
  // warm: 본 요청이 시작될 때 한 번. 지난 요청에서 실제로 쓴 읽기만 미리 시작한다(names에 이름이 있는지로 가린다)
  const begin = ({ warm = false } = {}) => {
    const fresh = !scopeOn(); depth++;
    if (!warm || !fresh) return;
    cache.clear(); usedLast = used; used = new Set();
    if (onScope && usedLast.size) { try { Promise.resolve(onScope(usedLast, (f) => { warming = true; try { return f(); } finally { warming = false; } })).catch(() => {}); } catch { /* 미리 읽기 실패는 요청에 영향 없음 */ } }
  };
  // g: 끝난 뒤 더 나눠 쓸 시간(요청 훅은 300ms — 리스가 다른 플러그인 훅을 사이에 부르므로, 스크립트 훅 한 바퀴는 0)
  const end = (g = grace) => { depth = Math.max(0, depth - 1); if (g > 0) graceUntil = Math.max(graceUntil, now() + g);
    if (!depth) later(() => { if (!scopeOn()) cache.clear(); }, g + 50);   // 다 쓴 채팅 사본을 다음 읽기까지 붙잡지 않는다
  };
  return { wrap, invalidate, begin, end, active: scopeOn, warmWith: (fn) => { onScope = fn; }, stats: () => ({ ...stats, depth, cached: cache.size, inflight: inflight.size }) };
}

// 요청 훅을 감싸 본 요청이 도는 동안을 알린다. 원래 함수의 표시(Symbol 등)는 알림을 받는 쪽이 원래 함수로 보므로 따로 옮기지 않는다.
export function scopedReplacer(share, fn) {
  if (typeof fn !== "function") return fn;
  return async function duskScoped(messages, type, ...rest) {
    const main = !type || type === "model";
    if (main) share.begin({ warm: true });
    try { return await fn.call(this, messages, type, ...rest); }
    finally { if (main) share.end(); }
  };
}

// 저장소 읽기: 같은 키를 동시에 읽으면 한 번만(켤 때 여러 기능이 같은 설정을 함께 읽는다). 쓰기·지우기가 오면 그 키는 새로 읽는다.
// 끝난 읽기는 기억하지 않는다(다른 기기·연동 플러그인이 바꾼 값을 늦게 보지 않게).
export function createGetShare(get, { clone = (v) => (v == null || typeof v !== "object" ? v : structuredClone(v)) } = {}) {
  const inflight = new Map();
  let joined = 0;
  const getItem = (k) => {
    const hit = inflight.get(k);
    if (hit) { joined++; return hit.then(clone); }
    let p;
    try { p = Promise.resolve(get(k)); } catch (e) { return Promise.reject(e); }
    inflight.set(k, p);
    const done = () => { if (inflight.get(k) === p) inflight.delete(k); };
    p.then(done, done);
    return p.then((v) => v);   // 같이 기다린 쪽이 사본을 뜬 뒤에 받는다
  };
  return { getItem, forget: (k) => { inflight.delete(k); }, stats: () => ({ joined, inflight: inflight.size }) };
}
