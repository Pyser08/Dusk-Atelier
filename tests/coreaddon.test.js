// 코어 애드온(2.8.2): 시작점 src/boot/coreaddon.js, 안내 화면 src/boot/trouble.js, 올리기 tools/corefile.mjs·publish-bridge.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { createHash, generateKeyPairSync } from "node:crypto";
import { LOADER, SHELL_VERSION, CORE_BASE, LIST_URL, STATE_KEY, bootOrder, coreMark, createCoreAddon, freeSlot, fromB64, judgeTries, normState, parseCoreEntry, placeNew, slotKey, toB64 } from "../src/boot/coreaddon.js";
import { createTrouble, troubleText } from "../src/boot/trouble.js";
import { ADDON_MANIFEST_URL } from "../src/data/addons.js";
import { cmpVer, parseManifest } from "../src/engine/addons.js";
import { KEEP, coreSigner, packCore, placeCore, publicHex, signedOk } from "../tools/corefile.mjs";
import { pruneModules } from "../tools/addons-prune.mjs";
import { writeBridge } from "../tools/publish-bridge.mjs";

// 시험은 진짜 열쇠를 쓰지 않는다: 그때그때 만든 열쇠
const newKey = () => { const k = generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey, pub = publicHex(k); return { pub, sign: coreSigner({ pem: k.export({ type: "pkcs8", format: "pem" }), keys: [pub] }) }; };
const KEY = newKey(), keys = [KEY.pub], sign = KEY.sign, W = { sign, keys };
const sha = (b) => createHash("sha256").update(b).digest("hex");
const made = (v, body = `run(${JSON.stringify(v)})`, loader = LOADER) => { const code = `${coreMark(v)}${body}\n`; return { code, info: { version: v, sha256: sha(code), size: code.length, loader } }; };
const memory = (init = {}) => { const m = new Map(Object.entries(init)); return { m, getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } }; };
const LIST = "addons.json", nameOf = (url) => (url.startsWith(CORE_BASE) ? url.slice(CORE_BASE.length) : url.startsWith(LIST_URL) ? LIST : url).split("?")[0];
/** 배포 브랜치 하나: 다른 애드온이 든 목록의 core 칸 + 파일 */
const release = (v, o = {}) => { const { code, info } = made(v, o.body, o.loader), { gz, entry } = packCore(code, info, o.sign ?? sign), m = o.raw ? { ...entry, ...o.raw } : entry; return { [m.file]: gz, [LIST]: JSON.stringify({ format: 1, addons: [], core: m }) }; };
const coreIn = (net) => JSON.parse(net[LIST]).core;

/** 가짜 리스 하나. 저장소를 이어서 쓰면 '다시 켜기'가 된다. 3초 넘게 기다리는 것은 fast가 아니면 저절로 끝나지 않는다 */
function risu({ store = memory(), net = {}, start = () => true, shell = "2.8.0", cdn = {}, fast = false, trouble = null, host = {}, opt = {} } = {}) {
  const ran = [], asked = [], timers = [], waited = [];
  let loads = 0; const h = { pluginStorage: store, loadPlugins: async () => { loads++; }, ...host };
  const up = createCoreAddon(h, {
    keys, shell, trouble, log: () => {}, hidden: () => false,
    importer: async (code, v) => { const r = start(v, code); if (r instanceof Error) throw r; ran.push(v); },
    timers: { setTimeout: (f, ms) => { waited.push(ms); if (ms >= 3000 && !fast) timers.push([f, ms]); else setTimeout(f, 0); return 0; }, setInterval: () => ({}) },
    asModule: async (url) => { const n = url.split("/").pop().split("?")[0]; asked.push([`cdn:${n}`, ""]); if (!cdn[n]) throw new Error("x"); return cdn[n]; },
    get: async (_, url, o = {}) => { const n = nameOf(url), f = net[n]; asked.push([n, o.range ?? ""]); if (!f) return { status: 404 };
      let b = Buffer.from(f); const m = /bytes=(\d+)-(\d+)/.exec(o.range ?? ""); if (m && !net.noRange) b = b.subarray(+m[1], +m[2] + 1); return new Response(b, { status: m ? 206 : 200 }); }, ...opt
  });
  return { up, ran, loads: () => loads, asked, store, timers, waited, files: () => asked.filter(([f]) => f.endsWith(".gz")), settle: async () => { for (const [f, ms] of timers.splice(0)) if (ms === 3000) f(); await new Promise((r) => setTimeout(r, 5)); await up.apply(); } };
}
const st = async (s) => normState(await s.getItem(STATE_KEY));
/** 이 버전이 잘 켜져 있는 기기의 저장소 */
const installed = async (v = "2.8.0") => { const a = risu({ net: release(v) }); assert.equal(await a.up.boot(), v); a.up.ready(); await a.settle(); return a.store; };

