import test from "node:test";
import assert from "node:assert/strict";
import { tailToUser, untail, readLogs, TAIL_MARK, tagged, LAYOUT } from "../src/engine/gemtail.js";
import { createGemTail } from "../src/data/gemtail.js";
import { insertBlock } from "../src/engine/memoryinject.js";
import { insertTime } from "../src/engine/storytime.js";

const S = (c) => ({ role: "system", content: c }), U = (c) => ({ role: "user", content: c }), A = (c) => ({ role: "assistant", content: c });
const MEM = "[Dusk Memory]\n기억", G = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:streamGenerateContent";
const req = (n = 3) => insertBlock([S("본문"), ...Array.from({ length: n }, (_, i) => [U(`U${i}`), A(`A${i}`)]).flat(), U("끝")], MEM, "end");
test("대화 뒤 Dusk 글만 같은 자리의 user로, 형식 지시 같은 남의 system은 그대로, 맨 앞 묶음·원본·다른 칸은 그대로", () => {
  const m = [S("a"), S("b"), U("1"), { ...A("2"), cachePoint: true }, S("[Affection Tag Line] 형식 지시"), U("3"), S(MEM)], before = JSON.stringify(m), out = tailToUser(m);
  assert.equal(JSON.stringify(m), before); assert.deepEqual(out.map((x) => x.role), ["system", "system", "user", "assistant", "system", "user", "user"]);
  assert.equal(out[4].content, "[Affection Tag Line] 형식 지시"); assert.equal(out[6].content, tagged("note", MEM)); assert.equal(out[3].cachePoint, true); assert.deepEqual(untail(out), m);
});
test("다음 턴과 앞부분이 이어진다(호스트가 system을 앞으로 모아도)", () => {
  const host = (m) => m.filter((x) => x.role === "system").map((x) => x.content).join("\n\n") + m.filter((x) => x.role !== "system").map((x) => x.role + x.content).join("");
  const a = host(tailToUser([S("본문"), U("U0"), S(MEM + "1")])), b = host(tailToUser([S("본문"), U("U0"), A("A0"), U("U1"), S(MEM + "2")]));
  assert.ok(b.startsWith(a.slice(0, a.indexOf(TAIL_MARK) - 4)));
});
test("다시 불려도 기억·이야기 시간이 겹치지 않는다", () => {
  const make = (m) => tailToUser(insertBlock(untail(insertTime(m, null)), MEM, "end"));
  const one = make([S("본문"), U("U0"), A("A0"), U("U1")]), two = make(one); const n = (l, t) => l.filter((x) => x.content.includes(t)).length;
  assert.equal(n(two, "[Dusk Memory]"), 1); assert.equal(n(two, "Now:"), 1); assert.equal(n(two, "U1"), 1);
});
test("기록 판정: 기억이 든 가장 새 요청의 주소만 본다", () => {
  const L = (o) => ({ url: G, body: `{"contents":"[Dusk Memory] x"}`, response: "", timestamp: 100, ...o });
  assert.equal(readLogs([L()], 50).gemini, true); assert.equal(readLogs([L()], 200), null); assert.equal(readLogs([L({ body: "분석" })], 0), null); assert.equal(readLogs(null), null);
  for (const url of ["https://api.anthropic.com/v1/messages", "https://aiplatform.googleapis.com/v1/projects/p/locations/global/publishers/anthropic/models/claude-x:streamRawPredict", G.replace("gemini-3.8-flash", "gemma-4"), "https://openrouter.ai/api/v1/chat/completions", "https://x.com/v1beta/models/gemini-3.8-flash:countTokens"]) assert.equal(readLogs([L({ url })], 0).gemini, false, url);
  assert.equal(readLogs([L({ url: "https://us-central1-aiplatform.googleapis.com/v1/projects/p/locations/us-central1/publishers/google/models/gemini-3.1-pro:generateContent" })], 0).gemini, true);
  assert.equal(readLogs([L({ url: "https://my-proxy.example/v1beta/models/gemini-3.8-flash:streamGenerateContent" })], 0).gemini, true, "개인 프록시");
  assert.equal(readLogs([L(), L({ timestamp: 200, url: "https://api.anthropic.com/v1/messages" })], 0).gemini, false, "모델을 바꾸면 새것을 따른다");
  const u = readLogs([L({ response: 'data: {"usageMetadata":{"promptTokenCount":900,"cachedContentTokenCount":600}}' })], 0); assert.equal(u.cached, 600); assert.equal(u.input, 900);
});
function host({ grant = true, url = G, logs = true, bard = true } = {}) {
  const h = { t: 1e6, asks: 0, reads: 0, url, sent: [] };
  h.api = { ...(bard ? { bardWiki: { getDocuments() {} } } : {}), requestPluginPermission: async (p) => { assert.equal(p, "fetchLogs"); h.asks++; return typeof grant === "function" ? grant() : grant; }, ...(logs ? { getFetchLogs: async () => { h.reads++; return h.sent.slice(); } } : {}) };
  h.g = createGemTail(h.api, { now: () => h.t });
  h.turn = async (chat = {}, key = "c") => { const out = await h.g.apply(req(), chat, key); h.sent.unshift({ url: h.url, body: JSON.stringify(out), response: '{"promptTokenCount":100,"cachedContentTokenCount":80}', timestamp: h.t + 10 }); h.t += 60e3; await new Promise((r) => setTimeout(r, 1)); return out.at(-1).role; };
  return h;
}
test("Gemini면 두 번째 요청부터 자동, 권한은 한 번만, 실제 캐시 토큰을 기록", async () => {
  const h = host(); for (let i = 0; i < 5; i++) assert.equal(await h.turn(), "user");   // 12-10 #147: 판정 없이 첫 요청부터
  assert.equal(h.asks, 1); { const r = await h.g.read("c", h.t - 60e3); assert.deepEqual([r.gemini, r.cached, r.input, r.diff], [true, 80, 100, null]); } assert.ok(h.reads <= 3, `읽기 ${h.reads}`);
});
test("12-10 #147: 토글이 켜져 있으면 모델 판정 없이 Claude·다른 채팅·모델을 바꿔도 맞춘다", async () => {
  const h = host({ url: "https://api.anthropic.com/v1/messages" }); for (let i = 0; i < 3; i++) assert.equal(await h.turn(), "user");
  const g = host(); await g.turn(); assert.equal(await g.turn(), "user"); assert.equal(await g.turn({}, "다른 채팅"), "user");
  const s = host(); await s.turn(); s.url = "https://api.anthropic.com/v1/messages"; let last; for (let i = 0; i < 9; i++) last = await s.turn(); assert.equal(last, "user");
});
test("거절·기능 없음·리스 기존 연결·오류여도 토글대로 맞춘다", async () => {
  const no = host({ grant: false }); for (let i = 0; i < 3; i++) assert.equal(await no.turn(), "user"); assert.equal(no.asks, 1); assert.equal(no.reads, 0);
  const none = host({ logs: false }); await none.turn(); assert.equal(await none.turn(), "user"); assert.equal(none.asks, 0);
  const classic = host({ bard: false }); await classic.turn(); assert.equal(await classic.turn(), "user", "일반 연결도 맞춘다(12-01)"); assert.equal(classic.asks, 1);
  const preset = host({ bard: false }); await preset.turn({ useModelPreset: true }); assert.equal(await preset.turn({ useModelPreset: true }), "user");
  const bad = host(); bad.api.getFetchLogs = async () => { throw new Error("x"); }; await bad.turn(); assert.equal(await bad.turn(), "user");
});
test("권한 창이 열려 있거나 기록이 늦어도 요청을 오래 막지 않는다", async () => {
  const h = host({ grant: () => new Promise(() => {}) }); assert.equal(await h.turn(), "user"); assert.equal(await h.turn(), "user");
  const slow = host(); await slow.turn(); slow.api.getFetchLogs = () => new Promise(() => {}); const t0 = Date.now(); assert.equal(await slow.turn(), "user"); assert.ok(Date.now() - t0 < 2500);
  const t1 = Date.now(); for (let i = 0; i < 4; i++) await slow.turn(); assert.ok(Date.now() - t1 < 500, "한 번 늦으면 다음부터는 기다리지 않는다");
});
import { createMemoryInjector } from "../src/data/memoryinject.js";
import { createMemoryStore } from "../src/data/memorystore.js";
test("주입기: 첫 요청부터 기억이 맨 뒤 user 글로, 저장 데이터는 그대로, 다시 불려도 기억은 하나", async () => {
  const msgs = []; for (let i = 0; i < 40; i++) msgs.push({ role: i % 2 ? "char" : "user", data: `별일 없는 이야기 ${i}번째` }); msgs.push({ role: "user", data: "이야기 4번째 뭐였지?" });
  const m = new Map(), chat = { id: "t", message: msgs }, before = JSON.stringify(chat); let sent = [];
  const api = { bardWiki: { getDocuments() {} }, requestPluginPermission: async () => true, getFetchLogs: async () => sent, getDatabase: async () => ({}), pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } }, getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => ({ chaId: "c", name: "봇" }), getChatFromIndex: async () => chat };
  const store = createMemoryStore(api); await store.updateFolder("c", "t", (f) => { f.cursor = { at: 39 }; f.scenes.push({ id: "s", at: 2, sum: "장면", facts: [], who: [], when: "2023-05-01" }); });
  const inj = createMemoryInjector(api, { store, log: () => {} }), base = [S("본문"), ...msgs.map((x) => (x.role === "user" ? U(x.data) : A(x.data)))];
  const one = await inj.beforeRequest(base, "model"); assert.equal(one.at(-1).role, "user"); assert.ok(one.at(-1).content.includes("[Dusk Memory"), "12-10 #147: 첫 요청부터 맞춤");
  sent = [{ url: G, body: JSON.stringify(one), response: "", timestamp: Date.now() }]; await new Promise((r) => setTimeout(r, 5));
  const two = await inj.beforeRequest(base, "model"); assert.equal(two.at(-1).role, "user"); assert.equal(two.at(-1).content, one.at(-1).content); assert.ok(two.at(-1).content.endsWith(LAYOUT));
  const again = await inj.beforeRequest(two, "model"); assert.equal(again.filter((x) => x.content.includes("[Dusk Memory")).length, 1); assert.equal(again.length, two.length);
  assert.equal(JSON.stringify(chat), before); assert.equal((await inj.beforeRequest(base, "submodel")), base);
});
test("기억이 아직 없는 새 채팅: 요청은 그대로, 권한을 묻고 캐시 값은 읽는다(뒤의 분석 호출과 섞이지 않음)", async () => {
  const m = new Map(), chat = { id: "t", message: [{ role: "user", data: "첫 말이에요" }] }; let asks = 0, logs = [], got = null;
  const api = { bardWiki: { getDocuments() {} }, requestPluginPermission: async () => { asks++; return true; }, getFetchLogs: async () => logs, getDatabase: async () => ({}), pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } }, getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => ({ chaId: "c", name: "봇" }), getChatFromIndex: async () => chat };
  const inj = createMemoryInjector(api, { store: createMemoryStore(api), log: () => {} }); inj.gemTail.setOnSent((x) => { got = x; });
  const req = [S("형식"), U('그는 "첫 말이에요"라고\n했다'), S("[Affection Tag Line] 지시")];
  assert.equal(await inj.beforeRequest(req, "model"), req, "요청 사본을 바꾸지 않는다"); await new Promise((r) => setTimeout(r, 5)); assert.equal(asks, 1);
  const body = JSON.stringify({ contents: req }); logs = [{ url: G, body, response: '{"promptTokenCount":9,"cachedContentTokenCount":1}', timestamp: got.sentAt + 9000 }, { url: G, body, response: '{"promptTokenCount":5000,"cachedContentTokenCount":4100}', timestamp: got.sentAt + 1 }];
  { const r = await inj.gemTail.read(got.key, got.sentAt, got.needle); assert.deepEqual([r.gemini, r.input, r.cached, r.diff], [true, 5000, 4100, null]); assert.equal(r.info.model, "gemini-3.8-flash"); assert.equal(r.info.seen, 2); }
  const third = await inj.beforeRequest(req, "model"); assert.deepEqual(third.filter((x) => x.content !== LAYOUT), req, "Gemini로 확인된 뒤엔 목차만 더한다(턴마다 모양 같게)"); assert.equal(got.n, 2);
});
import { moveWiki, fitGemini, addLayout } from "../src/engine/gemtail.js";
import { replaceWikiMarker } from "../src/engine/pot/wiki-retrieval.js";
const W = (n) => `<!-- RISUPOT_WIKI_REFERENCE_START -->\n위키 ${n}\n<!-- RISUPOT_WIKI_REFERENCE_END -->\n<!-- RISUPOT_DIRECTOR_NOTE_START -->노트 ${n}<!-- RISUPOT_DIRECTOR_NOTE_END -->`;
const hist = (n) => [S("본문"), S("고정 로어"), ...Array.from({ length: n - 1 }, (_, i) => [U(`U${i + 1}`), A(`A${i + 1}`)]).flat(), U(`U${n}`)];
const hoist = (m) => m.filter((x) => x.role === "system").map((x) => x.content).join("\n\n") + m.filter((x) => x.role !== "system").map((x) => `<${x.role}>${x.content}`).join("");
test("인물 위키는 마지막 유저 말 바로 앞으로, 글·나머지 순서·원본은 그대로", () => {
  const m = replaceWikiMarker(hist(3), W(1)), before = JSON.stringify(m), out = moveWiki(m);
  assert.equal(JSON.stringify(m), before); assert.equal(out.length, m.length); assert.equal(out.at(-1).content, "U3"); assert.equal(out.at(-2).content, tagged("ref", W(1))); assert.equal(out.at(-2).role, "user");
  assert.deepEqual(out.filter((x) => !x.content.includes("RISUPOT")), hist(3)); const none = hist(3); assert.equal(moveWiki(none), none);
});
for (const [name, host] of [["모델 프리셋", hoist], ["기존 연결", (m) => m.map((x) => `<${x.role === "system" ? "user" : x.role}>${x.content}`).join("")]]) test(`위키가 매 턴 바뀌어도 지난 대화까지 앞부분이 같다: ${name}`, () => {
  const make = (n, f) => host(f(insertBlock(replaceWikiMarker(hist(n), W(n)), `[Dusk Memory]\n기억 ${n}`, "end"))), common = (a, b) => { let k = 0; while (k < a.length && a[k] === b[k]) k++; return b.slice(0, k); };
  assert.ok(common(make(5, fitGemini), make(6, fitGemini)).includes("A4")); assert.ok(!common(make(5, (x) => x), make(6, (x) => x)).includes("U1"));
});
test("실패 뒤 다시 불려도 위키·기억이 하나씩이고 빈 껍데기가 안 남는다(위키가 없어진 경우 포함)", () => {
  const make = (m, w) => fitGemini(insertBlock(untail(replaceWikiMarker(m, w)), MEM, "end")), one = make(hist(3), W(1)), two = make(one, W(1)), gone = make(one, "");
  assert.deepEqual(two, one); assert.ok(!gone.some((x) => x.content.includes("RISUPOT") || x.content.trim() === TAIL_MARK.trim())); assert.equal(gone.filter((x) => x.content.includes("[Dusk Memory")).length, 1); assert.equal(gone.filter((x) => x.content === "U3").length, 1);
});
test("기억이 없어도 위키를 옮긴다(12-10: Claude도 토글대로)", async () => {
  for (const [url, moved] of [[G, true], ["https://api.anthropic.com/v1/messages", true]]) {   // 12-10 #147: 판정 없이 토글만
    const h = host({ url }); let got = null; h.g.setOnSent((x) => { got = x; }); const m = replaceWikiMarker(hist(3), W(1));
    assert.notEqual(await h.g.track(m, {}, "c"), m); await new Promise((r) => setTimeout(r, 1));
    h.sent = [{ url, body: JSON.stringify(m), response: '{"promptTokenCount":10}', timestamp: h.t + 1 }]; await h.g.read("c", got.sentAt, got.needle); h.t += 6e4;
    assert.equal((await h.g.track(m, {}, "c")) === m, !moved, url);
  }
});
test("비교 시험용 스위치를 끄면 글을 전혀 바꾸지 않고 재기만 한다", async () => {
  const h = host(); let got = null; h.g.setOnSent((x) => { got = x; }); await h.turn(); assert.equal(await h.turn(), "user"); h.g.setFit(false); assert.equal(await h.turn(), "system"); assert.deepEqual([got.moved, got.forcedOff], [false, true]);
  const m = replaceWikiMarker(hist(3), W(1)); assert.equal(await h.g.track(m, {}, "c"), m); h.g.setFit(true); assert.equal(await h.turn(), "user"); assert.equal(got.forcedOff, false);
});
import { insertFairness } from "../src/engine/fairplay.js";
import { createLastHook, LAST } from "../src/data/lasthook.js";
import { createTurnInfo } from "../src/data/turninfo.js";
import { createReplacerWatch } from "../src/data/replacerorder.js";
test("맨 뒤 훅: 기억보다 나중에 켠 이야기 시간·주사위도 캐시에 맞춰진다", async () => {
  const h = host(), set = new Set(), msgs = [{ role: "user", data: "U" }]; let sent = [];
  const kv = new Map(), api = { ...h.api, getFetchLogs: async () => sent, getDatabase: async () => ({}), pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { kv.set(k, v); }, removeItem: async (k) => { kv.delete(k); } }, getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => ({ chaId: "c", name: "봇" }), getChatFromIndex: async () => ({ id: "t", message: msgs }), addRisuReplacer: async (t, f) => { set.add(f); }, removeRisuReplacer: async (t, f) => { set.delete(f); } };
  for (let i = 0; i < 40; i++) msgs.unshift({ role: i % 2 ? "user" : "char", data: `별일 없는 이야기 ${i}번째` });
  const store = createMemoryStore(api); await store.updateFolder("c", "t", (f) => { f.cursor = { at: 39 }; f.scenes.push({ id: "s", at: 2, sum: "장면", facts: [], who: [], when: "2023-05-01" }); });
  const inj = createMemoryInjector(api, { store, log: () => {} }), last = createLastHook(api, (m, t) => inj.finalRequest(m, t), { delays: [] }); await inj.start(); await last.start(); inj.setFinal(true);
  let n = 0; set.add(async (m) => insertTime(m, { date: "2025-05-19", time: `08:${++n}` })); set.add(async (m) => insertFairness(m, { dice: { rolls: [n, 2, 3], mode: "reinterpret" } })); await last.relast();   // 나중에 켠 기능
  const run = async () => { let m = [S("본문"), ...msgs.map((x) => (x.role === "user" ? U(x.data) : A(x.data)))]; for (const f of [...set]) m = await f(m, "model"); sent = [{ url: G, body: JSON.stringify(m), response: '{"promptTokenCount":1}', timestamp: Date.now() }]; await new Promise((r) => setTimeout(r, 5)); return m; };
  await run(); const out = await run(), lead = out.findIndex((x) => x.role !== "system");
  assert.ok(out.slice(lead).every((x) => x.role !== "system"), "대화 뒤에 남은 system이 없다"); for (const t of ["Now:", "Dice (1-100), use in order", "[Dusk Memory"]) assert.equal(out.filter((x) => x.content.includes(t)).length, 1, t);
  const aux = [U("x")]; assert.equal(await inj.finalRequest(aux, "submodel"), aux); assert.equal(await inj.finalRequest(aux, "model"), aux, "기억 훅을 안 거친 요청은 그대로");
  await last.stop(); inj.setFinal(false); assert.ok(![...set].includes(last.hook));
});
test("맨 뒤 훅과 모델 호출 표시가 서로 밀어내며 돌지 않는다", async () => {
  let adds = 0; const set = new Set(), raw = { addRisuReplacer: async (t, f) => { adds++; set.add(f); }, removeRisuReplacer: async (t, f) => { set.delete(f); } }, w = createReplacerWatch(raw), api = { addRisuReplacer: w.add, removeRisuReplacer: raw.removeRisuReplacer, addRisuScriptHandler: async () => {}, pluginStorage: { getItem: async () => null, setItem: async () => {} } };
  const t = createTurnInfo(api, { chip: false, watchReplacers: w.onAdded, relastMs: 5 }); await t.start(); const last = createLastHook(api, (m) => m, { watch: w.onAdded, delays: [], relastMs: 5 }); await last.start(); assert.equal(last.hook[LAST], true);
  await w.add("beforeRequest", (m) => m); await new Promise((r) => setTimeout(r, 80)); const settled = adds; await new Promise((r) => setTimeout(r, 200)); assert.ok(adds <= 7 && adds === settled, `등록 ${adds}번`);   // 신고 #305: 호출 표시가 맨 뒤 훅 뒤로 한 번 더 붙는다(7번), 그 뒤로 늘지 않는다 const order = [...set]; assert.ok(order.indexOf(last.hook) >= order.length - 2); await last.stop();
});
test("실제 토큰은 같은 글이 든 뒤의 보조 호출이 아니라 메인 요청에서 읽는다", () => {
  const L = (timestamp, response) => ({ url: G, body: "[Dusk Memory] x", response, timestamp, status: 200 });
  const logs = [L(300, '{"promptTokenCount":900}'), L(200, '{"promptTokenCount":40000,"cachedContentTokenCount":37000}'), L(100, "")];
  assert.equal(readLogs(logs, 0, Infinity, "", true).cached, 37000); assert.equal(readLogs(logs).input, 900);
});
test("실기기 모양(OpenAI 호환, 12-01): 본문의 모델 이름으로 Gemini를 알아보고 위키·모듈 안내를 옮긴다", async () => {
  const url = "https://proxy.example/v1/chat/completions", L = (model, u = url) => ({ url: u, body: JSON.stringify({ model, messages: [{ role: "user", content: "[Dusk Memory] x \"model\":\"gemini\"" }] }), response: '{"prompt_tokens":44065,"cached_tokens":0}', timestamp: 100, status: 200 });
  for (const m of ["google/gemini-3.8-flash", "gemini-3.8-flash", "models/gemini-3.1-pro-preview"]) assert.equal(readLogs([L(m)]).gemini, true, m);
  for (const m of ["anthropic/claude-sonnet-5.5", "gpt-5.6", "google/gemma-4", "", undefined]) assert.equal(readLogs([L(m)]).gemini, false, String(m));
  assert.equal(readLogs([L("google/gemini-3.8-flash")]).info.model, "google/gemini-3.8-flash"); assert.equal(readLogs([{ ...L("x"), body: "[Dusk Memory] 깨진 글" }]).gemini, false);
  // 앞쪽에 user 역할 프롬프트가 있는 프리셋: 위키가 5번째 칸에 들어가던 모양
  const turn = (n) => { let m = [S("[Dusk Time]\nRule"), S("p1"), S("p2"), U("--- <Write Principles> 고정"), S("고정 로어 ".repeat(50)), ...hist(n).slice(2)]; m = replaceWikiMarker(m, W(n)); const at = m.findIndex((x) => x.content === "U1"); m.splice(at, 0, S(`[Dusk · module images]\n장면 ${n}`)); return insertBlock(m, `[Dusk Memory]\n기억 ${n}`, "end"); };
  const flat = (m) => m.map((x) => `<${x.role}>${x.content}`).join(""), common = (f) => { const a = flat(f(turn(5))), b = flat(f(turn(6))); let k = 0; while (a[k] === b[k]) k++; return b.slice(0, k); };
  assert.ok(!common((m) => m).includes("Write Principles")); assert.ok(common(fitGemini).includes("A4")); const out = fitGemini(turn(5)); assert.equal(out.length, turn(5).length, "목차는 칸을 늘리지 않는다(12-08)"); assert.ok(out.findIndex((x) => String(x.content).includes(LAYOUT)) > out.findIndex((x) => x.content === "A4"), "목차는 대화 뒤쪽(앞부분 캐시 그대로)"); assert.equal(out.at(-2).content, "U5");
  for (const t of ["module images", "RISUPOT_WIKI", "[Dusk Memory"]) assert.equal(out.filter((x) => x.content.includes(t)).length, 1, t);
  const again = untail(out); assert.ok(!again.some((x) => x.content.includes("RISUPOT"))); assert.equal(again.filter((x) => x.content.includes("module images")).length, 1);
  const h = host({ url }); h.api.getFetchLogs = async () => [{ ...L("google/gemini-3.8-flash"), timestamp: h.t }]; await h.g.apply(req(), {}, "c"); await new Promise((r) => setTimeout(r, 2)); assert.equal((await h.g.apply(req(), {}, "c")).at(-1).role, "user");
});
test("기억이 없는 턴도 있는 턴과 같은 모양으로 보내고, 제공자·주소·세션 고정을 읽는다", async () => {
  const body = (x) => JSON.stringify({ model: "google/gemini-3.8-flash", messages: [U("[Dusk Memory] 첫 말이에요")], ...x }), L = (b, r) => ({ url: "https://openrouter.ai/api/v1/chat/completions", body: b, response: r, timestamp: 100, status: 200 });
  const i = readLogs([L(body({ session_id: "a" }), 'data: {"provider":"Google AI Studio","usage":{"prompt_tokens":10,"prompt_tokens_details":{"cached_tokens":0}}}')]).info; assert.deepEqual([i.host, i.provider, i.sid, i.order], ["openrouter.ai", "Google AI Studio", "있음(정상)", "null"]);
  const j = readLogs([L(body({ provider: { order: ["google-vertex"] } }), '{"prompt_tokens":1}')]).info; assert.deepEqual([j.provider, j.order, j.keys], ["", '{"order":["google-vertex"]}', ["model", "provider"]]); assert.match(j.sid, /^본문에 없음/);
  const sid = (x) => readLogs([L(body(x), '{"prompt_tokens":1}')]).info.sid; assert.match(sid({ extra_body: { session_id: "a" } }), /안쪽 칸/); assert.match(sid({ session_id: "" }), /비었거나/); assert.match(sid({ prompt_cache_key: "k" }), /prompt_cache_key/);
  const h = host(); await h.turn(); await h.turn(); const out = h.g.track(insertTime(hist(3), { date: "2025-05-19", time: "08:10" }), {}, "c"); assert.ok(out.filter((x) => x.content.includes("Now:")).every((x) => x.role === "user"));
});
test("위키를 두 번 넣거나 뺀 뒤에 남는 빈 system 칸이 앞부분을 밀지 않는다(실기기 12-01: 5번째 칸 0자)", () => {
  const flat = (m) => m.map((x) => `<${x.role}>${x.content}`).join(""), base = (n) => [S("p1"), S("p2"), U("--- <Write Principles>"), ...hist(n).slice(2)], img = { role: "system", content: "", multimodals: [{ type: "image" }] };
  const twice = replaceWikiMarker(replaceWikiMarker(base(6), W(1)), W(2)), gone = replaceWikiMarker(replaceWikiMarker(base(6), W(1)), "");
  assert.ok(twice.some((x) => x.role === "system" && !x.content), "재현: 빈 칸이 남는다"); const before = JSON.stringify(twice);
  for (const m of [twice, gone]) { const a = flat(fitGemini(base(5))), b = flat(fitGemini(m)); let k = 0; while (a[k] === b[k]) k++; assert.ok(b.slice(0, k).includes("A4"), b.slice(k, k + 40)); assert.ok(!fitGemini(m).some((x) => x.role === "system" && !x.content)); }
  assert.equal(JSON.stringify(twice), before); assert.ok(fitGemini([...base(2), img]).includes(img), "그림이 든 칸은 그대로"); const same = base(3); assert.deepEqual(fitGemini(same, { label: false }), same); assert.ok(fitGemini(same).filter((x) => String(x.content).includes(LAYOUT)).length <= 1); assert.ok(!fitGemini(same).some((x) => x.content === LAYOUT), "맨 앞 목차 칸 없음(12-08)");
});
test("새로고침 대비: Gemini 판정·이어붙이기 기록을 채팅별로 저장해 새 인스턴스 첫 요청부터 맞춘다", async () => {
  const kv = new Map(), G4 = G.replace("gemini-3.8-flash", "gemini-4-hydrogen"); let t = 1e6;
  const mk = () => createGemTail({ bardWiki: { getDocuments() {} }, requestPluginPermission: async () => true, getFetchLogs: async () => [{ url: G4, body: `{"contents":"[Dusk Memory] x"}`, response: "", timestamp: t }], pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { kv.set(k, v); } } }, { now: () => t });
  const a = mk(); await a.apply(req(), {}, "c"); await new Promise((r) => setTimeout(r, 5)); t += 10; const fitted = await a.apply(req(), {}, "c");
  assert.notDeepEqual(fitted, req(), "첫 인스턴스는 맞춤"); await new Promise((r) => setTimeout(r, 900));
  const e = JSON.parse(kv.get("dusk-cache-ledger")).chats.c; assert.equal(e.gemini, true); assert.match(e.model, /gemini-4/); assert.ok(e.ledger && Array.isArray(e.ledger.order));
  const b = mk(); assert.notDeepEqual(await b.apply(req(), {}, "c"), req(), "새로고침 뒤 첫 요청부터 맞춤");
  assert.notDeepEqual(await mk().apply(req(), {}, "다른 채팅"), req(), "12-10 #147: 처음 보는 채팅도 맞춤");
});
test("안 바뀌는 위키는 5턴째부터 원래 자리, 바뀌면 다시 뒤로", async () => {
  const { wikiStay, STABLE_RUN } = await import("../src/engine/gemtail.js");
  const w = { sig: "", run: 0 }, m = replaceWikiMarker(hist(3), W(1)), res = [];
  for (let i = 0; i <= STABLE_RUN; i++) res.push(wikiStay(m, w));
  assert.deepEqual(res, [...Array(STABLE_RUN).fill(false), true]); assert.equal(wikiStay(replaceWikiMarker(hist(3), W(2)), w), false); assert.equal(wikiStay(hist(3), w), false);
  const kept = fitGemini(m, { keepWiki: true }); assert.ok(kept.findIndex((x) => x.content.includes("RISUPOT")) < kept.findIndex((x) => x.content === "U1"), "제자리");
});
test("12-09: 캐시가 3번 연속 5% 미만이어도 순서를 되돌리지 않는다(전환마다 캐시가 통째로 깨졌다)", async () => {
  const { FALLBACK_TURNS } = await import("../src/data/gemtail.js"); let t = 1e6, cached = 0, got = null;
  const g = createGemTail({ bardWiki: { getDocuments() {} }, requestPluginPermission: async () => true, getFetchLogs: async () => [{ url: G, body: `{"contents":"[Dusk Memory] x"}`, response: `{"promptTokenCount":10000,"cachedContentTokenCount":${cached}}`, timestamp: t }] }, { now: () => t });
  g.setOnSent((x) => { got = x; });
  const turn = async () => { t += 10; const out = await g.apply(req(), {}, "c"); await new Promise((r) => setTimeout(r, 2)); await g.read("c", got.sentAt); return out; };
  await turn(); await turn();                                            // 1번째: 확인 전, 2번째부터 맞춤
  for (let i = 0; i < 3; i++) assert.notDeepEqual(await turn(), req());   // 3·4·5번째 캐시 0
  assert.notDeepEqual(await turn(), addLayout(req()), "순서 그대로"); assert.equal(got.fallback, 0); void FALLBACK_TURNS;
  const ok = createGemTail({ bardWiki: { getDocuments() {} }, requestPluginPermission: async () => true, getFetchLogs: async () => [{ url: G, body: `{"contents":"[Dusk Memory] x"}`, response: '{"promptTokenCount":10000,"cachedContentTokenCount":8000}', timestamp: t }] }, { now: () => t });
  ok.setOnSent((x) => { got = x; }); for (let i = 0; i < 6; i++) { t += 10; const o = await ok.apply(req(), {}, "d"); await new Promise((r) => setTimeout(r, 2)); await ok.read("d", got.sentAt); if (i >= 1) assert.notDeepEqual(o, req(), "캐시가 걸리면 계속 맞춤"); }
});

