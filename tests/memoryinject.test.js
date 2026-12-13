import test from "node:test";
import assert from "node:assert/strict";
import { buildBlock, insertBlock, shouldInject, injectVerdict, injectReasonText, estimateTokens, upsertLoreEntry, MARKER } from "../src/engine/memoryinject.js";
import { needsDigest, digestTargets, applyDigest, undigested } from "../src/engine/memorydigest.js";
import { createMemoryStore } from "../src/data/memorystore.js";
import { createMemoryInjector } from "../src/data/memoryinject.js";

const rec = (i, g, act, extra = {}) => ({ id: "r" + i, at: i, h: "h" + i, act, g, orphan: false, ...extra });
const folder = (people, scenes = [{ id: "s1", at: 1, sum: "비 오는 옥상", facts: ["비밀 공개", "답 없음"], place: "옥상", who: ["미나", "하루"] }]) => ({ cursor: { at: 1 }, scenes, people });

test("no injection on the first turn, injection from the 2nd", () => {
  const f = folder({}); const s = { on: true, fromTurn: 2 };
  assert.equal(shouldInject(f, s, 1), false); assert.equal(shouldInject(f, s, 2), true); assert.equal(shouldInject(f, { on: true }, 1), true);
  assert.equal(shouldInject({ ...f, cursor: null }, s, 5), true, "cursor가 비어도 남은 기억이 있으면 주입한다(리롤 직후)");
  assert.equal(shouldInject({ cursor: null, scenes: [], people: {} }, s, 5), false, "남은 기억이 없으면 주입하지 않는다");
  assert.equal(shouldInject({ cursor: null, scenes: [{ id: "x", orphan: true }], people: {} }, s, 5), false, "고아뿐이면 주입하지 않는다");
  assert.equal(shouldInject(f, { on: false, fromTurn: 2 }, 5), false);
});
test("injectVerdict returns a reason code", () => {
  const f = folder({});
  assert.deepEqual(injectVerdict(f, { on: false }, 5), { ok: false, reason: "inject-off" });
  assert.equal(injectVerdict(null, {}, 5).reason, "no-folder");
  assert.equal(injectVerdict(f, { fromTurn: 3 }, 2).reason, "before-start-turn");
  assert.equal(injectVerdict({ scenes: [], people: {} }, {}, 5).reason, "no-memory");
  assert.equal(injectVerdict(f, {}, 5).ok, true);
  assert.ok(injectReasonText("no-memory"));
});
test("block contains scene and key moments; empty folder → empty text", () => {
  const f = folder({ 미나: { name: "미나", records: [rec(1, "A", "비밀을 밝힘"), rec(2, "D", "웃음")] } });
  const { text, manifest } = buildBlock(f, { messageCount: 60, recentText: "", settings: {} });
  assert.match(text, /Current scene: 비 오는 옥상 \(옥상\)/); assert.match(text, /미나: .*\(A\) 비밀을 밝힘/);
  assert.ok(manifest.included.some((x) => x.name === "미나"));
  assert.equal(buildBlock({ cursor: { at: 0 }, scenes: [], people: {} }, {}).text, "");
});
test("budget: oversize item is excluded whole, never truncated; target and cap respected", () => {
  const big = { name: "큰", records: Array.from({ length: 5 }, (_, i) => rec(i, "A", "가".repeat(80))) };
  const people = { 큰: { ...big, ctx: "always" } }; for (let i = 0; i < 30; i++) people["p" + i] = { name: "p" + i, ctx: "always", records: [rec(i, "B", "나".repeat(70))] };
  const s = { targetTokens: 300, capTokens: 400, sceneTokens: 300 };
  const { text, manifest } = buildBlock(folder(people), { messageCount: 200, settings: s });
  assert.ok(estimateTokens(text) <= 400);
  assert.ok(manifest.excluded.length > 0);
  for (const line of text.split("\n").filter((l) => l.startsWith("- p"))) assert.ok(line.endsWith("나".repeat(70)) || line.includes("(B) " + "나".repeat(70)));
});
test("in-scene and mentioned people are prioritized over others", () => {
  const people = { 미나: { name: "미나", records: [rec(1, "D", "장면 속 행동")] }, 다른: { name: "다른", records: [rec(1, "A", "중요한 행동")] }, 언급: { name: "언급", records: [rec(1, "D", "언급된 행동")] } };
  const { text } = buildBlock(folder(people), { messageCount: 60, recentText: "언급 이야기", settings: { targetTokens: 70, capTokens: 70 } });
  assert.match(text, /미나:/); assert.match(text, /언급:/);
});
test("context modes: never excluded, auto only when relevant, story-so-far listed", () => {
  const people = { 미나: { name: "미나", records: [rec(1, "A", "장면 행동")] }, 무관: { name: "무관", records: [rec(1, "A", "무관 행동")] }, 숨김: { name: "숨김", ctx: "never", records: [rec(1, "A", "숨김 행동")] }, 고정: { name: "고정", ctx: "always", records: [rec(1, "B", "고정 행동")] } };
  const scenes = [{ id: "s0", at: 0, sum: "첫 만남", facts: [], who: [] }, { id: "s1", at: 1, sum: "비 오는 옥상", facts: [], place: "옥상", who: ["미나"] }];
  const { text, manifest } = buildBlock(folder(people, scenes), { messageCount: 60 });
  assert.match(text, /Story so far:\n- 첫 만남/); assert.match(text, /미나:/); assert.match(text, /고정:/);
  assert.doesNotMatch(text, /무관:|숨김:/); assert.ok(manifest.excluded.some((x) => x.reason === "not-relevant"));
});
test("records within recentSkip of the latest messages are omitted", () => {
  const f = folder({ 미나: { name: "미나", records: [rec(5, "A", "오래된 일"), rec(58, "A", "방금 일")] } });
  const { text } = buildBlock(f, { messageCount: 60, settings: { recentSkip: 8 } });
  assert.match(text, /오래된 일/); assert.doesNotMatch(text, /방금 일/);
});
test("digest replaces old D/C records but A/B stay", () => {
  const f = folder({ 미나: { name: "미나", digest: "요약본", records: [rec(1, "C", "압축됨", { digested: true }), rec(2, "B", "원문 유지", { digested: true })] } });
  const { text } = buildBlock(f, { messageCount: 60 });
  assert.match(text, /요약본/); assert.doesNotMatch(text, /압축됨/); assert.match(text, /원문 유지/);
});
test("insertBlock inserts before last user, replaces an existing block, no mutation", () => {
  const msgs = [{ role: "system", content: "sys" }, { role: "user", content: "a" }, { role: "assistant", content: "b" }, { role: "user", content: "c" }];
  const a = insertBlock(msgs, MARKER + "] one", "beforeLastUser"); assert.equal(a.length, 5); assert.equal(a[3].content, MARKER + "] one"); assert.equal(msgs.length, 4);
  const b = insertBlock(a, MARKER + "] two", "beforeLastUser"); assert.equal(b.length, 5); assert.equal(b.filter((m) => m.content.startsWith(MARKER)).length, 1);
  assert.equal(insertBlock(msgs, MARKER + "]", "afterSystem")[1].content, MARKER + "]");
});
test("lore fallback upsert is idempotent and removable", () => {
  const a = upsertLoreEntry([], "x"), b = upsertLoreEntry(a, "x"), c = upsertLoreEntry(b, "y");
  assert.equal(a.length, 1); assert.deepEqual(a, b); assert.equal(c.length, 1); assert.equal(c[0].content, "y"); assert.equal(upsertLoreEntry(c, "").length, 0);
});
test("digest conditions: >20 records and 10 runs, user digest protected, failure leaves records", () => {
  const rs = Array.from({ length: 25 }, (_, i) => rec(i, "D", "x" + i));
  const p = { name: "미나", records: rs };
  assert.equal(needsDigest(p, 9), false); assert.equal(needsDigest(p, 10), true);
  assert.equal(needsDigest({ ...p, digestUser: true }, 99), false);
  assert.equal(needsDigest({ ...p, records: rs.slice(0, 20) }, 99), false);
  const t = digestTargets(p); assert.equal(t.length, 20);
  assert.throws(() => applyDigest(p, t, "garbage", 10)); assert.equal(undigested(p).length, 25);
  applyDigest(p, t, JSON.stringify({ digest: t.map((r) => r.act).join(" ") }), 10); assert.ok(p.digest.startsWith("x0")); assert.equal(undigested(p).length, 5);
  assert.equal(needsDigest(p, 12), false);
});
test("injector hook: modifies only the request copy and ignores non-model types", async () => {
  const m = new Map();
  const chat = { id: "t", message: [{ role: "user", data: "a" }, { role: "char", data: "b" }, { role: "user", data: "c" }] };
  const api = { getDatabase: async () => ({ username: "유리아", personas: [{ name: "유리아" }] }), pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } },
    getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => ({ chaId: "c", name: "봇" }), getChatFromIndex: async () => chat,
    addRisuReplacer: async (n, f) => { api.rep = f; } };
  const store = createMemoryStore(api); const inj = createMemoryInjector(api, { store });
  assert.equal(await inj.start(), "hook");
  const req = [{ role: "user", content: "c" }];
  assert.equal(await api.rep(req, "model"), req, "no folder → unchanged");
  await store.updateFolder("c", "t", (f) => { f.cursor = { at: 1 }; f.scenes.push({ id: "s", sum: "장면", facts: [], who: [] }); });
  const out = await api.rep(req, "model");
  assert.equal(out.length, 2); assert.match(out[1].content, /Current scene: 장면/);  // 기본 위치 end: 맨 뒤 assert.equal(req.length, 1);
  assert.equal(await api.rep(req, "memory"), req);
  assert.equal(inj.lastRequest().injected, true);
  await store.updateFolder("c", "t", (f) => { f.cursor = null; });  // 마지막 분석 응답을 리롤한 직후 상태
  assert.equal((await api.rep(req, "model")).length, 2, "cursor가 비어도 남은 기억은 주입된다");
  await store.updateIndex((i) => { i.settings.inject.fromTurn = 3; }); assert.equal(await api.rep(req, "model"), req, "before fromTurn → none");
  assert.equal(inj.lastRequest().reason, "before-start-turn");
});
test("injector falls back to lore mode without the hook; syncLore is idempotent", async () => {
  const m = new Map(); let saved = null;
  const chat = { id: "t", localLore: [], message: [{ role: "user", data: "a" }, { role: "char", data: "b" }, { role: "user", data: "c" }] };
  const api = { getDatabase: async () => ({ username: "유리아", personas: [{ name: "유리아" }] }), pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } },
    getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => ({ chaId: "c" }), getChatFromIndex: async () => chat,
    setChatToIndex: async (_c, _t, v) => { saved = v; chat.localLore = v.localLore; } };
  const store = createMemoryStore(api); const inj = createMemoryInjector(api, { store });
  assert.equal(await inj.start(), "lore");
  await store.updateFolder("c", "t", (f) => { f.cursor = { at: 1 }; f.scenes.push({ id: "s", sum: "장면", facts: [], who: [] }); });
  assert.equal(await inj.syncLore(0, 0), true); assert.equal(chat.localLore.length, 1);
  assert.equal(await inj.syncLore(0, 0), false);
});
test("budget: a person who does not fit whole keeps their most important moments instead of vanishing", () => {
  const recs = [rec(1, "S", "가".repeat(60)), rec(2, "A", "나".repeat(60)), rec(3, "C", "다".repeat(60)), rec(4, "D", "라".repeat(60))];
  const people = { 미나: { name: "미나", ctx: "always", records: recs } };
  const { text, manifest } = buildBlock(folder(people), { messageCount: 200, settings: { targetTokens: 140, capTokens: 140, sceneTokens: 60, eventTokens: 0 } });
  assert.match(text, /- 미나/, "예산이 빡빡해도 인물이 통째로 빠지지 않는다");
  assert.ok(text.includes("가".repeat(60)), "가장 중요한 순간은 남는다");
  assert.ok(!text.includes("라".repeat(60)), "덜 중요한 순간부터 빠진다");
  assert.ok(estimateTokens(text) <= 140);
  assert.ok(manifest.included.some((x) => x.name === "미나"));
});
import { pastScenes } from "../src/engine/memoryinject.js";
test("과거 회상: 예산 때문에 빠진 오래된 장면 중 지금 글과 겹치는 것만 짧게 넣는다", () => {
  const scenes = [
    { id: "s1", at: 1, sum: "옥상에서 우유팩 사건이 벌어짐", facts: ["사과 거부"], place: "옥상", who: ["미나"] },
    { id: "s2", at: 2, sum: "도서관에서 시험 공부", facts: [], place: "도서관", who: ["하루"] },
    ...Array.from({ length: 12 }, (_, i) => ({ id: "m" + i, at: 3 + i, sum: "가".repeat(120) + i, facts: [], place: "", who: [] })),
    { id: "cur", at: 30, sum: "현재", facts: [], place: "", who: [] }
  ];
  const f = { cursor: { at: 30 }, scenes, people: {} };
  const withPast = buildBlock(f, { messageCount: 100, recentText: "우유팩 사건 때 사과 거부한 거 기억나?", settings: { eventTokens: 100 } });
  assert.match(withPast.text, /Earlier, relevant to now:/); assert.match(withPast.text, /우유팩 사건/); assert.ok(!/시험 공부/.test(withPast.text));
  const none = buildBlock(f, { messageCount: 100, recentText: "아무 상관 없는 이야기", settings: { eventTokens: 100 } });
  assert.ok(!/Earlier, relevant/.test(none.text));
  assert.deepEqual(pastScenes([], "x", 100), { lines: [], tokens: 0 });
});

