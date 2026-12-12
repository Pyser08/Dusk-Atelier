// 12-12 신고 #162 후속: 소악마 프리셋(감싸개 + 내 말 뒤 지침 + 프리필 + 큰 지침) + Gemini 4
import test from "node:test";
import assert from "node:assert/strict";
import { run, SCENARIOS } from "../tools/sim/cache-pipeline.mjs";
import { createLedger, appendLedger, END_LINE } from "../src/engine/appendledger.js";
import { TAIL_MARK } from "../src/engine/gemtail.js";

const quiet = async (sc) => { const L = console.log; console.log = () => {}; try { return await run(sc); } finally { console.log = L; } };
for (const name of ["somak162hs", "somak162hv", "somak162h"]) test(`${name}: 지침이 자리 잡은 5턴부터 캐시가 이어지고, 글이 안 빠지고, assistant로 끝나지 않는다`, async () => {
  const r = await quiet(SCENARIOS[name]);
  assert.deepEqual(r.filter((x) => x.turn >= 5 && x.g4miss).map((x) => x.turn), []);
  assert.ok(!r.endModel, `끝 assistant ${r.endModel}`); assert.ok(!r.lost, `빠짐 ${r.lost}`); assert.ok(!r.orderBad, `순서 ${r.orderBad}`);
});

const U = (content, memo) => ({ role: "user", content, ...(memo ? { memo } : {}) }), A = (content, memo) => ({ role: "assistant", content, ...(memo ? { memo } : {}) });
const turnReq = (t, { post, tags = "" }) => { const chat = []; for (let k = 1; k < t; k++) chat.push(U(`말 ${k}`, "u" + k), A(`답 ${k}`, "a" + k));
  return [U("<Past>"), A("첫 인사", "g"), ...chat, U("</Past>"), U(TAIL_MARK + `\n[Dusk Memory]\n- 기억 ${t}`), U("<Current>"), U(`말 ${t}`, "u" + t), U("</Current>"), ...(tags ? [U(tags)] : []), A("알겠습니다."), U(post(t))]; };
const big = "출력 지침 " + "규칙 ".repeat(3000);

test("고정 지침 + 프리필: 지침은 앞에 한 번만, 끝에는 짧은 한 줄", () => {
  const L = createLedger(); let out; for (let t = 1; t <= 5; t++) out = appendLedger(turnReq(t, { post: () => big }), L).messages;
  assert.equal(out.filter((m) => m.content === big).length, 1); assert.equal(out.at(-1).content, END_LINE); assert.equal(out.at(-2).role, "assistant");
});
test("바뀌는 지침 + 프리필: 설정을 켜면 앞으로 가고, 끄면 제자리 + 이유를 알린다", () => {
  const post = (t) => `상태 ${t}\n${big}`, on = createLedger(), off = createLedger(); let a, b;
  for (let t = 1; t <= 3; t++) { a = appendLedger(turnReq(t, { post }), on, { liftPost: true }); b = appendLedger(turnReq(t, { post }), off); }
  assert.equal(a.messages.at(-1).content, END_LINE); assert.ok(a.messages.findIndex((m) => m.content === post(3)) < a.messages.findIndex((m) => m.content === "말 3"));
  assert.equal(b.messages.at(-1).content, post(3)); assert.ok(b.postStuck > 1500); assert.ok(b.left.some((x) => /^>u\d{4}/.test(x)), b.left.join());
});
test("칸 안에서 여닫는 태그가 맞으면 앞에 글이 있어도 옮기고, 짝이 안 맞으면 제자리", () => {
  for (const [tags, moved] of [["---\n<체크 목록>\n" + "작가 ".repeat(300) + "\n</체크 목록>", true], ["---\n" + "작가 ".repeat(300) + "\n</바깥>", false]]) {
    const L = createLedger(); let out; for (let t = 1; t <= 5; t++) out = appendLedger(turnReq(t, { post: () => big, tags }), L).messages;
    assert.equal(out.findIndex((m) => m.content === tags) < out.findIndex((m) => m.content === "말 1"), moved); }
});
