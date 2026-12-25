// 떠 있는 막대(fabhub): 장기기억·Saga 칸이 한 막대에, 순서대로, 떼면 사라지고 비면 숨는다
import test from "node:test";
import assert from "node:assert/strict";
import { createFabHub } from "../src/data/fabhub.js";
import { createMemoryButton } from "../src/data/memorybutton.js";

function fakeDoc() {
  const mk = (tag) => { const n = { tag, attrs: {}, kids: [], html: "", removed: false, setAttribute: async (k, v) => { n.attrs[k] = v; }, setStyleAttribute: async (v) => { n.attrs.style = v; }, setInnerHTML: async (h) => { n.html = h; }, addEventListener: async () => 1, removeEventListener: async () => {}, querySelector: async (q) => { const m = /x-dusk-i="(\d+)"/.exec(q); return m && n.html.includes(q.slice(1, -1)) ? mk("div") : null; }, appendChild: async (c) => { n.kids.push(c); }, remove: async () => { n.removed = true; }, getBoundingClientRect: async () => ({ width: 390, height: 800 }) }; return n; };
  const body = mk("body");
  return { body, createElement: async (t) => mk(t), defaultView: { innerHeight: 800 }, addEventListener: async () => 1, removeEventListener: async () => {}, querySelector: async (q) => (q === "body" ? body : null) };
}
const api0 = (doc) => ({ getRootDocument: async () => doc, requestPluginPermission: async () => true, pluginStorage: { getItem: async (k) => (k === "dusk.memory.button" ? "on" : null), setItem: async () => {} } });
const shown = (doc) => doc.body.kids.filter((k) => !k.removed);

test("애드온 칸까지 9개여도 보통 폰에서 버튼이 겹치지 않는다", () => { const F = fanSpots(9, 1, { w: 390, h: 844 }); for (let i = 1; i < 9; i++) assert.ok(Math.hypot(F.spots[i].x - F.spots[i - 1].x, F.spots[i].y - F.spots[i - 1].y) >= 58); });
test("칸 순서·떼기·비면 숨김", async () => {
  const doc = fakeDoc(), hub = createFabHub(api0(doc));
  const g = await hub.add({ key: "gen", title: "전투", order: 30, open: () => {} }); assert.ok(g);
  const r = await hub.add({ key: "relmap", title: "관계도", order: 10, open: () => {} });
  const el = shown(doc).at(-1); assert.ok(el.html.indexOf("관계도") < el.html.indexOf("전투"));
  await r(); await g(); assert.equal(shown(doc).length, 0);
});
test("권한이 없으면 add는 null(부른 쪽이 리스 버튼으로)", async () => {
  const hub = createFabHub({ getRootDocument: async () => null, requestPluginPermission: async () => false, pluginStorage: { getItem: async () => null } });
  assert.equal(await hub.add({ key: "gen", title: "전투", open: () => {} }), null);
});
test("장기기억 버튼은 막대가 있으면 관계도·채팅 이사 칸으로", async () => {
  const doc = fakeDoc(), hub = createFabHub(api0(doc)); globalThis.__duskFab = hub;
  try {
    const b = createMemoryButton(api0(doc), { name: "인물 관계도", icon: "", open: () => {}, ensureDoc: async () => doc });
    await b.set(true); assert.ok(hub.has("relmap") && hub.has("regress")); await hub.add({ key: "gen", title: "전투", order: 30, open: () => {} });
    const el = shown(doc).at(-1); assert.ok(el.html.indexOf("회귀") < el.html.indexOf("전투"));
    await b.hide(); assert.ok(!hub.has("relmap") && hub.has("gen"));
  } finally { delete globalThis.__duskFab; }
});