import { coversRecord } from "../src/engine/memorydigest.js";
test("digest 안전: 요약이 담지 못한 기록은 digested로 표시하지 않아 계속 주입된다", () => {
  assert.ok(coversRecord("미나는 옥상에서 하루에게 비밀을 털어놓았다", "옥상에서 비밀을 털어놓음"));
  assert.ok(!coversRecord("둘은 친해졌다", "시험 전날 도서관에서 밤을 새웠다"));
  const rs = [rec(1, "D", "옥상에서 비밀을 털어놓음"), rec(2, "D", "시험 전날 도서관에서 밤을 새웠다")].concat(Array.from({ length: 23 }, (_, i) => rec(10 + i, "D", "기타" + i)));
  const p = { name: "미나", records: rs };
  const t = digestTargets(p);
  applyDigest(p, t, JSON.stringify({ digest: "미나는 옥상에서 비밀을 털어놓았고 이후 친해졌다" }), 10);
  assert.equal(rs[0].digested, true); assert.ok(!rs[1].digested, "요약에 없는 기록은 남는다");
});

test("12-09 옛 대화 30% 자르기: 한도를 넘으면 정리된 옛 대화를 잘라 최근 30% 안쪽만 남기고, 끄면 그대로", async () => {
  const m = new Map(), msgs = [], long = "충분히 긴 본문이에요 ".repeat(150);
  for (let i = 0; i < 24; i++) msgs.push({ role: i % 2 ? "char" : "user", data: `${i % 2 ? "봇" : "나"}의 말 ${i}번째 — ${long}`, chatId: "m" + i });
  const chat = { id: "t", message: msgs };
  const api = { getDatabase: async () => ({ username: "유리아", personas: [{ name: "유리아" }] }), pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } },
    getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => ({ chaId: "c", name: "봇" }), getChatFromIndex: async () => chat,
    addRisuReplacer: async (n, f) => { api.rep = f; } };
  const store = createMemoryStore(api); const inj = createMemoryInjector(api, { store }); await inj.start();
  await store.updateFolder("c", "t", (f) => { f.cursor = { at: 22 }; f.scenes.push({ id: "s", sum: "장면", facts: [], who: [] }); });
  const req = [{ role: "system", content: "sys" }, ...msgs.map((x) => ({ role: x.role === "user" ? "user" : "assistant", content: x.data, memo: x.chatId }))];
  await store.updateIndex((i) => { i.settings.inject.trimOld = false; });
  assert.equal((await api.rep(req, "model")).length, req.length + 1, "끄면 그대로");
  await store.updateIndex((i) => { i.settings.inject.trimOld = true; i.settings.inject.trimLimit = 8000; });
  const out = await api.rep(req, "model"), d = inj.lastRequest().dropped;
  assert.ok(d >= 12 && d % 2 === 0, `잘린 수 ${d}`); assert.equal(out.length, req.length - d + 1); assert.equal(out[0].content, "sys");
  assert.equal(out.at(-1).content, req.at(-1).content.trim(), "최신 입력은 남음(12-10: 글 앞뒤 공백은 늘 정리)");
  const again = await api.rep(req, "model"); assert.equal(inj.lastRequest().dropped, d, "한도 안이면 경계 그대로");
  assert.deepEqual(again.map((x) => x.content), out.map((x) => x.content));
});

