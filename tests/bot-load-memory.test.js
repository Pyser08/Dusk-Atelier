import test from "node:test";
import assert from "node:assert/strict";
import { loadBot, loadBots, loadChats } from "../src/ui/screens/memory/common.js";
import { slimBot } from "../src/ui/screens/memory/chatload.js";
import { bumpCacheGen } from "../src/data/dbcache.js";

const mk = (n) => ({ chaId: "c" + n, name: "봇" + n, chats: [0, 1].map((i) => ({ id: `c${n}-${i}`, name: "채팅" + i, message: Array.from({ length: 3 + i }, () => ({ data: "본문".repeat(1000) })) })) });
function setup(cur = 2) {
  const list = Array.from({ length: 6 }, (_, i) => mk(i)), n = { all: 0, one: 0, chat: 0 };
  const api = { getDatabase: async (k) => { if (k.includes("characters")) n.all++; return { characters: list, characterOrder: list.map((c) => c.chaId) }; }, getCurrentCharacterIndex: async () => cur, getCurrentChatIndex: async () => 0,
    getCharacterFromIndex: async (i) => { n.one++; return list[i]; }, getChatFromIndex: async (i, t) => { n.chat++; return list[i].chats[t]; } };
  return { ctx: { api, state: {} }, n, list };
}
test("지금 연 봇의 기록 보기는 그 봇만 읽는다(모든 봇을 읽지 않는다)", async () => {
  bumpCacheGen(); const { ctx, n } = setup();
  const bot = await loadBot(ctx, "c2"); assert.equal(bot.index, 2); assert.equal(n.all, 0); assert.equal(n.one, 1);
  await loadBot(ctx, "c2"); assert.equal(n.one, 1, "다시 그릴 때 또 읽지 않는다");
  const chats = await loadChats(ctx, bot); assert.equal(chats[0].chat.message[0].data.length, 2000, "볼 채팅 본문은 읽힌다"); assert.equal(chats[1].count, 4);
});
test("다른 봇은 전체 목록에서 찾고, 없는 봇은 undefined", async () => {
  bumpCacheGen(); const { ctx, n } = setup();
  assert.equal((await loadBot(ctx, "c5")).index, 5); assert.equal(n.all, 1); assert.equal(await loadBot(ctx, "없음"), undefined);
});
test("들고 있는 목록에는 채팅 본문이 없고 원본은 그대로다", async () => {
  bumpCacheGen(); const { ctx, list } = setup();
  const bots = await loadBots(ctx); assert.ok(JSON.stringify(bots).length < 3000); assert.equal(bots[0].character.chats[1].message.length, 4);
  assert.equal(list[0].chats[0].message[0].data.length, 2000); assert.deepEqual(slimBot({ name: "x" }), { name: "x" });
});
test("리스가 바뀌면(쓰기) 봇을 다시 읽는다", async () => {
  bumpCacheGen(); const { ctx, n } = setup(); await loadBot(ctx, "c2"); bumpCacheGen(); await loadBot(ctx, "c2"); assert.equal(n.one, 2);
});
