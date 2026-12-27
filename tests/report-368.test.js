// 신고 #368: 유미를 쓸 때 ⚡ 상자에 보조 요청의 숫자나 다른 답의 상자가 붙는다. 실제 엔진·실제 상자에 가짜 시계와 가짜 유미(통계는 답 2초 뒤 저장, 훅은 끝날 때 알림)를 붙여 본다
import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { createGemTail } from "../src/data/gemtail.js";
import { createCacheView } from "../src/data/cacheview.js";
import { pickStat } from "../src/engine/pmstats.js";
import { noteUsage, usageFromPm } from "../src/engine/providerusage.js";

const T0 = 1.79e12, LONG = "이 문장은 보낸 양을 채우는 긴 설정 글이에요. ".repeat(4200), MAIN = "gemini-4-carbon", AUX = "gemini-helium";
const flush = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setImmediate(r)); };
// hook: 유미 훅을 켰는지("old"면 알림 기능이 없는 옛 유미) · said: 앞 답에 적힌 모델
async function rig(t, { hook = false, said = MAIN } = {}) {
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: T0 }); globalThis.__duskProviderUsage = []; globalThis.__duskPmHook = hook === true ? { ok: true } : { ok: false, why: hook || "off" };
  t.after(() => { mock.timers.reset(); delete globalThis.__duskPmHook; globalThis.__duskProviderUsage = []; });
  const h = { hooks: {}, html: "" }, rows = {}, meta = {}, kv = new Map(); let saved = null, seq = 0;
  const local = { getItem: async (k) => (k === "pm_usage_stats" ? saved : null) }, message = [];
  const api = { bardWiki: { getDocuments() {} }, requestPluginPermission: async () => true, getLocalPluginStorage: async () => local, getFetchLogs: async () => [], pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { kv.set(k, v); } },
    getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getChatFromIndex: async () => ({ id: "chat", message }), addRisuScriptHandler: async (k, f) => { h.hooks[k] = f; }, removeRisuScriptHandler: async () => {} };
  h.g = createGemTail(api); h.v = createCacheView(api, { tail: h.g, docWait: 1, ensureDoc: async () => ({ querySelector: async () => ({ setInnerHTML: async (x) => { h.html = x; } }) }) }); await h.v.start();
  h.go = async (ms) => { for (let left = ms; left > 0; left -= 50) { mock.timers.tick(Math.min(50, left)); await flush(); } };
  // 유미가 요청 하나를 끝냄
  h.end = (model, input, cached, ms, { main = false } = {}) => { const r = rows[model] ??= { requests: 0, errors: 0, tokens: { uncachedInput: 0, cacheRead: 0, billableOutput: 0 }, durationMsSum: 0, cost: { reported: 0 } }; meta[model] = { name: model, apiModelId: model, provider: "gemini" };
    r.requests++; r.tokens.uncachedInput += input - cached; r.tokens.cacheRead += cached; r.tokens.billableOutput += 300; r.durationMsSum += ms;
    setTimeout(() => { saved = JSON.stringify({ days: { "2026-12-28": rows }, meta }); }, 2000);
    if (hook === true) noteUsage(usageFromPm({ requestId: `r${++seq}`, kind: main ? "main" : "auxiliary", mode: main ? "model" : "memory", outcome: { status: "success" }, metadata: { startedAt: Date.now() - ms, durationMs: ms, model: { modelId: model }, usage: { input, cacheRead: cached, uncachedInput: input - cached, output: 300 } } })); };
  h.end("gemini-warm", 10, 0, 10); await h.go(2100);   // 유미 통계가 이미 있는 상태
  h.send = async () => { const n = message.length; message.push({ role: "user", chatId: `u${n}`, data: `내 말 ${n}` });
    if (n === 0) message.unshift({ role: "char", chatId: "a", data: "첫 답이에요. 안녕하세요.", generationInfo: { model: `pluginmodel:::${said}` } });
    const out = await h.g.track([{ role: "system", content: LONG }, ...message.map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.data, memo: m.chatId }))], { message }, "chat", { autoFit: false }); h.g.noteOwn(out); };
  h.out = (s) => h.hooks.output(s); h.last = () => h.v.list().at(-1);
  h.reply = (model, data) => message.push({ role: "char", chatId: `a${message.length}`, data, generationInfo: { model: `pluginmodel:::${model}` } });
  return h;
}
const THINK = "<Thoughts>먼저 장면을 정리하자. 유리아는 지금 옥상에 있고 비가 온다.", BODY = "\n</Thoughts>\n" + Array.from({ length: 30 }, (_, i) => `유리아는 ${i}번째 계단을 내려오며 우산을 고쳐 들었다.`).join(" ");
// 본 답변: 3초부터 생각이 나오다 멈추고 30초에 이어져 34초에 끝남(입력 120,000). 보조 요청: 보낸 뒤 auxEnd에 끝남(14,432)
async function stall(t, { aux = null, main = MAIN, auxEnd = 5000, auxMs = 4000, ...o } = {}) {
  const h = await rig(t, o); await h.send(); await h.go(3000); await h.out(THINK); await h.go(auxEnd - 3000); if (aux) h.end(aux, 14432, 0, auxMs);
  await h.go(30000 - auxEnd); const mid = h.last()?.input ?? null; for (let i = 1; i <= 8; i++) { await h.out(THINK + BODY.slice(0, Math.ceil((BODY.length * i) / 8))); await h.go(500); }
  h.reply(main, THINK + BODY); h.end(main, 120000, 40802, 34000, { main: true }); await h.go(25000); const r = h.last(); await h.v.stop(); return { mid, input: r?.input ?? null, cached: r?.cached ?? null, n: h.v.list().length };
}
const RIGHT = { input: 120000, cached: 40802, n: 1 };
for (const [name, o] of [["알림 켬·보조 요청 없음", { hook: true }], ["알림 켬·다른 모델의 보조 요청", { hook: true, aux: AUX }], ["알림 켬·같은 모델의 보조 요청", { hook: true, aux: MAIN }],
  ["알림 끔·보조 요청 없음", {}], ["알림 끔·다른 모델의 보조 요청", { aux: AUX }], ["알림 끔·같은 모델의 보조 요청", { aux: MAIN }], ["알림 끔·모델을 막 바꾼 답", { said: AUX, aux: AUX }], ["알림 기능이 없는 옛 유미·다른 모델의 보조 요청", { hook: "old", aux: AUX }]])
  for (const [auxEnd, auxMs] of o.aux ? [[4000, 3000], [5000, 4000], [9000, 5500], [20000, 15000]] : [[5000, 4000]])
    test(`#368 생각하느라 멈춘 사이 보조 요청이 먼저 끝나도 본 답변의 숫자를 적는다 — ${name} (${auxEnd / 1000}초에 끝남)`, async (t) => { const { mid, ...r } = await stall(t, { ...o, auxEnd, auxMs }); assert.deepEqual(r, RIGHT); if (o.aux === AUX && o.said !== AUX) assert.equal(mid, null, "기다리는 동안에도 보조 요청의 숫자를 적지 않는다"); });
