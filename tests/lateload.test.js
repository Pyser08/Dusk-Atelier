// 12-31: "답변 길이를 4천~6천으로 맞춰 두면 자주 0~끝없이로 바뀐다"
// 켤 때 저장소를 한 번 못 읽으면 '꺼짐'으로 시작해 새로고침할 때까지 그대로였다 → 읽힐 때까지 다시 읽고, 그 사이 바꾼 값은 덮지 않는다
import test from "node:test";
import assert from "node:assert/strict";
import { createLateLoad } from "../src/data/lateload.js";
import { createOutLen, OUTLEN_KEY } from "../src/data/outlen.js";
import { createFairPlay, FAIR_KEY, DICE_KEY, DICE_LEVEL_KEY } from "../src/data/fairplay.js";
import { createStoryTime, STORY_TIME_KEY } from "../src/data/storytime.js";
import { createImgTagFix, IMGFIX_KEY, IMGFIX_HINT_KEY } from "../src/data/imgtagfix.js";

const alive = setInterval(() => {}, 1000); test.after(() => clearInterval(alive));   // 기다리는 타이머가 프로세스를 붙잡지 않아서
const LEN = JSON.stringify({ on: true, min: 4000, max: 6000 }), log = () => {}, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// down: 못 읽는 동안 true. gate: 읽기를 붙잡는 약속
function host(init = {}) {
  const m = new Map(Object.entries(init)), s = { down: true, gate: null, reads: 0, hooks: [] };
  s.m = m; s.api = { addRisuReplacer: async (n, f) => { s.hooks.push(f); }, addRisuScriptHandler: async () => {}, pluginStorage: {
    getItem: async (k) => { s.reads++; if (s.gate) await s.gate; if (s.down) throw new Error("Failed to load plugin storage index"); return m.get(k) ?? null; }, setItem: async (k, v) => { m.set(k, v); } } };
  return s;
}
const MSGS = [{ role: "system", content: "main" }, { role: "user", content: "hi" }], range = (o) => (o.get().on ? [o.get().min, o.get().max] : null);

test("답변 길이: 켤 때 못 읽어도 다음 요청에서 읽어 지침을 넣고, 저장된 값은 그대로", async () => {
  const s = host({ [OUTLEN_KEY]: LEN }), o = createOutLen(s.api, { log }); await o.start();
  assert.equal(o.ready(), false); assert.equal(s.hooks.length, 1, "아직 모르면 훅은 걸어 둔다");
  assert.equal((await o.beforeRequest(MSGS, "model")).length, 2);
  s.down = false;
  const out = await o.beforeRequest(MSGS, "model");
  assert.match(out[0].content, /between 4,000 and 6,000/); assert.deepEqual(range(o), [4000, 6000]); assert.equal(s.m.get(OUTLEN_KEY), LEN);
});

test("답변 길이: 읽는 중에 보낸 요청은 읽기를 잠깐 기다린다 · 오래 걸리면 그냥 보낸다", async () => {
  const s = host({ [OUTLEN_KEY]: LEN }); s.down = false; let open; s.gate = new Promise((r) => { open = r; });
  const o = createOutLen(s.api, { log }); const st = o.start(); setTimeout(() => { s.gate = null; open(); }, 60);
  assert.equal((await o.beforeRequest(MSGS, "model")).length, 4); await st;
  const h = host({ [OUTLEN_KEY]: LEN }); h.gate = new Promise(() => {}); const p = createOutLen(h.api, { log }); p.start(); const t = Date.now();
  assert.equal((await p.beforeRequest(MSGS, "model")).length, 2); assert.ok(Date.now() - t < 2500);
  const t2 = Date.now(); assert.equal((await p.beforeRequest(MSGS, "submodel")).length, 2); assert.ok(Date.now() - t2 < 100, "보조 요청은 기다리지 않는다");
});

