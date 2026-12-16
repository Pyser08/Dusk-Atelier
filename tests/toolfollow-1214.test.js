// 12-14 MCP 도구를 쓴 턴: 요청이 두 번 나갈 때 첫 요청의 캐시 값을 읽는다(원본 리스 기록엔 시각이 없고 최신이 앞)
import test from "node:test";
import assert from "node:assert/strict";
import { readLogs } from "../src/engine/gemtail.js";
const SAY = "안녕 오늘 날씨 어때", G = "https://generativelanguage.googleapis.com/v1beta/models/gemini-4-pro:streamGenerateContent", O = "https://openrouter.ai/api/v1/chat/completions";
const SHAPES = {
  gemini: [G, { contents: [{ role: "user", parts: [{ text: SAY }] }] }, (b) => ({ contents: [...b.contents, { role: "model", parts: [{ functionCall: { name: "x", args: {} } }] }, { role: "function", parts: [{ functionResponse: { name: "x", response: { data: "비" } } }] }] }), (i, c) => ({ usageMetadata: { promptTokenCount: i, cachedContentTokenCount: c } })],
  openai: [O, { messages: [{ role: "user", content: SAY }] }, (b) => ({ messages: [...b.messages, { role: "assistant", tool_calls: [{ id: "1" }] }, { role: "tool", tool_call_id: "1", content: "비" }] }), (i, c) => ({ usage: { prompt_tokens: i, prompt_tokens_details: { cached_tokens: c } } })],
  anthropic: ["https://api.anthropic.com/v1/messages", { messages: [{ role: "user", content: [{ type: "text", text: SAY }] }] }, (b) => ({ messages: [...b.messages, { role: "assistant", content: [{ type: "tool_use", id: "1" }] }, { role: "user", content: [{ type: "tool_result", tool_use_id: "1", content: "비" }] }] }), (i, c) => ({ usage: { input_tokens: i - c, cache_read_input_tokens: c } })],
};
const log = (url, body, res, t) => ({ url, body: JSON.stringify(body), response: JSON.stringify(res), ...(t ? { timestamp: t } : {}) });
test("첫 요청의 값을 읽는다(시각 있음·없음, 도구 두 번)", () => {
  for (const [k, [url, first, next, use]] of Object.entries(SHAPES)) for (const ts of [0, 1000]) {
    const b2 = next(first), b3 = next(b2), logs = [log(url, b3, use(32000, 31000), ts && ts + 2), log(url, b2, use(31000, 30000), ts && ts + 1), log(url, first, use(30000, 0), ts)];
    const r = readLogs(logs, 0, Infinity, SAY, true, true); assert.deepEqual([r.input, r.cached], [30000, 0], `${k} ${ts}`);
    assert.equal(readLogs(logs.slice(0, 2), 0, Infinity, SAY, true, true), null, "첫 요청이 기록에 없으면 모름");
    assert.ok(readLogs(logs.slice(0, 2), 0, Infinity, SAY, true, false), "모델 판정에는 그대로 쓴다");
  }
});
test("지난 턴의 도구 기록이 대화 중간에 있거나 글에 낱말만 있으면 그대로 읽는다", () => {
  for (const [k, [url, first, next, use]] of Object.entries(SHAPES)) { const b = next(first), key = b.contents ? "contents" : "messages", r = readLogs([log(url, { [key]: [...b[key], ...first[key]] }, use(500, 400))], 0, Infinity, SAY, true, true); assert.deepEqual([r?.input, r?.cached], [500, 400], k); }
  for (const body of [{ messages: [{ role: "user", content: `${SAY} tool_result "tool" functionResponse` }] }, `${SAY} functionResponse {깨진 글`]) assert.equal(readLogs([{ url: O, body: typeof body === "string" ? body : JSON.stringify(body), response: JSON.stringify(SHAPES.openai[3](9, 1)) }], 0, Infinity, SAY, true, true)?.input, 9);
});
test("플러그인 기록은 한 줄뿐일 수 있어 그대로 읽는다", () => {
  const [, first, next] = SHAPES.openai, r = readLogs([{ url: "plugin://x", requestBody: next(first), inputTokens: 100, cachedTokens: 40, response: "", timestamp: 5 }], 0, Infinity, SAY, true, true);
  assert.deepEqual([r.input, r.cached], [100, 40]);
});
