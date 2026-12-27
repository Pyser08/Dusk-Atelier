// 본체 자동 업데이트(2.8.0): 시작점 src/boot/coreupdate.js, 올리기 tools/publish-core.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { createHash, generateKeyPairSync } from "node:crypto";
import { LOADER, CORE_BASE, STATE_KEY, bootOrder, coreMark, createCoreUpdater, freeSlot, fromB64, judgeTries, normState, parseCoreManifest, placeNew, slotKey, toB64 } from "../src/boot/coreupdate.js";
import { CORE_END, coreOf, coreSigner, publicHex, signedOk } from "../tools/corefile.mjs";
import { KEEP, packCore, writeCore } from "../tools/publish-core.mjs";

// 시험은 진짜 열쇠를 쓰지 않는다: 그때그때 만든 열쇠
const newKey = () => { const k = generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey, pub = publicHex(k); return { pub, sign: coreSigner({ pem: k.export({ type: "pkcs8", format: "pem" }), keys: [pub] }) }; };
const KEY = newKey(), keys = [KEY.pub], sign = KEY.sign, W = { sign, keys };
const sha = (b) => createHash("sha256").update(b).digest("hex");
const built = (v, body = `run(${JSON.stringify(v)})`) => `//@name x\n(()=>{const __DUSK_BUILTIN__=()=>{\n${coreMark(v)}${body}${CORE_END}};})()\n`;
const memory = (init = {}) => { const m = new Map(Object.entries(init)); return { m, getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } }; };

/** 가짜 리스 하나. 저장소를 이어서 쓰면 '다시 켜기'가 된다 */
function risu({ store = memory(), builtin = "2.8.0", net = {}, start = () => true, over = {} } = {}) {
  const ran = [], asked = [], timers = [];
  let loads = 0; const host = { pluginStorage: store, loadPlugins: async () => { loads++; }, ...over.host };
  const up = createCoreUpdater(host, {
    keys, builtin, runBuiltin: () => ran.push(`설치본 ${builtin}`), log: () => {}, hidden: () => false,
    importer: async (code, v) => { const r = start(v, code); if (r instanceof Error) throw r; ran.push(v); },
    timers: { setTimeout: (f, ms) => { if (ms >= 3000) timers.push([f, ms]); else setTimeout(f, 0); return 0; }, setInterval: () => ({}) },
    get: async (_, url, o = {}) => { asked.push([url.slice(CORE_BASE.length).split("?")[0], o.range ?? ""]); const f = net[url.slice(CORE_BASE.length).split("?")[0]]; if (!f) return { status: 404 };
      let b = Buffer.from(f); const m = /bytes=(\d+)-(\d+)/.exec(o.range ?? ""); if (m && !net.noRange) b = b.subarray(+m[1], +m[2] + 1); return new Response(b, { status: m ? 206 : 200 }); }, ...over.opt
  });
  return { up, ran, loads: () => loads, asked, store, timers, settle: async () => { for (const [f, ms] of timers.splice(0)) if (ms === 3000) f(); await new Promise((r) => setTimeout(r, 5)); await up.apply(); } };
}
const release = (v, o = {}) => { const { gz, manifest } = packCore(built(v, o.body), v, o.sign ?? sign), m = o.raw ? { ...manifest, ...o.raw } : o.man ? (o.sign ?? sign)({ ...manifest, ...o.man }) : manifest; return { [m.file]: gz, "core.json": JSON.stringify(m) }; };
const st = async (s) => normState(await s.getItem(STATE_KEY));

test("목록: 모양이 맞는 것만 받고, 파일 이름은 버전·확인값과 맞아야 한다", () => {
  const { manifest: m } = packCore(built("2.8.1"), "2.8.1", sign);
  assert.deepEqual(parseCoreManifest(JSON.stringify(m)), m);
  for (const bad of [{ file: "../x.gz" }, { file: `core-2.8.2-${m.sha256.slice(0, 12)}.gz` }, { file: "https://evil.example/core-2.8.1-aaaaaaaaaaaa.gz" }, { sha256: "x" }, { size: 0 }, { size: 9e9 }, { loader: 0 }, { version: "2.8" }, { sig: undefined }, { sig: "" }, { sig: "zz".repeat(64) }]) assert.equal(parseCoreManifest(JSON.stringify({ ...m, ...bad })), null, JSON.stringify(bad));
  assert.equal(parseCoreManifest("<html>"), null);
});

