// 12-14 깨진 순간의 정보: 모양에 글이 없는지, 동의한 만큼만 나가는지, 허브가 받은 것을 정해진 모양으로만 두고 지우는지 · 빈 줄 없이 붙은 지침 떼기(#187)
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { shapeDetail, textDetail, namesDetail, gluedTo } from "../src/engine/breakdetail.js";
import { stageOf } from "../src/engine/breakcause.js";
import { splitLast } from "../src/engine/lastsplit.js";
import { createHub as createClient } from "../src/data/hub.js";
const { createHub } = createRequire(import.meta.url)("../server/dusk-hub/hub.cjs");
const BIG = Array.from({ length: 200 }, (_, k) => `규칙 ${k}: 장면을 자연스럽게 잇는다.`).join("\n");

test("빈 줄 없이 붙은 큰 지침도 옆 칸으로 나눈다. 작은 글·같은 줄·태그로 감싼 말은 그대로", () => {
  const chat = { message: [{ role: "user", chatId: "u1", data: "안녕\n반가워" }] }, go = (content) => splitLast([{ role: "user", memo: "u1", content }], chat);
  const a = go(`안녕\n반가워\n${BIG}`); assert.equal(a.n, 1); assert.deepEqual(a.messages.map((m) => [m.memo ?? "", m.content]), [["u1", "안녕\n반가워"], ["", BIG]]);
  const b = go(`${BIG}\n안녕\n반가워`); assert.equal(b.n, 1); assert.deepEqual(b.messages.map((m) => m.content), [BIG, "안녕\n반가워"]);
  const c = go(`안녕\n반가워\n\n${BIG}`); assert.equal(c.messages[0].content, "안녕\n반가워");
  for (const t of [`안녕\n반가워\n짧은 글`, `<입력>\n안녕\n반가워\n${BIG}\n</입력>`, `${BIG}\n안녕\n반가워\n${BIG}`]) assert.equal(go(t).n, 0, t.slice(0, 20));
});
const cell = (role, content, memo) => ({ role, content, ...(memo ? { memo } : {}) });
const stage = (extra, list) => stageOf({ raw: list, mid: list, src: list, out: list, character: {}, chat: { message: [{ role: "user", chatId: "u1", data: "비밀이야" }] }, mods: [{ name: "헌터넷" }], ...extra });
test("모양에는 글이 없고 역할·크기·표식·붙은 글이 남는다", () => {
  const P = stage({}, [cell("user", "비밀이야", "u1")]), N = stage({}, [cell("assistant", "비밀 답", "a1"), cell("user", `비밀이야\n${BIG}`, "u1")]), s = shapeDetail(P, N);
  assert.ok(!/[가-힣]/.test(JSON.stringify(s))); assert.match(s.out.at(-1), /^u\d+m$/); assert.equal(s.glued.afterBy, "line"); assert.ok(s.glued.after > 1000); assert.equal(s.glued.beforeBy, "none");
  assert.equal(gluedTo([{ t: "a\n\n말", memo: "" }], "말").beforeBy, "blank"); assert.equal(gluedTo([], "말").found, "none"); assert.equal(shapeDetail(null, null), null); assert.ok(shapeDetail(null, N));
});
test("글은 갈라진 자리 앞뒤만, 이름은 켜 둔 것의 이름과 버전만", () => {
  const seg = (...t) => ({ segs: t.map((x, i) => ({ k: `대화 ${i + 1}번째(user)`, t: x })) }), long = "가".repeat(9000);
  const t = textDetail(seg(`${long}옛 글${long}`), seg(`${long}새 글${long}`)); assert.equal(t.same.length, 400); assert.ok(t.was.includes("옛 글") && t.now.includes("새 글")); assert.ok(t.was.length <= 1800);
  assert.equal(textDetail(seg("a"), seg("a")), null); assert.equal(textDetail(null, seg("a")), null);
  const n = namesDetail({ N: stage({}, []), plugins: [{ name: "유미", versionOfPlugin: "1.2", enabled: true, script: "sk-abcdefghijklmnop", realArg: { key: "비밀키" } }, { name: "꺼짐", enabled: false }], cause: { name: "날씨" } });
  assert.deepEqual(n, { mods: ["헌터넷"], plugins: ["유미 1.2"], item: "날씨" });
});

