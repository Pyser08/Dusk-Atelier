// 12-23 신고 #327·#328·제보: 저장소·봇 읽기가 늦어도 답 글은 먼저 보이고, 상자는 읽기가 끝난 뒤 그 자리에 붙는다
import test from "node:test";
import assert from "node:assert/strict";
import { createLateBox, pushBox, LATE_MS } from "../src/data/latebox.js";
import { createLoreLog, } from "../src/data/lorelog.js";
import { createTurnInfo } from "../src/data/turninfo.js";
import { headKey } from "../src/engine/lorelog.js";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const page = () => { const put = []; return { put, doc: () => ({ denied: () => false, wait: async () => ({ querySelector: async (s) => (/dusk-late-/.test(s) ? { setInnerHTML: async (h) => void put.push(h) } : null) }) }) }; };
const boxOf = (ms, html = "<b>상자</b>") => async (ctx) => { await sleep(ms); pushBox(ctx, html); return "글" + html; };

test("빨리 끝나면 예전처럼 글과 상자가 같이 나온다", async () => {
  const p = page(), b = createLateBox({ doc: p.doc, waitMs: 60 });
  assert.equal(await b.run("글", boxOf(5)), "글<b>상자</b>"); await sleep(20); assert.equal(p.put.length, 0);
});
test("늦으면 글을 먼저 주고, 다 읽은 뒤 빈 자리에 상자를 한 번만 채운다", async () => {
  const p = page(), b = createLateBox({ doc: p.doc, waitMs: 30 }), t = Date.now(), out = await b.run("글", boxOf(600));
  assert.ok(Date.now() - t < 500, "상자(600ms)를 기다리지 않는다"); assert.match(out, /^글\n\n<div class="dusk-late-[a-z0-9]+" x-dusk="late"><\/div>$/); assert.equal(p.put.length, 0);
  await sleep(900); assert.deepEqual(p.put, ["<b>상자</b>"]);
});
test("붙일 상자가 없으면 화면을 건드리지 않고, 나중 일(이름 찾기)은 채운 뒤에만 한다", async () => {
  const p = page(), b = createLateBox({ doc: p.doc, waitMs: 20 }), did = [];
  await b.run("글", async () => { await sleep(60); return "글"; }); await sleep(80); assert.equal(p.put.length, 0);
  await b.run("글", async (ctx) => { await sleep(60); assert.equal(ctx.late, true); ctx.after.push(() => did.push(p.put.length)); pushBox(ctx, "x"); return "글x"; }); assert.deepEqual(did, []); await sleep(100); assert.deepEqual(did, [1]);
});
test("화면 권한이 없으면 나중에 채울 수 없으니 상자를 기다린다(3초까지)", async () => {
  for (const doc of [null, () => null, () => ({ denied: () => true, wait: async () => null })]) { const b = createLateBox({ doc, waitMs: 20, noDocMs: 400 }); assert.equal(await b.run("글", boxOf(120)), "글<b>상자</b>"); }
  const b = createLateBox({ doc: null, waitMs: 20, noDocMs: 60 }); assert.match(await b.run("글", boxOf(300)), /^글\n\n<div class="dusk-late-/);
});
test("안쪽이 실패해도 글은 그대로 나온다", async () => { assert.equal(await createLateBox({}).run("글", async () => { throw new Error("x"); }), "글"); });

test("로어북 상자: 앞 처리(게이지·일기)가 3초 걸려도 답은 0.5초 안에 보이고 상자가 뒤따른다", async () => {
  const p = page(), text = "민지가 웃으며 손을 흔들었다. 오늘은 학교 축제가 열리는 날이었다.", kv = new Map([["dusk-lore-log", JSON.stringify({ v: 1, recs: [{ id: "r", at: 1, head: headKey(text), method: "prompt", entries: [{ n: "학교", s: "캐릭터", w: "키 일치" }] }] })]]), real = {};
  const api = { getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => ({ chaId: "c", chats: [{ message: [] }] }), getDatabase: async () => ({}), addRisuScriptHandler: async (t, f) => void (real[t] = f), pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async () => {} } };
  const log = createLoreLog(api, { loreRuntime: null, lateDoc: p.doc, above: async (t) => { await sleep(700); return t; } }); await log.start();
  const t0 = Date.now(), out = await real.display(text); assert.ok(Date.now() - t0 < LATE_MS + 200, `${Date.now() - t0}ms`); assert.ok(out.startsWith(text)); assert.match(out, /dusk-late-/); assert.doesNotMatch(out, /x-dusk="lore"/);
  await sleep(700); assert.equal(p.put.length, 1); assert.match(p.put[0], /x-dusk="lore"/);
});
test("주사위: 늦은 뒤에는 최근 주사위를 가져가지 않고, 다음에 그릴 때 붙는다 · 표시를 끄면 아무것도 읽지 않는다", async () => {
  const text = "문을 힘껏 밀자 경첩이 비명을 지르며 열렸다.", p = page(); let slow = 600, chats = 0;
  const kv = new Map([["dusk.ui.diceShow", "on"]]), at = Date.now();
  const api = { getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => ({ chaId: "c", chats: [] }), getDatabase: async () => ({}), getChatFromIndex: async () => { chats++; await sleep(slow); return { message: [{ role: "char", data: text }] }; }, addRisuScriptHandler: async () => {}, addRisuReplacer: async () => {}, pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => void kv.set(k, v) } };
  const ti = createTurnInfo(api, { lateDoc: p.doc, chip: false, diceSource: () => ({ at, rolls: [{ name: "힘", value: 15, dc: 10, ok: true }], total: 15, value: 15, text: "15" }) }); await ti.start();
  const first = await ti.onDisplay(text); assert.match(first, /dusk-late-/); await sleep(700); assert.equal(p.put.length, 0, "늦은 턴엔 가져가지 않음");
  slow = 0; const again = await ti.onDisplay(text); assert.match(again, /x-dusk="dice"/);
  await ti.setDiceShow(false); const n = chats; assert.equal(await ti.onDisplay(text), text); assert.equal(chats, n);
});