test("우리 열쇠로 서명하지 않은 새 버전은 받지 않는다", async () => {
  const other = newKey(), good = release("2.8.1"), man = JSON.parse(good["core.json"]), evil = release("2.8.9", { body: "evil()" }), em = JSON.parse(evil["core.json"]);
  const cases = {
    "다른 열쇠": release("2.8.1", { sign: other.sign }), "서명 없음": release("2.8.1", { raw: { sig: undefined } }), "맞는 서명을 다른 본체에": { ...evil, "core.json": JSON.stringify({ ...em, sig: man.sig }) },
    "버전만 올림": { ...good, "core.json": JSON.stringify({ ...man, version: "2.9.0", file: man.file.replace("2.8.1", "2.9.0") }) }, "시작점 번호만 올림": { ...good, "core.json": JSON.stringify({ ...man, loader: 9 }) }
  };
  for (const [name, net] of Object.entries(cases)) for (const want of [false, true]) {
    const a = risu({ net }); await a.up.boot(); const s = await a.up.check({ want });
    assert.equal(s.phase, "error", name); assert.equal(s.pending, "", name); assert.equal(s.latest, "", name); assert.deepEqual(a.asked.map((x) => x[0]), ["core.json"], `${name}: 본체는 받지도 않는다`); assert.equal([...a.store.m.keys()].some((k) => /code/.test(k)), false, name);
    const b = risu({ store: a.store, net }); assert.equal(await b.up.boot(), "2.8.0", name);
  }
  // 목록은 진짜인데 본체를 바꿔치기해도 확인값에서 걸린다
  const swap = risu({ net: { ...good, [man.file]: evil[em.file] } }); await swap.up.boot(); assert.equal((await swap.up.check()).phase, "error"); assert.equal(swap.up.status().pending, "");
  // 그 뒤에 진짜가 오면 받는다
  const c = risu({ net: cases["다른 열쇠"] }); await c.up.boot(); await c.up.check(); const d = risu({ store: c.store, net: good }); await d.up.boot(); assert.equal((await d.up.check()).phase, "pending");
});

test("처음: 설치된 본체로 켜고, 새 버전은 받아 두기만 한다. 다시 켜면 새 본체다", async () => {
  const a = risu({ net: release("2.8.1") });
  assert.equal(await a.up.boot(), "2.8.0"); assert.deepEqual(a.ran, ["설치본 2.8.0"]);
  const s = await a.up.check(); assert.equal(s.phase, "pending"); assert.equal(s.pending, "2.8.1"); assert.equal(s.running, "2.8.0");
  const b = risu({ store: a.store, net: release("2.8.1") });
  await b.up.boot(); assert.deepEqual(b.ran, ["2.8.1"]);
  assert.equal((await st(a.store)).try.n, 1);   // 아직 시험 중
  b.up.ready(); await b.settle();
  const e = await st(a.store); assert.equal(e.cur.ok, true); assert.equal(e.try, null);
  assert.equal((await b.up.check()).phase, "latest"); assert.equal(b.up.status().back, "2.8.0");
});

test("두 자리를 번갈아 쓴다: 켜져 있는 본체의 자리는 덮지 않고, 앞 버전이 남는다", async () => {
  let s = memory(), slots = [];
  for (const v of ["2.8.1", "2.8.2", "2.8.3"]) {
    const a = risu({ store: s, net: release(v) }); await a.up.boot(); a.up.ready(); await a.settle(); const run = a.up.status().running, was = (await st(s)).cur;
    await a.up.check(); const e = await st(s); slots.push(e.cur.slot);
    if (was && run !== "2.8.0") { assert.equal(e.prev.version, run); assert.notEqual(e.cur.slot, e.prev.slot); }
  }
  assert.deepEqual(slots, slots[0] === "b" ? ["b", "a", "b"] : ["a", "b", "a"]);
});

