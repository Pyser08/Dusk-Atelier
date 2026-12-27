// 12-27 신고 #365(긴 응답 정리가 한도에 걸리면 처음부터 다시 · 로어북 200만 자)와 #364(기억만 켜면 장소·물건이 안 쌓임)
import test from "node:test";
import assert from "node:assert/strict";
import { createMemoryStoreV3 } from "../src/data/memorystore3.js";
import { createMemoryRunner, LIMIT_HIT, HARD_FAIL } from "../src/data/memoryrunner.js";
import { createCallResume, askKey, RESUME_KEY } from "../src/data/callresume.js";
import { slimLore, loreSlimmer } from "../src/data/loreslim.js";
import { createWorldAsk } from "../src/engine/worldask.js";
import { extraOf } from "../src/engine/memextra.js";

const names = ["미나", "하루", "보리"];
const say = (n, k) => { let s = ""; for (let i = 0; s.length < n; i++) s += `${names[i % 3]}가 ${k}-${i}번째로 앞마당을 쓸며 이야기를 건넸다.\n`; return s; };
const good = (p) => (Array.isArray(p.people) && p.overview || p.focus ? "none" : JSON.stringify({ people: names.map((name) => ({ name, act: "마당을 쓺", p: 1, s: 1, r: 1 })), scene: { sum: "앞마당을 쓸었다" } }));
async function world(lens, set = {}) {
  const m = new Map(), message = []; let writes = 0;
  lens.forEach((n, k) => { message.push({ role: "user", data: "말 " + k }, { role: "char", data: say(n, k), chatId: "m" + k }); }); message.push({ role: "user", data: "다음 말" });
  const chat = { id: "t1", name: "채팅1", message }, character = { chaId: "c1", name: "봇", chats: [chat] };
  const api = { pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { if (k === RESUME_KEY) writes++; m.set(k, v); }, removeItem: async (k) => { m.delete(k); } },
    getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => character, getChatFromIndex: async () => chat, addRisuScriptHandler: async () => {}, hooks: {} };
  const store = createMemoryStoreV3(api); await store.updateIndex((i) => { Object.assign(i.settings, set); });
  const q = { left: Infinity, ok: 0, bad: 0, asked: new Map(), reply: good };
  const call = async (msgs) => {
    const p = JSON.parse(msgs[1].content), key = JSON.stringify([p.newest?.text, p.focus, (p.people ?? []).map((x) => x.name)]);
    if (q.left <= 0) { q.bad++; throw new Error("[Vertex Error 429] Resource exhausted"); }
    q.left--; q.ok++; q.asked.set(key, (q.asked.get(key) ?? 0) + 1); return q.reply(p, msgs);
  };
  const make = () => createMemoryRunner(api, { store, call, notify: () => {}, log: () => {}, retryMs: 1 });
  return { m, api, store, message, q, make, writes: () => writes, plan: async (r) => r.planBackfill(message, {}, await store.getFolder("c1", "t1")), twice: () => [...q.asked.values()].filter((n) => n > 1).length };
}

