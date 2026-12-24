// 12-10 모든 기록 고치기: 칸 목록·고치기·잠금·지우기·더하기·인물별
import test from "node:test";
import assert from "node:assert/strict";
import { categoriesOf, rowsOf, fieldsOf, applyEdit, toggleLock, deleteRow, addRow, replaceRaw, peopleOf, involves, snapshot, restore, isLocked, USER } from "../src/engine/editall.js";

const folder = () => ({
  v: 2, chaId: "c", chatId: "t", cursor: { at: 9 }, revision: 3,
  people: { sirokko: { name: "시로코", aliases: ["시로"], records: [{ id: "r1", act: "순찰을 나갔다", at: 4, at_ms: 1, g: "B", user: false }] }, hoshino: { name: "호시노", records: [] } },
  scenes: [{ id: "sc1", at: 6, sum: "교실에서 순찰 준비", who: ["시로코", "{{user}}"] }],
  emo: { "시로코>{{user}}": { from: "시로코", to: "{{user}}", tags: { affection: 6, attraction: 7 }, log: [] } },
  talk: { "호시노>{{user}}": { from: "호시노", to: "{{user}}", call: "선생~", tone: "casual" } },
  bonds: [{ id: "b1", a: "시로코", b: "{{user}}", moment: "우산 하나로 돌아옴", hook: "비" }],
  extra: { goals: { 호시노: { name: "호시노", list: [{ t: "빚 갚기" }] } }, rumors: [] },
  wiki: { documents: { d1: { title: "시로코", type: "Character", aliases: [], body: { a: { b: 1 } } } } },
  ignore: ["엑스트라 A"],
  undo: { x: 1 },
});

test("칸 목록: 시스템 칸은 빼고 묶음은 펴서", () => {
  const ks = categoriesOf(folder()).map((c) => c.key);
  for (const k of ["people", "people.records", "scenes", "emo", "talk", "bonds", "extra.goals", "extra.rumors", "wiki.documents", "ignore"]) assert.ok(ks.includes(k), k);
  for (const k of ["v", "cursor", "revision", "undo", "chaId"]) assert.ok(!ks.includes(k), k);
  assert.equal(categoriesOf(folder()).find((c) => c.key === "people.records").count, 1);
});

test("고치기: 바뀐 칸만, 기록·감정은 칸별 잠금, 나머지는 통째 잠금", () => {
  const f = folder();
  const r = rowsOf(f, "people.records")[0]; assert.equal(r.person, "시로코"); assert.equal(r.main, "순찰을 나갔다");
  assert.ok(fieldsOf(r.item).find((x) => x.path === "at").ro);
  assert.deepEqual(applyEdit(f, "people.records", r.id, { act: "순찰을 나갔다", g: "A" }).changed, ["g"]);
  assert.deepEqual(f.people.sirokko.records[0].lock, { g: true });
  applyEdit(f, "emo", "시로코>{{user}}", { "tags.affection": "9" });
  assert.equal(f.emo["시로코>{{user}}"].tags.affection, 9); assert.deepEqual(f.emo["시로코>{{user}}"].lock, { affection: true });
  applyEdit(f, "talk", "호시노>{{user}}", { call: "선생님" }); assert.equal(f.talk["호시노>{{user}}"].lock, true);
  assert.throws(() => applyEdit(f, "emo", "시로코>{{user}}", { "tags.attraction": "많이" }), /숫자/);
  assert.equal(applyEdit(f, "scenes", "#없음", { sum: "x" }).ok, false);
});

