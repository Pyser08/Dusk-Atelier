// 12-16 신고: 타카나시 호시노가 한 일이 호시노 유이 기록으로 들어감('호시노'가 유이 별칭으로 굳음)
import test from "node:test";
import assert from "node:assert/strict";
import { applyAnalysis, knownPeople } from "../src/engine/memoryapply.js";

const folder = () => ({ v: 3, people: {
  호시노유이: { name: "호시노 유이", aliases: ["호시노"], records: [{ id: "a", act: "인사", at: 0, h: "x" }] },
  타카나시호시노: { name: "타카나시 호시노", aliases: [], records: [{ id: "b", act: "낮잠", at: 1, h: "z" }] } }, scenes: [], emo: {}, open: [], rels: {} });
const acts = (f, k) => f.people[k].records.map((r) => r.act);

test("'호시노'는 이름이 호시노인 사람(타카나시 호시노)에게, 예전에 유이에게 붙은 별칭은 무시", () => {
  const f = folder();
  applyAnalysis(f, { people: [{ name: "호시노", act: "호시노가 하품했다", g: "B", p: 2 }] }, { at: 3, h: "w" });
  assert.deepEqual(acts(f, "호시노유이"), ["인사"]);
  assert.ok(acts(f, "타카나시호시노").includes("호시노가 하품했다"));
});
test("'유이'는 그대로 호시노 유이 · 전체 이름은 그대로", () => {
  const f = folder();
  applyAnalysis(f, { people: [{ name: "유이", act: "유이가 웃었다", g: "B", p: 2 }, { name: "호시노 유이", act: "책을 폈다", g: "B", p: 2 }] }, { at: 3, h: "w" });
  assert.deepEqual(acts(f, "호시노유이").slice(1).sort(), ["유이가 웃었다", "책을 폈다"].sort());
});
test("분석 AI에 넘기는 인물 목록에서 겹치는 별칭은 뺀다", () => {
  const k = knownPeople(folder());
  assert.deepEqual(k.find((p) => p.name === "호시노 유이").aliases, []);
});