test("켜지지 않는 본체: 문법 오류는 바로, 도는 중 오류는 두 번, 멈춤은 세 번이면 앞 버전으로", async () => {
  // 문법 오류
  const a = risu({ net: release("2.8.1") }); await a.up.boot(); await a.up.check();
  const b = risu({ store: a.store, net: release("2.8.1"), start: () => new SyntaxError("x") }); await b.up.boot();
  assert.deepEqual(b.ran, ["설치본 2.8.0"]); assert.equal(b.up.status().fell, "2.8.1"); assert.equal((await b.up.check()).phase, "skipped");
  assert.equal(b.asked.filter(([f]) => f.endsWith(".gz")).length, 0);   // 고장 난 버전을 되풀이해 받지 않는다
  const f = risu({ store: a.store, net: release("2.8.2") }); await f.up.boot(); assert.equal((await f.up.check()).phase, "pending");   // 고친 버전은 받는다
  // 켜지긴 하는데 초기화에서 오류
  const c = risu({ net: release("2.8.1") }); await c.up.boot(); await c.up.check();
  for (let i = 0; i < 2; i++) { const d = risu({ store: c.store }); await d.up.boot(); assert.deepEqual(d.ran, ["2.8.1"]); assert.equal(d.up.status().fresh, true); assert.equal(await d.up.failed(), true); assert.equal(d.loads(), 1); }
  const d = risu({ store: c.store }); await d.up.boot(); assert.deepEqual(d.ran, ["설치본 2.8.0"]);
  // 말없이 멈춤(ready도 failed도 오지 않음)
  const g = risu({ net: release("2.8.1") }); await g.up.boot(); await g.up.check();
  for (let i = 0; i < 3; i++) { const h = risu({ store: g.store }); await h.up.boot(); assert.deepEqual(h.ran, ["2.8.1"]); }
  const h = risu({ store: g.store }); await h.up.boot(); assert.deepEqual(h.ran, ["설치본 2.8.0"]); assert.equal(h.up.status().fell, "2.8.1");
});

test("켜다가 오류가 나면 스스로 다시 켜지만, 되풀이하지 않는다", async () => {
  const a = risu({ net: release("2.8.1") }); await a.up.boot(); assert.equal(await a.up.failed(), false); assert.equal(a.loads(), 0);   // 설치본이면 하지 않는다
  await a.up.check(); let n = 0; for (let i = 0; i < 6; i++) { const b = risu({ store: a.store }); await b.up.boot(); if (b.up.status().stored && await b.up.failed()) n++; } assert.equal(n, 2);
  // 잘 켜진 적 있는 본체와, 횟수를 적지 못하는 저장소에서도 하지 않는다
  const s = memory(), c = risu({ store: s, net: release("2.8.1") }); await c.up.boot(); await c.up.check(); const d = risu({ store: s }); await d.up.boot(); s.setItem = async () => { throw new Error("x"); }; assert.equal(await d.up.failed(), false); assert.equal(d.loads(), 0);
});

test("앞서 잘 되던 본체가 있으면 설치본이 아니라 그것으로 물러난다", async () => {
  const s = memory(), one = risu({ store: s, net: release("2.8.1") }); await one.up.boot(); await one.up.check();
  const two = risu({ store: s, net: release("2.8.2") }); await two.up.boot(); two.up.ready(); await two.settle(); await two.up.check();
  const three = risu({ store: s, start: (v) => (v === "2.8.2" ? new SyntaxError("x") : true) }); await three.up.boot();
  assert.deepEqual(three.ran, ["2.8.1"]); assert.equal(three.up.status().running, "2.8.1");
});

test("한 번 제대로 켜졌던 본체는 멈춘 횟수를 세지 않는다", async () => {
  const s = memory(), a = risu({ store: s, net: release("2.8.1") }); await a.up.boot(); await a.up.check();
  const b = risu({ store: s }); await b.up.boot(); b.up.ready(); await b.settle();
  for (let i = 0; i < 6; i++) { const c = risu({ store: s }); await c.up.boot(); assert.deepEqual(c.ran, ["2.8.1"]); }
});

test("받은 파일이 목록과 다르면 저장하지 않는다", async () => {
  const good = release("2.8.1"), name = Object.keys(good)[0];
  for (const net of [{ ...good, [name]: zlib.gzipSync("다른 것") }, { ...good, [name]: Buffer.from(good[name]).subarray(0, 40) }, { "core.json": good["core.json"] }]) {
    const a = risu({ net }); await a.up.boot(); const s = await a.up.check(); assert.equal(s.phase, "error"); assert.ok(s.error);
    assert.equal((await st(a.store)).cur, null); assert.equal(a.store.m.has(slotKey("a")) || a.store.m.has(slotKey("b")), false);
  }
});

test("저장 공간이 모자라거나 저장하다 끊겨도 켜던 본체는 그대로다", async () => {
  const s = memory(), a = risu({ store: s, net: release("2.8.1") }); await a.up.boot(); await a.up.check();
  const b = risu({ store: s, net: release("2.8.2") }); await b.up.boot(); b.up.ready(); await b.settle();
  const set = s.setItem; s.setItem = async (k, v) => { if (k.startsWith("dusk.core.code")) { s.m.set(k, String(v).slice(0, 50)); throw new Error("QuotaExceededError"); } return set(k, v); };
  const r = await b.up.check(); assert.equal(r.phase, "error"); assert.match(r.error, /공간/);
  s.setItem = set; const c = risu({ store: s }); await c.up.boot(); assert.deepEqual(c.ran, ["2.8.1"]);
});

