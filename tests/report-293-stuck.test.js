// 신고 #293: 이어붙이기로 입력은 81k→115k로 느는데 캐시 토큰은 같은 숫자(49,537)에 멈춰 61%→43%
// → 5분 안에 이어진 턴에서 캐시가 같은 숫자로 STUCK_RUN턴이면 이 채팅은 6시간 이어붙이기를 끈다(Gemini 4는 그대로)
import test from "node:test";
import assert from "node:assert/strict";
import { createGemTail, STUCK_RUN, APPEND_STUCK_TTL } from "../src/data/gemtail.js";
import { insertBlock } from "../src/engine/memoryinject.js";

const S = (c) => ({ role: "system", content: c }), U = (c) => ({ role: "user", content: c }), A = (c) => ({ role: "assistant", content: c });
const G3 = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:streamGenerateContent";
const G4 = G3.replace("gemini-3.8-flash", "gemini-4-pro");
function host(url, cachedOf) {
  const h = { t: 1e6, sent: [], info: [], n: 0, store: new Map() };
  h.api = { bardWiki: { getDocuments() {} }, requestPluginPermission: async () => true, getFetchLogs: async () => h.sent,
    pluginStorage: { getItem: async (k) => h.store.get(k) ?? null, setItem: async (k, v) => { h.store.set(k, v); } } };
  h.g = createGemTail(h.api, { now: () => h.t, onSent: (e) => h.info.push(e.append) });
  h.turn = async () => {
    const n = h.n++, msgs = [S("본문"), ...Array.from({ length: 3 + n }, (_, i) => [U(`U${i}`), A(`A${i}`)]).flat(), U("끝" + n)];
    const out = await h.g.apply(insertBlock(msgs, `[Dusk Memory]\n기억 ${n}`, "end"), {}, "c"), at = h.t, input = 80000 + n * 10000;
    h.sent.unshift({ url, body: JSON.stringify(out), response: `{"promptTokenCount":${input},"cachedContentTokenCount":${cachedOf(n)}}`, timestamp: at + 10 });
    await new Promise((r) => setTimeout(r, 1)); await h.g.read("c", at); h.t += 60e3; return h.info.at(-1);
  };
  return h;
}
test("#293: 캐시가 같은 숫자에 멈춘 채 입력만 늘면 이어붙이기를 끈다", async () => {
  const h = host(G3, () => 49537);
  for (let i = 0; i < STUCK_RUN; i++) assert.equal((await h.turn())?.on, true, `${i + 1}턴은 아직 켜짐`);
  const off = await h.turn(); assert.equal(off?.on, false); assert.match(off.why, /#293/);
  h.t += APPEND_STUCK_TTL; assert.equal((await h.turn())?.on, true, "6시간 뒤 다시 켜짐");
});
test("#293: 캐시가 따라 늘면 그대로, Gemini 4도 그대로", async () => {
  const grow = host(G3, (n) => 49537 + n * 9000);
  for (let i = 0; i < STUCK_RUN + 2; i++) assert.equal((await grow.turn())?.on, true);
  const g4 = host(G4, () => 49537);
  for (let i = 0; i < STUCK_RUN + 2; i++) assert.equal((await g4.turn())?.on, true);
});
test("#293: 5분 넘게 쉰 턴은 새로 센다", async () => {
  const h = host(G3, () => 49537);
  await h.turn(); await h.turn(); h.t += 10 * 60e3; await h.turn();
  assert.equal((await h.turn())?.on, true, "쉰 뒤로 두 턴뿐");
});
import { noteUsage, cleanUsage } from "../src/engine/providerusage.js";
test("#293: 플러그인 프로바이더가 알려 준 값(요청 기록 없음)으로도 판정한다", async () => {
  globalThis.__duskProviderUsage = []; let t = 1.79e12, n = 0; const info = [];
  const g = createGemTail({ bardWiki: { getDocuments() {} }, requestPluginPermission: async () => true }, { now: () => t, onSent: (e) => info.push(e.append) });
  const turn = async () => {
    const k = n++, msgs = [S("본문"), ...Array.from({ length: 3 + k }, (_, i) => [U(`U${i}`), A(`A${i}`)]).flat(), U("끝" + k)];
    await g.apply(insertBlock(msgs, `[Dusk Memory]\n기억 ${k}`, "end"), {}, "p"); const at = t;
    noteUsage(cleanUsage({ requestId: `r${k}`, mode: "model", startedAt: at + 100, endedAt: at + 5000, inputTokens: 80000 + k * 10000, cachedTokens: 49537 }, "provider-manager"));
    const r = await g.read("p", at); assert.equal(r?.hook, true); t += 60e3; return info.at(-1);
  };
  for (let i = 0; i < STUCK_RUN; i++) assert.equal((await turn())?.on, true);
  assert.equal((await turn())?.on, false);
  globalThis.__duskProviderUsage = [];
});
