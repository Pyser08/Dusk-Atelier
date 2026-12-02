// 2.4.0 고르기: 소속이 켜지면 바로 아래 하위 소속 중 n개만, 연쇄는 대상 중 n개만 — 확률은 비율로 환산해서 뽑는다
import test from "node:test";
import assert from "node:assert/strict";
import { collectManaged, evaluate, pickWeighted, affOf } from "../src/engine/lorerules.js";

const folder = (id, parent, aff) => ({ mode: "normal", key: id, comment: `[소속] ${id}`, content: "", folder: parent, extentions: { da_folder: { id, aff }, da_rid: `r_${id}`, da_rule: { on: true, cond: [{ t: "text", keys: id }], mode: "all", prob: 100 } } });
const member = (name, parent, rule = {}) => ({ mode: "normal", key: name, comment: name, content: name, folder: parent, extentions: { da_rid: `r_${name}`, da_rule: { on: true, cond: [{ t: "text", keys: name }], mode: "all", prob: 100, ...rule } } });
const names = (r) => r.fired.map((f) => f.entry.comment.replace("[소속] ", "")).sort();
const seq = (...v) => { let i = 0; return () => v[i++ % v.length]; };

test("pickWeighted: 비율 환산(30·50 → 37.5%·62.5%), 뽑힌 것은 빼고 다시 계산, 0은 후보 아님", () => {
  const pool = [{ it: "A", w: 30 }, { it: "B", w: 50 }, { it: "Z", w: 0 }];
  assert.deepEqual(pickWeighted(pool, 1, () => 0.37), ["A"]);   // 0.37 × 80 = 29.6 < 30
  assert.deepEqual(pickWeighted(pool, 1, () => 0.38), ["B"]);   // 30.4 ≥ 30
  assert.deepEqual(pickWeighted(pool, 2, () => 0.9), ["B", "A"]);
  assert.deepEqual(pickWeighted(pool, 5, () => 0.5).sort(), ["A", "B"], "가중치 0은 끝까지 안 뽑힘");
  // 많이 굴려 보면 비율이 맞다
  let a = 0; const r = (() => { let s = 1; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
  for (let i = 0; i < 20000; i++) if (pickWeighted(pool, 1, r)[0] === "A") a++;
  assert.ok(Math.abs(a / 20000 - 0.375) < 0.015, `A 비율 ${a / 20000}`);
});

// 게헨나(하위 소속 1개 고르기) ⊃ 선도부(50) ⊃ 히나, 만마전(50) ⊃ 마코토, 그리고 게헨나에 바로 들어 있는 이로하
const book = (pick, extra = {}) => [
  folder("게헨나", null, { def: 100, max: "", prob: { r_선도부: 50, r_만마전: 50, ...extra }, ...(pick ? { pick } : {}) }),
  folder("선도부", "게헨나", { def: 100, max: "", prob: {} }), member("히나", "선도부"),
  folder("만마전", "게헨나", { def: 100, max: "", prob: {} }), member("마코토", "만마전"),
  member("이로하", "게헨나")
];
const run = (es, text, rng) => evaluate({ items: collectManaged(es), messages: [{ role: "user", data: text }], turn: 1, rng });

test("고르기 없음(예전 그대로): 소속이 켜지면 하위 소속 구성원까지 모두, 하위 소속은 안 뽑음", () => {
  assert.deepEqual(names(run(book(null), "게헨나", () => 0)), ["게헨나", "마코토", "이로하", "히나"]);
});
test("하위 소속 1개 고르기: 50·50 중 하나만 → 그 소속의 구성원만, 바로 든 구성원은 그대로", () => {
  assert.deepEqual(names(run(book({ n: 1 }), "게헨나", () => 0.2)), ["게헨나", "선도부", "이로하", "히나"]);
  assert.deepEqual(names(run(book({ n: 1 }), "게헨나", () => 0.7)), ["게헨나", "마코토", "만마전", "이로하"]);
});
test("하위 소속 2개 고르기: 둘 다", () => {
  assert.deepEqual(names(run(book({ n: 2 }), "게헨나", () => 0.5)), ["게헨나", "마코토", "만마전", "선도부", "이로하", "히나"]);
});
test("이미 켜진 하위 소속은 후보에서 빠지고, 남은 것 중에서 고른다", () => {
  assert.deepEqual(names(run(book({ n: 1 }), "게헨나 선도부", () => 0.1)), ["게헨나", "마코토", "만마전", "선도부", "이로하", "히나"]);
});
test("affOf: pick은 1 이상 정수만", () => {
  assert.equal(affOf(folder("x", null, { pick: { n: 0 } })).pick, null);
  assert.deepEqual(affOf(folder("x", null, { pick: { n: "2" } })).pick, { n: 2 });
});

// 연쇄 고르기: 프라나 → 아로나(30)·유우카(50) 중 1개
const chainBook = (chainPick) => { const es = [member("프라나", null, { chain: [{ rid: "r_아로나", prob: 30 }, { rid: "r_유우카", prob: 50 }], ...(chainPick ? { chainPick } : {}) }), member("아로나", null), member("유우카", null)]; return es; };
test("연쇄 고르기 없음(예전 그대로): 대상마다 따로 굴림", () => {
  assert.deepEqual(names(run(chainBook(null), "프라나", () => 0.1)), ["아로나", "유우카", "프라나"]);
  assert.deepEqual(names(run(chainBook(null), "프라나", () => 0.9)), ["프라나"]);
});
test("연쇄 1개 고르기: 30·50 → 비율로 하나만, 하나는 꼭 켜짐", () => {
  assert.deepEqual(names(run(chainBook({ n: 1 }), "프라나", () => 0.3)), ["아로나", "프라나"]);
  assert.deepEqual(names(run(chainBook({ n: 1 }), "프라나", () => 0.9)), ["유우카", "프라나"]);
});
