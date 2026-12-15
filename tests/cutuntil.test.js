// 12-09 옛 대화 자르기(사용자 결정): 한도를 넘으면 최근 20%만 남기고 자르고, 다시 넘을 때까지 경계 유지
import test from "node:test";
import assert from "node:assert/strict";
import { cutUntil, firstInRequest, chatTokens, CUT_KEEP, MIN_GAIN } from "../src/engine/historytrim.js";
const chat = (n, size = 1000) => Array.from({ length: n * 2 }, (_, i) => ({ role: i % 2 ? "char" : "user", data: `[${i}] 메시지 ` + "가".repeat(size - 10) }));
const tok = (t) => String(t).length, opt = (o) => ({ tok, textOf: (m) => m.data, ...o });
test("한도 안이면 자르지 않고, 넘으면 최근 20% 안쪽(내 말 앞)에서 자른다", () => {
  const c = chat(20);   // 40칸 × 1000 = 40000
  assert.deepEqual(cutUntil(c, opt({ limit: 50000, coveredAt: 99 })), { until: -1, moved: false, why: "under" });
  const r = cutUntil(c, opt({ limit: 20000, coveredAt: 99 }));
  assert.equal(r.why, "cut"); assert.equal(c[r.until + 1].role, "user");
  const left = chatTokens(c, r.until + 1, { tok, textOf: (m) => m.data }); assert.ok(left <= 20000 * CUT_KEEP && left >= 2000, `남은 ${left}`);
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
// 12-10 신고 #138: 요청 정규식이 응답 앞 상태창을 지운 프리셋 — 리스는 자르지 않았는데 이분 탐색이 엉뚱한 자리를 골라 한도를 3천 토큰대로 배웠다
test("응답 앞부분이 요청에서 바뀐 프리셋에서 '리스가 잘랐다'로 잘못 보지 않는다", () => {
  const c = [], req = [{ role: "system", content: "시스템 ".repeat(100) }];
  for (let i = 0; i < 40; i++) {
    const u = i === 0 ? "시작" : `유저 ${i}번째 말입니다. 이건 꽤 긴 사용자 입력이라서 서른 글자를 넘어갑니다 ${i}`, body = Array.from({ length: 20 }, (_, k) => `그녀는 ${i}일째 ${k}번 창밖을 바라보며 천천히 숨을 내쉬었다.`).join(" ");
    c.push({ role: "user", data: u }, { role: "char", data: `<status>HP ${i} 장소 학교 시간 아침 기분 좋음 날씨 맑음 ...</status>\n${body}` });
    req.push({ role: "user", content: u }, { role: "assistant", content: body });
  }
  assert.equal(firstInRequest(req, c, 0, { textOf: (m) => m.data }), 0, "자르지 않음");
  assert.equal(firstInRequest(req, c, 31, { textOf: (m) => m.data }), 31, "경계 뒤 첫 글이 응답이어도");
  // 정말 잘랐으면(앞 20칸 없음) 그 자리를 찾는다 — 상태창이 지워진 응답이어도
  assert.equal(firstInRequest([req[0], ...req.slice(21)], c, 0, { textOf: (m) => m.data }), 20);
});
test("요청에 듬성듬성만 있는 글은 '잘랐다'로 보지 않는다", () => {
  const c = chat(30, 200), req = c.filter((_, i) => i >= 4 && i % 3 !== 0).map((m) => ({ role: "user", content: m.data }));
  assert.equal(firstInRequest(req, c, 0, { textOf: (m) => m.data }), 0);
});

// 12-15 사용자 결정: 최근 20%만 남김 · 캐시가 식은 턴엔 한도의 70%만 차도 미리 자른다
import { CUT_EARLY } from "../src/engine/historytrim.js";
test("미리 자르기: 식은 턴엔 한도의 70%를 넘으면 자르고, 아니면 한도까지 기다린다", () => {
  const c = { message: Array.from({ length: 40 }, (_, i) => ({ role: i % 2 ? "char" : "user", data: "가".repeat(400), chatId: "m" + i })) }.message, tok = (t) => t.length;
  const total = c.reduce((n, m) => n + m.data.length, 0), limit = Math.round(total / 0.8);   // 지금 한도의 80%
  assert.equal(cutUntil(c, { limit, coveredAt: 99, textOf: (m) => m.data, tok }).moved, false, "보통 턴은 기다림");
  const r = cutUntil(c, { limit, coveredAt: 99, textOf: (m) => m.data, tok, early: true }); assert.equal(r.moved, true, "식은 턴은 미리");
  assert.ok(CUT_EARLY === 0.7 && CUT_KEEP === 0.2);
  const left = c.slice(r.until + 1).reduce((n, m) => n + m.data.length, 0); assert.ok(left <= limit * CUT_KEEP, `남은 ${left}`);
});