test("#365 한도에 걸려도 누를 때마다 읽은 데서 이어 하고, 같은 글을 다시 묻지 않는다(새로고침해도)", async () => {
  const w = await world([40000, 12000]), free = await world([40000, 12000]); await free.make().backfill(0, 0, {}); const need = free.q.ok; assert.ok(need > 12, `호출 ${need}번`);
  let last; for (let k = 0; k < 10 && last?.done !== 2; k++) { w.q.left = 7; const r = w.make(); const out = await r.backfill(0, 0, {}); last = await w.plan(r); if (last.done < 2) { assert.match(String(out.paused), /429/); assert.ok(w.m.get(RESUME_KEY), "읽은 데까지 저장"); } }   // 누를 때마다 러너를 새로 만든다 = 새로고침
  assert.equal(last.done, 2); assert.equal(w.q.ok, need, "한도가 없을 때와 부른 수가 같다"); assert.equal(w.twice(), 0); assert.equal(w.m.has(RESUME_KEY), false, "끝나면 지운다");
  const a = await w.store.getFolder("c1", "t1"), b = await free.store.getFolder("c1", "t1"), n = (f) => Object.values(f.people).map((p) => p.records?.length ?? 0).sort().join(); assert.equal(n(a), n(b), "기록도 한 번에 한 것과 같다");
});
test("#365 한도면 다음 묶음으로 넘어가지 않고 멈추고, ‘계속’을 누르면 같은 묶음을 이어 한다", async () => {
  const w = await world([20000, 20000]), r = w.make(), said = []; w.q.left = 5; const control = { pause: (t) => said.push(t), wait: async () => { if (said.length) w.q.left = 1000; } };   // wait는 묶음마다 불린다. 멈춘 뒤에만 한도가 풀린 셈
  await r.backfill(0, 0, {}, { control }); assert.equal(said.length, 1); assert.match(said[0], /한도\(429\).*저장해 뒀어요.*계속/s); assert.equal(w.q.bad, 3, "쉬었다 두 번 더 해 보고 멈춤"); assert.equal(w.twice(), 0); assert.equal((await w.plan(r)).done, 2);
  assert.ok(LIMIT_HIT.test("RESOURCE_EXHAUSTED") && !LIMIT_HIT.test("blocked by SAFETY") && HARD_FAIL.test("blocked by SAFETY"));
});
test("#365 정리하다 한도에 걸린 것은 연속 실패로 세지 않는다(자동 기록이 꺼지지 않게)", async () => {
  const w = await world([40000]), r = w.make(); for (let k = 0; k < 4; k++) { w.q.left = 1; await r.backfill(0, 0, {}); } const b = (await w.store.getIndex()).bots?.c1; assert.ok(!b?.paused && !b?.fails, JSON.stringify(b));
  const x = await world([2000]), q = x.make(); x.q.reply = () => "죄송하지만 할 수 없어요"; await q.backfill(0, 0, {}); assert.ok((await x.store.getIndex()).bots.c1.fails > 0, "다른 실패는 전처럼 센다");
});
test("#365 멈춘 자동 기록은 정리가 성공하거나 기억을 다시 켜면 풀린다(새 화면에는 푸는 버튼이 없었다)", async () => {
  const stop = (w) => w.store.updateIndex((i) => { i.bots.c1 = { ...(i.bots.c1 ?? { on: true, ignore: [] }), paused: true, fails: 5 }; }), bot = async (w) => { const b = (await w.store.getIndex()).bots.c1; return [!!b.paused, b.fails]; };
  const w = await world([2000]); await stop(w); await w.make().backfill(0, 0, {}); assert.deepEqual(await bot(w), [false, 0]);
  const { createSwitches } = await import("../src/data/memoryswitches.js"), sw = createSwitches({ api: w.api, store: w.store });
  for (const on of [() => sw.setMemory("c1", true, "t1"), () => sw.setMemory("c1", true), () => sw.setMemoryEverywhere(true)]) { await stop(w); await on(); assert.deepEqual(await bot(w), [false, 0]); }
  await stop(w); await sw.setMemoryEverywhere(false); assert.deepEqual(await bot(w), [true, 5], "끌 때는 그대로");
});
test("#365 인물별로 묻다가 한도에 걸리면 덜 읽은 채 ‘끝남’으로 두지 않는다", async () => {
  const w = await world([3000]), r = w.make(); w.q.left = 1;   // 개요만 되고 인물별 질문에서 429
  const out = await r.backfill(0, 0, {}); assert.match(String(out.paused), /429/); assert.equal((await w.plan(r)).done, 0); w.q.left = 100; await r.backfill(0, 0, {}); assert.equal((await w.plan(r)).done, 1); assert.equal(w.twice(), 0);
});
test("#365 짧은 응답이 한 번에 되면 이어 하기 칸에 아무것도 쓰지 않는다", async () => { const w = await world([2000, 2000]); await w.make().backfill(0, 0, {}); assert.equal(w.writes(), 0); assert.equal((await w.plan(w.make())).done, 2); });
test("#365 짧은 응답은 예전처럼 묶고, 긴 응답은 하나씩 저장한다", async () => {
  const short = await world([1500, 1500, 1500]); await short.make().backfill(0, 0, {}); assert.equal([...short.q.asked.keys()].filter((k) => !JSON.parse(k)[1] && !JSON.parse(k)[2].length).length, 1, "한 번에");
  const long = await world([30000, 30000]), r = long.make(); long.q.left = 12; let n = 0; for (; n < 8 && (await long.plan(r)).done < 1; n++) { long.q.left = 12; await r.backfill(0, 0, {}); } const p = await long.plan(r); assert.equal(p.done, 1, "둘째가 덜 됐어도 첫째는 저장");
});
test("#365 읽을 수 없는 답은 남겨 두지 않는다(다음에 새로 묻게)", async () => {
  const w = await world([2000]), r = w.make(); w.q.reply = () => "죄송하지만 할 수 없어요"; await r.backfill(0, 0, {}); assert.equal((await w.plan(r)).done, 0); const before = w.q.ok; w.q.reply = good; await w.make().backfill(0, 0, {}); assert.ok(w.q.ok > before); assert.equal((await w.plan(r)).done, 1);
});
test("#365 이어 하기 칸: 지침·글·모델이 같을 때만 쓰고, 이레가 지나면 버리고, 생각 글은 뺀다", async () => {
  const m = (sys, text, x = {}) => [{ role: "system", content: sys }, { role: "user", content: JSON.stringify({ newest: { text }, ...x }) }], a = askKey(m("s", "글"), { model: "a" });
  assert.equal(a, askKey(m("s", "글", { known: [{ name: "미나" }] }), { model: "a" }), "아는 인물이 늘어도 같은 질문"); for (const b of [askKey(m("t", "글"), { model: "a" }), askKey(m("s", "다른 글"), { model: "a" }), askKey(m("s", "글"), { model: "b" }), askKey(m("s", "글", { focus: "미나" }), { model: "a" })]) assert.notEqual(a, b);
  assert.equal(askKey([...m("s", "글"), { role: "assistant", content: "x" }]), null);
  const kv = new Map(); let t = 1e12; const api = { pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { kv.set(k, v); }, removeItem: async (k) => { kv.delete(k); } } }, now = () => t;
  const b1 = await createCallResume(api, { now }).open("c::t"); b1.put(a, "<think>속으로</think>scene|요약"); await b1.save(); assert.ok(!kv.get(RESUME_KEY).includes("속으로"));
  assert.match((await createCallResume(api, { now }).open("c::t")).get(a), /^scene\|요약/); assert.equal((await createCallResume(api, { now }).open("c::other")).get(a), null); t += 8 * 864e5; assert.equal((await createCallResume(api, { now }).open("c::t")).get(a), null);
  kv.set(RESUME_KEY, "{깨진 값"); assert.equal((await createCallResume(api, { now }).open("c::t")).get(a), null);
});
test("#365 기억을 지우면 모아 둔 답도 지워지고, 켜 둔 러너가 되살리지 않는다", async () => {
  for (const wipe of [(s) => s.deleteFolder("c1", "t1"), (s) => s.deleteBot("c1"), (s) => s.resetAll()]) {
    const w = await world([12000]), r = w.make(); w.q.left = 2; await r.backfill(0, 0, {}); assert.ok(w.m.has(RESUME_KEY)); await wipe(w.store); assert.equal(w.m.has(RESUME_KEY), false);
    w.q.left = 1000; const before = w.q.ok; await r.backfill(0, 0, {}); assert.ok(w.twice() >= 1 && w.q.ok > before, "처음부터 새로 묻는다"); assert.equal((await w.plan(r)).done, 1);
  }
  const kv = new Map([[RESUME_KEY, JSON.stringify({ v: 1, chats: { "c1::a": { at: 1, a: {} }, "c1::b": { at: 1, a: {} } } })]]), api = { pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { kv.set(k, v); }, removeItem: async (k) => { kv.delete(k); } } };
  const { forgetResume } = await import("../src/data/callresume.js"); await forgetResume(api, (k) => k === "c1::a"); assert.deepEqual(Object.keys(JSON.parse(kv.get(RESUME_KEY)).chats), ["c1::b"], "다른 채팅 것은 둔다");
});
test("#365 로어북이 200만 자를 넘으면 그 인물과 상관있는 글만 남긴다(자리 번호는 그대로)", async () => {
  const big = Array.from({ length: 210 }, (_, i) => ({ key: "키" + i, comment: "로어 " + i, content: "가".repeat(10000) })), L = [...big, { key: "케이네", comment: "선생님", content: "케이네는 마을의 선생님이다." }, { key: "", comment: "주인공", content: "{{user}}는 여행자다." }];
  const live = (o) => o.map((e, i) => (e.content ? i : -1)).filter((i) => i >= 0); assert.deepEqual(live(slimLore(L, ["케이네"])), [210]); assert.deepEqual(live(slimLore(L, ["{{user}}"])), [211]); assert.equal(slimLore(L, ["케이네"]).length, L.length); assert.equal(L[0].content.length, 10000, "원래 목록은 그대로");
  const few = L.slice(-12); assert.equal(slimLore(few, ["케이네"]), few, "안 넘치면 손대지 않는다");
  const s = loreSlimmer({ getCurrentLorebookEntries: async () => L, x: 1 }); assert.equal(live(await s.api.getCurrentLorebookEntries()).length, L.length); await s.only(["케이네"], async () => assert.equal(live(await s.api.getCurrentLorebookEntries()).length, 1)); assert.equal(live(await s.api.getCurrentLorebookEntries()).length, L.length, "끝나면 원래대로"); assert.equal(s.api.x, 1);
});

