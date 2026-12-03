import { test } from "node:test";
import assert from "node:assert/strict";
import { buildLinkIndex } from "../src/engine/wikilinks.js";

const folder = {
  people: {
    shiroko: { name: "시로코", records: [{ act: "x", orphan: false }] },
    hoshino: { name: "호시노", records: [{ act: "y", orphan: false }] },
    serika: { name: "세리카", records: [{ act: "z", orphan: false }] },
  },
  scenes: [
    { at: 1, sum: "시로코와 호시노가 낡은 자전거를 고쳤다", place: "아비도스 교실", who: ["시로코", "호시노"], orphan: false },
    { at: 2, sum: "세리카가 아르바이트를 했다", place: "라멘 가게", who: ["세리카"], orphan: false },
    { at: 3, sum: "지워진 장면", place: "아비도스 교실", who: ["세리카"], orphan: true },
  ],
  extra: {
    world: {
      place: { a: { name: "아비도스 교실", desc: "대책위원회가 모이는 곳" }, r: { name: "라멘 가게", desc: "세리카가 일하는 곳" } },
      item: { b: { name: "낡은 자전거", desc: "시로코가 아끼는 것", owner: "시로코" } },
      faction: { c: { name: "대책위원회", desc: "", members: ["시로코", "호시노"] } },
    },
    goals: { 세리카: { name: "세리카", list: [{ goal: "시로코의 비밀 알아내기", status: "active", prog: 20, at: 2 }] } },
    rumors: [{ from: "호시노", to: "세리카", info: "라멘 가게에 손님이 늘었다", at: 2 }],
  },
  rels: { x: { from: "시로코", to: "세리카", items: [{ dir: "+", orphan: false }] } },
};

const names = (r) => r.related.map((x) => `${x.kind}:${x.name}`);

test("인물: 장면·소유·소속·남의 목표·관계가 모두 이어진다", () => {
  const r = buildLinkIndex(folder).of("person", "시로코");
  const n = names(r);
  assert.ok(n.includes("person:호시노"), "같은 장면");
  assert.ok(n.includes("place:아비도스 교실"), "가 본 곳");
  assert.ok(n.includes("item:낡은 자전거"), "가진 것");
  assert.ok(n.includes("faction:대책위원회"), "소속");
  assert.ok(n.includes("person:세리카"), "세리카 목표에 나옴 + 관계");
  assert.equal(r.aboutGoals.length, 1);
  assert.ok(!n.includes("place:라멘 가게"), "안 간 곳은 없음");
});

test("장소: 거기 나온 인물·관련 소문·설명 언급", () => {
  const r = buildLinkIndex(folder).of("place", "라멘 가게");
  const n = names(r);
  assert.ok(n.includes("person:세리카"));
  assert.ok(n.includes("person:호시노"), "소문을 전한 사람");
  assert.equal(r.rumors.length, 1);
  assert.equal(r.scenes.length, 1);
});

test("지워진 장면은 세지 않는다", () => {
  const r = buildLinkIndex(folder).of("place", "아비도스 교실");
  assert.ok(!names(r).includes("person:세리카"));
});

test("세력: 구성원·설명 언급이 이어진다 · 없는 이름은 null", () => {
  const idx = buildLinkIndex(folder);
  assert.deepEqual(names(idx.of("faction", "대책위원회")).sort(), ["person:시로코", "person:호시노", "place:아비도스 교실"]);   // 교실 설명에 위원회가 나옴
  assert.equal(idx.of("person", "없는사람"), null);
});

test("빈 폴더도 안전", () => {
  assert.deepEqual(buildLinkIndex({}).entities, []);
});
