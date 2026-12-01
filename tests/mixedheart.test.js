import { test } from "node:test";
import assert from "node:assert/strict";
import { findClash, maskOf, heartOf, pickHeartLine, heartLine, HEART_MIN, HEART_LINE } from "../src/engine/mixedheart.js";

const LIB = {
  "pull-push": { plain: ["a1", "a2", "a3"], press: ["b1", "b2"], flip: ["c1", "c2"], joke: ["d1"], dodge: ["e1"] },
  "hope-hurt": { plain: ["h1"], press: ["h2"], flip: ["h3"], joke: ["h4"], dodge: ["h5"] },
};

test("한쪽만 세면 충돌 없음", () => {
  assert.equal(findClash({ tags: { affection: 9, hostility: 1 } }), null);
  assert.equal(findClash({ tags: { hostility: 9 } }), null);
});

test("끌림과 밀어냄이 둘 다 세면 pull-push, 세기는 작은 쪽", () => {
  const c = findClash({ tags: { affection: 8, hostility: 6 } });
  assert.equal(c.k, "pull-push"); assert.equal(c.s, 6);
});

test("앙금도 밀어냄으로 친다", () => {
  const c = findClash({ tags: { affection: 7 }, rifts: [{ state: "resolved", grudge: "deep" }] });
  assert.equal(c.k, "pull-push"); assert.ok(c.s >= HEART_MIN);
});

test("친밀한데 열린 갈등이면 hope-hurt", () => {
  const c = findClash({ tags: {}, intim: 8, rifts: [{ state: "open", grudge: "none" }] });
  assert.equal(c.k, "hope-hurt");
});

test("소유욕은 남 앞일 때만 체면과 부딪힘", () => {
  assert.equal(findClash({ tags: { possess: 8 }, crowd: false }), null);
  assert.equal(findClash({ tags: { possess: 8 }, crowd: true }).k, "own-face");
});

test("의존이 높고 신뢰가 낮으면 lean-doubt", () => {
  assert.equal(findClash({ tags: { dependence: 8, trust: 1 } }).k, "lean-doubt");
});

test("가장 센 충돌 하나만", () => {
  const c = findClash({ tags: { affection: 9, hostility: 4, dependence: 9, trust: 0 } });
  assert.equal(c.k, "lean-doubt");
});

test("겉: 민감한 주제가 걸리면 회피", () => {
  assert.equal(maskOf({ trigger: true, axes: { directness: 90 } }), "dodge");
});

test("겉: 직접적이고 친하면 그대로, 돌려 말하면 뒤집기", () => {
  assert.equal(maskOf({ axes: { directness: 85 }, intim: 8 }), "plain");
  assert.equal(maskOf({ axes: { directness: 15 }, intim: 3 }), "flip");
});

test("겉: 남 앞이면 한 단계 더 숨김, 피곤하면 덜 숨김", () => {
  assert.equal(maskOf({ axes: { directness: 85 }, intim: 8, crowd: true }), "press");
  assert.equal(maskOf({ axes: { directness: 15 }, intim: 3, cond: { tired: true } }), "press");
});

test("관성: 직전 겉이 뒤집기면 사건 없이 그대로로 가지 않음", () => {
  const h = heartOf({ tags: { affection: 8, hostility: 6 }, axes: { directness: 85 }, intim: 8 }, { prev: { k: "pull-push", m: "flip" } });
  assert.equal(h.m, "press");
  const h2 = heartOf({ tags: { affection: 8, hostility: 6 }, axes: { directness: 85 }, intim: 8, event: true }, { prev: { k: "pull-push", m: "flip" } });
  assert.equal(h2.m, "plain");
});

test("충돌 없으면 heartOf null", () => {
  assert.equal(heartOf({ tags: { affection: 9 } }), null);
});

test("문장: 같은 키면 같은 결과(리롤), 쉬는 문장은 피함", () => {
  const h = { k: "pull-push", m: "plain" };
  const a = pickHeartLine(LIB, h, { seed: "chat|5|민아" }), b = pickHeartLine(LIB, h, { seed: "chat|5|민아" });
  assert.equal(a, b); assert.ok(LIB["pull-push"].plain.includes(a));
  const used = new Map([["a1", 5], ["a2", 5]]);
  assert.equal(pickHeartLine(LIB, h, { seed: "x", used, turn: 6 }), "a3");
});

test("문장: 모두 쉬는 중이면 가장 오래 쉰 것", () => {
  const used = new Map([["a1", 3], ["a2", 5], ["a3", 6]]);
  assert.equal(pickHeartLine(LIB, { k: "pull-push", m: "plain" }, { seed: "x", used, turn: 7 }), "a1");
});

test("문장 줄: 이름·상대·길이 한도", () => {
  const s = heartLine("민아", "{{user}}", "x".repeat(500));
  assert.ok(s.startsWith("- 민아→{{user}}: ")); assert.ok(s.length <= HEART_LINE);
});

import { HEART_LINES } from "../src/data/heartlines.js";
test("라이브러리: 충돌 5종 × 겉 5종, 칸마다 3개 이상, 감정 이름 대신 행동, 길이 한도", () => {
  const K = ["pull-push", "hope-hurt", "own-face", "lean-doubt", "misread"], M = ["plain", "press", "joke", "flip", "dodge"];
  const seen = new Set();
  for (const k of K) for (const m of M) {
    const list = HEART_LINES[k]?.[m]; assert.ok(Array.isArray(list) && list.length >= 3, `${k}/${m}`);
    for (const s of list) { assert.ok(s.length <= 160, s); assert.ok(!seen.has(s), `중복 ${s}`); seen.add(s); }
  }
  assert.deepEqual(Object.keys(HEART_LINES).sort(), [...K].sort());
});
