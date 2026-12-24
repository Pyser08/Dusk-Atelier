import test from "node:test";
import assert from "node:assert/strict";
import { readCharNow, dropNowReads } from "../src/data/apiread.js";
import { currentChat } from "../src/data/memoryswitches.js";
import { bumpCacheGen } from "../src/data/dbcache.js";

const mk = () => { const api = { n: 0, ci: 0, ti: 0, getCharacterFromIndex: async (i) => { api.n++; return { chaId: "c" + i, name: "봇", chats: [{ id: "t0", name: "채팅" }, { id: "t1" }] }; }, getCurrentCharacterIndex: async () => api.ci, getCurrentChatIndex: async () => api.ti }; return api; };

test("한 턴 공유 읽기: 1.5초 안의 같은 봇 읽기는 한 번, 다른 봇·시간 지나면 새로", async (t) => {
  dropNowReads(); const api = mk();
  await Promise.all([readCharNow(api, 0), readCharNow(api, 0), readCharNow(api, 0)]); assert.equal(api.n, 1);
  await readCharNow(api, 1); assert.equal(api.n, 2);
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() + 2000 });
  await readCharNow(api, 0); assert.equal(api.n, 3);
  t.mock.timers.reset();
});
test("한 턴 공유 읽기: Dusk가 쓰면 버린다", async () => {
  dropNowReads(); const api = mk();
  await readCharNow(api, 0); bumpCacheGen(); await readCharNow(api, 0);
  assert.equal(api.n, 2);
});
test("지금 채팅: 같은 번호면 다시 읽지 않고, 채팅을 바꾸면 바로 새로", async () => {
  const api = mk();
  const a = await currentChat(api), b = await currentChat(api);
  assert.equal(api.n, 1); assert.equal(a.chatId, b.chatId);
  api.ti = 1; const c = await currentChat(api); assert.equal(api.n, 1, "다른 채팅의 이름표도 이미 읽은 봇에 있다(#320-19)"); assert.notEqual(c.chatId, a.chatId);
});
