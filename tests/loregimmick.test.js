// 2.4.0 기믹: 수식 확률 · 게이지(턴마다 변수 규칙 every·min·max) · 이벤트 덱
import test from "node:test";
import assert from "node:assert/strict";
import { collectManaged, evaluate, applySets, deckOf } from "../src/engine/lorerules.js";

const E = (name, rule = {}, ext = {}) => ({ mode: "normal", key: name, comment: name, content: name, ...(ext.folder ? { folder: ext.folder } : {}), extentions: { da_rid: `r_${name}`, da_rule: { on: true, mode: "all", cond: [{ t: "keys" }], prob: 100, ...rule }, ...(ext.x ?? {}) } });
const deck = (id, d) => ({ mode: "normal", key: "", comment: id, content: "", extentions: { da_folder: { id, deck: d } } });
const run = (es, text, { turn = 1, vars = {}, f = {}, rng = () => 0.5 } = {}) => { const items = collectManaged(es); const r = evaluate({ items, messages: [{ role: "user", data: text }], turn, state: { f, t: f }, vars, rng }); return { names: r.fired.map((x) => x.entry.comment).sort(), r, items }; };

test("수식 확률: 변수로 확률이 정해진다, 틀린 수식은 0", () => {
  const es = [E("고백", { prob: "aff_히나 / 3" })];
  assert.deepEqual(run(es, "고백", { vars: { $aff_히나: "150" }, rng: () => 0.49 }).names, ["고백"]);   // 50%
  assert.deepEqual(run(es, "고백", { vars: { $aff_히나: "150" }, rng: () => 0.51 }).names, []);
  assert.deepEqual(run(es, "고백", { vars: { $aff_히나: "300" }, rng: () => 0.99 }).names, ["고백"]);  // 100%
  assert.deepEqual(run([E("x", { prob: "((" })], "x", { rng: () => 0 }).names, []);
  assert.deepEqual(run([E("y", { prob: "turn * 10" })], "y", { turn: 3, rng: () => 0.29 }).names, ["y"]);
});
test("게이지: every턴마다만 바뀌고 min~max 안으로", () => {
  const it = { why: "조건", rule: { set: [{ name: "배고픔", op: "+", val: "30", max: "100" }, { name: "날", op: "+", val: "1", every: "3" }, { name: "체력", op: "-", val: "50", min: "0" }] } };
  assert.deepEqual(applySets([it], { $배고픔: "90", $날: "1", $체력: "20" }, { turn: 2 }), { 배고픔: "100", 체력: "0" });
  assert.deepEqual(applySets([it], { $배고픔: "0", $날: "1", $체력: "100" }, { turn: 3 }), { 배고픔: "30", 날: "2", 체력: "50" });
});
test("deckOf: every·n 기본 1, off면 없음", () => {
  assert.deepEqual(deckOf(deck("d", {})), { every: 1, n: 1, prob: {} });
  assert.equal(deckOf(deck("d", { off: true })), null);
});
// 날씨 덱: 3턴마다 하나, 맑음·비·눈
const weather = (prob = {}) => [deck("날씨", { every: 3, n: 1, prob }), E("맑음", { cond: [{ t: "text", keys: "@@없음@@" }] }, { folder: "날씨" }), E("비", { cond: [{ t: "text", keys: "@@없음@@" }] }, { folder: "날씨" }), E("눈", { cond: [{ t: "text", keys: "@@없음@@" }] }, { folder: "날씨" })];
test("덱: every턴이 아닐 땐 안 뽑고, 뽑는 턴엔 n개", () => {
  assert.deepEqual(run(weather(), "안녕", { turn: 2 }).names, []);
  assert.deepEqual(run(weather(), "안녕", { turn: 3, rng: () => 0 }).names, ["맑음"]);
});
test("덱: 이번 바퀴에 나온 건 빼고 뽑는다, 다 나오면 새 바퀴", () => {
  // 바퀴 = 3차례(턴 3·6·9). 턴 3에 맑음, 턴 6에 비가 나왔으면 턴 9엔 눈
  assert.deepEqual(run(weather(), "x", { turn: 9, rng: () => 0, f: { r_맑음: [3], r_비: [6] } }).names, ["눈"]);
  // 턴 12는 새 바퀴: 다시 셋 다 후보
  assert.deepEqual(run(weather(), "x", { turn: 12, rng: () => 0, f: { r_맑음: [3], r_비: [6], r_눈: [9] } }).names, ["맑음"]);
  // 뽑기 턴이 아닐 때 키워드로 켜진 건 '나온 것'이 아니다
  assert.deepEqual(run(weather(), "x", { turn: 6, rng: () => 0, f: { r_맑음: [4] } }).names, ["맑음"]);
});
test("덱: 비율대로(눈 0이면 안 나옴)", () => {
  assert.deepEqual(run(weather({ r_맑음: 0, r_비: 0 }), "x", { turn: 3, rng: () => 0.9 }).names, ["눈"]);
  assert.deepEqual(run(weather({ r_눈: 0 }), "x", { turn: 3, rng: () => 0.9 }).names, ["비"]);
});
