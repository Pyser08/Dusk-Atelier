// 12-18 설정값만 초기화: 설정 키만 지우고 데이터 키는 남긴다
import test from "node:test";
import assert from "node:assert/strict";
import { resetSettingsOnly, RESET_KEYS } from "../src/data/settingsreset.js";
import { DEFAULT_SETTINGS } from "../src/data/memorystore.js";

test("설정 키·장기기억 설정만 기본으로, 기억 데이터·API 키는 남긴다", async () => {
  const st = new Map([["dusk.ui.fabPos", "1,2"], ["rbm:ui:v1", '{"theme":"x"}'], ["dusk.models.v1", "KEY"], ["dusk.mem.v3.index", "DATA"], ["risupot.settings", "S"]]);
  const api = { pluginStorage: { getItem: async (k) => st.get(k) ?? null, setItem: async (k, v) => st.set(k, v), removeItem: async (k) => st.delete(k) } };
  const idx = { settings: { autoRecord: false, inject: { on: false } }, bots: { b: { on: true, ignore: ["A"] } }, folders: { f: 1 } };
  const memory = { store: { updateIndex: async (fn) => fn(idx) } };
  const r = await resetSettingsOnly(api, memory);
  assert.equal(r.keys, RESET_KEYS.length); assert.ok(!st.has("dusk.ui.fabPos") && !st.has("rbm:ui:v1"));
  assert.equal(st.get("dusk.models.v1"), "KEY"); assert.equal(st.get("dusk.mem.v3.index"), "DATA"); assert.equal(st.get("risupot.settings"), "S");
  assert.deepEqual(idx.settings, structuredClone(DEFAULT_SETTINGS)); assert.deepEqual(idx.bots.b.ignore, ["A"]); assert.deepEqual(idx.folders, { f: 1 });
});
