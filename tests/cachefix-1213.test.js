// 12-13 캐시 고침 네 가지: 기억이 늦은 턴에 직전 블록 다시 쓰기 · 매 턴 바뀌는 값 · 새로고침 뒤 검사 기록 · 플러그인 모델 표시(#179)
import { readPacked } from "../src/data/packstore.js";
import test from "node:test";
import assert from "node:assert/strict";
import { createMemoryInjector } from "../src/data/memoryinject.js";
import { createMemoryStore } from "../src/data/memorystore.js";
import { createGemTail } from "../src/data/gemtail.js";
import { createGuard, guardSend, guardSent, guardToJSON, guardFromJSON, GUARD_CHARS } from "../src/data/sendguard.js";

async function setup() {
  const kv = new Map(), chat = { id: "t", message: [] }, char = { chaId: "c", name: "봇", globalLore: [] }; let hang = false, rep = null;
  const api = { getDatabase: async () => ({ plugins: [] }), requestPluginPermission: async () => true, getFetchLogs: async () => [], pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => void kv.set(k, v), removeItem: async (k) => void kv.delete(k) },
    getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => char, getChatFromIndex: async () => chat, addRisuReplacer: async (n, f) => { rep = f; } };
  const store = createMemoryStore(api), inj = createMemoryInjector(api, { store, composeWait: 60, storyNow: () => (hang ? new Promise(() => {}) : null), log: () => {} }); await inj.start(); inj.setFinal(true);
  await store.updateIndex((i) => { Object.assign(i.settings.inject, { trimOld: true, trimLimit: 8000 }); });
  const long = (k) => `응답 ${k}: ` + Array.from({ length: 60 }, (_, i) => `그녀는 ${k}번째 장면에서 ${i}번 고개를 끄덕였다.`).join(" ");
  let n = 0;
  const turn = async ({ slow = false, edit = null } = {}) => {
    n++; if (edit != null) chat.message[edit] = { ...chat.message[edit], data: chat.message[edit].data + " 고침" };
    chat.message.push({ role: "user", data: `내 말 ${n}: 오늘 있었던 일을 천천히 묻는다`, chatId: "u" + n });
    await store.updateFolder("c", "t", (f) => { f.cursor = { at: chat.message.length - 2 }; f.people ??= {}; f.people["미나"] = { name: "미나", ctx: "always", digest: `미나는 단서 ${n}을 안다`, records: [] }; });
    hang = slow; const req = [{ role: "system", content: "PRESET" }, ...chat.message.map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.data, memo: m.chatId }))];
    const out = await inj.finalRequest(await rep(req, "model"), "model"); hang = false; chat.message.push({ role: "char", data: long(n), chatId: "a" + n, generationInfo: { model: "gemini-4-carbon" } });
    return { n, cells: out.filter((m) => /^[ua]\d+$/.test(m.memo ?? "")).length, all: chat.message.length - 1, text: out.map((m) => m.content).join("\n") };
  };
  return { turn, store, inj, kv, chat };
}
test("기억 만들기가 늦으면 직전 기억 블록을 다시 쓰고 자른 자리도 지킨다, 이어서 2턴까지만", async () => {
  const s = await setup(); let r; for (let i = 0; i < 14; i++) r = await s.turn(); assert.ok(r.cells < r.all, "먼저 잘려 있어야 함");
  const cut = r.all - r.cells, a = await s.turn({ slow: true }); assert.equal(a.all - a.cells, cut, "자른 자리 그대로"); assert.match(a.text, /단서 14을/); assert.ok(!a.text.includes("단서 15을")); assert.ok(a.text.includes("내 말 15"), "이번 말은 그대로");
  const b = await s.turn({ slow: true }); assert.equal(b.all - b.cells, cut);
  const c = await s.turn({ slow: true }); assert.equal(c.cells, c.all, "세 번째는 옛 대화를 전부 보낸다");
  const d = await s.turn(); assert.ok(d.cells < d.all); assert.match(d.text, /단서 18을/);
});
test("지난 대화를 고쳤거나 쓸 블록이 없으면 옛 대화를 전부 보낸다(AI가 아무것도 못 보는 턴이 없다)", async () => {
  const s = await setup(); const f = await s.turn({ slow: true }); assert.equal(f.cells, f.all); for (let i = 0; i < 13; i++) await s.turn();
  const r = await s.turn({ slow: true, edit: 4 }); assert.equal(r.cells, r.all);
  await s.turn(); await s.store.updateIndex((i) => { i.settings.inject.on = false; }); const off = await s.turn(); assert.equal(off.cells, off.all, "직접 끈 사람은 그대로");
  await s.store.updateIndex((i) => { i.settings.inject.on = true; }); const z = await s.turn({ slow: true }); assert.equal(z.cells, z.all, "끄기 전 블록은 안 쓴다");
});

