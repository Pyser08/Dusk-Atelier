import test from "node:test";
import assert from "node:assert/strict";
import { suspendStealth, resumeStealth, loadStealth, saveStealth } from "../src/data/stealth-apply.js";

function fakeApi() {
  const m = new Map(); const db = { customCSS: "원래", guiHTML: "" };
  return { db, pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); return true; }, removeItem: async (k) => { m.delete(k); } },
    getDatabase: async () => db, setDatabase: async (d) => Object.assign(db, d), setDatabaseLite: async (d) => Object.assign(db, d), getRootDocument: async () => null };
}
test("신고 #94: 끄면 켜기 전 리스 설정으로, 다시 켜면 같은 모양으로", async () => {
  const api = fakeApi();
  const { enableStealth } = await import("../src/data/stealth-apply.js");
  const st0 = await loadStealth(api);
  const on = await enableStealth(api, Object.keys((await import("../src/data/stealth.js")).PRESETS)[0], st0);
  await saveStealth(api, on);
  const themed = JSON.stringify(api.db);
  assert.ok(await suspendStealth(api));
  const st1 = await loadStealth(api);
  assert.equal(st1.active, null); assert.equal(st1.resume, on.active);
  assert.notEqual(JSON.stringify(api.db), themed, "설정이 되돌아감");
  const st2 = await resumeStealth(api);
  assert.equal(st2.active, on.active); assert.equal((await loadStealth(api)).resume, undefined);
  assert.equal(await suspendStealth(fakeApi()), false, "꺼져 있으면 아무것도 안 함");
});
