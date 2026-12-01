// 다시 생성·삭제로 사라진 응답이 끝낸 기록(상태 등)이 되살아나지 않던 문제
import test from "node:test";
import assert from "node:assert/strict";
import { reconcile } from "../src/engine/memoryreconcile.js";
import { resolveConflicts, currentState, setValid } from "../src/engine/memorytrust.js";
import { messageIdentity } from "../src/engine/chattext.js";

const msgs = ["첫 응답 부상 이야기", "둘째 응답 회복 이야기", "셋째 응답 임신 이야기"].map((data, i) => ({ role: "char", data, chatId: `c${i}` }));
const st = (i, v, o = {}) => ({ id: `r${i}`, at: i, mid: `c${i}`, h: messageIdentity(msgs[i]), act: `상태: ${v}`, g: "A", kd: "f", fc: "H", attr: { c: "status", k: "상태", v }, at_ms: 1000 + i, ...o });
const make = (...vs) => { const recs = []; vs.forEach((v, i) => { const r = st(i, v); resolveConflicts(recs, r, { now: 1 }); recs.push(r); }); return { people: { 민지: { name: "민지", records: recs } }, scenes: [], rels: {}, emo: {}, open: [] }; };
const now = (f) => currentState(f.people.민지)?.v ?? "";
test("‘회복’ 응답을 다시 생성하면 ‘부상’이 돌아오고, 되돌리면 다시 ‘회복’", () => {
  const f = make("부상", "회복"); assert.equal(now(f), "회복");
  reconcile(f, [msgs[0]]); assert.equal(now(f), "부상");
  reconcile(f, msgs.slice(0, 2)); assert.equal(now(f), "회복");
});
test("가운데 응답만 사라지면: 더 나중 값이 살아 있으니 처음 값은 되살아나지 않는다", () => {
  const f = make("부상", "회복", "임신"); reconcile(f, [msgs[0], msgs[2]]);
  assert.equal(now(f), "임신"); assert.equal(f.people.민지.records[0].valid, false);
});
test("마지막 응답이 사라지면 바로 앞 값만 돌아온다", () => {
  const f = make("부상", "회복", "임신"); reconcile(f, msgs.slice(0, 2)); assert.equal(now(f), "회복"); assert.equal(f.people.민지.records[0].valid, false);
});
test("사용자가 직접 끝낸 기록은 되살리지 않는다", () => {
  const f = make("부상", "회복"); setValid(f.people.민지.records[0], false); reconcile(f, [msgs[0]]); assert.equal(f.people.민지.records[0].valid, false);
});
test("과거 회상이라 끝난 기록(by 없음)과, 끝낸 기록이 목록에 없는 예전 데이터는 그대로 둔다", () => {
  const f = make("부상", "회복"), [a] = f.people.민지.records; a.inv = { why: "past", at_ms: 1 }; reconcile(f, [msgs[0]]); assert.equal(a.valid, false);
  const g = make("부상", "회복"); g.people.민지.records.pop(); reconcile(g, [msgs[0]]); assert.equal(g.people.민지.records[0].valid, false);
});
test("정리(cleanOrphans)로 사라진 기록이 지워진 뒤에도 되살아난 값이 유지된다", async () => {
  const { cleanOrphans } = await import("../src/engine/memoryreconcile.js");
  const f = make("부상", "회복"); cleanOrphans(f, [msgs[0]]); assert.equal(now(f), "부상"); reconcile(f, [msgs[0]]); assert.equal(now(f), "부상");
});
