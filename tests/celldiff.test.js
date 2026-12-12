import test from "node:test";
import assert from "node:assert/strict";
import { createLedger, appendLedger } from "../src/engine/appendledger.js";
import { DIFF_HEAD, DIFF_GONE } from "../src/engine/celldiff.js";
import { TAIL_MARK } from "../src/engine/gemtail.js";
const sorted = (t) => t.split("\n").map((l) => l.trim()).filter(Boolean).sort();
// 보낸 글만 읽고 지금 상태를 되살린다(모델이 봐야 할 내용이 빠짐없는지)
function rebuild(out) { let cur = null; for (const m of out) { const t = String(m.content); if (t.startsWith("# 상태")) cur = t.split("\n"); else if (t.startsWith(DIFF_HEAD)) { assert.ok(cur, "전체 글 없이 바뀐 줄만 나감"); const l = t.split("\n").slice(2), g = l.indexOf(DIFF_GONE), add = g < 0 ? l : l.slice(0, g); for (const x of g < 0 ? [] : l.slice(g + 1)) { const i = cur.indexOf(x); assert.ok(i >= 0); cur.splice(i, 1); } cur.push(...add.filter((x) => x !== "(no changes)")); } } return cur; }
for (const where of ["앞", "뒤"]) test(`무작위 200판(${where}): 되살린 상태가 원래 글과 같다(되돌아온 값·빠진 줄·자르기·리롤)`, () => {
  let seed = 7; const rnd = (n) => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n; let diffs = 0;
  for (let g = 0; g < 200; g++) {
    const L = createLedger(), st = Array.from({ length: 110 }, (_, i) => `- 항목${i}의 지금 상태와 짧은 설명을 적은 줄: 값 ${rnd(3)}`); let hist = [{ role: "system", content: "규칙" }, { role: "assistant", memo: "a0", content: "처음" }];
    for (let t = 1; t <= 14; t++) {
      for (let k = rnd(5); k-- > 0;) { const i = rnd(st.length), n = rnd(4); if (n === 3 && st.length > 80) st.splice(i, 1); else st[i] = st[i].replace(/값 \d+$/, `값 ${rnd(3)}`); }
      if (g % 3 === 0 && t === 8) hist = [hist[0], ...hist.slice(6)];
      const text = ["# 상태", ...st].join("\n"), big = { role: "user", content: text }, me = { role: "user", memo: "u" + t, content: "말 " + t };
      const req = [...hist, { role: "user", content: TAIL_MARK + "[Dusk Memory]\n- 기억" }, ...(where === "앞" ? [big, me] : [me, big])];
      for (let r = 0; r < (t % 5 === 0 ? 2 : 1); r++) { const out = appendLedger(req, L, { liftPost: true, cellDiff: true }).messages; assert.deepEqual(sorted(rebuild(out).join("\n")), sorted(text), `판 ${g} 턴 ${t}`); if (out.some((m) => m.content.startsWith(DIFF_HEAD))) diffs++; }
      hist.push(me, { role: "assistant", memo: "a" + t, content: "답 " + t });
    }
  }
  assert.ok(diffs > 1000, String(diffs));
});
test("껐다 켜면 옛 상태와 비교하지 않고 전체를 다시 보낸다 · 꺼짐이 기본", () => {
  const L = createLedger(), hist = [{ role: "assistant", memo: "a0", content: "처음" }], body = (t) => ["# 상태", ...Array.from({ length: 110 }, (_, i) => `- 항목${i}의 지금 상태와 짧은 설명을 적은 줄: 값 ${i === 3 ? t : 0}`)].join("\n"), got = [];
  [true, true, undefined, true, true].forEach((cellDiff, t) => { const me = { role: "user", memo: "u" + t, content: "말" + t };
    const o = appendLedger([...hist, { role: "user", content: TAIL_MARK + "[Dusk Memory]\n- 기억" }, { role: "user", content: body(t) }, me], L, { cellDiff }).messages; got.push(o.at(-2).content.startsWith(DIFF_HEAD)); hist.push(me, { role: "assistant", memo: "a" + t, content: "답" }); });
  assert.deepEqual(got, [false, true, false, false, true]);
});
