// 12-26 캐싱 강화: 되감기(앞 요청에서 이어 붙이기) · 내 말을 지우는 프롬프트에서 앞이 밀림 · 늘 저장(눌러 담기) · 오래 쉰 턴 · 되살린 글 바꾸는 때
import test from "node:test";
import assert from "node:assert/strict";
import { run } from "../tools/sim/cache-pipeline.mjs";
import { checkSeed } from "../tools/sim/fuzz-rewind.mjs";
import { addSnap, leftOf, perTurn, snapAlive, toSave, SNAP_MAX, SNAP_MS } from "../src/engine/rewind.js";
import { backRate, countBack, capFor } from "../src/engine/cachelearn.js";
import { holdFront, slidOff } from "../src/engine/holdfront.js";
import { slidFront, firstInRequest, memoIds } from "../src/engine/historytrim.js";
import { packText, readPacked } from "../src/data/packstore.js";
import { createGemTail } from "../src/data/gemtail.js";
import { tagTalk, untag, alike } from "../src/engine/tagtalk.js";
import { verdict, cacheNote } from "../src/engine/cacheview.js";

const G4 = "gemini-4-pro";
const quiet = async (sc) => { const l = console.log; console.log = () => {}; try { return await run(sc); } finally { console.log = l; } };
// 캐시가 하나도 안 걸린 턴: 직전 요청도, 앞서 보낸 요청도 통째로 이어지지 않는다
const missed = (r) => r.filter((x) => x.pct >= 0 && x.tailTok > 2050 && !x.oldTok).map((x) => x.turn);

