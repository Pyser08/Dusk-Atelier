// 12-14 v2.4.36: 본체 기능은 모듈이 부른 메인 모델 요청에 손대지 않는다 · 캐싱이 딸려 켠 장기기억은 기억 기능을 꺼 둔다
import test from "node:test";
import assert from "node:assert/strict";
import { createSideCheck } from "../src/data/sidecheck.js";
import { createStoryTime, STORY_TIME_KEY } from "../src/data/storytime.js";
import { createFairPlay } from "../src/data/fairplay.js";
import { createOutLen } from "../src/data/outlen.js";
import { createAddons } from "../src/data/addons.js";
import { quietMemory, QUIET_KEY } from "../src/data/quietmemory.js";
import { sha256 } from "../src/engine/hash.js";
const world = () => {
  const kv = new Map(), chat = { id: "t", message: [{ role: "user", data: "문을 열고 조용히 안으로 들어간다.", chatId: "u" }, { role: "char", data: "그녀가 창가에서 고개를 돌려 이쪽을 바라보았다.", chatId: "c" }] };
  const api = { pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { kv.set(k, v); }, removeItem: async (k) => { kv.delete(k); } }, addRisuReplacer: async () => {}, getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => ({ chaId: "b", chats: [chat] }), getChatFromIndex: async () => structuredClone(chat) };
  const main = [{ role: "system", content: "너는 작가다" }, { role: "user", content: chat.message[0].data, memo: "u" }], side = [{ role: "user", content: "게시판 글을 만드는 도구다" }, { role: "assistant", content: chat.message[1].data }];
  return { kv, api, main, side };
};
test("본 요청에는 넣고, 모듈 요청은 같은 배열 그대로", async () => {
  const w = world(), F = createFairPlay(w.api), O = createOutLen(w.api), T = createStoryTime(w.api);
  await F.set(true); await O.save({ on: true, min: 500, max: 900 }); w.kv.set(STORY_TIME_KEY, "on"); await T.start();
  for (const f of [F, O, T]) { const a = await f.beforeRequest(w.main, "model"); if (f !== T) assert.notDeepEqual(a, w.main); assert.equal(await f.beforeRequest(w.side, "model"), w.side); }
  const c = createSideCheck({}); assert.equal(await c(w.side, "model"), false, "채팅을 못 읽으면 예전처럼");
});
async function shop({ memOn = null } = {}) {
  const w = world(), files = {}, mk = async (id, requires) => { const body = `code:${id}`; files[`https://x/${id}.js`] = body; return { id, name: id, version: "1.0.0", minCore: "2.0.0", url: `https://x/${id}.js`, sha256: await sha256(new TextEncoder().encode(body)), hooks: false, ...(requires ? { requires } : {}) }; };
  const manifest = JSON.stringify({ format: 1, addons: [await mk("memory"), await mk("cache", ["memory"]), await mk("cards", ["memory"])] });
  const st = { all: true }, said = [], Q = quietMemory(w.api, { memory: () => ({ switches: { setMemoryEverywhere: async (v) => { st.all = v; } } }), toast: (t) => said.push(t) });
  const A = createAddons({ ...w.api, getLocalPluginStorage: () => w.api.pluginStorage }, { core: "2.4.36", fetcher: async (_a, u) => { const x = u.split("?")[0]; return x.endsWith("addons.json") ? manifest : files[x] ?? null; }, importer: async () => ({ activate: async () => ({ deactivate() {} }) }), log: () => {}, ...Q });
  await A.loadManifest(); if (memOn !== null) { await A.install("memory"); if (!memOn) await A.setOn("memory", false); }
  return { A, st, said, kv: w.kv };
}
test("캐싱만 받으면 장기기억은 켜지되 기억 기능은 꺼지고 알린다 → 직접 켜면 기억 기능도 켜진다", async () => {
  for (const memOn of [null, false]) { const s = await shop({ memOn }); await s.A.install("cache"); assert.ok(s.A.running("memory") && s.A.running("cache")); assert.equal(s.st.all, false); assert.equal(s.said.length, 1); assert.ok(s.kv.get(QUIET_KEY));
    await s.A.setOn("memory", true); assert.equal(s.st.all, true); assert.equal(s.kv.get(QUIET_KEY), undefined); await s.A.dispose(); }
});
test("장기기억과 캐싱이 꺼져 있을 때 캐싱 스위치를 켜도 같다", async () => { const s = await shop({ memOn: true }); await s.A.install("cache"); await s.A.setOn("memory", false); assert.equal(s.A.running("cache"), false); await s.A.setOn("cache", true); assert.equal(s.st.all, false); assert.equal(s.said.length, 1); await s.A.dispose(); });
test("원래 장기기억을 쓰던 사람, 둘 다 고른 사람, 기억카드가 켠 경우는 그대로 켜져 있다", async () => {
  let s = await shop({ memOn: true }); await s.A.install("cache"); assert.equal(s.st.all, true); await s.A.dispose();
  for (const ids of [["cache", "memory"], ["memory", "cache"]]) { s = await shop(); const r = await s.A.installMany(ids); assert.ok(r.every((x) => x.ok)); assert.equal(s.st.all, true, ids.join()); assert.equal(s.said.length, 0); await s.A.dispose(); }
  s = await shop(); await s.A.install("cards"); assert.equal(s.st.all, true); await s.A.dispose();
});
