// 12-15 위키 입력 예산: 수동 AI 작성이 예산을 넘으면 멈추지 않고 참고 자료부터 줄여 맞춘다
import test from "node:test";
import assert from "node:assert/strict";
import { shrinkReferences, fitReferencePrompt } from "../src/engine/pot/ref-fit.js";

const refs = () => ({
  "source:current_field": { label: "현재 항목", content: "현재 ".repeat(500), kind: "baseline" },
  "source:person": { label: "기존 인물 기록", content: "인물 ".repeat(3000), kind: "baseline" },
  "source:rp": { label: "확정 대화 1", content: "최근 응답 ".repeat(4000), kind: "confirmed_chat" },
  "source:chat_user_1": { label: "사용자 발언 1", content: "내 말", kind: "user_context" },
  "source:chat_2": { label: "확정 대화 2", content: "둘째 ".repeat(6000), kind: "confirmed_chat" },
  "source:chat_user_2": { label: "사용자 발언 2", content: "내 말2", kind: "user_context" },
  "source:chat_3": { label: "확정 대화 3", content: "셋째 ".repeat(6000), kind: "confirmed_chat" },
  "lore:1": { label: "관련 로어", content: "로어 ".repeat(20000), kind: "baseline" },
  "source:memory_1": { label: "하이파 기억", content: "기억 ".repeat(8000), kind: "memory_context" },
});
const P = (r) => `# CONTROL\n지침 ${"규칙 ".repeat(2000)}\nDATA:\n${JSON.stringify({ selected_person: { id: "p" }, references: r })}`;

test("예산에 맞을 때까지 기억·로어·가장 오래된 대화부터 줄이고, 인물 기록·현재 항목은 그대로", () => {
  const r = refs(), keep = JSON.stringify([r["source:person"], r["source:current_field"]]), p = P(r), budget = 20000;
  assert.ok(p.length / 4 > budget);
  const out = fitReferencePrompt(p, r, budget); assert.ok(out, "맞춰야 함"); assert.ok(out.length / 4 <= budget);
  assert.equal(JSON.stringify([r["source:person"], r["source:current_field"]]), keep);
  assert.ok(out.includes(JSON.stringify(r)), "프롬프트 안 자료 = 검증에 쓰는 자료");
  assert.ok(r["lore:1"] == null || r["lore:1"].content.length < 4000);
  assert.ok(!r["source:chat_3"] || r["source:chat_2"], "오래된 대화부터 뺀다");
  assert.ok(r["source:rp"], "가장 최근 대화는 남긴다");
});

test("예산 안이면 그대로, 줄일 게 없으면 null", () => {
  const r = refs(), p = P(r); assert.equal(fitReferencePrompt(p, r, 1e9), p);
  const only = { "source:person": { label: "x", content: "인물 ".repeat(50000), kind: "baseline" } };
  assert.equal(fitReferencePrompt(P(only), only, 1000), null); assert.equal(shrinkReferences(only, 5000), 0);
});
