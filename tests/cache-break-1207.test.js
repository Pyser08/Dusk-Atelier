// 12-07 캐시 끊김 점검: 캐시 칸 없는 응답·말 없는 요청·새로고침 첫 요청·두 채팅 저장
import test from "node:test";
import assert from "node:assert/strict";
import { createGemTail } from "../src/data/gemtail.js";
import { insertBlock } from "../src/engine/memoryinject.js";
import { LAYOUT } from "../src/engine/gemtail.js";
const S = (c) => ({ role: "system", content: c }), U = (c) => ({ role: "user", content: c }), A = (c) => ({ role: "assistant", content: c });
const G = "https://openrouter.ai/api/v1/chat/completions";
const req = () => insertBlock([S("본문"), U("U0"), A("A0"), U("끝")], "[Dusk Memory]\n기억", "end");
const wait = (ms = 2) => new Promise((r) => setTimeout(r, ms));
function mk(response, kv = new Map()) {
  let t = 1e6, got = null;
  const api = { requestPluginPermission: async () => true, getFetchLogs: async () => [{ url: G, body: `{"model":"google/gemini-3.8-flash","messages":"[Dusk Memory] x"}`, response, timestamp: t }], pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { kv.set(k, v); } } };
  const g = createGemTail(api, { now: () => t }); g.setOnSent((x) => { got = x; });
  return { g, kv, tick: () => { t += 10; }, got: () => got };
}
test("캐시 칸을 아예 안 주는 곳은 '효과 없음'으로 세지 않는다(순서가 15턴마다 뒤집히지 않게)", async () => {
  const h = mk('{"usage":{"prompt_tokens":10000}}');
  for (let i = 0; i < 8; i++) { h.tick(); await h.g.apply(req(), {}, "c"); await wait(); await h.g.read("c", h.got().sentAt); if (i >= 2) assert.equal(h.got().fallback, 0, `턴 ${i}`); }
});
test("캐시 칸이 0으로 오면 예전처럼 세서 원래 순서로", async () => {
  const h = mk('{"usage":{"prompt_tokens":10000,"prompt_tokens_details":{"cached_tokens":0}}}'); let fb = 0;
  for (let i = 0; i < 8; i++) { h.tick(); await h.g.apply(req(), {}, "c"); await wait(); await h.g.read("c", h.got().sentAt); fb = Math.max(fb, h.got().fallback); }
  assert.ok(fb > 0);
});
test("말이 없는 요청(그림만 등)도 맞춘 모양 그대로 보낸다", async () => {
  const h = mk('{"usage":{"prompt_tokens":10000,"prompt_tokens_details":{"cached_tokens":9000}}}');
  for (let i = 0; i < 3; i++) { h.tick(); await h.g.apply(req(), {}, "c"); await wait(); await h.g.read("c", h.got().sentAt); }
  h.tick(); const out = await h.g.track([S("본문"), A("A0"), S("[Dusk · x] 메모"), U(" ")], {}, "c");
  assert.ok(out.some((m) => m.content === LAYOUT), "layout 안내 유지"); assert.ok(!out.some((m, i) => i > 1 && m.role === "system" && m.content.startsWith("[Dusk ·")), "Dusk 글은 user로");
});
test("새로고침 뒤 첫 요청이 기억 없는 요청이어도 저장된 판정으로 바로 맞춘다", async () => {
  const kv = new Map(), h = mk('{"usage":{"prompt_tokens":10000,"prompt_tokens_details":{"cached_tokens":9000}}}', kv);
  for (let i = 0; i < 3; i++) { h.tick(); await h.g.apply(req(), {}, "c"); await wait(); await h.g.read("c", h.got().sentAt); }
  await wait(900);
  const h2 = mk("{}", kv); h2.tick(); const out = await h2.g.track([S("본문"), U("U0"), A("A0"), S("[Dusk · x] 메모"), U("다음")], {}, "c");
  assert.ok(out.some((m) => m.content === LAYOUT)); assert.equal(h2.got().moved, true);
});
test("두 채팅이 0.8초 안에 저장해도 둘 다 남는다", async () => {
  const h = mk('{"usage":{"prompt_tokens":10000,"prompt_tokens_details":{"cached_tokens":9000}}}');
  h.tick(); await h.g.apply(req(), {}, "a"); h.tick(); await h.g.apply(req(), {}, "b"); await wait(1000);
  const saved = JSON.parse(h.kv.get("dusk-cache-ledger")); assert.deepEqual(Object.keys(saved.chats).sort(), ["a", "b"]);
});
