// 신고 #320-1: 편집기 겹침·로어북 덮어쓰기
import test from "node:test";
import assert from "node:assert/strict";
import { editConflicts, EditConflict, guardEdit, openOnce } from "../src/engine/editguard.js";

const lore = (...n) => n.map((c) => ({ key: c, content: c, comment: c }));
test("같은 칸을 나도 고치고 다른 곳에서도 바뀌었을 때만 막는다", () => {
  const o = { name: "봇", desc: "a", lorebook: lore("하나") };
  assert.deepEqual(editConflicts(o, { ...o, lorebook: lore("하나", "내것") }, { ...o, lorebook: lore("하나", "남의것") }).map((x) => x.label), ["로어북"]);
  assert.deepEqual(editConflicts(o, { ...o, desc: "b" }, { ...o, lorebook: lore("하나", "남의것") }), [], "서로 다른 칸이면 합쳐진다");
  assert.deepEqual(editConflicts(o, { ...o, lorebook: lore("하나", "같음") }, { ...o, lorebook: lore("하나", "같음") }), [], "똑같이 바뀌었으면 막지 않는다");
  assert.throws(() => guardEdit(o, { ...o, desc: "b" }, { ...o, desc: "c" }, { labels: { desc: "설명" } }), (e) => e instanceof EditConflict && /설명/.test(e.message));
});
test("리스가 채팅을 열며 채운 기본값은 바뀐 것으로 치지 않는다", () => {
  const o = { lorebook: lore("하나"), scenario: undefined, regex: [] }, d = { ...o, lorebook: lore("하나", "둘"), regex: [{ in: "a", out: "b" }] };
  const f = { lorebook: [{ key: "하나", content: "하나", comment: "하나", bookVersion: 2, id: "x", mode: "normal", activationPercent: 100, alwaysActive: false, secondkey: "" }], scenario: "" };
  assert.deepEqual(editConflicts(o, d, f), []);
});
test("같은 것을 잇달아 열어도 편집기는 하나, 닫으면 다시 새로 연다", async () => {
  let made = 0, fronts = [];
  const open = async () => { made++; await new Promise((r) => setTimeout(r, 5)); return { panel: { isConnected: true }, front: (t) => fronts.push(t) }; };
  const [a, b, c] = await Promise.all([openOnce("k", undefined, open), openOnce("k", "ai", open), openOnce("k", undefined, open)]);
  assert.equal(made, 1); assert.ok(a === b && b === c); assert.deepEqual(fronts, ["ai", undefined]);
  a.panel.isConnected = false;
  const [d, e] = await Promise.all([openOnce("k", undefined, open), openOnce("k", undefined, open)]);
  assert.equal(made, 2); assert.equal(d, e);
  await assert.rejects(openOnce("bad", undefined, async () => { throw new Error("x"); }));
  assert.ok((await openOnce("bad", undefined, open)).panel, "실패한 뒤에는 다시 열린다");
});
