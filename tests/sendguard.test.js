// 12-13 보내기 직전 검사 + 깨진 모양 보내기
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http"; import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { createRequire } from "node:module";
import { run } from "../tools/sim/long-chat.mjs";
import { createGuard, guardSend, guardSent } from "../src/data/sendguard.js";
import { breakShape, shapeRows } from "../src/data/breakshape.js";
import { createHub as createClient } from "../src/data/hub.js";
const { createHub } = createRequire(import.meta.url)("../server/dusk-hub/hub.cjs");
const chatOf = (n) => ({ message: Array.from({ length: n }, (_, i) => ({ role: i % 2 ? "char" : "user", chatId: "m" + i, data: "원문 " + i })) });
const cells = (c, f = (t) => t) => c.message.map((m, i) => ({ role: m.role === "user" ? "user" : "assistant", memo: m.chatId, content: f(m.data, i) }));

test("원문이 그대로인데 달라진 지난 글만 되돌리고, 고친 글·최근 내 말은 그대로", () => {
  const c = chatOf(21), G = createGuard(); guardSent(cells(c), c, G);
  const r = guardSend(cells(c, (t, i) => (i === 3 || i === 18 ? t + "!" : t)), c, G); assert.equal(r.n, 1); assert.equal(r.messages[3].content, "원문 3"); assert.equal(r.messages[18].content, "원문 18!", "가장 최근의 지난 내 말");
  const e = structuredClone(c); e.message[3].data = "고침"; assert.equal(guardSend(cells(e), e, G).n, 0);
  assert.equal(guardSend(cells(c, (t, i) => (i === 3 ? t + "!" : t)), c, G, { pass: true }).n, 0);
});
test("한 번에 여러 개가 바뀌면 일부러 바꾼 것으로 보고, 20개가 모이면 한꺼번에 적용", () => {
  const c = chatOf(61), G = createGuard(); guardSent(cells(c), c, G);
  assert.equal(guardSend(cells(c, (t, i) => (i < 3 ? t + "!" : t)), c, G).n, 0);
  let seen = 0; for (let k = 1; k <= 20; k++) { const r = guardSend(cells(c, (t, i) => (i < k ? t + "!" : t)), c, G); if (r.drop) { seen = k; assert.equal(r.drop, 20); assert.equal(r.messages[0].content, "원문 0!"); } else assert.equal(r.n, k); guardSent(r.messages, c, G); }
  assert.equal(seen, 20);
});
test("이름을 바꾸면 모든 지난 글에 바로 반영되고, 큰 블록을 떼는 정규식에서도 이어지며 블록은 모아서 뗀다", async () => {
  const r = await run({ mode: "rename", start: 40, turns: 20 }); assert.ok(!r.last.some((m) => m.memo && m.content.includes("그녀")));
  const b = await run({ mode: "bigcut", start: 40, turns: 30 }), late = b.last.filter((m) => m.role === "assistant" && m.content.includes("<상태>")).length; assert.ok(late <= 24, `블록이 남은 응답 ${late}`); assert.ok(!b.last.some((m) => m.memo === "a5" && m.content.includes("<상태>")), "모이면 프롬프트 뜻대로"); assert.ok(b.hit >= b.total - 2, `${b.hit}/${b.total}`);
});

