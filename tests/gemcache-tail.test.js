// 캐시 개편(11-30): 캐시를 쓸 때 캐시 밖 앞쪽 system 글이 요청에서 사라지지 않아야 하고, 손해인 캐시는 만들지 않는다.
import test from "node:test";
import assert from "node:assert/strict";
import { createGeminiCache } from "../src/data/provider/gemcache.js";
import { planGemini, GEMINI_DEFAULTS } from "../src/engine/provider/gemplan.js";
import { buildRequest } from "../src/engine/provider/build.js";
import { normalizeProfile } from "../src/engine/provider/profile.js";
import { insertTime } from "../src/engine/storytime.js";
import { insertBlock } from "../src/engine/memoryinject.js";
import { insertFairness } from "../src/engine/fairplay.js";
import { HYPA_MARK } from "../src/engine/cachelayout.js";

const wait = () => new Promise((r) => setTimeout(r, 1));
function setup(cache = {}) {
  let t = 1e12, k = 0; const creates = [];
  const gc = createGeminiCache({ now: () => t });
  const transport = { send: async (r) => { if (r.body?.contents) creates.push(t); return { ok: true, json: async () => r.method === "GET" ? { cachedContents: [] } : { name: `cachedContents/${++k}`, expireTime: new Date(t + 600e3).toISOString() } }; } };
  const conn = { id: "c", kind: "google", baseUrl: "https://g/v1beta" }, profile = normalizeProfile({ model: "gemini-3.8-flash", cache: { gemini: "auto", gv: 2, ...cache } });
  const turn = async (messages, gapMin = 2) => { const g = await gc.prepare({ conn, profile, messages, cred: "K", transport, scope: "s" }); await wait(); t += gapMin * 6e4; return { g, body: JSON.stringify(buildRequest({ conn, profile, messages: g.messages, cachedContent: g.cachedContent, cred: "K" }).body) }; };
  return { turn, creates, profile };
}
const chat = (n, size = 3000) => { const a = [{ role: "system", content: "설".repeat(5000) }]; for (let i = 1; i <= n; i++) { a.push({ role: "user", content: `U${i}` }); if (i < n) a.push({ role: "assistant", content: `A${i}${"답".repeat(size)}` }); } return a; };
const CASES = {
  "이야기 시간": [(m) => insertTime(m, null), "Now:"],
  "기억(마지막 내 말 앞)": [(m) => insertBlock(m, "[Dusk Memory] MEMORY_HERE", "beforeLastUser"), "MEMORY_HERE"],
  "기억(맨 뒤)": [(m) => insertBlock(m, "[Dusk Memory] MEMORY_HERE", "end"), "MEMORY_HERE"],
  "주사위": [(m) => insertFairness(m, { dice: { rolls: [11, 22, 33], mode: "reinterpret", hint: false } }), "11, 22, 33"],
  "하이파 분리": [(m) => [...m.slice(0, -1), { role: "system", content: `${HYPA_MARK}\nHYPA_HERE` }, m.at(-1)], "HYPA_HERE"]
};
for (const [name, [f, mark]] of Object.entries(CASES)) test(`캐시를 만들 때도 다시 쓸 때도 글이 남는다: ${name}`, async () => {
  const s = setup();
  for (const n of [5, 6]) { const { g, body } = await s.turn(f(chat(n))); assert.ok(g.cachedContent, "캐시를 쓴다"); assert.ok(body.includes(mark), `${n}턴에 글이 사라졌다`); assert.ok(body.includes(`U${n}`)); assert.ok(!body.includes("systemInstruction")); }
});
test("수동 마커 캐시도 마커 뒤 system 글이 남는다", async () => {
  const s = setup({ gemini: "manual" });
  const { g, body } = await s.turn([{ role: "system", content: `${"설".repeat(5000)} {{cache_marker}}` }, { role: "system", content: "AFTER_MARK" }, { role: "user", content: "U1" }]);
  assert.ok(g.cachedContent); assert.ok(body.includes("AFTER_MARK"));
});
test("원본 메시지는 바꾸지 않는다", async () => {
  const s = setup(), m = insertTime(chat(5), null), before = JSON.stringify(m); await s.turn(m); assert.equal(JSON.stringify(m), before);
});
test("재생성 기준 기본 14,000 · 예전 기본값 4,500으로 저장된 프로필도 따라온다 · 직접 정한 값은 그대로", () => {
  assert.equal(GEMINI_DEFAULTS.grow, 14000); const g = (c) => normalizeProfile({ model: "x", cache: c }).cache.geminiGrow;
  assert.equal(g({}), 14000); assert.equal(g({ gv: 2, geminiGrow: 4500 }), 14000); assert.equal(g({ gv: 2, geminiGrow: 8000 }), 8000);
});
test("턴 간격이 유지 시간보다 길면(다시 쓰기 전에 끝남) 새로 만들지 않는다", async () => {
  const s = setup(); for (let n = 3; n < 13; n++) await s.turn(chat(n), 15);
  assert.ok(s.creates.length <= 1, `만든 횟수 ${s.creates.length}`);
  const b = { model: "gemini-3.8-flash", hashes: ["a", "b"], tokens: [9000, 50], boundary: 1, userTurns: 3, now: 1e12, lastAt: 1e12 - 12e5 };
  assert.equal(planGemini({ ...b, gap: 15 * 6e4 }).reason, "slow"); assert.equal(planGemini({ ...b, gap: 5 * 6e4 }).action, "create"); assert.equal(planGemini({ ...b, gap: 15 * 6e4, cfg: { ttl: 3600 } }).action, "create");
});
test("빨라지면 다시 만들고, 한 번 쉬었다 온 것으로는 멈추지 않는다", async () => {
  const s = setup(); let n = 3; for (const gap of [15, 15, 15, 2, 2, 2, 2]) await s.turn(chat(n++), gap);
  const c = s.creates.length; assert.ok(c >= 1); const r = await s.turn(chat(n++), 40); assert.ok(r.g.cachedContent);
  assert.ok((await s.turn(chat(n++), 2)).g.cachedContent, "긴 쉼 한 번 뒤에도 만든다");
});