function client() {
  const mem = new Map([["dusk.hub.url", "https://hub.test"]]), sent = []; let fail = false;
  const api = { pluginStorage: { getItem: async (k) => mem.get(k) ?? null, setItem: async (k, v) => void mem.set(k, v) }, nativeFetch: async (u, o) => { if (fail) throw new Error("x"); sent.push(JSON.parse(o.body)); return { ok: true, status: 200, json: async () => ({ ok: true }) }; } };
  return { mem, sent, hub: createClient(api, { version: "2.4.37" }), fail: (v) => { fail = v; } };
}
const wait = () => new Promise((r) => setTimeout(r, 30));
test("답하기 전엔 안 보내고, 글 빼고·모두·끄기가 그대로 지켜진다", async (t) => {
  const all = Array.from({ length: 14 }, (_, i) => ({ at: 10 + i, mv: "1.4.8+0.1.6", route: "other", shape: { out: ["u1"] }, names: { mods: [] }, text: { was: "Bearer abcdefghijklmnop1234", now: "b", same: "c" } })); let list = all.slice(0, 2);
  globalThis.__duskCacheBreaks = (after) => list.filter((x) => x.at > after); t.after(() => delete globalThis.__duskCacheBreaks);
  const a = client(); assert.equal(await a.hub.sendBreaks(), 0); assert.equal(a.sent.length, 0, "답하기 전");
  await a.hub.setBreaks("notext"); await wait(); assert.equal(a.sent[0].items.length, 2); assert.ok(a.sent[0].items.every((x) => !("text" in x))); assert.equal(await a.hub.sendBreaks(), 0, "같은 것은 다시 안 보냄");
  await a.hub.setBreaks("all"); await wait(); list = all.slice(0, 3); a.fail(true); assert.equal(await a.hub.sendBreaks(), 0); a.fail(false); assert.equal(await a.hub.sendBreaks(), 1, "실패하면 다음에 이어서"); assert.ok(a.sent.at(-1).items[0].text.was.includes("[가림]"));
  list = all; assert.equal(await a.hub.sendBreaks(), 7, "하루 10번까지");
  const id = a.sent[0].id; await a.hub.setBreaks("notext"); assert.deepEqual(a.sent.at(-1), { s: 1, id, forget: "text" });
  await a.hub.setCacheStats(false); assert.deepEqual(a.sent.at(-1), { s: 1, id, forget: "all" }); assert.equal(await a.hub.breakAnswer(), "off"); assert.equal(a.mem.get("dusk.hub.cacheBreakId"), "");
  const n = a.sent.length; assert.equal(await a.hub.sendBreaks(), 0); assert.equal(a.sent.length, n);
});
test("허브: 정해진 모양만 두고, 하루 10번·지우기·30일 뒤 글 삭제를 지킨다", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dusk-breaks-")); const hub = createHub({ dataDir: dir, adminToken: "x".repeat(30), publicUrl: "", githubToken: "", repo: "a/b" }); t.after(() => { hub.store.flush(); fs.rmSync(dir, { recursive: true, force: true }); });
  const item = (at) => ({ at, mv: "1.4.8+0.1.6", route: "other", evil: "x", diag: { model: "m", pct: 3, "나쁜 키": 1 }, shape: { out: ["u1"] }, names: { mods: ["가"] }, text: { was: "글".repeat(9000), now: "b", same: "c", more: "x" } });
  assert.ok(hub.onCacheBreaks({ s: 1, id: "짧음", items: [] }).error); assert.ok(hub.onCacheBreaks({ s: 1, id: "user-0001" }).error);
  assert.equal(hub.onCacheBreaks({ s: 1, id: "user-0001", items: [item(1), item(1), { at: 2, mv: "<b>" }, null] }).n, 1); const x = hub.breakList()[0];
  assert.ok(!("evil" in x) && !("id" in x) && !("more" in x.text) && !("나쁜 키" in x.diag)); assert.equal(x.text.was.length, 2000); assert.equal(x.who, "user-0");
  assert.equal(hub.onCacheBreaks({ s: 1, id: "user-0001", items: Array.from({ length: 10 }, (_, i) => item(10 + i)) }).n, 9); assert.equal(hub.onCacheBreaks({ s: 1, id: "user-0001", items: [item(99)] }).n, 0);
  hub.onCacheBreaks({ s: 1, id: "user-0002", items: [item(1), item(2)] }); assert.equal(hub.onCacheBreaks({ s: 1, id: "user-0001", forget: "text" }).n, 10); assert.equal(hub.breakList().filter((y) => y.text).length, 2);
  assert.equal(hub.onCacheBreaks({ s: 1, id: "user-0001", forget: "all" }).n, 10); assert.equal(hub.breakList().length, 2);
  const L = hub.store.data.breaks.list; L[0].got -= 31 * 864e5; L[1].got -= 91 * 864e5; hub.sweepBreaks(); assert.equal(hub.store.data.breaks.list.length, 1); assert.ok(!hub.store.data.breaks.list[0].text && hub.store.data.breaks.list[0].textGone);
});
test("끝까지: 모의 채팅이 깨지면 정보가 만들어져 진짜 허브에 들어가고, 관리자만 읽는다", async (t) => {
  const { CASES, runCase } = await import("../tools/sim/break-cause.mjs"); const log = console.log; console.log = () => {}; try { await runCase(CASES["모듈 로어북 켜짐"]); } finally { console.log = log; }
  t.after(() => delete globalThis.__duskCacheBreaks); const made = globalThis.__duskCacheBreaks(); assert.equal(made.length, 1); assert.deepEqual(made[0].names.mods, ["모듈1"]); assert.ok(!("host" in (made[0].diag.info ?? {}))); assert.ok(!/항구|미나|바다|숲/.test(JSON.stringify([made[0].shape, made[0].diag])), "모양·진단에는 글이 없다"); assert.match(made[0].text.now, /숲 설정/);
  const http = await import("node:http"), dir = fs.mkdtempSync(path.join(os.tmpdir(), "dusk-breaks-")), hub = createHub({ dataDir: dir, adminToken: "x".repeat(30), readToken: "r".repeat(30), publicUrl: "", githubToken: "", repo: "a/b", trustProxy: false });
  const srv = http.createServer((q, s) => hub.handle(q, s)); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); t.after(() => { srv.close(); hub.store.flush(); fs.rmSync(dir, { recursive: true, force: true }); }); const base = `http://127.0.0.1:${srv.address().port}`;
  const mem = new Map([["dusk.hub.url", "https://hub.test"]]), c = createClient({ pluginStorage: { getItem: async (k) => mem.get(k) ?? null, setItem: async (k, v) => void mem.set(k, v) }, nativeFetch: (u, o) => fetch(String(u).replace("https://hub.test", base), o) }, { version: "2.4.37" });
  await c.setBreaks("all"); for (let i = 0; i < 50 && !hub.breakList().length; i++) await wait();
  assert.equal((await fetch(`${base}/api/admin/breaks`)).status, 401); const got = await (await fetch(`${base}/api/admin/breaks?days=7`, { headers: { Authorization: `Bearer ${"r".repeat(30)}` } })).json();
  assert.equal(got.length, 1); assert.equal(got[0].text.now, made[0].text.now.slice(0, 2000)); assert.deepEqual(got[0].shape, JSON.parse(JSON.stringify(made[0].shape)));
  assert.equal((await fetch(`${base}/api/admin/breaks/1`, { method: "DELETE", headers: { Authorization: `Bearer ${"r".repeat(30)}` } })).status, 401, "읽기 토큰으로는 못 지운다");
  await c.setBreaks("off"); assert.equal(hub.breakList().length, 0);
  if (process.env.SAMPLE) fs.writeFileSync(process.env.SAMPLE, JSON.stringify(got, null, 1));
});
