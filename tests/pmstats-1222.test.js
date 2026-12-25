// 12-22 유미를 연결했는데 상자에 숫자가 안 뜸: 훅이 꺼져 있어도 유미가 스스로 저장하는 사용량 통계로 읽는다
import test from "node:test";
import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
import { unpackStats, statDelta, pickStat } from "../src/engine/pmstats.js";
import { createPmStats } from "../src/data/pmstats.js";
import { noteUsage, pickUsage, usageFromPm } from "../src/engine/providerusage.js";
const row = (o = {}) => ({ requests: 1, errors: 0, tokens: { uncachedInput: 100, cacheRead: 900, cacheWrite5m: 0, cacheWrite1h: 0, cacheWriteOther: 0, billableOutput: 50, observedThinking: 0, ...o.tokens }, cost: { reported: 0 }, durationMsSum: 20000, durationCount: 1, batchRequests: 0, ipcRequests: 0, ...o, ...(o.tokens ? { tokens: { cacheWrite5m: 0, cacheWrite1h: 0, cacheWriteOther: 0, billableOutput: 0, ...o.tokens } } : {}) });
const J = (rows, day = "2026-12-22", meta = {}) => ({ version: 1, days: { [day]: rows }, months: {}, meta: { "model:a": { name: "카본", apiModelId: "gemini-4-carbon", provider: "gemini" }, "model:b": { name: "보조", apiModelId: "gpt-x", provider: "openai" }, ...meta }, recordedEventIds: [] });
const pack = (j) => gzipSync(JSON.stringify(j)).toString("base64");
const at = { sentAt: 1e12, doneAt: 1e12 + 22000 };