test("12-10 자른 경계는 새로고침(새 주입기) 뒤에도 그대로 — 처음부터 다시 재면 경계가 옮겨져 캐시가 깨졌다", async () => {
  const m = new Map(), msgs = [], long = "충분히 긴 본문이에요 ".repeat(150);
  for (let i = 0; i < 24; i++) msgs.push({ role: i % 2 ? "char" : "user", data: `${i % 2 ? "봇" : "나"}의 말 ${i}번째 — ${long}` });
  const chat = { id: "t", message: msgs };
  const mk = () => { const api = { getDatabase: async () => ({ username: "유리아", personas: [{ name: "유리아" }] }), pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } },
    getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => ({ chaId: "c", name: "봇" }), getChatFromIndex: async () => chat,
    addRisuReplacer: async (n, f) => { api.rep = f; } }; return api; };
  const a1 = mk(), store = createMemoryStore(a1), inj1 = createMemoryInjector(a1, { store }); await inj1.start();
  await store.updateFolder("c", "t", (f) => { f.cursor = { at: 22 }; f.scenes.push({ id: "s", at: 3, sum: "장면", facts: [], who: [] }); });
  await store.updateIndex((i) => { i.settings.inject.trimOld = true; i.settings.inject.trimLimit = 8000; });
  const req = (n) => [{ role: "system", content: "sys" }, ...msgs.slice(0, n).map((x) => ({ role: x.role === "user" ? "user" : "assistant", content: x.data }))];
  chat.message = msgs.slice(0, 21); const first = await a1.rep(req(21), "model"), d1 = inj1.lastRequest().dropped; assert.ok(d1 > 0);
  await new Promise((r) => setTimeout(r, 700));   // 저장(0.6초 뒤)
  chat.message = msgs.slice(0, 23);
  const a2 = mk(), inj2 = createMemoryInjector(a2, { store: createMemoryStore(a2) }); await inj2.start();
  const after = await a2.rep(req(23), "model"), same = await a1.rep(req(23), "model");
  assert.deepEqual(after.map((x) => x.content), same.map((x) => x.content), "새로고침 뒤에도 같은 세션과 똑같이");
  const saved = JSON.parse(m.get("dusk-trim-held")); assert.ok(Object.values(saved.chats).some((e) => typeof e.s === "string" && e.s.includes("[Dusk Story So Far]")), "줄거리도 저장");
  // 저장된 줄거리를 그대로 쓴다(그사이 장면 요약이 바뀌어도 경계가 같으면 같은 글)
  await store.updateFolder("c", "t", (f) => { f.scenes[0].sum = "고친 장면"; });
  const a4 = mk(), inj4 = createMemoryInjector(a4, { store: createMemoryStore(a4) }); await inj4.start();
  const o4 = (await a4.rep(req(23), "model")).map((x) => x.content), sm = same.map((x) => x.content);
  assert.equal(o4.length, sm.length); assert.deepEqual(o4.slice(0, -1), sm.slice(0, -1), "줄거리·대화 같은 글(끝 기억 블록만 고친 장면을 반영)");
  m.delete("dusk-trim-held");
  const a3 = mk(), inj3 = createMemoryInjector(a3, { store: createMemoryStore(a3) }); await inj3.start();
  const fresh = await a3.rep(req(23), "model");
  assert.notDeepEqual(fresh.map((x) => x.content), same.map((x) => x.content), "저장이 없으면 경계가 옮겨진다(시험이 의미 있는지)");
  void first; void d1;
});
// 2.1.9 제보: 예산 때문에 일부만 깎인 기록은 manifest.trimmedIds에 남겨 '예산 제한'으로 센다(예전엔 관련 없음으로 셌다).
test("예산에 맞추려고 덜 중요한 순간을 뺀 기록은 trimmedIds에 남는다", () => {
  const people = { 가: { name: "가", ctx: "always", records: [1, 2, 3, 4, 5].map((i) => rec(i, "A", "가".repeat(50))) } };
  const { manifest } = buildBlock(folder(people), { messageCount: 200, settings: { targetTokens: 90, capTokens: 130, sceneTokens: 0 } });
  assert.ok(manifest.recordIds.length > 0 && manifest.recordIds.length < 5);
  assert.deepEqual([...manifest.trimmedIds].sort(), ["r1", "r2", "r3", "r4", "r5"].filter((id) => !manifest.recordIds.includes(id)).sort());
});
test("예산이 넉넉하면 trimmedIds는 비어 있다", () => {
  const people = { 가: { name: "가", ctx: "always", records: [rec(1, "A", "짧은 기록")] } };
  const { manifest } = buildBlock(folder(people), { messageCount: 200, settings: {} });
  assert.deepEqual(manifest.trimmedIds, []);
});

