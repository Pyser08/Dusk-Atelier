// 12-11: 리스 플러그인 창 CSP가 GitHub 직접 접속을 막아 목록을 받을 때마다 콘솔 오류 — 막힌 주소는 직접 받기를 건너뛴다
import test from "node:test";
import assert from "node:assert/strict";
import { cspAllows, safeGet, _resetBlocked } from "../src/data/safeget.js";

const P = "default-src 'self'; connect-src 'self' https://duskhub.duckdns.org https://*.jsdelivr.net blob: data:";
test("CSP 읽기: connect-src 우선, 와일드카드·스킴·none", () => {
  assert.equal(cspAllows(P, "https://raw.githubusercontent.com/a/b"), false);
  assert.equal(cspAllows(P, "https://cdn.jsdelivr.net/gh/x"), true);
  assert.equal(cspAllows(P, "https://duskhub.duckdns.org/api/get"), true);
  assert.equal(cspAllows("default-src *", "https://raw.githubusercontent.com/"), true);
  assert.equal(cspAllows("connect-src https:", "https://a.b/"), true);
  assert.equal(cspAllows("connect-src 'none'", "https://a.b/"), false);
  assert.equal(cspAllows("img-src *", "https://a.b/"), null);
});
const relayApi = (calls) => ({ nativeFetch: async (u, o) => { calls.push(["relay", JSON.parse(o.body).url]); return new Response("ok", { status: 200 }); } });
test("페이지 CSP가 막으면 직접 받기를 아예 하지 않는다", async () => {
  _resetBlocked(); const calls = [];
  const doc = { querySelectorAll: () => [{ getAttribute: () => P }] };
  const r = await safeGet(relayApi(calls), "https://raw.githubusercontent.com/x/y", { doc, direct: async (u) => { calls.push(["direct", u]); throw new TypeError("blocked"); } });
  assert.equal(await r.text(), "ok"); assert.deepEqual(calls.map((c) => c[0]), ["relay"]);
});
test("정책을 못 읽어도 한 번 막힌 사이트는 다시 시도하지 않는다(응답 없음은 세지 않음)", async () => {
  _resetBlocked(); const calls = [];
  const direct = async (u) => { calls.push(["direct", u]); throw new TypeError("Failed to fetch"); };
  await safeGet(relayApi(calls), "https://raw.githubusercontent.com/x/1", { doc: null, direct });
  await safeGet(relayApi(calls), "https://raw.githubusercontent.com/x/2", { doc: null, direct });
  assert.deepEqual(calls.map((c) => c[0]), ["direct", "relay", "relay"]);
  const other = [];
  await safeGet(relayApi(other), "https://cdn.jsdelivr.net/gh/x", { doc: null, direct: async (u) => { other.push(["direct", u]); return new Response("d", { status: 200 }); } });
  assert.deepEqual(other.map((c) => c[0]), ["direct"]);
});
