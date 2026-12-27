// 12-27 신고 #366: 바뀐 문장만 보낸 글(engine/partdiff.js)을 실제로 풀어서, 이 줄이 정말 갔는지 본다(기준 글이 없거나 풀리지 않으면 안 간 것이다)
import { PART_HEAD, applyItems, codeOf, partsIn, segsOf } from "../../src/engine/partdiff.js";
import { unitsOf } from "../../src/engine/autofit.js";
const norm = (t) => t.replace(/\s+/g, "");
/** texts: 나간 칸들의 글(순서대로). 돌려주는 함수: 줄 → 부분 수정을 풀면 이 줄의 문장이 모두 나오나 */
export function viaParts(texts) {
  if (!texts.some((t) => t.includes(PART_HEAD))) return () => false; const full = new Map(), segs = new Set();
  for (const t of texts) { const T = [t, ...t.split(/\n\n(?=### )/).map((x) => x.slice(x.indexOf("\n") + 1))]; for (const x of T) for (const u of [x, ...x.split("\n\n"), ...x.split("\n").map((l) => l.trim()), ...unitsOf(x)]) full.set(codeOf(u), u);
    const L = t.split("\n"); for (let i = 0; i < L.length; i++) { if (!L[i].startsWith(PART_HEAD)) continue; let j = i + 1; while (j < L.length && L[j].startsWith("- ")) j++; const p = partsIn(L[i])[0], b = full.get(p.base), r = b && (p.base === p.now ? segsOf(b) : applyItems(b, L.slice(i + 1, j))); if (r) for (const s of r) segs.add(norm(s)); } }
  return (line) => { const s = segsOf(line); return s.length > 0 && s.every((x) => segs.has(norm(x))); };
}
