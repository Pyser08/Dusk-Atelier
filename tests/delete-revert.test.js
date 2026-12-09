// 12-09 대화를 지우면(여러 턴 삭제·리롤) 직접 만든 게이지·몸 상태·인물 위키도 지운 응답만큼 되돌린다
import test from "node:test";
import assert from "node:assert/strict";
import { messageIdentity, messageIdOf } from "../src/engine/chattext.js";
import { reconcile, aliveIn } from "../src/engine/memoryreconcile.js";
import { restoreBody, saveBody } from "../src/engine/bodysnap.js";
import { wikiRollbackTargets } from "../src/data/pot/auto-wiki.js";
const chat = (n) => Array.from({ length: n }, (_, i) => ({ role: i % 2 ? "char" : "user", data: `${i}번째 말 — 본문 ${i}`, chatId: `m${i}` }));
const anchor = (msgs, i) => ({ at: i, mid: messageIdOf(msgs[i]) ?? null, h: messageIdentity(msgs[i]) });

test("직접 만든 게이지: 지운 응답의 자동 변화만 최근 것부터 되돌린다(그 뒤 직접 고친 값은 그대로)", () => {
  const msgs = chat(8), src = (i) => { const a = anchor(msgs, i); return { chatId: a.mid, hash: a.h, at: i }; };
  const f = { gauge: { vals: { g1: { 미나: { v: 30, name: "미나" } } }, log: [
    { kind: "auto", src: src(3), items: [{ g: "g1", who: "미나", from: 10, to: 20 }] },
    { kind: "auto", src: src(5), items: [{ g: "g1", who: "미나", from: 20, to: 25 }] },
    { kind: "auto", src: src(7), items: [{ g: "g1", who: "미나", from: 25, to: 30 }] }] } };
  reconcile(f, msgs.slice(0, 4));   // 5·7번 응답 삭제
  assert.equal(f.gauge.vals.g1.미나.v, 20); assert.equal(f.gauge.log.length, 1);
  const g = { gauge: { vals: { g1: { 미나: { v: 99, name: "미나" } } }, log: [{ kind: "auto", src: src(7), items: [{ g: "g1", who: "미나", from: 25, to: 30 }] }] } };
  reconcile(g, msgs.slice(0, 4)); assert.equal(g.gauge.vals.g1.미나.v, 99, "그 뒤 바뀐 값은 건드리지 않음");
});

test("몸 상태: 끝쪽 응답을 지우면 가장 먼저 지운 응답 직전 상태로, 중간만 지우면 그대로", () => {
  const msgs = chat(10), f = { life: { turn: 0, p: { a: { lust: 30 } } } };
  for (const i of [3, 5, 7, 9]) { saveBody(f, anchor(msgs, i)); f.life = { turn: i, p: { a: { lust: 30 + i } } }; f.nsfw = { a: { n: i } }; }
  assert.equal(saveBody(f, anchor(msgs, 9)), false, "같은 응답을 다시 반영하면 처음 저장한 것 유지");
  const kept = msgs.slice(0, 6);   // 7·9 삭제
  assert.equal(restoreBody(f, aliveIn(kept)), 2);
  assert.deepEqual(f.life, { turn: 5, p: { a: { lust: 35 } } }); assert.deepEqual(f.nsfw, { a: { n: 5 } }); assert.equal(f.bodySnaps.length, 2);
  assert.equal(restoreBody(f, aliveIn(kept)), 0, "다시 불러도 그대로");
  const mid = [...msgs.slice(0, 3), ...msgs.slice(4)];   // 3번만 지움(뒤 응답은 살아 있음)
  const h = { life: { turn: 0 } }; for (const i of [3, 5]) { saveBody(h, anchor(msgs, i)); h.life = { turn: i }; }
  assert.equal(restoreBody(h, aliveIn(mid)), 0); assert.equal(h.life.turn, 5);
});

test("몸 상태: 리롤(같은 자리 새 응답)이면 옛 응답 직전으로 돌려 새 응답을 다시 센다", () => {
  const msgs = chat(6), f = { life: { turn: 1 } };
  saveBody(f, anchor(msgs, 5)); f.life = { turn: 5, sex: 1 };
  const re = [...msgs.slice(0, 5), { role: "char", data: "다시 생성한 응답", chatId: "m5b" }];
  assert.equal(restoreBody(f, aliveIn(re)), 1); assert.deepEqual(f.life, { turn: 1 });
});

test("인물 위키: 이 자리부터 뒤의 사라진 응답 기록을 모두 뒤에서부터 되돌린다", () => {
  const rec = (i, id = `m${i}`) => ({ status: "completed", messageIndex: i, messageId: id });
  const automation = { activeByMessage: { k3: "r3", k5: "r5", k7: "r7", k9: "r9" }, records: { r3: rec(3), r5: rec(5), r7: rec(7), r9: rec(9) } };
  // 7·8·9 지우고(홀수 개라 자리가 엇갈림) 6번 자리에 새 응답
  const chatIds = new Set(["m0", "m1", "m2", "m3", "m4", "m5", "new6"]);
  assert.deepEqual(wikiRollbackTargets(automation, { messageKey: "k6", identity: "x", messageIndex: 6, chatIds }), [["k9", "r9"], ["k7", "r7"]]);
  // 리롤: 같은 자리 다른 응답
  assert.deepEqual(wikiRollbackTargets(automation, { messageKey: "k9", identity: "x", messageIndex: 9, chatIds: new Set(["m3", "m5", "m7"]) }), [["k9", "r9"]]);
  // 앞쪽(살아 있는) 기록은 건드리지 않음
  assert.deepEqual(wikiRollbackTargets(automation, { messageKey: "k11", identity: "x", messageIndex: 11, chatIds: new Set(["m3", "m5", "m7", "m9"]) }), []);
});
