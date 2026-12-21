// 12-18 캐시 유지 핑(사용자 요청): 쉬는 동안 정한 분마다 직전 요청을 출력 짧게 다시 보내 Gemini 캐시를 살려 둔다
import test from "node:test";
import assert from "node:assert/strict";
import { keepAliveCfg, nextAction, patchBody, PING_BUDGET, PING_OUT_MAX, COSTLY_PINGS, usageFromMeta, judgePing, notePingBody, isPingLog, dropPingLogs, pingTag, keepAliveLine } from "../src/engine/keepalive.js";
import { createKeepAlive, keepAliveWhy } from "../src/data/keepalive.js";
import { noteUsage } from "../src/engine/providerusage.js";

const MIN = 60e3;
test("설정: 기본 꺼짐, 분 값은 범위 안으로", () => {
  assert.deepEqual(keepAliveCfg(undefined), { on: false, every: 4, idle: 30, maxOut: 10 });
  assert.deepEqual(keepAliveCfg({ on: true, every: 0, idle: 999 }), { on: true, every: 1, idle: 240, maxOut: 10 });
  assert.equal(keepAliveCfg({ on: "true" }).on, false, "글자 true는 켬이 아님");
});
test("다음 할 일: 마지막 본 요청·핑 뒤 정한 분, 쉬는 시간이 차면 멈춤", () => {
  const cfg = keepAliveCfg({ on: true, every: 4, idle: 30 });
  assert.deepEqual(nextAction({ lastMainAt: 1000 }, cfg, 2000), { kind: "ping", at: 1000 + 4 * MIN });
  assert.deepEqual(nextAction({ lastMainAt: 1000, lastPingAt: 1000 + 8 * MIN }, cfg, 0), { kind: "ping", at: 1000 + 12 * MIN });
  assert.equal(nextAction({ lastMainAt: 1, lastPingAt: 28 * MIN }, cfg, 28 * MIN).kind, "stop", "다음 핑이 쉬는 한도를 넘음");
  assert.equal(nextAction({ lastMainAt: 1 }, cfg, 30 * MIN + 1).kind, "stop");
  assert.equal(nextAction({ lastMainAt: 1 }, keepAliveCfg({}), 2).kind, "none", "꺼짐");
  assert.equal(nextAction({ lastMainAt: 1, stopWhy: "miss" }, cfg, 2).kind, "none");
});
test("핑 본문: 출력 길이만 바꾸고 대화·도구·시스템은 그대로", () => {
  const body = JSON.stringify({ contents: [{ role: "user", parts: [{ text: "안녕" }] }], systemInstruction: { parts: [{ text: "S" }] }, tools: [{ functionDeclarations: [{ name: "f" }] }], generation_config: { temperature: 1, maxOutputTokens: 8000 } });
  const out = JSON.parse(patchBody(body, 10));
  assert.equal(out.generation_config.maxOutputTokens, 10); assert.equal(out.generation_config.temperature, 1);
  assert.deepEqual(out.contents, JSON.parse(body).contents); assert.deepEqual(out.tools, JSON.parse(body).tools); assert.deepEqual(out.systemInstruction, JSON.parse(body).systemInstruction);
  assert.equal(patchBody("{}"), null); assert.equal(patchBody("not json"), null);
  assert.equal(JSON.parse(patchBody(JSON.stringify({ contents: [], generationConfig: { topP: 1 } }))).generationConfig.maxOutputTokens, 10, "camelCase도");
});
test("핑 본문: 추론은 가장 낮게, 생각 글은 안 받는다(없는 설정은 새로 넣지 않음)", () => {
  const g4 = JSON.parse(patchBody(JSON.stringify({ contents: [], generationConfig: { maxOutputTokens: 8000, thinkingConfig: { thinkingLevel: "high", includeThoughts: true } } }), 10));
  assert.deepEqual(g4.generationConfig.thinkingConfig, { thinkingLevel: "low", includeThoughts: false }, "Gemini 4: minimal은 오류라 low");
  const g25 = JSON.parse(patchBody(JSON.stringify({ contents: [], generation_config: { thinking_config: { thinking_budget: 24576 } } }), 10));
  assert.equal(g25.generation_config.thinking_config.thinking_budget, PING_BUDGET, "2.5: 예산 128");
  const dyn = JSON.parse(patchBody(JSON.stringify({ contents: [], generationConfig: { thinkingConfig: { thinkingBudget: -1 } } }), 10));
  assert.equal(dyn.generationConfig.thinkingConfig.thinkingBudget, PING_BUDGET, "자동(-1)도 128로");
  const low = JSON.parse(patchBody(JSON.stringify({ contents: [], generationConfig: { thinkingConfig: { thinkingBudget: 0 } } }), 10));
  assert.equal(low.generationConfig.thinkingConfig.thinkingBudget, 0, "이미 더 낮으면 그대로");
  const none = JSON.parse(patchBody(JSON.stringify({ contents: [], generationConfig: { temperature: 1 } }), 10));
  assert.equal("thinkingConfig" in none.generationConfig, false, "설정이 없으면 안 넣는다(한도 10이 추론까지 묶는다)");
});
test("사용량·판정: 입력 절반 이상 캐시면 맞음", () => {
  const u = usageFromMeta({ usageMetadata: { promptTokenCount: 100000, cachedContentTokenCount: 97000, candidatesTokenCount: 5, thoughtsTokenCount: 3 } });
  assert.deepEqual(u, { input: 100000, cached: 97000, out: 8 });
  assert.equal(judgePing(u), "hit"); assert.equal(judgePing({ input: 100000, cached: 0 }), "miss"); assert.equal(judgePing(null), "unknown");
  assert.deepEqual(usageFromMeta({ usageMetadata: { promptTokenCount: 50 } }), { input: 50, cached: 0, out: 0 }, "캐시 값이 없으면 0(안 맞음)");
});
test("요청 기록에서 핑은 빠진다(캐시 상자가 핑을 그 턴 값으로 읽지 않게)", () => {
  globalThis.__duskPingBodies = [];
  const real = JSON.stringify({ contents: [{ role: "user", parts: [{ text: "x".repeat(5000) }] }], generation_config: { maxOutputTokens: 8000 } });
  const ping = patchBody(real, 10); notePingBody(ping, 10);
  assert.equal(isPingLog({ body: ping }), true); assert.equal(isPingLog({ body: real }), false);
  assert.deepEqual(dropPingLogs([{ body: real }, { body: ping }]), [{ body: real }]);
  globalThis.__duskPingBodies = [];
});

