import test from "node:test";
import assert from "node:assert/strict";
import { findSplits, mergeSplits, noteCandidates, candidateList, resolveCandidate, droppedInfo, healthOf } from "../src/engine/memcare.js";
import { searchMemory, askMessages, runeLore } from "../src/engine/runeask.js";
import { createDuskBridge } from "../src/data/duskbridge.js";

test("갈라진 기록: {{user}}/유저 이름 감정은 최근 값으로 합치고 직접 정한 호칭은 남긴다", () => {
  const f = { emo: { a: { from: "리나", to: "{{user}}", tags: { affection: 10 }, log: [{ t: { affection: 10 }, at_ms: 2 }] }, b: { from: "리나", to: "준호", tags: { affection: 3, attraction: 0 }, log: [{ t: { affection: 3, attraction: 0 }, at_ms: 1 }] } },
    talk: { x: { from: "리나", to: "준호", call: "준호야", at_ms: 5 }, y: { from: "리나", to: "{{user}}", call: "오빠", lock: true, at_ms: 1 } } };
  const s = findSplits(f, { userNames: ["준호"] });
  assert.equal(s.length, 2);
  assert.equal(mergeSplits(f, s), 2);
  assert.deepEqual(Object.keys(f.emo), ["a"]); assert.equal(f.emo.a.tags.affection, 10); assert.equal(f.emo.a.tags.attraction, 0);
  assert.equal(Object.values(f.talk)[0].call, "오빠");
});
test("NPC 후보: 횟수를 세고 5번째에 제안, 무시하면 더 안 셈", () => {
  const f = {}; let ripe = [];
  for (let i = 0; i < 5; i++) ripe = noteCandidates(f, droppedInfo({ documents: [{ operation: "create", type: "Character", title: "카이", entries: [{ text: "카이가 칼을 뽑았다" }] }] }, ["카이"]));
  assert.deepEqual(ripe, ["카이"]); assert.equal(candidateList(f)[0].n, 5); assert.equal(candidateList(f)[0].quote, "카이가 칼을 뽑았다");
  resolveCandidate(f, "카이", "ignore"); noteCandidates(f, [{ title: "카이" }]);
  assert.equal(candidateList(f, { withIgnored: true })[0].n, 5); assert.equal(candidateList(f).length, 0);
  assert.equal(healthOf(f).items.find((x) => x.key === "cand").n, 0);
});
test("기억 묻기: 낱말로 기록을 찾고 루네 로어북을 넣는다", () => {
  const f = { people: { a: { name: "리나", records: [{ id: "r1", act: "리나가 {{user}}와 처음 말다툼을 했다" }, { id: "r2", act: "리나가 빵을 샀다" }] } } };
  const hits = searchMemory(f, "리나랑 말다툼 언제야");
  assert.equal(hits[0].id, "r1");
  const m = askMessages({ question: "리나랑 말다툼 언제야", hits });
  assert.match(m[0].content, /루네/); assert.match(m[0].content, /기억 조각/); assert.match(m.at(-1).content, /말다툼/);
  assert.doesNotMatch(runeLore("안녕"), /버그 신고/);
});
test("브리지: 애드온이 메서드를 붙이고 떼면 목록에 반영", () => {
  const store = new Map(), api = { pluginStorage: { getItem: async (k) => store.get(k) ?? null, setItem: async (k, v) => { store.set(k, v); }, keys: async () => [...store.keys()] } };
  const b = createDuskBridge(api, { version: "t" });
  const off = b.addMethod("memory.test", { kind: "read", desc: "x", run: () => 1 });
  assert.ok(b.methods().some((m) => m.name === "memory.test"));
  assert.throws(() => b.addMethod("dusk.info", { kind: "read", run: () => 1 }));
  off(); assert.ok(!b.methods().some((m) => m.name === "memory.test"));
});
