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
test("캐시 칸이 0으로 와도 순서는 되돌리지 않는다(12-09)", async () => {
  const h = mk('{"usage":{"prompt_tokens":10000,"prompt_tokens_details":{"cached_tokens":0}}}'); let fb = 0;
  for (let i = 0; i < 8; i++) { h.tick(); await h.g.apply(req(), {}, "c"); await wait(); await h.g.read("c", h.got().sentAt); fb = Math.max(fb, h.got().fallback); }
  assert.equal(fb, 0);
});
test("말이 없는 요청(그림만 등)도 맞춘 모양 그대로 보낸다", async () => {
  const h = mk('{"usage":{"prompt_tokens":10000,"prompt_tokens_details":{"cached_tokens":9000}}}');
  for (let i = 0; i < 3; i++) { h.tick(); await h.g.apply(req(), {}, "c"); await wait(); await h.g.read("c", h.got().sentAt); }
  h.tick(); const out = await h.g.track([S("본문"), A("A0"), S("[Dusk · x] 메모"), U(" ")], {}, "c");
  assert.ok(out.some((m) => String(m.content).endsWith(LAYOUT)), "layout 안내 유지(옮긴 Dusk 글 끝)"); assert.ok(!out.some((m, i) => i > 1 && m.role === "system" && m.content.startsWith("[Dusk ·")), "Dusk 글은 user로");
});
test("새로고침 뒤 첫 요청이 기억 없는 요청이어도 저장된 판정으로 바로 맞춘다", async () => {
  const kv = new Map(), h = mk('{"usage":{"prompt_tokens":10000,"prompt_tokens_details":{"cached_tokens":9000}}}', kv);
  for (let i = 0; i < 3; i++) { h.tick(); await h.g.apply(req(), {}, "c"); await wait(); await h.g.read("c", h.got().sentAt); }
  await wait(900);
  const h2 = mk("{}", kv); h2.tick(); const out = await h2.g.track([S("본문"), U("U0"), A("A0"), S("[Dusk · x] 메모"), U("다음")], {}, "c");
  assert.ok(out.some((m) => String(m.content).endsWith(LAYOUT))); assert.equal(h2.got().moved, true);
});
test("두 채팅이 0.8초 안에 저장해도 둘 다 남는다", async () => {
  const h = mk('{"usage":{"prompt_tokens":10000,"prompt_tokens_details":{"cached_tokens":9000}}}');
  h.tick(); await h.g.apply(req(), {}, "a"); h.tick(); await h.g.apply(req(), {}, "b"); await wait(1000);
  const saved = JSON.parse(h.kv.get("dusk-cache-ledger")); assert.deepEqual(Object.keys(saved.chats).sort(), ["a", "b"]);
});
// 12-08 캐시 깨짐(4명+): layout 안내가 맨 앞 칸으로 들어가 판정 전 턴(없음) → 판정 뒤 턴(있음)에서 앞부분이 바뀌었다
import { addLayout as addLayout1208, fitGemini as fit1208, TAIL_MARK as TM1208 } from "../src/engine/gemtail.js";
test("layout 안내는 프롬프트 앞부분을 바꾸지 않는다(새 채팅 첫 턴 → 판정 뒤)", () => {
  const conv = [S("본문"), U("U0"), A("A0"), U("U1"), A("A1"), S("[Dusk Memory]\n기억"), U("다음")];
  const plain = conv, fitted = fit1208(conv);
  const flat = (m) => m.map((x) => `<${x.role}>${x.content}`).join("");
  const a = flat(plain), b = flat(fitted); let k = 0; while (a[k] === b[k]) k++;
  assert.ok(a.slice(0, k).includes("A1"), "대화 끝까지 같은 앞부분: " + b.slice(k, k + 60));
  assert.ok(!fitted.some((m) => m.content === LAYOUT), "맨 앞 목차 칸 없음");
  assert.equal(fitted.filter((m) => String(m.content).includes(LAYOUT)).length, 1, "옮긴 글 끝에 한 번");
  const old = [S("본문"), S(LAYOUT), U("U0"), U(TM1208 + "x")];
  assert.ok(!addLayout1208(old).some((m) => m.content === LAYOUT), "예전 맨 앞 목차 칸은 뺀다");
  assert.deepEqual(addLayout1208([S("본문"), U("U0")]), [S("본문"), U("U0")], "옮긴 글이 없으면 안 넣는다");
});

// 12-09 캐시 불안정: 플러그인 프로바이더(유미 등)는 요청 기록에 안 남아 캐시 맞춤이 영영 안 켜졌고, 새 채팅 첫 턴도 원래 순서였다
test("응답 메시지의 모델 이름으로 첫 요청부터 맞추고, 보조 호출 기록이 판정을 뒤집지 않는다", async () => {
  let t = 1e6, got = null; const logs = [];
  const g = createGemTail({ requestPluginPermission: async () => true, getFetchLogs: async () => logs.slice() }, { now: () => t });
  g.setOnSent((x) => { got = x; });
  const yumi = { message: [{ role: "char", data: "답", generationInfo: { model: "pluginmodel:::[PM] gemini-3.8-flash (Vertex AI)" } }] };
  const first = await g.apply(req(), yumi, "c"); assert.equal(got.moved, true, "첫 요청부터 맞춤");
  assert.notDeepEqual(first, req());
  // 기록엔 기억 기록기 같은 보조 호출(다른 모델, 같은 내 말)만 남는다
  logs.unshift({ url: "https://api.anthropic.com/v1/messages", body: JSON.stringify({ model: "claude-haiku-5-5", messages: [{ role: "user", content: "끝 [Dusk Memory] x" }] }), response: '{"usage":{"input_tokens":100}}', timestamp: t + 5 });
  for (let i = 0; i < 4; i++) { t += 60e3; await g.apply(req(), yumi, "c"); await wait(); await g.read("c", got.sentAt); assert.equal(got.moved, true, `턴 ${i} 그대로 맞춤`); }
  assert.equal(g.geminiFor("c", yumi), true);
  // 프로바이더 안에서 Claude로 바꾸면 따라간다
  const claude = { message: [{ role: "char", data: "답", generationInfo: { model: "pluginmodel:::[PM] claude-opus-5-5 (Anthropic)" } }] };
  t += 60e3; await g.apply(req(), claude, "c"); assert.equal(got.moved, true, "12-10 #147: 판정 없이 토글대로 — Claude로 바꿔도 맞춤");
});
