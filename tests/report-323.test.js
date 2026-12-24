// 신고 #323-5~9: 내용이 사라지거나 틀리던 것
import test from "node:test";
import assert from "node:assert/strict";
import { applyBaked, bakePatch, buildPatch } from "../src/engine/patch.js";
import { createMemoryStoreV3 } from "../src/data/memorystore3.js";
import { addRow, blankOf, fieldsOf } from "../src/engine/editall.js";
import { createRegressChat } from "../src/data/regress.js";
import { editConflicts, openOnce } from "../src/engine/editguard.js";
import { createReadShare } from "../src/data/hostreads.js";
import { createAffHud } from "../src/data/affhud.js";
import { createGemTail } from "../src/data/gemtail.js";

test("#323-6: 느린 저장소에서 저장 중에 지워도 되살아나지 않고, 다른 채팅 기억은 남는다", async () => {
  for (const how of ["deleteFolder", "deleteBot", "resetAll"]) {
    const kv = new Map(), wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const ps = { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { await wait(60); kv.set(k, v); }, removeItem: async (k) => { kv.delete(k); } };
    const s = createMemoryStoreV3({ pluginStorage: ps }, { deferMs: 20 });
    await s.updateFolder("c", "1", (f) => { f.scenes = [{ id: "a", sum: "지울 것" }]; }); await s.updateFolder("d", "2", (f) => { f.scenes = [{ id: "b", sum: "남을 것" }]; });
    await wait(40);   // 쓰는 중
    await (how === "deleteFolder" ? s.deleteFolder("c", "1") : how === "deleteBot" ? s.deleteBot("c") : s.resetAll()); await wait(250); await s.flush();
    const keys = [...kv.keys()].join(" "), idx = await s.getIndex(); assert.equal(await s.getFolder("c", "1"), null, how); assert.ok(!Object.values(idx.folders).some((f) => f.chaId === "c"), how); assert.ok(!/folder[^ ]*c[|_:.-]1/.test(keys), `${how} ${keys}`);
    if (how !== "resetAll") assert.equal((await s.getFolder("d", "2"))?.scenes[0].sum, "남을 것", how);
  }
});
test("#323-6: 폴더를 못 쓰면 목록도 미루고, 잠시 뒤 다시 쓴다", async () => {
  const kv = new Map(); let bad = true; const jobs = [], timers = { setTimeout: (f, ms) => { jobs.push([f, ms]); return jobs.length; }, clearTimeout: (n) => { if (n) jobs[n - 1] = null; } };
  const s = createMemoryStoreV3({ pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { if (bad && /[.]f[.]/.test(k)) throw new Error("잠깐 끊김"); kv.set(k, v); }, removeItem: async () => {} } }, { deferMs: 20, timers });
  await s.updateFolder("c", "1", (f) => { f.scenes = [{ id: "a", sum: "글" }]; }); await s.flush(); assert.equal(kv.size, 0, "목록만 먼저 저장되지 않는다");
  bad = false; const again = jobs.filter(Boolean).find(([, ms]) => ms >= 5000 && ms < 60000); assert.ok(again, "다시 쓰기 예약"); again[0](); await new Promise((r) => setTimeout(r, 20)); assert.equal(kv.size, 2);
});
test("#323-5: 패치는 에셋을 다 올린 뒤 새로 읽은 봇에 적용돼, 그 사이 온 대화와 고친 로어북이 남는다", async () => {
  const L = (id, content) => ({ id, key: id, comment: id, content, insertorder: 100, mode: "normal" }), base = { chaId: "x", name: "봇", desc: "옛 설명", globalLore: [L("a", "가"), L("b", "나")], chats: [{ id: "1", message: [{ data: "안녕" }] }] };
  const patch = await buildPatch({ kind: "character", base, current: { ...base, desc: "새 설명" }, name: "봇" });
  const baked = await bakePatch(patch, { saveAsset: async () => "x" });
  const now = { ...structuredClone(base), globalLore: [L("a", "가"), L("b", "내가 고침")], chats: [{ id: "1", message: [{ data: "안녕" }, { data: "그 사이 온 말" }] }] };
  const r = applyBaked(baked.patch, now).result; assert.equal(r.desc, "새 설명"); assert.equal(r.chats[0].message.length, 2); assert.equal(r.globalLore[1].content, "내가 고침");
});
test("#323-8: 인물의 첫 기록을 직접 더하면 내용(act)과 등급(g)이 제 칸에 들어간다", () => {
  const f = { people: { 미나: { name: "미나", records: [] } }, cursor: { at: 4 } }; assert.deepEqual(blankOf(f, "people.records"), { act: "", g: "B" });
  assert.ok(addRow(f, "people.records", { act: "문을 열었다" }, { person: "미나" }).ok); const r = f.people["미나"].records[0]; assert.equal(r.act, "문을 열었다"); assert.equal(r.g, "B"); assert.equal(r.text, undefined);
  addRow(f, "people.records", { act: "웃었다" }, { person: "미나" }); assert.equal(f.people["미나"].records[1].g, "B", "둘째 기록도 등급이 비지 않는다"); assert.ok(!fieldsOf(r, "people.records").some((x) => x.path === "user"), "보호 표시는 칸으로 안 보인다");
});
test("#323-9: 기억 열쇠가 채팅 id와 달라도 원래 채팅을 찾아 마지막 답을 옮긴다", async () => {
  const kv = new Map(), store = createMemoryStoreV3({ pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { kv.set(k, v); }, removeItem: async (k) => { kv.delete(k); } } });
  let ch = { chaId: "c", name: "봇", chats: [{ id: "same", message: [{ role: "char", data: "다른 갈래" }] }, { id: "same", risupotWikiScopeId: "scope-2", message: [{ role: "user", data: "안녕" }, { role: "char", data: "마지막 답" }] }] };
  const api = { getCharacterFromIndex: async () => structuredClone(ch), setCharacterToIndex: async (i, c) => { ch = structuredClone(c); } };
  await store.updateFolder("c", "scope-2", (f) => { f.scenes = [{ id: "s", at: 1, sum: "일" }]; }); const folder = await store.getFolder("c", "scope-2");
  const r = await createRegressChat(api, 0, { store, folder, mode: "continue" }); assert.equal(r.carried, true); assert.equal(ch.chats[0].message[0].data, "마지막 답");
});
test("#323-7·13: 같은 창은 하나만 열리고, 닫으면 다시 열리며, 다른 곳에서 끈 항목도 알아챈다", async () => {
  let n = 0; const mk = () => { n++; const panel = { isConnected: true }; return { panel, front() { panel.fronted = (panel.fronted ?? 0) + 1; } }; };
  const [a, b] = await Promise.all([openOnce("assets:char:1", undefined, mk), openOnce("assets:char:1", undefined, mk)]); assert.equal(n, 1); assert.equal(a, b); const c = await openOnce("assets:char:1", undefined, mk); assert.equal(c, a); assert.equal(a.panel.fronted, 2);
  a.panel.isConnected = false; await openOnce("assets:char:1", undefined, mk); assert.equal(n, 2);
  const L = (x) => ({ globalLore: [{ key: "a", content: "가", ...x }] }); assert.equal(editConflicts(L({ enabled: true }), L({ enabled: true, content: "고침" }), L({ enabled: false })).length, 1);
});
test("#323-13: 쓰기 앞에 시작한 읽기에 쓰기 뒤의 읽기가 붙지 않는다", async () => {
  let v = "옛 글"; const share = createReadShare(), read = share.wrap("getChat", async () => { const t = v; await new Promise((r) => setTimeout(r, 20)); return { t }; }, { copy: true });
  const a = read(1); v = "새 글"; share.invalidate(); const b = read(1); assert.equal((await a).t, "옛 글"); assert.equal((await b).t, "새 글");
});
test("#323-13: 멈춘 서버 분석은 앱을 새로 열어도(메모리가 비어도) 저절로 이어받지 않는다", async () => {
  const kv = new Map(), api = { pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => void kv.set(k, v) } }, job = { id: "job-7", state: "running", relay: true };
  const make = (m) => m.createServerAnalysis(api, { cellar: { status: async () => ({ ok: true, features: ["analysis-relay"], url: "u" }), requestFor: () => async () => ({ status: 200, json: { job } }), request: async () => ({ status: 200, json: { job } }) }, remote: { state: () => ({ mode: "remote", online: true }) } });
  const one = await import("../src/data/cellaranalysis.js?first"); make(one); one.markStoppedJob(job); await new Promise((r) => setTimeout(r, 5));
  const two = await import("../src/data/cellaranalysis.js?again"); make(two); await new Promise((r) => setTimeout(r, 5)); assert.equal(two.isStoppedJob(job), true); assert.equal(two.isStoppedJob({ id: "job-8" }), false);
});
test("#323-13: 호감도 HUD를 끄면 예약과 훅이 함께 멈춘다", async () => {
  let reads = 0; const hooks = new Set(), api = { getCurrentCharacterIndex: async () => { reads++; return -1; }, getCurrentChatIndex: async () => 0, addRisuScriptHandler: async (_, f) => hooks.add(f), removeRisuScriptHandler: async (_, f) => hooks.delete(f) };
  const hud = createAffHud(api, { store: { getIndex: async () => ({}) }, debounceMs: 10 }); await hud.start(); hud.onOutput("글"); hud.stop(); hud.onOutput("글"); await new Promise((r) => setTimeout(r, 40)); assert.equal(reads, 0); assert.equal(hooks.size, 0);
  await hud.start(); hud.onOutput("글"); await new Promise((r) => setTimeout(r, 40)); assert.equal(reads, 1, "다시 켜면 돈다"); hud.stop();
});
test("#323-13: 캐시 엔진은 저장한 뒤 채팅 원문을 놓는다", async () => {
  const kv = new Map(), g = createGemTail({ pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => void kv.set(k, v) } }, { log: () => {} });
  const refs = []; await (async () => { for (let i = 0; i < 24; i++) { const chat = { big: new Array(1000).fill(i), message: [{ role: "user", chatId: `u${i}`, data: `말 ${i} 입니다` }, { role: "char", chatId: `a${i}`, data: `답 ${i} 이에요`, generationInfo: { model: "gemini-4-neon" } }, { role: "user", chatId: `v${i}`, data: `다음 말 ${i}` }] };
    await g.apply([{ role: "system", content: "지침" }, ...chat.message.map((m) => ({ role: m.role === "user" ? "user" : "assistant", memo: m.chatId, content: m.data }))], chat, `c|${i}`, {}); refs.push(new WeakRef(chat)); } })();
  await g.flush(); await new Promise((r) => setTimeout(r, 20)); assert.ok(g.handOver().size <= 21, `남은 채팅 ${g.handOver().size}`);
  if (globalThis.gc) { globalThis.gc(); await new Promise((r) => setTimeout(r, 10)); globalThis.gc(); assert.ok(refs.filter((r) => r.deref()).length <= 1); }
});
