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