test("목록: 다른 애드온과 같은 목록에서 읽고, 모양이 맞는 것만 받는다. 파일 이름은 버전·확인값과 맞아야 한다", () => {
  assert.equal(LIST_URL, ADDON_MANIFEST_URL);
  const m = coreIn(release("2.8.1")), text = (o) => JSON.stringify({ format: 1, addons: [], core: { ...m, ...o } }); assert.deepEqual(parseCoreEntry(text()), m);
  for (const bad of [{ file: "../x.gz" }, { file: `core-2.8.2-${m.sha256.slice(0, 12)}.gz` }, { file: "https://evil.example/core-2.8.1-aaaaaaaaaaaa.gz" }, { sha256: "x" }, { size: 0 }, { size: 9e9 }, { loader: 0 }, { version: "2.8" }, { sig: undefined }, { sig: "x" }]) assert.equal(parseCoreEntry(text(bad)), null, JSON.stringify(bad));
  assert.equal(parseCoreEntry("<html>"), null); assert.equal(parseCoreEntry(JSON.stringify({ format: 1, addons: [] })), null);
  // 애드온 관리(옛 버전 포함)는 core 칸을 그냥 지나친다: 애드온으로 잘못 뜨거나 목록이 막히지 않는다
  assert.deepEqual(parseManifest(text()), { addons: [], errors: [] });
});

test("처음 설치: 코어를 받아서 바로 켠다. 다음부터는 저장된 것으로 켠다", async () => {
  const a = risu({ net: release("2.8.1") }); assert.equal(await a.up.boot(), "2.8.1"); assert.deepEqual(a.ran, ["2.8.1"]); assert.equal(a.up.status().stored, true); assert.equal(a.up.status().phase, "latest", "방금 받은 것을 또 바꾸라고 하지 않는다"); assert.equal(a.up.status().fresh, false, "처음 설치에는 바뀌었다고 알리지 않는다");
  assert.equal((await st(a.store)).try.n, 1); a.up.ready(); await a.settle(); const e = await st(a.store); assert.equal(e.cur.ok, true); assert.equal(e.try, null);
  const b = risu({ store: a.store }); assert.equal(await b.up.boot(), "2.8.1"); assert.deepEqual(b.asked, [], "인터넷이 없어도 켜진다");
});

test("처음 설치인데 받지 못하면: 두 번 더 해 보고, 그래도 안 되면 알리고 '다시 받기'를 기다린다", async () => {
  const net = {}, shown = []; let press = null, hid = 0;
  const trouble = { show: (s) => { if (s.phase === "downloading") return new Promise(() => {}); shown.push(s); return new Promise((r) => { press = r; }); }, hide: async () => { hid++; } };
  const a = risu({ net, trouble, opt: { timers: { setTimeout: (f, ms) => { if (ms < 60e3) setTimeout(f, 0); }, setInterval: () => ({}) } } }), p = a.up.boot();
  while (!shown.length) await new Promise((r) => setTimeout(r, 2));
  assert.equal(a.asked.filter(([f]) => f === LIST).length, 3); assert.equal(shown[0].phase, "error"); assert.ok(shown[0].error); assert.deepEqual(a.ran, []);
  Object.assign(net, release("2.8.1")); press("retry"); assert.equal(await p, "2.8.1"); assert.equal(hid, 1);
  // 누르지 않아도 5분마다 다시 받아 본다
  const b = risu({ net: {}, fast: true, trouble: { show: async () => new Promise(() => {}), hide: async () => {} } }), n2 = release("2.8.1"); let n = 0;
  const c = risu({ store: b.store, fast: true, trouble: { show: async () => new Promise(() => {}), hide: async () => {} }, opt: { get: async (_, url) => (++n < 6 ? null : new Response(n2[nameOf(url)])) } }); assert.equal(await c.up.boot(), "2.8.1"); assert.ok(c.waited.includes(5 * 60e3));
});

test("처음 받는 일이 길어지면 '받고 있어요'를 걸고, 다 받으면 치운다. 금방 받거나 받아 둔 것이 있으면 걸지 않는다", async () => {
  const mk = (o = {}) => { const shown = [], late = []; let hid = 0, go; const gate = new Promise((r) => { go = r; }), net = release("2.8.1");
    const a = risu({ trouble: { show: (s) => { shown.push(s.phase); return new Promise(() => {}); }, hide: async () => { hid++; } }, ...o, opt: { get: async (_, url) => { if (o.slow) await gate; return new Response(net[nameOf(url)]); }, timers: { setTimeout: (f, ms) => { if (ms === 4000) late.push(f); else if (ms < 3000) setTimeout(f, 0); return 0; }, setInterval: () => ({}) } } });
    return { a, shown, late, go, hid: () => hid }; };
  const x = mk({ slow: true }), p = x.a.up.boot(); while (!x.late.length) await new Promise((r) => setTimeout(r, 2)); x.late[0](); assert.deepEqual(x.shown, ["downloading"]); x.go(); assert.equal(await p, "2.8.1"); assert.equal(x.hid(), 1);
  const y = mk(); await y.a.up.boot(); y.late.forEach((f) => f()); assert.deepEqual(y.shown, [], "이미 켜졌으면 늦게 온 알림은 버린다");
  const z = mk({ store: await installed("2.8.1") }); await z.a.up.boot(); assert.equal(z.late.length, 0);
});

