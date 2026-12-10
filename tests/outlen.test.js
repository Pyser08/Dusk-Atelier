// 12-07 출력량: 요청 맨 앞에 글자 수 지침(추론 제외)
import test from "node:test";
import assert from "node:assert/strict";
import { insertOutLen, outLenText, normalizeOutLen, OUTLEN_MARK, OUTLEN_TAIL, outLenTail, bodyLen } from "../src/engine/outlen.js";
import { createOutLen } from "../src/data/outlen.js";

test("범위·한쪽만·없음", () => {
  assert.match(outLenText({ min: 1500, max: 3000 }), /between 1,500 and 3,000 characters/);
  assert.match(outLenText({ min: 800 }), /at least 800/);
  assert.match(outLenText({ max: 2000 }), /at most 2,000/);
  assert.equal(outLenText({ min: 0, max: 0 }), "");
  assert.deepEqual(normalizeOutLen({ min: 3000, max: 1000 }), { min: 1000, max: 3000 });
  assert.match(outLenText({ min: 1, max: 2 }), /Reasoning or thinking is not counted/);
});

test("맨 앞에 한 칸, 다시 넣어도 하나", () => {
  const msgs = [{ role: "system", content: "main" }, { role: "user", content: "hi" }];
  const a = insertOutLen(msgs, { min: 1000, max: 2000 });
  assert.equal(a.length, 4); assert.ok(a[0].content.startsWith(OUTLEN_MARK)); assert.equal(a[1].content, "main");
  assert.ok(a[2].content.startsWith(OUTLEN_TAIL)); assert.equal(a[3].content, "hi");   // 마지막 내 말 바로 앞
  const b = insertOutLen(a, { min: 1000, max: 2000 });
  assert.deepEqual(b, a);
});

test("훅: 켰을 때 메인 요청만", async () => {
  const m = new Map(), api = { pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => m.set(k, v) }, addRisuReplacer: async () => {} };
  const o = createOutLen(api); await o.start();
  const msgs = [{ role: "user", content: "hi" }];
  assert.deepEqual(await o.beforeRequest(msgs, "model"), msgs);   // 기본 꺼짐
  await o.save({ on: true, min: 1000, max: 2000 });
  assert.equal((await o.beforeRequest(msgs, "model")).length, 3);
  assert.deepEqual(await o.beforeRequest(msgs, "submodel"), msgs);
  const o2 = createOutLen(api); await o2.start(); assert.equal(o2.isOn(), true);
});

test("12-10 끝 다짐: 직전 응답 글자 수 피드백·맨 앞은 그대로", () => {
  const v = { min: 1500, max: 3000 };
  const msgs = [{ role: "system", content: "main" }, { role: "user", content: "a" }, { role: "assistant", content: "<thinking>" + "x".repeat(5000) + "</thinking>" + "가".repeat(600) }, { role: "user", content: "b" }];
  const a = insertOutLen(msgs, v);
  assert.equal(a[0].content, outLenText(v));
  assert.equal(a.at(-1).content, "b"); assert.match(a.at(-2).content, /only about 600 characters/);
  assert.doesNotMatch(outLenTail(v, 2000), /previous/);
  assert.match(outLenTail(v, 4000), /too long/);
  assert.match(outLenText(v), /about 5–10 paragraphs/);
  assert.equal(bodyLen("<div style='x'>안녕</div>```code```"), 2);
  assert.deepEqual(insertOutLen(a, v), a);   // 다시 넣어도 하나씩
});

