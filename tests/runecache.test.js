import test from "node:test";
import assert from "node:assert/strict";
import { cacheFacts, parseRuneCache, canAutoReport, runeCacheMessages, reportBody } from "../src/engine/runecache.js";
import { createRuneCacheDiag } from "../src/data/runecache.js";
import { cacheInner, runeOutHtml } from "../src/engine/cacheview.js";
const R = (o = {}) => ({ id: "r1", at: 1, n: 5, gap: 30e3, input: 20000, cached: 0, moved: true, model: "gemini-3.8-flash", ...o });
const X = (o = {}) => ({ info: { hasCacheField: true, host: "generativelanguage.googleapis.com", ...o }, diff: { ratio: 0.1, tokRatio: 0.1, sysSame: true, cfgSame: true, msgs: [10, 12], where: "3번째 칸", len: 100, at: 5, prev: "비밀 대화", cur: "비밀 대화2" } });
test("사실 뽑기: 시간·설정·버그 의심", () => {
  assert.ok(cacheFacts(R({ gap: 10 * 60e3 }), X()).some((f) => f.kind === "normal"));
  assert.ok(cacheFacts(R({ off: true }), X()).some((f) => f.kind === "setting"));
  assert.ok(cacheFacts(R({ fb: 10 }), X()).some((f) => f.kind === "bug"));
  assert.ok(cacheFacts(R(), X()).some((f) => f.kind === "bug"), "맞춤 뒤 일찍 갈라짐");
  assert.ok(cacheFacts(R(), X({ hasCacheField: false })).some((f) => f.kind === "unknown"));
});
test("설정으로 고칠 원인이 있으면 모델이 버그라 해도 신고하지 않는다", () => {
  const p = parseRuneCache("이유예요.\n[판정:버그]\n[제목:캐시 끊김]\n[표정:sorry]", [{ kind: "setting", text: "x" }]);
  assert.equal(p.verdict, "setting"); assert.equal(p.text, "이유예요."); assert.equal(p.title, "캐시 끊김");
  assert.equal(parseRuneCache("x\n[판정:버그]").verdict, "bug"); assert.equal(parseRuneCache("x").verdict, "unknown");
});
test("신고 글엔 대화 조각이 안 들어간다", () => {
  assert.ok(!reportBody(R(), X()).includes("비밀 대화")); assert.ok(runeCacheMessages(R(), X())[1].content.includes("코드가 찾은 사실"));
});
test("자동 신고 한도", () => {
  assert.equal(canAutoReport(null, "a", 1e9), true); assert.equal(canAutoReport({ id: "a", at: 0 }, "a", 1e9), false); assert.equal(canAutoReport({ id: "b", at: 1e9 - 1000 }, "a", 1e9), false); assert.equal(canAutoReport({ id: "b", at: 1 }, "a", 1e9), true);
});
test("버그면 자동 신고, 두 번째는 막힘 · 설정이면 안 보냄", async () => {
  const kv = new Map(), sent = [], api = { pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { kv.set(k, v); } } };
  const hub = { configured: async () => true, buildReport: async (o) => o, sendReport: async (r) => { sent.push(r); return 42; } };
  let answer = "맞춤 뒤에도 갈라져요.\n[판정:버그]\n[제목:맞춤 뒤 갈라짐]\n[표정:sorry]";
  const d = createRuneCacheDiag(api, { getHub: () => hub, run: async () => answer, now: () => 1e9 });
  const a = await d(R({ fb: 5 }), X()); assert.equal(a.sent, 42); assert.equal(sent.length, 1); assert.ok(!sent[0].text.includes("비밀 대화"));
  const b = await d(R({ id: "r2", fb: 5 }), X()); assert.ok(!b.sent && b.note); assert.equal(sent.length, 1);
  answer = "스위치가 꺼졌어요.\n[판정:설정]\n[제목:스위치]"; const c = await d(R({ id: "r3", off: true }), X()); assert.equal(c.verdict, "setting"); assert.equal(sent.length, 1);
});
test("상자에 버튼과 답 칸", () => {
  const html = cacheInner(R({ cached: 15000 }), X()); assert.ok(html.includes('data-dusk-rune="r1"') && html.includes('data-dusk-rune-out="r1"'));
  assert.ok(runeOutHtml({ verdict: "bug", text: "t", sent: 7 }).includes("#7"));
});
test("신고 #359·#360: 글은 이어졌는데 0%인 턴·제공자가 바뀐 턴을 Dusk 버그로 말하지 않는다", () => {
  const kinds = (r, x) => cacheFacts(R({ n: 8, gap: 243e3, model: "google/gemini-4-carbon", ...r }), { info: { hasCacheField: true, host: "openrouter.ai", sid: "있음(정상)", provider: "Google AI Studio" }, diff: { ratio: 0.96, tokRatio: 0.96, sysSame: true, cfgSame: true, where: "대화 59번째(assistant)" }, ...x });
  const prov = kinds({ cause: { o: "prov" } }); assert.ok(!prov.some((f) => f.kind === "bug")); assert.ok(prov.some((f) => f.kind === "setting" && /Google AI Studio/.test(f.text)));
  const none = kinds({ cause: null }); assert.ok(!none.some((f) => f.kind === "bug")); assert.ok(none.some((f) => /96%/.test(f.text)));
  assert.equal(parseRuneCache("플러그인 탓이에요\n[판정:버그]", none).verdict, "normal"); assert.equal(parseRuneCache("플러그인 탓이에요\n[판정:버그]", prov).verdict, "setting");
  assert.ok(kinds({ cause: null }, { diff: { ratio: 0.2, tokRatio: 0.2, sysSame: true, cfgSame: true, where: "대화 3번째(user)" } }).some((f) => f.kind === "bug"), "정말 일찍 갈라진 턴은 그대로 의심");
});
