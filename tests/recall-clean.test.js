import test from "node:test";
import assert from "node:assert/strict";
import { cleanForRecall, cleanForMemory } from "../src/engine/cleantext.js";
import { applyRegex } from "../src/engine/regexprep.js";
import { createMemoryInjector } from "../src/data/memoryinject.js";
import { createMemoryStore } from "../src/data/memorystore.js";

const deco = (n) => `민지가 ${n}번째 사과를 건넸다.\n<AOS>\n1. 고르지않은행동${n}을 한다.\n</AOS>\n<tip>\n조언글${n}\n</tip>\n<!-- STATE_START {"pressure":${n}} STATE_END -->\n[장식${n}]`;

test("회상용 정리: 고르지 않은 선택지·HTML 주석·팁은 빼고 이야기는 남긴다", () => {
  const t = cleanForRecall(deco(3));
  assert.match(t, /민지가 3번째 사과/);
  assert.doesNotMatch(t, /고르지않은행동|조언글|STATE_/);
  assert.match(t, /장식3/);
});
test("회상용 정리: 닫히지 않은 주석·선택지, 낱말로 쓴 꺾쇠는 글을 지우지 않는다", () => {
  for (const s of ["앞 <!-- 닫히지 않음 그리고 이야기", "앞 <AOS> 닫히지 않은 이야기", "그는 <tip top> 간판과 a < b 를 봤다"]) assert.equal(cleanForRecall(s), cleanForMemory(s));
});
test("회상용 정리: 유저 글의 선택지 모양 태그는 건드리지 않는다", () => {
  assert.match(cleanForRecall("<tip>내가 쓴 말</tip>", { user: true }), /내가 쓴 말/);
});
test("원문 대조에 쓰는 cleanForMemory는 그대로(바뀌면 쌓인 기억이 끊긴다)", () => {
  assert.match(cleanForMemory(deco(1)), /고르지않은행동1[\s\S]*STATE_START/);
});

async function recall({ prep = null } = {}) {
  const msgs = []; for (let i = 0; i < 40; i++) msgs.push({ role: i % 2 ? "char" : "user", data: i % 2 ? deco(i) : `별일 없는 말 ${i}` });
  msgs.push({ role: "user", data: "민지가 준 사과 이야기 기억나? 고르지않은행동 조언글" });
  const m = new Map(), chat = { id: "t", message: msgs }; let seen = [];
  const api = { getDatabase: async () => ({ username: "유리아", personas: [{ name: "유리아" }] }), pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } },
    getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => ({ chaId: "c", name: "봇" }), getChatFromIndex: async () => chat };
  const store = createMemoryStore(api);
  await store.updateFolder("c", "t", (f) => { f.cursor = { at: 39 }; f.scenes.push({ id: "s", at: 2, sum: "장면", facts: [], who: [], when: "2023-05-01" }); });
  const inj = createMemoryInjector(api, { store, prep, embedder: { cfg: () => ({}), scores: async () => null, rawScores: async (_f, items) => { seen = items; return null; } } });
  const c = await inj.compose({ character: { chaId: "c", name: "봇" }, chat }, { mark: false });
  return { text: c.text, seen: seen.map((x) => x.t).join("\n"), all: msgs };
}
test("원문 회상에는 안 고른 선택지·주석·팁이 안 들어간다(임베딩에도 안 보낸다)", async () => {
  const r = await recall();
  assert.match(r.seen, /번째 사과/);
  for (const t of [r.seen, r.text]) assert.doesNotMatch(t, /- .*고르지않은행동|고르지않은행동\d|조언글\d|STATE_/);
  assert.match(r.all[1].data, /고르지않은행동1/, "원본 채팅은 그대로");
});
test("원문 회상도 사용자 정규식을 거친다", async () => {
  const prep = { apply: applyRegex, entriesFor: async () => [{ in: "\\[장식\\d+\\]", out: "", flag: "g" }] };
  const r = await recall({ prep });
  assert.match(r.seen, /번째 사과/); assert.doesNotMatch(r.seen, /장식\d/);
});