const R = { mv: "1.4.1", n: 5, gap: 60e3, input: 4e5, cached: 0 }, D = { diff: { msgs: [447, 450] }, brk: { at: 39, keep: 9, cell: "대화 40번째(user)", swap: "", kind: "text→text", cells: ["대화 40번째(user):break(-15)"] } };
test("깨진 모양은 정해진 이름만(#175 모양), 정상·식은 턴은 빈 값", () => {
  assert.equal(breakShape(R, D, 37), "front.user.shorter.text.step.c400"); assert.equal(breakShape({ ...R, cached: 39e4 }, D), ""); assert.equal(breakShape({ ...R, gap: 9e6 }, D), "");
  assert.deepEqual(shapeRows([{ mv: "1.4.1", shape: "a" }, { mv: "1.4.1", shape: "a" }, {}]), [{ mv: "1.4.1", k: "a", n: 2 }]);
});
test("숫자만 동의한 사람은 모양을 안 보내고, 따로 동의하면 바로 보낸다", async (t) => {
  let since = null; globalThis.__duskCacheStats = () => [{ mv: "1.4.1" }]; globalThis.__duskCacheShapes = (f) => { since = f; return [{ mv: "1.4.1", k: "x", n: 1 }]; }; t.after(() => { delete globalThis.__duskCacheStats; delete globalThis.__duskCacheShapes; });
  const mem = new Map([["dusk.hub.url", "https://hub.test"], ["dusk.hub.cacheStats", "on"], ["dusk.hub.cacheId", "old-id-0001"]]), sent = [], old = () => mem.set("dusk.hub.cacheLast", String(Date.now() - 25 * 3600e3));
  const hub = createClient({ pluginStorage: { getItem: async (k) => mem.get(k) ?? null, setItem: async (k, v) => void mem.set(k, v) }, nativeFetch: async (u, o) => { sent.push(JSON.parse(o.body)); return { ok: true, status: 200, json: async () => ({ ok: true }), text: async () => "{}" }; } }, { version: "t" });
  old(); assert.equal(await hub.shapeAnswer(), ""); await hub.sendCacheSoon(); assert.ok(!("shapes" in sent.at(-1)));
  const n = sent.length; await hub.setShape(true); await new Promise((r) => setTimeout(r, 30)); assert.equal(sent.length, n + 1, "동의하면 바로"); assert.equal(sent.at(-1).shapes.length, 1); assert.equal(since, 1);
  assert.equal(await hub.sendCacheSoon(), false); old(); await hub.sendCacheSoon(); assert.ok(since > 1);
  await hub.setShape(false); old(); await hub.sendCacheSoon(); assert.ok(!("shapes" in sent.at(-1)));
});
test("서버: 정해진 모양만 받고, 처음 보는 모양이 두 번 쌓이면 한 번만 알린다", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hubs-")), got = [], hook = http.createServer((q, s) => { let b = ""; q.on("data", (x) => b += x); q.on("end", () => { got.push(b); s.end("{}"); }); }); await new Promise((f) => hook.listen(0, "127.0.0.1", f));
  const hub = createHub({ adminToken: "test-token-1234567890", readToken: "", dataDir: dir, repo: "o/r", githubToken: "", webhookSecret: "", discordWebhook: `http://127.0.0.1:${hook.address().port}/`, publicUrl: "", trustProxy: false, pollMinutes: 0, shapeFixed: "1.4.0" });
  try {
    const k = "front.user.shorter.text.step.c400", put = (id, shapes) => hub.onCacheStats({ s: 1, id, to: Date.now(), rows: [], shapes });
    put("shape-id-0001", [{ mv: "1.4.1", k, n: 1 }, { mv: "1.4.1", k: "비밀.user.shorter.text.step.c400", n: 9 }, { mv: "1.4.1", k: "front.constructor.shorter.text.step.c400", n: 9 }, { mv: "<b>", k, n: 9 }]);
    put("shape-id-0002", [{ mv: "1.4.2", k, n: 2 }]); put("shape-id-0003", [{ mv: "1.4.1", k, n: 2 }]); await new Promise((r) => setTimeout(r, 300));
    const s = hub.cacheSummary(14).shapes; assert.equal(s.length, 1); assert.deepEqual([s[0].n, s[0].users, s[0].mv], [5, 3, "1.4.2"]); assert.equal(s[0].text, "맨 앞 · 내 말 · 짧아짐 · 일반 글 · 조금씩 뒤로 · 400칸 이상"); assert.ok(!JSON.stringify(s).includes("shape-id"));
    assert.equal(got.filter((x) => x.includes("새로 나온 캐시 깨짐 모양")).length, 1, JSON.stringify(got));
  } finally { hook.close(); hub.store.flush(); fs.rmSync(dir, { recursive: true, force: true }); }
});
test("동의 버튼 → 진짜 허브 서버에 바로 기록된다(숫자와 모양 함께)", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hubs-")), hub = createHub({ adminToken: "test-token-1234567890", readToken: "", dataDir: dir, repo: "o/r", githubToken: "", webhookSecret: "", discordWebhook: "", publicUrl: "", trustProxy: false, pollMinutes: 0 });
  const srv = http.createServer((q, s) => hub.handle(q, s)); await new Promise((f) => srv.listen(0, "127.0.0.1", f));
  globalThis.__duskCacheStats = () => [{ mv: "1.4.2+0.1.0", model: "gemini-4", route: "google", t: 5, i: 5000, c: 4000, w: { t: 4, i: 4000, c: 3900, m: 1 }, v: { text: 1 }, r: { t: 0, i: 0, c: 0 }, d: 0, u: 0 }]; globalThis.__duskCacheShapes = () => [{ mv: "1.4.2+0.1.0", k: "front.user.shorter.text.step.c400", n: 1 }];
  t.after(() => { delete globalThis.__duskCacheStats; delete globalThis.__duskCacheShapes; srv.close(); });
  const mem = new Map([["dusk.hub.url", "https://hub.test"]]), c = createClient({ pluginStorage: { getItem: async (k) => mem.get(k) ?? null, setItem: async (k, v) => void mem.set(k, v) }, nativeFetch: (u, o) => { assert.ok(String(u).startsWith("https://hub.test/"), "시험이 진짜 허브로 나가면 안 됨: " + u); return fetch(`http://127.0.0.1:${srv.address().port}${new URL(u).pathname}`, o); } }, { version: "t" });
  await c.setCacheStats(true); for (let i = 0; i < 100 && !hub.cacheSummary(14).users; i++) await new Promise((r) => setTimeout(r, 20));
  const s = hub.cacheSummary(14); assert.equal(s.users, 1); assert.deepEqual([s.rows[0].mv, s.rows[0].t, s.shapes.length], ["1.4.2+0.1.0", 5, 1]);
});
test("서버: 같은 사람은 5시간 안에 다시 못 보내고, 6시간 뒤엔 받는다", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hubs-")), hub = createHub({ adminToken: "test-token-1234567890", readToken: "", dataDir: dir, repo: "o/r", githubToken: "", webhookSecret: "", discordWebhook: "", publicUrl: "", trustProxy: false, pollMinutes: 0 }), real = Date.now;
  const put = () => hub.onCacheStats({ s: 1, id: "freq-id-0001", to: Date.now(), rows: [] }); const t0 = real();
  try { Date.now = () => t0; assert.ok(put().ok); Date.now = () => t0 + 4 * 3600e3; assert.equal(put().error, "too soon"); Date.now = () => t0 + 6 * 3600e3 - 600e3; assert.ok(put().ok); } finally { Date.now = real; }
});
test("서버: 고치기 전 버전에서 온 모양은 새 모양으로 치지 않고, 고친 뒤에도 나오면 알린다", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hubs-")), got = [], hook = http.createServer((q, s) => { let b = ""; q.on("data", (x) => b += x); q.on("end", () => { got.push(b); s.end("{}"); }); }); await new Promise((f) => hook.listen(0, "127.0.0.1", f));
  const make = (shapeFixed) => createHub({ adminToken: "test-token-1234567890", readToken: "", dataDir: dir, repo: "o/r", githubToken: "", webhookSecret: "", discordWebhook: `http://127.0.0.1:${hook.address().port}/`, publicUrl: "", trustProxy: false, pollMinutes: 0, shapeFixed });
  const A = "front.user.shorter.text.step.c400", B = "mid.user.longer.text.jump.c0"; let i = 0; const told = () => got.filter((x) => x.includes("캐시 깨짐 모양"));
  let hub = make("1.4.4+0.1.2"); const put = (mv, k, n) => hub.onCacheStats({ s: 1, id: `shape-id-${1000 + i++}`, to: Date.now(), rows: [], shapes: [{ mv, k, n }] }), by = (k) => hub.cacheSummary(14).shapes.find((x) => x.k === k);
  try {
    for (const mv of ["?", "1.4.2", "1.4.2+0.1.0", "1.4.3+0.1.2", "1.4.4+0.1.1"]) put(mv, A, 3); await new Promise((r) => setTimeout(r, 200)); assert.equal(told().length, 0); assert.deepEqual([by(A).n, by(A).now], [15, null]);
    put("1.4.4+0.1.2", A, 1); put("1.4.4", A, 1); put("1.5.0+0.2.0", B, 2); await new Promise((r) => setTimeout(r, 300));
    assert.equal(told().length, 2); assert.match(told().find((x) => x.includes("맨 앞")), /고치기 전에도 있던 모양/); assert.doesNotMatch(told().find((x) => x.includes("중간")), /고치기 전에도/); assert.deepEqual([by(A).n, by(A).now.n, by(A).now.users], [17, 2, 2]);
    hub.store.flush(); hub = make("1.6.0+0.3.0"); assert.equal(by(A).now, null, "기준을 올리면 지난 모양은 조용해진다"); put("1.5.0+0.2.0", B, 5); await new Promise((r) => setTimeout(r, 200)); assert.equal(told().length, 2);
    put("1.6.0+0.3.0", B, 2); await new Promise((r) => setTimeout(r, 300)); assert.equal(told().length, 3); assert.equal(hub.cacheSummary(14).shapes[0].k, B);
  } finally { hook.close(); hub.store.flush(); fs.rmSync(dir, { recursive: true, force: true }); }
});
test("서버의 기준 버전은 아직 안 나온 버전을 가리키지 않는다", () => {
  const read = (f) => fs.readFileSync(new URL(f, import.meta.url), "utf8"), [, m, c] = /SHAPE_FIXED = "(\d+\.\d+\.\d+)\+(\d+\.\d+\.\d+)"/.exec(read("../server/dusk-hub/hub.cjs")), ver = (id) => new RegExp(`"id": "${id}"[^}]*?"version": "([^"]+)"`).exec(read("../addons/addons.src.json"))[1];
  for (const [a, b] of [[m, ver("memory")], [c, ver("cache")]]) assert.ok(a.localeCompare(b, "en", { numeric: true }) <= 0, `${a} > ${b}`);
});
