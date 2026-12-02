import test from "node:test";
import assert from "node:assert/strict";
import { isPlaceholderName, assignTemps, settleTemps, tagKnownTemps, parseTag } from "../src/engine/tempname.js";

const P = (name, acts = ["행동"]) => ({ name, aliases: [], pinned: false, records: acts.map((a, i) => ({ id: name + i, act: a, g: "C", at: i, orphan: false })) });

test("가칭 판별", () => {
  for (const n of ["20대 여자", "30대 남성", "점원", "수상한 남자", "금발의 소녀", "경비병 A", "young woman", "the stranger", "woman in her 20s", "???"]) assert.ok(isPlaceholderName(n), n);
  for (const n of ["유키", "시로코", "김민지", "Alice", "{{user}}", "20대 여자 [T1]", "여자친구 지은"]) assert.ok(!isPlaceholderName(n), n);
});

test("가칭에 코드를 붙이고, 같은 가칭으로 또 생기면 합친다", () => {
  const f = { people: { "20대여자": P("20대 여자") } };
  assert.equal(assignTemps(f), 1);
  const p = Object.values(f.people)[0];
  assert.equal(p.name, "20대 여자 [T1]");
  assert.ok(p.aliases.includes("20대 여자"));
  // 코드 없이 같은 가칭이 또 생김 → [T1]으로 합쳐짐
  f.people["20대여자"] = P("20대 여자", ["두 번째 행동"]);
  assignTemps(f);
  assert.equal(Object.keys(f.people).length, 1);
  assert.equal(Object.values(f.people)[0].records.length, 2);
});

test("진짜 이름이 '이름 [T1]'로 나오면 가칭 인물을 그 이름으로 옮긴다", () => {
  const f = { people: { "20대여자[t1]": { ...P("20대 여자 [T1]", ["카페에서 커피를 건넸다"]), aliases: ["20대 여자"] }, "유키[t1]": P("유키 [T1]", ["자기 이름을 밝혔다"]) } };
  const r = settleTemps(f);
  assert.equal(r.length, 1);
  assert.equal(r[0].to, "유키");
  const ps = Object.values(f.people);
  assert.equal(ps.length, 1);
  assert.equal(ps[0].name, "유키");
  assert.equal(ps[0].records.length, 2);
  assert.ok(ps[0].aliases.includes("20대 여자"));
  assert.ok(!ps[0].aliases.some((a) => parseTag(a)), "코드 붙은 별칭은 지움");
});

test("이미 '유키'가 따로 생겨 있었으면 셋을 하나로 합친다", () => {
  const f = { people: {
    "20대여자[t1]": P("20대 여자 [T1]", ["a"]), "유키": P("유키", ["b"]), "유키[t1]": P("유키 [T1]", ["c"]) } };
  const r = settleTemps(f);
  assert.equal(r[0].merged, true);
  const ps = Object.values(f.people);
  assert.equal(ps.length, 1);
  assert.equal(ps[0].name, "유키");
  assert.equal(ps[0].records.length, 3);
});

test("분석 결과의 맨 가칭은 코드 붙은 이름으로", () => {
  const f = { people: { x: { ...P("20대 여자 [T1]"), aliases: ["20대 여자"] } } };
  const r = tagKnownTemps({ people: [{ name: "20대 여자", act: "웃었다" }], scene: { who: ["20대 여자", "{{user}}"] } }, f);
  assert.equal(r.people[0].name, "20대 여자 [T1]");
  assert.deepEqual(r.scene.who, ["20대 여자 [T1]", "{{user}}"]);
});

import * as L from "../src/engine/pot/wiki-schema.js";
test("위키 문서만 있는 가칭도 코드를 붙이고 이름이 나오면 바꾼다", () => {
  const now = "2026-01-01T00:00:00Z";
  let sc = L.createEmptyWikiScope({ characterId: "c", chatKey: "k", characterName: "봇", chatName: "채팅" }, now);
  sc = L.createWikiDocument(sc, { type: "Character", title: "점원", aliases: [], sections: [], tags: [], links: [], metrics: [] }, { now });
  const f = { people: {}, wiki: sc };
  assignTemps(f);
  const d1 = Object.values(f.wiki.documents).find((d) => d.type === "Character");
  assert.equal(d1.title, "점원 [T1]");
  f.wiki = L.createWikiDocument(f.wiki, { type: "Character", title: "하루 [T1]", aliases: [], sections: [], tags: [], links: [], metrics: [] }, { now });
  settleTemps(f);
  const docs = Object.values(f.wiki.documents).filter((d) => d.type === "Character");
  assert.equal(docs.length, 1, JSON.stringify(docs.map((d) => d.title)));
  assert.equal(docs[0].title, "하루");
  assert.ok(docs[0].aliases.includes("점원"));
});