// 가짜 리스: 시계·타이머·인터셉터·runLLMModel
function rig({ plugin = false, cached = 97000, busy = false, mainBody, onRun, out = 7 } = {}) {
  let t = 1e12; const q = []; const calls = []; let icb = null;
  const timers = { setTimeout: (f, ms) => { const o = { at: t + ms, f }; q.push(o); return o; }, clearTimeout: (o) => { const i = q.indexOf(o); if (i >= 0) q.splice(i, 1); } };
  const advance = async (ms) => { const end = t + ms; for (;;) { q.sort((a, b) => a.at - b.at); const o = q[0]; if (!o || o.at > end) break; q.shift(); t = o.at; o.f(); for (let i = 0; i < 20; i++) await Promise.resolve(); } t = end; for (let i = 0; i < 20; i++) await Promise.resolve(); };
  const ch = { chaId: "c1", chats: [{ id: "chat1", message: [{ role: "user", data: "hi", isStreaming: busy }] }] };
  const api = {
    registerBodyIntercepter: async (cb) => { icb = cb; return { id: "h1" }; }, unregisterBodyIntercepter: async () => { icb = null; },
    getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => ch,
    postPluginChannelMessage: async (...a) => { calls.push({ channel: a }); },
    runLLMModel: async (o) => {
      calls.push({ run: o }); if (onRun) await onRun(o);
      if (plugin) { noteUsage({ sender: "yumi", requestId: `r${calls.length}`, step: 1, attempt: 0, startedAt: t, endedAt: t + 1, mode: "model", ok: true, input: 100000, cached, out }); return { type: "success", result: "네" }; }
      const sent = icb ? icb(JSON.stringify({ contents: [{ role: "user", parts: [{ text: o.messages[0].content }] }] }), "gemini_base") : null;
      calls.push({ body: sent }); if (icb) icb({ usageMetadata: { promptTokenCount: 100000, cachedContentTokenCount: cached, candidatesTokenCount: 6 } }, "meta_gemini");
      return { type: "success", result: "네" };
    }
  };
  const ka = createKeepAlive(api, { now: () => t, timers, viaPlugin: () => plugin });
  const key = "c1|chat1";
  const send = async () => { ka.noteSent({ key, sentAt: t, needle: "내 \"마지막\" 말\n둘째 줄" }); await Promise.resolve(); await Promise.resolve();
    icb?.(mainBody ?? JSON.stringify({ contents: [{ role: "user", parts: [{ text: "앞 내용 내 \"마지막\" 말\n둘째 줄" }] }], generation_config: { maxOutputTokens: 8000 } }), "gemini_base_stream"); };
  return { ka, calls, advance, send, now: () => t, ch, key };
}
const runs = (c) => c.filter((x) => x.run);