test("예비 길이 답 없이 멈춰도 끊고 다음으로 간다", async () => {
  const a = risu({ store: await installed(), fast: true, opt: { get: async () => null, asModule: () => new Promise(() => {}) } }); await a.up.boot(); assert.equal((await a.up.check()).phase, "error"); assert.ok(a.waited.includes(60e3));
});

test("저장할 곳이 없거나 꽉 차도 이번에는 켠다", async () => {
  const full = memory(), set = full.setItem; full.setItem = async (k, v) => { if (k.startsWith("dusk.core.code")) throw new Error("QuotaExceededError"); return set(k, v); };
  const dead = { getItem: async () => { throw new Error("x"); }, setItem: async () => { throw new Error("x"); } };
  for (const [name, store] of Object.entries({ full, dead })) { const a = risu({ store, net: release("2.8.1") }); assert.equal(await a.up.boot(), "2.8.1", name); assert.equal(a.up.status().stored, false); assert.equal(await a.up.failed(), false, "저장하지 못했으면 되풀이해 켜지 않는다"); assert.equal(a.loads(), 0); }
});

test("허브로 받지 못하면 jsDelivr의 모듈로 받는다(목록과 코어 모두)", async () => {
  const net = release("2.8.1"), m = coreIn(net), cdn = { "addons.json.mjs": net[LIST], [m.file.replace(/\.gz$/, ".mjs")]: Buffer.from(net[m.file]).toString("base64") };
  const a = risu({ cdn }); assert.equal(await a.up.boot(), "2.8.1");
  // 허브가 엉뚱한 글을 주어도(200) 마찬가지다
  const b = risu({ net: { [LIST]: "<html>", [m.file]: zlib.gzipSync("다른 것") }, cdn }); assert.equal(await b.up.boot(), "2.8.1");
  // 이 길로 온 것도 확인값이 달라지면 버린다
  const c = risu({ store: await installed(), net: { [LIST]: net[LIST] }, cdn: { [m.file.replace(/\.gz$/, ".mjs")]: zlib.gzipSync("다른 것").toString("base64") } }); await c.up.boot(); assert.equal((await c.up.check()).phase, "error");
});

test("우리 열쇠로 서명하지 않은 코어는 받지 않는다", async () => {
  const other = newKey(), good = release("2.8.1"), man = coreIn(good), evil = release("2.8.9", { body: "evil()" }), em = coreIn(evil), store = await installed(), put = (net, core) => ({ ...net, [LIST]: JSON.stringify({ format: 1, addons: [], core }) });
  const cases = {
    "다른 열쇠": release("2.8.1", { sign: other.sign }), "서명 없음": release("2.8.1", { raw: { sig: undefined } }), "맞는 서명을 다른 코어에": put(evil, { ...em, sig: man.sig }),
    "버전만 올림": put(good, { ...man, version: "2.9.0", file: man.file.replace("2.8.1", "2.9.0") }), "시작점 번호만 올림": put(good, { ...man, loader: 9 })
  };
  for (const [name, net] of Object.entries(cases)) for (const want of [false, true]) {
    const a = risu({ store: memory(Object.fromEntries(store.m)), net }); await a.up.boot(); const s = await a.up.check({ want });
    assert.equal(s.phase, "error", name); assert.equal(s.pending, "", name); assert.equal(s.latest, "", name); assert.equal(a.files().length, 0, `${name}: 코어는 받지도 않는다`);
    const b = risu({ store: a.store, net }); assert.equal(await b.up.boot(), "2.8.0", name);
  }
  // 처음 설치에서도 켜지 않는다
  const first = risu({ net: cases["다른 열쇠"], trouble: { show: () => new Promise(() => {}) }, opt: { timers: { setTimeout: (f, ms) => { if (ms < 60e3) setTimeout(f, 0); }, setInterval: () => ({}) } } }); first.up.boot(); await new Promise((r) => setTimeout(r, 40)); assert.deepEqual(first.ran, []); assert.match(first.up.status().error, /확인하지 못해서/);
  // 목록은 진짜인데 코어를 바꿔치기해도 확인값에서 걸린다
  const swap = risu({ store: memory(Object.fromEntries(store.m)), net: { ...good, [man.file]: evil[em.file] } }); await swap.up.boot(); assert.equal((await swap.up.check()).phase, "error"); assert.equal(swap.up.status().pending, "");
  // 그 뒤에 진짜가 오면 받는다
  const d = risu({ store: swap.store, net: good }); await d.up.boot(); assert.equal((await d.up.check()).phase, "pending");
});