const chatOf = (n) => ({ message: Array.from({ length: n }, (_, i) => ({ role: i % 2 ? "char" : "user", chatId: "m" + i, data: `원문 ${i} 입니다 ` })) });
const cells = (c, f = (t) => t) => c.message.map((m, i) => ({ role: m.role === "user" ? "user" : "assistant", memo: m.chatId, content: f(m.data.trim(), i) }));
test("검사 기록을 저장했다 읽어도 같고, 원문이 바뀌었거나 모양이 이상하면 안 쓴다", () => {
  const c = chatOf(41), G = createGuard(); guardSent(cells(c, (t, i) => (i % 4 === 0 ? `<p>${t}</p>` : i === 7 ? "aaa" : t)).filter((m) => m.memo !== "m9"), c, G); G.held.add("m4");
  const j = JSON.parse(JSON.stringify(guardToJSON(G, c))), B = guardFromJSON(j, c); assert.deepEqual([...B.last].sort(), [...G.last].sort()); assert.deepEqual([...B.held], ["m4"]); assert.ok(!B.last.has("m9"));
  const more = structuredClone(c); more.message.push({ role: "user", chatId: "z", data: "새 말" }); assert.equal(guardFromJSON(j, more).last.size, G.last.size);
  const e = structuredClone(c); e.message[3].data = "고침"; assert.equal(guardFromJSON(j, e), null);
  for (const bad of [null, 1, {}, { ...j, c: [["m4", -1, 0, "x"]] }, { ...j, x: [1] }, { ...j, f: "없음" }]) assert.equal(guardFromJSON(bad, c), null);
  const r = guardSend(cells(c, (t, i) => (i === 4 ? t : i % 4 === 0 ? `<p>${t}</p>` : i === 7 ? "aaa" : t)), c, B); assert.equal(r.messages[4].content, "<p>원문 4 입니다</p>");
});
test("검사 기록 저장은 원문 그대로면 작고, 많이 달라도 한도를 안 넘는다", () => {
  const c = chatOf(1000), G = createGuard(); guardSent(cells(c), c, G); assert.ok(JSON.stringify(guardToJSON(G, c)).length < 300);
  guardSent(cells(c, (t, i) => `${i}`.repeat(300)), c, G); const j = guardToJSON(G, c); assert.ok(j.c.reduce((a, e) => a + e[3].length, 0) <= GUARD_CHARS); assert.ok(j.c.some((e) => e[0] === "m999"), "최근 글부터"); assert.ok(guardFromJSON(j, c).last.size < 1000);
});

function tail(kv = new Map()) { let t = 1e12; const api = { requestPluginPermission: async () => true, getFetchLogs: async () => [], pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => void kv.set(k, v) }, getDatabase: async () => ({}) }; const g = createGemTail(api, { now: () => t, log: () => {} }); return { g, kv, step: () => { t += 60e3; } }; }
async function play(f, turns) {
  const { g, step } = tail(), chat = [{ role: "char", chatId: "a0", data: "첫 인사 장면이다. ".repeat(5), generationInfo: { model: "gemini-4-neon" } }], outs = []; let prev = null;
  for (let k = 1; k <= turns; k++) {
    chat.push({ role: "user", chatId: "u" + k, data: `내 말 ${k} 그녀에게 묻는다` });
    const out = await g.apply([{ role: "system", content: "PRESET ".repeat(100) }, ...chat.map((m) => ({ role: m.role === "user" ? "user" : "assistant", memo: m.chatId, content: f(m, k) })), { role: "system", content: `[Dusk Long-Term Memory]\n- 기록 ${k}` }], { message: chat }, "c|t", { append: true }); step();
    const v = out.map((m) => m.role + m.content); let i = 0; while (prev && i < prev.length && prev[i] === v[i]) i++;
    outs.push({ k, broke: !!prev && prev.slice(i).join("").length > 2050, user1: out.find((m) => m.memo === "u1")?.content, a1: out.find((m) => m.memo === "a1")?.content, me: out.find((m) => m.memo === "u" + k)?.content }); prev = v; chat.push({ role: "char", chatId: "a" + k, data: `응답 ${k}: ` + "그녀가 대답했다. ".repeat(60), generationInfo: { model: "gemini-4-neon" } });
  }
  return outs;
}
test("모든 지난 내 말에 매 턴 바뀌는 값이 붙어도 매 턴 깨지지 않고, 이번 말에는 새 값이 간다", async () => {
  const o = await play((m, k) => (m.role === "user" ? `[${k}턴] ${m.data}` : m.data), 60), late = o.slice(25); assert.ok(late.filter((x) => x.broke).length <= 2, late.filter((x) => x.broke).map((x) => x.k).join());
  assert.ok(o.every((x) => x.me.startsWith(`[${x.k}턴]`))); const last = o.at(-1), seen = Number(/\[(\d+)턴\]/.exec(last.user1)[1]); assert.ok(last.k - seen <= 21, `옛 값 ${last.k - seen}턴`);
});
test("그런 채팅에서 이름을 바꿔도 3턴 안에 지난 글에 반영된다", async () => {
  const o = await play((m, k) => (m.role === "user" ? `[${k}턴] ` : "") + (k >= 34 ? m.data.replaceAll("그녀", "민지") : m.data), 40); assert.ok(o.find((x) => x.k === 36).a1.includes("민지")); assert.ok(!o.at(-1).a1.includes("그녀"));
});
test("신고 #179: 플러그인 모델을 쓰다 리스 기본 모델로 바꾸면 표시가 풀린다", () => {
  const { g } = tail(), c = (model) => ({ message: [{ role: "user", data: "x" }, { role: "char", data: "y", generationInfo: { model } }] });
  g.geminiFor("k", c("[PM] gemini-4-neon (Vertex AI)")); assert.equal(g.viaPlugin("k"), true);
  assert.equal(g.geminiFor("k", c("gemini-4-neon")), true); assert.equal(g.viaPlugin("k"), false);
  assert.equal(g.geminiFor("k", c("claude-sonnet-5-5")), false); g.geminiFor("k", c("[PM] gemini-4-neon (Vertex AI)")); assert.equal(g.viaPlugin("k"), true);
});
test("저장 한도를 넘으면 오래된 채팅의 검사 기록부터 버리고 채팅 기록은 남긴다", async () => {
  const kv = new Map(), old = (at) => ({ at, gemini: true, ledger: null, sent: [["x", "가".repeat(240000)]], cuts: [], kept: [], guard: { f: "a", e: "a", d: "나".repeat(270000), x: [], c: [], h: [] } });
  kv.set("dusk-cache-ledger", JSON.stringify({ v: 1, chats: { "c|1": old(1), "c|2": old(2), "c|3": old(3), "c|4": old(4) } }));
  const { g } = tail(kv), c = { message: [{ role: "char", chatId: "a0", data: "첫 인사", generationInfo: { model: "gemini-4-neon" } }, { role: "user", chatId: "u1", data: "내 말" }] };
  await g.apply([...c.message.map((m) => ({ role: m.role === "user" ? "user" : "assistant", memo: m.chatId, content: m.data })), { role: "system", content: "[Dusk Long-Term Memory]\n- 기록" }], c, "c|5", { append: true });
  await new Promise((r) => setTimeout(r, 1100)); const v = (await readPacked(kv.get("dusk-cache-ledger"))).chats; assert.deepEqual(Object.keys(v).sort(), ["c|1", "c|2", "c|3", "c|4", "c|5"]);   /* 12-26 한도 60만 → 180만 자, 눌러 담기 */ assert.equal(v["c|1"].guard, null); assert.ok(v["c|4"].guard); assert.ok(v["c|5"].guard);
});