test("12-10 끝 다짐은 user 칸: system을 맨 앞으로 모으는 연결에서도 시스템 프롬프트가 매 턴 같다", () => {
  const v = { min: 1500, max: 3000 };
  const hoist = (ms) => ms.filter((m) => m.role === "system").map((m) => m.content).join("\n");   // Gemini systemInstruction처럼
  const t1 = [{ role: "system", content: "main" }, { role: "user", content: "a" }, { role: "assistant", content: "가".repeat(600) }, { role: "user", content: "b" }];
  const t2 = [...t1, { role: "assistant", content: "가".repeat(900) }, { role: "user", content: "c" }];
  const a = insertOutLen(t1, v), b = insertOutLen(t2, v);
  assert.equal(hoist(a), hoist(b));
  assert.equal(a.at(-2).role, "user"); assert.match(a.at(-2).content, /^\[Dusk · output length\]/);
  // 캐시 맞춤이 옮긴 Dusk 글이 끝에 있어도 진짜 마지막 내 말 앞에 넣는다
  const c = insertOutLen([...t1, { role: "user", content: "[System · Dusk]\n(§3 · notes)\n[Dusk Memory]" }], v);
  assert.equal(c.at(-3).content.startsWith(OUTLEN_TAIL), true); assert.equal(c.at(-2).content, "b");
  assert.deepEqual(insertOutLen(a, v), a);
});
// 12-10: 끝에 프리필(assistant)이 있어도 다짐은 진짜 내 말 바로 앞(프리필은 마지막 그대로), 직전 응답 길이는 내 말 앞 응답으로
test("프리필이 있어도 다짐은 내 말 앞, 프리필은 맨 끝", () => {
  const out = insertOutLen([{ role: "system", content: "s" }, { role: "assistant", content: "가".repeat(500) }, { role: "user", content: "내 말", memo: "u1" }, { role: "user", content: "뒤 지침" }, { role: "assistant", content: "<thinking>" }], { min: 1500, max: 3000 });
  assert.equal(out.at(-1).content, "<thinking>"); const t = out.findIndex((m) => String(m.content).startsWith("[Dusk · output length]"));
  assert.equal(out[t + 1].content, "내 말"); assert.match(out[t].content, /only about 500/);
});
// 12-10 신고 #141: 프리필을 못 받는 모델(Gemini)이면 끝 프리필 뒤에 다짐(user로 끝남), Claude면 내 말 앞(프리필은 마지막)
test("프리필을 못 받는 모델이면 다짐을 끝에 둬 user로 끝난다", () => {
  const req = [{ role: "system", content: "s" }, { role: "user", content: "내 말", memo: "u1" }, { role: "assistant", content: "<thinking>" }];
  assert.equal(insertOutLen(req, { min: 1500, max: 3000 }, { prefillOk: false }).at(-1).role, "user");
  assert.equal(insertOutLen(req, { min: 1500, max: 3000 }, { prefillOk: true }).at(-1).content, "<thinking>");
});
// 12-10: 리스는 플러그인에 aiModel을 주지 않는다 → 채팅 마지막 응답의 generationInfo.model로 Claude인지 본다
import { createOutLen as createOutLen12 } from "../src/data/outlen.js";
test("출력량 훅: 마지막 응답 모델이 Claude면 프리필 뒤가 아니라 내 말 앞, 아니면 끝에", async () => {
  for (const [model, wantLast] of [["claude-sonnet-4.5", "assistant"], ["custom-gemini-3-pro-preview", "user"], ["", "user"]]) {
    const store = new Map([["dusk.ui.outLen", JSON.stringify({ on: true, min: 1500, max: 3000 })]]);
    const chat = { message: [{ role: "user", data: "a" }, { role: "char", data: "b", ...(model ? { generationInfo: { model } } : {}) }] };
    const api = { pluginStorage: { getItem: async (k) => store.get(k) ?? null, setItem: async () => {} }, addRisuReplacer: async () => {}, getDatabase: async () => ({}), getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getChatFromIndex: async () => chat };
    const o = createOutLen12(api); await o.start();
    const out = await o.beforeRequest([{ role: "system", content: "s" }, { role: "user", content: "내 말", memo: "u1" }, { role: "assistant", content: "<thinking>" }], "model");
    assert.equal(out.at(-1).role, wantLast, model || "(모름)");
  }
});
