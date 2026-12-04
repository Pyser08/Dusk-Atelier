import test from "node:test";
import assert from "node:assert/strict";
import { quietWait, modelFromLogs, QUIET_MIN, QUIET_MAX } from "../src/engine/turndone.js";

test("신고 #54: 완료 판정 대기 = 가장 긴 청크 간격의 3배(4~15초)", () => {
  assert.equal(quietWait(0), QUIET_MIN); assert.equal(quietWait(2000), 6000); assert.equal(quietWait(60000), QUIET_MAX);
  assert.ok(quietWait(300) >= 4000, "예전 1.5초보다 길게");
});
test("신고 #54: 요청 기록에서 실제 모델 이름(본문·주소), 임베딩은 빼기", () => {
  const logs = [
    { timestamp: 100, url: "https://openrouter.ai/api/v1/chat/completions", body: JSON.stringify({ model: "google/gemini-3-flash", messages: [] }) },
    { timestamp: 200, url: "https://aiplatform.googleapis.com/v1/projects/p/locations/global/publishers/google/models/gemini-3.7-flash:streamGenerateContent", body: "{}" },
    { timestamp: 300, url: "https://api.voyageai.com/v1/embeddings", body: JSON.stringify({ model: "voyage-4-large" }) },
  ];
  assert.equal(modelFromLogs(logs, 0), "gemini-3.7-flash");
  assert.equal(modelFromLogs(logs, 50).length > 0, true);
  assert.equal(modelFromLogs(logs.slice(0, 1), 0), "google/gemini-3-flash");
  assert.equal(modelFromLogs(logs, 400), "");
  assert.equal(modelFromLogs(null), "");
});

test("callFromLogs: 요청 기록 응답에서 실제 입력·캐시 토큰을 읽는다", async () => {
  const { callFromLogs } = await import("../src/engine/turndone.js");
  const logs = [{ timestamp: 10, url: "https://api.anthropic.com/v1/messages", body: JSON.stringify({ model: "claude-x" }), response: '{"usage":{"input_tokens":100,"cache_read_input_tokens":800,"cache_creation_input_tokens":100}}' }];
  assert.deepEqual(callFromLogs(logs, 0), { model: "claude-x", input: 1000, cached: 800 });
  assert.equal(callFromLogs(logs, 20), null);
});
