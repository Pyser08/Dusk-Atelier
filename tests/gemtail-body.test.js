import test from "node:test";
import assert from "node:assert/strict";
import { readLogs, geminiBody, noteDuskSent, withDuskSent } from "../src/engine/gemtail.js";
import { verdict } from "../src/engine/cacheview.js";

const body = (o) => JSON.stringify({ contents: [{ role: "user", parts: [{ text: "[Dusk Memory] hi" }] }], ...o });
test("신고 #58·#59: 프록시 주소라도 Gemini 본문 모양이면 Gemini", () => {
  const r = readLogs([{ timestamp: 10, url: "https://eu.proxy.example.com/v1/chat", body: body({ generationConfig: {} }), response: "" }], 0, Infinity, "[Dusk Memory", false, false);
  assert.equal(r.gemini, true);
  assert.equal(geminiBody(body({ generationConfig: {} }), "gemma-3"), false);
  assert.equal(geminiBody(JSON.stringify({ messages: [] })), false);
});
test("신고 #60: Dusk 프로바이더 기록을 함께 보고 키(쿼리)는 남기지 않음", () => {
  globalThis.__duskSentLog = [];
  noteDuskSent("https://x.example/v1beta/models/gemini-4:generateContent?key=SECRET", body({ generationConfig: {} }), 200);
  const logs = withDuskSent([]);
  assert.equal(logs.length, 1); assert.ok(!logs[0].url.includes("SECRET"));
  assert.equal(withDuskSent(null), null);
});
test("신고 #56·#59: 대화 칸 수가 크게 달라진 턴은 따로 판정", () => {
  const [k] = verdict({ input: 80000, cached: 0, model: "" }, { diff: { tokRatio: 0, ratio: 0, cfgSame: false, msgs: [80, 14], where: "시스템 글" }, info: {} });
  assert.equal(k, "shape");
});
import { partKey, underOnly } from "../src/engine/memextra.js";
test("신고 #61: 속옷이 상의 칸에 겹치지 않음", () => {
  assert.equal(partKey("속옷 상의"), "bra"); assert.equal(partKey("top"), "top");
  assert.equal(underOnly("top", "속옷"), "bra"); assert.equal(underOnly("top", "팬티만"), "panties");
  assert.equal(underOnly("bottom", "속옷 차림"), "panties"); assert.equal(underOnly("top", "흰 셔츠"), "top");
});
