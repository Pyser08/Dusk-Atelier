// 12-13 대화 앞 글 속 바뀌는 문단·하이파 요약이 대화 전체 캐시를 깨던 문제(engine/frontcells.js)
import test from "node:test";
import assert from "node:assert/strict";
import { createFront, stepFront, shiftFront, frontsToJSON, frontsFromJSON, talkRange } from "../src/engine/frontcells.js";
import { run, sum } from "../tools/sim/dynlore.mjs";
import { CASES, lore } from "../tools/sim/other-causes.mjs";
const P = (t, k) => Array.from({ length: k }, (_, i) => `${t}${i} 규칙을 지킨다`).join("\n"), A = P("프리셋", 80), B = P("설정", 80);
// 여러 턴 → 제자리 글이 바뀐 턴들. 줄이 하나라도 빠지면 실패
function play(f, T = 12) {
  const F = createFront(), broke = []; let last = null, r;
  for (let t = 1; t <= T; t++) { const x = f(t); r = stepFront(x, F); if (last !== null && r.rest !== last) broke.push(t); last = r.rest;
    const got = (r.rest + "\n" + r.moved.join("\n")).split("\n").map((l) => l.trim()); for (const l of x.split("\n").map((y) => y.trim()).filter(Boolean)) assert.ok(got.includes(l), `${t}턴 빠진 줄: ${l}`); }
  return { broke, r };
}
test("값이 매 턴 바뀌는 문단만 꺼내고 나머지는 그대로 둔다", () => {
  const { broke, r } = play((t) => `${A}\n\n## 상태\n호감도: ${t}\n장소: 학교\n\n${B}`);
  assert.deepEqual(broke, [2]); assert.equal(r.rest, `${A}\n\n${B}`); assert.deepEqual(r.moved, ["## 상태\n호감도: 12\n장소: 학교"]);
});
test("한 번 바뀐 토글과 칸의 절반이 넘는 변화는 옮기지 않는다", () => {
  assert.deepEqual(play((t) => A + (t > 5 ? "\n\n" + P("토글", 10) : "") + "\n\n" + B).r.moved, []);
  assert.deepEqual(play((t) => (t % 2 ? A : B)).r.moved, []);
});
test("안 바뀌면 글자 하나 건드리지 않는다", () => { const x = `\n\n${A}  \n \n\n${B}\n`; for (const r of [play(() => x).r]) { assert.equal(r.rest, x); assert.deepEqual(r.moved, []); } });
test("하이파 요약 칸: 바뀌기 시작하면 꺼내고, 대화 시작으로 세지 않는다", () => {
  const list = (s) => [{ role: "system", content: A }, { role: "system", memo: "supaMemory", content: s }, { role: "user", memo: "u1", content: "안녕" }, { role: "assistant", memo: "a1", content: "응" }, { role: "user", memo: "u2", content: "가자" }];
  const st = {}, go = (s) => { const l = list(s), [from, last] = talkRange(l); assert.deepEqual([from, last], [2, 4]); return shiftFront(l, st, { from, last }); };
  assert.equal(go("요약 1").back.length, 0); const r = go("요약 2"); assert.deepEqual(r.back, ["요약 2"]); assert.equal(r.messages.length, 4);
  assert.deepEqual(go("요약 2").back, ["요약 2"]);   // 한 번 옮기면 계속
});
test("새로고침해도 꺼내던 자리를 이어 간다. 저장에는 글이 없다", () => {
  const st = {}, go = (s, t) => shiftFront([{ role: "system", content: `${A}\n\n비밀 시각 ${t}시\n\n${B}` }, { role: "user", memo: "u", content: "x" }], s, { from: 1, last: 1 });
  go(st, 1); const a = go(st, 2), j = JSON.stringify(frontsToJSON(st)); assert.ok(!/비밀|규칙/.test(j));
  const b = go(frontsFromJSON(JSON.parse(j)), 3); assert.equal(b.messages[0].content, a.messages[0].content); assert.deepEqual(b.back, ["비밀 시각 3시"]);
  assert.equal(frontsFromJSON({ c: 3 }), null);
});
for (const [name, merged] of [["작은 상태 로어북이 매 턴 바뀜", true], ["프리셋 글 속 시간·값이 매 턴 바뀜", true], ["봇 설명 속 값이 매 턴 바뀜", true], ["Lua가 채팅 로어북을 매 턴 다시 씀", true], ["하이파가 매 턴 다른 요약을 고름", false]])
  test(`Gemini 4 모의: ${name}(${merged ? "합쳐" : "따로"}) — 캐시가 이어지고 이번 값이 빠지지 않는다`, async () => {
    const rows = await run({ lore, vars: {}, turns: 12, churn: 0, merged, edit: CASES[name] }); assert.ok(sum(rows).깨진턴.startsWith("0/"), sum(rows).깨진턴); assert.deepEqual(run.lost, []); assert.deepEqual(run.order, []);
  });
