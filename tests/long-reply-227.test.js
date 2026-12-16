// 12-16 신고 #227: 앞 내 말이 붙은 평소 자동 기록에서 AI 응답이 3,000자에서 잘려 뒤쪽 사건이 기록되지 않았다
import test from "node:test";
import assert from "node:assert/strict";
import { createMemoryStoreV3 } from "../src/data/memorystore3.js";
import { createMemoryRunner } from "../src/data/memoryrunner.js";
import { gradeResponse } from "../src/engine/memorygrade.js";

test("긴 응답 뒤쪽 사건까지 분석 모델에 간다(조각으로 나눠)", async () => {
  const m = new Map(), body = "평범한 하루가 이어졌다. 미나는 창밖을 보았다.\n".repeat(400) + "마지막에 하루가 미나에게 반지를 건넸다.";
  const chat = { id: "t1", name: "채팅1", message: [{ role: "user", data: "오늘 뭐 했어?" }, { role: "char", data: body, chatId: "m1" }] }, character = { chaId: "c1", name: "봇", chats: [chat] };
  const api = { pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } },
    getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => character, getChatFromIndex: async () => chat, addRisuScriptHandler: async () => {}, hooks: {} };
  const store = createMemoryStoreV3(api); await store.updateIndex((i) => { i.settings.staged = false; });
  const seen = [];
  const call = async (msgs) => { const p = JSON.parse(msgs.at(-1).content); seen.push(String(p.newest?.text ?? "")); return JSON.stringify({ people: [{ name: "미나", act: "창밖을 봄", p: 1, s: 1, r: 1 }], scene: null }); };
  const runner = createMemoryRunner(api, { store, call, notify: () => {} });
  await runner.analyzeAt(0, 0, [1], { manual: true });
  assert.ok(body.length > 6000 && seen.length >= 2, `조각마다 호출(${seen.length}, ${seen.map((t) => t.length)})`);
  assert.ok(seen.some((t) => t.includes("반지를 건넸다")), "3,000자 뒤 사건도 읽는다");
});
test("조각 수만큼 한 응답 기록 상한이 늘어난다(최대 3배)", () => {
  const e = Array.from({ length: 20 }, (_, i) => ({ name: "인물" + (i % 4), act: "행동 " + i, p: 2, s: 2, r: 2 }));
  const one = gradeResponse(e).length, three = gradeResponse(e, { parts: 3 }).length, ten = gradeResponse(e, { parts: 10 }).length;
  assert.ok(three > one && ten === three, `${one} → ${three} / ${ten}`);
});

test("자동 기록이 놓친 바로 앞 응답을 채운다(최근 몇 턴, 한 번에 2개까지)", async () => {
  const m = new Map(), message = [];
  for (let k = 0; k < 5; k++) { message.push({ role: "user", data: "말 " + k }); message.push({ role: "char", data: `응답 ${k}: 미나가 ${k}번째로 웃었다. `.repeat(8), chatId: "m" + k }); }
  const chat = { id: "t1", name: "채팅1", message }, character = { chaId: "c1", name: "봇", chats: [chat] };
  const api = { pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } },
    getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => character, getChatFromIndex: async () => chat, addRisuScriptHandler: async () => {}, hooks: {} };
  const store = createMemoryStoreV3(api); await store.updateIndex((i) => { i.settings.staged = false; i.settings.confirm = "now"; i.settings.recordWhen = "now"; });
  const asked = [];
  const call = async (msgs) => { const p = JSON.parse(msgs.at(-1).content); asked.push(p.newest?.index); return JSON.stringify({ people: [{ name: "미나", act: "웃음 " + p.newest?.index, p: 1, s: 1, r: 1 }], scene: null }); };
  const runner = createMemoryRunner(api, { store, call, notify: () => {} });
  await runner.analyzeAt(0, 0, [1], {});            // 0번 응답만 기록됨 → 3·5·7이 빠짐
  asked.length = 0;
  await runner.tick();
  assert.deepEqual(asked, [9, 5, 7], `최신(9) 다음 놓친 것 중 가장 최근 2개: ${asked}`);
});