test("새 버전은 받아 두기만 한다. 다시 켜면 새 코어다", async () => {
  const s = await installed(), a = risu({ store: s, net: release("2.8.1") }); assert.equal(await a.up.boot(), "2.8.0");
  const r = await a.up.check(); assert.equal(r.phase, "pending"); assert.equal(r.pending, "2.8.1"); assert.equal(r.running, "2.8.0"); assert.deepEqual(a.ran, ["2.8.0"]);
  const b = risu({ store: s, net: release("2.8.1") }); await b.up.boot(); assert.deepEqual(b.ran, ["2.8.1"]); assert.equal(b.up.status().fresh, true);
  b.up.ready(); await b.settle(); assert.equal((await b.up.check()).phase, "latest"); assert.equal(b.up.status().back, "2.8.0");
});

test("두 자리를 번갈아 쓴다: 켜져 있는 코어의 자리는 덮지 않고, 앞 버전이 남는다", async () => {
  const s = await installed(), slots = [(await st(s)).cur.slot];
  for (const v of ["2.8.1", "2.8.2", "2.8.3"]) {
    const a = risu({ store: s, net: release(v) }); await a.up.boot(); a.up.ready(); await a.settle(); const run = a.up.status().running;
    await a.up.check(); const e = await st(s); slots.push(e.cur.slot); assert.equal(e.prev.version, run); assert.notEqual(e.cur.slot, e.prev.slot);
  }
  assert.deepEqual(slots, slots[0] === "b" ? ["b", "a", "b", "a"] : ["a", "b", "a", "b"]);
});

test("켜지지 않는 코어: 문법 오류는 바로, 도는 중 오류는 두 번, 멈춤은 세 번이면 앞 버전으로", async () => {
  const got = async () => { const s = await installed(), a = risu({ store: s, net: release("2.8.1") }); await a.up.boot(); await a.up.check(); return s; };
  // 문법 오류
  const s = await got(), b = risu({ store: s, net: release("2.8.1"), start: (v) => (v === "2.8.1" ? new SyntaxError("x") : true) }); await b.up.boot();
  assert.deepEqual(b.ran, ["2.8.0"]); assert.equal(b.up.status().fell, "2.8.1"); assert.equal((await b.up.check()).phase, "skipped"); assert.equal(b.files().length, 0);   // 고장 난 버전을 되풀이해 받지 않는다
  const f = risu({ store: s, net: release("2.8.2") }); await f.up.boot(); assert.equal((await f.up.check()).phase, "pending");   // 고친 버전은 받는다
  // 켜지긴 하는데 초기화에서 오류
  const c = await got(); for (let i = 0; i < 2; i++) { const d = risu({ store: c }); await d.up.boot(); assert.deepEqual(d.ran, ["2.8.1"]); assert.equal(await d.up.failed(), true); assert.equal(d.loads(), 1); }
  const d = risu({ store: c }); await d.up.boot(); assert.deepEqual(d.ran, ["2.8.0"]);
  // 말없이 멈춤(ready도 failed도 오지 않음)
  const g = await got(); for (let i = 0; i < 3; i++) { const h = risu({ store: g }); await h.up.boot(); assert.deepEqual(h.ran, ["2.8.1"]); }
  const h = risu({ store: g }); await h.up.boot(); assert.deepEqual(h.ran, ["2.8.0"]); assert.equal(h.up.status().fell, "2.8.1");
});

test("물러날 앞 버전이 없는 첫 코어가 고장 나면: 되풀이해 켜지 않고 알린다. 눌러서 다시 켜 볼 수 있고, 고친 버전은 알아서 받는다", async () => {
  const net = release("2.8.1"), store = memory(); let ok = false; const start = (v) => (v === "2.8.1" && !ok ? new SyntaxError("x") : true);
  const run = () => { const shown = []; let press; const a = risu({ store, net, start, trouble: { show: (x) => { if (x.phase === "downloading") return new Promise(() => {}); shown.push(x); return new Promise((r) => { press = r; }); }, hide: async () => {} } }); return { a, shown, press: () => press("retry"), see: async () => { while (!shown.length) await new Promise((r) => setTimeout(r, 2)); } }; };
  const x = run(), p = x.a.up.boot(); await x.see(); assert.equal(x.shown[0].phase, "skipped"); assert.equal(x.shown[0].version, "2.8.1"); assert.deepEqual(x.a.ran, []); assert.equal(x.a.files().length, 1);
  const y = run(); y.a.up.boot(); await y.see(); assert.equal(y.a.files().length, 0, "다시 켜도 같은 고장 난 것을 또 받지 않는다");
  ok = true; x.press(); assert.equal(await p, "2.8.1");
  ok = false; const s2 = memory(), z = risu({ store: s2, net, start, trouble: { show: () => new Promise(() => {}) } }); z.up.boot(); await new Promise((r) => setTimeout(r, 30)); assert.equal((await st(s2)).bad["2.8.1"], "crash");
  const w = risu({ store: s2, net: release("2.8.2"), start }); assert.equal(await w.up.boot(), "2.8.2");
});