const say = (k) => Array.from({ length: 30 }, (_, i) => `${k}번째 밤, 유리아는 ${i * k + 2}번째 계단에서 우산을 고쳐 들었다.`).join(" ");
// 멈춤 없이 10초 걸린 답. 숫자가 상자에 적히기까지 걸린 시간을 돌려준다
async function plain(h, k, input, cached = 0) { await h.send(); const n = h.v.list().length; for (let i = 1; i <= 7; i++) { await h.go(1000); await h.out(say(k).slice(0, Math.ceil((say(k).length * i) / 7))); } h.reply(MAIN, say(k)); h.end(MAIN, input, cached, 7000, { main: true }); let ms = 0; while (h.v.list().length === n && ms < 20000) { await h.go(100); ms += 100; } return { input: h.last()?.input, ms }; }
test("#368 글을 PDF로 바꿔 보내는 유미(입력이 훨씬 작음)도 숫자가 나오고, 둘째 턴부터는 기다리지 않는다", async (t) => {
  const h = await rig(t), a = await plain(h, 1, 9000); assert.equal(a.input, 9000); assert.ok(a.ms < 9700, `첫 턴 ${a.ms}`);
  const b = await plain(h, 2, 9400); assert.equal(b.input, 9400); assert.ok(b.ms <= 3000, `둘째 턴 ${b.ms}`);
  const c = await plain(h, 3, 118000, 60000); assert.equal(c.input, 118000, "변환을 끄면 다시 원래 크기로"); const d = await plain(h, 4, 119000, 110000); assert.equal(d.input, 119000); assert.ok(d.ms <= 3000, `되돌린 뒤 ${d.ms}`); await h.v.stop();
});
test("#368 답은 끝났는데 유미가 아직 저장하지 않은 사이, 먼저 저장된 보조 요청을 본 답변으로 읽지 않는다", async (t) => {
  const h = await rig(t); await h.send(); await h.go(6000); h.end(AUX, 14432, 0, 5000); await h.go(3000); await h.out(say(5)); h.reply(MAIN, say(5)); await h.go(1200); h.end(MAIN, 120000, 90000, 10200, { main: true });   // 답 글이 다 온 뒤 연결이 1.2초 늦게 닫힘
  await h.go(1900); assert.equal(h.last(), undefined, "보조 요청만 저장된 때"); await h.go(6000); assert.equal(h.last().input, 120000); await h.v.stop();
});
test("#368 통계 줄 고르기: 크기와 이름이 둘 다 어긋나면 늦어도 받지 않고, 하나만 어긋나면 늦게 임시로만", () => {
  const row = (name, input, ms = 9000) => ({ req: 1, err: 0, ipc: 0, batch: 0, fresh: input, cached: 0, write: 0, out: 1, ms, costN: 0, cost: 0, everCached: true, meta: { name, apiModelId: name } }), at = { sentAt: 1e12, doneAt: 1e12 + 10000 };
  const p = (rows, o) => { const r = pickStat(rows, { ...at, ...o }); return r && [r.input, !!r.doubt]; }, big = row("aa", 100000), small = row("bb", 9000), o = { name: "pluginmodel:::aa", size: 90000 };
  assert.deepEqual(p([big, small], o), [100000, false]); assert.equal(p([small], { ...o, late: true }), null, "둘 다 어긋남"); assert.equal(p([small], { size: 90000 }), null); assert.deepEqual(p([small], { size: 90000, late: true }), [9000, true], "이름을 모르면 늦게");
  assert.equal(p([row("aa", 9000)], o), null); assert.deepEqual(p([row("aa", 9000)], { ...o, late: true }), [9000, true]); assert.equal(p([row("cc", 95000), small], o), null); assert.deepEqual(p([row("cc", 95000), small], { ...o, late: true }), [95000, true], "모델 그룹·막 바꾼 모델");
  assert.equal(p([row("aa", 95000), row("aa", 99000)], { ...o, late: true }), null, "가릴 수 없으면 비워 둔다"); assert.deepEqual(p([row("aa", 9000), small], { name: "pluginmodel:::aa" }), [9000, false], "보낸 양을 모르면 예전처럼 이름으로");
});

