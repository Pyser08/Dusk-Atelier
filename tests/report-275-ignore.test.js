// 12-18 신고 #275: 이 봇에서 기록하지 않을 이름이 관계·감정·연애 기록과 장면 who, 관계도에 남던 것
import test from "node:test";
import assert from "node:assert/strict";
import { validate } from "../src/engine/memoryprompt.js";
import { buildRelMap } from "../src/engine/relmap.js";

test("validate: 기록하지 않을 이름은 인물 말고 관계·감정·장면 who·사실에서도 빠진다", () => {
  const obj = {
    people: [{ name: "Satoru Gojo", act: "웃었다" }, { name: "나오야", act: "노려봤다" }],
    scene: { sum: "둘이 만났다", facts: ["satoru gojo가 왔다", "나오야가 화났다"], who: ["Satoru Gojo", "나오야"] },
    emo: [{ from: "Satoru Gojo", to: "나오야", why: "경쟁", tags: {} }, { from: "나오야", to: "{{user}}", why: "앙심", tags: {} }],
    rom: [{ kind: "flirt", a: "나오야", b: "satorugojo" }],
  };
  const r = validate(obj, { ignore: ["Satoru Gojo"] });
  assert.deepEqual(r.people.map((p) => p.name), ["나오야"]);
  assert.deepEqual(r.scene.who, ["나오야"]);
  assert.deepEqual(r.scene.facts, ["나오야가 화났다"]);
  assert.ok(!JSON.stringify(r.emo).includes("Satoru"));
  assert.ok(!JSON.stringify(r.rom).toLowerCase().includes("satoru"));
});

test("buildRelMap: ignore에 든 이름은 예전 기록이 있어도 점으로 안 그린다", () => {
  const rec = { at: 1, src: "a" };
  const folder = { people: { a: { name: "Satoru Gojo", records: [rec] }, b: { name: "나오야", records: [rec] } }, scenes: [{ at: 1, who: ["Satoru Gojo", "나오야"] }] };
  const names = (m) => m.nodes.map((n) => n.name);
  assert.ok(names(buildRelMap(folder)).includes("Satoru Gojo"));
  assert.ok(!names(buildRelMap(folder, { ignore: ["satoru gojo"] })).includes("Satoru Gojo"));
});
