// 0.4.0 원문 근거: 기억이 안 보는 부분(HTML 태그·생각 글·상태창 꾸밈)만 고친 메시지는 같은 근거로 본다.
import test from "node:test";
import assert from "node:assert/strict";
import { reconcile } from "../src/engine/memoryreconcile.js";
import { messageIdentity } from "../src/engine/chattext.js";
import { contentHash, rescueAnchors } from "../src/engine/memanchor.js";
import { srcOf } from "../src/engine/memsrc.js";

const msg = (text, chatId) => ({ role: "char", data: text, chatId });
const anc = (at, m) => ({ at, mid: m.chatId ?? null, h: messageIdentity(m), c: contentHash(m) });
const run = (f, msgs) => { rescueAnchors(f, msgs); return reconcile(f, msgs); };
const base = "<div class='st'>호감 3</div>미나는 웃었다.<think>속으로 계산</think>";

test("contentHash ignores tags and reasoning", () => {
  assert.equal(contentHash(msg(base)), contentHash(msg("<div class='st2' style='color:red'>호감 3</div>미나는 웃었다.<think>다른 생각</think>")));
  assert.notEqual(contentHash(msg(base)), contentHash(msg("<div>호감 4</div>미나는 웃었다.")));
});
test("editing only hidden markup keeps the record and its done mark", () => {
  const old = msg(base, "m1"), edited = msg("<span class='x'>호감 3</span>미나는 웃었다.", "m1");
  const a = anc(0, old);
  const f = { people: { p: { records: [{ id: "r", ...a }] } }, scenes: [{ id: "s", ...a }], done: [a.h], cursor: { ...a }, rels: { k: { items: [{ src: srcOf(a) }] } } };
  assert.equal(run(f, [edited]), 0);
  const r = f.people.p.records[0];
  assert.ok(!r.orphan);
  assert.equal(r.h, messageIdentity(edited));
  assert.deepEqual(f.done, [messageIdentity(edited)]);
  assert.equal(f.cursor.h, messageIdentity(edited));
  assert.ok(!f.rels.k.items[0].orphan);
});
test("real content edit still orphans", () => {
  const old = msg(base, "m1"), edited = msg("<div>호감 3</div>미나는 울었다.", "m1");
  const f = { people: { p: { records: [{ id: "r", ...anc(0, old) }] } }, scenes: [] };
  assert.equal(run(f, [edited]), 1);
});
test("reroll without message id at another position is not matched by content", () => {
  const old = msg("<b>네.</b>"), other = msg("<i>네.</i>");
  const f = { people: { p: { records: [{ id: "r", ...anc(3, old) }] } }, scenes: [] };
  assert.equal(run(f, [msg("x"), other]), 1);
});
