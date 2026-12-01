import test from "node:test";
import assert from "node:assert/strict";
import { toolsFor } from "../src/ui/screens/memory/aitools.js";

// 신고 #48: 인물 위키 화면을 안 거치면 흐름(flow.on)이 꺼진 채라, 기억이 켜져 있어도 AI 도구가 '기억이 켜져 있어야 해요'로 막혔다
test("#48 위키 기록 흐름이 꺼져 있으면 도구를 누를 때 켜고 이어 간다", async () => {
  let on = false, setCalls = 0;
  const flow = { tools: () => (on ? {} : null), apply: async () => on, hookState: () => "" };
  const switches = { potAllOn: async () => on, setPotAll: async (v) => { setCalls++; on = v; } };
  const ctx = { memory: { flow: { ...flow, runtime: () => null }, switches }, api: { getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0 } };
  const r = await toolsFor({ ctx, bot: { id: "b", index: 0 }, chatItem: { index: 0 } });
  assert.equal(setCalls, 1);
  assert.ok(!/기억이 켜져 있어야/.test(r.why ?? ""), r.why);
});
