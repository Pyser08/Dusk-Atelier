// 12-13 프로필을 본문이 읊던 문제: 둘째 턴부터 제목('show it, never state it')이 빠져 새 프로필 줄만 내 말 앞에 붙었다(appendledger freshText)
import test from "node:test";
import assert from "node:assert/strict";
import { appendLedger, createLedger } from "../src/engine/appendledger.js";
import { TAIL_MARK } from "../src/engine/gemtail.js";
const U = (n) => ({ role: "user", content: `말 ${n}`, memo: "u" + n }), A = (n) => ({ role: "assistant", content: `응답 ${n}`, memo: "a" + n });
const dusk = (t) => ({ role: "user", content: TAIL_MARK.trim() + "\n" + t });
const CORE = "[Character core — personality to keep consistent; show it, never state it]", SECRET = "[Personal details — hint through behaviour; sore spots and secrets are never named or explained by the narrator unless the story reveals them]";
const note = (core, belief = "- 미나: 하루가 떠났다고 믿음") => `[Dusk Memory — story so far. Newer facts win.]\nFalse beliefs (each acts on them until learning the truth):\n${belief}\n${CORE}\n- 미나: ${core}\n${SECRET}\n- 미나: 비밀: 편지를 숨김`;
const turn2 = (second, mk = dusk) => { const L = createLedger(); appendLedger([{ role: "system", content: "P" }, U(0), A(0), U(1), mk(note("차갑다"))], L); const r = appendLedger([{ role: "system", content: "P" }, U(0), A(0), U(1), A(1), U(2), mk(second)], L).messages; return r.filter((m) => String(m.content).includes("notes for this turn")).at(-1)?.content ?? ""; };
test("새 프로필 줄 위에 지시가 든 제목이 남고, 안 바뀐 칸 제목은 안 나온다", () => {
  const t = turn2(note("조금 누그러졌다")); assert.ok(t.includes(`${CORE}\n- 미나: 조금 누그러졌다`), t); assert.ok(!t.includes("Personal details")); assert.ok(!t.includes("False beliefs")); assert.match(t, /never recite/);
});
test("다른 칸은 짧은 제목만: 거짓 믿음이 사실처럼 보이지 않게", () => {
  const t = turn2(note("차갑다", "- 미나: 하루가 죽었다고 믿음")); assert.ok(t.includes("False beliefs:\n- 미나: 하루가 죽었다고 믿음"), t); assert.ok(!t.includes("Character core"));
});
test("바뀐 게 없으면 아무것도 안 붙는다", () => {
  const L = createLedger(); appendLedger([U(0), A(0), U(1), dusk(note("차갑다"))], L); const r = appendLedger([U(0), A(0), U(1), A(1), U(2), dusk(note("차갑다"))], L).messages;
  assert.equal(r.filter((m) => String(m.content).includes("notes for this turn")).length, 1);
});
import { extLine } from "../src/engine/humanitems.js";
test("약점이라는 이름표를 그대로 보내지 않고, 매 턴 머리말에도 비치기만 하라는 지시가 남는다", () => {
  const l = extLine({ zones: [{ part: "ear", level: 3, spot: "귓불 뒤", note: "숨이 멎음" }] }); assert.ok(l.includes("귓불 뒤"), l); assert.doesNotMatch(l, /약점/);
  assert.match(turn2(note("조금 누그러졌다")), /weak points, secrets and desires are only hinted at/);
});