test("저장된 본체가 깨졌으면 설치본으로 켜고 다시 받는다", async () => {
  const s = memory(), a = risu({ store: s, net: release("2.8.1") }); await a.up.boot(); await a.up.check();
  await s.setItem(slotKey((await st(s)).cur.slot), toB64(zlib.gzipSync("깨짐")));
  const b = risu({ store: s, net: release("2.8.1") }); await b.up.boot(); assert.deepEqual(b.ran, ["설치본 2.8.0"]); assert.equal(b.up.status().fell, "");
  assert.equal((await b.up.check()).phase, "pending");
});

test("큰 본체는 3MB씩 나눠 받고, 나눠 주지 않는 곳에서 통째로 와도 된다", async () => {
  const big = Array.from({ length: 160000 }, (_, i) => sha(String(i))).join(""), net = release("2.8.1", { body: `/*${big}*/` });
  const gz = JSON.parse(net["core.json"]).gz; assert.ok(gz > 3e6);
  for (const noRange of [false, true]) {
    const a = risu({ net: { ...net, noRange } }); await a.up.boot(); assert.equal((await a.up.check()).phase, "pending", String(noRange));
    const got = a.asked.filter(([f]) => f.endsWith(".gz")); assert.equal(got.length, noRange ? 1 : Math.ceil(gz / 3e6)); assert.ok(got.every(([, r]) => { const [x, y] = r.slice(6).split("-"); return y - x < 4e6; }));
  }
});

test("자동을 끄면 알리기만 하고, 받기를 누르면 받는다", async () => {
  const a = risu({ net: release("2.8.1") }); await a.up.boot(); await a.up.setAuto(false);
  const s = await a.up.check(); assert.equal(s.phase, "available"); assert.equal(s.auto, false); assert.equal((await st(a.store)).cur, null);
  assert.equal((await a.up.check({ want: true })).phase, "pending");
});

test("되돌리기: 다음에 켤 때 앞 버전이고, 그 버전은 다시 받지 않는다. 눌러서 다시 받을 수는 있다", async () => {
  const s = memory(), a = risu({ store: s, net: release("2.8.1") }); await a.up.boot(); await a.up.check();
  const b = risu({ store: s, net: release("2.8.1") }); await b.up.boot(); b.up.ready(); await b.settle();
  assert.equal(await b.up.revert(), "2.8.0"); assert.equal(b.up.status().next, "2.8.0");
  const c = risu({ store: s, net: release("2.8.1") }); await c.up.boot(); assert.deepEqual(c.ran, ["설치본 2.8.0"]); assert.equal(c.up.status().fell, "");
  assert.equal((await c.up.check()).phase, "skipped"); assert.equal((await c.up.check({ want: true })).phase, "pending");
  const d = risu({ store: s, net: release("2.8.2") }); await d.up.boot(); assert.deepEqual(d.ran, ["2.8.1"]); assert.equal((await d.up.check()).phase, "pending");
});

test("시작점이 더 새것이어야 하는 버전은 받지 않고 설치 버튼을 안내한다", async () => {
  const a = risu({ net: release("2.9.0", { man: { loader: LOADER + 1 } }) }); await a.up.boot(); assert.equal((await a.up.check()).phase, "reinstall"); assert.equal((await st(a.store)).cur, null);
});

test("설치된 파일이 더 새것이면 받아 둔 옛 본체는 켜지 않는다", async () => {
  const s = memory(), a = risu({ store: s, net: release("2.8.1") }); await a.up.boot(); await a.up.check();
  const b = risu({ store: s, builtin: "2.9.0", net: release("2.8.1") }); await b.up.boot(); assert.deepEqual(b.ran, ["설치본 2.9.0"]); assert.equal((await b.up.check()).phase, "latest");
});

test("저장소를 읽지 못하거나 쓸 수 없으면 설치본으로 켠다", async () => {
  const dead = { getItem: async () => { throw new Error("x"); }, setItem: async () => { throw new Error("x"); } };
  const a = risu({ store: dead, net: release("2.8.1") }); await a.up.boot(); assert.deepEqual(a.ran, ["설치본 2.8.0"]); assert.equal((await a.up.check()).phase, "error");
  // 시험 횟수를 적을 수 없으면 켜 보지 않는다
  const s = memory(), b = risu({ store: s, net: release("2.8.1") }); await b.up.boot(); await b.up.check(); s.setItem = async () => { throw new Error("x"); };
  const c = risu({ store: s }); await c.up.boot(); assert.deepEqual(c.ran, ["설치본 2.8.0"]);
});

