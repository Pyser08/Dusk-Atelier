// 12-23 이어진 비율 재기 · 이름 없는 판정 · 이어붙이기 시험 끄기 · 리스가 민 자리 찾기
import test from "node:test";
import assert from "node:assert/strict";
import { keepOf, lostWhy, keepSummary, printOf, comparePrints } from "../src/engine/cachescore.js";
import { wholePrefix, isGen4, isGeminiName } from "../src/engine/cachemodel.js";
import { slidFront } from "../src/engine/historytrim.js";
import { createGemTail, STUCK_RUN, TRIAL, AF_BAD } from "../src/data/gemtail.js";
import { noteUsage, cleanUsage } from "../src/engine/providerusage.js";
import { insertBlock } from "../src/engine/memoryinject.js";
const R = (o) => ({ prevIn: 50000, input: 52000, cached: 47950, gap: 60e3, vd: "ok", ...o });
test("이어진 비율: 끝 2,050토큰은 빼고 재고, 못 재는 턴은 null", () => {
  assert.equal(keepOf(R()).pct, 1); assert.equal(Math.round(keepOf(R({ cached: 23975 })).pct * 100), 50);
  for (const o of [{ prevIn: 0 }, { pdf: {} }, { nf: 1 }, { unread: true }, { prevIn: 3000 }]) assert.equal(keepOf(R(o)), null, JSON.stringify(o));
  assert.equal(lostWhy(R()), ""); assert.equal(lostWhy(R({ cached: 0, gap: 9e5 })), "rest"); assert.equal(lostWhy(R({ cached: 0, cut: 1 })), "cut"); assert.equal(lostWhy(R({ cached: 0, vd: "text" })), "text");
  assert.equal(lostWhy(R({ cached: 0, vd: "plugin", own: { rest: 9000 } })), "text"); assert.equal(lostWhy(R({ cached: 0, vd: "plugin", own: { rest: 0 } })), "after"); assert.equal(lostWhy(R({ cached: 0, vd: "plugin" })), "unknown");
  const s = keepSummary([R(), R({ cached: 0, cut: 1 }), R({ cached: 0, cut: 1 }), R()]); assert.deepEqual([s.n, s.hit, s.run, s.why.cut], [4, 2, 2, 2]);
});
test("우리가 낸 글 비교: 뒤에 붙으면 남는 글 0, 가운데가 바뀌면 그 칸부터", () => {
  const m = Array.from({ length: 6 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", content: `말 ${i} `.repeat(200) })), a = printOf(m);
  assert.equal(comparePrints(a, printOf([...m, { role: "user", content: "새 말" }])).rest, 0);
  const c = comparePrints(a, printOf(m.map((x, i) => (i === 2 ? { ...x, content: "바뀜 " + x.content } : x)))); assert.equal(c.at, 2); assert.ok(c.rest > 0);
});
test("처음 보는 이름은 엄격한 방식으로, 옛 Gemini와 다른 회사만 예외", () => {
  for (const m of ["gemini-4-pro", "gemini-5-pro", "krypton-2-pro", ""]) assert.equal(wholePrefix(m), true, m);
  assert.equal(wholePrefix("gemini-3.8-flash"), true, "12-26 허브: 앞부분이 9천 토큰 이상 같고 입력의 38% 이하였던 Gemini 3 기록 34건 가운데 그만큼 걸린 턴이 하나도 없다 — 3도 직전 요청이 통째로 이어져야 걸린다");
  for (const m of ["gemini-2.5-pro", "claude-x", "gpt-5"]) assert.equal(wholePrefix(m), false, m);
  assert.equal(isGen4("krypton-2-pro"), false); assert.equal(isGen4("krypton-2-pro", true), true); assert.equal(isGen4(""), false); assert.equal(isGeminiName("gemma-3"), false);
});
test("리스가 앞을 밀어 자른 자리만 찾는다(인사말만 다른 요청은 아님)", () => {
  const chat = Array.from({ length: 12 }, (_, i) => ({ role: i % 2 ? "char" : "user", data: `말 ${i}`, chatId: `m${i}` })), ids = (a) => new Set(chat.slice(a).map((m) => m.chatId));
  assert.equal(slidFront(chat, 0, ids(0), ids(2)), 2); assert.equal(slidFront(chat, 0, ids(0), ids(0)), -1); assert.equal(slidFront(chat, 0, ids(2), ids(2)), -1, "앞 요청에도 없던 말은 증거가 아님");
});
test("이어붙이기를 꺼도 나아지지 않으면 바로 다시 켜고 또 끄지 않는다", async () => {
  const h = { t: 1e6, sent: [], info: [], store: new Map() }, url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:streamGenerateContent";
  const g = createGemTail({ bardWiki: { getDocuments() {} }, requestPluginPermission: async () => true, getFetchLogs: async () => h.sent, pluginStorage: { getItem: async (k) => h.store.get(k) ?? null, setItem: async (k, v) => { h.store.set(k, v); } } }, { now: () => h.t, onSent: (e) => h.info.push(e.append?.on) });
  for (let n = 0; n < STUCK_RUN + TRIAL + 5; n++) {
    const msgs = [{ role: "system", content: "본문" }, ...Array.from({ length: 3 + n }, (_, i) => [{ role: "user", content: `U${i}` }, { role: "assistant", content: `A${i}` }]).flat(), { role: "user", content: "끝" + n }];
    const out = await g.apply(insertBlock(msgs, `[Dusk Memory]\n기억 ${n}`, "end"), {}, "c"), at = h.t;
    h.sent.unshift({ url, body: JSON.stringify(out), response: `{"promptTokenCount":${80000 + n * 10000},"cachedContentTokenCount":49537}`, timestamp: at + 10 });
    await new Promise((r) => setTimeout(r, 1)); await g.read("c", at); h.t += 60e3;
  }
  assert.deepEqual(h.info, [...Array(STUCK_RUN).fill(true), ...Array(TRIAL).fill(false), ...Array(5).fill(true)]);
});

// 프로바이더 플러그인 경로의 자동 맞춤: 늘 켜고, 숫자로 봐서 연달아 안 이어지면 스스로 끈다
function plugHost(cachedOf) {
  const h = { t: 1.79e12, n: 0, store: new Map(), af: [] }, api = { bardWiki: { getDocuments() {} }, requestPluginPermission: async () => true, pluginStorage: { getItem: async (k) => h.store.get(k) ?? null, setItem: async (k, v) => { h.store.set(k, v); } } };
  h.open = () => { h.g = createGemTail(api, { now: () => h.t, onSent: (e) => { h.last = e.append; } }); }; h.open();
  h.turn = async () => {
    const n = h.n++, L = "긴 글이에요 ".repeat(120), message = Array.from({ length: 3 + n }, (_, i) => [{ role: "user", data: `U${i}`, chatId: `u${i}` }, { role: "char", data: `A${i}`, chatId: `a${i}`, generationInfo: { model: "pluginmodel:::gemini-4-pro" } }]).flat();
    const msgs = [{ role: "system", content: "본문 " + L }, ...message.map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.data, memo: m.chatId })), { role: "user", content: "끝" + n }];
    await h.g.track(msgs, { message }, "p", { autoFit: true }); h.af.push(!!h.last?.af); const at = h.t, input = 60000 + n * 1000;
    noteUsage(cleanUsage({ requestId: `q${at}`, mode: "model", startedAt: at + 100, endedAt: at + 5000, inputTokens: input, cachedTokens: cachedOf(input) }, "provider-manager"));
    await h.g.read("p", at); h.t += 60e3;
  };
  return h;
}
test("프로바이더 경로 자동 맞춤: 이어지면 계속, 연달아 안 이어지면 6시간 끄고 새로 켜도 기억한다", async (t) => {
  t.after(() => { delete globalThis.__duskPmHook; globalThis.__duskProviderUsage = []; }); globalThis.__duskProviderUsage = []; globalThis.__duskPmHook = { ok: true };
  const good = plugHost((x) => x - 1500); for (let i = 0; i < 8; i++) await good.turn(); assert.ok(good.af.every(Boolean), JSON.stringify(good.af));
  const bad = plugHost(() => 0); for (let i = 0; i < AF_BAD + 4; i++) await bad.turn(); assert.deepEqual(bad.af, [...Array(AF_BAD + 1).fill(true), false, false, false]);
  await bad.g.flush(); bad.open(); await bad.turn(); assert.equal(bad.af.at(-1), false, "새로고침 뒤에도 꺼짐"); bad.t += 6 * 3600e3; await bad.turn(); assert.equal(bad.af.at(-1), true, "6시간 뒤 다시");
});
test("숫자를 읽을 수 없는 프로바이더 경로에서도 첫 턴부터 켜져 있다", async () => {
  delete globalThis.__duskPmHook; delete globalThis.__duskCpmHook; globalThis.__duskProviderUsage = [];
  const h = plugHost(() => 0); h.g.read = async () => null; for (let i = 0; i < 6; i++) await h.turn(); assert.deepEqual(h.af, Array(6).fill(true)); globalThis.__duskProviderUsage = [];
});
