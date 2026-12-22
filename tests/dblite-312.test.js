// 신고 #312: 새 리스(getDatabase의 include)에서는 필요한 칸만, 옛 리스에서는 지금처럼 전부. 일부만 받은 목록이 온전한 캐시에 섞이면 안 된다.
import test from "node:test";
import assert from "node:assert/strict";
import { createDbCache, dbRead, dbLite, isWhole } from "../src/data/dbcache.js";
import { modulesOf } from "../src/data/castlore.js";
import { register } from "node:module";

// src/tide/*.ts는 확장자 없이 서로 불러서, 시험에서만 .ts/.js를 붙여 찾는다
register('data:text/javascript,' + encodeURIComponent(`
export async function resolve(s, c, next) {
  try { return await next(s, c); } catch (e) {
    if (!/^\\.\\.?\\//.test(s) || /\\.[cm]?[jt]s$/.test(s)) throw e;
    for (const x of ['.ts', '.js']) { try { return await next(s + x, c); } catch {} }
    throw e;
  }
}`));
const { trashCopy } = await import("../src/ui/watch.js");

const DB = () => ({
  characters: [{ chaId: "a", name: "가", trashTime: 0, chats: [{ id: "t", message: [{ role: "user", data: "안녕" }] }] }, { chaId: "b", name: "나", coldstorage: "x", chats: [] }],
  modules: [{ id: "m", name: "모", lorebook: [{ key: "k", content: "c" }], regex: [{ in: "a", out: "b" }], assets: [["i", "p", "png"]] }],
  characterOrder: ["a", "b"], enabledModules: ["m"]
});
const KEEP = { characters: ["chaId", "coldstorage"], modules: ["id"] };
// 리스 #1309의 projectDbValue와 같은 규칙(표시 __partialKeys 포함)
const host = (neu, { tag = true, db = DB() } = {}) => { const calls = []; return { calls, db, getDatabase: async (keys, opt) => {
  calls.push([keys, opt]); const out = {}, part = [];
  for (const k of keys) { const f = neu && opt?.include?.[k]; out[k] = structuredClone(db[k]);
    if (f && Array.isArray(out[k])) out[k] = out[k].map((x) => { const o = Object.fromEntries(Object.entries(x).filter(([n]) => f.includes(n) || KEEP[k]?.includes(n))); if (Object.keys(o).length < Object.keys(x).length && !part.includes(k)) part.push(k); return o; }); }
  if (part.length && tag) out.__partialKeys = part;
  return out; } }; };
const apiOf = (h) => { const c = createDbCache(h); return { c, getDatabase: h.getDatabase, getDatabaseCached: (k, o) => c.get(k, o) }; };