import { readLogs as readLogs54, needleOf as needleOf54 } from "../src/engine/gemtail.js";
test("신고 #54: 기억 블록이 없어도(기억 끔·새 채팅) 내 말로 메인 요청을 찾아 Gemini 판정(순정 리스 스트리밍 응답 없이도)", () => {
  const url = "https://aiplatform.googleapis.com/v1/projects/p/locations/global/publishers/google/models/gemini-3.7-flash:streamGenerateContent";
  const needle = needleOf54([{ role: "user", content: "안녕 오늘 날씨 좋다" }]);
  const main = { timestamp: 1000, url, body: JSON.stringify({ contents: [{ parts: [{ text: "위키" }] }, { parts: [{ text: "안녕 오늘 날씨 좋다" }] }] }), response: "Streamed Fetch", status: 200 };
  const aux = { timestamp: 1500, url: "https://openrouter.ai/api/v1/chat/completions", body: JSON.stringify({ model: "deepseek/x", messages: [{ role: "user", content: "안녕 오늘 날씨 좋다 기록" }] }), response: "{}", status: 200 };
  const r = readLogs54([main, aux], 0, Infinity, needle, true, false);
  assert.equal(r?.gemini, true); assert.equal(r.model, "gemini-3.7-flash");
});

test("신고 #54: 기억 블록 없이(track) 보내도, 순정 리스 스트리밍(응답 없음)이어도 Gemini로 알아보고 다음 턴부터 맞춘다", async () => {
  let t = 1e6; const logs = [], sent = [];
  const api = { requestPluginPermission: async () => true, getFetchLogs: async () => logs };
  const g = createGemTail(api, { now: () => t, onSent: (x) => sent.push(x) });
  const WIKI = "<!-- RISUPOT_WIKI_REFERENCE_START -->\n인물 위키 " ;
  const reqNoMem = (i) => [S("본문"), S(WIKI + i), U("U0"), A("A0"), U(`오늘은 날씨가 좋네요 ${i}`)];
  for (let i = 0; i < 4; i++) {
    const out = g.track(reqNoMem(i), {}, "c");
    logs.unshift({ url: G, body: JSON.stringify(out), response: "Streamed Fetch", status: 200, timestamp: t + 5 });
    t += 60e3; await new Promise((r) => setTimeout(r, 5));
  }
  assert.equal(sent.at(-1).moved, true, "기억 없이도 몇 턴 뒤 캐시 맞춤이 켜진다");
});

