import test from "node:test";
import assert from "node:assert/strict";
import { potModelsFilled } from "../src/engine/potmodelsfill.js";

// 신고 #53: 간단 설정 '내 API'(OpenRouter)는 주소를 비워 저장 → 인물 위키 모델로 옮길 때 기본 주소를 안 채워 'People metric 모델의 Endpoint와 Model을 설정해주세요'
const cfg = (baseUrl = "", stages = {}) => ({ easy: { kind: "api", presetId: "p1" }, presets: [{ id: "p1", preset: { provider: "openrouter", model: "google/gemini-3.7-flash", baseUrl } }, { id: "p2", preset: { provider: "openai", model: "gpt-x", baseUrl: "" } }],
  stages: { router: { mode: "shared" }, director: { mode: "shared" }, writer: { mode: "shared" }, ...stages } });
test("공용 모델: 주소가 비면 공급자 기본 주소", () => {
  const m = potModelsFilled(cfg());
  assert.equal(m.shared.baseUrl, "https://openrouter.ai/api/v1"); assert.equal(m.shared.model, "google/gemini-3.7-flash");
});
test("직접 적은 주소는 그대로, 단계 전용 모델도 채운다", () => {
  assert.equal(potModelsFilled(cfg("https://my.proxy/v1")).shared.baseUrl, "https://my.proxy/v1");
  const m = potModelsFilled(cfg("", { writer: { mode: "dedicated", presetId: "p2" } }));
  assert.equal(m.stages.writer.preset.baseUrl, "https://api.openai.com/v1");
});
test("리스 보조 모델이면 그대로", () => {
  const m = potModelsFilled({ easy: { kind: "risu" }, presets: [], stages: { router: { mode: "shared" }, director: { mode: "shared" }, writer: { mode: "shared" } } });
  assert.ok(m.useRisuSubmodel || m.shared?.provider === "risuai");
});
