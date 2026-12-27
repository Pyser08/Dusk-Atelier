// 신고 #362(12-27): 저장 기억이 수시로 사라진다. 본가 리스는 큰 값을 읽다 실패해도 오류 대신 null을 준다 → 빈 폴더로 덮어써 기록이 0개가 되고 위키만 남았다
import test from "node:test";
import assert from "node:assert/strict";
import { createMemoryStoreV3, FOLDER_PREFIX, INDEX_KEY, hasKey } from "../src/data/memorystore3.js";
import { folderIdOf } from "../src/data/memorystore.js";
import { createMemoryRemote, FLAG_KEY } from "../src/data/memoryremote.js";
import { createPotStorage } from "../src/data/potstorage.js";
import { loadReconciled } from "../src/data/memoryload.js";
import { buildMemoryFile } from "../src/data/memoryfile.js";

const FK = FOLDER_PREFIX + folderIdOf("bot", "chat");
const fast = { setTimeout: (f, ms) => setTimeout(f, ms >= 1000 ? ms : 0), clearTimeout };
// blind(key) → true면 이번 읽기는 null(리스가 읽다 실패한 것)
function host({ keys = true } = {}) {
  const db = new Map(), h = { db, blind: () => false, reads: 0 };
  h.ps = { getItem: async (k) => { if (k === FK) h.reads++; return h.blind(k) ? null : db.get(k) ?? null; }, setItem: async (k, v) => { db.set(k, v); }, removeItem: async (k) => { db.delete(k); }, ...(keys ? { keys: async () => [...db.keys()] } : {}) };
  h.api = { pluginStorage: h.ps }; h.store = (o = {}) => createMemoryStoreV3(h.api, { timers: fast, ...o });
  h.folder = () => JSON.parse(db.get(FK)); h.count = () => Object.values(h.folder().people).reduce((n, p) => n + p.records.length, 0);
  return h;
}
const wiki = (n = 27, revision = 3) => ({ revision, scope: {}, documents: Object.fromEntries(Array.from({ length: n }, (_, i) => ["d" + i, { id: "d" + i, title: "인물" + i }])) });
const seed = async (h) => { await h.store().updateFolder("bot", "chat", (f) => { f.people.kim = { name: "김", aliases: [], pinned: false, records: Array.from({ length: 250 }, (_, i) => ({ id: "r" + i, at: i * 2, h: "h" + i, act: "일 " + i, g: "B", at_ms: i })) }; f.wiki = wiki(); }); assert.equal(h.count(), 250); };
const times = (n) => (k) => k === FK && n-- > 0;
const unread = (e) => e.code === "unreadable" && /지금 읽지 못했어요/.test(e.message);

for (const keys of [true, false]) test(`읽기가 한 번 비어 와도 다시 읽어 이어 쓴다(${keys ? "키 목록 있음" : "키 목록 없음 → 우리 목록으로 가림"})`, async () => {
  const h = host({ keys }); await seed(h);
  h.blind = times(1); await h.store().updateWiki("bot", "chat", wiki(28, 4)); assert.equal(h.count(), 250); assert.equal(Object.keys(h.folder().wiki.documents).length, 28);
  h.blind = times(2); await h.store().updateFolder("bot", "chat", (f) => { f.people.kim.records.push({ id: "new", at: 600, h: "n", act: "새 일", g: "B", at_ms: 9 }); }); assert.equal(h.count(), 251);
});

for (const keys of [true, false]) test(`계속 못 읽으면 덮어쓰지 않고 오류를 낸다(${keys ? "키 목록 있음" : "없음"})`, async () => {
  const h = host({ keys }); await seed(h); const was = h.db.get(FK), s = h.store(); h.blind = (k) => k === FK;
  await assert.rejects(s.updateFolder("bot", "chat", (f) => { f.people = {}; }), unread);
  await assert.rejects(s.updateWiki("bot", "chat", wiki(1, 9)), unread); await assert.rejects(s.getFolder("bot", "chat"), unread); await assert.rejects(s.peekFolder("bot", "chat"), unread); await assert.rejects(s.getWiki("bot", "chat"), unread);
  await assert.rejects(createPotStorage(h.api, s).setItem("risupot.wiki.v1:bot:chat", wiki(27, 5)), unread, "위키 런타임이 쓰는 길도 막힌다");
  await assert.rejects(loadReconciled(s, "bot", "chat", []), unread); await s.flush();
  assert.equal(h.db.get(FK), was, "저장된 글은 한 글자도 안 바뀐다");
  h.blind = () => false; await s.updateFolder("bot", "chat", (f) => { f.note = 1; }); assert.equal(h.count(), 250, "다시 읽히면 그대로 이어진다");
});

test("방금 못 읽은 채팅은 잠깐 동안 한 번만 읽어 본다(보낼 때마다 오래 기다리지 않게)", async () => {
  const h = host(); await seed(h); const s = h.store(); h.blind = (k) => k === FK; h.reads = 0;
  await assert.rejects(s.getFolder("bot", "chat"), unread); assert.equal(h.reads, 3); await assert.rejects(s.getFolder("bot", "chat"), unread); assert.equal(h.reads, 4);
});

