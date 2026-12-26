// 신고 #350: 다음 턴에 캐시가 새로 시작될지 미리 알리기
import test from "node:test";
import assert from "node:assert/strict";
import { forecastBreak, likelyNext, DUE } from "../src/engine/breakforecast.js";
import { cutUntil } from "../src/engine/historytrim.js";
import { createLedger, ledgerFromJSON, ledgerToJSON } from "../src/engine/appendledger.js";
import { createCacheView, AHEAD_KEY } from "../src/data/cacheview.js";
import { AHEAD_TEXT, holderClass } from "../src/engine/cacheview.js";
import { run } from "../tools/sim/cache-pipeline.mjs";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const talk = (n, len = 200) => Array.from({ length: n }, (_, i) => ({ role: i % 2 ? "char" : "user", data: "가".repeat(i % 2 ? len : 20), chatId: "m" + i }));
const M = (o) => ({ lim: 1e6, held: -1, lag: 0, fixed: 0, mem: 0, resp: 0, rMax: 0, ...o });

test("다음에 올 말은 최근 내 말 가운데 중간 길이로 본다", () => {
  const l = ["가", "가".repeat(500), "가".repeat(30), "가".repeat(20), "가".repeat(40)].map((data) => ({ role: "user", data }));
  assert.equal(likelyNext(l).data.length, 30); assert.equal(likelyNext([]).data, "");
});
test("한도에 여유가 있으면 조용하고, 다음 말에서 넘으면 자르기를 예고한다", () => {
  const msgs = talk(40), next = [...msgs, likelyNext(msgs)];
  assert.equal(forecastBreak(msgs, M({ n: 39 })), null);
  let lim = 100; while (cutUntil(next, { held: -1, limit: lim, coveredAt: 40, early: 1 }).moved) lim += 50;
  assert.equal(forecastBreak(msgs, M({ n: 39, lim })), null); assert.deepEqual(forecastBreak(msgs, M({ n: 39, lim: lim - 50 })), { why: "trim", cut: DUE });
});
test("쌓인 기억 글이 다음 턴에 넘칠 때만 예고하고, 이번 답의 값이 아니면 자르기는 말하지 않는다", () => {
  const msgs = talk(40), P = { tok: 100, near: true, next: false, k: 1, loose: 1 };
  assert.equal(forecastBreak(msgs, null, P), null, "near만으로는 말하지 않는다"); assert.deepEqual(forecastBreak(msgs, null, { ...P, next: true }), { why: "ledger" });
  assert.equal(forecastBreak(msgs, M({ n: 20, lim: 100 })), null, "지난 턴에 적은 값");
  assert.equal(forecastBreak([...msgs, { role: "user", data: "가" }], M({ n: 40, lim: 100 })), null, "답이 오기 전");
});
test("쌓기 기록을 저장했다 읽어도 예고 값 때문에 깨지지 않는다", () => { const L = createLedger(); L.next = true; assert.ok(ledgerFromJSON(JSON.parse(JSON.stringify(ledgerToJSON(L))))); });

test("예고한 턴에는 정말 새로 시작하고, 예고하지 않으면 예전과 똑같이 보낸다", async () => {
  const sc = () => ({ model: "gemini-4-pro", old: 40, turns: 9, limit: 40000, inject: {}, risuMaxTok: 60000, mcInfo: true, replyN: 60 }), say = new Map();
  const log = console.log; console.log = () => {}; let a, b, c;
  try { a = await run(sc()); b = await run({ ...sc(), onReply: ({ inj, chat }) => { inj.forecast("c", chat, 0, { promise: false }); } }); c = await run({ ...sc(), onReply: ({ inj, chat, turn }) => { say.set(turn + 1, inj.forecast("c", chat, 0)); } }); } finally { console.log = log; }
  const sig = (l) => l.map((r) => [r.turn, r.allTok, r.g4miss]).join();
  assert.equal(sig(a), sig(b), "보기만 하면 요청이 달라지지 않는다");
  const told = c.filter((r) => say.get(r.turn)); assert.ok(told.length > 0, "예고가 나온 턴이 있어야 한다"); for (const r of told) assert.ok(r.g4miss, `${r.turn}턴은 예고했으니 새로 시작해야 한다`);
});