test("켜다가 오류가 나면 스스로 다시 켜지만, 되풀이하지 않는다", async () => {
  const s = await installed(), a = risu({ store: s, net: release("2.8.1") }); await a.up.boot(); assert.equal(await a.up.failed(), false); assert.equal(a.loads(), 0);   // 잘 켜진 적 있는 코어면 하지 않는다
  await a.up.check(); let n = 0; for (let i = 0; i < 6; i++) { const b = risu({ store: s }); await b.up.boot(); if (await b.up.failed()) n++; } assert.equal(n, 2);
  // 횟수를 적지 못하는 저장소에서도 하지 않는다
  const s2 = await installed(), c = risu({ store: s2, net: release("2.8.1") }); await c.up.boot(); await c.up.check(); const d = risu({ store: s2 }); await d.up.boot(); s2.setItem = async () => { throw new Error("x"); }; assert.equal(await d.up.failed(), false); assert.equal(d.loads(), 0);
});

test("한 번 제대로 켜졌던 코어는 멈춘 횟수를 세지 않는다", async () => {
  const s = await installed("2.8.1"); for (let i = 0; i < 6; i++) { const c = risu({ store: s }); await c.up.boot(); assert.deepEqual(c.ran, ["2.8.1"]); }
});

test("받은 파일이 목록과 다르면 저장하지 않는다", async () => {
  const good = release("2.8.1"), name = coreIn(good).file;
  for (const net of [{ ...good, [name]: zlib.gzipSync("다른 것") }, { ...good, [name]: Buffer.from(good[name]).subarray(0, 40) }, { [LIST]: good[LIST] }]) {
    const s = await installed(), before = [...s.m.values()].join(), a = risu({ store: s, net }); await a.up.boot(); const r = await a.up.check(); assert.equal(r.phase, "error"); assert.ok(r.error); assert.equal([...s.m.values()].join(), before);
  }
});

test("저장 공간이 모자라거나 저장하다 끊겨도 켜던 코어는 그대로다", async () => {
  const s = await installed("2.8.1"), b = risu({ store: s, net: release("2.8.2") }); await b.up.boot();
  const set = s.setItem; s.setItem = async (k, v) => { if (k.startsWith("dusk.core.code")) { s.m.set(k, String(v).slice(0, 50)); throw new Error("QuotaExceededError"); } return set(k, v); };
  const r = await b.up.check(); assert.equal(r.phase, "error"); assert.match(r.error, /공간/);
  s.setItem = set; const c = risu({ store: s }); await c.up.boot(); assert.deepEqual(c.ran, ["2.8.1"]);
});

test("저장된 코어가 깨졌으면 앞 버전으로, 그것도 없으면 다시 받아서 켠다", async () => {
  const s = await installed(), a = risu({ store: s, net: release("2.8.1") }); await a.up.boot(); await a.up.check(); const e = await st(s);
  await s.setItem(slotKey(e.cur.slot), toB64(zlib.gzipSync("깨짐"))); const b = risu({ store: s, net: release("2.8.1") }); await b.up.boot(); assert.deepEqual(b.ran, ["2.8.0"]); assert.equal(b.up.status().fell, ""); assert.equal((await b.up.check()).phase, "pending");
  for (const k of ["a", "b"]) await s.setItem(slotKey(k), "???"); const c = risu({ store: s, net: release("2.8.1") }); assert.equal(await c.up.boot(), "2.8.1");
});

test("큰 코어는 3MB씩 나눠 받고, 나눠 주지 않는 곳에서 통째로 와도 된다", async () => {
  const big = Array.from({ length: 160000 }, (_, i) => sha(String(i))).join(""), net = release("2.8.1", { body: `/*${big}*/` }), gz = coreIn(net).gz; assert.ok(gz > 3e6);
  for (const noRange of [false, true]) {
    const a = risu({ net: { ...net, noRange } }); assert.equal(await a.up.boot(), "2.8.1", String(noRange));
    assert.equal(a.files().length, noRange ? 1 : Math.ceil(gz / 3e6)); assert.ok(a.files().every(([, r]) => { const [x, y] = r.slice(6).split("-"); return y - x < 4e6; }));
  }
});