test("정말 처음인 채팅은 기다리지 않고 새로 시작한다", async () => {
  const h = host(); await seed(h); const s = h.store(), t = Date.now();
  assert.equal(await s.getFolder("bot", "other"), null); await s.updateFolder("bot", "other", (f) => { f.people.lee = { name: "이", records: [] }; }); assert.ok(Date.now() - t < 300);
  assert.equal((await s.getFolder("bot", "other")).people.lee.name, "이"); assert.equal(h.count(), 250);
});

test("목록(인덱스)을 못 읽어도 새 목록으로 덮어쓰지 않는다", async () => {
  const h = host(); await seed(h); await h.store().updateIndex((i) => { i.settings.personCap = 777; }); const was = h.db.get(INDEX_KEY), s = h.store(); h.blind = (k) => k === INDEX_KEY;
  await assert.rejects(s.migrate(), unread); await assert.rejects(s.updateIndex((i) => { i.settings.personCap = 1; }), unread); assert.equal(h.db.get(INDEX_KEY), was);
});

test("못 읽는 채팅도 기억 지우기로 빠져나올 수 있다", async () => {
  const h = host(); await seed(h); const s = h.store(); h.blind = (k) => k === FK && h.db.has(k) && !h.fresh;
  await assert.rejects(s.getFolder("bot", "chat"), unread); await s.deleteFolder("bot", "chat"); assert.equal(h.db.has(FK), false); assert.equal(await s.getFolder("bot", "chat"), null);
  h.fresh = true; await s.updateFolder("bot", "chat", (f) => { f.people.a = { name: "a", records: [] }; }); assert.ok(h.folder().people.a);
  const g = host(); await seed(g); const t = g.store(); g.blind = (k) => k === INDEX_KEY && !g.fresh; await t.resetAll().finally(() => { g.fresh = true; }); assert.equal(g.db.has(FK), false, "목록을 못 읽어도 모두 지우기는 된다"); assert.deepEqual((await g.store().getIndex()).folders, {});
});

test("못 읽는 채팅 하나가 다른 채팅의 저장과 봇 전체 보기를 막지 않는다", async () => {
  const h = host(); await seed(h); await h.store().updateFolder("bot", "b", (f) => { f.people.lee = { name: "이", aliases: [], records: [{ id: "x", at: 1, h: "x", act: "일", g: "B", at_ms: 1 }] }; });
  const s = h.store({ deferMs: 20 }); await s.getIndex(); h.blind = (k) => k === FK;
  await s.touchFolder("bot", "chat", () => {}); await s.updateFolder("bot", "b", (f) => { f.note = 2; }); await s.flush();
  assert.equal(JSON.parse(h.db.get(FOLDER_PREFIX + folderIdOf("bot", "b"))).note, 2); assert.equal(h.count(), 250); assert.ok(JSON.stringify(await s.botPeople("bot")).includes("이"));
  const missed = []; const d = await buildMemoryFile(h.api, s, { erosync: false, missed }); assert.equal(d.folders.length, 1); assert.deepEqual(missed.map((m) => m.chatId), ["chat"], "백업에서 빠진 채팅을 알려 준다");
});

test("서버(Cellar)로 옮길 때 못 읽은 기억이 있으면 옮기지 않고, 서버가 없다고 한 것은 그대로 믿는다", async () => {
  const h = host(); await seed(h); const sent = [];
  h.api.nativeFetch = h.api.risuFetch = async () => { throw new Error("안 씀"); };
  const cellar = { status: async () => ({ ok: true, features: ["mem"], url: "http://127.0.0.1:1", via: "native" }) }, r = createMemoryRemote(h.api, { cellar, log: (...a) => sent.push(a.join(" ")) });
  const s = createMemoryStoreV3(h.api, { storage: r.storage, timers: fast }); r.attach({ serial: s.serial, dropCache: s.dropCache, folderKeys: async () => [FK] }); await r.init();
  h.blind = (k) => k === FK; assert.equal(await r.detect(), "local"); assert.ok(sent.some((x) => /지금 읽지 못했어요/.test(x))); assert.equal(h.db.has(FLAG_KEY), false);
  assert.equal(await r.storage.has(FK), true); h.db.set(FLAG_KEY, JSON.stringify({ on: true, url: "http://127.0.0.1:1", via: "native" })); await r.init(); assert.equal(await r.storage.has(FK), false); assert.equal(await r.storage.has(INDEX_KEY), true);
});

test("hasKey: 목록을 못 보면 모른다고 한다", async () => {
  assert.equal(await hasKey({}, "a"), null); assert.equal(await hasKey({ keys: async () => { throw new Error("x"); } }, "a"), null); assert.equal(await hasKey({ keys: () => ["a"] }, "a"), true); assert.equal(await hasKey({ keys: () => ["b"] }, "a"), false);
});
