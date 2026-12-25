// 12-25 유미 확인 중 찾음: 다른 플러그인이 훅을 새로 달아 맨 뒤 훅이 기억 훅보다 잠깐 먼저 불리면, 지난 턴 글이 다시 나가고 새 말이 빠졌다
import test from "node:test";
import assert from "node:assert/strict";
import { createMemoryInjector } from "../src/data/memoryinject.js";
import { createMemoryStore } from "../src/data/memorystore.js";

async function setup() {
  const kv = new Map(), chat = { id: "t", message: [] }, char = { chaId: "c", name: "봇", globalLore: [] }, logs = []; let rep = null, n = 0;
  const api = { getDatabase: async () => ({ plugins: [] }), requestPluginPermission: async () => true, getFetchLogs: async () => [], pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => void kv.set(k, v), removeItem: async (k) => void kv.delete(k) },
    getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => char, getChatFromIndex: async () => structuredClone(chat), addRisuReplacer: async (t, f) => { rep = f; } };
  const store = createMemoryStore(api), inj = createMemoryInjector(api, { store, log: (...a) => logs.push(a.join(" ")) }); await inj.start(); inj.setFinal(true);
  const copy = (x) => structuredClone(x);   // 리스는 훅 사이에서 글을 복사해 넘긴다
  const send = async (order, extra = (m) => m) => { let m = [{ role: "system", content: "지침" }, ...chat.message.map((x) => ({ role: x.role === "user" ? "user" : "assistant", content: x.data, memo: x.chatId }))];
    const steps = order === "flip" ? [inj.finalRequest, rep, extra] : [rep, extra, inj.finalRequest]; for (const f of steps) m = copy(await f(m, "model")); return m; };
  const turn = async (order, extra) => { n++; chat.message.push({ role: "user", data: `내 말 ${n}`, chatId: `u${n}` });
    await store.updateFolder("c", "t", (f) => { f.people ??= {}; f.people["미나"] = { name: "미나", ctx: "always", digest: `미나는 단서 ${n}을 안다`, records: [] }; });
    const out = await send(order, extra), again = () => send(order, extra); chat.message.push({ role: "char", data: `답 ${n}`, chatId: `a${n}` }); return { text: out.map((m) => m.content).join("\n"), out, n, again }; };
  return { turn, send, logs, chat, get n() { return n; } };
}
const fresh = (r) => { for (let i = 1; i <= r.n; i++) assert.ok(r.text.includes(`내 말 ${i}`), `${r.n}턴에 '내 말 ${i}'이 있어야 함`); assert.equal(r.out.filter((m) => m.memo === `u${r.n}`).length, 1); assert.match(r.text, new RegExp(`단서 ${r.n}을`)); };

test("맨 뒤 훅이 먼저 불려도 이번 턴의 새 말이 나간다(지난 턴 글이 다시 나가지 않는다)", async () => {
  const s = await setup();
  for (const o of ["ok", "flip", "flip", "flip", "ok", "ok", "flip", "ok"]) fresh(await s.turn(o));
});
test("순서가 뒤집힌 채 다시 생성해도 새 말이 그대로 있다", async () => {
  const s = await setup(); await s.turn("ok"); await s.turn("flip"); s.chat.message.pop();
  for (const o of ["flip", "ok", "flip"]) { const m = await s.send(o); assert.ok(m.some((x) => x.memo === "u2" && x.content.includes("내 말 2")), o); }
});
test("다른 플러그인이 끝에 자기 표식 글을 붙여도 맞춤이 계속 돈다", async () => {
  const s = await setup(), add = (m) => [...m, { role: "user", content: "덧붙임", memo: "other-plugin" }];
  for (let i = 0; i < 6; i++) fresh(await s.turn("ok", add));
  assert.ok(s.logs.filter((l) => l.includes("먼저 불려")).length <= 2, "두 번까지만 의심한다");
});