test("#365 로어북이 200만 자를 넘어도 성격 만들기가 막히지 않고, 그 인물 글이 모델에 간다", async () => {
  const { makeTools } = await import("../src/data/memorytools.js"), sent = [], chat = { id: "t", name: "c", message: [] }, char = { chaId: "c1", name: "봇", desc: "소개", chats: [chat] };
  const L = [...Array.from({ length: 210 }, (_, i) => ({ key: "키" + i, comment: "로어 " + i, content: "가".repeat(10000), mode: "normal" })), { key: "케이네", comment: "케이네", content: "케이네는 마을의 선생님이다.", mode: "normal" }];
  const api = Object.freeze({ getCurrentLorebookEntries: async () => L, getCharacter: async () => char, getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getChatFromIndex: async () => chat, getCharacterFromIndex: async () => char, getDatabase: async () => ({}), runLLMModel: async (o) => { sent.push(JSON.stringify(o)); return { type: "success", result: "" }; } });
  const preset = { id: "p", provider: "risuai", model: "submodel", name: "보조" }, scope = { scope: { characterId: "c1", chatKey: "t" }, revision: 1, documents: { d1: { id: "d1", type: "Character", title: "케이네", aliases: [], body: "" } }, people: { profiles: {} } };
  const rt = { settings: { snapshot: () => ({ models: { shared: preset, stages: { writer: { mode: "shared" } } } }), subscribe() {} }, keys: {}, wiki: { snapshot: () => scope, status: () => ({ scope: scope.scope }), subscribe() {} }, trace: null, auto: null };
  const r = await makeTools({ api, rt }).importer.runCharacters(["d1"], { maxCalls: 1 }); assert.doesNotMatch(JSON.stringify(r), /안전한 전체 크기 제한/); assert.equal(sent.length, 1, JSON.stringify(r)); assert.ok(sent[0].includes("마을의 선생님") && !sent[0].includes("가가가가"));
});