test("잠금 토글·지우기·더하기·원본·되돌리기", () => {
  const f = folder();
  assert.equal(toggleLock(f, "bonds", "#b1"), true); assert.ok(isLocked(f.bonds[0]));
  assert.equal(toggleLock(f, "bonds", "#b1"), false); assert.ok(!isLocked(f.bonds[0]));
  const snap = snapshot(f, "bonds");
  assert.ok(deleteRow(f, "bonds", "#b1")); assert.equal(f.bonds.length, 0);
  restore(f, "bonds", snap); assert.equal(f.bonds.length, 1);
  const a = addRow(f, "bonds", { a: "호시노", b: "{{user}}", moment: "옥상 낮잠" }); assert.ok(a.ok);
  assert.equal(f.bonds.at(-1).moment, "옥상 낮잠"); assert.equal(f.bonds.at(-1).lock, true);
  assert.ok(addRow(f, "people.records", { act: "직접 적은 일" }, { person: "호시노" }).ok); assert.equal(f.people.hoshino.records[0].act, "직접 적은 일");
  assert.equal(addRow(f, "talk", { call: "x" }).ok, false);   // map은 키 필요
  assert.ok(addRow(f, "talk", { call: "시로", tone: "casual" }, { key: "{{user}}>시로코" }).ok);
  assert.ok(addRow(f, "ignore", { value: "엑스트라 B" }).ok); assert.deepEqual(f.ignore, ["엑스트라 A", "엑스트라 B"]);
  applyEdit(f, "ignore", "0", { value: "엑스트라 C" }); assert.equal(f.ignore[0], "엑스트라 C");
  assert.equal(replaceRaw(f, "bonds", "{}").ok, false); assert.ok(replaceRaw(f, "bonds", "[]").ok); assert.deepEqual(f.bonds, []);
  assert.equal(replaceRaw(f, "scenes", "[oops").ok, false);
});

test("인물별: 이름·별칭·{{user}}·map 키·위키 문서", () => {
  const f = folder();
  assert.deepEqual(peopleOf(f), ["시로코", "호시노", USER]);
  const has = (k, p, o) => rowsOf(f, k).some((r) => involves(r, k, p, o));
  assert.ok(has("people.records", "시로코")); assert.ok(!has("people.records", "호시노"));
  assert.ok(has("scenes", "시로코")); assert.ok(has("emo", USER)); assert.ok(has("talk", "호시노")); assert.ok(has("bonds", "시로", { aliases: [] }) === false);
  assert.ok(has("bonds", "시로코")); assert.ok(has("wiki.documents", "시로코")); assert.ok(has("extra.goals", "호시노"));
  assert.ok(has("emo", "선생님", { userNames: ["선생님"] }) === false);
  assert.ok(rowsOf(f, "emo").some((r) => involves(r, "emo", USER, { userNames: ["선생님"] })));
  const d = fieldsOf(rowsOf(f, "wiki.documents")[0].item).find((x) => x.path === "body"); assert.equal(d.type, "json");
});