test("신고 #104: 시각 없는 요청 기록이 앞 턴과 똑같으면(플러그인 프로바이더) 이번 턴 값으로 읽지도, 효과 없음으로 판정하지도 않는다", async () => {
  let got = null;
  const g = createGemTail({ bardWiki: { getDocuments() {} }, requestPluginPermission: async () => true, getFetchLogs: async () => [{ url: G, body: `{"contents":"[Dusk Memory] x"}`, response: '{"promptTokenCount":48785,"cachedContentTokenCount":0}' }], pluginStorage: { getItem: async () => null, setItem: async () => {} } });
  g.setOnSent((x) => { got = x; });
  const reads = [];
  for (let i = 0; i < 8; i++) { const o = await g.apply(req(), {}, "y"); await new Promise((r) => setTimeout(r, 2)); reads.push(await g.read("y", got.sentAt)); if (i >= 2) assert.notDeepEqual(o, req(), `${i}: 멈춘 값으로 꺼지지 않음`); }
  assert.ok(reads.slice(1).every((r) => r === null), "같은 기록은 한 번만 읽음");
});
test("신고 #109: 본문에 model이 없는 Bedrock 주소(유미 프로바이더 등)에서도 모델 이름을 읽는다", () => {
  const logs = [{ timestamp: 10, url: "https://bedrock-runtime.us-east-1.amazonaws.com/model/us.anthropic.claude-sonnet-4-5-20250929-v1%3A0/invoke-with-response-stream", body: JSON.stringify({ anthropic_version: "bedrock-2023-05-31", messages: [{ role: "user", content: "이번 내 말 바늘" }] }), response: "" }];
  assert.equal(readLogs(logs, 0, Infinity, "이번 내 말 바늘", true, false)?.model, "us.anthropic.claude-sonnet-4-5-20250929-v1:0");
});

