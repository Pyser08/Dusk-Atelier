// 2.5.0 '리스가 옛 대화를 자름'(캐시 깨짐 14%): 리스가 자르던 채팅에서 배운 한도를 저장해 둔다 — 앱을 다시 켤 때마다 리스가 또 먼저 잘라 한 번씩 깨졌다
import { test } from "node:test";
import assert from "node:assert/strict";
import { createMemoryStore } from "../src/data/memorystore.js";
import { createMemoryInjector } from "../src/data/memoryinject.js";
test("배운 한도는 저장되고 새로 켠 뒤에도 남는다", async () => {
  const m = new Map(), msgs = [], long = "충분히 긴 본문이에요 ".repeat(150);
  for (let i = 0; i < 24; i++) msgs.push({ role: i % 2 ? "char" : "user", data: `${i % 2 ? "봇" : "나"}의 말 ${i}번째 — ${long}`, chatId: "m" + i });
  const chat = { id: "t", message: msgs };
  const mk = () => { const api = { getDatabase: async () => ({ username: "유리아", personas: [{ name: "유리아" }] }), pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } },
    getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => ({ chaId: "c", name: "봇" }), getChatFromIndex: async () => chat,
    addRisuReplacer: async (n, f) => { api.rep = f; } }; return api; };
  const a1 = mk(), store = createMemoryStore(a1), inj1 = createMemoryInjector(a1, { store }); await inj1.start();
  await store.updateFolder("c", "t", (f) => { f.cursor = { at: 22 }; f.scenes.push({ id: "s", at: 3, sum: "장면", facts: [], who: [] }); });
  await store.updateIndex((i) => { i.settings.inject.trimOld = true; i.settings.inject.trimLimit = 120000; });
  const req = (from) => [{ role: "system", content: "sys" }, ...msgs.slice(from).map((x) => ({ role: x.role === "user" ? "user" : "assistant", content: x.data, memo: x.chatId }))];
  await a1.rep(req(6), "model");   // 리스가 앞 6개를 잘라 보냄 → 그만큼을 이 채팅 한도로 배운다
  await new Promise((r) => setTimeout(r, 700));
  const lOf = () => Object.values(JSON.parse(m.get("dusk-trim-held") ?? "{}").chats ?? {}).map((e) => e.l).find(Number.isFinite);
  const l = lOf(); assert.ok(l >= 2000, `배운 한도 저장 ${l}`);
  const a2 = mk(), inj2 = createMemoryInjector(a2, { store: createMemoryStore(a2) }); await inj2.start();
  await a2.rep(req(0), "model");   // 새로 켠 뒤: 리스가 안 자른 요청이어도 배운 한도를 쓴다(저장에서 읽음)
  await new Promise((r) => setTimeout(r, 700));
  assert.equal(lOf(), l, "새로 켠 뒤에도 같은 한도");
});
