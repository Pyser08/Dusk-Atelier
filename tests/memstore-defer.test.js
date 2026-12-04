import test from "node:test";
import assert from "node:assert/strict";
import { createMemoryStoreV3, INDEX_KEY, FOLDER_PREFIX } from "../src/data/memorystore3.js";

// 점검 보고(#83) 2-1: 한 턴에 updateFolder가 여러 번 불려도 폴더·인덱스는 키마다 한 번만 쓴다
test("deferMs: 여러 updateFolder를 모아 키마다 한 번 쓰고, 모이는 동안 읽기는 모인 값을 본다", async () => {
  const kv = new Map(), writes = [];
  const storage = { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { writes.push(k); kv.set(k, v); }, removeItem: async (k) => { kv.delete(k); } };
  let fire = null;
  const timers = { setTimeout: (f) => { fire = f; return 1; }, clearTimeout: () => { fire = null; } };
  const st = createMemoryStoreV3({ pluginStorage: storage }, { storage, deferMs: 400, timers });
  for (let i = 0; i < 8; i++) await st.updateFolder("c", "t", (f) => { f.extra = { ...(f.extra ?? {}), n: i }; });
  assert.equal(writes.length, 0);
  assert.equal((await st.getFolder("c", "t")).extra.n, 7);
  assert.equal((await st.peekFolder("c", "t")).extra.n, 7);
  await st.flush();
  assert.equal(writes.filter((k) => k.startsWith(FOLDER_PREFIX)).length, 1);
  assert.equal(writes.filter((k) => k === INDEX_KEY).length, 1);
  assert.equal(writes.at(-1), INDEX_KEY, "인덱스는 마지막에");
  assert.equal(JSON.parse(kv.get(writes[0])).extra.n, 7);
  assert.equal(fire === null || typeof fire === "function", true);
});
test("deferMs: 쓰기 실패는 다음 update에서 알린다", async () => {
  let fail = true;
  const kv = new Map(), storage = { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { if (fail) return false; kv.set(k, v); }, removeItem: async () => {} };
  const st = createMemoryStoreV3({ pluginStorage: storage }, { storage, deferMs: 400, timers: { setTimeout: () => 1, clearTimeout: () => {} } });
  await st.updateFolder("c", "t", (f) => { f.extra = { a: 1 }; });
  await st.flush();
  await assert.rejects(st.updateFolder("c", "t", () => {}), /저장소에 쓰지 못했어요/);
  fail = false; await st.flush();
  assert.equal(JSON.parse(kv.get(FOLDER_PREFIX + [...kv.keys()].find((k) => k.startsWith(FOLDER_PREFIX)).slice(FOLDER_PREFIX.length))).extra.a, 1);
});