// 12-24 새 화면: 막대 대신 달 하나. 고른 버튼만 순서대로, 새 애드온 칸은 저절로, 뺀 것은 다시 안 붙음
import { fabOrder, cleanFabItems, FAB_ITEMS_KEY } from "../src/data/fabhub.js";
import { fanSpots } from "../src/data/fabmoon.js";
test("달: 고른 순서, 새 애드온 칸은 뒤에, 뺀 칸은 숨김", () => {
  const have = new Set(["home", "quick", "wiki", "relmap", "gen"]);
  assert.deepEqual(fabOrder(cleanFabItems(null), have, ["relmap"]), ["home", "relmap", "quick"]);
  assert.deepEqual(fabOrder(cleanFabItems({ on: ["wiki", "home", "없는것"], off: ["relmap"] }), have, ["relmap", "gen"]), ["wiki", "home", "gen"]);
  assert.deepEqual(cleanFabItems({ on: "x", off: [1, "a", "a"], shown: "y" }), { on: null, off: ["a"], shown: null });
});
test("달: 새로 생긴 기본 칸은 이미 고른 사람에게도 한 번 붙고, 빼면 다시 안 붙는다", async () => {
  const doc = fakeDoc(), S = new Map([[FAB_ITEMS_KEY, JSON.stringify({ on: ["home"], off: ["quick"], shown: true })]]);
  const hub = createFabHub({ getRootDocument: async () => doc, requestPluginPermission: async () => true, pluginStorage: { getItem: async (k) => S.get(k) ?? null, setItem: async (k, v) => { S.set(k, v); } } }, { style: "moon" });
  hub.setCore([{ key: "home", title: "Dusk 열기", open() {} }, { key: "quick", title: "빠른 설정", open() {} }, { key: "wiki", title: "인물위키", open() {} }, { key: "kitmove", title: "버튼 자리 옮기기", fresh: true, open() {} }]);
  assert.deepEqual((await hub.choice()).items, ["home", "kitmove"]); await hub.setChoice(["home"]); assert.deepEqual((await hub.choice()).items, ["home"]);
  assert.ok(fabOrder(cleanFabItems(null), new Set(["home", "kitmove"]), []).includes("kitmove"));
});
test("달: 펼친 자리는 서로 겹치지 않고 화면 안에 든다", () => {
  for (const [w, h] of [[360, 640], [390, 844], [1180, 800]]) for (const n of [1, 3, 6, 7, 9]) for (const side of [true, false]) {
    const F = fanSpots(n, side, { w, h }); assert.equal(F.spots.length, n);
    for (let i = 1; i < n; i++) assert.ok(F.spots[i].y - F.spots[i - 1].y >= 40, `${w} ${n} 간격`);
    for (const s of F.spots) assert.ok(side ? s.x <= 0 : s.x >= 0); assert.ok(F.half * 2 <= Math.max(h, 420) + 90);
  }
});
test("달: 켜기 전에는 권한을 묻지 않고, 켜면 그리고, 고른 것이 저장된다", async () => {
  const doc = fakeDoc(), S = new Map(); let asked = 0;
  const hub = createFabHub({ getRootDocument: async () => doc, requestPluginPermission: async () => { asked++; return true; }, pluginStorage: { getItem: async (k) => S.get(k) ?? null, setItem: async (k, v) => { S.set(k, v); } } }, { style: "moon" });
  hub.setCore([{ key: "home", title: "Dusk 열기", open() {} }, { key: "fair", title: "공정한 전개", toggle: { get: () => false, set() {} } }]);
  await hub.setLook({ size: 52, opacity: 1 }); assert.equal(asked, 0); assert.equal(shown(doc).length, 0);
  await hub.setShown(true); assert.equal(asked, 1); assert.equal(shown(doc).length, 1); assert.equal((await hub.choice()).shown, true);
  await hub.setChoice(["fair"]); assert.deepEqual(JSON.parse(S.get(FAB_ITEMS_KEY)).on, ["fair"]); assert.deepEqual((await hub.choice()).items, ["fair"]);
  await hub.setShown(false); assert.equal(shown(doc).length, 0);
  await hub.setStyle("bar"); assert.equal(shown(doc).length, 0);
});