test("같은 때 여러 번 확인해도 한 번만 받는다", async () => {
  const a = risu({ net: release("2.8.1") }); await a.up.boot(); await Promise.all([a.up.check(), a.up.check(), a.up.checkSoon()]);
  assert.equal(a.asked.filter(([f]) => f.endsWith(".gz")).length, 1);
});

test("상태 규칙: 이상한 값은 버리고, 자리는 물러날 것을 피한다", () => {
  const s = normState('{"cur":{"version":"2.8.1","sha256":"x","slot":"a"},"bad":{"no":1,"2.8.1":"user"},"auto":false}'); assert.equal(s.cur, null); assert.deepEqual(s.bad, { "2.8.1": "user" }); assert.equal(s.auto, false);
  const h = "a".repeat(64), t = normState({ cur: { version: "2.8.1", sha256: h, slot: "b", size: 1, ok: true } }); assert.equal(freeSlot(t), "a");
  placeNew(t, { version: "2.8.2", sha256: h, size: 1 }, "a"); assert.deepEqual(bootOrder(t, "2.8.0").map((e) => e.version), ["2.8.2", "2.8.1"]);
  t.try = { version: "2.8.2", n: 3, fails: 0 }; assert.equal(judgeTries(t), true); assert.deepEqual(bootOrder(t, "2.8.0").map((e) => e.version), ["2.8.1"]);
  const b = Uint8Array.from({ length: 70000 }, (_, i) => i % 256); assert.deepEqual(fromB64(toB64(b)), b);
});

// ── 올리기 ──
test("올리기: 본체만 꺼내 담고, 설치용 파일은 시작점이 바뀔 때만, 옛 본체는 셋까지", () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "dusk-core-test-")), json = (f) => JSON.parse(fs.readFileSync(path.join(d, f), "utf8"));
  try {
    assert.equal(coreOf(built("2.8.0"), "2.8.0"), `${coreMark("2.8.0")}run("2.8.0")`); assert.throws(() => coreOf(built("2.8.0"), "2.8.1"));
    assert.equal(writeCore(d, built("2.8.0"), "2.8.0", W).installer, true);
    const list = path.join(d, "core.json"), cur = () => JSON.parse(fs.readFileSync(list, "utf8")), first = fs.readFileSync(list, "utf8"); assert.equal(signedOk(cur(), keys), true);
    writeCore(d, built("2.8.0"), "2.8.0", W); assert.equal(fs.readFileSync(list, "utf8"), first, "다시 올려도 바뀌지 않는다");
    fs.writeFileSync(list, JSON.stringify({ ...cur(), sig: "0".repeat(128) })); writeCore(d, built("2.8.0"), "2.8.0", W); assert.equal(signedOk(cur(), keys), true, "서명이 틀린 목록은 다시 서명한다");
    for (const v of ["2.8.1", "2.8.2", "2.8.9", "2.8.10"]) assert.equal(writeCore(d, built(v), v, W).installer, false);
    assert.match(fs.readFileSync(path.join(d, "dusk_atelier.js"), "utf8"), /2\.8\.0/); assert.equal(json("installer.json").version, "2.8.0");
    assert.equal(json("core.json").version, "2.8.10");
    assert.deepEqual(fs.readdirSync(d).filter((f) => f.endsWith(".gz")).map((f) => f.split("-")[1]).sort(), ["2.8.10", "2.8.2", "2.8.9"].sort()); assert.equal(KEEP, 3);
    const m = json("core.json"), code = zlib.gunzipSync(fs.readFileSync(path.join(d, m.file))); assert.equal(sha(code), m.sha256); assert.equal(code.length, m.size);
    assert.throws(() => writeCore(d, built("2.8.10", "other()"), "2.8.10", W), /다른 내용/); assert.throws(() => writeCore(d, built("2.8.3"), "2.8.3", W), /더 새 버전/);
    assert.equal(writeCore(d, built("2.8.11"), "2.8.11", { installer: true, ...W }).installer, true);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test("지금 빌드한 파일: 본체를 꺼낼 수 있고, 업데이트 주소는 배포 브랜치다", () => {
  const file = fs.readFileSync(new URL("../dusk_atelier.js", import.meta.url), "utf8"), v = JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;
  const { manifest: m, gz } = packCore(file, v, sign); assert.equal(m.version, v); assert.ok(gz.length < 4e6 * 3);
  assert.equal(/^\/\/@update-url (\S+)$/m.exec(file)[1], `${CORE_BASE}dusk_atelier.js`); assert.match(file.slice(0, 512), /\/\/@version \S+/);
});
