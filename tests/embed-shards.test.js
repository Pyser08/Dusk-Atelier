import test from "node:test";
import assert from "node:assert/strict";
import { createEmbedder } from "../src/data/embed.js";
import { pack } from "../src/engine/embed.js";
import { hashText } from "../src/engine/chattext.js";

// 신고 #50 B2: 캐시를 한 덩어리(10MB)로 쓰고, 묶음 하나만 실패해도 받은 벡터를 다 버렸다
const P = "dusk.embed.vec.v1.";
function mkApi({ failAt = -1 } = {}) {
  const store = {}, writes = [], sent = []; let n = 0;
  const api = { safeLocalStorage: { getItem: async (k) => store[k] ?? null, setItem: async (k, v) => { writes.push([k, String(v).length]); store[k] = v; }, removeItem: async (k) => { delete store[k]; } },
    nativeFetch: async (u, o) => { const inp = JSON.parse(o.body).input; const i = n++; sent.push(inp.length); if (i === failAt) throw new Error("timeout"); return { ok: true, json: async () => ({ data: inp.map((t, j) => ({ index: j, embedding: [1, j % 3, 0, 0] })) }) }; } };
  return { api, store, writes, sent };
}
const items = (n) => Array.from({ length: n }, (_, i) => { const t = `원문 조각 ${i} 번 글입니다`; return { id: "r" + i, h: hashText(t), t }; });
const flush = () => new Promise((r) => setTimeout(r, 1700));

test("#50 B2: 뒤 묶음이 실패해도 앞 묶음 벡터는 남는다", async () => {
  const { api } = mkApi({ failAt: 2 });   // 0: query, 1: 첫 묶음, 2: 둘째 묶음 실패
  const E = createEmbedder(api, { log() {} }); await E.save({ on: true, url: "https://a.com/v1", model: "m", key: "K" });
  const m = await E.rawScores("f", items(64), "질문");
  assert.ok(m && m.size >= 32, `size ${m?.size}`);
});

test("#50 B2: 저장은 조각으로 나누고, 한 번에 쓰는 양이 작다", async () => {
  const { api, store, writes } = mkApi();
  const E = createEmbedder(api, { log() {} }); await E.save({ on: true, url: "https://a.com/v1", model: "m", key: "K" });
  await E.rawScores("f", items(200), "질문"); await flush();
  assert.equal(store[P + "f"], undefined, "한 덩어리 키 안 씀");
  const shard = writes.filter(([k]) => k.startsWith(P + "f."));
  assert.ok(shard.length > 10);
  const E2 = createEmbedder(api, { log() {} }); await E2.load();
  const before = mkApi().sent.length; const m = await E2.rawScores("f", items(200), "질문");
  assert.equal(m.size, 200, "다시 열어도 벡터를 읽는다");
});

test("#50 B2: 예전 한 덩어리 캐시는 조각으로 옮기고 지운다", async () => {
  const { api, store, sent } = mkApi();
  const it = items(40), v = {}; for (const x of it) v[x.h] = pack([1, 0, 0, 0]);
  store[P + "f"] = JSON.stringify({ model: "m", v });
  const E = createEmbedder(api, { log() {} }); await E.save({ on: true, url: "https://a.com/v1", model: "m", key: "K" });
  const m = await E.rawScores("f", it, "질문"); await flush();
  assert.equal(m.size, 40); assert.equal(sent.reduce((a, b) => a + b, 0), 1, "질문만 임베딩");
  assert.ok(!store[P + "f"], "예전 키 지움");
});

test("#50 B2: 지우기는 조각까지 지운다", async () => {
  const { api, store } = mkApi();
  const E = createEmbedder(api, { log() {} }); await E.save({ on: true, url: "https://a.com/v1", model: "m", key: "K" });
  await E.rawScores("f", items(50), "질문"); await flush();
  api.safeLocalStorage.keys = async () => Object.keys(store);
  await E.clear();
  assert.ok(!Object.keys(store).some((k) => k.startsWith(P)));
});
