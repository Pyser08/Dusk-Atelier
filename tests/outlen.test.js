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