// ② 다른 답의 상자가 붙음. 상자의 숫자로 어느 답의 것인지 가린다
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), chars = (k, n) => { let s = k * 7919 + 13; return Array.from({ length: n }, () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return String.fromCharCode(0xac00 + s % 11000) + (s % 5 ? "" : " "); }).join(""); };
async function boxes(message = []) {
  const hooks = {}, kv = new Map(); let sent, at = 0; const h = { message };
  const api = { pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { kv.set(k, v); } }, getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getChatFromIndex: async () => ({ id: "c", message }), addRisuScriptHandler: async (k, f) => { hooks[k] = f; }, removeRisuScriptHandler: async () => {} };
  const tail = { setOnSent: (f) => { sent = f; }, read: async (key, a) => ({ input: 100000, cached: a * 1000, info: {} }), denied: () => false, viaPlugin: () => false };
  h.open = async () => { h.v = createCacheView(api, { tail, quietMs: 10, retry: [0], docWait: 2, wireRetry: [0], ensureDoc: async () => ({ querySelector: async () => null }) }); await h.v.start(); };
  h.turn = async (text) => { message.push({ role: "user", data: "말" }); sent({ key: "c", sentAt: ++at, n: at }); await hooks.output(text); message.push({ role: "char", data: text }); await wait(60); return at; };
  h.box = async (t) => { const o = await hooks.display(t), m = /캐시 (\d+)%/.exec(o); return m ? Number(m[1]) : /x-dusk="cache"/.test(o) ? "새 자리" : null; };
  h.reload = async () => { await h.v.stop(); await h.open(); }; await h.open(); return h;
}
const STATUS = `[상태창] ${chars(999, 420)}\n`, ans = (k) => `${chars(k, 200)}\n${STATUS}${chars(k + 500, 260)}`;
test("#368 상태창이 같은, 기록 없는 옛 답에 최근 답의 상자를 붙이지 않는다(기록이 하나뿐이어도·앱을 다시 켜도)", async () => {
  const h = await boxes([{ role: "char", data: ans(1) }, { role: "user", data: "말" }, { role: "char", data: ans(2) }]); await h.turn(ans(3));
  assert.deepEqual([await h.box(ans(1)), await h.box(ans(2)), await h.box(ans(3))], [null, null, 1]); await h.turn(ans(4)); await h.reload(); await h.turn(ans(5));
  assert.deepEqual([await h.box(ans(1)), await h.box(ans(2)), await h.box(ans(3)), await h.box(ans(4)), await h.box(ans(5))], [null, null, 1, 2, 3]); await h.v.stop();
});
test("#368 새 답의 생각이 앞 답을 옮겨 쓰고 화면에서 숨겨져도 저마다 제 상자", async () => {
  const h = await boxes(), body = (k) => chars(k, 500), copy = `<Thoughts>앞 장면을 다시 보자. ${body(1)} 이제 이어 쓰자.</Thoughts>\n`; await h.turn(body(1)); await h.turn(copy + body(2));
  assert.deepEqual([await h.box(body(1)), await h.box(body(2)), await h.box(copy + body(2))], [1, 2, 2]); await h.reload(); assert.deepEqual([await h.box(body(1)), await h.box(body(2))], [1, 2], "다시 켜도"); await h.v.stop();
});
test("#368 첫 줄만 남고 본문이 번역된 답은 제 상자, 앞 답을 이어 쓴 답은 새 상자·앞 답은 앞 상자", async () => {
  const first = "폭풍이 지나간 등대 아래에서 두 사람이 오래도록 나누었던 조용한 약속", h = await boxes([{ role: "char", data: chars(70, 400) }]); await h.turn(`${first}\n${chars(71, 500)}`);
  assert.equal(await h.box(`${first}\n${"The lighthouse keeper walked down the stairs. ".repeat(12)}`), 1); assert.equal(await h.box(chars(70, 400)), null);
  await h.turn(`${first}\n${chars(71, 500)}\n${chars(72, 500)}`); assert.equal(await h.box(`${first}\n${chars(71, 500)}\n${chars(72, 500)}`), 2); assert.equal(await h.box(`${first}\n${chars(71, 500)}`), 1); await h.v.stop();
});
