// 12-23 자체 학습기: 서버가 캐시를 못 쓴 비율을 세고, 쌓인 글을 언제 비울지 정한다
import test from "node:test";
import assert from "node:assert/strict";
import { createLearn, observe, missRate, capFor, learnToJSON, learnFromJSON, GOAL_TURNS, MAX_X } from "../src/engine/cachelearn.js";
const hit = { input: 52000, cached: 47950, info: {} }, miss = { input: 52000, cached: 0, info: {} }, o = (at, x = {}) => ({ prevIn: 50000, gap: 60e3, own: { rest: 0 }, at, ...x });
test("우리 글이 이어졌고 5분 안인 턴만 센다", () => {
  const L = createLearn(); assert.equal(observe(L, hit, o(1)), true); assert.equal(observe(L, miss, o(2)), true); assert.deepEqual([L.ok, L.bad], [1, 1]);
  assert.equal(observe(L, miss, o(2)), false, "같은 턴을 두 번 세지 않음");
  assert.equal(observe(L, miss, o(3, { own: { rest: 9000 } })), false, "우리 쪽에서 갈라진 턴"); assert.equal(observe(L, miss, o(4, { own: null })), false); assert.equal(observe(L, miss, o(5, { gap: 9e5 })), false, "오래 쉰 턴");
  assert.equal(observe(L, { ...miss, info: { hasCacheField: false } }, o(6)), false, "캐시 숫자를 안 주는 곳"); assert.equal(observe(L, miss, o(7, { prevIn: 1000 })), false, "너무 짧은 요청"); assert.deepEqual([L.ok, L.bad], [1, 1]);
});
test("못 쓴 비율: 처음엔 30%, 잰 턴이 쌓이면 그 값으로, 오래된 값은 옅어진다", () => {
  assert.equal(missRate(createLearn()), 0.3); assert.equal(missRate(null), 0.3);
  const good = createLearn(), bad = createLearn(); for (let i = 1; i <= 80; i++) { observe(good, hit, o(i)); observe(bad, miss, o(i)); }
  assert.ok(missRate(good) < 0.03); assert.ok(missRate(bad) > 0.9); assert.ok(good.ok + good.bad <= 60.001);
  assert.ok(missRate(createLearn(), { ok: 40, bad: 0 }) < 0.05, "새 채팅은 다른 채팅에서 배운 값부터");
  for (let i = 100; i < 130; i++) observe(good, miss, o(i)); assert.ok(missRate(good) > 0.3, "서버 사정이 나빠지면 따라간다");
});
test("한도: 옛 한도보다 줄지 않고, 큰 대화·잘 이어지는 채팅일수록 넓고, 정한 끝을 넘지 않는다", () => {
  const x = { base: 600000, grown: 90000, turns: 15, min: 90000 }, at = (p, y = {}) => capFor({ ...x, p, ...y });
  assert.ok(at(0.05) >= at(0.3) && at(0.3) >= at(0.8) && at(0.8) >= 90000);
  assert.ok(at(0.3) >= 6000 * GOAL_TURNS - 1, "큰 대화는 24턴까지 버틴다"); assert.ok(at(0.05, { base: 3e6 }) > at(0.05));
  assert.ok(at(0.01, { base: 60000, grown: 300000 }) <= 60000 * MAX_X); assert.equal(at(0.05, { room: 100000 }), 100000); assert.equal(at(0.05, { room: 10 }), 90000, "자리가 없어도 옛 한도는 지킴");
  assert.equal(at(0.3, { grown: 0 }), 90000); assert.equal(at(0.3, { base: 0 }), 90000);
});
test("저장: 숫자 둘만 남기고, 이상한 값은 버린다", () => {
  assert.equal(learnToJSON(createLearn()), null); assert.deepEqual(learnToJSON({ ok: 3.14159, bad: 1, at: 5 }), { ok: 3.1, bad: 1 }); assert.deepEqual(learnFromJSON({ ok: 3, bad: 1 }), { ok: 3, bad: 1, at: 0 });
  for (const j of [null, {}, { ok: "1", bad: 0 }, { ok: -1, bad: 0 }, { ok: NaN, bad: 0 }]) assert.deepEqual(learnFromJSON(j), createLearn()); assert.equal(learnFromJSON({ ok: 1e9, bad: 0 }).ok, 60);
});
test("작은 창 안내: 몇 턴마다 잘리는지와 필요한 최대 컨텍스트를 알려 주고, 넉넉하거나 모르면 조용하다", async () => {
  const { needContext } = await import("../src/engine/historytrim.js"), { cacheNote, ctxLine, diffLines } = await import("../src/engine/cacheview.js"), { cacheDiagOf } = await import("../src/data/cacheview.js");
  const x = { risuMax: 20000, lim: 6000, set: 120000, per: 550, over: 9800 }, v = needContext(x); assert.deepEqual(v, { need: 30000, turns: 9, max: 20000 });
  assert.equal(needContext({ ...x, lim: 15000 }), null, "20턴 넘게 버티면 조용히"); assert.equal(needContext({ ...x, lim: 120000 }), null, "Dusk 한도가 정하는 채팅"); assert.equal(needContext({ ...x, risuMax: null }), null); assert.equal(needContext({ ...x, risuMax: 2e6 }), null); assert.equal(needContext({ ...x, per: 0 }), null); assert.equal(needContext({ ...x, risuMax: 30000 }), null, "이미 충분");
  const r = { id: "a", at: 1, n: 9, gap: 60e3, trim: true, model: "gemini-4-pro", input: 14000, cached: 0, ctx: v }; assert.match(cacheNote(r), /30,000 이상으로 올리면/); assert.equal(ctxLine({ ...r, ctx: undefined }), ""); assert.match(cacheNote({ ...r, ctx: undefined }), /묶어 뺀 턴/);
  assert.ok(diffLines(r, null).some((l) => /30,000/.test(l))); assert.equal("ctx" in cacheDiagOf(r, null), false, "허브로 나가는 진단에는 넣지 않는다");
});
test("자동 신고 글에는 이번에 새로 생긴 항목(최대 컨텍스트·이어진 비율·낸 글의 갈라진 자리)이 안 들어간다", async () => {
  const { reportBody } = await import("../src/engine/runecache.js");
  const r = { id: "a", at: 1, n: 9, gap: 60e3, model: "gemini-4-pro", input: 14000, cached: 0, hook: true, own: { at: 4, rest: 9000 }, keep: { pct: 0.1, can: 9000, got: 900 }, ctx: { need: 30000, turns: 9, max: 20000 } }, x = { keep: { n: 5, pct: 0.5, hit: 1, why: {}, run: 3 } };
  const mine = reportBody(r, x), out = reportBody(r, x, { hub: true });
  assert.match(mine, /30,000/); assert.match(mine, /이 채팅 최근 5턴/);
  assert.doesNotMatch(out, /30,000|최대 컨텍스트|이어진 비율|최근 5턴|Dusk가 내보낸 글부터/);
});