test("리스 기본 경로: 정한 분마다 직전 본 요청을 출력 10토큰으로 다시 보낸다", async () => {
  globalThis.__duskPingBodies = [];
  const r = rig(); r.ka.setCfg({ on: true, every: 4, idle: 30 }); await r.send();
  await r.advance(4 * MIN - 1); assert.equal(runs(r.calls).length, 0, "4분 전에는 안 보냄");
  await r.advance(1); assert.equal(runs(r.calls).length, 1);
  const run = runs(r.calls)[0].run; assert.equal(run.mode, "model"); assert.equal(run.allowPlugins, true); assert.ok(run.messages[0].content.includes("[Dusk keepalive"));
  const body = JSON.parse(r.calls.find((x) => "body" in x).body); assert.equal(body.generation_config.maxOutputTokens, 10); assert.match(body.contents[0].parts[0].text, /앞 내용/, "본 요청 본문으로 바뀜");
  const s = r.ka.status(); assert.equal(s.hit, 1); assert.equal(s.last.verdict, "hit"); assert.equal(s.last.out, 6);
  await r.advance(4 * MIN); assert.equal(runs(r.calls).length, 2, "계속 돈다");
  await r.send(); await r.advance(3 * MIN); assert.equal(runs(r.calls).length, 2, "실제 메시지가 나가면 시계를 다시 맞춘다");
  r.ka.retire(); globalThis.__duskPingBodies = [];
});
test("쉬는 시간이 차면 멈추고, 다음 메시지에 다시 시작", async () => {
  const r = rig(); r.ka.setCfg({ on: true, every: 10, idle: 25 }); await r.send();
  await r.advance(60 * MIN); assert.equal(runs(r.calls).length, 2, "10·20분 핑, 30분은 25분 넘어 멈춤");
  assert.equal(r.ka.status().stopWhy, "idle"); assert.equal(keepAliveWhy("idle"), "쉬는 시간이 길어 멈춤");
  await r.send(); await r.advance(10 * MIN); assert.equal(runs(r.calls).length, 3);
  r.ka.retire(); globalThis.__duskPingBodies = [];
});
test("첫 핑에서 캐시가 안 맞으면 바로 멈춘다(돈만 나가지 않게)", async () => {
  const r = rig({ cached: 0 }); r.ka.setCfg({ on: true, every: 4 }); await r.send();
  await r.advance(20 * MIN); assert.equal(runs(r.calls).length, 1); assert.equal(r.ka.status().stopWhy, "miss");
  r.ka.retire(); globalThis.__duskPingBodies = [];
});
test("꺼져 있으면 아무것도 안 보내고 인터셉터도 안 건다", async () => {
  const r = rig(); r.ka.setCfg({ on: false }); await r.send(); await r.advance(60 * MIN);
  assert.equal(runs(r.calls).length, 0); r.ka.retire();
});
test("생성 중이면 미루고, 다른 채팅으로 옮기면 멈춘다", async () => {
  const r = rig({ busy: true }); r.ka.setCfg({ on: true, every: 4 }); await r.send();
  await r.advance(5 * MIN); assert.equal(runs(r.calls).length, 0, "생성 중엔 안 보냄");
  r.ch.chats[0].message[0].isStreaming = false; await r.advance(31e3); assert.equal(runs(r.calls).length, 1, "끝나면 보냄");
  r.ch.chats[0].id = "other"; await r.advance(4 * MIN); assert.equal(r.ka.status().stopWhy, "chat"); assert.equal(runs(r.calls).length, 1);
  r.ka.retire(); globalThis.__duskPingBodies = [];
});
test("본 요청 본문을 못 잡았으면 보내지 않는다", async () => {
  const r = rig({ mainBody: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "전혀 다른 보조 요청" }] }] }) });
  r.ka.setCfg({ on: true, every: 4 }); r.ka.noteSent({ key: r.key, sentAt: r.now(), needle: "내 말" });
  await r.advance(4 * MIN); assert.equal(runs(r.calls).length, 0); assert.equal(r.ka.status().stopWhy, "nobody");
  r.ka.retire();
});
test("프로바이더 경로: 최종 메시지를 그대로 넘기고 출력 제한 알림을 보낸다", async () => {
  globalThis.__duskProviderUsage = [];
  const r = rig({ plugin: true }); r.ka.setCfg({ on: true, every: 4 });
  const fin = [{ role: "system", content: "S" }, { role: "user", content: "hi" }];
  r.ka.noteSent({ key: r.key, sentAt: r.now() }); r.ka.noteFinal(fin);
  await r.advance(4 * MIN);
  const run = runs(r.calls)[0].run; assert.deepEqual(run.messages, fin); assert.equal(run.allowPlugins, true);
  const posts = r.calls.filter((x) => x.channel).map((x) => x.channel);
  assert.deepEqual(posts.map((p) => p[0]).sort(), ["*", "Cupcake_Provider_Manager", "maru-provider-hub", "provider-manager"], "자기 자신은 빼고");
  assert.ok(posts.every((p) => p[1] === "dusk-keepalive" && p[2].type === "ping" && p[2].maxTokens === 10));
  assert.equal(r.ka.status().last.verdict, "hit"); assert.equal(r.ka.status().route, "plugin");
  r.ka.retire(); globalThis.__duskProviderUsage = [];
});
test("핑 출력이 크게 나오면(출력 제한이 안 걸림) 쉬는 동안 세 번까지만", async () => {
  globalThis.__duskProviderUsage = [];
  const fin = [{ role: "user", content: "hi" }];
  const r = rig({ plugin: true, out: 4000 }); r.ka.setCfg({ on: true, every: 4, idle: 60 });
  r.ka.noteSent({ key: r.key, sentAt: r.now() }); r.ka.noteFinal(fin);
  await r.advance(40 * MIN);
  assert.equal(runs(r.calls).length, COSTLY_PINGS, "세 번 보내고 멈춤"); assert.equal(r.ka.status().stopWhy, "costly");
  assert.equal(r.ka.status().costly, 3); assert.equal(r.ka.status().last.costly, true);
  assert.equal(keepAliveWhy("costly"), "출력 제한이 안 걸려 세 번 보내고 멈춤"); assert.ok(4000 > PING_OUT_MAX);
  r.ka.noteSent({ key: r.key, sentAt: r.now() }); r.ka.noteFinal(fin); await r.advance(4 * MIN);
  assert.equal(runs(r.calls).length, 4, "실제 메시지가 나가면 다시 센다");
  assert.ok(r.calls.filter((x) => x.channel).every((x) => x.channel[2].thinking === "least"), "프로바이더에 추론 최소 알림");
  assert.match(keepAliveLine({ on: true, last: { at: r.now(), verdict: "hit", costly: true, input: 1, out: 4000 } }), /출력 과다/);
  r.ka.retire(); globalThis.__duskProviderUsage = [];
});
test("화면 한 줄", () => {
  assert.equal(keepAliveLine({ on: false }), "꺼져 있어요.");
  assert.match(keepAliveLine({ on: true, stopWhy: "miss", why: "캐시가 안 맞아 멈춤" }), /캐시가 안 맞아 멈춤/);
  assert.match(keepAliveLine({ on: true, route: "plugin" }), /프로바이더/);
  assert.ok(pingTag("a").startsWith("[Dusk keepalive"));
});
test("OOM: 꺼져 있으면 최종 메시지를 붙잡지 않고, 멈추면 잡아 둔 것을 놓는다", async () => {
  globalThis.__duskProviderUsage = [];
  const r = rig({ plugin: true }); const big = [{ role: "user", content: "x".repeat(1000) }];
  r.ka.noteSent({ key: r.key, sentAt: r.now() }); r.ka.noteFinal(big);   // 꺼져 있음 → 안 잡음
  r.ka.setCfg({ on: true, every: 4 }); r.ka.noteSent({ key: r.key, sentAt: r.now() });
  await r.advance(4 * MIN); assert.equal(runs(r.calls).length, 0); assert.equal(r.ka.status().stopWhy, "nobody");
  r.ka.noteSent({ key: r.key, sentAt: r.now() }); r.ka.noteFinal(big); r.ka.setCfg({ on: false }); r.ka.setCfg({ on: true, every: 4 });   // 끄면 놓는다
  await r.advance(4 * MIN); assert.equal(runs(r.calls).length, 0, "끈 사이 놓은 메시지로 보내지 않음");
  r.ka.retire(); globalThis.__duskProviderUsage = [];
});

