// 12-26 캐싱: ① 닫히지 않는 태그·제목 때문에 기억 글이 통째로 또 붙던 것 ② OpenAI 형식 중계의 system 칸 판정
import { test } from "node:test";
import assert from "node:assert/strict";
import { autoFit, createAutoFit, unitsOf } from "../src/engine/autofit.js";
import { appendLedger, createLedger } from "../src/engine/appendledger.js";
import { TAIL_MARK } from "../src/engine/gemtail.js";
import { judgeHoist, midSystems } from "../src/engine/hoist.js";
import { parseRequest } from "../src/engine/reqdiff.js";

test("끝내 닫히지 않는 태그는 뒤 글을 한 덩어리로 묶지 않는다", () => {
  assert.equal(unitsOf("첫 줄 <br> 있음\n\n둘째\n\n셋째").length, 3);
  assert.equal(unitsOf("<START>\n\n둘째\n\n셋째").length, 3);
  assert.equal(unitsOf("<lore>\n\n둘째\n\n셋째\n</lore>\n\n넷째").length, 2, "제대로 닫힌 태그는 그대로 한 덩어리");
  assert.equal(unitsOf("<a>\n\n<a>\n\n안\n</a>\n\n밖").length, 2, "두 번 열고 한 번 닫으면 닫힌 데까지만 묶는다");
});
test("Dusk 글의 갈래는 앞 갈래의 제목에 삼켜지지 않는다", () => {
  const u = unitsOf("[Dusk · notes for this turn]\n(§2 · prompt)\n\n# 세계관\n\n항구\n\n(§3 · notes)\n[Dusk Memory]\n기억");
  assert.ok(u.some((x) => x.startsWith("(§3 ")), JSON.stringify(u));
});
const para = (k, n) => Array.from({ length: n }, (_, i) => `${k} 항목 ${i}: 항구의 등불과 규칙을 지키며 걷는 인물의 배경 설명 ${k}-${i}`).join("\n");
const setup = (head, whole = true) => {
  const T = TAIL_MARK.trim(), mem = (v, n) => [`${T}\n(§2 · prompt)\n${head}\n${Array.from({ length: 20 }, (_, i) => para("로어" + i, 12)).join("\n")}\n호감도: ${n}\n지금 장면: ${v}`];
  const sys = { role: "system", content: "지침 ".repeat(300) }, chat = [{ role: "user", content: "안녕 ".repeat(20), memo: "a" }, { role: "assistant", content: "답변 ".repeat(300), memo: "b" }], me = { role: "user", content: "이번 말입니다", memo: "c" };
  const L = createLedger(), S = createAutoFit(); return (v, n) => autoFit(S, appendLedger([sys, ...chat, ...mem(v, n).map((content) => ({ role: "user", content })), me], L, {}).messages, { whole }).messages;
};
const size = (l) => l.reduce((n, m) => n + m.content.length, 0), full = (l) => l.map((m) => m.content).join("\n");
for (const head of ["안내", "안내 <br> 표시", "# 세계관", "<세계관>"]) test(`다시 뽑을 때 큰 기억 글에서 달라진 줄만 붙는다: ${head}`, () => {
  const step = setup(head), a = step("항구에서 비를 피함", 10), b = step("성벽 위에서 편지를 읽음", 8);
  assert.ok(size(b) - size(a) < 900, `늘어난 글 ${size(b) - size(a)}자`);
  for (let i = 0; i < a.length - 1; i++) assert.equal(b[i].content, a[i].content, "직전 요청은 그대로 이어진다");
  const t = full(b); assert.ok(t.lastIndexOf("성벽 위에서 편지를 읽음") > t.lastIndexOf("항구에서 비를 피함")); assert.ok(t.lastIndexOf("호감도: 8") > t.lastIndexOf("호감도: 10"));
  const c = full(step("항구에서 비를 피함", 10)); assert.ok(c.lastIndexOf("호감도: 10") > c.lastIndexOf("호감도: 8"), "값이 되돌아오면 되돌아온 값이 마지막에 온다");
});
test("OpenAI 형식 본문의 제자리 system 칸은 '안 모음'이 아니라 모름", () => {
  const A = { role: "system", content: "맨 앞 지침입니다 ".repeat(6) }, M = { role: "system", content: "내 말 뒤에 두는 지침입니다 아주 중요한 규칙 모음 하나둘셋" }, u = { role: "user", content: "안녕" }, h = midSystems([A, u, M]);
  assert.equal(h.length, 1);
  assert.equal(judgeHoist(parseRequest(JSON.stringify({ model: "x", messages: [A, u, M] })), h), null);
  assert.equal(judgeHoist(parseRequest(JSON.stringify({ model: "x", messages: [A, u, { role: "user", content: `[새 글]\n${M.content}` }, M] })), h), null, "같은 글이 user 칸에도 있어도 모름");
  assert.equal(judgeHoist(parseRequest(JSON.stringify({ systemInstruction: { parts: [{ text: A.content }] }, contents: [{ role: "user", parts: [{ text: "안녕" }, { text: M.content }] }] })), h), false, "Gemini 본문에서 대화 속에 있으면 정말 안 모은 것");
});
test("다시 생성한 턴에 옛 대화를 자르면 모아 둔 글도 그 턴에 함께 적용한다(다음 턴·다시 생성에서 또 깨지지 않는다)", async () => {
  const { run } = await import("../tools/sim/cache-pipeline.mjs"), { randomScenario } = await import("../tools/sim/random-1225.mjs"), say = console.log; let rows;
  console.log = () => {}; try { rows = await run(randomScenario(60045)); } finally { console.log = say; }
  assert.deepEqual(rows.filter((r) => r.g4miss && !r.oldTok).map((r) => r.turn), [6], "자른 6턴만. 예전엔 6·7·8턴이 연달아 깨졌다");
});
