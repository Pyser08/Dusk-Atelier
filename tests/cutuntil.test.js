// 12-09 옛 대화 30% 자르기(사용자 결정): 한도를 넘으면 최근 30%만 남기고 자르고, 다시 넘을 때까지 경계 유지
import test from "node:test";
import assert from "node:assert/strict";
import { cutUntil, firstInRequest, chatTokens, CUT_KEEP, MIN_GAIN } from "../src/engine/historytrim.js";
const chat = (n, size = 1000) => Array.from({ length: n * 2 }, (_, i) => ({ role: i % 2 ? "char" : "user", data: `[${i}] 메시지 ` + "가".repeat(size - 10) }));
const tok = (t) => String(t).length, opt = (o) => ({ tok, textOf: (m) => m.data, ...o });
test("한도 안이면 자르지 않고, 넘으면 최근 30% 안쪽(내 말 앞)에서 자른다", () => {
  const c = chat(20);   // 40칸 × 1000 = 40000
  assert.deepEqual(cutUntil(c, opt({ limit: 50000, coveredAt: 99 })), { until: -1, moved: false, why: "under" });
  const r = cutUntil(c, opt({ limit: 20000, coveredAt: 99 }));
  assert.equal(r.why, "cut"); assert.equal(c[r.until + 1].role, "user");
  const left = chatTokens(c, r.until + 1, { tok, textOf: (m) => m.data }); assert.ok(left <= 20000 * CUT_KEEP && left >= 4000, `남은 ${left}`);
});
test("자른 뒤엔 다시 한도를 넘을 때까지 경계 그대로", () => {
  let c = chat(20); const r = cutUntil(c, opt({ limit: 20000, coveredAt: 99 }));
  for (let n = 21; n <= 26; n++) { c = chat(n); assert.deepEqual(cutUntil(c, opt({ held: r.until, limit: 20000, coveredAt: 99 })), { until: r.until, moved: false, why: "hold" }, `${n}턴`); }
  c = chat(30); assert.equal(cutUntil(c, opt({ held: r.until, limit: 20000, coveredAt: 99 })).why, "cut");
});
test("장기기억이 정리한 곳까지만, 조금밖에 못 자르면 기다림", () => {
  const c = chat(20);   // 40칸
  assert.equal(cutUntil(c, opt({ limit: 10000, coveredAt: -1 })).why, "wait", "정리된 게 없음");
  assert.equal(cutUntil(c, opt({ limit: 10000, coveredAt: 2 })).why, "wait", `${MIN_GAIN} 못 미침`);
  const r = cutUntil(c, opt({ limit: 10000, coveredAt: 19 })); assert.equal(r.why, "cut"); assert.ok(r.until <= 19);
});
test("최근 2턴은 늘 남기고, 대화를 지워 경계가 끝을 넘으면 처음부터", () => {
  const c = chat(3, 50000), r = cutUntil(c, opt({ limit: 10000, coveredAt: 99 }));
  assert.equal(c.length - 1 - r.until, 4, "2턴 = 4칸");
  assert.deepEqual(cutUntil(chat(2), opt({ held: 10, limit: 10000 })), { until: -1, moved: true, why: "shrink" });
  const big = cutUntil(chat(20), opt({ held: 60, limit: 20000, coveredAt: 99 })); assert.equal(big.why, "cut", "지운 뒤에도 한도를 넘으면 바로 다시 자름"); assert.ok(big.until > 0);
});
test("리스가 이미 자른 자리를 찾는다", () => {
  const c = chat(10, 100), req = c.slice(6).map((m) => ({ role: "user", content: m.data }));
  assert.equal(firstInRequest(req, c, 0, { textOf: (m) => m.data }), 6);
  assert.equal(firstInRequest(c.map((m) => ({ role: "user", content: m.data })), c, 0, { textOf: (m) => m.data }), 0);
});
