// 신고 #376: 한 인물에 같은 갈래의 변화 후보가 여러 개면 인물 합치기가 막히고, 처리한 후보는 지울 수도 없었다
import test from "node:test";
import assert from "node:assert/strict";
import { createEmptyWikiScope, createWikiDocument, normalizeWikiScope } from "../src/engine/pot/wiki-schema.js";
import { normalizePeopleState, peopleCandidateId, reviewPersonCandidate } from "../src/engine/pot/people-profile.js";
import { applyPersonMerge, planPersonMerge } from "../src/engine/pot/person-merge.js";
import { deletePersonCandidate } from "../src/engine/pot/people-candidate-edit.js";

const now = "2026-12-30T00:00:00.000Z";
const cand = (id, documentId, status = "review", more = {}) => ({ id, documentId, axis: "paraphilia", direction: "replace", pattern: `문구 ${id}`, origin: "manual", status, evidence: [{ id: `${id}:0`, ref: `ref-${id}`, sceneKey: "", summary: "직접", confidence: 0, strength: 0, at: now }], sceneKeys: [], confidence: 0, averageStrength: 0, proposedDelta: 0, createdAt: now, updatedAt: now, appliedChange: null, ...more });
function world(list) {
  let s = createEmptyWikiScope({ characterId: "c", chatKey: "k", characterName: "봇", chatName: "챗" }, now);
  s = createWikiDocument(s, { id: "a", type: "Character", title: "회사원 A", markdown: "## 프로필\n회계 담당." }, { now });
  s = createWikiDocument(s, { id: "b", type: "Character", title: "A 대리", markdown: "## 프로필\n회계 담당." }, { now });
  s.people = normalizePeopleState({ profiles: { a: { documentId: "a", name: "회사원 A" }, b: { documentId: "b", name: "A 대리" } }, candidates: Object.fromEntries(list.map((c) => [c.id, c])) });
  return normalizeWikiScope(s);
}
const merge = (s) => { const plan = planPersonMerge(s, "a", "b"); return { plan, out: applyPersonMerge(s, plan, Object.fromEntries(plan.conflicts.map((c) => [c.id, c.options[0]]))) }; };

for (const [name, list] of [["양쪽에 2개씩", [cand("n1", "a"), cand("n2", "a"), cand("n3", "b"), cand("n4", "b")]], ["한쪽에만 2개", [cand("n1", "b"), cand("n2", "b")]], ["처리한 것까지 섞임", [cand("n1", "a", "rejected"), cand("n2", "a"), cand("n3", "b", "approved")]]])
  test(`같은 갈래 후보가 ${name} 있어도 합쳐지고 하나도 잃지 않는다`, () => {
    const s = world(list), { plan, out } = merge(s), got = Object.entries(out.scope.people.candidates);
    assert.equal(plan.canMerge, true, JSON.stringify(plan.blockers));
    assert.deepEqual(got.map(([, c]) => c.pattern).sort(), list.map((c) => c.pattern).sort());
    assert.ok(got.every(([k, c]) => k === c.id && c.documentId === "a")); assert.equal(new Set(got.flatMap(([, c]) => c.evidence.map((e) => e.id))).size, list.length, "근거 번호가 겹치지 않는다");
    assert.ok(got.some(([k]) => k === peopleCandidateId("a", { axis: "paraphilia" })), "다음 관찰이 이어질 번호가 하나 있다");
    assert.equal(out.report.candidateIdMap.length, list.length); assert.ok(out.report.candidateIdMap.every((x) => out.scope.people.candidates[x.newId]));
  });
test("이어서 쌓이던 자동 후보가 원래 번호를 잇는다", () => {
  const auto = peopleCandidateId("b", { axis: "paraphilia" }), s = world([cand("n1", "a"), cand(auto, "b", "collecting", { origin: undefined, pattern: "자동" })]);
  s.people.candidates.n2 = cand("n2", "a"); const { out } = merge(normalizeWikiScope(s));
  assert.equal(out.scope.people.candidates[peopleCandidateId("a", { axis: "paraphilia" })].pattern, "자동"); assert.equal(Object.keys(out.scope.people.candidates).length, 3);
});
test("양쪽에 하나씩이면 예전처럼 고른다", () => { const { plan } = merge(world([cand("n1", "a"), cand("n2", "b")])); assert.equal(plan.conflicts.filter((c) => c.kind === "candidate").length, 1); });
test("거부·되돌린 후보는 지울 수 있고, 반영한 후보는 먼저 되돌리라고 한다", () => {
  const del = (w, id) => deletePersonCandidate(w, "a", { id, expected: JSON.stringify(w.people.candidates[id]), scopeKey: "c\nk" });
  assert.equal(del(world([cand("n1", "a", "rejected")]), "n1").people.candidates.n1, undefined);
  const on = reviewPersonCandidate(world([cand("n1", "a")]), "n1", "approve"); assert.throws(() => del(on, "n1"), /먼저 되돌린 뒤/);
  assert.equal(del(reviewPersonCandidate(on, "n1", "revert"), "n1").people.candidates.n1, undefined);
});