test("표시 글만 나간 핑(본문 못 바꿈)도 기록에서 빠진다", () => {
  globalThis.__duskPingBodies = [];
  const real = { body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "[Dusk Memory] 본 요청" }] }] }) };
  const bare = { body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: `${pingTag("abc-1")} 짧게 답해 주세요.` }] }] }) };
  assert.equal(isPingLog(bare), true); assert.deepEqual(dropPingLogs([real, bare]), [real]);
  assert.equal(dropPingLogs(null), null);
});
test("핑이 나가는 사이 실제 메시지가 나가면 그 핑 결과는 버리고 계속 돈다", async () => {
  globalThis.__duskPingBodies = [];
  let r, mode = "noswap";
  r = rig({ onRun: async () => {
    // 핑이 나가기 직전에 실제 메시지가 나감 → 잡아 둔 본문이 비어 바꾸지 못하거나, 생성 중지로 함께 끊긴다
    r.ka.noteSent({ key: r.key, sentAt: r.now(), needle: "새 말" });
    if (mode === "stop") { const e = new Error("stopped"); e.duskStopped = true; throw e; }
  } });
  r.ka.setCfg({ on: true, every: 4, idle: 30 }); await r.send();
  await r.advance(4 * MIN); assert.equal(runs(r.calls).length, 1);
  let s = r.ka.status(); assert.equal(s.stopWhy, "", "멈추지 않음"); assert.equal(s.n, 1); assert.equal(s.last, null, "결과는 세지 않음"); assert.ok(s.nextAt, "다음 핑이 잡혀 있음");
  mode = "stop"; await r.send();   // 그 실제 메시지의 본문은 평소처럼 잡힌다(멈추지 않았으니 놓지 않음)
  await r.advance(4 * MIN); assert.equal(runs(r.calls).length, 2); assert.equal(r.ka.status().stopWhy, "", "생성 중지에 함께 끊겨도 멈추지 않음");
  r.ka.retire(); globalThis.__duskPingBodies = [];
});

import { patchBody as __pb } from "../src/engine/keepalive.js";
test("신고 #298: OpenRouter(OpenAI 형식) 본문도 출력 한도 10·추론 최소로 바꾸고 앞부분은 그대로", () => {
  const body = JSON.stringify({ model: "google/gemini-4-carbon", messages: [{ role: "system", content: "s" }, { role: "user", content: "u" }], max_tokens: 8000, reasoning: { effort: "high", max_tokens: 4000 }, provider: { order: ["Google"] } });
  const o = JSON.parse(__pb(body, 10));
  assert.equal(o.max_tokens, 10); assert.equal(o.reasoning.effort, "low"); assert.equal(o.reasoning.max_tokens, 128);
  assert.deepEqual(o.messages, JSON.parse(body).messages); assert.deepEqual(o.provider, { order: ["Google"] });
  assert.equal(JSON.parse(__pb(JSON.stringify({ messages: [], max_completion_tokens: 900 }), 10)).max_completion_tokens, 10);
  assert.equal(__pb("글", 10), null);
});
