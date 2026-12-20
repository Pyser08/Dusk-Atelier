// 12-19 신고 #291: 저장소·리스 호출이 끝나지 않아도 본 요청이 막히지 않는다
import test from "node:test";
import assert from "node:assert/strict";
import { createMemoryInjector } from "../src/data/memoryinject.js";
import { createMemoryStore } from "../src/data/memorystore.js";
import { createMemoryStoreV3 } from "../src/data/memorystore3.js";

// 코드의 타이머는 unref라 시험 중엔 이벤트 루프를 붙잡아 둔다
const hold = () => { const t = setInterval(() => {}, 1000); return () => clearInterval(t); };

test("기억 넣기 훅이 상한을 넘기면 받은 요청을 그대로 돌려준다", async () => {
  const kv = new Map();
  const api = { getDatabase: async () => ({ plugins: [] }), requestPluginPermission: async () => true, getFetchLogs: async () => [], pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => void kv.set(k, v), removeItem: async (k) => void kv.delete(k) },
    getCurrentCharacterIndex: () => new Promise(() => {}), getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => null, getChatFromIndex: async () => null, addRisuReplacer: async () => {} };
  const inj = createMemoryInjector(api, { store: createMemoryStore(api), composeWait: 20, hookWait: 50, log: () => {} });
  const req = [{ role: "system", content: "PRESET" }, { role: "user", content: "안녕" }];
  const done = hold(), t0 = Date.now(), out = await inj.beforeRequest(req, "model"); done();
  assert.equal(out, req);
  assert.ok(Date.now() - t0 < 2000);
});

test("저장소 쓰기가 답하지 않아도 직렬 줄이 풀린다", async () => {
  const kv = new Map(); let hang = true;
  const ps = { getItem: async (k) => kv.get(k) ?? null, setItem: (k, v) => (hang ? new Promise(() => {}) : (kv.set(k, v), Promise.resolve())), removeItem: async (k) => void kv.delete(k) };
  const timers = { setTimeout: (f, ms) => setTimeout(f, ms >= 30000 ? 20 : ms), clearTimeout };
  const s = createMemoryStoreV3({ pluginStorage: ps }, { storage: ps, timers });
  const done = hold();
  await assert.rejects(s.deleteBot("x"), /답하지 않았어요/);
  hang = false;
  await s.deleteBot("x");   // 다음 쓰기는 정상
  done();
  assert.ok(kv.has("dusk.mem.v3.index"));
});