test("답변 길이: 못 읽은 화면에서 최소만 바꿔도 저장된 최대를 지우지 않는다", async () => {
  const s = host({ [OUTLEN_KEY]: LEN }), o = createOutLen(s.api, { log }); await o.start(); s.down = false;
  await assert.rejects(o.save({ on: true, min: 4000, max: "" }), /이제 읽었어요/);
  assert.equal(s.m.get(OUTLEN_KEY), LEN); assert.deepEqual(range(o), [4000, 6000]);
  await o.save({ on: true, min: 3000, max: 6000 }); assert.deepEqual(range(o), [3000, 6000]);   // 값을 본 뒤에는 저장된다
  const n = host(), e = createOutLen(n.api, { log }); await e.start(); n.down = false;
  await e.save({ on: true, min: 2000, max: "" }); assert.deepEqual(range(e), [2000, 0], "저장된 것이 없던 사람은 바로 저장된다");
});

test("처음부터 잘 읽히면 전과 같다: 꺼져 있으면 훅도 안 걸고 한 번만 읽는다", async () => {
  const s = host(); s.down = false; const o = createOutLen(s.api, { log }); await o.start();
  assert.equal(o.ready(), true); assert.equal(s.hooks.length, 0); assert.equal(s.reads, 1); assert.equal(await o.ensure(), true); assert.equal(s.reads, 1);
  s.m.set(OUTLEN_KEY, "{깨진 글"); const b = createOutLen(s.api, { log }); await b.start(); assert.equal(b.ready(), true); assert.equal(b.isOn(), false);
});

test("같은 방식의 다른 설정도: 공정한 전개·주사위, 이야기 시간, 이미지 태그", async () => {
  const s = host({ [FAIR_KEY]: "on", [DICE_KEY]: "on", [DICE_LEVEL_KEY]: "strong", [STORY_TIME_KEY]: "on", [IMGFIX_KEY]: "on", [IMGFIX_HINT_KEY]: "on" });
  const all = [createFairPlay(s.api, { log }), createStoryTime(s.api, { log }), createImgTagFix(s.api, { log })]; for (const x of all) { await x.start(); assert.equal(x.ready(), false); }
  let told = 0; for (const x of all) x.onLoaded(() => told++);
  s.down = false; for (const x of all) assert.equal(await x.ensure(), true);
  assert.deepEqual([all[0].isOn(), all[0].isDiceOn(), all[0].diceLevel(), all[1].isOn(), all[2].isOn(), all[2].isHintOn()], [true, true, "strong", true, true, true]); assert.equal(told, 3);
});

test("못 읽은 사이 사용자가 바꾼 칸은 나중에 읽은 옛 값으로 덮지 않는다", async () => {
  const s = host({ [FAIR_KEY]: "on", [DICE_KEY]: "on" }), f = createFairPlay(s.api, { log }); await f.start();
  await f.set(false); s.m.set(FAIR_KEY, "on"); s.down = false; await f.ensure();
  assert.equal(f.isOn(), false); assert.equal(f.isDiceOn(), true, "안 건드린 칸은 저장된 값");
});

test("뒤에서 다시 읽기: 간격을 두고 읽힐 때까지, 답이 없는 읽기도 끊고 다시", async () => {
  const got = {}, s = host({ a: "1", b: "2" }); let done = 0;
  const L = createLateLoad(s.api, { keys: ["a", "b"], take: (k, v) => { got[k] = v; }, waits: [10, 20], hang: 30, log }); L.onLoaded(() => done++);
  await L.start(); assert.equal(L.ready(), false); await sleep(45); assert.ok(s.reads >= 4, "계속 읽는다"); assert.deepEqual(got, {});
  s.gate = new Promise(() => {}); await sleep(60); s.gate = null; s.down = false; await sleep(90);
  assert.deepEqual(got, { a: "1", b: "2" }); assert.equal(L.ready(), true); assert.equal(done, 1);
  const n = s.reads; await sleep(50); assert.equal(s.reads, n, "다 읽으면 그친다");
});

test("화면·요청이 여러 번 다시 읽어도 저절로 다시 읽는 간격은 늘지 않는다", async () => {
  let ok = false, took = null; const api = { pluginStorage: { getItem: async () => { if (!ok) throw "index"; return "v"; } } };
  const late = createLateLoad(api, { keys: ["k"], take: (_k, v) => { took = v; }, waits: [40, 5000] });
  await late.start(); for (let i = 0; i < 6; i++) assert.equal(await late.ensure(20), false);
  ok = true; const at = Date.now(); while (!late.ready() && Date.now() - at < 1500) await new Promise((r) => setTimeout(r, 10));
  assert.equal(took, "v"); assert.ok(Date.now() - at < 1000);
});
