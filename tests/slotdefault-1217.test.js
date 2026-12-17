import test from "node:test";
import assert from "node:assert/strict";
import { followDefaults, DUSK_FOLLOW } from "../src/engine/defaultfollow.js";
import { DEFAULT_SETTINGS } from "../src/data/memorystore.js";
import { runAI } from "../src/engine/runai.js";

test("12-17 장기기억 기본 칸: 보조 모델로 두던 사람은 메모리 모델로, 다른 칸을 고른 사람은 그대로", () => {
  assert.equal(DEFAULT_SETTINGS.model.mode, "memory");
  const a = { model: { mode: "submodel" } }; followDefaults(a, DEFAULT_SETTINGS, undefined, DUSK_FOLLOW); assert.equal(a.model.mode, "memory");
  const b = { model: { mode: "submodel" } }; followDefaults(b, DEFAULT_SETTINGS, ["inject.targetTokens"], DUSK_FOLLOW); assert.equal(b.model.mode, "memory", "기록이 있어도 예전 기본값이면 따라감");
  for (const m of ["model", "otherAx", "static"]) { const c = { model: { mode: m } }; const ed = followDefaults(c, DEFAULT_SETTINGS, ["inject.targetTokens"], DUSK_FOLLOW); assert.equal(c.model.mode, m, `${m} 지킴`); assert.ok(ed.includes("model.mode")); }
  const d = { model: { mode: "submodel" } }; followDefaults(d, DEFAULT_SETTINGS, ["model.mode"], DUSK_FOLLOW); assert.equal(d.model.mode, "submodel", "직접 보조 모델로 바꾼 사람은 지킴");
});

test("12-17 메모리 칸이 키 오류면 보조 모델로 한 번 더 보내고 알림 훅을 부른다", async () => {
  const modes = [], told = [];
  globalThis.__duskSlotFallback = (m, why) => told.push(m);
  const api = { runLLMModel: async (o) => { modes.push(o.mode); return o.mode === "memory" ? { type: "fail", result: "You didn't provide an API key" } : { type: "success", result: "됨" }; } };
  assert.equal(await runAI(api, [{ role: "user", content: "x" }], { mode: "memory" }), "됨");
  assert.deepEqual(modes, ["memory", "submodel"]); assert.deepEqual(told, ["memory"]);
  modes.length = 0;
  const api2 = { runLLMModel: async (o) => { modes.push(o.mode); return { type: "fail", result: "safety blocked" }; } };
  await assert.rejects(runAI(api2, [{ role: "user", content: "x" }], { mode: "memory" }));
  assert.deepEqual(modes, ["memory"], "키 오류가 아니면 다시 안 보냄");
  delete globalThis.__duskSlotFallback;
});