test("알아서 업데이트를 끄면 알리기만 하고, 받기를 누르면 받는다", async () => {
  const s = await installed(), a = risu({ store: s, net: release("2.8.1") }); await a.up.boot(); await a.up.setAuto(false);
  const r = await a.up.check(); assert.equal(r.phase, "available"); assert.equal(r.auto, false); assert.equal((await st(s)).cur.version, "2.8.0"); assert.equal((await a.up.check({ want: true })).phase, "pending");
  // 꺼 두었어도 켤 코어가 하나도 없으면 받아서 켠다
  const t = memory({ [STATE_KEY]: '{"auto":false}' }), b = risu({ store: t, net: release("2.8.1") }); assert.equal(await b.up.boot(), "2.8.1"); assert.equal(b.up.status().auto, false);
});

test("되돌리기: 다음에 켤 때 앞 버전이고, 그 버전은 다시 받지 않는다. 눌러서 다시 받을 수는 있다", async () => {
  const s = await installed(), a = risu({ store: s, net: release("2.8.1") }); await a.up.boot(); assert.equal(await a.up.revert(), "", "물러날 곳이 없다"); await a.up.check();
  const b = risu({ store: s, net: release("2.8.1") }); await b.up.boot(); b.up.ready(); await b.settle(); assert.equal(await b.up.revert(), "2.8.0"); assert.equal(b.up.status().next, "2.8.0");
  const c = risu({ store: s, net: release("2.8.1") }); await c.up.boot(); assert.deepEqual(c.ran, ["2.8.0"]); assert.equal(c.up.status().fell, ""); assert.equal((await c.up.check()).phase, "skipped"); assert.equal((await c.up.check({ want: true })).phase, "pending");
  const d = risu({ store: s, net: release("2.8.2") }); await d.up.boot(); assert.deepEqual(d.ran, ["2.8.1"]); assert.equal((await d.up.check()).phase, "pending");
});

test("시작점이 더 새것이어야 하는 코어는 받지 않고 + 버튼을 안내한다", async () => {
  const s = await installed(), a = risu({ store: s, net: release("2.9.0", { loader: LOADER + 1 }) }); await a.up.boot(); assert.equal((await a.up.check()).phase, "reinstall"); assert.equal((await st(s)).cur.version, "2.8.0"); assert.equal(a.files().length, 0);
});

test("+ 를 눌러 시작점만 새것이 되면: 새 코어부터 받아서 켜고, 늦거나 못 받으면 있던 것으로 켠다", async () => {
  const s = await installed("2.8.1"), a = risu({ store: s, shell: "2.8.2", net: release("2.8.2") }); assert.equal(await a.up.boot(), "2.8.2"); assert.deepEqual(a.ran, ["2.8.2"]); assert.equal(a.up.status().phase, "latest");
  const off = risu({ store: await installed("2.8.1"), shell: "2.8.2" }); assert.equal(await off.up.boot(), "2.8.1");
  // 답이 오지 않으면 15초만 기다린다
  const slow = risu({ store: await installed("2.8.1"), shell: "2.8.2", fast: true, opt: { get: () => new Promise(() => {}) } }); assert.equal(await slow.up.boot(), "2.8.1"); assert.ok(slow.waited.includes(15e3));
  // 받아 둔 코어가 시작점보다 새것이면(평소) 기다리지 않는다
  const n = risu({ store: await installed("2.8.3"), shell: "2.8.2", net: release("2.8.4") }); assert.equal(await n.up.boot(), "2.8.3"); assert.deepEqual(n.asked, []);
});

test("2.8.1이 받아 둔 본체가 있는 기기: 같은 저장 자리를 이어 쓴다. 더 옛것은 켜지 않는다", async () => {
  const { code, info } = made("2.8.1"), old = { auto: true, cur: { version: "2.8.1", sha256: info.sha256, slot: "b", size: info.size, ok: true }, prev: null, bad: {}, try: null, fell: null };
  const s = memory({ [STATE_KEY]: JSON.stringify(old), [slotKey("b")]: toB64(zlib.gzipSync(code)) }), a = risu({ store: s, shell: "2.8.2" }); assert.equal(await a.up.boot(), "2.8.1");
  assert.deepEqual(bootOrder(normState({ cur: { ...old.cur, version: "2.7.8" } })), []);
});

test("저장소에 적을 수 없으면 새 코어를 시험해 보지 않는다", async () => {
  const s = await installed(), b = risu({ store: s, net: release("2.8.1") }); await b.up.boot(); await b.up.check(); s.setItem = async () => { throw new Error("x"); };
  const c = risu({ store: s }); await c.up.boot(); assert.deepEqual(c.ran, ["2.8.0"]);
});

test("같은 때 여러 번 확인해도 한 번만 받는다", async () => {
  const a = risu({ store: await installed(), net: release("2.8.1") }); await a.up.boot(); await Promise.all([a.up.check(), a.up.check(), a.up.checkSoon()]); assert.equal(a.files().length, 1);
});

