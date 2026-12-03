import test from "node:test";
import assert from "node:assert/strict";
import { coreSection } from "../src/engine/coresection.js";
const f = { wiki: { documents: { d1: { id: "d1", type: "Character", title: "시로코", aliases: [] }, d2: { id: "d2", type: "Character", title: "호시노", aliases: [] } },
  people: { profiles: { d1: { summary: "무뚝뚝하지만 행동이 먼저인 아이", coreTraits: ["무뚝뚝", "행동파"], values: ["동료"], axes: { relationalInitiative: 72, expressionDirectness: 28, emotionalExpressiveness: 50, guardedness: 90 }, emotionExpression: "미확인" } } } } };
test("장면 인물의 기본 성격·뚜렷한 성향만 넣는다", () => {
  const t = coreSection(f, ["시로코", "호시노"]);
  assert.match(t, /시로코: 무뚝뚝하지만/); assert.match(t, /traits: 무뚝뚝, 행동파/);
  assert.match(t, /leads/); assert.match(t, /indirect/); assert.match(t, /guarded \(strongly\)/);
  assert.doesNotMatch(t, /hides feelings|shows feelings/, "보통(50)은 안 적음"); assert.doesNotMatch(t, /미확인|shows emotion/);
  assert.doesNotMatch(t, /호시노/, "기본 성격 없는 인물은 빼요");
  assert.equal(coreSection(f, ["세리카"]), "");
});
