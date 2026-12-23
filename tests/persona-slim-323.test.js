// 신고 #323-0: 페르소나 모듈을 봇에 넣을 때 다른 채팅의 글을 뺀 얇은 사본을 저장해 대화·로어북·노트·변수가 지워지던 것
import test from "node:test";
import assert from "node:assert/strict";
import { syncPersonaModules, resetPersonaSyncCache } from "../src/data/persona.js";
import { dropNowReads, readCharNow } from "../src/data/apiread.js";
import { createDbWriteGuard } from "../src/data/dbwrite.js";

const chat = (id) => ({ id, name: id, message: Array.from({ length: 20 }, (_, i) => ({ role: i % 2 ? "char" : "user", data: `${id}-${i}`, chatId: `${id}-${i}` })), note: `노트 ${id}`, localLore: [{ key: id }], scriptstate: { $hp: id } });
function host() {
  const store = new Map([["rbm:persona:v1", JSON.stringify({ map: { p1: ["m1"] }, injectedIndex: {}, chatInjected: {} })]]);
  const db = { personas: [{ id: "p1", name: "나" }], selectedPersona: 0, bots: [{ chaId: "c1", name: "봇", chatPage: 1, modules: ["old"], chats: [chat("a"), chat("b"), chat("c")] }] };
  const api = {
    pluginStorage: { getItem: async (k) => store.get(k) ?? null, setItem: async (k, v) => void store.set(k, v) },
    getDatabase: async () => structuredClone({ personas: db.personas, selectedPersona: 0 }), setDatabaseLite: async () => {},
    getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 1,
    getCharacterFromIndex: async (i) => structuredClone(db.bots[i]), setCharacterToIndex: async (i, c) => { db.bots[i] = structuredClone(c); },
    getChatFromIndex: async (i, t) => structuredClone(db.bots[i].chats[t]), setChatToIndex: async (i, t, c) => { db.bots[i].chats[t] = structuredClone(c); },
  };
  return { api, db };
}

test("#323-0 페르소나 모듈을 넣어도 다른 채팅의 글·로어북·노트·변수가 그대로다", async () => {
  resetPersonaSyncCache(); dropNowReads();
  const { api, db } = host(), before = structuredClone(db.bots[0].chats);
  const r = await syncPersonaModules(api);
  assert.equal(r.changed, true);
  assert.deepEqual(db.bots[0].modules, ["old", "m1"]);
  assert.deepEqual(db.bots[0].chats, before);
});

test("#323-0 저장 직전에 다시 읽어, 그 사이 온 말과 모듈을 덮지 않는다", async () => {
  resetPersonaSyncCache(); dropNowReads();
  const { api, db } = host(); await readCharNow(api, 0);
  db.bots[0].chats[1].message.push({ role: "char", data: "새 답", chatId: "new" }); db.bots[0].modules.push("other");
  await syncPersonaModules(api);
  assert.equal(db.bots[0].chats[1].message.at(-1).data, "새 답");
  assert.deepEqual(db.bots[0].modules, ["old", "other", "m1"]);
});

test("#323-0 저장하려는 자리에 다른 봇이 와 있으면 쓰지 않는다", async () => {
  resetPersonaSyncCache(); dropNowReads();
  const { api, db } = host(); await readCharNow(api, 0);
  db.bots[0] = { ...db.bots[0], chaId: "c2", modules: [] };
  await syncPersonaModules(api);
  assert.deepEqual(db.bots[0].modules, []);
});

test("#323-0 얇은 사본은 어느 쓰기로도 저장되지 않는다", async () => {
  const { api, db } = host(), g = createDbWriteGuard(api, { log: () => {} }), before = structuredClone(db.bots[0]);
  dropNowReads(); const thin = await readCharNow(api, 0);
  assert.equal(thin.chats[0].slim, true);
  await assert.rejects(g.wrapWrite("setCharacterToIndex", api.setCharacterToIndex)(0, thin), /저장하지 않았어요/);
  await assert.rejects(g.wrapWrite("setChatToIndex", api.setChatToIndex)(0, 0, thin.chats[0]), /저장하지 않았어요/);
  await assert.rejects(g.wrapWrite("setDatabase", async () => { db.bots = []; })({ characters: [thin] }), /저장하지 않았어요/);
  assert.deepEqual(db.bots[0], before);
  await g.wrapWrite("setCharacterToIndex", api.setCharacterToIndex)(0, { ...before, name: "새 이름" });
  assert.equal(db.bots[0].name, "새 이름");
});
