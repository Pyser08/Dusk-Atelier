import test from "node:test";
import assert from "node:assert/strict";
import { runAI, setCensorFallbackSource } from "../src/engine/runai.js";
import { wikiRisuMode } from "../src/engine/wikimode.js";

const apiOf = (answer) => { const calls = []; return { calls, runLLMModel: async (o) => { calls.push(o.mode + (o.staticModel ? ":" + o.staticModel : "")); return { type: "success", result: answer(o) }; } }; };

test("#252 거절 문장이면 검열 대체 모델로 한 번 더", async () => {
  setCensorFallbackSource(async () => ({ mode: "static", staticModel: "gemma-4" }));
  const api = apiOf((o) => o.staticModel ? "{\"ok\":1}" : "I can't help with that request.");
  assert.equal(await runAI(api, [{ role: "user", content: "x" }], { mode: "submodel", noUserPrompts: true }), "{\"ok\":1}");
  assert.deepEqual(api.calls, ["submodel", "submodel:gemma-4"]);
  setCensorFallbackSource(null);
});
test("#252 설정 없으면 그대로", async () => {
  const api = apiOf(() => "I can't help with that request.");
  assert.match(await runAI(api, [{ role: "user", content: "x" }], { mode: "submodel", noUserPrompts: true }), /can't/);
  assert.equal(api.calls.length, 1);
});
test("#248 리스바드는 메모리 칸 대신 보조 모델", () => {
  assert.equal(wikiRisuMode({ mode: "memory" }, { noMemorySlot: true }), "submodel");
  assert.equal(wikiRisuMode({ mode: "memory" }), "memory");
});
test("#248 runAI도 리스바드면 메모리 칸 안 씀", async () => {
  globalThis.__duskNoMemorySlot = true;
  const api = apiOf(() => "ok");
  await runAI(api, [{ role: "user", content: "x" }], { mode: "memory", noUserPrompts: true });
  delete globalThis.__duskNoMemorySlot;
  assert.deepEqual(api.calls, ["submodel"]);
});
