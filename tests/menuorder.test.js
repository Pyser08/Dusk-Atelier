import test from "node:test";
import assert from "node:assert/strict";
import { displayList, mergeSeen, move, planMenu } from "../src/engine/menuorder.js";
import { createMenuRunner as createChatMenu, createMenuOrder, MENU_ORDER_KEY } from "../src/data/menuorder.js";

test("설정이 비면 아무것도 안 바꿈", () => {
  assert.deepEqual(planMenu(["이어서 응답", "스크린샷"], {}).map((p) => [p.order, p.hidden]), [["", false], ["", false]]);
});
test("순서·숨김, 설정에 없는 새 항목은 원래 순서대로 뒤로", () => {
  const p = planMenu(["이어서 응답", "  스크린샷 ", "새 플러그인", "모듈"], { order: ["모듈", "이어서 응답", "스크린샷"], hidden: ["스크린샷"] });
  assert.deepEqual(p.map((x) => [x.key, x.order, x.hidden]), [["이어서 응답", "1", false], ["스크린샷", "2", true], ["새 플러그인", "1002", false], ["모듈", "0", false]]);
});
test("본 항목 합치기·화면 목록·옮기기", () => {
  assert.equal(mergeSeen(["a"], ["a", " "]), null);
  assert.deepEqual(mergeSeen(["a"], ["b", "a", "c"]), ["a", "b", "c"]);
  assert.deepEqual(displayList({ order: ["c"], hidden: ["a"] }, ["a", "c"]), [{ key: "c", hidden: false }, { key: "a", hidden: true }]);
  assert.deepEqual(move(["a", "b", "c"], 2, -1), ["a", "c", "b"]);
  assert.deepEqual(move(["a", "b"], 0, -1), ["a", "b"]);
});

// SafeElement 흉내(비동기)
function el(text = "", attrs = {}) {
  const e = { text, attrs: { ...attrs }, style: {}, kids: [], removed: false,
    innerText: async () => e.text, setStyle: async (k, v) => { e.style[k] = v; }, setAttribute: async (k, v) => { e.attrs[k] = v; },
    getChildren: async () => ({ length: async () => e.kids.length, at: async (i) => e.kids[i] }), remove: async () => { e.removed = true; }, setInnerText: async (t) => { e.text = t; }, appendChild: async (c) => { e.kids.push(c); } };
  return e;
}
function fakeDoc() {
  const head = el(), menu = el("", {}); menu.kids = [el("이어서 응답"), el("스크린샷"), el("모듈")];
  const d = { head, menu, open: true,
    querySelector: async (q) => {
      if (q === "head") return head;
      if (q.startsWith("style[")) return head.kids.find((k) => !k.removed) ?? null;
      if (!d.open) return null;
      if (q.includes(":not(")) return menu.attrs["x-dusk-cm"] ? null : menu;
      return menu;
    },
    createElement: async () => el(), clicks: new Map(),
    addEventListener: async (t, f) => { const id = String(d.clicks.size + 1); d.clicks.set(id, f); return id; }, removeEventListener: async (t, id) => { d.clicks.delete(id); } };
  return d;
}
test("열린 메뉴에 순서·숨김을 달고, 끄면 되돌림", async () => {
  const d = fakeDoc(); let cfg = { order: ["모듈", "이어서 응답", "스크린샷"], hidden: ["스크린샷"] }; const seen = [];
  const sched = { setTimeout: () => 1 };
  const R = createChatMenu({ getRootDocument: async () => d }, { getCfg: () => cfg, onSeen: (l) => seen.push(l), scheduler: sched });
  await R.setEnabled(true);
  assert.deepEqual(d.menu.kids.map((k) => [k.style.order, k.style.display]), [["1", ""], ["2", "none"], ["0", ""]]);
  assert.equal(d.menu.attrs["x-dusk-cm"], "1"); assert.equal(d.head.kids.length, 1);
  assert.deepEqual(seen[0], ["이어서 응답", "스크린샷", "모듈"]);
  // 메뉴를 닫았다 다시 열면(표시 없음) 다음 틱에 다시 적용
  d.menu.attrs = {}; d.menu.kids[1].style = {};
  assert.equal(d.clicks.size, 1); assert.equal(R.status().found, 1);
  [...d.clicks.values()][0](); await new Promise((r) => setTimeout(r, 5)); assert.equal(d.menu.kids[1].style.display, "none");   // 클릭하면 다시 적용
  cfg = { order: [], hidden: [] }; await R.refresh();
  assert.equal(d.menu.kids[1].style.display, ""); assert.equal(d.head.kids[0].removed, true);
  await R.dispose(); assert.equal(d.clicks.size, 0); assert.deepEqual(d.menu.kids.map((k) => k.style.order), ["", "", ""]);
});
test("화면 접근을 거절하면 알리고 멈춤", async () => {
  let told = 0;
  const R = createChatMenu({ getRootDocument: async () => fakeDoc(), requestPluginPermission: async () => false }, { getCfg: () => ({}), onDenied: () => told++, scheduler: { setTimeout: () => 1 } });
  await R.setEnabled(true); assert.equal(told, 1); assert.equal(R.isDenied(), true);
});
test("신고 #210: 허락이 없어 화면이 null로 오면 거절로 알림", async () => {
  let told = 0;
  const R = createChatMenu({ getRootDocument: async () => null }, { getCfg: () => ({}), onDenied: () => told++, scheduler: { setTimeout: () => 1 } });
  await R.setEnabled(true); assert.equal(told, 1); assert.equal(R.isDenied(), true); assert.equal(R.status().listening, false);
});

test("본체 서비스: 설정 창을 열기 전엔 리스 화면을 안 건드림, 연 뒤로는 시작할 때 작동", async () => {
  const mem = new Map(); let asked = 0; const d = fakeDoc();
  const api = { pluginStorage: { getItem: async (k) => mem.get(k) ?? null, setItem: async (k, v) => { mem.set(k, v); } }, getRootDocument: async () => { asked++; return d; } };
  const sched = { setTimeout: () => 1 };
  const mk = () => createMenuOrder(api, { runner: createChatMenu(api, { getCfg: () => ({}), scheduler: sched }) });
  assert.equal(await mk().start(), false); assert.equal(asked, 0);
  const s = mk(); await s.use(); assert.equal(asked, 1);
  await s.save({ order: ["모듈", "모듈", " "], hidden: ["스크린샷"] });
  assert.deepEqual(JSON.parse(mem.get(MENU_ORDER_KEY)), { used: true, order: ["모듈"], hidden: ["스크린샷"], seen: [] });
  assert.equal(await mk().start(), true);
  await s.reset(); assert.deepEqual((await s.state()).order, []);
});
