import test from "node:test";
import assert from "node:assert/strict";
import { trimCovered } from "../src/engine/historytrim.js";

// 신고 #50 B1: 대화를 본문 글로 넣는 프리셋에서 글 하나 × 옛 대화 수천 개를 돌 때 매번 글 전체를 다시 접어 수 분 걸렸다
const mk = (n) => { const chat = []; for (let i = 0; i < n; i++) chat.push({ role: i % 2 ? "char" : "user", data: `턴 ${i} 번째 이야기입니다. 그녀는 창밖을 보며 오래 생각했다 ${i}.` }); return chat; };
const body = (chat, from, to) => chat.slice(from, to).map((m, i) => `${m.role === "user" ? "user" : "assistant"}: ${m.data}`).join("\n");

test("#50 B1: 메시지 4천 개를 본문 글로 넣은 요청도 빨리 뺀다", () => {
  const chat = mk(4000), req = [{ role: "system", content: body(chat, 0, 3960) }, ...chat.slice(-8).map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.data }))];
  const t0 = Date.now();
  const r = trimCovered(req, chat, { keepTurns: 20, coveredAt: 3900 });
  const ms = Date.now() - t0;
  assert.ok(r.dropped > 3000, `dropped ${r.dropped}`);
  assert.ok(ms < 3000, `${ms}ms`);
});

test("#50 B1: 결과는 예전 방식과 같다(작은 경우)", () => {
  const chat = mk(80), req = [{ role: "system", content: "머리말\n" + body(chat, 0, 70) + "\n꼬리말" }, ...chat.slice(-8).map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.data }))];
  const r = trimCovered(req, chat, { keepTurns: 10, coveredAt: 60 });
  const c = r.messages[0].content;
  assert.ok(c.startsWith("머리말") && c.includes("꼬리말"));
  assert.ok(!c.includes("턴 10 번째") && c.includes("턴 65 번째"));
});

test("#50 B1: 시간 제한에 닿으면 거기까지만 빼고 알린다", () => {
  const chat = mk(400), req = [{ role: "system", content: body(chat, 0, 380) }, ...chat.slice(-8).map((m) => ({ role: "user", content: m.data }))];
  let t = 0; const r = trimCovered(req, chat, { keepTurns: 20, coveredAt: 370, budgetMs: 1, now: () => (t += 1) });
  assert.equal(r.timedOut, true);
  assert.ok(r.dropped > 0);
});

test("#50 B1 캐시: 시간 제한에 걸린 뒤 같은 경계면 확인 개수를 고정해 매 턴 같은 결과", () => {
  const chat = mk(400), req = [{ role: "system", content: body(chat, 0, 380) }, ...chat.slice(-8).map((m) => ({ role: "user", content: m.data }))];
  let t = 0; const a = trimCovered(req, chat, { keepTurns: 20, coveredAt: 370, budgetMs: 1, now: () => (t += 1) });
  assert.equal(a.timedOut, true); assert.ok(a.checked > 0);
  // 다음 턴: 기기가 더 빨라도·느려도 limit만큼만 확인 → 같은 글
  const b = trimCovered(req, chat, { keepTurns: 20, coveredAt: 370, limit: a.checked, now: () => 0 });
  let u = 0; const c = trimCovered(req, chat, { keepTurns: 20, coveredAt: 370, limit: a.checked, now: () => (u += 1000) });
  assert.equal(b.messages[0].content, a.messages[0].content);
  assert.equal(c.messages[0].content, a.messages[0].content);
});