test("상태 규칙: 이상한 값은 버리고, 자리는 물러날 것을 피한다", () => {
  const s = normState('{"cur":{"version":"2.8.1","sha256":"x","slot":"a"},"bad":{"no":1,"2.8.1":"user"},"auto":false}'); assert.equal(s.cur, null); assert.deepEqual(s.bad, { "2.8.1": "user" }); assert.equal(s.auto, false);
  const h = "a".repeat(64), t = normState({ cur: { version: "2.8.1", sha256: h, slot: "b", size: 1, ok: true } }); assert.equal(freeSlot(t), "a");
  placeNew(t, { version: "2.8.2", sha256: h, size: 1 }, "a"); assert.deepEqual(bootOrder(t).map((e) => e.version), ["2.8.2", "2.8.1"]);
  t.try = { version: "2.8.2", n: 3, fails: 0 }; assert.equal(judgeTries(t), true); assert.deepEqual(bootOrder(t).map((e) => e.version), ["2.8.1"]);
  const b = Uint8Array.from({ length: 70000 }, (_, i) => i % 256); assert.deepEqual(fromB64(toB64(b)), b);
});

// ── 켜지 못할 때의 안내 ──
test("안내: 메뉴에 자리를 걸고, 누르면 까닭과 할 일을 보여 준다. 코어가 켜지면 메뉴와 화면을 치운다", async () => {
  for (const p of ["error", "skipped", "reinstall", "idle", "downloading"]) { const x = troubleText({ phase: p, error: "까닭", version: "2.8.2" }); assert.ok(x.t && x.s && x.b, p); } assert.match(troubleText({ phase: "reinstall" }).s, /\+ 를/); assert.equal(troubleText({ phase: "error", error: "까닭" }).d, "까닭");
  const mk = (tag) => ({ tag, kids: [], attrs: {}, append(...k) { this.kids.push(...k); }, replaceChildren(...k) { this.kids = k; }, setAttribute(k, v) { this.attrs[k] = v; }, remove() { this.gone = true; } }), body = mk("body"), doc = { body, createElement: mk };
  const calls = [], opens = []; let id = 0; const host = { registerSetting: async (n, cb) => { opens.push(cb); return { id: `s${++id}` }; }, registerButton: async (o, cb) => { opens.push(cb); return { id: `b${++id}` }; }, unregisterUIPart: async (x) => { calls.push(x); }, showContainer: async (m) => { calls.push(m); }, hideContainer: async () => { calls.push("hide"); } };
  const t = createTrouble(host, { doc }), p = t.show({ phase: "error", error: "까닭" }); assert.equal(opens.length, 2); await opens[1](); assert.deepEqual(calls, ["fullscreen"]);
  const texts = (e) => [e.textContent, ...e.kids.flatMap(texts)].filter(Boolean), btns = (e) => [e, ...e.kids.flatMap(btns)].filter((x) => x.tag === "button"), root = body.kids[0]; assert.ok(texts(root).includes("까닭"));
  btns(root)[0].onclick(); assert.equal(await p, "retry"); assert.equal(btns(root)[0].disabled, true);
  t.show({ phase: "error" }); assert.equal(opens.length, 2, "메뉴는 한 번만 단다"); assert.equal(btns(root)[0].disabled, false);
  t.show({ phase: "downloading" }); assert.equal(btns(root)[0].disabled, true); assert.ok(texts(root).includes("Dusk를 받고 있어요"));
  await t.hide(); assert.deepEqual(calls.slice(1).sort(), ["b2", "hide", "s1"]); assert.equal(root.gone, true);
});

// ── 올리기 ──
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "dusk-core-test-")), readAll = (d) => Object.fromEntries(fs.readdirSync(d).filter((f) => f.startsWith("core-")).map((f) => [f, fs.readFileSync(path.join(d, f))]));
test("올리기: 서명한 줄과 파일을 만들고, 옛 코어는 하나만 남긴다. 버전이 그대로면 올라가 있는 것을 둔다", () => {
  const put = (v, was, o = {}) => { const d = tmp(); try { const { code, info } = made(v, o.body); const r = placeCore(d, code, info, { old: was?.files, pub: was?.entry, ...W, ...o.w }); return { ...r, files: readAll(d) }; } finally { fs.rmSync(d, { recursive: true, force: true }); } };
  const a = put("2.8.2"); assert.equal(signedOk(a.entry, keys), true); assert.deepEqual(Object.keys(a.files).sort(), [a.entry.file, a.entry.file.replace(".gz", ".mjs")].sort());
  assert.equal(sha(zlib.gunzipSync(a.files[a.entry.file])), a.entry.sha256); assert.equal(sha(zlib.gunzipSync(Buffer.from(/default "(.*)";/.exec(a.files[a.entry.file.replace(".gz", ".mjs")])[1], "base64"))), a.entry.sha256);
  // 코어를 고치지 않고 애드온만 올릴 때: 열쇠가 없어도 되고, 빌드가 달라졌어도 올라가 있는 것을 둔다
  const same = put("2.8.2", a, { body: "other()", w: { sign: () => { throw new Error("서명하면 안 된다"); } } }); assert.deepEqual(same.entry, a.entry); assert.equal(same.held, true); assert.equal(same.changed, true); assert.deepEqual(same.files[a.entry.file], a.files[a.entry.file]);
  const forged = put("2.8.2", { ...a, entry: { ...a.entry, sig: "0".repeat(128) } }); assert.equal(forged.held, false); assert.equal(signedOk(forged.entry, keys), true, "서명이 틀린 줄은 다시 서명한다");
  let cur = a; for (const v of ["2.8.3", "2.8.9", "2.8.10"]) cur = put(v, cur); assert.deepEqual(Object.keys(cur.files).filter((f) => f.endsWith(".gz")).map((f) => f.split("-")[1]).sort(), ["2.8.10", "2.8.9"]); assert.equal(KEEP, 2); assert.equal(Object.keys(cur.files).filter((f) => f.endsWith(".mjs")).length, 1);
  assert.throws(() => put("2.8.3", cur), /더 새 코어/);
  const { code, info } = made("2.8.4"); assert.throws(() => packCore(`${code} `, info, sign), /서로 달라요/); assert.throws(() => packCore(`${code}가`, info, sign), /ASCII/);
});

