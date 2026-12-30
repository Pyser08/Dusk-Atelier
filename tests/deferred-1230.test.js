// 12-30 Vertex Deferred 등급: 절반 값으로 셈하고 캐시 상자에 등급을 보인다 · Interactions API 응답의 토큰을 읽는다
import test from "node:test";
import assert from "node:assert/strict";
import { costOf, usageExtra } from "../src/engine/costcalc.js";
import { halfTier } from "../src/engine/pricetier.js";
import { readLogs, tierOf, usageIn } from "../src/engine/gemtail.js";
import { costLines, recReport } from "../src/engine/cacheview.js";

const P = { id: "google/gemini-x", prompt: 2e-6, completion: 12e-6, cacheRead: 0.2e-6, cacheWrite: null }, near = (a, b) => assert.ok(Math.abs(a - b) < 1e-12, `${a} ≠ ${b}`);
test("Deferred는 입력·캐시·출력·생각이 모두 표준가의 절반", () => {
  const r = { input: 100000, cached: 60000, out: 1000, think: 500, outHasThink: false }, std = costOf(r, P);
  for (const tier of ["deferred", "DEFERRED", "ON_DEMAND_DEFERRED"]) { const d = costOf({ ...r, tier }, P); near(d.total, std.total / 2); near(d.saved, std.saved / 2); assert.equal(d.deferred, true); assert.equal(d.flex, undefined); }
  assert.equal(costOf({ ...r, tier: "deferred", cost: 0.05 }, P).total, 0.05, "실제 값을 알려 주면 그것");
  assert.deepEqual(["flex", "ON_DEMAND_FLEX", "ON_DEMAND", "priority", "", null].map(halfTier), ["flex", "flex", "", "", "", ""]);
});
test("등급은 응답 값이 먼저, 없으면 보낸 본문", () => {
  assert.equal(tierOf('{"service_tier":"deferred"}', "{}"), "deferred");
  assert.equal(tierOf('{"usageMetadata":{"trafficType":"ON_DEMAND"}}', '{"serviceTier":"DEFERRED"}'), "deferred");
  assert.equal(tierOf('{"service_tier":"standard"}', "{}"), "standard");
});
// 구글 문서 예시: 입력 7 + 출력 23 + 생각 49 = 합계 79
const res = JSON.stringify({ id: "v1", object: "interaction", status: "completed", model: "gemini-x", service_tier: "deferred", usage: { total_input_tokens: 90000, total_cached_tokens: 60000, total_output_tokens: 23, total_thought_tokens: 49, total_tool_use_tokens: 0, total_tokens: 90072 } });
test("Interactions API 응답에서 입력·캐시·출력·생각을 읽는다", () => {
  assert.deepEqual(usageIn(res), { input: 90000, cached: 60000 });
  assert.deepEqual(usageExtra(res), { out: 23, think: 49, cacheWrite: 0, cost: null, outHasThink: false });
  const r = readLogs([{ timestamp: 10, url: "https://aiplatform.googleapis.com/v1beta1/projects/p/locations/global/interactions", body: JSON.stringify({ model: "gemini-x", service_tier: "deferred", input: "안녕하세요 반가워요" }), response: res, status: 200 }], 0, Infinity, "안녕하세요 반가워요");
  assert.equal(r.input, 90000); assert.equal(r.cached, 60000); assert.equal(r.info.tier, "deferred"); assert.equal(r.info.out, 23); assert.equal(r.info.think, 49); assert.equal(r.info.hasCacheField, true);
});
test("일반 응답 읽기는 그대로다(OpenAI·Anthropic·Gemini)", () => {
  assert.deepEqual(usageIn('{"usage":{"input_tokens":10,"cache_read_input_tokens":90}}'), { input: 100, cached: 90 });
  assert.deepEqual(usageIn('{"usage":{"prompt_tokens":10,"cached_tokens":5}}'), { input: 10, cached: 5 });
  assert.equal(usageExtra('{"usage":{"output_tokens":7}}').out, 7); assert.equal(usageExtra('{"candidatesTokenCount":3,"thoughtsTokenCount":4}').think, 4);
});
test("상세와 요약에 Deferred라고 적는다", () => {
  const r = { at: 1, input: 90000, cached: 60000, out: 23, think: 49, outHasThink: false, tier: "deferred", model: "gemini-x" }; r.price = costOf(r, P);
  assert.match(costLines(r).join("\n"), /가격표의 Deferred 값 — 표준가의 절반/); assert.match(recReport(r), /Deferred/);
  const f = { ...r, tier: "flex" }; f.price = costOf(f, P); assert.match(costLines(f).join("\n"), /가격표의 플렉스 값 — 표준가의 절반/);
});
