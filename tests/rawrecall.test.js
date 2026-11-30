import test from "node:test";
import assert from "node:assert/strict";
import { assemble, rrf, timeBoost, asksTime, buildChunks, lexScores, mixRank } from "../src/engine/rawrecall.js";

const chunks = Array.from({ length: 30 }, (_, i) => ({ id: i, mi: i, k: 0, t: `A: 조각 ${i} 내용`, date: "" }));

test("assemble: neighborTop keeps neighbors only for the first picks", () => {
  const all = assemble(chunks, [5, 15, 25], { tokens: 9999, neighbor: 1, maxPicks: 3 });
  assert.deepEqual(all.ids, [4, 5, 6, 14, 15, 16, 24, 25, 26], "기본: 모두 이웃까지");
  const top1 = assemble(chunks, [5, 15, 25], { tokens: 9999, neighbor: 1, maxPicks: 3, neighborTop: 1 });
  assert.deepEqual(top1.ids, [4, 5, 6, 15, 25], "첫 조각만 이웃, 나머지는 조각만");
  assert.ok(top1.tokens < all.tokens);
});

test("rrf: lists count equally; smaller k favors top ranks", () => {
  const a = new Map([[1, 0.9], [2, 0.5]]), b = new Map([[2, 9], [1, 1]]);
  const eq = rrf([a, b]); assert.equal(eq.get(1), eq.get(2));
  assert.ok(rrf([a], { k: 20 }).get(1) > rrf([a], { k: 60 }).get(1));
});

test("timeBoost: off by default, only for time questions, only for chunks with a time expression", () => {
  const cs = [{ id: 0, t: "A: 산책이 좋았어" }, { id: 1, t: "A: 어제 산책했어" }], sc = new Map([[0, 1], [1, 0.9]]);
  assert.equal(timeBoost(sc, cs, "언제 산책했어?"), sc, "기본은 그대로");
  assert.equal(timeBoost(sc, cs, "산책은 어땠어?", 0.5), sc, "때를 묻지 않으면 그대로");
  const b = timeBoost(sc, cs, "언제 산책했어?", 0.5);
  assert.equal(b.get(0), 1); assert.ok(b.get(1) > 1);
  assert.ok(asksTime("18번째 생일은 몇 년 전이었나요?")); assert.ok(!asksTime("무엇을 좋아해?"));
});

test("buildChunks: find text carries the real name, shown text keeps {{user}}", () => {
  const m = [{ text: "어제 산책했어", who: "{{user}}", mi: 0 }, { text: "좋았겠다", who: "봇", mi: 1 }];
  const plain = buildChunks(m), named = buildChunks(m, () => "", { userName: "유리아" });
  assert.equal(plain[0].find, undefined); assert.equal(named[0].t, "{{user}}: 어제 산책했어"); assert.equal(named[0].find, "유리아: 어제 산책했어");
  assert.notEqual(named[0].h, plain[0].h, "벡터를 따로 만든다"); assert.equal(named[1].h, plain[1].h, "캐릭터 조각은 그대로(다시 안 만듦)");
  assert.ok(lexScores(named, "유리아는 언제 산책했어?").get(0) > lexScores(plain, "유리아는 언제 산책했어?").get(0));
});

test("rrf: weights tilt the fusion (semantic first)", () => {
  const sem = new Map([[1, 9], [2, 8]]), lex = new Map([[2, 9], [3, 8]]);
  assert.equal([...rrf([sem, lex], { weights: [1, 1] })].sort((a, b) => b[1] - a[1])[0][0], 2);
  const w = rrf([sem, lex], { k: 20, weights: [1, 0.3] }); assert.ok(w.get(1) > w.get(3));
});
test("mixRank: scored items first by score, blended with the original order; unscored keep their place by rank share", () => {
  const ranked = [10, 11, 12, 13], sc = new Map([[10, 0.1], [11, 2.9], [12, 1]]);
  const pure = mixRank(ranked, sc, 0); assert.deepEqual(pure.slice(0, 3), [11, 12, 10]); assert.ok(pure.includes(13), "점수 없는 조각도 뒤에 남는다");
  const mix = mixRank(ranked, sc, 0.5); assert.equal(mix[0], 11);
  assert.deepEqual([...mix].sort((a, b) => a - b), ranked);
});

test("asksTime: 때를 묻는 말만 — 언제나·언제든·when I… 같은 말은 아니다", () => {
  for (const q of ["우리 언제 만났지?", "그게 언제였더라", "언제부터 좋아했어?", "며칠이었지?", "몇 년 전이었어?", "무슨 요일이었어?", "얼마나 됐지?", "When did we meet?", "what day was it", "How long ago was that?"]) assert.ok(asksTime(q), q);
  for (const q of ["언제나 고마워", "언제든 불러", "언제까지나 함께야", "언젠가 가자", "언제라도 좋아", "When I walked in, she smiled", "좋아해", "몇 개 먹었어?", "얼마 안 남았네"]) assert.ok(!asksTime(q), q);
});