test("아직 없는 칸(추억·호칭 등)도 기록기 모양으로 더한다", () => {
  const f = { people: { a: { name: "시로코", records: [] } } };
  const ks = categoriesOf(f, { withEmpty: true }).map((c) => c.key); assert.ok(ks.includes("bonds") && ks.includes("talk"));
  assert.ok(!categoriesOf(f).some((c) => c.key === "bonds"));
  assert.ok(addRow(f, "bonds", { a: "시로코", b: "{{user}}", moment: "우산" }).ok);
  assert.deepEqual(Object.keys(f.bonds[0]).filter((k) => !["id", "edited_ms", "lock"].includes(k)), ["a", "b", "moment", "hook"]);
  assert.ok(addRow(f, "talk", { from: "시로코", to: "{{user}}", call: "선생님", tone: "casual" }, { key: "시로코>{{user}}" }).ok);
  assert.equal(f.talk["시로코>{{user}}"].call, "선생님");
  assert.equal(rowsOf({ bonds: [] }, "bonds").length, 0);
});
// 12-10 2.4.12 버그: 기록 고치기가 인물 위키 문서에 lock·edited_ms를 붙여 리수폿이 위키 전체를 읽지 못했다
import { createEmptyWikiScope, createWikiDocument, normalizeWikiScope } from "../src/engine/pot/wiki-schema.js";
import { stripWikiEdits, rowsOf as rowsOf12, applyEdit as applyEdit12, toggleLock as toggleLock12, addRow as addRow12, itemAt as itemAt12, fieldsOf as fieldsOf12 } from "../src/engine/editall.js";
import { createPotStorage } from "../src/data/potstorage.js";
test("12-10 위키 문서를 고쳐도 위키 규칙에 맞게 남는다(잠금·시각 안 붙음), 틀린 값은 저장하지 않음", () => {
  let scope = createEmptyWikiScope({ characterId: "c", chatKey: "t" }); scope = createWikiDocument(scope, { type: "Character", title: "미나", markdown: "## 성격\n밝다" }, {});
  const folder = { wiki: scope }, id = rowsOf12(folder, "wiki.documents")[0].id;
  assert.ok(fieldsOf12(itemAt12(folder, "wiki.documents", id), "wiki.documents").find((f) => f.path === "version").ro, "버전은 읽기 전용");
  assert.equal(applyEdit12(folder, "wiki.documents", id, { title: "미나(고침)" }).ok, true);
  const doc = Object.values(folder.wiki.documents)[0]; assert.equal(doc.title, "미나(고침)"); assert.ok(!("lock" in doc) && !("edited_ms" in doc));
  assert.doesNotThrow(() => normalizeWikiScope(folder.wiki));
  assert.equal(toggleLock12(folder, "wiki.documents", id), false); assert.ok(!("lock" in doc));
  assert.equal(addRow12(folder, "wiki.documents", {}).ok, false);
  const bad = applyEdit12(folder, "wiki.documents", id, { title: "" }); assert.equal(bad.ok, false, "빈 제목은 위키 규칙 위반 → 저장 안 함");
});
test("12-10 이미 lock·edited_ms가 붙은 위키도 읽을 때 떼어 열린다", async () => {
  let scope = createEmptyWikiScope({ characterId: "c", chatKey: "t" }); scope = createWikiDocument(scope, { type: "Character", title: "미나", markdown: "## 성격\n밝다" }, {});
  Object.values(scope.documents)[0].lock = true; Object.values(scope.documents)[0].edited_ms = 1;
  assert.throws(() => normalizeWikiScope(JSON.parse(JSON.stringify(scope))));
  const st = createPotStorage({ pluginStorage: { getItem: async () => null, setItem: async () => {} } }, { getWiki: async () => scope, getIndex: async () => ({}) });
  const w = await st.getItem("risupot.wiki.v1:c:t"); assert.doesNotThrow(() => normalizeWikiScope(w));
  const s2 = JSON.parse(JSON.stringify(scope)); assert.equal(stripWikiEdits(s2), true); assert.doesNotThrow(() => normalizeWikiScope(s2));
});
// 신고 #320-6: 고친 기록이 정리·망각에서 지워지지 않게 user로 표시한다
test("#320-6: 인물 기록을 고치거나 더하면 user, 잠금을 풀면 다시 자동", async () => {
  const { markEdited } = await import("../src/engine/markedited.js"), { pruneRecords } = await import("../src/engine/memorygrade.js");
  const f = folder(), id = rowsOf(f, "people.records")[0].id, rec = () => f.people.sirokko.records[0];
  applyEdit(f, "people.records", id, { act: "순찰을 다시 나갔다" }); assert.equal(rec().user, true);
  toggleLock(f, "people.records", id); assert.equal(rec().user, false); toggleLock(f, "people.records", id); assert.equal(rec().user, true);
  addRow(f, "people.records", { act: "직접" }, { person: "호시노" }); assert.equal(f.people.hoshino.records[0].user, true);
  const old = { people: { a: { records: [{ id: 1, g: "D", manual: true }, { id: 2, g: "D", lock: { act: true }, edited_ms: 5, user: false }, { id: 3, g: "D", user: false }, { id: 4, g: "D", lock: true }] } } };
  markEdited(old); assert.deepEqual(old.people.a.records.map((r) => !!r.user), [true, true, false, false]);
  assert.deepEqual(pruneRecords(old.people.a.records, 2).map((r) => r.id), [1, 2]);
  assert.equal(markEdited(null), null);
});
