// 12-13 '[상태] 호감도 9'처럼 [로 시작하는 한 줄 글을 안내 머리줄로 착각해, 3턴째부터 바뀐 값이 모델에 안 가던 버그(engine/appendledger.js)
import test from "node:test";
import assert from "node:assert/strict";
import { appendLedger, createLedger } from "../src/engine/appendledger.js";
import { tagged, addLayout } from "../src/engine/gemtail.js";
// turns: 턴마다 옮긴 글 → 각 턴에 모델이 마지막으로 보는 '호감도' 줄
function play(turns) {
  const L = createLedger(), chat = []; return turns.map((x, i) => {
    chat.push({ role: "user", memo: "u" + i, content: `말 ${i}` });
    const out = appendLedger(addLayout([{ role: "system", content: "프리셋" }, ...chat.slice(0, -1), { role: "user", content: tagged("sys", x) }, chat.at(-1)]), L).messages;
    chat.push({ role: "assistant", memo: "a" + i, content: `답 ${i}` });
    return out.map((m) => m.content).join("\n").split("\n").filter((l) => /호감도/.test(l)).at(-1);
  });
}
test("한 줄 글의 새 값이 매 턴 간다", () => { const t = [3, 6, 9, 12].map((n) => `[상태] 호감도 ${n}`); assert.deepEqual(play(t), t); });
test("값이 되돌아와도 다시 간다", () => { const t = [10, 8, 10].map((n) => `[상태] 호감도 ${n}`); assert.deepEqual(play(t), t); });
test("아래 줄은 그대로고 첫 줄 값만 바뀌어도 간다", () => { const t = [3, 6, 9].map((n) => `[상태] 호감도 ${n}`); assert.deepEqual(play(t.map((x) => x + "\n장소 학교")), t); });
test("대괄호 안 값도 간다", () => { const t = [3, 6, 9].map((n) => `[상태: 호감도 ${n}]`); assert.deepEqual(play(t), t); });
