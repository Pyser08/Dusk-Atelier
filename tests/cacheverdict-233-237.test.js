// 신고 #233: 식은 턴에도 프리픽스율 · #237: 프로바이더 플러그인 요청은 'first'가 아니라 'plugin'
import { test } from "node:test";
import assert from "node:assert/strict";
import { verdict } from "../src/engine/cacheview.js";
test("식은 턴이어도 앞부분 같은 양을 보여 준다", () => {
  const [k, t] = verdict({ gap: 9 * 60e3, input: 100000, cached: 0, model: "gemini-4" }, { diff: { tokRatio: 0.82, where: "대화 40번째(user)", msgs: [80, 82], cfgSame: true }, info: { host: "generativelanguage.googleapis.com" } });
  assert.equal(k, "cold"); assert.match(t, /82,000토큰\(82%\)/); assert.match(t, /대화 40번째/);
});
test("비교 기록이 없는 식은 턴은 예전처럼", () => { const [k, t] = verdict({ gap: 9 * 60e3, input: 1000, cached: 0 }, null); assert.equal(k, "cold"); assert.match(t, /비교할 기록은 없어요/); });
test("프로바이더 플러그인 요청은 plugin 판정", () => {
  assert.equal(verdict({ gap: 60e3, input: 300000, cached: 10319, hook: true }, null)[0], "plugin");
  assert.equal(verdict({ gap: 60e3, input: 300000, cached: 10319 }, null)[0], "first");
});
