import test from "node:test";
import assert from "node:assert/strict";
import { mergeGuard, lostOf, restoreMemIndex, recentFolders, packFolders, ASK_MAX } from "../src/engine/storeguard.js";
import { createStoreGuard } from "../src/data/storeguard.js";

const idx = (ids) => JSON.stringify({ v: 3, settings: { a: 1 }, folders: Object.fromEntries(ids.map((id, i) => [id, { updatedAt: i }])) });
const mkStore = (init = {}) => { const m = new Map(Object.entries(init)); return { m, getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } }; };

test("engine: 비어 가는 쪽으로는 사본을 덮지 않고, 세 번 안 되돌리면 놓아준다", () => {
  const prev = { at: 1, mem: { index: idx(["a", "b"]) }, addons: { index: { memory: {} } } };
  const m = mergeGuard(prev, { at: 2, mem: { index: idx([]) }, addons: { index: {} } });
  assert.equal(m.mem, prev.mem); assert.equal(m.addons, prev.addons);
  assert.equal(mergeGuard(prev, { at: 2, mem: { index: idx(["c"]) }, addons: null }).mem.index, idx(["c"]));
  assert.equal(mergeGuard({ ...prev, asked: ASK_MAX }, { at: 2, mem: { index: idx([]) } }).mem.index, idx([]));
  assert.deepEqual(recentFolders(idx(["a", "b", "c"]), 2), ["c", "b"]);
  assert.deepEqual(Object.keys(packFolders(["x", "y"], (id) => (id === "x" ? "1234" : "56"), 5)), ["x"]);
});
test("engine: 읽기 실패(undefined)면 사라졌다고 보지 않는다 · 되돌리면 사본 설정이 기준", () => {
  const g = { mem: { index: idx(["a"]) }, addons: { index: { memory: {} } } };
  assert.deepEqual(lostOf({ memIndex: undefined, addonIndex: undefined }, g), { mem: false, addons: false, folders: 0, addonList: [] });
  const l = lostOf({ memIndex: null, addonIndex: "{}" }, g); assert.equal(l.mem, true); assert.deepEqual(l.addonList, ["memory"]);
  assert.equal(lostOf({ memIndex: idx(["z"]), addonIndex: "{}" }, g).mem, false);
  const r = restoreMemIndex(JSON.stringify({ v: 3, settings: { a: 9 }, folders: { n: {} } }), idx(["a"]));
  assert.deepEqual(Object.keys(r.folders).sort(), ["a", "n"]); assert.equal(r.settings.a, 1);
});
test("data: 사본 → 둘 다 사라짐 → 되돌리기(지금 있는 폴더 글은 안 덮음)", async () => {
  const S = mkStore({ "dusk.mem.v3.index": idx(["f1", "f2"]), "dusk.mem.v3.f.f1": "{\"v\":3,\"one\":1}", "dusk.mem.v3.f.f2": "{\"v\":3}" });
  const L = mkStore({ "dusk.addon.index": JSON.stringify({ memory: { version: "1" }, cards: { version: "1" } }) });
  let installed = [];
  const api = { pluginStorage: S, getLocalPluginStorage: async () => L };
  const g = createStoreGuard(api, { addons: { installMany: async (ids) => { installed = ids; return ids.map((id) => ({ id, ok: true })); } }, log: () => {} });
  assert.equal(await g.snapshot(), true);
  assert.ok(S.m.get("dusk.guard.addons.v1"));
  // 통째로 사라짐(#154)
  S.m.delete("dusk.mem.v3.index"); S.m.delete("dusk.mem.v3.f.f1"); S.m.set("dusk.mem.v3.f.f2", "{\"v\":3,\"new\":1}"); L.m.delete("dusk.addon.index");
  assert.equal(await g.snapshot(), true);   // 빈 상태로는 사본을 안 덮는다
  const { lost } = await g.check(); assert.equal(lost.mem, true); assert.equal(lost.addons, true);
  const d = await g.restore();
  assert.equal(d.folders, 1); assert.equal(S.m.get("dusk.mem.v3.f.f1"), "{\"v\":3,\"one\":1}"); assert.equal(S.m.get("dusk.mem.v3.f.f2"), "{\"v\":3,\"new\":1}");
  assert.deepEqual(Object.keys(JSON.parse(S.m.get("dusk.mem.v3.index")).folders).sort(), ["f1", "f2"]);
  assert.deepEqual(installed.sort(), ["cards", "memory"]);
});
test("data: 기기 저장소 사본이 없어도 동기화 저장소의 애드온 사본으로 알아본다 · 읽기 실패면 아무것도 안 씀", async () => {
  const S = mkStore({ "dusk.guard.addons.v1": JSON.stringify({ at: 1, index: JSON.stringify({ memory: {} }) }) }), L = mkStore();
  const g = createStoreGuard({ pluginStorage: S, getLocalPluginStorage: async () => L }, { log: () => {} });
  assert.deepEqual((await g.check()).lost.addonList, ["memory"]);
  const bad = { getItem: async () => { throw new Error("Failed to load plugin storage index"); }, setItem: async () => { throw new Error("no"); } };
  const g2 = createStoreGuard({ pluginStorage: bad, getLocalPluginStorage: async () => L }, { log: () => {} });
  assert.equal(await g2.snapshot(), false); assert.equal(L.m.size, 0);
});
