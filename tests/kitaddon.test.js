// 리스 꾸미기 애드온(addons/risuskin): 본체의 꾸미기를 새 엔진으로 바꿔 끼우고, 끄면 돌려준다
import test from "node:test";
import assert from "node:assert/strict";
import { veil, unveil, takeOver, addFab } from "../addons/risuskin/swap.js";
import { KITS_KEY } from "../src/data/kitstore.js";

const mem = (o = {}) => { const m = new Map(Object.entries(o)); return { m, pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } } }; };
/** 본체와 새 엔진 흉내: 저장 칸을 읽고 쓰며 입힌 횟수를 센다 */
function fake(api, name, { can = true } = {}) {
  let S = { list: [], def: null, bots: {}, alt: {}, off: false, put: null, base: null }; const subs = new Set(), log = [];
  const store = { get S() { return S; }, load: async () => { const v = await api.pluginStorage.getItem(KITS_KEY); if (v) S = { ...S, ...JSON.parse(v) }; delete S.kx; return S; }, save: async () => api.pluginStorage.setItem(KITS_KEY, JSON.stringify(S)), undel: async () => { log.push("undel"); } };
  const tell = () => subs.forEach((f) => f()), wear = async () => { S.put = S.off || !S.def ? null : name; if (S.put) log.push("wear"); await store.save(); tell(); };
  return { name, log, store, subscribe: (f) => (subs.add(f), () => subs.delete(f)), start: async () => { await store.load(); if (!S.off && S.def) await wear(); }, use: async (id) => { S.def = id; S.off = false; await wear(); return { ok: true }; }, off: async () => { S.off = true; await wear(); }, undel: async (w) => { await store.undel(w); tell(); }, yield: async () => { S.off = true; await wear(); }, stop: async () => {}, restore: async (w) => { if (!can) return { ok: false, error: "못 씀" }; Object.assign(S, w); await wear(); return { ok: true }; } };
}
const start = JSON.stringify({ list: [{ id: "a" }, { id: "b" }], def: "a", bots: { c1: "b" }, alt: {}, off: false, put: null, base: null });

test("저장 칸은 본체 눈에 멈춰 있는 것으로 보이고, 새 엔진은 진짜 상태를 읽는다", () => {
  const v = veil(JSON.stringify({ def: "a", off: false, put: "x|0|1" })), o = JSON.parse(v);
  assert.equal(o.off, true); assert.equal(o.put, null);
  assert.deepEqual(JSON.parse(unveil(v)), { def: "a", off: false, put: "x|0|1" });
  const plain = JSON.stringify({ def: "a", off: true }); assert.equal(unveil(plain), plain); assert.equal(unveil(null), null);
});

test("켜면 이어 입히고, 이미 열린 화면에도 알리고, 끄면 본체가 이어받는다", async () => {
  const api = mem({ [KITS_KEY]: start }), kits = fake(api, "core"); await kits.start(); const ref = kits, use0 = kits.use; let told = 0; kits.subscribe(() => { told++; });
  let next; const t = await takeOver(api, kits, (a) => (next = fake(a, "new"))); await t.ready;
  assert.equal(ref.use, next.use); assert.deepEqual(next.log, ["wear"]); assert.equal(JSON.parse(api.m.get(KITS_KEY)).off, true);
  await new Promise((r) => setTimeout(r)); told = 0; await kits.use("b"); await new Promise((r) => setTimeout(r)); assert.ok(told > 0, "예전에 구독한 화면도 안다");
  // 다시 시작: 본체는 아무것도 입히지 않고, 애드온은 고른 것을 이어 간다
  const again = fake(api, "core"); await again.start(); assert.deepEqual(again.log, []);
  await t.back(); assert.equal(kits.use, use0); const s = kits.store.S; assert.equal(s.def, "b"); assert.equal(s.off, false); assert.deepEqual(s.bots, { c1: "b" }); assert.equal(s.put, "core");
  assert.equal(JSON.parse(api.m.get(KITS_KEY)).kx, undefined);
});

test("본체가 못 입히는 리스에서 껐다 켜도 고른 것이 남는다", async () => {
  const api = mem({ [KITS_KEY]: start }), kits = fake(api, "core", { can: false }); await kits.store.load();
  let t = await takeOver(api, kits, (a) => fake(a, "new")); await t.ready; await t.back();
  let next; t = await takeOver(api, kits, (a) => (next = fake(a, "new"))); await t.ready;
  assert.equal(next.store.S.def, "a"); assert.equal(next.store.S.off, false); assert.deepEqual(next.log, ["wear"]);
});

test("원래대로 해 둔 채 켜고 끄면 계속 꺼져 있다", async () => {
  const api = mem({ [KITS_KEY]: JSON.stringify({ ...JSON.parse(start), off: true }) }), kits = fake(api, "core"); await kits.store.load();
  let next; const t = await takeOver(api, kits, (a) => (next = fake(a, "new"))); await t.ready; assert.deepEqual(next.log, []); await t.back(); assert.equal(kits.store.S.off, true); assert.equal(kits.store.S.put, null);
});

test("떠 있는 달 버튼: 달을 안 쓰면 띄우지 않고, 이미 있으면 겹쳐 붙이지 않는다", async () => {
  const mk = (c) => { const L = []; return { L, choice: async () => c, add: async (x) => { L.push(x); return async () => L.pop(); } }; }, o = { wait: 0 };
  const a = mk({ shown: false, have: [] }); assert.equal(await addFab(a, () => {}, o), null); assert.equal(a.L.length, 0);
  const b = mk({ shown: true, have: [{ key: "kitmove" }] }); assert.equal(await addFab(b, () => {}, o), null);
  const c = mk({ shown: true, have: [{ key: "home" }] }), off = await addFab(c, () => {}, o); assert.equal(c.L[0].key, "kitmove"); assert.match(c.L[0].icon, /<svg/); await off(); assert.equal(c.L.length, 0);
  assert.equal(await addFab(mk({ shown: true, have: [] }), () => {}, { ...o, moon: false }), null);
});
