// 12-13 캐싱 애드온 ↔ 장기기억에 든 예비 엔진: 교체 순간·안쪽 오류·낡은 애드온
import test from "node:test";
import assert from "node:assert/strict";
import { createMemoryInjector } from "../src/data/memoryinject.js";
import { createMemoryStore } from "../src/data/memorystore.js";
import { createCacheSlot } from "../src/data/cacheslot.js";
import { cacheKit } from "../src/data/cachekit.js";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function rig({ expect = false, waitMs = 60 } = {}) {
  const kv = new Map(), writes = [], hooks = { output: [], display: [] }, chat = { id: "t1", message: [] }, char = { chaId: "c1", name: "봇", chats: [chat] }, log = [];
  const api = { pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { writes.push(k); kv.set(k, v); } }, requestPluginPermission: async () => true, getFetchLogs: async () => [], getDatabase: async () => ({}), getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => structuredClone(char), getChatFromIndex: async () => structuredClone(chat),
    addRisuReplacer: async () => {}, addRisuScriptHandler: async (n, f) => { hooks[n].push(f); }, removeRisuScriptHandler: async (n, f) => { hooks[n] = hooks[n].filter((x) => x !== f); } };
  const inj = createMemoryInjector(api, { store: createMemoryStore(api), log: (...a) => log.push(a.join(" ")) }), builtin = cacheKit("", "0.1.0");
  const slot = createCacheSlot({ builtin, injector: inj, makeView: (k, tail) => k.createCacheView(api, { version: k.version, tail, quietMs: 5, retry: [0] }), log: (m) => log.push(m), waitMs }); slot.init(); await slot.start({ expect });
  let k = 0, prev = null;
  const turn = async () => { k++; if (k === 1) chat.message.push({ role: "char", chatId: "a0", data: "첫 인사. ".repeat(20), generationInfo: { model: "gemini-4-neon" } }); chat.message.push({ role: "user", chatId: "u" + k, data: `내 말 ${k}: 천천히 물어본다` });
    const l = chat.message, req = [{ role: "system", content: "PRESET ".repeat(300) }, ...l.map((x, i) => ({ role: x.role === "user" ? "user" : "assistant", memo: x.chatId, content: x.data + (x.role === "char" && l.length - 1 - i <= 6 ? `<상태>${"체력 10 ".repeat(90)}</상태>` : "") }))];
    const out = await inj.gemTail.track(req, { message: l }, "c1|t1", { append: true }), v = out.map((x) => `${x.role}\u0001${x.content}`); let i = 0; if (prev) while (i < prev.length && prev[i] === v[i]) i++;
    const rest = prev ? prev.slice(i).reduce((a, s) => a + s.length, 0) : 0; prev = v; chat.message.push({ role: "char", chatId: "a" + k, data: `응답 ${k}: ` + `그녀는 ${k}번째로 대답했다. `.repeat(40), generationInfo: { model: "gemini-4-neon" } }); return { rest, out: out.length, req: req.length }; };
  return { inj, slot, turn, kv, writes, hooks, log, builtin };
}
const kit = (extra = {}) => ({ ...cacheKit("0.1.0"), ...extra });
test("요청 직후 기다리지 않고 켜고 꺼도 캐시가 이어진다(저장 대기 중인 기록을 잃지 않음)", async () => {
  const r = await rig(); for (let i = 0; i < 10; i++) await r.turn();
  const K = kit(); await r.slot.use(K); assert.ok((await r.turn()).rest <= 2050, "켠 직후"); await r.slot.drop(K); assert.ok((await r.turn()).rest <= 2050, "끈 직후");
});
test("물러난 엔진은 더 이상 저장하지 않고, 훅은 늘 하나씩이다", async () => {
  const r = await rig(); for (let i = 0; i < 5; i++) await r.turn(); const old = r.inj.gemTail; await r.slot.use(kit()); await r.turn(); await wait(1200); r.writes.length = 0;
  await old.track([{ role: "user", content: "늦게 끝난 요청", memo: "zz" }], { message: [] }, "c1|t1", { append: true }); await wait(1200);
  assert.deepEqual(r.writes.filter((k) => k === "dusk-cache-ledger"), []); assert.deepEqual([r.hooks.output.length, r.hooks.display.length], [1, 1]);
});
test("캐싱 애드온 엔진이 안쪽에서 오류를 내면 요청은 그대로 나가고 예비 엔진으로 돌아간다", async () => {
  const r = await rig(); for (let i = 0; i < 3; i++) await r.turn();
  await r.slot.use(kit({ createGemTail: (api, o) => cacheKit().createGemTail(api, { ...o, now: (() => { let n = 0; return () => { if (++n > 1) throw new Error("안쪽 오류"); return Date.now(); }; })() }) }));
  assert.equal(r.slot.version(), "0.1.0"); const t = await r.turn(); assert.equal(t.out, t.req); await wait(50); assert.equal(r.slot.version(), "", r.log.join(" / "));
  await r.turn(); for (let i = 0; i < 8; i++) assert.ok((await r.turn()).rest <= 2050, `예비 엔진 ${i + 1}턴`);
});
test("장기기억에 든 엔진보다 낡은 캐싱 애드온은 쓰지 않는다", async () => {
  const r = await rig(), t = r.inj.gemTail; assert.equal(await r.slot.use(kit({ version: "0.0.9" })), false); assert.equal(r.inj.gemTail, t); assert.equal(r.slot.version(), "");
  assert.equal(await r.slot.use(kit()), true); assert.equal(r.slot.version(), "0.1.0");
});
test("애드온 표시가 켜지다 실패해도 예비 표시가 하나만 남는다", async () => {
  const r = await rig(); await assert.rejects(r.slot.use(kit({ createCacheView: (...a) => ({ ...cacheKit().createCacheView(...a), start: async () => { throw new Error("켜기 실패"); } }) })));
  assert.equal(r.slot.version(), ""); assert.deepEqual([r.hooks.output.length, r.hooks.display.length], [1, 1]); assert.ok(Array.isArray(globalThis.__duskCacheDiag()));
});
test("물러나기 직전의 기록까지 저장된 뒤 새 엔진이 읽는다", async () => {
  const r = await rig(); for (let i = 0; i < 4; i++) await r.turn(); assert.equal(r.kv.has("dusk-cache-ledger"), false); await r.slot.use(kit());
  const c = JSON.parse(r.kv.get("dusk-cache-ledger")).chats["c1|t1"]; assert.ok(c.ledger); assert.ok(JSON.stringify(c).includes("u4"));
});
test("저장소가 멈춰도 교체와 요청은 막히지 않는다", async () => {
  const r = await rig(); for (let i = 0; i < 3; i++) await r.turn(); r.inj.gemTail.flush = () => new Promise(() => {});
  const t = Date.now(); assert.equal(await r.slot.use(kit()), true); assert.ok(Date.now() - t < 4000); assert.ok((await r.turn()).rest <= 2050);
});
test("물러난 엔진의 늦은 오류로 새 엔진을 내리지 않는다", async () => {
  const r = await rig(); await r.turn(); let boom = false; const bad = kit({ createGemTail: (api, o) => cacheKit().createGemTail(api, { ...o, now: () => { if (boom) throw new Error("늦은 오류"); return Date.now(); } }) });
  await r.slot.use(bad); const old = r.inj.gemTail; await r.turn(); const K = kit({ version: "0.1.1" }); await r.slot.use(K); boom = true;
  await old.track([{ role: "user", content: "늦음", memo: "z" }], { message: [] }, "c1|t1", { append: true }); await wait(50); assert.equal(r.slot.version(), "0.1.1");
});
test("캐싱 애드온이 설치돼 있으면 시작부터 예비를 켜지 않고 애드온을 기다린다", async () => {
  const r = await rig({ expect: true, waitMs: 2000 }); assert.equal(r.slot.running(), "none"); assert.deepEqual([r.hooks.output.length, r.hooks.display.length], [0, 0]); assert.ok(r.inj.gate);
  let open = false; const g = r.inj.gate.then(() => { open = true; }); await wait(20); assert.equal(open, false); await r.slot.use(kit()); await g;
  assert.equal(r.slot.running(), "addon"); assert.equal(r.inj.gate, null); assert.deepEqual([r.hooks.output.length, r.hooks.display.length], [1, 1]);
});
test("기다리던 애드온이 안 오거나, 낡았거나, 실패하면 그때만 예비를 켠다", async () => {
  const a = await rig({ expect: true, waitMs: 40 }), g = a.inj.gate; await g; assert.equal(a.slot.running(), "builtin"); await a.slot.use(kit()); assert.equal(a.slot.running(), "addon"); assert.equal(a.hooks.output.length, 1);
  const b = await rig({ expect: true, waitMs: 2000 }); await b.slot.use(kit({ version: "0.0.9" })); assert.equal(b.slot.running(), "builtin"); assert.equal(b.inj.gate, null);
  const c = await rig({ expect: true, waitMs: 2000 }); await assert.rejects(c.slot.use(kit({ createCacheView: () => { throw new Error("실패"); } }))); assert.equal(c.slot.running(), "builtin"); assert.equal(c.inj.gate, null);
  const d = await rig({ expect: true, waitMs: 40 }); await d.slot.stop(); await wait(80); assert.equal(d.slot.running(), "none"); assert.equal(d.hooks.output.length, 0);
});