for (const tag of [true, false]) test(`새 리스: 일부만 받은 봇은 온전한 캐시에 안 섞인다 (표시 ${tag ? "있음" : "없음"})`, async () => {
  const h = host(true, { tag }), api = apiOf(h);
  const lite = await dbRead(api, ["characters"], { characters: ["name"] });
  assert.deepEqual(lite.characters, [{ chaId: "a", name: "가" }, { chaId: "b", name: "나", coldstorage: "x" }]);
  assert.equal(api.c.has(["characters"]), false);
  await dbRead(api, ["characters"], { characters: ["name"] }); assert.equal(h.calls.length, 1, "같은 칸은 다시 안 읽는다");
  const full = await dbRead(api, ["characters"]);
  assert.equal(full.characters[0].chats.length, 1, "채팅까지 필요한 화면은 온전한 봇을 받는다");
  await dbRead(api, ["characters"], { characters: ["creator"] }); assert.equal(h.calls.length, 2, "온전한 값이 있으면 그걸 쓴다");
  api.c.invalidate(); await dbRead(api, ["characters"], { characters: ["name"] }); assert.equal(h.calls.length, 3, "쓰기 뒤에는 새로 읽는다");
});
test("동시에 부른 일부 읽기와 온전한 읽기가 섞이지 않는다", async () => {
  const h = host(true), api = apiOf(h);
  const [l1, f, l2] = await Promise.all([dbRead(api, ["characters"], { characters: ["name"] }), dbRead(api, ["characters", "modules"]), dbRead(api, ["characters", "modules"], { characters: ["name"], modules: ["name"] })]);
  assert.equal(l1.characters[0].chats, undefined);
  assert.equal(f.characters[0].chats.length, 1); assert.equal(f.modules[0].lorebook.length, 1);
  assert.equal(l2.characters[0].name, "가"); assert.equal(l2.modules[0].name, "모");
  assert.equal((await dbRead(api, ["characters"])).characters[0].chats.length, 1);
});
test("옛 리스: 전부 오고, 온전한 값이라 다른 화면도 나눠 쓴다(전보다 더 읽지 않는다)", async () => {
  const h = host(false), api = apiOf(h);
  const r = await dbRead(api, ["characters", "modules"], { characters: ["name"], modules: ["name"] });
  assert.equal(r.characters[0].chats.length, 1); assert.ok(api.c.has(["characters", "modules"]));
  await dbRead(api, ["characters"]); assert.equal(h.calls.length, 1);
});
test("읽는 중에 쓰기가 있었으면 담지 않고, 권한이 없으면 빈 값을 그대로 준다", async () => {
  const h = host(true), api = apiOf(h);
  const p = dbRead(api, ["characters"], { characters: ["name"] }); api.c.invalidate(); await p; assert.equal(api.c.size(), 0);
  assert.equal(await dbRead(apiOf({ getDatabase: async () => null }), ["characters"], { characters: ["name"] }), null);
  let n = 0; const bad = apiOf({ getDatabase: async () => { if (n++) return DB(); throw new Error("x"); } });
  await assert.rejects(dbRead(bad, ["characters"], { characters: ["name"] })); assert.equal((await dbRead(bad, ["characters"], { characters: ["name"] })).characters.length, 2);
});
test("isWhole은 확실할 때만", () => {
  assert.equal(isWhole({ characters: [{ chaId: "a", name: "x" }] }, "characters", ["name"]), false);
  assert.equal(isWhole({ characters: [] }, "characters", ["name"]), false);
  assert.equal(isWhole({ characters: [{ chaId: "a", chats: [] }] }, "characters", ["name"]), true);
});
for (const neu of [true, false]) test(`${neu ? "새" : "옛"} 리스: 켜진 모듈 로어북 읽기, 받은 사본 휴지통 옮기기`, async () => {
  const h = host(neu);
  const m = (await modulesOf(h, { modules: [] }, null))[0]; assert.equal(m.lorebook.length, 1); assert.equal(m.regex.length, 1, "캐시 원인 기록(breakcause stageOf)이 모듈 정규식도 쓴다");
  assert.equal((await dbLite(h, ["characters"], { characters: ["name"] })).characters.length, 2);
  // 봇을 되쓸 때는 따로 읽은 온전한 봇을 쓴다(일부만 읽은 목록을 쓰면 채팅이 지워진다)
  const wrote = []; h.db.characters[0].chats = [{ id: "t", message: [] }];
  Object.assign(h, { getRuntimeInfo: async () => ({ platform: "node" }), pluginStorage: { getItem: async () => null, setItem: async () => {} }, getCurrentCharacterIndex: async () => 1, getCharacterFromIndex: async (i) => structuredClone(h.db.characters[i]), setCharacterToIndex: async (i, c) => { wrote.push([i, c]); }, setDatabaseLite: async (d) => { wrote.push(d); } });
  const r = await trashCopy(h, "a");
  if (r.ok) { assert.equal(wrote[0][1].chats.length, 1); assert.deepEqual(Object.keys(wrote[1]), ["characterOrder"]); } else assert.equal(r.reason, "unsupported");
  assert.equal(r.ok, true, r.reason);
});
