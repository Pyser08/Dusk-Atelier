import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { cacheStats, modelKind, routeKind } from "../src/engine/cachestats.js";
import { createHub as createClient } from "../src/data/hub.js";
const { createHub } = createRequire(import.meta.url)("../server/dusk-hub/hub.cjs");
const T = { mv: "1.3.28", model: "google/gemini-4-pro", route: "openrouter", n: 5, gap: 60e3, trim: false, input: 10000, cached: 9000, vd: "ok" };

test("모델·연결은 정해진 종류 이름으로만 바뀐다", () => {
  assert.equal(modelKind("pluginmodel:::내 비밀 모델 홍길동"), "other"); assert.equal(modelKind(""), "unknown");
  assert.equal(modelKind("claude-x"), "claude"); assert.equal(modelKind("google/gemini-4-pro"), "gemini-4"); assert.equal(modelKind("openai/gpt-5"), "gpt");
  assert.equal(routeKind("openrouter.ai"), "openrouter"); assert.equal(routeKind("my-home.example.com"), "other"); assert.equal(routeKind("evilopenrouter.ai"), "other"); assert.equal(routeKind("", true), "plugin"); assert.equal(routeKind(""), "unknown");
});

test("이어져야 할 턴만 깨짐을 세고, 글과 모델 이름은 결과에 없다", () => {
  const rows = cacheStats([T, { ...T, n: 1, cached: 0 }, { ...T, gap: 9e6, cached: 0, vd: "cold" }, { ...T, trim: true, cached: 0 }, { ...T, pdf: {}, cached: 0 }, { ...T, cached: 100, vd: "gen4tail", head: "비밀 대화", key: "봇이름" },
    { ...T, append: { revive: 3 } }, { ...T, cached: 0, vd: "text", append: { reviveDrop: 20 } }, { unread: true, mv: "1.3.28" }]);
  const a = rows.find((x) => x.model === "gemini-4");
  assert.equal(a.t, 8); assert.deepEqual([a.w.t, a.w.m], [4, 2]); assert.deepEqual(a.v, { gen4tail: 1, text: 1 }); assert.equal(a.r.t, 1); assert.equal(a.d, 1);
  assert.equal(rows.find((x) => x.model === "unknown").u, 1);
  assert.ok(!/비밀|봇이름|gemini-4-pro/.test(JSON.stringify(rows)));
});

function client(reply) {
  const mem = new Map([["dusk.hub.url", "https://hub.test"]]), sent = [];
  const api = { pluginStorage: { getItem: async (k) => mem.get(k) ?? null, setItem: async (k, v) => void mem.set(k, v) }, nativeFetch: async (u, o) => { sent.push([String(u), JSON.parse(o.body)]); return reply(); } };
  return { mem, sent, hub: createClient(api, { version: "t" }) };
}
const OK = () => ({ ok: true, status: 200, json: async () => ({ ok: true }), text: async () => "{}" }), BAD = () => ({ ok: false, status: 404, json: async () => ({}), text: async () => "" });
const day = (c) => c.mem.set("dusk.hub.cacheLast", String(Date.now() - 25 * 3600e3));
const settle = () => new Promise((r) => setTimeout(r, 30));
const hitsOf = (c) => c.sent.filter(([u]) => u.endsWith("/api/cache-stats"));
test("동의하면 이미 모인 기록까지 바로 보내고, 그다음은 6시간마다", async (t) => {
  const froms = []; globalThis.__duskCacheStats = (f) => { froms.push(f); return cacheStats([T]); }; globalThis.__duskCacheShapes = (f) => (f <= 1 ? [{ mv: "1.4.1", k: "x", n: 1 }] : []); t.after(() => { delete globalThis.__duskCacheStats; delete globalThis.__duskCacheShapes; });
  const a = client(OK); assert.equal(await a.hub.sendCacheSoon(), false); assert.equal(hitsOf(a).length, 0, "답하기 전");
  await a.hub.setCacheStats(true); await settle(); assert.equal(hitsOf(a).length, 1); assert.equal(froms.at(-1), 1);
  const b = hitsOf(a)[0][1]; assert.deepEqual(Object.keys(b).sort(), ["from", "id", "rows", "s", "shapes", "to"]); assert.notEqual(b.id, await a.hub.installId());
  assert.equal(await a.hub.sendCacheSoon(), false); await a.hub.setCacheStats(true); await settle(); assert.equal(hitsOf(a).length, 1, "6시간 전엔 또 안 보냄");
  a.mem.set("dusk.hub.cacheLast", String(Date.now() - 5 * 3600e3)); assert.equal(await a.hub.sendCacheSoon(), false); a.mem.set("dusk.hub.cacheLast", String(Date.now() - 6 * 3600e3 + 2000)); assert.equal(await a.hub.sendCacheSoon(), true);
  day(a); const last = Number(a.mem.get("dusk.hub.cacheLast")); assert.equal(await a.hub.sendCacheSoon(), true); assert.equal(froms.at(-1), last);
});
test("거절하면 안 보내고, 거절했다 켜면 그때부터의 기록만 보낸다", async (t) => {
  let from = null; globalThis.__duskCacheStats = (f) => { from = f; return cacheStats([T]).filter(() => f < 5); }; t.after(() => delete globalThis.__duskCacheStats);
  const a = client(OK); await a.hub.setCacheStats(false); day(a); await settle(); assert.equal(await a.hub.sendCacheSoon(), false); assert.equal(hitsOf(a).length, 0);
  await a.hub.setCacheStats(true); await settle(); assert.ok(Date.now() - from < 5000); assert.equal(hitsOf(a).length, 0, "꺼 둔 동안의 기록은 안 보냄");
  globalThis.__duskCacheStats = () => cacheStats([T]); assert.equal(await a.hub.sendCacheSoon(), true, "새 기록이 생기면 하루를 안 기다림"); await a.hub.setCacheStats(false); assert.equal(a.mem.get("dusk.hub.cacheId"), "");
});
test("못 보내면 구간을 안 넘기고, 다음에 다시 보낸다", async (t) => {
  globalThis.__duskCacheStats = () => cacheStats([T]); t.after(() => delete globalThis.__duskCacheStats); let bad = true;
  const f = client(() => (bad ? BAD() : OK())); await f.hub.setCacheStats(true); await settle(); assert.equal(f.mem.get("dusk.hub.cacheLast"), "1"); bad = false; assert.equal(await f.hub.sendCacheSoon(), true);
});
test("v2.4.28~31에서 이미 켠 사람은 동의한 뒤의 기록만, 하루를 안 기다리고 보낸다", async (t) => {
  let from = null; globalThis.__duskCacheStats = (f) => { from = f; return cacheStats([T]); }; t.after(() => delete globalThis.__duskCacheStats);
  const a = client(OK), at = String(Date.now() - 3600e3); for (const [k, v] of [["cacheStats", "on"], ["cacheId", "old-id-0001"], ["cacheLast", at]]) a.mem.set("dusk.hub." + k, v);
  assert.equal(await a.hub.sendCacheSoon(), true); assert.equal(from, Number(at)); assert.ok(!("shapes" in hitsOf(a)[0][1]));
  a.mem.set("dusk.hub.cacheLast", String(Date.now() - 7 * 3600e3)); assert.equal(await a.hub.sendCacheSoon(), false, "예전 문구에 동의한 사람은 하루 한 번"); await a.hub.setCacheStats(true); await settle(); assert.equal(hitsOf(a).length, 2, "다시 고르면 6시간마다");
});