// 2.2.11 HypaPlus 방식: process 훅에서 메시지 번호(chat_index)로 뺀다 — 요청 글 모양이 달라도 빠지고, beforeRequest는 다시 빼지 않는다
test("2.2.29: 요약된 옛 대화 빼기는 process 단계(번호 조건)를 쓰지 않는다 — 최근 메시지까지 빠지던 위험(A3→B1 제보)", async () => {
  const m = new Map();
  const api = { getDatabase: async () => ({ username: "유리아", personas: [{ name: "유리아" }] }), pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } },
    getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => ({ chaId: "c", name: "봇" }), getChatFromIndex: async () => ({ id: "t", message: [] }),
    addRisuReplacer: async (n, f) => { api.rep = f; }, addRisuScriptHandler: async (n, f) => { api[n] = f; } };
  const store = createMemoryStore(api); const inj = createMemoryInjector(api, { store }); await inj.start();
  assert.equal(await inj.startTrim(), false); assert.equal(api.process, undefined, "process 훅을 달지 않음");
});
test("2.2.29: 요청 맞추기로 옛 대화를 빼도 요청 끝쪽(최신 입력·바로 앞 대화)은 늘 남는다", async () => {
  const { trimCovered } = await import("../src/engine/historytrim.js");
  const chat = []; for (let i = 0; i < 30; i++) chat.push({ role: i % 2 ? "char" : "user", data: `같은 말 반복되는 본문입니다 ${i % 2 ? "봇" : "나"} — 충분히 길게 ${i < 28 ? i : "x"}` });
  const req = chat.map((c) => ({ role: c.role === "char" ? "assistant" : "user", content: c.data }));
  const r = trimCovered(req, chat, { keepTurns: 4, step: 4, coveredAt: 27 });
  const tail = req.slice(-4).map((x) => x.content);
  assert.deepEqual(r.messages.slice(-4).map((x) => x.content), tail, "끝 4개는 그대로");
  assert.ok(r.dropped > 0, "옛 대화는 빠짐");
});

