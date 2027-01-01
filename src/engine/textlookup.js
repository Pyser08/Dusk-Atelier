// 신고 #377: 같은 글로 여러 번 계산하는 값을 기억해 둔다(결과는 compute와 늘 같다).
// 예전 방식(가장 먼저 넣은 것부터 하나씩 버림)은 답변 수가 칸 수를 넘으면 차례로 훑을 때 하나도 안 맞았다 → 두 묶음을 번갈아 쓴다: 꽉 차면 지난 묶음을 통째로 버리고, 다시 쓰인 것은 새 묶음으로 옮긴다.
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
