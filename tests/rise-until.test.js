import test from "node:test";
import assert from "node:assert/strict";
import { riseUntil, trimCovered } from "../src/engine/historytrim.js";

const chatOf = (n) => Array.from({ length: n }, (_, i) => ({ role: i % 2 ? "char" : "user", data: `${i % 2 ? "봇" : "나"} 메시지 ${i}번 — 이야기가 이어지며 서로 다른 내용이 길게 적혀 있어요 ${"가나다".repeat(5)} ${i}` }));
const reqOf = (chat, from) => [{ role: "system", content: "시스템 지침" }, ...chat.slice(from).map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.data }))];

test("신고 #95: 리스가 매 턴 앞을 잘라도, 묶음 경계까지 빼서 첫 대화가 여러 턴 그대로", () => {
  const firsts = [];
  for (let turn = 0; turn < 8; turn++) {
    const n = 80 + turn * 2, chat = chatOf(n), from = 20 + turn * 2;   // 리스가 매 턴 한 쌍씩 더 자름
    const req = reqOf(chat, from);
    const until = riseUntil(req, chat, 5, { keepTurns: 10, step: 10, coveredAt: n - 30 });
    assert.ok(until >= from - 1, "리스가 자른 자리 이상");
    const out = trimCovered(req, chat, { keepTurns: 10, step: 10, coveredAt: n - 30, until }).messages;
    firsts.push(out[1].content);
  }
  const distinct = new Set(firsts).size;
  assert.ok(distinct <= 3, `8턴 동안 첫 대화가 바뀐 횟수가 적어야 함: ${distinct}`);
});
test("리스가 자르지 않았으면 경계를 그대로 둔다", () => {
  const chat = chatOf(60);
  assert.equal(riseUntil(reqOf(chat, 0), chat, 9, { keepTurns: 10, step: 10, coveredAt: 40 }), 9);
});
test("요약 안 된 글(coveredAt 뒤)까지는 올리지 않는다", () => {
  const chat = chatOf(60);
  assert.equal(riseUntil(reqOf(chat, 30), chat, 9, { keepTurns: 10, step: 10, coveredAt: 15 }), 9);
});