// 12-15 신고 #198: 기억 만들기가 늦고 다시 쓸 블록도 없을 때, 자른 구간의 줄거리가 있으면 자른 자리와 줄거리는 그대로 지킨다
test("다시 쓸 블록이 없는 늦은 턴은 옛 대화를 자르지 않고 보낸다(#198 → 12-16 사용자 결정)", async () => {
  const s = await setup(); let r; for (let i = 0; i < 14; i++) { r = await s.turn(); await s.store.updateFolder("c", "t", (f) => { f.scenes = Array.from({ length: 28 }, (_, k) => ({ at: k, sum: `장면 ${k}의 요약` })); }); }
  r = await s.turn(); assert.ok(r.cells < r.all, "먼저 잘려 있어야 함"); const cut = r.all - r.cells;
  const a = await s.turn({ slow: true }), b = await s.turn({ slow: true }), c = await s.turn({ slow: true });
  assert.equal(a.all - a.cells, cut); assert.equal(b.all - b.cells, cut);
  assert.equal(c.cells, c.all, "12-16 사용자 결정: 쓸 블록이 없는 늦은 턴은 옛 대화를 자르지 않고 보낸다(잊지 않게)");
});

test("12-16 기억 블록을 미리 만들어 두면, 보낼 때 늦어도 최신 기억을 넣는다", async () => {
  const s = await setup(); let r; for (let i = 0; i < 4; i++) r = await s.turn();
  await s.store.updateFolder("c", "t", (f) => { f.people["미나"].digest = "미나는 새 단서를 안다"; });
  assert.equal(await s.inj.prepare(0, 0), true);
  const a = await s.turn({ slow: true }); assert.match(a.text, /새 단서/, "미리 만든 블록");
});
test("12-16 직전 기억 블록을 저장해, 앱을 다시 켠 뒤 늦은 턴에도 다시 쓴다", async () => {
  const s = await setup(); for (let i = 0; i < 4; i++) await s.turn(); await new Promise((r) => setTimeout(r, 350));
  const saved = s.kv.get("dusk.mem.lastBlock"); assert.ok(saved && saved.includes("단서 4을"), "저장됨");
  const s2 = await setup(); for (const [k, v] of s.kv) s2.kv.set(k, v); s2.chat.message.push(...s.chat.message);
  const a = await s2.turn({ slow: true }); assert.match(a.text, /단서 4을/, "다시 켠 뒤에도 기억이 들어감");
});