// 매 턴 다른 로어북이 켜지는 채팅. 8턴째에 세 턴 전 답을 고치고, 12턴째에 세 턴을 지운다 — 되감기가 없으면 8턴째가 깨진다
const LORE = (r, t) => { const o = r.map((m) => ({ ...m })); for (const k of [t % 5, ((t * 3 + 1) % 7) + 5]) o.splice(1, 0, { role: "system", content: `로어북 ${k}번 장소\n` + `장소 ${k}의 설명 `.repeat(60) }); return o; };
const EDITS = { turns: 14, old: 10, edit: LORE, at: { 8: { editOld: 27 }, 12: { deleteMany: 6 } } };
test("앞서 보낸 말을 고치거나 여러 턴을 지워도, 앞 요청에서 이어 붙여 깨지지 않는다", async () => {
  const r = await quiet({ model: G4, ...EDITS }); assert.deepEqual(missed(r), []); assert.deepEqual(r.filter((x) => x.rw > 0).map((x) => x.turn), [8, 12]);
});
test("이름을 모르는 프로바이더 플러그인 모델도 되감는다", async () => {
  const r = await quiet({ model: "[PM] 내 모델", g4: true, ...EDITS }); assert.deepEqual(missed(r), []); assert.deepEqual(r.filter((x) => x.rw > 0).map((x) => x.turn), [8, 12]);
});
test("새로고침한 바로 그 턴에 고쳐도 저장해 둔 앞 요청으로 돌아간다", async () => {
  const r = await quiet({ model: G4, ...EDITS, at: { 8: { reload: true, editOld: 27 } } }); assert.deepEqual(missed(r), []); assert.ok(r.some((x) => x.turn === 8 && x.rw > 0), "8턴째에 되감아야 함");
});
test("고친 말·지운 말은 되감은 요청에 남지 않는다(무작위 채팅)", async () => {
  const bad = []; let turns = 0, back = 0; for (const [s, every] of [[7101, 0], [7104, 3], [7107, 0]]) { const o = await checkSeed(s, every); bad.push(...o.bad); turns += o.turns; back += o.rewinds; }
  assert.ok(turns > 30); assert.ok(back > 0, "되감은 턴이 있어야 함"); assert.deepEqual(bad, []);
});
test("쌓인 글이 한도를 넘으면 덜 쌓였던 앞 요청으로 돌아간다(새로 시작보다 쌀 때만)", async () => {
  const lore = (r, t) => { const o = r.map((m) => ({ ...m })); for (let k = t * 5 + 1; k > t * 5 - 10; k--) if (k > 0) o.splice(1, 0, { role: "system", content: `로어북 ${k}번 장소\n` + `장소 ${k}의 자세한 설명 `.repeat(200) }); return o; };
  const r = await quiet({ model: G4, turns: 24, old: 40, mcMax: 1000000, edit: lore }); assert.deepEqual(missed(r), []); assert.ok(r.some((x) => /덜 쌓였던 앞 요청/.test(x.ap)));
  const base = { cap: 90000, cellCap: 200000, g: 8000, gc: 0, cl: 0, all: 200000 };
  assert.ok(perTurn({ ...base, n: 20000, fresh: 20000, p: 0.9 }) < perTurn({ ...base, n: 0, fresh: 200000, p: 1 }), "대화가 길면 되감기가 싸다");
  assert.ok(perTurn({ ...base, n: 70000, fresh: 20000, p: 0.1 }) > perTurn({ ...base, n: 0, fresh: 200000, p: 1 }), "캐시가 안 남는 연결이면 새로 시작이 싸다");
});
test("되감을 곳: 시간이 지난 것은 버리고, 가까운 것부터 남긴다", () => {
  const cell = (role, id, t, raw = null) => ({ role, content: t, memo: id, ...(raw ? { raw } : {}) }), S = (k) => ({ prev: Array.from({ length: k }, (_, i) => cell(i % 2 ? "assistant" : "user", "m" + i, "글" + i, "r" + i)), sent: new Set(), chars: 0 }), l = [];
  for (let i = 1; i <= 30; i++) addSnap(l, S(i * 2), { at: i * 60e3, key: "u:" + i }); assert.equal(l.length, SNAP_MAX); assert.equal(l.at(-1).key, "u:30"); assert.equal(l.at(-6).key, "u:25");
  addSnap(l, S(60), { at: 31 * 60e3, key: "u:30" }); assert.equal(l.length, SNAP_MAX, "같은 요청을 다시 보내면 갈아 넣는다");
  assert.ok(toSave(l).length <= 4); assert.equal(leftOf(S(4).prev, S(8).prev), 0); assert.ok(leftOf(S(8).prev, S(4).prev) > 0);
  assert.equal(snapAlive(l.at(-1), (id) => "r" + id.slice(1)), true); assert.equal(snapAlive(l.at(-1), (id) => (id === "m3" ? "고침" : "r" + id.slice(1))), false); assert.equal(snapAlive(l.at(-1), (id) => (id === "m5" ? null : "r" + id.slice(1))), false);
  addSnap(l, S(70), { at: 31 * 60e3 + SNAP_MS + 1, key: "u:35" }); assert.deepEqual(l.map((x) => x.key), ["u:35"], "60분 지난 것은 버린다");
});
test("되감은 턴의 실제 캐시를 세어 다음 판단에 쓴다", () => {
  let b = null; for (let i = 0; i < 3; i++) b = countBack(b, { cached: 0, tok: 50000 }); assert.equal(backRate(b).dead, true); assert.ok(backRate(b).p < 0.6);
  b = null; for (let i = 0; i < 3; i++) b = countBack(b, { cached: 48000, tok: 50000 }); assert.equal(backRate(b).sure, true); assert.equal(backRate(null).dead, false);
  assert.ok(capFor({ base: 300000, grown: 200000, turns: 10, p: 0.05, soft: true }) < capFor({ base: 300000, grown: 200000, turns: 10, p: 0.05 }));
});
test("오래된 내 말을 지우는 프롬프트에서도 앞이 밀린 것을 알아본다", async () => {
  const chat = Array.from({ length: 24 }, (_, i) => ({ chatId: "m" + i, role: i % 2 ? "char" : "user", data: `${i % 2 ? "답" : "말"} ${i} ` + "글 ".repeat(30) })), cell = (i) => ({ role: i % 2 ? "assistant" : "user", memo: "m" + i, content: chat[i].data });
  const bots = (from) => chat.map((_, i) => i).filter((i) => i >= from && (i % 2 || i >= 20)).map(cell), all = (from) => chat.map((_, i) => i).filter((i) => i >= from).map(cell);
  assert.equal(slidFront(chat, 0, memoIds(bots(5)), memoIds(bots(9))), 9); assert.equal(slidFront(chat, 0, memoIds(bots(5)), memoIds(bots(5))), -1); assert.equal(firstInRequest(bots(9), chat, 0), 9); assert.equal(firstInRequest(bots(1), chat, 0), 0);
  assert.deepEqual(slidOff(bots(9), all(4)).map((m) => m.memo), ["m4", "m5", "m6", "m7", "m8"]);
  const h = holdFront(bots(9), all(4), { chat: { message: chat }, room: 1e6 }); assert.equal(h.n, 5); assert.equal(holdFront(bots(9), all(4), { chat: { message: chat }, room: 1e6, intact: (id) => id !== "m5" }).n, 0, "고친 말은 붙들지 않는다");
  const drop = (req) => { const us = req.filter((m) => m.memo && m.role === "user"), old = new Set(us.slice(0, -3)); return req.filter((m) => !old.has(m)).map((m) => ({ ...m })); };
  const r = await quiet({ model: G4, turns: 26, old: 20, riskuCut: 24, mcMax: 128000, edit: drop }); assert.ok(missed(r).length <= 1, `깨진 턴 ${missed(r)}`);
});
test("프롬프트가 지우려는 글이 20개 모여도, 자동 맞춤이 켜져 있으면 깨짐 값만큼 아낄 때까지 기다린다", async () => {
  const drop = (req) => { const us = req.filter((m) => m.memo && m.role === "user"), old = new Set(us.slice(0, -3)); return req.filter((m) => !old.has(m)).map((m) => ({ ...m })); };
  const r = await quiet({ model: G4, turns: 26, old: 20, mcMax: 200000, edit: drop }); assert.deepEqual(missed(r), []);
});
test("큰 기록도 눌러 담아 반드시 저장하고, 옛 모양도 읽는다", async () => {
  const j = JSON.stringify({ v: 1, chats: { a: { t: "왕국의 별빛 도서관 이야기 ".repeat(20000) } } }), z = await packText(j); assert.ok(z.length < j.length / 3); assert.deepEqual(await readPacked(z), JSON.parse(j));
  assert.equal(await packText("{}"), "{}"); assert.deepEqual(await readPacked('{"v":1,"chats":{}}'), { v: 1, chats: {} }); assert.equal(await readPacked(null), null);
  const kv = new Map(), api = { pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { kv.set(k, v); } } }, g = createGemTail(api, () => {});
  const huge = Array.from({ length: 40 }, (_, i) => ({ chatId: "u" + i, role: i % 2 ? "char" : "user", data: `말 ${i} ` + "가나다 ".repeat(20000), generationInfo: { model: G4 } })), chat = { message: [...huge, { role: "user", chatId: "last", data: "내 말" }] };
  await g.apply([...chat.message.map((m) => ({ role: m.role === "user" ? "user" : "assistant", memo: m.chatId, content: `<${m.data}>` })), { role: "system", content: "[Dusk Long-Term Memory]\n- 기록" }], chat, "c|big", { append: true, autoFit: true });
  await g.flush(); const v = await readPacked(kv.get("dusk-cache-ledger")); assert.ok(v.chats["c|big"].at > 0, "한도를 넘어도 이번 기록이 남는다");
});
test("60분 넘게 쉰 턴: 쌓인 글이 적으면 이어 보내 보고, 두 번 안 걸리면 예전처럼 새로 시작한다", async () => {
  const at = Object.fromEntries([6, 9, 12, 15].map((t) => [t, { gapMin: 90 }])), sc = { model: G4, turns: 16, old: 20 }, cold = (r) => r.filter((x) => x.af === "cold").map((x) => x.turn);
  assert.deepEqual(cold(await quiet({ ...sc, at })), [12, 15], "캐시가 60분 만에 사라지는 서버: 두 번 겪고 나서 새로 시작");
  const was = process.env.SIM_TTL; process.env.SIM_TTL = "600"; try { assert.deepEqual(cold(await quiet({ ...sc, at })), [], "캐시가 오래 남는 서버: 계속 이어 보낸다"); } finally { if (was == null) delete process.env.SIM_TTL; else process.env.SIM_TTL = was; }
  assert.deepEqual(cold(await quiet({ ...sc, at: { 8: { gapMin: 60 * 13 } } })), [8], "12시간 넘게 쉬면 바로 새로 시작");
});
test("되감은 턴은 캐시 상자에서 '달라졌다'가 아니라 앞 요청에서 이어 붙였다고 알린다", () => {
  const r = { n: 8, input: 50000, gap: 60e3, model: G4, append: { on: true, rewind: 2 } }; assert.match(verdict({ ...r, cached: 45000 }, null)[1], /2번 앞 요청에서 이어 붙였고, 그 캐시가 걸렸어요/); assert.match(verdict({ ...r, cached: 0 }, null)[1], /캐시가 남아 있지 않았어요/); assert.match(cacheNote({ ...r, cached: 0 }), /2번 앞 요청/);
});
test("표식(memo)이 지워지고 정규식이 옛 답의 낱말까지 바꿔도 대화로 알아본다 — 지난 대화가 두 번 들어가지 않는다", async () => {
  const W = ["왕국", "별빛", "도서관", "기억", "바람", "그녀는", "천천히", "문을", "열었다", "검은", "숲", "고개를"], long = (s, n) => { let x = s * 7919 + 17; return Array.from({ length: n }, () => W[(x = (x * 48271) % 2147483647) % W.length]).join(" "); };
  const chat = { message: Array.from({ length: 20 }, (_, i) => ({ chatId: "m" + i, role: i % 2 ? "char" : "user", data: i % 2 ? `답 ${i}: ${long(i, 120)}` : `말 ${i}: ${long(i, 6)}` })) };
  const cells = [{ role: "system", content: "프리셋 " + long(99, 300) }, { role: "assistant", content: "예시 대화 " + long(50, 120) }, ...chat.message.map((m, i) => ({ role: i % 2 ? "assistant" : "user", content: m.data.replace(/고개를/g, "머리를"), ...(i === 19 ? { memo: m.chatId } : {}) }))];
  const r = tagTalk(cells, chat); assert.deepEqual(r.messages.map((m) => m.memo), [undefined, undefined, ...chat.message.map((m) => m.chatId)]); assert.deepEqual(untag(r.messages), cells);
  assert.equal(alike(long(3, 120), long(8, 120)), false, "다른 답은 같은 말로 보지 않는다");
  const o = await checkSeed(7003, 3); assert.deepEqual(o.bad, []);
});
test("대화를 한 칸으로 합치는 프리셋에서 이어쓰기를 해도 지난 대화를 두 번 보내지 않는다", async () => { const o = await checkSeed(9317, 3); assert.deepEqual(o.bad, []); assert.ok(o.rewinds > 0); });