test("서버는 정해진 이름과 숫자만 남기고, 같은 묶음은 한 번만 세며, 로그인해야 보인다", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hubc-")), rt = "read-token-read-token-123456";
  const hub = createHub({ port: 0, host: "127.0.0.1", adminToken: "test-token-1234567890", readToken: rt, dataDir: dir, repo: "o/r", githubToken: "", webhookSecret: "", discordWebhook: "", publicUrl: "", trustProxy: false, pollMinutes: 0 });
  const srv = http.createServer((q, s) => hub.handle(q, s)); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const post = (b) => fetch(base + "/api/cache-stats", { method: "POST", body: JSON.stringify(b) }), rows = cacheStats([T, { ...T, cached: 0, vd: "gen4tail" }]), to = Date.now();
    const bad = { ...rows[0], model: "비밀이름" }, odd = { ...rows[0], mv: "1.3.27", memo: "대화 글", v: { "<b>": 3, text: 99 }, t: 1e9, c: 1e15, i: 5 };
    assert.equal((await post({ s: 1, id: "cache-id-0001", from: 0, to, rows: [...rows, bad, odd, null] })).status, 200);
    assert.equal((await (await post({ s: 1, id: "cache-id-0001", from: 0, to, rows })).json()).dup, true);
    assert.equal((await post({ s: 1, id: "cache-id-0001", from: 0, to: to + 5, rows })).status, 400);
    assert.equal((await post({ s: 1, id: "x", to, rows })).status, 400);
    assert.equal((await fetch(base + "/api/admin/cache")).status, 401);
    const s = await (await fetch(base + "/api/admin/cache", { headers: { authorization: "Bearer " + rt } })).json();
    assert.equal(s.users, 1); assert.deepEqual(s.rows.map((x) => x.mv), ["1.3.28", "1.3.27"]); assert.equal(s.rows[0].t, 2); assert.equal(s.rows[0].v.gen4tail, 1);
    assert.ok(s.rows[1].t <= 200 && s.rows[1].c <= s.rows[1].i && s.rows[1].v.text <= s.rows[1].w.m);
    const raw = JSON.stringify(hub.store.data.cache); assert.ok(!/비밀이름|대화 글|<b>/.test(raw)); assert.ok(!JSON.stringify(s).includes("cache-id"));
  } finally { srv.close(); hub.store.flush(); fs.rmSync(dir, { recursive: true, force: true }); }
});
