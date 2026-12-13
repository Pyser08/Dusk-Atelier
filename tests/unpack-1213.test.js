// 12-13 내 마지막 말에 붙은 큰 지침(engine/lastsplit.js)·대화를 한 칸으로 합친 프리셋(engine/unpack.js)이 Gemini 4 캐시를 매 턴 0으로 만들던 문제
import test from "node:test";
import assert from "node:assert/strict";
import { unpack, repack } from "../src/engine/unpack.js";
import { splitLast } from "../src/engine/lastsplit.js";
import { run } from "../tools/sim/dynlore.mjs";
import { CASES, lore } from "../tools/sim/other-causes.mjs";
const chatOf = (n) => ({ message: Array.from({ length: n * 2 + 1 }, (_, i) => ({ role: i % 2 ? "char" : "user", chatId: "m" + i, data: `${i}번째 말이다. 조금 길게 적어 본다.` })) });
const BIG = "[지침] " + "이번 답에서 지킬 것을 적는다. ".repeat(150);
test("나눴다 합치면 글자까지 원래와 같다", () => {
  const chat = chatOf(5), old = chat.message.slice(0, -1), me = chat.message.at(-1).data, sys = { role: "system", content: "프리셋" };
  for (const list of [
    [sys, { role: "user", content: `<기록>\n${old.map((m) => m.data).join("\n\n")}\n</기록>` }, { role: "user", content: me }],
    [sys, { role: "user", content: `# 기록\n${[...old, chat.message.at(-1)].map((m) => (m.role === "user" ? "User: " : "Char: ") + m.data).join("\n\n")}\n\n이어 써라.  \n` }],
    [sys, { role: "assistant", content: old.map((m, i) => (i === 3 ? "정규식이 바꾼 글" : m.data)).join("\n") }, { role: "user", content: `<입력>\n${me}\n</입력>` }, { role: "system", content: "끝" }],
  ]) { const u = unpack(list, chat); assert.ok(u.n >= 5); assert.ok(u.messages.length > list.length); assert.deepEqual(repack(u.messages), list); }
});
test("말마다 칸이 따로 있거나, 원문과 못 맞추면 손대지 않는다", () => {
  const chat = chatOf(5), me = chat.message.at(-1).data, cells = chat.message.map((m) => ({ role: m.role === "user" ? "user" : "assistant", memo: m.chatId, content: m.data }));
  for (const list of [cells, [{ role: "user", content: "전혀 다른 요약 글" }, { role: "user", content: me }], [{ role: "user", content: chat.message.filter((m) => m.role === "char").map((m) => m.data).join("\n") }, { role: "user", content: me }]]) { const u = unpack(list, chat); assert.equal(u.n, 0); assert.equal(u.messages, list); }
});
test("마지막 말에 붙은 큰 지침만 옆 칸으로 나눈다", () => {
  const chat = chatOf(2), id = chat.message.at(-1).chatId, me = chat.message.at(-1).data, go = (content) => splitLast([{ role: "user", memo: id, content }], chat).messages.map((m) => m.content);
  assert.deepEqual(go(`${me}\n\n${BIG}`), [me, BIG.trim()]); assert.deepEqual(go(`${BIG}\n\n${me}`), [BIG.trim(), me]);
  assert.deepEqual(go(`<입력>\n${me}\n</입력>\n\n${BIG}`), [`<입력>\n${me}\n</입력>`, BIG.trim()]);
  for (const x of [me, `${me}\n\n짧은 지침`, `${me} ${BIG}`, `<입력>\n\n${me}\n\n${BIG}\n</입력>`, `${BIG}\n\n${me}\n\n${BIG}`, `${me}\n\n${BIG}\n\n${me}`]) assert.deepEqual(go(x), [x]);   // 작음·안 나뉨·태그로 감쌈·양쪽·두 번
});
for (const name of ["내 마지막 말에만 큰 지침이 붙음(정규식)", "내 마지막 말의 큰 지침이 매 턴 바뀜(정규식)", "프리셋이 대화를 한 칸으로 합침", "한 칸 대화(이름표·이번 말까지 한 칸)"])
  test(`Gemini 4 모의: ${name} — 캐시가 이어지고 글이 빠지지 않는다`, async () => { const rows = await run({ lore, vars: {}, turns: 12, churn: 0, merged: false, edit: CASES[name] }); assert.deepEqual(rows.filter((r) => r.turn > 4 && r.pct < 80).map((r) => r.turn), []);   // 고정 지침을 앞으로 옮기는 4턴째 한 번은 빼고
    assert.deepEqual(run.lost, []); assert.deepEqual(run.order, []); });
