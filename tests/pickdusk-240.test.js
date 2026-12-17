import { test } from "node:test";
import assert from "node:assert/strict";
import { pickForDusk, setRisuSlotSource } from "../src/data/modelhub.js";

const api = () => { const st = new Map(); return { pluginStorage: { getItem: async (k) => st.get(k) ?? null, setItem: async (k, v) => { st.set(k, v); }, removeItem: async (k) => { st.delete(k); } } }; };

test("#240 루네 'Dusk 설정': 리스 보조 모델이면 장기기억에서 고른 리스 모델 칸을 따른다", async () => {
  setRisuSlotSource(async () => "memory");
  assert.deepEqual(await pickForDusk(api(), "director"), { mode: "memory", explicit: true });
  setRisuSlotSource(async () => "otherAx");
  assert.deepEqual(await pickForDusk(api(), "director"), { mode: "otherAx" });
  setRisuSlotSource(async () => "submodel");
  assert.equal(await pickForDusk(api(), "director"), null, "보조 모델이면 예전처럼");
  setRisuSlotSource(null);
});