function page() {
  const els = new Map(), doc = { querySelector: async (s) => { for (const c of s.split(",").map((x) => x.trim())) if (c.startsWith(".") && els.has(c.slice(1))) return els.get(c.slice(1)); return null; } };
  const put = (c) => { const el = { html: "", setInnerHTML: async (h) => { el.html = h; for (const [, k] of h.matchAll(/class="(dusk-cache-[^"]+)"/g)) put(k); } }; els.set(c, el); return el; };
  return { doc, put, els };
}
const TXT = ["유우카는 서류를 정리하다가 고개를 들었다. 선생님, 또 늦으셨네요.", "노아는 창가에서 조용히 웃으며 찻잔을 내려놓았다. 오늘은 비가 오네요."];
async function boot({ store = {}, f = async () => ({ why: "trim" }), cached = 18000 } = {}) {
  const p = page(), hooks = {}, said = [], kv = new Map(Object.entries(store)); let sent; const chat = { id: "t", message: [{ role: "user", data: "응" }, { role: "char", data: TXT[0], chatId: "a" }] };
  const v = createCacheView({ pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, x) => { kv.set(k, x); } }, addRisuScriptHandler: async (k, g) => { hooks[k] = g; }, getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getChatFromIndex: async () => chat },
    { tail: { setOnSent: (g) => { sent = g; }, read: async () => ({ gemini: true, input: 20000, cached }), denied: () => false }, quietMs: 1, retry: [0], wireRetry: [0], ensureDoc: async () => p.doc, say: async (t) => { said.push(t); }, forecast: f });
  await v.start(); const turn = async (i) => { sent({ key: "c|t", sentAt: 1e6 + i * 6e4, n: 3 + i }); await hooks.output(TXT[i]); const html = await hooks.display(TXT[i]), c = /class="(dusk-cache-[^"]+)"/.exec(html)?.[1]; if (c) p.put(c); await wait(60); return c; };
  return { v, p, hooks, said, kv, turn, sent: (i) => sent({ key: "c|t", sentAt: 1e6 + i * 6e4, n: 3 + i }) };
}
test("마지막 답 상자 아래에 예고가 뜨고, 다시 그려도 남고, 다음 말을 보내면 상자는 두고 예고만 지운다", async () => {
  const h = await boot(), c = await h.turn(0), slot = () => h.p.els.get(`${c}-ahead`).html;
  assert.ok(slot().includes(AHEAD_TEXT[0])); assert.ok(h.v.aheadOf("c|t")); assert.ok((await h.hooks.display(TXT[0])).includes(AHEAD_TEXT[1])); assert.equal(h.said.length, 0);
  const box = h.p.els.get(c).html; h.sent(1); await wait(10); assert.equal(slot(), ""); assert.equal(h.p.els.get(c).html, box, "상자는 다시 그리지 않는다"); assert.ok(!(await h.hooks.display(TXT[0])).includes(AHEAD_TEXT[0])); await h.v.stop();
});
test("새로 시작할 일이 없거나, 설정을 껐거나, 캐시가 한 번도 안 된 채팅이면 말하지 않는다", async () => {
  let n = 0; const f = async () => { n++; return null; };
  const a = await boot({ f }), c = await a.turn(0); assert.equal(a.p.els.get(`${c}-ahead`).html, ""); assert.equal(n, 1); await a.v.stop();
  n = 0; const b = await boot({ f, store: { [AHEAD_KEY]: "off" } }); await b.turn(0); assert.equal(n, 0, "꺼 두면 약속도 하지 않는다"); await b.v.stop();
  const d = await boot({ f, cached: 0 }); await d.turn(0); assert.equal(n, 0); await d.v.stop();
});
test("켜 둔 채 끄면 떠 있던 예고도 사라지고, 상자를 숨긴 사람에게는 알림으로 말한다", async () => {
  const h = await boot(), c = await h.turn(0); await h.v.setAhead(false); await wait(10); assert.equal(h.p.els.get(`${c}-ahead`).html, ""); assert.equal(h.kv.get(AHEAD_KEY), "off"); await h.v.stop();
  const q = await boot({ store: { "dusk.ui.cacheBox": "off" } }); await q.turn(0); assert.equal(q.said.length, 1); assert.ok(q.said[0].includes(AHEAD_TEXT[0])); await q.v.stop();
});
test("클래스 이름이 상자 자리와 겹치지 않는다", () => assert.notEqual(holderClass("a"), `${holderClass("a")}-ahead`));
