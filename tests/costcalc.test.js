import test from "node:test";
import assert from "node:assert/strict";
import { usageExtra, compactPrices, priceFor, costOf, money } from "../src/engine/costcalc.js";

const OR = { data: [
  { id: "google/gemini-2.5-flash", pricing: { prompt: "0.0000003", completion: "0.0000025", input_cache_read: "0.000000075", input_cache_write: "0" } },
  { id: "anthropic/claude-sonnet-4.5", pricing: { prompt: "0.000003", completion: "0.000015", input_cache_read: "0.0000003", input_cache_write: "0.00000375" } },
  { id: "openai/gpt-5", pricing: { prompt: "0.00000125", completion: "0.00001" } }] };

test("응답에서 출력·생각·캐시 쓰기·OpenRouter 비용을 읽는다", () => {
  assert.deepEqual(usageExtra('{"usageMetadata":{"promptTokenCount":100,"candidatesTokenCount":40,"thoughtsTokenCount":10}}'), { out: 40, think: 10, cacheWrite: 0, cost: null, outHasThink: false });
  assert.deepEqual(usageExtra('{"usage":{"input_tokens":5,"cache_creation_input_tokens":300,"cache_read_input_tokens":100,"output_tokens":20}}'), { out: 20, think: null, cacheWrite: 300, cost: null, outHasThink: true });
  const or = usageExtra('data: {"usage":{"prompt_tokens":1000,"completion_tokens":200,"completion_tokens_details":{"reasoning_tokens":50},"prompt_tokens_details":{"cached_tokens":800},"cost":0.00123}}');
  assert.equal(or.out, 200); assert.equal(or.think, 50); assert.equal(or.cost, 0.00123); assert.equal(or.outHasThink, true);
});
test("가격표: OpenRouter 목록을 줄여 저장, 모델 이름을 맞춰 찾는다", () => {
  const P = compactPrices(OR);
  assert.deepEqual(priceFor(P, "google/gemini-2.5-flash").id, "google/gemini-2.5-flash");
  assert.equal(priceFor(P, "gemini-2.5-flash").id, "google/gemini-2.5-flash", "구글 직접");
  assert.equal(priceFor(P, "models/gemini-2.5-flash").id, "google/gemini-2.5-flash");
  assert.equal(priceFor(P, "claude-sonnet-4-5-20250929").id, "anthropic/claude-sonnet-4.5", "앤트로픽 직접(날짜·점/줄)");
  assert.equal(priceFor(P, "없는-모델"), null);
});
test("비용: 캐시 아낀 값·생각 토큰·캐시 쓰기", () => {
  const P = compactPrices(OR);
  const g = costOf({ input: 10000, cached: 8000, out: 400, think: 100, cacheWrite: 0, outHasThink: false }, priceFor(P, "gemini-2.5-flash"));
  // 입력: 2000*0.3e-6 + 8000*0.075e-6 = 0.0006+0.0006 = 0.0012 / 출력: (400+100)*2.5e-6 = 0.00125
  assert.ok(Math.abs(g.input - 0.0012) < 1e-9 && Math.abs(g.output - 0.00125) < 1e-9 && Math.abs(g.total - 0.00245) < 1e-9);
  assert.ok(Math.abs(g.saved - 8000 * (0.3e-6 - 0.075e-6)) < 1e-12);
  const a = costOf({ input: 405, cached: 100, cacheWrite: 300, out: 20, outHasThink: true }, priceFor(P, "claude-sonnet-4.5"));
  assert.ok(Math.abs(a.input - (5 * 3e-6 + 100 * 0.3e-6 + 300 * 3.75e-6)) < 1e-12);
  const rep = costOf({ input: 1000, cached: 800, out: 200, cost: 0.00123 }, priceFor(P, "openai/gpt-5"));
  assert.equal(rep.total, 0.00123); assert.equal(rep.reported, true);
  const noCacheP = costOf({ input: 1000, cached: 800, out: 0 }, priceFor(P, "openai/gpt-5"));
  assert.equal(noCacheP.saved, null, "캐시 가격을 모르면 아낀 값은 모름");
  assert.equal(costOf({ input: 1, cached: 0, out: 1 }, null), null);
});
test("돈 표시", () => { assert.equal(money(0.00245), "$0.0025"); assert.equal(money(1.234), "$1.23"); assert.equal(money(null), "-"); });

test("캐시 쓰기 값(1.25배)을 빼고 아낀 값을 낸다 — 쓰기만 많으면 음수", async () => {
  const { costOf } = await import("../src/engine/costcalc.js");
  const P = { id: "anthropic/claude", prompt: 3e-6, completion: 15e-6, cacheRead: 0.3e-6, cacheWrite: 3.75e-6 };
  const c = costOf({ input: 10000, cached: 0, cacheWrite: 9000, out: 0 }, P);
  assert.ok(c.saved < 0);
  assert.ok(Math.abs(c.saved + 9000 * 0.75e-6) < 1e-12);
});
test("신고 #109: Bedrock·Vertex 모양 모델 이름도 가격표에서 찾는다", () => {
  const P = { "anthropic/claude-sonnet-4.5": [3e-6, 1.5e-5, 3e-7, 3.75e-6] };
  assert.equal(priceFor(P, "us.anthropic.claude-sonnet-4-5-20250929-v1:0")?.id, "anthropic/claude-sonnet-4.5");
  assert.equal(priceFor(P, "claude-sonnet-4-5@20250929")?.id, "anthropic/claude-sonnet-4.5");
});

// 12-09 신고 #120: 'OpenRouter가 알려 준 실제 값' $0.0491인데 내역은 입력 $0.0789·출력 $0.0193(가격표 어림)이라 합이 안 맞았다
import { costOf as costOf1209 } from "../src/engine/costcalc.js";
test("실제 값이 있으면 입력·출력 내역과 아낀 값을 실제 합계에 맞춘다", () => {
  const c = costOf1209({ input: 58187, cached: 5887, out: 2579, cost: 0.0491 }, { prompt: 0.0789 / 52300, completion: 0.0193 / 2579, cacheRead: 0.0789 / 52300 / 4 });
  assert.ok(Math.abs(c.input + c.output - 0.0491) < 1e-9, `합 ${c.input + c.output}`);
  assert.equal(c.total, 0.0491); assert.ok(c.input > c.output);
  const n = costOf1209({ input: 1000, out: 100 }, { prompt: 1e-6, completion: 2e-6 }); assert.ok(Math.abs(n.input - 0.001) < 1e-12, "실제 값이 없으면 그대로");
});
