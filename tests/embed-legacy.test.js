import test from "node:test";
import assert from "node:assert/strict";
import { createEmbedder } from "../src/data/embed.js";
import { buildChunks } from "../src/engine/rawrecall.js";
test("이름 통일로 글이 바뀌어도 예전 벡터가 있으면 새 벡터가 생길 때까지 그것을 쓴다", async () => {
  const kv = new Map(), local = { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { kv.set(k, v); }, removeItem: async (k) => { kv.delete(k); }, keys: async () => [...kv.keys()] };
  let calls = [], block = false;
  const api = { getLocalPluginStorage: async () => local, safeLocalStorage: local, nativeFetch: async (_u, o) => { const b = JSON.parse(o.body), inp = b.input ?? b.inputs; calls.push({ type: b.input_type, inp });
    if (block && b.input_type === "document") return new Promise(() => {});
    return { ok: true, status: 200, json: async () => ({ data: inp.map((t, i) => ({ index: i, embedding: Array.from({ length: 64 }, (_, k) => 1 + ((String(t).length + k) % 7)) })) }), text: async () => "" }; } };
  const E = createEmbedder(api, { log: () => {} }); await E.save({ on: true, key: "k", timeoutMs: 3000 });
  const m = [{ text: "어제 산책했어", who: "{{user}}", mi: 0 }];
  assert.equal((await E.rawScores("f", buildChunks(m), "산책", { budgetMs: 3000 }))?.size, 1);
  block = true;
  const named = buildChunks(m, () => "", { userName: "유리아" });
  assert.equal((await E.rawScores("f", named, "산책", { budgetMs: 50 }))?.size, 1, "새 벡터를 기다리는 동안 예전 벡터로 점수를 낸다");
});