test("애드온 모듈을 정리할 때 코어 파일은 건드리지 않는다", () => {
  const d = tmp(); try { const dist = path.join(d, "addons/dist"); fs.mkdirSync(dist, { recursive: true }); const h = "a".repeat(64); for (const f of [`x.${h.slice(0, 12)}.mjs`, "x.000000000000.mjs", "core-2.8.2-aaaaaaaaaaaa.mjs", "core-2.8.2-aaaaaaaaaaaa.gz"]) fs.writeFileSync(path.join(dist, f), "1");
    assert.deepEqual(pruneModules(d, { addons: [{ id: "x", sha256: h }] }).removed, ["x.000000000000.mjs"]); assert.equal(fs.readdirSync(dist).length, 3);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test("2.8.0~2.8.1에서 넘어오는 길: 그 버전이 읽는 목록에 '+ 를 눌러 달라'가 뜨고, 시작점이 그대로면 건드리지 않는다", () => {
  const d = tmp(), json = () => JSON.parse(fs.readFileSync(path.join(d, "core.json"), "utf8")); try {
    fs.writeFileSync(path.join(d, "core-2.8.1-aaaaaaaaaaaa.gz"), "1"); fs.writeFileSync(path.join(d, "installer.json"), "{}"); fs.writeFileSync(path.join(d, "dusk_atelier.js"), "옛 설치 파일");
    const e = coreIn(release("2.8.2")); assert.throws(() => writeBridge(d, "새 시작점", undefined, { keys }), /서명된 코어/); assert.throws(() => writeBridge(d, "새 시작점", { ...e, sig: "0".repeat(128) }, { keys }), /서명된 코어/);
    assert.equal(writeBridge(d, "새 시작점", e, { keys }), true); assert.deepEqual(fs.readdirSync(d).sort(), ["core.json", "dusk_atelier.js"]); assert.equal(fs.readFileSync(path.join(d, "dusk_atelier.js"), "utf8"), "새 시작점");
    // 2.8.1의 시작점이 보는 것: 모양과 서명이 맞고(같은 열쇠·같은 글), 시작점 번호가 자기(1)보다 높다
    assert.deepEqual(json(), e); assert.ok(json().loader > 1); assert.equal(signedOk(json(), keys), true);
    assert.equal(writeBridge(d, "새 시작점", coreIn(release("2.8.3")), { keys }), false); assert.equal(json().version, "2.8.2");
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test("지금 빌드한 파일: 설치 파일은 작은 시작점이고, 코어는 따로 있다. 둘의 버전도 따로다", () => {
  const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), "utf8"), file = read("dusk_atelier.js"), core = read("addons/core.js"), info = JSON.parse(read("addons/core.json")), v = JSON.parse(read("package.json")).version;
  assert.ok(file.length < 60e3, `시작점이 ${file.length}자예요`); assert.equal(/^\/\/@version (\S+)$/m.exec(file)[1], SHELL_VERSION); assert.ok(cmpVer(SHELL_VERSION, v) <= 0, "시작점 버전은 코어보다 앞설 수 없다"); assert.match(file.slice(0, 512), /\/\/@version \S+/);
  assert.equal(/^\/\/@update-url (\S+)$/m.exec(file)[1], "https://raw.githubusercontent.com/Pyser08/Dusk-Atelier/main/dusk_atelier.js"); assert.ok(file.includes("dusk-atelier-plugin-frame"));
  assert.equal(info.version, v); assert.equal(info.loader, LOADER); const { entry } = packCore(core, info, sign); assert.equal(entry.version, v); assert.ok(entry.gz < 4e6 * 3);
});
