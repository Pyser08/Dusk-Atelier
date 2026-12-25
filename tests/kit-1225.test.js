// 12-25 전체 점검에서 찾은 꾸미기 버그 두 가지
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { checkCss, parseKit } from "../src/data/risukit.js";
import { mountKit } from "../src/data/risukit-view.js";

test("① 부품 옆의 리스 버튼을 가리키는 css로 버튼을 숨길 수 없다", () => {
  for (const c of [".dk-x ~ button{display:none}", ".dk-x + .risu-sidebar{visibility:hidden}", ".dk-x ~ * button{opacity:0}", "[class*='.dk-'] button{display:none}", ":is(.dk-x, button){display:none}", "@media (min-width:1px){.dk-x~button{display:none}}", "body:has(.dk-x) button{display:none}"]) assert.ok(checkCss(c).length, c);
  for (const c of [".dk-x{display:none}", ".dk-part button{opacity:0}", ".dk-x>span~i{display:none}", ".dk-a ~ .dk-b{visibility:hidden}", ".dk-a + .dk-b button{opacity:.2}", ".dk-x:is(.dk-a,.dk-b) b{display:none}", "button::after{opacity:0}"]) assert.deepEqual(checkCss(c), [], c);
  for (const dir of [new URL("../docs/risu-skin/examples/", import.meta.url), new URL("./fixtures/kits/", import.meta.url)]) for (const f of readdirSync(dir).filter((x) => x.endsWith(".json"))) assert.ok(parseKit(readFileSync(new URL(f, dir), "utf8")).ok, f);
});

const mk = () => { const e = { ears: [], kids: {}, async setClassName() {}, async setInnerHTML() {}, async addClass() {}, async removeClass() {}, async remove() {}, async prepend() {}, async appendChild(c) { e.root = c; }, async getParent() { return e; }, async querySelector(s) { return s === ".x-risu-dk-root" ? e.root ?? null : s === ".x-risu-dk-back" ? null : (e.kids[s] ??= mk()); }, async addEventListener(_, f) { e.ears.push(f); return `id${e.ears.length}`; }, async removeEventListener() {} }; return e; };
async function press(dos) {
  const stage = mk(), db = { c0: { a: "1", b: "" }, c1: { a: "1", b: "" } }; let chat = "c0", M;
  const host = { q: async (s) => (s === ".risu-main-stage" ? stage : null), make: async () => mk(), data: async () => ({ char: {}, user: {}, chats: [], var: {}, read: {} }), load: async () => ({ ...db[chat] }), save: async (v) => { db[chat] = v; }, ask: async () => { await M.tick(); return "답"; }, chat: async () => { chat = "c1"; await M.tick(); } };
  M = mountKit(host, { my: { a: { init: "1" }, b: { init: "" } }, read: {}, look: {}, parts: [{ id: "f", where: "float", corner: "br", title: "f", icon: "star", do: dos, items: [] }] });
  await M.tick(); await stage.root.kids['[data-dk-go="f"]'].ears[0]({}); await M.stop(); return db;
}
test("② 값을 바꾸고 이어서 묻거나 채팅을 옮겨도 바꾼 값이 남는다", async () => {
  assert.deepEqual((await press([{ k: "set", key: "a", v: "9" }, { k: "ask", key: "b" }])).c0, { a: "9", b: "답" });
  const r = await press([{ k: "set", key: "a", v: "9" }, { k: "chat", v: "1" }]); assert.equal(r.c0.a, "9"); assert.equal(r.c1.a, "1");
});
