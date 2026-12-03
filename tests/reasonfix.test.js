import test from "node:test";
import assert from "node:assert/strict";
import { fixReasoning } from "../src/engine/reasonfix.js";
test("OpenRouter 딥시크: reasoning.enabled=false, 기존 extraBody 유지", () => {
  const r = fixReasoning({ provider: "openrouter", model: "deepseek/deepseek-chat-v3.1", reasoningQuickSetting: "disabled", extraBodyJson: '{"top_p":0.9}' });
  assert.equal(r.preset.reasoningQuickSetting, "default");
  assert.deepEqual(JSON.parse(r.preset.extraBodyJson), { top_p: 0.9, reasoning: { enabled: false } });
});
test("공식 API 딥시크(v4가 아닌 이름): reasoning_effort none", () => {
  const r = fixReasoning({ provider: "deepseek", model: "deepseek-flash", reasoningQuickSetting: "disabled" });
  assert.deepEqual(JSON.parse(r.preset.extraBodyJson), { reasoning_effort: "none" });
});
test("손대지 않는 경우: v4 공식(기본 코드가 처리)·끔이 아님·딥시크 아님·모르는 프록시", () => {
  for (const p of [{ provider: "deepseek", model: "deepseek-v4-pro", reasoningQuickSetting: "disabled" }, { provider: "openrouter", model: "deepseek/deepseek-chat", reasoningQuickSetting: "low" }, { provider: "openai", model: "gpt-5", reasoningQuickSetting: "disabled" }, { provider: "custom", baseUrl: "https://my.proxy/v1", model: "deepseek-chat", reasoningQuickSetting: "disabled" }])
    assert.equal(fixReasoning(p).preset, p);
});
test("늘 생각하는 모델은 그대로 두고 알림", () => {
  const p = { provider: "openrouter", model: "deepseek/deepseek-r1", reasoningQuickSetting: "disabled" };
  const r = fixReasoning(p); assert.equal(r.preset, p); assert.match(r.hint, /끌 수 없어요/);
  assert.match(fixReasoning({ ...p, model: "deepseek-reasoner", provider: "deepseek" }).hint, /끌 수 없어요/);
});
