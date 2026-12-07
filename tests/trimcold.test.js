import test from "node:test";
import assert from "node:assert/strict";
import { stickyUntil, storyBlock, STORY_MARK, trimCovered } from "../src/engine/historytrim.js";

const chat = (turns) => { const m = []; for (let i = 0; i < turns; i++) m.push({ role: "user", data: `내 말 ${i} 입니다 길게 길게` }, { role: "char", data: `응답 ${i} 입니다 길게 길게 길게` }); return m; };
test("캐시가 따뜻하면 경계를 그대로, 식으면 옮김", () => {
  const msgs = chat(30);
  assert.deepEqual(stickyUntil(msgs, { ideal: 39, held: 19, gapMs: 30e3, keep: 10 }), { until: 19, moved: false, why: "hold" });
  assert.equal(stickyUntil(msgs, { ideal: 39, held: 19, gapMs: 6 * 60e3, keep: 10 }).why, "cold");
  assert.equal(stickyUntil(msgs, { ideal: 39, held: null, keep: 10 }).why, "first");
  assert.equal(stickyUntil(msgs, { ideal: 9, held: 19, gapMs: 0, keep: 10 }).why, "shrink");
});
test("쉬지 않아도 상한을 넘으면 옮김", () => {
  const msgs = chat(60);   // held 19 뒤로 내 말 50개 > 10×3
  assert.equal(stickyUntil(msgs, { ideal: 99, held: 19, gapMs: 1000, keep: 10, capMul: 3 }).why, "cap");
});
test("줄거리 블록: 경계까지 장면만 시간순, 같은 입력이면 같은 글", () => {
  const sc = [{ at: 30, sum: "둘째", iso: "2026-03-03", place: "도서관" }, { at: 5, sum: "첫 만남", when: "3월 2일", place: "교실" }, { at: 80, sum: "나중" }, { at: 7, sum: "", place: "x" }, { at: 9, sum: "고아", orphan: true }];
  const t = storyBlock(sc, 40);
  assert.ok(t.startsWith(STORY_MARK));
  assert.ok(t.indexOf("첫 만남") < t.indexOf("둘째")); assert.ok(!t.includes("나중")); assert.ok(!t.includes("고아"));
  assert.equal(storyBlock(sc, 40), t); assert.equal(storyBlock(sc, -1), ""); assert.equal(storyBlock([], 40), "");
});
test("trimCovered가 정해 준 경계를 씀", () => {
  const msgs = chat(30), req = msgs.map((m) => ({ role: m.role === "char" ? "assistant" : "user", content: m.data }));
  const a = trimCovered(req, msgs, { keepTurns: 10, step: 10, coveredAt: 59, until: 9 });
  assert.equal(a.dropped, 10);
});

import { stickyUntil as sticky1207 } from "../src/engine/historytrim.js";
test("12-07 분석이 밀려 경계가 분석 속도로 따라가도 매 턴 옮기지 않는다(keep턴 이상 나아갈 때만 상한 이동)", () => {
  const msgs = []; for (let i = 0; i < 80; i++) msgs.push({ role: i % 2 ? "assistant" : "user", content: "m" + i });
  // held=9(내 말 5턴째), 분석이 한 턴 더 나가 best=11 → 상한(30턴 넘게 쌓임)이어도 1턴 전진이라 hold
  const r = sticky1207(msgs, { ideal: 11, tight: 11, held: 9, gapMs: 60e3, keep: 10 }); assert.equal(r.why, "hold");
  const far = sticky1207(msgs, { ideal: 59, tight: 59, held: 9, gapMs: 60e3, keep: 10 }); assert.equal(far.why, "cap", "충분히 나아가면 옮김");
});

import { cacheLifeMs as life1207 } from "../src/engine/historytrim.js";
test("12-07 모델별 캐시 수명", () => {
  assert.equal(life1207("claude-sonnet-5-5"), 5 * 60e3); assert.equal(life1207("google/gemini-3.8-flash"), 30 * 60e3); assert.equal(life1207("gpt-5"), 10 * 60e3); assert.equal(life1207("deepseek-v4"), 60 * 60e3); assert.equal(life1207(""), null); assert.equal(life1207("mystery"), null);
});
test("12-07 남길 턴의 2배가 쌓이면 한 번에 빼기(토글)", () => {
  const msgs = []; for (let i = 0; i < 60; i++) msgs.push({ role: i % 2 ? "assistant" : "user", content: "m" + i });   // 내 말 30개
  const base = { ideal: 9, tight: 39, held: 9, gapMs: 60e3, keep: 10 };
  assert.equal(sticky1207(msgs, { ...base, double: true }).why, "cap", "held 뒤 내 말 25개 ≥ 20");
  assert.equal(sticky1207(msgs, { ...base }).why, "hold", "기존 3배(30) 기준: 25개는 아직");
});
test("12-07 자동 식는 시간: 6분 쉬면 Claude는 식어서 빼고, Gemini는 안 식어서 그대로", async () => {
  const { createMemoryInjector } = await import("../src/data/memoryinject.js"), { createMemoryStore } = await import("../src/data/memorystore.js");
  const msgs = []; for (let i = 0; i < 26; i++) msgs.push({ role: i % 2 ? "char" : "user", data: `${i % 2 ? "봇" : "나"}의 말 ${i}번째 — 충분히 긴 본문이에요.` });
  const req = [{ role: "system", content: "sys" }, ...msgs.map((x) => ({ role: x.role === "user" ? "user" : "assistant", content: x.data }))];
  const realNow = Date.now; let t = realNow(); Date.now = () => t;
  try {
    const out = {};
    for (const model of ["claude-x", "gemini-3.8-flash"]) {
      const m = new Map(), a = { getDatabase: async () => ({ username: "유리아", personas: [{ name: "유리아" }] }), pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } },
        getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => ({ chaId: "c", name: "봇" }), getChatFromIndex: async () => ({ id: "t", message: msgs }), addRisuReplacer: async (n, f) => { a.rep = f; } };
      const store = createMemoryStore(a), inj = createMemoryInjector(a, { store }); await inj.start(); inj.gemTail.modelOf = () => model;
      await store.updateFolder("c", "t", (f) => { f.cursor = { at: 24 }; f.scenes.push({ id: "s", sum: "장면", facts: [], who: [] }); });
      await store.updateIndex((i) => { i.settings.inject.trimOld = true; i.settings.inject.trimKeep = 4; });
      await a.rep(req, "model"); t += 6 * 60e3; await a.rep(req, "model"); out[model] = inj.lastRequest().dropped;
    }
    assert.ok(out["claude-x"] > out["gemini-3.8-flash"], JSON.stringify(out));
  } finally { Date.now = realNow; }
});