const lines = "scene|미나가 등대에서 나침반을 건넸다|별마루|저녁|yes\nwho|미나|나침반을 건넸다|3\nplace|별마루|낡은 등대\nitem|은빛 나침반|바늘이 멈춰 있다|하루\nfaction|등대지기 모임|등대를 지키는 사람들|미나, 하루";
const one = async (set, reply) => { const w = await world([1500], set); const sys = []; w.q.reply = (p, msgs) => { sys.push(msgs[0].content); return p.overview || p.focus ? "none" : reply; }; const r = w.make(); await r.backfill(0, 0, {}); return { x: extraOf(await w.store.getFolder("c1", "t1")), sys, done: (await w.plan(r)).done }; };
test("#364 인물 위키 기록이 꺼져 있어도 ‘장소·물건·소문 기억하기’를 켜면 기록된다", async () => {
  const on = await one({ inject: { world: true } }, lines); assert.equal(on.done, 1); assert.equal(on.sys.filter((s) => s.includes("place|name")).length, 1, "첫 질문에만 묻는다");
  assert.deepEqual(Object.values(on.x.world.place).map((v) => v.name), ["별마루"]); assert.deepEqual(Object.values(on.x.world.item).map((v) => [v.name, v.owner]), [["은빛 나침반", "하루"]]); assert.equal(Object.keys(on.x.world.faction).length, 1);
  const off = await one({}, lines); assert.equal(off.done, 1); assert.ok(!off.sys.some((s) => s.includes("place|name"))); assert.equal(Object.keys(off.x.world.place).length, 0);
});
test("#364 한 번에 묻는(JSON) 방식에서도 장소·물건을 읽는다", async () => {
  const r = await one({ inject: { world: true }, staged: false }, JSON.stringify({ people: [{ name: "미나", act: "건넴", p: 1, s: 1, r: 1 }], scene: { sum: "건넸다" }, world: ["place|별마루|낡은 등대", "item|은빛 나침반|멈춘 바늘|하루"] }));
  assert.equal(r.done, 1); assert.deepEqual([Object.keys(r.x.world.place).length, Object.keys(r.x.world.item).length], [1, 1]);
  const w = createWorldAsk({ json: true }); w.see(JSON.stringify({ people: [] })); assert.deepEqual(w.reports(), []);
});
test("#364 루네 점검: 장소·물건 기록이 꺼진 것을 알고 켜기를 제안할 수 있다", async () => {
  const { createDoctorExtra } = await import("../src/data/runedoctorextra.js"), { DUSK_SETTINGS, doctorMessages } = await import("../src/engine/runedoctor.js"); const S = { settings: {} };
  const x = createDoctorExtra({ getCurrentCharacterIndex: async () => -1, getCurrentChatIndex: async () => -1, pluginStorage: { getItem: async () => null } }, { store: { getIndex: async () => S, updateIndex: async (f) => { f(S); } } }, null);
  assert.match((await x.get()).other.join("\n"), /장소·물건·단체·소문.*꺼짐/); assert.ok(DUSK_SETTINGS["inject.world"].check(true)); assert.equal(await x.setSetting("inject.world", true), undefined); assert.match((await x.get()).other.join("\n"), /inject\.world\): 켜짐/);
  assert.match(JSON.stringify(doctorMessages("요약")), /장소·물건·소문 기억하기/);
});
