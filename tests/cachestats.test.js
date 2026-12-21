import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { cacheStats, modelKind, routeKind } from "../src/engine/cachestats.js";
import { UNREAD_WHY } from "../src/engine/cacheview.js";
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

// 12-13 자세한 항목: 캐싱 켜짐 · 적중률 구간 · 못 읽은 이유
const X = [{ ...T, at: 10, append: { on: true }, moved: true }, { ...T, at: 11, append: { on: true }, moved: true, cached: 0 }, { ...T, at: 12, moved: true, cached: 4000 }, { ...T, at: 13, off: true, cached: 7000 }, { ...T, at: 14, n: 1, cached: 0 }, { ...T, at: 15, cached: 100 },
  { unread: true, at: 16, mv: "1.3.28", route: "plugin", why: UNREAD_WHY.plugin }, { unread: true, at: 17, mv: "1.3.28", route: "plugin", why: UNREAD_WHY.denied }, { unread: true, at: 18, mv: "1.3.28", route: "plugin", why: "비밀 이유" }];
test("자세한 항목: 동의한 뒤의 기록만, 정해진 이름과 숫자로만", () => {
  assert.ok(cacheStats(X).every((r) => !("x" in r)), "동의 전엔 안 붙음");
  const [a, b] = ["gemini-4", "unknown"].map((m) => cacheStats(X, 0).find((r) => r.model === m));
  assert.deepEqual(a.x, { f: { append: [2, 1], fit: [1, 1], off: [1, 0], idle: [1, 1] }, b: [3, 0, 1, 1],   /* 12-17: 40%는 깨짐 */ y: {}, p: [0, 0, 0, 0, 0], e: { first: [1, 1] }, z: {}, g: { s3: [5, 3] } }); assert.equal(a.x.b.reduce((p, c) => p + c), a.w.t);
  assert.deepEqual(b.x.y, { plugin: 1, denied: 1, other: 1 }); assert.ok(!/비밀/.test(JSON.stringify(b)));
  assert.equal(cacheStats(X, 12).find((r) => r.model === "gemini-4").x.b.reduce((p, c) => p + c), 2, "동의 전 기록은 자세한 항목에서 빠짐");
});
test("2.5.0 이어져야 정상인 턴을 쉰 시간별로(1분 안·1~3분·3~5분) 센다", () => {
  const g = (gap, cached = 0) => cacheStats([{ ...T, at: 5, gap, cached }], 0)[0].x.g;
  assert.deepEqual(g(30e3), { s1: [1, 1] }); assert.deepEqual(g(120e3, 9000), { s3: [1, 0] }); assert.deepEqual(g(250e3), { s5: [1, 1] });
  assert.deepEqual(cacheStats([{ ...T, at: 5, gap: 9e6 }], 0)[0].x.g, {}, "5분 넘게 쉰 턴은 평가에서 빠짐");
});
test("가능했던 캐시 · 평가에서 빠진 이유 · 엔진이 물러난 이유", () => {
  const one = (o) => cacheStats([{ ...T, at: 5, ...o }], 0)[0].x, A = (why, more = {}) => ({ append: { on: true, reset: true, why, ...more } });
  assert.deepEqual(one({ cached: 100, canTok: 9000 }).p, [1, 10000, 9000, 100, 1]); assert.deepEqual(one({ cached: 100, canTok: 2000 }).p, [1, 10000, 2000, 100, 0]); assert.deepEqual(one({ canTok: 99999 }).p, [1, 10000, 10000, 9000, 0]); assert.equal(one({ canTok: null }).p[0], 0);
  for (const [k, o] of [["pdf", { pdf: {} }], ["first", { n: 2 }], ["trim", { trim: true }], ["long", { gap: 9e6 }], ["nogap", { gap: 0 }], ["small", { input: 4000, cached: 0 }]]) assert.deepEqual(Object.keys(one(o).e), [k]);
  for (const [k, o] of [["fallback", { fb: 3 }], ["rest", A("12분 쉬어 캐시가 사라졌을 때라 새로 시작")], ["head", A("첫 대화가 바뀜")], ["lost", A("지난 턴 말을 못 찾음")], ["blocks", A("쌓인 기억 글이 한도를 넘음")], ["lore", A("쌓인 로어북 글이 한도를 넘음")], ["reset", A("비밀 이유")], ["drop", { append: { on: true, why: "지난 턴 말 2개를 요청에서 못 찾아 그 턴 글을 뺌" } }], ["guard", { append: { on: true, guard: 1 } }], ["guarddrop", { append: { on: true, guardDrop: 2 } }], ["stuck", { append: { on: true, postStuck: 1 } }]]) assert.deepEqual(one(o).z, { [k]: [1, 0] }, k);
  // 엔진이 남기는 이유 글이 바뀌면 여기서 걸리게
  const src = ["engine/appendledger.js", "data/gemtail.js"].map((f) => fs.readFileSync(new URL("../src/" + f, import.meta.url), "utf8")).join("\n"); for (const w of ["분 쉬어", "첫 대화가 바뀜", "지난 턴 말을 못 찾음", "쌓인 기억 글이 한도", "쌓인 로어북 글이 한도", "그 턴 글을 뺌"]) assert.ok(src.includes(w), w);
});
test("자세한 항목은 따로 동의해야 나가고, 거절하면 전처럼 보낸다", async (t) => {
  const asked = []; globalThis.__duskCacheStats = (f, m = null) => { asked.push(m); return cacheStats(X.map((r) => ({ ...r, at: Date.now() })), m); }; t.after(() => delete globalThis.__duskCacheStats);
  const a = client(OK); for (const [k, v] of [["cacheStats", "on"], ["cacheId", "old-id-0001"], ["cacheShape", "off"]]) a.mem.set("dusk.hub." + k, v);
  const go = async () => { day(a); await a.hub.sendCacheSoon(); return hitsOf(a).at(-1)[1].rows; };
  assert.equal(await a.hub.moreAnswer(), ""); assert.ok((await go()).every((r) => !r.x), "답하기 전"); assert.ok((await a.hub.previewCacheStats()).rows.some((r) => r.x), "미리보기는 동의하면 나갈 모양");
  await a.hub.setMore(false); assert.ok((await go()).every((r) => !r.x), "거절"); assert.ok((await a.hub.previewCacheStats()).rows.every((r) => !r.x));
  await a.hub.setMore(true); await settle(); assert.ok(Date.now() - Number(a.mem.get("dusk.hub.cacheMoreAt")) < 5000, "거절했다 켜면 그때부터"); assert.ok((await go()).some((r) => r.x)); assert.equal(await a.hub.shapeAnswer(), "off", "깨진 모양 답은 그대로");
  const n = client(OK); await n.hub.setCacheStats(true); assert.equal(await n.hub.moreAnswer(), "on"); assert.equal(n.mem.get("dusk.hub.cacheMoreAt"), "1"); await n.hub.setCacheStats(false); assert.equal(await n.hub.moreAnswer(), "off");
});
test("서버: 자세한 항목도 정해진 이름·범위만 남기고 합친다", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hubx-")), hub = createHub({ adminToken: "test-token-1234567890", readToken: "", dataDir: dir, repo: "o/r", githubToken: "", webhookSecret: "", discordWebhook: "", publicUrl: "", trustProxy: false, pollMinutes: 0 });
  try {
    const rows = cacheStats(X, 0), send = (id, r) => hub.onCacheStats({ s: 1, id, to: Date.now(), rows: r });
    send("cache-id-0001", rows); send("cache-id-0002", rows); send("cache-id-0003", cacheStats(X));
    send("cache-id-0004", [{ ...rows.find((r) => r.model === "gemini-4"), x: { f: { append: [1e9, 1e9], "비밀": [3, 3], fit: "x" }, b: [1e9, 5, -1], y: { plugin: 9, "<b>": 1 }, p: [1e9, 1e15, 1e15, 1e15, 1e9], e: { first: [1e9, 1e9], "비밀": [1, 1] }, z: { guard: [1e9, 2], "비밀": [1, 1] }, memo: "대화" } }]);
    const s = hub.cacheSummary(1), g = s.rows.find((r) => r.model === "gemini-4"), u = s.rows.find((r) => r.model === "unknown");
    assert.equal(g.w.t, 20); assert.deepEqual(g.x.f, { append: [9, 7], fit: [2, 2], idle: [2, 2], off: [2, 0] }); assert.deepEqual(g.x.b, [11, 0, 2, 2]);   // 12-17: 40%는 깨짐 assert.deepEqual(g.x.y, {}); assert.deepEqual(g.x.e, { first: [3, 3] }); assert.deepEqual(g.x.z, { guard: [6, 2] }); assert.ok(g.x.p[0] <= 5 && g.x.p[2] <= g.x.p[1] && g.x.p[3] <= g.x.p[1] && g.x.p[1] <= 5e4); assert.deepEqual(u.x.y, { plugin: 2, denied: 2, other: 2 });
    assert.ok(!/비밀|<b>|대화/.test(JSON.stringify(hub.store.data.cache)));
  } finally { hub.store.flush(); fs.rmSync(dir, { recursive: true, force: true }); }
});