// 12-09: 이어지는 동안(move=false)엔 제자리로 되돌리지 않고, 캐시가 식은 턴에 되돌린 뒤엔 계속 제자리
test("안 바뀌는 위키: 이어지는 동안엔 안 되돌리고 식은 턴에만 되돌림", async () => {
  const { wikiStay, STABLE_RUN } = await import("../src/engine/gemtail.js");
  const m = [{ role: "system", content: "<!-- RISUPOT_WIKI_REFERENCE_START -->위키<!-- RISUPOT_WIKI_REFERENCE_END -->" }], w = { sig: "", run: 0 };
  for (let i = 0; i <= STABLE_RUN + 3; i++) assert.equal(wikiStay(m, w, false), false);
  assert.equal(wikiStay(m, w, true), true); assert.equal(wikiStay(m, w, false), true, "되돌린 뒤엔 계속");
});
import { wikiBeforeChat } from "../src/data/gemtail.js";
test("12-10 위키 제자리는 위키가 대화보다 앞일 때만(대화 뒤 위키를 system으로 남기면 모으는 연결에서 시스템 프롬프트가 바뀜)", () => {
  const W = "<!-- RISUPOT_WIKI_REFERENCE_START -->\n위키";
  assert.equal(wikiBeforeChat([{ role: "system", content: "s" }, { role: "system", content: W }, { role: "user", content: "u" }]), true);
  assert.equal(wikiBeforeChat([{ role: "system", content: "s" }, { role: "user", content: "u" }, { role: "system", content: W }]), false);
  assert.equal(wikiBeforeChat([{ role: "system", content: "s" }, { role: "user", content: "u" }]), false);
});
// 12-10 '2.4.9 이후 캐시 안 됨': 커스텀 API면 리스가 응답 모델을 'custom-gemini-…'로 적는데 Gemini로 못 봐 캐시 맞춤이 꺼졌다
import { isGeminiName } from "../src/data/gemtail.js";
import { isGem3 as isGem3x } from "../src/engine/gempdf.js";
import { isGen4 as isGen4x } from "../src/engine/appendledger.js";
test("12-10 모델 이름 어디에 gemini가 있든 Gemini(gemma 제외), 세대도", () => {
  for (const n of ["gemini-3-pro-preview", "custom-gemini-3-pro-preview", "openrouter-google/gemini-2.5-pro", "vertex_gemini_3_pro", "google_gemini_2_5_pro", "custom-argon"]) assert.equal(isGeminiName(n), true, n);
  for (const n of ["custom-gemma-3-27b", "claude-sonnet-4.5", "custom-gpt-5", ""]) assert.equal(isGeminiName(n), false, n);
  assert.equal(isGem3x("custom-gemini-3-pro-preview"), true); assert.equal(isGem3x("vertex_gemini_3_pro"), true); assert.equal(isGem3x("custom-gemini-2.5-pro"), false);
  assert.equal(isGen4x("custom-gemini-4-pro"), true); assert.equal(isGen4x("gemini_4_carbon"), true); assert.equal(isGen4x("custom-gemini-3-pro"), false);
});

