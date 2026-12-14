// 12-15 신고 #197: 리스 데스크톱 앱이 메인 스트리밍 응답을 옆 보조 요청 칸에 적었을 때도 토큰을 읽는다
import test from "node:test";
import assert from "node:assert/strict";
import { readLogs, needleOf } from "../src/engine/gemtail.js";

const say = "오늘 저녁에 뭐 먹을까 고민하는 중이야";
const needle = needleOf([{ role: "user", content: say }]);
const gem = (res) => ({ url: "https://generativelanguage.googleapis.com/v1beta/models/gemini-4-carbon:generateContent", body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: say }] }] }), response: res, status: 200 });
const aux = (res) => ({ url: "https://ollama.com/v1/chat/completions", body: JSON.stringify({ model: "x", messages: [{ role: "user", content: "다른 보조 요청" }] }), response: res, status: 200 });
const G = JSON.stringify({ candidates: [{ content: { parts: [{ text: "응답" }] } }], usageMetadata: { promptTokenCount: 50000, cachedContentTokenCount: 42000, candidatesTokenCount: 900 } });

test("메인 칸이 Streamed Fetch이고 옆 보조 칸에 Gemini 응답이 밀려 있으면 그것을 읽는다", () => {
  const r = readLogs([aux(G), gem("Streamed Fetch")], 0, Infinity, needle, true);
  assert.ok(r); assert.equal(r.input, 50000); assert.equal(r.cached, 42000); assert.ok(r.gemini);
});
test("보조 칸 응답이 제 모양(OpenAI)이거나 후보가 둘이면 짐작하지 않는다", () => {
  const oa = JSON.stringify({ choices: [{ message: { content: "요약" } }], usage: { prompt_tokens: 3000 } });
  assert.equal(readLogs([aux(oa), gem("Streamed Fetch")], 0, Infinity, needle, true), null);
  assert.equal(readLogs([aux(G), gem("Streamed Fetch"), aux(G)], 0, Infinity, needle, true), null);
});
test("메인 칸에 토큰이 있으면 예전 그대로", () => {
  const own = JSON.stringify({ usageMetadata: { promptTokenCount: 7000, cachedContentTokenCount: 0 } });
  assert.equal(readLogs([aux(G), gem(own)], 0, Infinity, needle, true).input, 7000);
});
