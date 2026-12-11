import test from "node:test";
import assert from "node:assert/strict";
import { createDoctorExtra } from "../src/data/runedoctorextra.js";
test("#153 루네 요약에 인물 위키 켜짐·자동 기록 상태가 들어간다", async () => {
  const api = { getCurrentCharacterIndex: async () => -1, getCurrentChatIndex: async () => -1, pluginStorage: { getItem: async () => null } };
  const run = async (settings) => (await createDoctorExtra(api, { store: { getIndex: async () => ({ settings: {}, pot: { settings: { schemaVersion: 4, settings } } }) } }, null).get()).other.join("\n");
  assert.match(await run({ enabled: false }), /인물 위키: 꺼짐/);
  assert.match(await run({ enabled: true, autoWriterEnabled: false, trackedCharactersByScope: { a: ["x"] } }), /인물 위키: 켜짐 · 자동 기록 꺼짐\(추적 인물을 고른 채팅 1개만\)/);
});
