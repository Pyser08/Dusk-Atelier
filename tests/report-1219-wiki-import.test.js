// 12-19 '열린 채팅 내보내기 → 불러오기 뒤 인물 위키가 텅 빔' 신고: 같은 자리로 불러와도 위키 범위를 폴더 키에 맞춘다
import test from "node:test";
import assert from "node:assert/strict";
import { createMemoryStoreV3 } from "../src/data/memorystore3.js";
import { applyMemoryFile } from "../src/data/memoryfile.js";

const memStore = () => { const m = new Map(); return { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } }; };

test("같은 자리로 불러와도 위키 범위가 폴더의 봇·채팅에 맞춰진다", async () => {
  const ps = memStore(), api = { pluginStorage: ps };
  const s = createMemoryStoreV3(api, { storage: ps });
  const wiki = { revision: 3, scope: { characterId: "bot", chatKey: "OLD", characterName: "B", chatName: "x" }, documents: { a: { title: "Alice" } } };
  const file = { kind: "dusk-memory-data", v: 1, bots: {}, folders: [{ v: 3, chaId: "bot", chatId: "c1", people: { a: { name: "Alice", records: [] } }, scenes: [], wiki }] };
  await applyMemoryFile(api, s, file, { erosync: false });
  const f = await s.getFolder("bot", "c1");
  assert.equal(f.wiki.scope.chatKey, "c1");
  assert.equal(f.wiki.scope.characterId, "bot");
  assert.equal(Object.keys(f.wiki.documents).length, 1);
});

test("범위가 이미 맞으면 그대로 둔다", async () => {
  const ps = memStore(), api = { pluginStorage: ps };
  const s = createMemoryStoreV3(api, { storage: ps });
  const wiki = { revision: 1, scope: { characterId: "bot", chatKey: "c1", characterName: "B" }, documents: {} };
  await applyMemoryFile(api, s, { kind: "dusk-memory-data", v: 1, bots: {}, folders: [{ v: 3, chaId: "bot", chatId: "c1", people: {}, scenes: [], wiki }] }, { erosync: false });
  assert.deepEqual((await s.getFolder("bot", "c1")).wiki.scope, wiki.scope);
});
