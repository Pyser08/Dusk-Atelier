import test from "node:test";
import assert from "node:assert/strict";
import { safeGet, safeGetText, RELAY_URL } from "../src/data/safeget.js";

// 리스 웹의 nativeFetch GET은 /proxy2 캐시로 다른 플러그인 응답까지 막는다 → GET을 절대 nativeFetch/risuFetch로 보내지 않는다
test("safeGet: 리스 통로로는 GET을 보내지 않고 허브에 POST한다", async () => {
  const calls = [];
  const api = { nativeFetch: async (u, init) => { calls.push([u, init.method, init.body]); return new Response("hello", { status: 200 }); }, risuFetch: async () => { throw new Error("쓰면 안 됨"); } };
  const t = await safeGetText(api, "https://raw.githubusercontent.com/a/b/main/x.json", { direct: async () => { throw new TypeError("CSP"); } });
  assert.equal(t, "hello");
  assert.deepEqual(calls, [[RELAY_URL, "POST", JSON.stringify({ url: "https://raw.githubusercontent.com/a/b/main/x.json" })]]);
});
test("safeGet: 브라우저 fetch가 되면 그걸 쓰고, range를 넘긴다", async () => {
  let got = null;
  const r = await safeGet({ nativeFetch: async () => { throw new Error("no"); } }, "https://x/y", { range: "bytes=0-9", direct: async (u, i) => { got = i; return new Response("ok"); } });
  assert.equal(await r.text(), "ok");
  assert.equal(got.headers.Range, "bytes=0-9");
  assert.equal(got.cache, "no-store");
});
test("safeGet: nativeFetch가 없으면 risuFetch POST로 허브", async () => {
  let seen = null;
  const api = { risuFetch: async (u, a) => { seen = [u, a.method, a.body]; return { ok: true, status: 200, data: new TextEncoder().encode("{\"a\":1}") }; } };
  const r = await safeGet(api, "https://x/z", { direct: null });
  assert.deepEqual(await r.json(), { a: 1 });
  assert.deepEqual(seen, [RELAY_URL, "POST", { url: "https://x/z" }]);
});
test("safeGetText: 실패하면 null", async () => {
  assert.equal(await safeGetText({ nativeFetch: async () => new Response("x", { status: 400 }) }, "https://x", { direct: null }), null);
});
