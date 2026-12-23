// 12-22 프로바이더 끝단 확인: 본문 모양은 진짜 유미(1.22.0)가 가짜 서버로 보낸 것을 그대로 옮겼다
import test from "node:test";
import assert from "node:assert/strict";
import { probeKeys, probeLogs, probeState, probeLine, bodyText } from "../src/engine/reqprobe.js";
import { createGemTail } from "../src/data/gemtail.js";
import { createCacheView } from "../src/data/cacheview.js";
const MEM = "[Dusk Memory]\n세린은 부두 창고의 열쇠를 몰래 구해 왔다.\n도윤은 다친 손을 숨기고 있다.\n두 사람은 새벽에 만나기로 했다.";
const SENT = [{ role: "system", content: "너는 등대 사무소의 탐정 조수다. 말수는 적다." }, { role: "user", content: "어제 이야기" }, { role: "assistant", content: "네, 기억해요." }, { role: "system", content: MEM }, { role: "user", content: "안개가 언제 걷힐까" }];
const oa = (l = SENT, x = {}) => JSON.stringify({ model: "m", messages: l.map((m) => ({ role: m.role === "system" ? "user" : m.role, content: (m.role === "system" ? "system: " : "") + m.content })), stream: true, ...x });
const gem = JSON.stringify({ contents: [{ role: "user", parts: [{ text: `system: ${SENT[0].content}\n\n어제 이야기` }] }, { role: "model", parts: [{ text: "네, 기억해요." }] }, { role: "user", parts: [{ text: `system: ${MEM}\n\n안개가 언제 걷힐까` }] }] });
const cl = JSON.stringify({ messages: [{ role: "user", content: [{ type: "text", text: `system: ${SENT[0].content}\n\n어제 이야기` }] }, { role: "user", content: [{ type: "text", text: `system: ${MEM}\n\n안개가 언제 걷힐까` }] }] });
const U = JSON.stringify({ model: "real", choices: [], usage: { prompt_tokens: 1000, prompt_tokens_details: { cached_tokens: 900 } } });
const log = (body, o = {}) => ({ url: "http://x.test/v1/chat/completions", body, status: 200, response: U, timestamp: 1010, ...o });
const K = probeKeys(SENT), st = (l, o) => probeState(probeLogs(l, K, o));
test("세 형식 모두 기억이 갔는지 센다", () => {
  assert.equal(K.mem.length, 4);
  for (const b of [oa(), gem, cl]) { const r = probeLogs([log(b)], K); assert.deepEqual(r.mem, { need: 4, got: 4 }); assert.equal(probeState(r), "ok"); assert.deepEqual(r.usage, { input: 1000, cached: 900 }); }
});
test("프로바이더가 기억을 빼거나 줄이면 알아챈다", () => {
  assert.equal(st([log(oa(SENT.filter((m) => m.content !== MEM)))]), "lost");
  assert.equal(st([log(oa(SENT.map((m) => (m.content === MEM ? { ...m, content: MEM.split("\n").slice(0, 2).join("\n") } : m))))]), "part");
});
test("가려낼 수 없으면 모름: 보조 호출(지침 없음)·다른 말·잘린 본문·빈 기록·이전 시각", () => {
  assert.equal(st([log(oa([{ role: "system", content: "다음 대화를 요약하라. 아주 짧게." }, SENT[1], SENT[4]]))]), "unknown");
  assert.equal(st([log(oa([SENT[0], { role: "user", content: "다른 말" }]))]), "unknown");
  assert.equal(st([log(oa().slice(0, -30))]), "unknown"); assert.equal(st([]), "unknown"); assert.equal(st(null), "unknown");
  assert.equal(st([log(oa())], { since: 2000 }), "unknown"); assert.equal(probeLogs([log(oa())], probeKeys([])), null);
});
test("재시도면 마지막 요청으로 본다, 원본 리스(시각 없음·Streamed Fetch)는 본문만", () => {
  assert.equal(st([log(oa(), { timestamp: 1000, status: 500 }), log(oa(SENT.filter((m) => m.content !== MEM)), { timestamp: 1500 })]), "lost");
  const r = probeLogs([log(oa(), { timestamp: undefined, status: undefined, response: "Streamed Fetch" })], K); assert.equal(r.res, "hidden"); assert.equal(r.usage, null); assert.equal(probeState(r), "ok"); assert.equal(r.timed, false);
});
test("그림 데이터·{{user}} 줄은 셈에서 빠지고, 기억이 없던 턴은 nomem", () => {
  assert.ok(!bodyText({ a: "data:image/png;base64,AAAA", b: "글" }).includes("AAAA"));
  assert.equal(probeKeys([{ role: "system", content: "[Dusk Memory]\n{{user}}는 커피를 좋아한다고 했다\n세린은 열쇠를 구했다고 했다" }]).mem.length, 2);
  assert.equal(probeState(probeLogs([log(oa(SENT.filter((m) => m.content !== MEM)))], probeKeys(SENT.filter((m) => m.content !== MEM)))), "nomem");
  for (const s of ["ok", "part", "lost", "nomem", "unknown"]) assert.ok(probeLine({ s, need: 4, got: 2 }).length > 10);
});
// 엔진 + 상자까지
async function run({ drop = false, orig = false, none = false } = {}) {
  let logs = [], hook = {}, html = ""; const kv = new Map();
  const api = { getFetchLogs: async () => structuredClone(logs), requestPluginPermission: async () => true, getDatabase: async () => ({ plugins: [] }), pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { kv.set(k, v); } }, addRisuScriptHandler: async (k, f) => { hook[k] = f; }, removeRisuScriptHandler: async () => {} };
  const tail = createGemTail(api), view = createCacheView(api, { tail, quietMs: 3, retry: [0, 2, 2], ensureDoc: async () => ({ querySelector: async () => ({ setInnerHTML: async (x) => { html = x; }, addEventListener: async () => "1", removeEventListener: async () => {} }) }) });
  await view.start(); const chat = { message: [{ role: "char", data: "네, 기억해요.", generationInfo: { model: "[PM] oa-s" } }] };
  const out = await tail.apply(structuredClone(SENT), chat, "c");
  if (!none) logs = [log(oa(drop ? out.filter((m) => !m.content.includes("[Dusk Memory")) : out), { timestamp: orig ? undefined : Date.now(), ...(orig ? { status: undefined, response: "Streamed Fetch" } : {}) })];
  await hook.output("안개가 걷히고 등대 불빛이 부두를 길게 비췄다. 세린이 고개를 들었다."); await new Promise((r) => setTimeout(r, 80)); return html;
}
test("옵션 없는 프로바이더: 리스바드처럼 답이 남으면 토큰과 기억 전달을 상자에 보여 준다", async () => {
  const h = await run(); assert.match(h, /캐시 90% \(입력 1,000 중 900토큰\)/); assert.match(h, /넣은 기억이 AI에게 보낸 글에 들어 있어요/); assert.doesNotMatch(h, /덜 갔어요/);
  const d = await run({ drop: true }); assert.match(d, /기억이 덜 갔어요[\s\S]*찾지 못했어요/); assert.match(d, /캐시 90% \(입력 1,000 중 900토큰\)/, "기억이 빠져도 토큰은 읽는다");
});
test("원본 리스처럼 답이 안 남으면 토큰은 모름, 기억 전달은 확인. 아무것도 없으면 모름", async () => {
  const h = await run({ orig: true }); assert.match(h, /실제 토큰을 못 읽었어요/); assert.match(h, /들어 있어요/); assert.match(h, /답과 토큰 수를 기록에 남기지 않아요/);
  const x = await run({ none: true }); assert.match(x, /안 갔다는 뜻은 아니에요/); assert.doesNotMatch(x, /덜 갔어요/);
});
test("원본 리스 Gemini: 끝부분과 길이가 같은 다음 턴을 앞 턴 기록으로 보지 않는다, 진짜 같은 기록이면 모름", async () => {
  let logs = [], sent; const kv = new Map(), api = { getFetchLogs: async () => structuredClone(logs), requestPluginPermission: async () => true, getDatabase: async () => ({}), pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { kv.set(k, v); } } };
  const tail = createGemTail(api, { onSent: (x) => { sent = x; } }), chat = { message: [{ role: "char", data: "네", generationInfo: { model: "[PM] g" } }] };
  const go = async (say, write = true) => { const out = await tail.apply([...structuredClone(SENT.slice(0, 4)), { role: "user", content: say }], chat, "c");
    if (write) logs = [{ url: "http://x.test/v1beta/models/m:generateContent", response: "Streamed Fetch", body: JSON.stringify({ contents: out.map((m) => ({ role: "user", parts: [{ text: m.content }] })), safetySettings: Array(12).fill({ category: "HARM", threshold: "OFF" }) }) }, ...logs];
    assert.equal(await tail.read("c", sent.sentAt, sent.needle), null); await new Promise((r) => setTimeout(r, 3)); return probeState(await tail.probe("c", sent.sentAt)); };
  assert.equal(await go("안개가 언제 걷힐까 A"), "ok"); assert.equal(await go("안개가 언제 걷힐까 B"), "ok"); assert.equal(await go("안개가 언제 걷힐까 B", false), "unknown");
});