test("유미가 저장한 모양(gzip+base64)을 풀고, 깨진 값은 null", async () => {
  assert.deepEqual(await unpackStats(pack(J({ "model:a": row() }))), J({ "model:a": row() }));
  for (const x of [null, "", "그냥 글", "{깨짐", 3]) assert.equal(await unpackStats(x), null);
});
test("앞뒤 합계의 차이가 이번 답의 숫자다", () => {
  const u = pickStat(statDelta(J({ "model:a": row({ requests: 7, tokens: { uncachedInput: 5000, cacheRead: 100, billableOutput: 9 }, durationMsSum: 90000 }) }), J({ "model:a": row({ requests: 8, tokens: { uncachedInput: 6000, cacheRead: 9100, billableOutput: 309 }, durationMsSum: 110000 }) })), at);
  assert.equal(u.input, 10000); assert.equal(u.cached, 9000); assert.equal(u.out, 300); assert.equal(u.model, "gemini-4-carbon"); assert.equal(u.hasCache, true);
});
test("처음 쓰는 날(앞 합계 없음)·자정을 넘긴 답도 읽는다", () => {
  assert.equal(pickStat(statDelta(null, J({ "model:a": row() })), at).input, 1000);
  const b = J({ "model:a": row({ requests: 3 }) }, "2026-12-21"), a = { ...b, days: { ...b.days, "2026-12-22": { "model:a": row() } } };
  assert.equal(pickStat(statDelta(b, a), at).input, 1000);
});
test("가려낼 수 없으면 추측하지 않는다", () => {
  const d = (r, name) => pickStat(statDelta(J({}), J(r)), { ...at, name });
  assert.equal(d({ "model:a": row({ requests: 2 }) }), null, "같은 모델로 두 번");
  assert.equal(d({ "model:a": row({ durationMsSum: 1500 }) }), null, "짧은 보조 호출");
  assert.equal(d({ "model:a": row({ durationMsSum: 60000 }) }), null, "이번 요청보다 먼저 시작한 것");
  assert.equal(d({ "model:a": row({ ipcRequests: 1 }) }), null, "다른 플러그인이 부른 것");
  assert.equal(d({ "model:a": row({ errors: 1 }) }), null, "실패한 요청");
  assert.equal(d({ "model:a": row(), "model:b": row() }), null, "비슷한 요청이 둘");
  assert.equal(d({ "model:a": row(), "model:b": row() }, "pluginmodel:::[PM] 카본 (Vertex AI)").model, "gemini-4-carbon", "이름으로 가려짐");
  assert.equal(d({ "model:a": row(), "model:b": row({ durationMsSum: 900 }) }).model, "gemini-4-carbon", "짧은 보조 호출은 빼고");
  assert.equal(d({ "model:a": row({ requests: 2, errors: 1 }) }).input, 1000, "한 번 실패하고 다시 보낸 답");
});
test("캐시가 한 번도 안 잡힌 모델은 '0%'가 아니라 '캐시 숫자 모름' 쪽으로", () => {
  const u = pickStat(statDelta(J({}), J({ "model:b": row({ tokens: { uncachedInput: 1000, cacheRead: 0, billableOutput: 5 } }) })), at);
  assert.equal(u.input, 1000); assert.equal(u.hasCache, false);
});
// 시계를 손으로 돌리는 가짜 저장소
function rig(first, { place = "local" } = {}) {
  let t = 1e12, v = first; const naps = [], st = { getItem: async (k) => (k === "pm_usage_stats" ? v : null) }, none = { getItem: async () => null };
  const s = createPmStats({ getLocalPluginStorage: async () => (place === "local" ? st : none), pluginStorage: place === "local" ? none : st }, { now: () => t, sleep: (ms) => new Promise((r) => naps.push([t + ms, r])) });
  return { s, set: (x) => { v = x; }, go: async (ms) => { t += ms; for (const n of naps.splice(0)) n[0] <= t ? n[1]() : naps.push(n); await new Promise((r) => setTimeout(r, 5)); }, get t() { return t; } };
}
test("앞 답의 늦은 저장은 앞 합계로 넣고, 저장 전에는 기다리라고(null) 한다", async () => {
  globalThis.__duskPmHook = { ok: true };
  for (const place of ["local", "save"]) {
    const r = rig(pack(J({ "model:a": row() })), { place }), sent = r.t; r.s.mark(sent); await r.go(1000);
    r.set(pack(J({ "model:a": row({ requests: 2, durationMsSum: 25000 }) }))); await r.go(1200);   // 앞 요청의 보조 호출이 이제야 저장됨
    await r.go(20000); const done = r.t; await r.go(1000); assert.equal(await r.s.take(sent, done), null, "아직 이름");
    await r.go(1500); assert.equal(await r.s.take(sent, done), null, "유미가 아직 안 적음");
    r.set(pack(J({ "model:a": row({ requests: 3, durationMsSum: 46000, tokens: { uncachedInput: 300, cacheRead: 7900, billableOutput: 60 } }) })));
    const u = await r.s.take(sent, done); assert.equal(u.input, 7200); assert.equal(u.cached, 7000);
  }
  delete globalThis.__duskPmHook;
});
test("유미가 없거나 저장소를 못 읽으면 조용히 null", async () => {
  globalThis.__duskPmHook = { ok: false, why: "absent" }; const r = rig(pack(J({ "model:a": row() }))); r.s.mark(r.t); await r.go(30000); assert.equal(await r.s.take(1e12, 1e12 + 20000), null); delete globalThis.__duskPmHook;
  const s = createPmStats({ getLocalPluginStorage: async () => { throw new Error("막힘"); } }); s.mark(1); assert.equal(await s.take(1, 2), null);
});
test("사용자가 멈춘 답도 유미가 숫자를 줬으면 보여 준다(멈춘 때와 맞는 하나만)", () => {
  globalThis.__duskProviderUsage = []; const heard = []; globalThis.__duskUsageNews = new Set([(u) => heard.push(u.requestId)]);
  const t = Date.now() - 30000, ev = (id, over) => usageFromPm({ requestId: id, kind: "main", mode: "model", outcome: { status: "cancelled" }, metadata: { attemptIndex: 0, startedAt: t + 100, durationMs: 9000, model: { modelId: "claude" }, usage: { input: 1000, uncachedInput: 100, cacheRead: 900, output: 3 } }, ...over });
  noteUsage(ev("r1")); assert.equal(pickUsage(t), null, "언제 끝났는지 모르면 안 씀"); assert.equal(pickUsage(t, Infinity, { doneAt: t + 9200 }).cached, 900); assert.equal(pickUsage(t, Infinity, { doneAt: t + 20000 }), null);
  assert.deepEqual(heard, ["r1"], "새 숫자가 오면 알려 준다"); delete globalThis.__duskUsageNews; globalThis.__duskProviderUsage = [];
});
test("12-25 앞 답의 기억 분석이 이번 답 도중에 끝나도 이번 답만 가려낸다", async () => {
  globalThis.__duskPmHook = { ok: true }; const T = (f, c) => ({ uncachedInput: f, cacheRead: c, billableOutput: 5 });
  const first = pack(J({ "model:a": row() })), mid = pack(J({ "model:a": row({ requests: 2, durationMsSum: 45000, tokens: T(9100, 900) }) })), end = pack(J({ "model:a": row({ requests: 3, durationMsSum: 65000, tokens: T(9400, 7900) }) }));
  const r = rig(first), sent = r.t; r.s.mark(sent); await r.go(2200); await r.go(8000); r.set(mid); await r.go(10000);   // 분석이 답 도중에 끝나 저장됨
  const done = r.t; await r.go(250); r.s.near(sent); await r.go(1900); r.set(end); await r.go(300);
  const u = await r.s.take(sent, done); assert.equal(u?.input, 7300); assert.equal(u.cached, 7000);
  // 답 끝 읽기가 늦어 이미 이번 답까지 저장된 뒤였으면 예전 방식으로 읽는다
  const q = rig(first), s2 = q.t; q.s.mark(s2); await q.go(20000); const d2 = q.t; q.set(pack(J({ "model:a": row({ requests: 2, durationMsSum: 40000, tokens: T(400, 7900) }) }))); await q.go(2400); q.s.near(s2); await q.go(300);
  assert.equal((await q.s.take(s2, d2))?.input, 7300); delete globalThis.__duskPmHook;
});
