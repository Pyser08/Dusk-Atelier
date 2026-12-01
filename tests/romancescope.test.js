import test from "node:test";
import assert from "node:assert/strict";
import { normScope, genderByName, pairAllowed, scopeRule } from "../src/engine/romancescope.js";
import { applyEmo } from "../src/engine/memoryemo.js";
import { romanceLines } from "../src/engine/romancecue.js";

// 신고: 남캐로 하는데 모든 남캐·동물이 나에게 호감 → 연애 범위(이성애·GL 기본 켬, BL 기본 끔)
const doc = (id, title, aliases = []) => ({ id, type: "Character", title, aliases });
const F = () => ({ wiki: { documents: { a: doc("a", "탄지로"), b: doc("b", "네즈코"), c: doc("c", "카나오"), d: doc("d", "까마귀") } },
  gender: { a: { g: "m" }, b: { g: "f" }, c: { g: "f" }, "actor:user": { g: "m" } } });

test("기본 범위: 이성애·GL 켬, BL 끔", () => {
  assert.deepEqual(normScope(), { hetero: true, gl: true, bl: false });
  assert.deepEqual(normScope({ bl: true }), { hetero: true, gl: true, bl: true });
});
test("성별: 위키 문서·별칭·나({{user}})", () => {
  const f = F();
  assert.equal(genderByName(f, "탄지로"), "m"); assert.equal(genderByName(f, "{{user}}"), "m"); assert.equal(genderByName(f, "까마귀"), null);
});
test("허용: 남-남은 BL 꺼지면 막고, 성별 모르면 그대로", () => {
  const f = F(), s = normScope();
  assert.equal(pairAllowed(f, "탄지로", "{{user}}", s), false);
  assert.equal(pairAllowed(f, "네즈코", "{{user}}", s), true);
  assert.equal(pairAllowed(f, "네즈코", "카나오", s), true);
  assert.equal(pairAllowed(f, "까마귀", "{{user}}", s), true);
  assert.equal(pairAllowed(f, "탄지로", "{{user}}", { ...s, bl: true }), true);
  assert.equal(pairAllowed(f, "네즈코", "{{user}}", { ...s, hetero: false }), false);
});
test("기록: 막힌 쌍은 이성적 호감이 오르지 않고, 인간적 호감은 그대로", () => {
  const f = F(), s = normScope(), allow = (a, b) => pairAllowed(f, a, b, s);
  applyEmo(f, [{ from: "탄지로", to: "{{user}}", t: { attraction: 3, affection: 2 } }, { from: "네즈코", to: "{{user}}", t: { attraction: 2 } }], { at: 1 }, 0, { attrAllow: allow });
  assert.equal(f.emo["탄지로>{{user}}"].tags.attraction, undefined);
  assert.equal(f.emo["탄지로>{{user}}"].tags.affection, 2);
  assert.equal(f.emo["네즈코>{{user}}"].tags.attraction, 2);
});
test("넣기: 막힌 쌍의 썸 지침은 빼고, 규칙 줄은 꺼진 것만 고정 문장", () => {
  const f = F(); f.emo = { x: { from: "탄지로", to: "{{user}}", tags: { attraction: 6 }, log: [] }, y: { from: "네즈코", to: "{{user}}", tags: { attraction: 6 }, log: [] } };
  const s = normScope(), lines = romanceLines(f, { allow: (a, b) => pairAllowed(f, a, b, s) }).join("\n");
  assert.ok(!lines.includes("탄지로") && lines.includes("네즈코"));
  assert.match(scopeRule(s), /two male/i); assert.equal(scopeRule(normScope({ bl: true })), "");
  assert.equal(scopeRule(s), scopeRule(normScope()));
});
