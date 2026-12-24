// 달 그림 고르기. 그림(art.gen.js, 53KB)은 본체만 들고 있고, 애드온 묶음은 본체가 걸어 둔 것을 빌려 쓴다(같은 그림을 두 번 싣지 않게).
export const setMoons = (list) => { globalThis.__duskMoons = list; };
export const moonOf = (v) => { const L = globalThis.__duskMoons ?? []; return L[Math.max(0, Math.min(4, Math.round((Number(v) || 0) * 4)))] ?? ""; };