test("insertBlock end: 기억 블록이 유저의 최신 입력 뒤에 오면, 그 입력에 먼저 반응하라는 줄을 붙인다(입력 무시 방지)", () => {
  const msgs = [{ role: "system", content: "sys" }, { role: "assistant", content: "a" }, { role: "user", content: "입 안에 싼다" }];
  const out = insertBlock(msgs, "[Dusk Memory]\n기억", "end");
  assert.equal(out.at(-1).role, "system");
  assert.match(out.at(-1).content, /latest message/);
  const before = insertBlock(msgs, "[Dusk Memory]\n기억", "beforeLastUser");
  assert.doesNotMatch(before.find((m) => m.content.startsWith("[Dusk Memory")).content, /latest message/);
});
// 11-30: 원문 조각의 날짜를 '다음 장면'에서 가져와, 새 장면이 안 생긴 같은 날 대화에 며칠 뒤 날짜가 붙던 문제
async function rawDates({ scenes, texts = {}, opt = {}, ask = "고양이 이름이 뭐였지?" }) {
  const msgs = []; for (let i = 0; i < 40; i++) msgs.push({ role: i % 2 ? "char" : "user", data: texts[i] ?? `별일 없는 이야기 ${i}번째` });
  msgs.push({ role: "user", data: ask });
  const m = new Map(), chat = { id: "t", message: msgs };
  const api = { getDatabase: async () => ({ username: "유리아", personas: [{ name: "유리아" }] }), pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } },
    getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => ({ chaId: "c", name: "봇" }), getChatFromIndex: async () => chat };
  const store = createMemoryStore(api);
  await store.updateFolder("c", "t", (f) => { f.cursor = { at: 39 }; for (const [at, when] of scenes) f.scenes.push({ id: `s${at}`, at, sum: `장면 ${at}`, facts: [], who: [], when }); });
  await store.updateIndex((i) => { i.settings.inject.saver = false; Object.assign(i.settings.inject, { rawNeighbor: 0, rawPicks: 1, ...opt }); });
  const inj = createMemoryInjector(api, { store, embedder: { cfg: () => ({}), scores: async () => null, rawScores: async () => null } });
  const c = await inj.compose({ character: { chaId: "c", name: "봇" }, chat }, { mark: false });
  return c.text.slice(c.text.indexOf("Original excerpts"));
}
test("원문 조각 날짜: 장면 사이의 말은 앞 장면의 날짜를 쓴다(다음 장면 날짜가 아니라)", async () => {
  const t = await rawDates({ scenes: [[2, "2023-05-01"], [15, "2023-05-20"]], texts: { 8: "우리 고양이 이름은 나비야" } });
  assert.match(t, /\[2023-05-01\][^\n]*나비/);
});
test("원문 조각 날짜: 글에 이야기 날짜가 나오면 그 뒤는 그 날짜, 다음 장면보다 늦은 날짜(약속·미래)는 무시", async () => {
  const a = await rawDates({ scenes: [[2, "2023-05-01"], [15, "2023-05-20"]], texts: { 6: "(2023년 5월 20일 오후 1:14) 오랜만이야", 8: "우리 고양이 이름은 나비야" } });
  assert.match(a, /\[2023-05-20\][^\n]*나비/);
  const b = await rawDates({ scenes: [[2, "2023-05-01"], [15, "2023-05-03"]], texts: { 6: "(2023년 8월 20일) 이날 만나자", 8: "우리 고양이 이름은 나비야" } });
  assert.match(b, /\[2023-05-01\][^\n]*나비/);
});
test("실제 날짜 붙이기: 때를 묻는 말일 때만(기본), false면 끔, always면 늘", async () => {
  const a = { scenes: [[2, "2023-05-25"]], texts: { 8: "어제 고양이 이름을 나비로 지었어" } };
  assert.doesNotMatch(await rawDates(a), /2023-05-24/, "때를 묻지 않으면 그대로");
  assert.match(await rawDates({ ...a, ask: "고양이 이름을 언제 지었어?" }), /어제\(2023-05-24\) 고양이/);
  assert.doesNotMatch(await rawDates({ ...a, ask: "고양이 이름을 언제 지었어?", opt: { absDates: false } }), /2023-05-24/);
  assert.match(await rawDates({ ...a, opt: { absDates: "always" } }), /어제\(2023-05-24\) 고양이/);
  assert.match(await rawDates({ ...a, texts: { 8: "며칠 전 고양이 이름을 나비로 지었어" }, ask: "고양이 이름을 언제 지었어?" }), /2023-05-25 기준 며칠 전 고양이/);
});
test("실제 날짜 붙이기: 요약 칸에도, 때를 묻는 건 내 마지막 말로만 판단한다(앞 응답의 ‘언제’는 보지 않는다)", async () => {
  const run = async (ask, prevReply) => {
    const msgs = []; for (let i = 0; i < 40; i++) msgs.push({ role: i % 2 ? "char" : "user", data: i === 39 ? prevReply : `별일 없는 이야기 ${i}번째` }); msgs.push({ role: "user", data: ask });
    const m = new Map(), chat = { id: "t", message: msgs };
    const api = { pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } }, getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => ({ chaId: "c", name: "봇" }), getChatFromIndex: async () => chat };
    const store = createMemoryStore(api);
    await store.updateFolder("c", "t", (f) => { f.cursor = { at: 39 }; f.scenes.push({ id: "a", at: 4, sum: "어제 산에 다녀왔다고 말했다", facts: [], who: [], when: "2023-05-25" }, { id: "b", at: 20, sum: "장면", facts: [], who: [], when: "2023-06-01" }); });
    return (await createMemoryInjector(api, { store }).compose({ character: { chaId: "c", name: "봇" }, chat }, { mark: false })).text;
  };
  assert.match(await run("산에 언제 다녀왔어?", "응"), /어제\(2023-05-24\) 산에/);
  assert.doesNotMatch(await run("산은 어땠어?", "언제 갔더라?"), /2023-05-24/);
});
test("이름 통일: 기본 켜짐 — 임베딩 글만 실제 이름으로, 끄면 {{user}}로(블록에 보이는 글은 그대로)", async () => {
  const msgs = []; for (let i = 0; i < 40; i++) msgs.push({ role: i % 2 ? "char" : "user", data: `별일 없는 이야기 ${i}번째` });
  msgs.push({ role: "user", data: "이야기 4번째 뭐였지?" });
  for (const on of [false, true]) {   // 기본 켜짐, false면 끔
    const m = new Map(), chat = { id: "t", message: msgs }; let seen = [];
    const api = { getDatabase: async () => ({ username: "유리아", personas: [{ name: "유리아" }] }), pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } },
      getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => ({ chaId: "c", name: "봇" }), getChatFromIndex: async () => chat };
    const store = createMemoryStore(api);
    await store.updateFolder("c", "t", (f) => { f.cursor = { at: 39 }; f.scenes.push({ id: "s", at: 2, sum: "장면", facts: [], who: [], when: "2023-05-01" }); });
    await store.updateIndex((i) => { i.settings.inject.saver = false; if (!on) i.settings.inject.rawUserName = false; });
    const inj = createMemoryInjector(api, { store, embedder: { cfg: () => ({}), scores: async () => null, rawScores: async (_f, items) => { seen = items; return null; } } });
    const c = await inj.compose({ character: { chaId: "c", name: "봇" }, chat }, { mark: false });
    assert.equal(seen.some((x) => (x.find ?? x.t).startsWith("유리아:")), on);
    assert.match(c.text, /\{\{user\}\}: 별일/); assert.doesNotMatch(c.text, /유리아:/);
  }
});
test("Jev 섞기: 기준 미달을 버리지 않고 점수 순으로 앞에 세우며, 후보 글에는 실제 이름이 들어간다", async () => {
  const msgs = []; for (let i = 0; i < 40; i++) msgs.push({ role: i % 2 ? "char" : "user", data: `별일 없는 이야기 ${i}번째` });
  msgs.push({ role: "user", data: "이야기 4번째 뭐였지?" });
  const m = new Map(), chat = { id: "t", message: msgs }; let items = null;
  const api = { getDatabase: async () => ({ username: "유리아", personas: [{ name: "유리아" }] }), pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } },
    getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => ({ chaId: "c", name: "봇" }), getChatFromIndex: async () => chat };
  const store = createMemoryStore(api);
  await store.updateFolder("c", "t", (f) => { f.cursor = { at: 39 }; f.scenes.push({ id: "s", at: 2, sum: "장면", facts: [], who: [], when: "2023-05-01" }); });
  await store.updateIndex((i) => { Object.assign(i.settings.inject, { saver: false, rawUserName: true, rawRerankMix: 0.5, rawRerankPool: 60, rawNeighbor: 0, rawPicks: 1 }); });
  const inj = createMemoryInjector(api, { store, embedder: { cfg: () => ({}), scores: async () => null, rawScores: async () => null }, rerank: async (x) => { items = x.items; return new Map(x.items.map((it) => [it.id, /14번째/.test(it.text) ? 3 : 0])); } });
  const c = await inj.compose({ character: { chaId: "c", name: "봇" }, chat }, { mark: false });
  assert.ok(items.some((x) => x.text.startsWith("[2023-05-01] 유리아:") || x.text.includes("유리아:")));
  assert.match(c.text, /14번째/);
});
test("기본 설정에서 새 순위가 쓰인다: 앞 2개만 이웃, 글자보다 의미 순위를 먼저", async () => {
  const msgs = []; for (let i = 0; i < 60; i++) msgs.push({ role: i % 2 ? "char" : "user", data: `별일 없는 이야기 ${i}번째` });
  msgs.push({ role: "user", data: "이야기 4번째 뭐였지?" });
  const m = new Map(), chat = { id: "t", message: msgs };
  const api = { getDatabase: async () => ({ username: "유리아", personas: [{ name: "유리아" }] }), pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } },
    getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => ({ chaId: "c", name: "봇" }), getChatFromIndex: async () => chat };
  const store = createMemoryStore(api);
  await store.updateFolder("c", "t", (f) => { f.cursor = { at: 59 }; f.scenes.push({ id: "s", at: 2, sum: "장면", facts: [], who: [], when: "2023-05-01" }); });
  const sem = (items) => new Map(items.map((x) => [x.id, x.id === 25 ? 1 : 0.001 * (60 - x.id) / 60]));
  const inj = createMemoryInjector(api, { store, embedder: { cfg: () => ({}), scores: async () => null, rawScores: async (_f, items) => sem(items) } });
  const c = await inj.compose({ character: { chaId: "c", name: "봇" }, chat }, { mark: false });
  assert.match(c.text, /25번째/); assert.match(c.text, /24번째/); assert.match(c.text, /26번째/);
});
test("요약 기록의 날짜: 새 장면이 안 생긴 다음 날 말에 앞 장면 날짜를 붙이지 않는다(글에 적힌 날짜가 더 늦으면 그 날짜)", async () => {
  const msgs = []; for (let i = 0; i < 40; i++) msgs.push({ role: i % 2 ? "char" : "user", data: i === 6 ? "(2023년 6월 9일 오후 7:55) 안녕" : `별일 없는 이야기 ${i}번째` });
  msgs.push({ role: "user", data: "나비가 학교 연설을 했던가?" });
  const m = new Map(), chat = { id: "t", message: msgs };
  const api = { getDatabase: async () => ({ username: "유리아", personas: [{ name: "유리아" }] }), pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } },
    getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => ({ chaId: "c", name: "봇" }), getChatFromIndex: async () => chat };
  const store = createMemoryStore(api);
  const rec = (id, at, act) => ({ id, at, act, g: "A", p: 3, s: 3, r: 2, sit: "s1", kd: "f", fc: "H" });
  await store.updateFolder("c", "t", (f) => { f.cursor = { at: 39 };
    for (const [id, at, when] of [["s1", 2, "2023-05-25"], ["s2", 20, "2023-06-27"]]) f.scenes.push({ id, at, sum: `장면 ${id}`, facts: [], who: ["나비"], when });
    f.people["나비"] = { name: "나비", aliases: [], records: [rec("r1", 3, "5월에 산책을 했다"), rec("r2", 8, "학교에서 연설을 했다")] }; });
  const inj = createMemoryInjector(api, { store });
  const c = await inj.compose({ character: { chaId: "c", name: "봇" }, chat }, { mark: false, focus: ["나비"] });
  assert.match(c.text, /\[2023-05-25\][^\n]*산책/); assert.match(c.text, /\[2023-06-09\][^\n]*연설/);
});
import { trimAll } from "../src/data/memoryinject.js";
test("12-10 trimAll: 위키 훅과 같은 정리(앞뒤 공백), 바뀐 게 없으면 같은 배열", () => {
  const a = [{ role: "system", content: "규칙\n" }, { role: "user", content: [{ type: "text", text: " 말 " }] }, { role: "assistant", content: "응답" }];
  const b = trimAll(a); assert.equal(b[0].content, "규칙"); assert.equal(b[1].content[0].text, "말"); assert.equal(b[2], a[2]);
  assert.equal(trimAll(b), b, "두 번 해도 같음");
});
// 12-10 신고 #132·#134·#135: 리스 '시스템 역할 바꾸기'가 assistant면 내 말 뒤 기억 블록(system)이 assistant가 되어 요청이 assistant로 끝났다 → user로
test("12-10 시스템 역할을 assistant로 바꾸는 설정이면 내 말 뒤 system 칸은 user로 보낸다", async () => {
  const m = new Map(), msgs = [{ role: "user", data: "안녕" }, { role: "char", data: "응" }, { role: "user", data: "지금 말" }], chat = { id: "t", message: msgs };
  const mk = (srr) => { const api = { getDatabase: async (k) => (k?.includes?.("systemRoleReplacement") ? { systemRoleReplacement: srr } : { username: "유리아", personas: [{ name: "유리아" }] }), pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } },
    getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => ({ chaId: "c", name: "봇" }), getChatFromIndex: async () => chat, addRisuReplacer: async (n, f) => { api.rep = f; } }; return api; };
  for (const [srr, want] of [["assistant", "user"], ["", "system"]]) {
    const api = mk(srr), store = createMemoryStore(api), inj = createMemoryInjector(api, { store }); await inj.start(); inj.gemTail?.setFit?.(false);   // 12-10 #147: 맞춤 끈 채로 endSafe만
    await store.updateFolder("c", "t", (f) => { f.cursor = { at: 1 }; f.people = { 미나: { name: "미나", ctx: "always", records: [{ id: "r1", at: 1, kind: "A", text: "미나가 웃었다", imp: 3 }] } }; });
    const out = await api.rep([{ role: "system", content: "sys" }, { role: "user", content: "안녕" }, { role: "assistant", content: "응" }, { role: "user", content: "지금 말" }], "model");
    assert.equal(out.at(-1).role, want, `설정 '${srr}'`);
  }
});
