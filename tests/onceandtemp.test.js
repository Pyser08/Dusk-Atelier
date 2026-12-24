// 신고 #320-4·5·11: 두 번 누름 잠금, 창 아래로 내려가는 막대
import test from "node:test";
import assert from "node:assert/strict";
import { hold, isHeld, pressRow } from "../ui-kit/busymorph.js";
import { createDock } from "../src/data/fabdock.js";

test("누른 즉시 잠기고, 끝나거나 시간이 지나면 풀린다", async () => {
  const el = { setAttribute() {}, removeAttribute() {} }; let n = 0, end; const run = () => { n++; return new Promise((r) => { end = r; }); };
  pressRow({ currentTarget: el }, run); pressRow({ currentTarget: el }, run); assert.equal(n, 1);
  end(); await new Promise((r) => setTimeout(r)); pressRow({ currentTarget: el }, run); assert.equal(n, 2); end();
  const b = {}; hold(b, new Promise(() => {}), 20); assert.ok(isHeld(b)); await new Promise((r) => setTimeout(r, 30)); assert.ok(!isHeld(b), "안 끝나는 약속이어도 풀린다");
});
test("막대: 창이 떠 있는 동안 아래로, 여는 중에 또 눌러도 한 번", async () => {
  const styles = [], subs = {}; const mk = () => ({ kids: [], setAttribute: async () => {}, setStyleAttribute: async (s) => { styles.push(s); }, setInnerHTML: async () => {}, remove: async () => {}, appendChild: async () => {}, getBoundingClientRect: async () => ({ width: 400, height: 800 }), querySelector: async (q) => (q.startsWith(":scope > :nth-child") ? { addEventListener: async (t, f) => { subs[t] = f; return t; }, removeEventListener: async () => {} } : null) });
  const body = mk(), doc = { querySelector: async (q) => (q === "body" ? body : null), createElement: async () => mk(), addEventListener: async (t, f) => { subs[`d:${t}`] = f; return t; }, removeEventListener: async () => {}, defaultView: { innerHeight: 800 } };
  let opens = 0, done; const d = createDock({ pluginStorage: { getItem: async () => null, setItem: async () => {} } }, { ensureDoc: async () => doc, items: [{ key: "a", title: "A", open: () => { opens++; return new Promise((r) => { done = r; }); } }] });
  assert.ok(await d.show()); assert.match(styles.at(-1), /z-index:2147482000/);
  await d.under(true); assert.match(styles.at(-1), /z-index:999/); await d.under(false); assert.match(styles.at(-1), /z-index:2147482000/);
  const tap = async () => { subs.pointerdown({ clientX: 380, clientY: 400 }); await new Promise((r) => setTimeout(r)); subs["d:pointerup"]({}); await new Promise((r) => setTimeout(r)); };
  await tap(); await new Promise((r) => setTimeout(r, 380)); await tap(); assert.equal(opens, 1);
  done(); await new Promise((r) => setTimeout(r, 380)); await tap(); assert.equal(opens, 2);
});
