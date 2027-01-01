// 신고 #377: 같은 글로 여러 번 계산하는 값을 기억해 둔다(결과는 compute와 늘 같다).
// 두 묶음을 번갈아 쓴다: 꽉 차면 지난 묶음을 통째로 버리고, 다시 쓰인 것은 새 묶음으로 옮긴다. 가장 오래된 것을 하나씩 지우는 방식보다 가볍고, 글자 수 한도가 있어 긴 채팅에서도 메모리가 늘지 않는다.
// 차례로 훑으면 한 묶음 크기까지는 모두 맞고, 그보다 많으면 점점 안 맞아 두 배를 넘으면 다 새로 계산한다. 답변 1만 개(모의)에서 칸을 다섯 배로 늘려 봐도 몇 ms 차이라(찾는 데도 글을 다 읽는다) 폰 메모리를 아끼는 쪽을 골랐다.
// 짧은 글은 바로 계산하는 편이 빠르고, 아주 긴 글(브라우저가 글 전체로 자리를 정하지 않는 길이)은 담지 않는다.
const MIN = 64, MAX = 16384;
export function cachedText(compute, { count = 4096, chars = 3e6 } = {}) {   // 한 묶음의 한도(두 묶음이므로 실제로는 이 두 배까지)
  let cur = new Map(), old = new Map(), size = 0;
  return (raw) => {
    if (raw.length < MIN || raw.length > MAX) return compute(raw);
    let v = cur.get(raw); if (v !== undefined) return v;
    v = old.get(raw); if (v === undefined) v = compute(raw);
    if (cur.size >= count || size + raw.length > chars) { old = cur; cur = new Map(); size = 0; }
    cur.set(raw, v); size += raw.length;
    return v;
  };
}

// 긴 글 하나에서 짧은 글을 수천 번 찾을 때: 글의 네 글자 조각을 표에 적어 두고, 조각 하나라도 없는 글은 긴 글을 훑지 않고 '없다'고 답한다.
// 조각이 모두 있을 때만 진짜로 찾으므로 답은 text.includes(s)와 늘 같다. 표는 찾는 횟수가 쌓여(first번) 남는 장사일 때 만든다
export function textLookup(text, { min = 2e4, first = 24 } = {}) {
  const t = String(text ?? ""), n = t.length; if (n < min) return (s) => t.includes(s);
  const BITS = n < 3e5 ? 20 : 22, SH = 32 - BITS; let tab = null, asked = 0;
  const at = (s, i) => Math.imul(Math.imul(Math.imul(s.charCodeAt(i) ^ 0x9e37, 0x01000193) ^ s.charCodeAt(i + 1), 0x01000193) ^ s.charCodeAt(i + 2), 0x01000193) + s.charCodeAt(i + 3);
  const slot = (s, i) => Math.imul(at(s, i), 0x9e3779b1) >>> SH;
  const build = () => { tab = new Uint8Array(1 << (BITS - 3)); for (let i = 0; i + 4 <= n; i++) { const k = slot(t, i); tab[k >> 3] |= 1 << (k & 7); } };
  return (x) => { const s = String(x), m = s.length - 3; if (m < 1) return t.includes(s); if (!tab) { if (++asked < first) return t.includes(s); build(); }
    const step = Math.max(1, Math.floor(m / 24)); for (let i = 0; i < m; i += step) { const k = slot(s, i); if (!(tab[k >> 3] & 1 << (k & 7))) return false; }
    return t.includes(s); };
}
