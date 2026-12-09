// 12-10 신고: 인물 프로필 만들 때 'People profile 출력 계약이 잘못되었습니다' — 답 모양이 조금만 달라도 실패하던 것
import test from "node:test";
import assert from "node:assert/strict";
import { peopleImportNormalizeProfile } from "../src/data/pot/people-import.js";

test("감싸개 이름·빠진 칸·남는 칸·중복·모르는 근거를 고친다", () => {
  const r = peopleImportNormalizeProfile({ request_ref: "old", profile: { name: "하나", summary: "조용함", core_traits: ["a", "A", "b"], axes: { warmth: "70" }, evidence_refs: ["s1", "zz"], mood: "x" }, extra: 1 }, { requestRef: "R", allowedRefs: new Set(["s1"]), sexualDesireEnabled: true });
  assert.deepEqual(Object.keys(r).sort(), ["person", "request_ref", "schema_version"]);
  assert.equal(r.request_ref, "R"); assert.equal(r.schema_version, 1);
  assert.deepEqual(r.person.core_traits, ["a", "b"]); assert.deepEqual(r.person.evidence_refs, ["s1"]);
  assert.equal(r.person.axes.warmth, 70); assert.equal(r.person.axes.guardedness, 50);
  assert.equal(r.person.overview, "미확인"); assert.equal(r.person.sexual_desire.text, "미확인");
  assert.ok(!("mood" in r.person)); assert.ok(!("paraphilia" in r.person));
});

test("person 감싸개 없이 바로 인물이 와도 받는다", () => {
  const r = peopleImportNormalizeProfile({ name: "둘", axes: {}, sexual_desire: "x" }, { requestRef: "R" });
  assert.equal(r.person.name, "둘"); assert.ok(!("sexual_desire" in r.person));
});
