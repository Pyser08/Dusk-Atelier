// 2.5.0 '서버 쪽(추정)' 59%를 다시 가림(허브 깨짐 표본): 3분 넘게 쉰 턴·Gemini 앞쪽 글 바뀜·안 보이는 칸 값 바뀜을 서버 탓에서 뺀다
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { verdict, TTL_MS } from "../src/engine/cacheview.js";
import { causeOf, causeKey, causeLine } from "../src/engine/breakcause.js";
import { diffRequests } from "../src/engine/reqdiff.js";
import { cacheStats } from "../src/engine/cachestats.js";
import { cacheFacts } from "../src/engine/runecache.js";
const { createHub } = createRequire(import.meta.url)("../server/dusk-hub/hub.cjs");
const x = (o = {}) => ({ diff: { ratio: 1, tokRatio: 0.99, restRatio: 0.001, where: "", msgs: [10, 12], cfgSame: true, sysSame: true, ...o }, info: { host: "a", provider: "" }, prevHost: "a" });
const R = (o = {}) => ({ model: "gemini-4-pro", input: 100000, cached: 0, gap: 60e3, n: 9, ...o });
test("1~3분 간격이면 예전처럼 서버 쪽, 3분이 넘으면 '시간'", () => {
  assert.equal(TTL_MS, 180e3);
  assert.equal(verdict(R({ gap: 120e3 }), x())[0], "model");
  const [k, t] = verdict(R({ gap: 250e3 }), x()); assert.equal(k, "time"); assert.match(t, /4분 10초/); assert.match(t, /캐시 유지 핑/);
  assert.equal(causeKey(causeOf({ vd: "time", info: { hasCacheField: true } })).split(".")[0], "ttl");
  assert.equal(causeKey(causeOf({ vd: "model", info: { hasCacheField: true } })).split(".")[0], "server");
  assert.match(causeLine({ o: "ttl", h: "none" }), /3분/);
});
test("Gemini(4 말고) 앞쪽에서 글이 바뀐 턴은 서버 탓이 아니라 글 바뀜", () => {
  const xx = x({ tokRatio: 0.13, restRatio: 0.8, where: "대화 8번째(user)" });
  assert.equal(verdict(R({ model: "gemini-2.5-pro", cached: 1680 }), xx)[0], "text");
  assert.equal(verdict(R({ model: "gemini-3.1-pro-preview", cached: 1680 }), xx)[0], "gen4tail", "12-26 Gemini 3도 직전 요청이 통째로 이어져야 걸린다 — 갈라진 자리를 짚어 준다");
  assert.equal(verdict(R({ model: "gpt-5", cached: 1680 }), xx)[0], "model", "OpenAI는 앞부분 일부도 캐시하므로 그대로");
  assert.equal(verdict(R({ model: "gemini-3.1-pro-preview", cached: 1680 }), x({ tokRatio: 0.95, restRatio: 0.01, where: "대화 12번째(model)" }))[0], "model", "끝쪽에서 갈라졌으면 그대로");
});
test("글은 같고 thoughtSignature만 바뀌면 앞부분이 달라진 것으로 본다", () => {
  const body = (sig) => JSON.stringify({ contents: [{ role: "user", parts: [{ text: "안녕" }] }, { role: "model", parts: [{ text: "응", thoughtSignature: sig }] }, { role: "user", parts: [{ text: "다음" }] }] });
  assert.equal(diffRequests(body("AAA"), body("AAA")).where, "");
  assert.equal(diffRequests(body("AAA"), body("BBB")).where, "대화 2번째(model)");
  const oa = (cc) => JSON.stringify({ messages: [{ role: "user", content: [{ type: "text", text: "안녕", ...(cc ? { cache_control: { type: "ephemeral" } } : {}) }] }] });
  assert.equal(diffRequests(oa(false), oa(true)).where, "", "cache_control·type은 글 모양 표시라 비교에서 뺀다");
});
test("룬 진단: 시간이 지나 사라짐은 설정 안내(캐시 유지 핑)", () => {
  const f = cacheFacts({ cause: { o: "ttl" }, n: 9, input: 1e5, cached: 0, gap: 200e3, model: "gemini-4-pro" }, null);
  assert.ok(f.some((v) => v.kind === "setting" && /캐시 유지 핑/.test(JSON.stringify(v))), JSON.stringify(f));
});
test("허브: 쉰 시간별 칸(g)을 정해진 이름·범위로만 남긴다", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hubg-")), hub = createHub({ adminToken: "test-token-1234567890", readToken: "", dataDir: dir, repo: "o/r", githubToken: "", webhookSecret: "", discordWebhook: "", publicUrl: "", trustProxy: false, pollMinutes: 0 });
  try {
    const T = { mv: "2.5.0", model: "gemini-4-pro", route: "vertex", n: 5, trim: false, input: 10000, at: 5 };
    const rows = cacheStats([{ ...T, gap: 30e3, cached: 9000 }, { ...T, gap: 200e3, cached: 0 }, { ...T, gap: 240e3, cached: 0 }], 0);
    hub.onCacheStats({ s: 1, id: "cache-id-0009", to: Date.now(), rows });
    hub.onCacheStats({ s: 1, id: "cache-id-0010", to: Date.now(), rows: [{ ...rows[0], x: { ...rows[0].x, g: { s1: [99, 99], 비밀: [1, 1] } } }] });
    const g = hub.cacheSummary(1).rows[0].x.g; assert.deepEqual(g, { s1: [4, 3], s5: [2, 2] }); assert.ok(!/비밀/.test(JSON.stringify(hub.store.data.cache)));
  } finally { hub.store.flush(); fs.rmSync(dir, { recursive: true, force: true }); }
});