// 12-13 캐시를 깬 원인: 따로 동의한 사람만, 허브는 정해진 이름만
test("깨진 원인은 따로 동의해야 나간다", async (t) => {
  const asked = []; globalThis.__duskCacheStats = () => cacheStats([{ ...T, at: Date.now() }]); globalThis.__duskCacheCauses = (f) => { asked.push(f); return [{ mv: "1.4.5+0.1.3", model: "gemini-4", route: "vertex", k: "loremod.on.cont.front.ok.on", n: 2 }]; };
  t.after(() => { delete globalThis.__duskCacheStats; delete globalThis.__duskCacheCauses; });
  const a = client(OK); for (const [k, v] of [["cacheStats", "on"], ["cacheId", "old-id-0001"], ["cacheShape", "off"], ["cacheMore", "on"]]) a.mem.set("dusk.hub." + k, v);
  const go = async () => { day(a); await a.hub.sendCacheSoon(); return hitsOf(a).at(-1)[1]; };
  assert.equal(await a.hub.whyAnswer(), ""); assert.ok(!(await go()).causes, "답하기 전"); assert.equal((await a.hub.previewCacheStats()).causes.length, 1, "미리보기는 동의하면 나갈 모양");
  await a.hub.setWhy(false); assert.ok(!(await go()).causes, "거절"); assert.ok(!(await a.hub.previewCacheStats()).causes);
  await a.hub.setWhy(true); const b = await go(); assert.equal(b.causes[0].k, "loremod.on.cont.front.ok.on"); assert.ok(Date.now() - asked.at(-1) < 60e3, "거절했다 켜면 그때부터의 기록만"); assert.equal(b.causes[0].mv, "1.4.5", "모양에 동의하지 않은 사람은 캐싱 버전을 뺀다");
  const n = client(OK); await n.hub.setCacheStats(true); assert.equal(await n.hub.whyAnswer(), "on"); await n.hub.setCacheStats(false); assert.equal(await n.hub.whyAnswer(), "off");
});
test("서버: 원인도 정해진 이름만 세고 사람 수를 합친다", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hubw-")), hub = createHub({ port: 0, host: "127.0.0.1", adminToken: "test-token-1234567890", readToken: "", dataDir: dir, repo: "o/r", githubToken: "", webhookSecret: "", discordWebhook: "", publicUrl: "", trustProxy: false, pollMinutes: 0 });
  try {
    const row = { mv: "1.4.5+0.1.3", model: "gemini-4", route: "vertex", k: "loremod.on.cont.front.ok.on", n: 3 }, send = (id, causes) => hub.onCacheStats({ s: 1, id, to: Date.now(), rows: cacheStats([T]), causes });
    send("cache-id-0001", [row, { ...row, k: "비밀모듈.on.cont.front.ok.on" }, { ...row, k: "toString.on.cont.front.ok.on" }, { ...row, model: "비밀" }, { ...row, mv: "<b>" }, null, { ...row, k: "cut.off.once.early.late.on", n: 1e9, memo: "대화 글" }]); send("cache-id-0002", [row]);
    const s = hub.cacheSummary(14); assert.equal(s.causes.length, 2); const lore = s.causeSum.find((x) => x.o === "loremod"); assert.deepEqual([lore.text, lore.n, lore.users], ["모듈 로어북", 6, 2]); assert.ok(s.causeSum.find((x) => x.o === "cut").n <= 200);
    assert.ok(!/cache-id/.test(JSON.stringify(s))); assert.ok(!/비밀|대화 글|<b>/.test(JSON.stringify(hub.store.data.cache)));
  } finally { hub.store.flush(); fs.rmSync(dir, { recursive: true, force: true }); }
});
test("허브와 기기가 같은 원인 이름을 쓴다", async () => {
  const c = await import("../src/engine/breakcause.js"), src = fs.readFileSync(new URL("../server/dusk-hub/hub.cjs", import.meta.url), "utf8"), body = /const CAUSE = (\[[\s\S]*?\}\]);/.exec(src)[1], got = new Function("return " + body)();
  assert.deepEqual(got, [c.OWNER, c.HOW, c.REP, c.POS, c.ANA, c.CUT].map((x) => ({ ...x })));
});
