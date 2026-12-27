// 12-18 캐시 유지 핑(사용자 요청): 쉬는 동안 정한 분마다 직전 요청을 출력 짧게 다시 보내 Gemini 캐시를 살려 둔다
import test from "node:test";
import assert from "node:assert/strict";
import { keepAliveCfg, nextAction, patchBody, PING_OUT_MAX, COSTLY_REST, usageFromMeta, usageFromLogs, judgePing, notePingBody, isPingLog, dropPingLogs, pingTag, keepAliveLine } from "../src/engine/keepalive.js";
import { keepAliveSay } from "../src/ui/moonui/cachefeed.js";
import { createKeepAlive, keepAliveWhy, readPingUsage, KA_KEY, PLUGIN_CAP, slept, cold, SLIP_MS } from "../src/data/keepalive.js";
import { noteUsage } from "../src/engine/providerusage.js";

const MIN = 60e3;
test("설정: 기본 꺼짐, 분 값은 범위 안으로", () => {
  assert.deepEqual(keepAliveCfg(undefined), { on: false, every: 3, idle: 30, maxOut: 10 });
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
test("핑 본문: 추론 설정은 절대 바꾸지 않는다(바꾸면 앞부분이 달라져 본 대화 캐시를 못 살린다)", () => {
  for (const [k, tk, v] of [["generationConfig", "thinkingConfig", { thinkingLevel: "high", includeThoughts: true }], ["generation_config", "thinking_config", { thinking_budget: 24576 }], ["generationConfig", "thinkingConfig", { thinkingBudget: -1 }]]) {
    const body = { contents: [], [k]: { maxOutputTokens: 8000, temperature: 1, [tk]: v } }, out = JSON.parse(patchBody(JSON.stringify(body), 10));
    assert.deepEqual(out, { ...body, [k]: { ...body[k], maxOutputTokens: 10 } }, "출력 한도 말고는 모두 그대로");
  }
});
test("핑 본문: 모델 이름이 아니라 모양으로 한도 칸을 고른다(messages · input · contents), 흘려 받기 표시는 뗀다", () => {
  const chat = JSON.parse(patchBody(JSON.stringify({ model: "아무-새-모델", messages: [{ role: "user", content: "u" }], max_tokens: 8000, reasoning_effort: "high", stream: true, stream_options: { include_usage: true } }), 10));
  assert.deepEqual(chat, { model: "아무-새-모델", messages: [{ role: "user", content: "u" }], max_tokens: 10, reasoning_effort: "high" });
  const res = JSON.parse(patchBody({ model: "m", input: [{ role: "user", content: "u" }], max_output_tokens: 8000, reasoning: { effort: "high" } }, 10));
  assert.equal(res.max_output_tokens, 16, "Responses API는 16이 최소"); assert.deepEqual(res.reasoning, { effort: "high" });
  assert.equal(patchBody({ messages: [], max_tokens: 9000, thinking: { type: "enabled", budget_tokens: 4000 } }, 10), null, "고정 추론 예산이 있으면 한도를 걸 수 없어 안 보낸다");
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
function rig({ plugin = false, cached = 97000, busy = false, mainBody, onRun, out = 7, openai = false, noWrite = false, result = { type: "success", result: "네" }, mute = false } = {}) {
  let t = 1e12; const q = []; const calls = []; let icb = null;
  const timers = { setTimeout: (f, ms) => { const o = { at: t + ms, f }; q.push(o); return o; }, clearTimeout: (o) => { const i = q.indexOf(o); if (i >= 0) q.splice(i, 1); } };
  const advance = async (ms) => { const end = t + ms; for (;;) { q.sort((a, b) => a.at - b.at); const o = q[0]; if (!o || o.at > end) break; q.shift(); t = Math.max(t, o.at); o.f(); for (let i = 0; i < 20; i++) await Promise.resolve(); } t = end; for (let i = 0; i < 20; i++) await Promise.resolve(); };
  const doze = async (ms) => { t += ms; await advance(1000); };   // 기기가 쉼: 시계만 가고 타이머는 멈춰 있다가, 깨어나면 밀린 것이 돈다
  const ch = { chaId: "c1", chats: [{ id: "chat1", message: [{ role: "user", data: "hi", isStreaming: busy }] }] };
  const db = { maxResponse: 8000 }, store = new Map(), logs = [];
  const api = {
    getDatabase: async (keys) => Object.fromEntries((keys ?? []).map((k) => [k, db[k]])), setDatabaseLite: async (o) => { if (noWrite) return; calls.push({ write: o.maxResponse }); Object.assign(db, o); },
    pluginStorage: { getItem: async (k) => store.get(k) ?? null, setItem: async (k, v) => { store.set(k, v); } }, getFetchLogs: async () => logs,
    registerBodyIntercepter: async (cb) => { icb = cb; return { id: "h1" }; }, unregisterBodyIntercepter: async () => { icb = null; },
    getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => ch,
    postPluginChannelMessage: async (...a) => { calls.push({ channel: a }); },
    runLLMModel: async (o) => {
      const cap = db.maxResponse; calls.push({ run: o, cap }); globalThis.__duskLLMSent?.(o.duskRaw); if (onRun) await onRun(o);   // 리스는 부르는 즉시 최대 응답을 읽는다
      if (openai) {   // 리스 OpenAI 형식(한 번에 받는 요청): 본문을 객체로 넘기고, 사용량은 요청 기록에만 남는다
        const b0 = { model: "새-모델", messages: o.messages, max_tokens: cap }, b = icb?.(b0, "openai_basic") || b0; calls.push({ body: b });
        logs.unshift({ body: b, timestamp: t, response: JSON.stringify({ usage: { prompt_tokens: 100000, completion_tokens: out, prompt_tokens_details: { cached_tokens: cached } } }) }); return result; }
      if (plugin) { if (mute) return result; noteUsage({ sender: "yumi", requestId: `r${calls.length}`, step: 1, attempt: 0, startedAt: t, endedAt: t + 1, mode: "model", ok: true, input: 100000, cached, out }); return result; }
      const sent = icb ? icb(JSON.stringify({ contents: [{ role: "user", parts: [{ text: o.messages[0].content }] }] }), "gemini_base") : null;
      calls.push({ body: sent }); if (icb) icb({ usageMetadata: { promptTokenCount: 100000, cachedContentTokenCount: cached, candidatesTokenCount: 6 } }, "meta_gemini");
      return { type: "success", result: "네" };
    }
  };
  const ka = createKeepAlive(api, { now: () => t, timers, viaPlugin: () => plugin });
  const key = "c1|chat1";
  const send = async () => { ka.noteSent({ key, sentAt: t, needle: "내 \"마지막\" 말\n둘째 줄" }); await Promise.resolve(); await Promise.resolve();
    icb?.(mainBody ?? JSON.stringify({ contents: [{ role: "user", parts: [{ text: "앞 내용 내 \"마지막\" 말\n둘째 줄" }] }], generation_config: { maxOutputTokens: 8000 } }), "gemini_base_stream"); };
  return { ka, calls, advance, doze, send, now: () => t, ch, key, api, db, store, logs, timers };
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
  assert.ok(posts.every((p) => p[1] === "dusk-keepalive" && p[2].type === "ping" && p[2].maxTokens === PLUGIN_CAP && !("thinking" in p[2])));
  assert.equal(r.ka.status().last.verdict, "hit"); assert.equal(r.ka.status().route, "plugin");
  r.ka.retire(); globalThis.__duskProviderUsage = [];
});
test("프로바이더 경로: 부르는 순간만 리스 '최대 응답'을 낮춰 한도를 걸고, 바로 되돌린다", async () => {
  globalThis.__duskProviderUsage = [];
  const r = rig({ plugin: true }); r.ka.setCfg({ on: true, every: 4 });
  r.ka.noteSent({ key: r.key, sentAt: r.now() }); r.ka.noteFinal([{ role: "user", content: "hi" }]); await r.advance(4 * MIN);
  assert.equal(runs(r.calls)[0].cap, PLUGIN_CAP, "프로바이더가 받는 최대 출력"); assert.equal(r.db.maxResponse, 8000, "원래 값으로");
  assert.deepEqual(r.calls.filter((x) => "write" in x).map((x) => x.write), [PLUGIN_CAP, 8000]); assert.equal(JSON.parse(r.store.get(KA_KEY)).cap, null, "되돌렸다는 표시");
  r.ka.retire(); globalThis.__duskProviderUsage = [];
});
test("프로바이더 경로: 낮추지 못하면(권한 없음) 핑을 보내지 않는다", async () => {
  const r = rig({ plugin: true, noWrite: true }); r.ka.setCfg({ on: true, every: 4 });
  r.ka.noteSent({ key: r.key, sentAt: r.now() }); r.ka.noteFinal([{ role: "user", content: "hi" }]); await r.advance(4 * MIN);
  assert.equal(runs(r.calls).length, 0); assert.equal(r.ka.status().stopWhy, "nocap"); assert.equal(r.db.maxResponse, 8000); r.ka.retire();
});
test("낮춘 채 앱이 꺼졌으면 다음에 켤 때 되돌리고, 그사이 사용자가 바꾼 값은 두고, 진짜 메시지가 나가면 바로 되돌린다", async () => {
  const wait = async () => { for (let i = 0; i < 60; i++) await Promise.resolve(); };
  for (const [now, want] of [[PLUGIN_CAP, 8000], [3000, 3000]]) {
    const r = rig({ plugin: true }); r.ka.retire(); r.db.maxResponse = now; r.store.set(KA_KEY, JSON.stringify({ cap: { v: 8000, at: 1 } }));
    const k2 = createKeepAlive(r.api, { now: r.now, timers: r.timers, viaPlugin: () => true }); await wait();
    assert.equal(r.db.maxResponse, want); assert.equal(JSON.parse(r.store.get(KA_KEY)).cap, null); k2.retire();
  }
  // 낮춘 사이에 진짜 메시지: noteSent(요청 훅)가 끝나고 리스가 값을 읽기 전에 돌아와 있어야 한다
  globalThis.__duskProviderUsage = []; let seen = null, r; 
  r = rig({ plugin: true }); const set = r.api.setDatabaseLite; let once = true;
  r.api.setDatabaseLite = async (o) => { await set(o); if (once && o.maxResponse === PLUGIN_CAP) { once = false; r.ka.noteSent({ key: r.key, sentAt: r.now() }); await r.ka.settle(); seen = r.db.maxResponse; } };
  r.ka.setCfg({ on: true, every: 4 }); r.ka.noteSent({ key: r.key, sentAt: r.now() }); r.ka.noteFinal([{ role: "user", content: "hi" }]); await r.advance(4 * MIN); await wait();
  assert.equal(seen, 8000, "진짜 메시지가 짧게 잘리지 않는다"); assert.equal(runs(r.calls).length, 0, "그 핑은 안 보냄"); r.ka.retire(); globalThis.__duskProviderUsage = [];
});
test("OpenAI 형식: 본문이 객체로 와도 본 요청으로 바꾸고 한도를 건다. 사용량은 요청 기록에서 읽는다(4천 토큰 핑의 원인)", async () => {
  globalThis.__duskPingBodies = [];
  const main = { model: "새-모델", messages: [{ role: "system", content: "S" }, { role: "user", content: "앞 내용 내 \"마지막\" 말\n둘째 줄" }], max_tokens: 8000, reasoning_effort: "high" };
  for (const body of [main, JSON.stringify({ ...main, stream: true })]) {   // 본 요청이 한 번에 받기(객체)든 흘려 받기(글자)든
    // 출력이 한도에서 끊겨 글이 없으면 리스는 실패로 돌려준다 → 사용량이 있으니 나간 핑이다
    const r = rig({ openai: true, mainBody: body, result: { type: "fail", result: "Incomplete response" } }); r.ka.setCfg({ on: true, every: 4 }); await r.send(); await r.advance(4 * MIN);
    const sent = r.calls.find((x) => "body" in x).body; assert.equal(typeof sent, "object", "받은 모양 그대로 돌려준다");
    assert.deepEqual(sent, { ...main, max_tokens: 10 }); const st = r.ka.status(); assert.equal(st.last.verdict, "hit"); assert.deepEqual([st.last.input, st.last.cached, st.last.out], [100000, 97000, 7]);
    assert.equal(isPingLog(r.logs[0]), true, "캐시 상자가 핑을 턴 값으로 읽지 않는다"); r.ka.retire(); globalThis.__duskPingBodies = [];
  }
});
test("한도가 안 걸리는 연결은 한 번 만에 멈추고, 메시지를 또 보내도 6시간 쉰다(다시 켜도). 껐다 켜면 다시 해 본다", async () => {
  globalThis.__duskProviderUsage = []; const fin = [{ role: "user", content: "hi" }], go = async (r, k = r.ka) => { k.noteSent({ key: r.key, sentAt: r.now() }); k.noteFinal(fin); await r.advance(20 * MIN); };
  const r = rig({ plugin: true, out: 4000 }); r.ka.setCfg({ on: true, every: 4, idle: 60 }); await go(r);
  assert.equal(runs(r.calls).length, 1); assert.equal(r.ka.status().stopWhy, "costly"); assert.equal(r.ka.status().last.costly, true); assert.ok(4000 > PING_OUT_MAX);
  await go(r); assert.equal(runs(r.calls).length, 1, "다음 메시지 뒤에도 안 보냄"); assert.equal(r.ka.status().stopWhy, "rest");
  r.ka.retire(); const k2 = createKeepAlive(r.api, { now: r.now, timers: r.timers, viaPlugin: () => true }); k2.setCfg({ on: true, every: 4, idle: 60 }); await go(r, k2); assert.equal(runs(r.calls).length, 1, "앱을 다시 켜도");
  r.ch.chats[0].message.push({ role: "char", data: "x", generationInfo: { model: "다른 모델" } }); await go(r, k2); assert.equal(runs(r.calls).length, 2, "모델을 바꾸면 다른 연결"); r.ch.chats[0].message.pop();
  k2.setCfg({ on: false }); k2.setCfg({ on: true, every: 4, idle: 60 }); await go(r, k2); assert.equal(runs(r.calls).length, 3, "껐다 켜면 다시");
  await r.advance(COSTLY_REST); await go(r, k2); assert.equal(runs(r.calls).length, 4, "6시간 뒤 다시");
  assert.match(keepAliveLine({ on: true, last: { at: r.now(), verdict: "hit", costly: true, input: 1, out: 4000 } }), /출력 과다/);
  k2.retire(); globalThis.__duskProviderUsage = [];
});
test("핑이 두 번 이어 안 맞으면 그 연결은 쉰다(매 턴 입력 값을 다시 내지 않게)", async () => {
  const r = rig({ cached: 0 }); r.ka.setCfg({ on: true, every: 4 });
  for (const [n, why] of [[1, "miss"], [2, "miss"], [2, "rest"], [2, "rest"]]) { await r.send(); await r.advance(20 * MIN); assert.equal(runs(r.calls).length, n); assert.equal(r.ka.status().stopWhy, why); }
  r.ka.retire(); globalThis.__duskPingBodies = [];
});
test("알림이 없는 프로바이더: 요청 기록에 답이 남으면 거기서 읽는다", async () => {
  globalThis.__duskProviderUsage = []; globalThis.__duskPingBodies = []; let r;
  r = rig({ plugin: true, mute: true, onRun: async () => { r.logs.unshift({ timestamp: r.now(), body: JSON.stringify({ messages: [{ role: "user", content: "hi" }], max_tokens: PLUGIN_CAP }), response: '{"usage":{"prompt_tokens":50000,"completion_tokens":16,"prompt_tokens_details":{"cached_tokens":48000}}}' }); } });
  r.ka.setCfg({ on: true, every: 4 }); r.ka.noteSent({ key: r.key, sentAt: r.now() }); r.ka.noteFinal([{ role: "user", content: "hi" }]); await r.advance(4 * MIN + 5000);
  assert.deepEqual([r.ka.status().last.verdict, r.ka.status().last.out], ["hit", 16]); r.ka.retire(); globalThis.__duskPingBodies = [];
  assert.deepEqual(readPingUsage('{"usageMetadata":{"promptTokenCount":10,"thoughtsTokenCount":3900,"candidatesTokenCount":100}}'), { input: 10, cached: 0, output: 4000 });
  assert.equal(readPingUsage('{"usage":{"prompt_tokens":10,"completion_tokens":1}}').cached, null, "캐시 칸이 없으면 모름"); assert.equal(usageFromLogs(null, 0, readPingUsage), null);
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
test("신고 #298: OpenRouter(OpenAI 형식) 본문도 출력 한도만 10으로 바꾸고 나머지는 그대로", () => {
  const body = JSON.stringify({ model: "google/gemini-4-carbon", messages: [{ role: "system", content: "s" }, { role: "user", content: "u" }], max_tokens: 8000, reasoning: { effort: "high", max_tokens: 4000 }, provider: { order: ["Google"] } });
  const o = JSON.parse(__pb(body, 10));
  assert.equal(o.max_tokens, 10); assert.deepEqual(o.reasoning, { effort: "high", max_tokens: 4000 });
  assert.deepEqual(o.messages, JSON.parse(body).messages); assert.deepEqual(o.provider, { order: ["Google"] });
  assert.equal(JSON.parse(__pb(JSON.stringify({ messages: [], max_completion_tokens: 900 }), 10)).max_completion_tokens, 10);
  assert.equal(__pb("글", 10), null);
});
test("신고 #363: 기기가 쉬다 깨어나 캐시가 식었으면 늦은 핑을 보내지 않고, 세지도 않는다 → 다음 메시지 뒤엔 다시 나간다", async () => {
  for (const plugin of [false, true]) {
    globalThis.__duskProviderUsage = []; globalThis.__duskPingBodies = []; const r = rig({ plugin }); r.ka.setCfg({ on: true, every: 2, idle: 30 });
    const go = async () => { await r.send(); r.ka.noteFinal([{ role: "user", content: "hi" }]); };
    for (let i = 0; i < 4; i++) { await go(); await r.doze(8 * MIN); assert.equal(runs(r.calls).length, 0, `${i + 1}번째 쉼`); assert.equal(r.ka.status().stopWhy, "late"); assert.equal(r.ka.status().restUntil, 0); }
    await go(); await r.advance(5 * MIN); assert.equal(runs(r.calls).length, 2, "화면을 켜 두면 정한 분마다"); assert.equal(r.ka.status().last.verdict, "hit"); r.ka.retire();
  }
  globalThis.__duskProviderUsage = []; globalThis.__duskPingBodies = [];
});
test("신고 #363: 조금 늦었을 뿐 캐시가 남아 있을 때는 보내고, 그래도 안 맞으면 연결 탓으로 세지 않는다", async () => {
  const r = rig(); r.ka.setCfg({ on: true, every: 2 }); await r.send(); await r.doze(4 * MIN); assert.equal(runs(r.calls).length, 1); assert.equal(r.ka.status().last.verdict, "hit"); r.ka.retire();
  const m = rig({ cached: 0 }); m.ka.setCfg({ on: true, every: 2 });
  for (let i = 1; i <= 3; i++) { await m.send(); await m.doze(4 * MIN); assert.equal(runs(m.calls).length, i, "쉬지 않고 매번 해 본다"); assert.equal(m.ka.status().stopWhy, "late"); assert.equal(m.ka.status().restUntil, 0); }
  m.ka.retire(); globalThis.__duskPingBodies = [];
  assert.equal(cold(0, { every: 2 }, 5 * MIN), false); assert.equal(cold(0, { every: 2 }, 5 * MIN + 1), true); assert.equal(cold(0, { every: 50 }, 51 * MIN), false, "간격을 길게 정했으면 그 간격을 따른다");
  assert.equal(slept(0, 1e9), false); assert.equal(slept(1000, 1000 + SLIP_MS), false); assert.equal(slept(1000, 1001 + SLIP_MS), true);
});
test("신고 #363: 예전에 까닭 없이 적어 둔 6시간 쉼은 풀고, 새로 적은 쉼은 지킨다", async () => {
  globalThis.__duskProviderUsage = []; const fin = [{ role: "user", content: "hi" }], cfg = { on: true, every: 2, idle: 30 };
  for (const [rv, n] of [[undefined, 1], [2, 0]]) {
    const r = rig({ plugin: true }); r.ka.retire(); r.store.set(KA_KEY, JSON.stringify({ rest: { "plugin|": r.now() + 5 * 60 * MIN }, rv }));
    const k = createKeepAlive(r.api, { now: r.now, timers: r.timers, viaPlugin: () => true }); k.setCfg(cfg); k.noteSent({ key: r.key, sentAt: r.now() }); k.noteFinal(fin); await r.advance(3 * MIN);
    assert.equal(runs(r.calls).length, n); assert.equal(k.status().stopWhy, n ? "" : "rest"); assert.equal(k.status().restUntil > 0, !n); k.retire();
  }
  globalThis.__duskProviderUsage = [];
});
test("신고 #363: 쉬는 연결이면 메시지를 막 보낸 뒤에도 쉬는 중이라고 알리고, 껐다 켜면 바로 풀린다", async () => {
  globalThis.__duskPingBodies = []; const r = rig({ cached: 0 }), cfg = { on: true, every: 2, idle: 30 }; r.ka.setCfg(cfg); for (let i = 0; i < 2; i++) { await r.send(); await r.advance(3 * MIN); }
  assert.match(keepAliveSay(r.ka.status()).t, /식어 있어서 멈췄어요.*까지 쉬어요\. 껐다 켜면/); assert.match(keepAliveLine(r.ka.status()), /까지 쉬어요\)\. 껐다 켜면/);
  await r.send(); assert.equal(r.ka.status().stopWhy, "rest"); assert.equal(keepAliveSay(r.ka.status()).ok, false); assert.equal(r.ka.status().nextAt, null);
  r.ka.setCfg({ ...cfg, on: false }); assert.equal(keepAliveSay(r.ka.status()), null); r.ka.setCfg(cfg); assert.deepEqual(keepAliveSay(r.ka.status()), { ok: false, t: "다음 메시지부터 지켜요." }, "켠 직후엔 나가지 않을 시각을 보이지 않는다");
  await r.send(); assert.equal(keepAliveSay(r.ka.status()).ok, true); await r.advance(3 * MIN); assert.equal(runs(r.calls).length, 3, "다시 해 본다"); r.ka.retire(); globalThis.__duskPingBodies = [];
});
test("신고 #363: 간격을 바꾸면 기다리던 핑도 그 간격으로 옮긴다", async () => {
  const r = rig(); r.ka.setCfg({ on: true, every: 10, idle: 30 }); await r.send(); await r.advance(1 * MIN); r.ka.setCfg({ on: true, every: 2, idle: 30 }); await r.advance(1.5 * MIN); assert.equal(runs(r.calls).length, 1); r.ka.retire(); globalThis.__duskPingBodies = [];
});