test("12-16 비망록 v3: 실패 뒤 같은 요청을 다시 보내도 지침·기억이 두 번 들어가지 않는다", async () => {
  const logs = [];
  const h = host(), set = new Set(), msgs = [{ role: "user", data: "U" }]; let sent = [];
  const kv = new Map(), api = { ...h.api, getFetchLogs: async () => sent, getDatabase: async () => ({}), pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { kv.set(k, v); }, removeItem: async (k) => { kv.delete(k); } }, getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => ({ chaId: "c", name: "봇" }), getChatFromIndex: async () => ({ id: "t", message: msgs }), addRisuReplacer: async (t, f) => { set.add(f); }, removeRisuReplacer: async (t, f) => { set.delete(f); } };
  for (let i = 0; i < 40; i++) msgs.unshift({ role: i % 2 ? "user" : "char", data: `별일 없는 이야기 ${i}번째` });
  const store = createMemoryStore(api); await store.updateFolder("c", "t", (f) => { f.cursor = { at: 39 }; f.scenes.push({ id: "s", at: 2, sum: "장면", facts: [], who: [], when: "2023-05-01" }); });
  const inj = createMemoryInjector(api, { store, log: (...a) => logs.push(a.join(" ")) }), last = createLastHook(api, (m, t) => inj.finalRequest(m, t), { delays: [] }); await inj.start(); await last.start(); inj.setFinal(true);
  let n = 0; set.add(async (m) => insertTime(m, { date: "2025-05-19", time: `08:${++n}` })); set.add(async (m) => insertFairness(m, { dice: { rolls: [n, 2, 3], mode: "reinterpret" } })); await last.relast();   // 나중에 켠 기능
  const run = async (m0) => { let m = m0 ?? [S("본문"), ...msgs.map((x) => (x.role === "user" ? U(x.data) : A(x.data)))]; for (const f of [...set]) m = await f(m, "model"); sent = [{ url: G, body: JSON.stringify(m), response: '{"promptTokenCount":1}', timestamp: Date.now() }]; await new Promise((r) => setTimeout(r, 5)); return m; };
  await run(); const out = await run();
  const again = await run(JSON.parse(JSON.stringify(out)));   // 리스가 내보낸 요청을 그대로 다시 훅에 넣음
  assert.equal(again.length, out.length, "메시지 수가 늘지 않는다");
  for (const t of ["[Dusk Memory"]) assert.equal(again.filter((x) => x.content.includes(t)).length, 1, t);
  assert.ok(logs.some((l) => l.includes("처음 받은 원본")), "원본으로 되돌림");
  await last.stop(); inj.setFinal(false);
});
