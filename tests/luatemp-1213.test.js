// 12-13 Lua 봇: 내 말 채팅 원문에 이번 턴 자료를 써넣고 다음 턴에 원문에서 지워, Gemini 4 캐시가 장면이 진행되는 턴마다 0이던 문제(engine/lastsplit.js splitTemp)
import test from "node:test";
import assert from "node:assert/strict";
import { learnTemp, splitTemp, tempFromJSON } from "../src/engine/lastsplit.js";
import { run } from "../tools/sim/dynlore.mjs";
import { lore } from "../tools/sim/other-causes.mjs";
const body = (t) => Array.from({ length: 130 }, (_, k) => `승객 ${k}: 상태 ${(t * 7 + k) % 10}, 거리 ${t + k}, 시선이 흔들린다`).join("\n");
const BLOCK = { "주석 표시": (t) => `<!--X_P_START-->\n${body(t)}\n<!--X_P_END-->`, "표시 없음(배움)": (t) => `[이번 자료]\n${body(t)}\n[자료 끝]` };
// 턴마다 보낸 순간의 채팅: 이번 내 말에만 자료가 있고 지난 말에선 지워져 있다
const play = (block, front, T = 12) => { const past = [{ role: "char", chatId: "a0", data: "첫 장면이다. 천천히 시작한다." }]; return Array.from({ length: T }, (_, i) => { const t = i + 1, me = `나는 ${t}번째 행동을 한다.`, msgs = [...past, { role: "user", chatId: "u" + t, data: front ? `${block(t)}\n\n${me}` : `${me}\n\n${block(t)}` }];
  past.push({ role: "user", chatId: "u" + t, data: me }, { role: "char", chatId: "a" + t, data: Array.from({ length: 20 }, (_, k) => `${t}장 ${k}번째 문장이 이어진다.`).join("\n") }); return { msgs: structuredClone(msgs) }; }); };
for (const [name, block] of Object.entries(BLOCK)) for (const front of [true, false])
  test(`Gemini 4 모의: ${name}, ${front ? "앞" : "뒤"}에 붙음 — 캐시가 이어지고 글이 빠지지 않는다`, async () => { const rows = await run({ lore, vars: {}, turns: 12, churn: 0, play: play(block, front) }); assert.deepEqual(rows.filter((r) => r.turn > 4 && r.pct < 70).map((r) => [r.turn, r.pct]), []); assert.deepEqual(run.lost, []); assert.deepEqual(run.order, []); });
test("나눌 때 글과 순서를 지키고, 저장되는 것은 지문뿐이다", () => {
  const T = { id: null, text: "", marks: [] }, at = (t, d) => ({ message: [{ role: "user", chatId: "u1", data: d }, ...(t ? [{ role: "user", chatId: "u2", data: t }] : [])] }), B = BLOCK["표시 없음(배움)"];
  learnTemp(at(null, `${B(1)}\n\n가자`), T); learnTemp(at(`${B(2)}\n\n멈춰`, "가자"), T); assert.equal(T.marks.length, 1); assert.ok(!/자료|승객/.test(JSON.stringify(T.marks)));
  const r = splitTemp([{ role: "user", memo: "u2", content: `${B(2)}\n\n멈춰` }], { ...T, marks: tempFromJSON(JSON.parse(JSON.stringify(T.marks))) }); assert.deepEqual(r.messages, [{ role: "user", content: B(2) }, { role: "user", memo: "u2", content: "멈춰" }]);
});
test("내가 직접 고친 말·짧은 자료·가운데 낀 자료는 손대지 않는다", () => {
  const T = { id: null, text: "", marks: [] }, c = (d) => ({ message: [{ role: "user", chatId: "u1", data: d }] }); learnTemp(c("길게 쓴 말이다.\n둘째 줄\n셋째 줄"), T); learnTemp(c("길게 쓴 말이다."), T); assert.equal(T.marks.length, 0);
  for (const x of ["<!--A_START-->짧다<!--A_END-->\n가자", `앞말\n${BLOCK["주석 표시"](1)}\n뒷말`, BLOCK["주석 표시"](1)]) { const l = [{ role: "user", memo: "u1", content: x }]; assert.equal(splitTemp(l, T).messages, l); }
});
