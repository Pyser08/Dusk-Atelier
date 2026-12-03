import test from "node:test";
import assert from "node:assert/strict";
import { createPrices, PRICE_KEY, PRICE_URL } from "../src/data/prices.js";
import { RELAY_URL } from "../src/data/safeget.js";
globalThis.fetch = async () => { throw new TypeError("CSP"); };

const LIST = { data: [{ id: "google/gemini-2.5-flash", pricing: { prompt: "0.0000003", completion: "0.0000025", input_cache_read: "0.000000075" } }] };
const mk = (ok = true) => { const store = {}, calls = []; return { store, calls, api: { pluginStorage: { getItem: async (k) => store[k] ?? null, setItem: async (k, v) => { store[k] = v; } },
  nativeFetch: async (u, o) => { calls.push([u, o?.method, o?.body && JSON.parse(o.body).url]); if (!ok) throw new Error("net"); return { ok: true, json: async () => LIST }; } } }; };

test("공개 목록을 (GET 대신 허브 POST로) 받아 저장하고, 하루 동안은 다시 안 받는다", async () => {
  let t = 1000; const { api, store, calls } = mk(), P = createPrices(api, { now: () => t });
  const p = await P.get(); assert.ok(p["google/gemini-2.5-flash"]); assert.deepEqual(calls, [[RELAY_URL, "POST", PRICE_URL]]);
  assert.ok(JSON.parse(store[PRICE_KEY]).p);
  t += 3600e3; await P.get(); assert.equal(calls.length, 1);
  const P2 = createPrices(api, { now: () => t }); await P2.get(); assert.equal(calls.length, 1, "저장해 둔 것을 씀");
});
test("받기 실패하면 옛 가격표, 그것도 없으면 null", async () => {
  const { api, store } = mk(false);
  assert.equal(await createPrices(api, { log() {} }).get(), null);
  store[PRICE_KEY] = JSON.stringify({ at: 0, p: { x: [1, 2, null, null] } });
  assert.deepEqual(await createPrices(api, { log() {}, now: () => 9e12 }).get(), { x: [1, 2, null, null] });
});
