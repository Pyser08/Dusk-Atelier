// 12-04 성향 10축: 옛 6축 저장·제안 호환, 빈 축(axesEmpty) 표시, 합치기, 성격 한 줄 조합표
import test from "node:test";
import assert from "node:assert/strict";
import { normalizePeopleState, applyPeopleOperations, updatePersonProfile, validAxesInput, peopleSetAxes, PERSONALITY_AXES, NEW_AXES } from "../src/engine/pot/people-profile.js";
import { personaLine, personaText, AXIS_META, axisPole } from "../src/engine/axismeta.js";

const OLD6 = { relationalInitiative: 62, expressionDirectness: 78, emotionalExpressiveness: 22, guardedness: 52, impulsivity: 66, relationshipPersistence: 86 };
const scopeWith = (profile) => ({ scope: { characterId: "c", chatKey: "k" }, revision: 1, documents: { d1: { id: "d1", type: "Character", title: "시로코" } }, people: { profiles: { d1: { documentId: "d1", name: "시로코", ...profile } }, candidates: {} } });

test("옛 저장(6축): 새 4축은 50으로 보이고 빈 칸으로 표시된다", () => {
  const p = normalizePeopleState({ profiles: { d1: { documentId: "d1", name: "시로코", axes: OLD6 } } }).profiles.d1;
  assert.equal(Object.keys(p.axes).length, 10);
  assert.equal(p.axes.warmth, 50);
  assert.deepEqual(p.axesEmpty, [...NEW_AXES]);
  assert.deepEqual(Object.keys(peopleSetAxes(p)), Object.keys(OLD6), "카탈로그엔 정해진 축만");
  // 다시 정규화해도(저장 후 읽기) 빈 칸 표시가 남는다
  const again = normalizePeopleState(JSON.parse(JSON.stringify({ profiles: { d1: p } }))).profiles.d1;
  assert.deepEqual(again.axesEmpty, [...NEW_AXES]);
});

test("validAxesInput: 옛 6축은 필수, 새 4축은 선택, 부분(baseline)은 1개 이상", () => {
  assert.ok(validAxesInput(OLD6));
  assert.ok(validAxesInput({ ...OLD6, warmth: 70 }));
  assert.ok(!validAxesInput({ warmth: 70 }));
  assert.ok(validAxesInput({ warmth: 70 }, { full: false }));
  assert.ok(!validAxesInput({ ...OLD6, charm: 3 }));
  assert.ok(!validAxesInput({ ...OLD6, warmth: 101 }));
});

test("baseline: 빈 축만 채우고 정해진 축은 그대로", () => {
  const s0 = scopeWith({ axes: { ...OLD6 } });
  const { scope } = applyPeopleOperations(s0, [{ document_ref: "doc", operation: "baseline", axes: { guardedness: 10, warmth: 74, perceptiveness: 25 } }], { refToId: { doc: "d1" } });
  const p = scope.people.profiles.d1;
  assert.equal(p.axes.guardedness, 52, "정해진 축은 안 바뀜");
  assert.equal(p.axes.warmth, 74);
  assert.deepEqual(p.axesEmpty, ["selfAssurance", "playfulness"]);
});

test("직접 고치기: 바꾼 축만 빈 칸에서 빠진다", () => {
  const s0 = scopeWith({ axes: { ...OLD6 } });
  const p0 = normalizePeopleState(s0.people).profiles.d1;
  const next = updatePersonProfile(s0, "d1", { ...p0, axes: { ...p0.axes, playfulness: 30 } });
  assert.deepEqual(next.people.profiles.d1.axesEmpty, ["selfAssurance", "perceptiveness", "warmth"]);
});

test("성격 한 줄: 같은 수치면 같은 글, 손으로 쓴 유형 우선, 빈 축은 빼고 고른다", () => {
  const ax = { ...OLD6, selfAssurance: 38, perceptiveness: 25, playfulness: 30, warmth: 74 };
  const a = personaLine(ax), b = personaLine({ ...ax });
  assert.deepEqual(a, b);
  assert.equal(a.name, "숨기는 순정파");
  assert.ok(personaText(a).startsWith("티는 안 나는데"));
  assert.ok(a.parts.some(([, k]) => k === "relationshipPersistence"), "낱말이 축과 이어짐");
  // 빈 축은 뚜렷해 보여도 쓰지 않는다
  const c = personaLine({ warmth: 90, guardedness: 90 }, ["warmth"]);
  assert.ok(!c.keys.includes("warmth"));
  assert.equal(personaLine({}).name, "균형 잡힌 타입");
  // 맞는 유형이 없으면 축 낱말로 조립
  const d = personaLine({ selfAssurance: 85, impulsivity: 80 });
  assert.match(d.name, /타입$/);
  assert.ok(personaText(d).endsWith("."));
});

test("축 표: 10개 다 있고 양끝 낱말이 있다", () => {
  assert.equal(AXIS_META.length, PERSONALITY_AXES.length);
  assert.equal(axisPole("warmth", 74), "잘 챙김");
  assert.equal(axisPole("warmth", 64), "약간 잘 챙김");
  assert.equal(axisPole("warmth", 50), "보통");
});

test("빈 축 채우기: 3턴 기다린 뒤 묶음 생성, 2번 실패하면 기질 낱말로 추정", async () => {
  const { fillAxes } = await import("../src/data/profileseed.js");
  let scope = { scope: { characterId: "c", chatKey: "k" }, revision: 1, documents: { d9: { id: "d9", type: "Character", title: "세리카" } }, people: { profiles: { d9: { documentId: "d9", name: "세리카", summary: "소심하지만 다정하고 장난을 잘 친다", axes: { ...OLD6 } } }, candidates: {} } };
  scope.people = normalizePeopleState(scope.people);
  const store = { replace: (fn) => { scope = fn(scope); }, flush: async () => {} };
  const rt = { wiki: { snapshot: () => scope, requireStore: () => store } };
  const { estimatePersonAxes } = await import("../src/engine/pot/people-profile.js");
  let calls = 0; const imp = { runAxes: async (people) => { calls++; return { made: [], failed: people.map((p) => ({ id: p.id, error: "x" })) }; }, estimateAxes: async (list) => { store.replace((sc) => list.reduce((a, x) => estimatePersonAxes(a, x.id, x.axes), sc)); return true; } };
  for (let i = 0; i < 2; i++) await fillAxes(rt, imp);
  assert.equal(calls, 0, "처음 두 턴은 기록기에 맡김");
  await fillAxes(rt, imp); await fillAxes(rt, imp);
  assert.equal(calls, 2, "셋째 턴부터 묶음 생성, 2번까지");
  await fillAxes(rt, imp);
  const p = scope.people.profiles.d9;
  assert.deepEqual(p.axesEmpty, []);
  assert.deepEqual(p.axesEst.sort(), [...NEW_AXES].sort());
  assert.equal(p.axes.selfAssurance, 30, "소심 → 낮음");
  assert.equal(p.axes.warmth, 70, "다정 → 높음");
  assert.equal(p.axes.playfulness, 70, "장난 → 높음");
  assert.equal(p.axes.guardedness, 52, "정해진 축은 그대로");
  assert.ok(!Object.hasOwn(peopleSetAxes(p), "warmth"), "추정값은 카탈로그에 안 보냄");
});
