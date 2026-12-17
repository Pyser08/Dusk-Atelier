import test from "node:test";
import assert from "node:assert/strict";
import { createGaugeService } from "../src/data/gauge.js";

test("12-17 OOM: 지금 채팅을 알면 게이지 표시는 그 채팅 폴더만 읽는다(다른 채팅 폴더는 안 읽음)", async () => {
  const read = [];
  const idx = { gauges: { c1: { defs: [{ id: "g", name: "호감" }], chats: { t1: 1, t2: 1, t3: 1 } } } };
  const store = { peekIndex: async () => idx, getIndex: async () => idx, peekFolder: async (a, b) => { read.push(b); return { gauge: { log: [] } }; }, getFolder: async () => ({}) };
  const g = createGaugeService({ pluginStorage: { getItem: async () => null, setItem: async () => {} } }, { store, current: async () => ({ chaId: "c1", chatId: "t1" }) });
  for (let i = 0; i < 20; i++) assert.equal(await g.onDisplay("메시지 " + i + " 아주 긴 본문 글이에요"), "메시지 " + i + " 아주 긴 본문 글이에요");
  await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual([...new Set(read)], ["t1"]);
  assert.equal(read.length, 1, "한 번만 읽음");
});
