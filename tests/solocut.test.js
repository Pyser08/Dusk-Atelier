// 12-14 기억을 끈 채팅(캐싱만): 리스가 매 턴 옛 대화를 자르면 절반만 남기고 한꺼번에 잘라 둔다(engine/historytrim.js soloCut, data/memoryinject.js trimSolo)
import test from "node:test";
import assert from "node:assert/strict";
import { soloCut } from "../src/engine/historytrim.js";
import { createMemoryStore } from "../src/data/memorystore.js";
import { createMemoryInjector } from "../src/data/memoryinject.js";

const body = (i) => `${i}번째 말이에요 — ` + `장면 ${i}의 본문이 이어집니다 `.repeat(30);
const talk = (n) => Array.from({ length: n }, (_, i) => ({ role: i % 2 ? "char" : "user", data: body(i), chatId: "m" + i }));
async function rig({ set = {}, chat: chatMore = {}, char = {}, fit = true } = {}) {
  const m = new Map(), chat = { id: "t", message: [], ...chatMore }, api = { getDatabase: async () => ({ username: "유리아", personas: [] }), pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } },
    getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => ({ chaId: "c", name: "봇", ...char }), getChatFromIndex: async () => chat, addRisuReplacer: async (n, f) => { api.rep = f; } };
  const store = createMemoryStore(api), inj = createMemoryInjector(api, { store, log: () => {} }); await inj.start(); if (!fit) inj.gemTail.setFit(false);
  await store.updateIndex((i) => { Object.assign(i.settings.inject, { on: false, ...set }); });
  // n개 말이 있는 채팅에서 리스가 from번부터 보낸 요청 → 실제로 나간 대화 말 번호들
  const send = async (n, from, extra = []) => { chat.message = talk(n).map((x, i) => ({ ...x, ...(chat.off?.(i) ?? {}) }));
    const out = await api.rep([{ role: "system", content: "지침" }, ...extra, ...chat.message.slice(from).map((x) => ({ role: x.role === "user" ? "user" : "assistant", content: x.data, memo: x.chatId }))], "model");
    return out.map((x) => x.memo).filter((x) => /^m\d+$/.test(x ?? "")).map((x) => +x.slice(1)); };
  return { send, chat, store };
}
const N = 41;   // 내 말로 끝남

test("매 턴 밀려 잘리면 두 번째로 밀린 턴부터 절반쯤만 남기고, 그 뒤엔 같은 자리에서 시작한다", async () => {
  const { send } = await rig(), first = [];
  for (let k = 0; k < 8; k++) { const got = await send(N + k * 2, 11 + k * 2); first.push(got[0]); assert.equal(got.at(-1), N + k * 2 - 1, "마지막 말은 늘 있음"); }
  assert.deepEqual(first.slice(0, 2), [11, 13], "확인되기 전엔 손대지 않음");
  const cut = first[2]; assert.ok(cut > 15 + 10 && cut < 15 + 20, `절반쯤: ${cut}`); assert.equal(cut % 2, 0, "내 말에서 시작");
  assert.ok(first.slice(2, 6).every((x) => x === cut), "경계 유지: " + first);
});
test("리스가 안 자르면 손대지 않고, 가끔만 옮겨지면(묶어 빼는 다른 기억) 자르지 않는다", async () => {
  const a = await rig(); for (let k = 0; k < 5; k++) assert.equal((await a.send(N + k * 2, 0))[0], 0);
  const b = await rig(), from = [10, 10, 10, 20, 20, 20, 30, 30]; for (let k = 0; k < from.length; k++) assert.equal((await b.send(N + 10 + k * 2, from[k]))[0], from[k]);
});
test("하이파를 쓰거나, 자르기를 끄거나, 캐시 맞춤을 끄면 그대로 보낸다", async () => {
  const hypa = [{ role: "system", content: "요약", memo: "supaMemory" }];
  for (const [o, extra] of [[{}, hypa], [{ char: { supaMemory: true } }, []], [{ set: { trimOld: false } }, []], [{ fit: false }, []]]) {
    const { send } = await rig(o); for (let k = 0; k < 5; k++) assert.equal((await send(N + k * 2, 11 + k * 2, extra))[0], 11 + k * 2, JSON.stringify(o)); }
});
test("'여기부터' 위를 사용자가 숨긴 것은 잘린 것으로 보지 않는다", async () => {
  const { send, chat } = await rig(); chat.off = (i) => (i === 9 ? { disabled: "allBefore" } : {});
  for (let k = 0; k < 5; k++) assert.equal((await send(N + k * 2, 10))[0], 10);
});
test("같은 턴 다시 보내기는 세지 않고, 지난 대화를 지워 리스가 다 보내면 경계를 푼다", async () => {
  const { send } = await rig(); await send(N, 11); for (let k = 0; k < 3; k++) assert.equal((await send(N, 12 + k))[0], 12 + k, "리롤");
  const r = await rig(); for (let k = 0; k < 4; k++) await r.send(N + k * 2, 11 + k * 2);
  assert.equal((await r.send(N - 8, 0))[0], 0, "전부 보냄");
});
test("soloCut: 남은 대화가 너무 적으면 다시 잡고, 두 턴은 남긴다", () => {
  const ms = talk(N), seen = { turn: 20, first: 4, moves: [true, true] };
  const a = soloCut(ms, { first: 5, held: 37, seen }); assert.ok(a.moved && a.until < 37);
  const big = talk(7).map((m) => ({ ...m, data: m.data.repeat(10) })), b = soloCut(big, { first: 2, seen: { turn: 3, first: 1, moves: [true, true] } });
  assert.ok(b.until < 0 || big.slice(b.until + 1).filter((m) => m.role === "user").length >= 2);
  assert.equal(soloCut([], {}).until, -1);
});
test("이미 짧게 보내는 채팅은 더 줄이지 않고, 잘라도 말 10개는 남긴다", () => {
  const ms = talk(61), left = (w) => { const r = soloCut(ms, { first: 61 - w, seen: { turn: 30, first: 60 - w, moves: [true, true] } }); return r.until < 0 ? w : 61 - r.until - 1; };
  assert.equal(left(10), 10); assert.equal(left(16), 16, "1/3도 못 줄이면 그대로"); for (const w of [20, 30, 40]) { assert.ok(left(w) >= 10 && left(w) < w, `${w} → ${left(w)}`); }
});
test("12-16 기억 시작 턴 전인 채팅도 리스가 매 턴 자르면 Dusk가 대신 잘라 둔다(캐시 로그 #820~823)", async () => {
  const { send, store } = await rig({ set: { on: true, fromTurn: 999 } }), first = [];
  await store.updateFolder("c", "t", (f) => { f.cursor = { at: 1 }; });
  for (let k = 0; k < 6; k++) first.push((await send(N + k * 2, 11 + k * 2))[0]);
  const cut = first[2]; assert.ok(cut > 15, `잘림: ${first}`); assert.ok(first.slice(2, 5).every((x) => x === cut), "경계 유지: " + first);
});
