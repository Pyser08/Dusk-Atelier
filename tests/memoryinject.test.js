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
  const api = { pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } },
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
  const api = { pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } },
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

test("요약된 옛 대화 빼고 보내기: 켜면 분석된 옛 대화만 요청 사본에서 빠지고, 끄면(기본) 그대로", async () => {
  const m = new Map(), msgs = [];
  for (let i = 0; i < 24; i++) msgs.push({ role: i % 2 ? "char" : "user", data: `${i % 2 ? "봇" : "나"}의 말 ${i}번째 — 충분히 긴 본문이에요.` });
  const chat = { id: "t", message: msgs };
  const api = { pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } },
    getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => ({ chaId: "c", name: "봇" }), getChatFromIndex: async () => chat,
    addRisuReplacer: async (n, f) => { api.rep = f; } };
  const store = createMemoryStore(api); const inj = createMemoryInjector(api, { store }); await inj.start();
  await store.updateFolder("c", "t", (f) => { f.cursor = { at: 22 }; f.scenes.push({ id: "s", sum: "장면", facts: [], who: [] }); });
  const req = [{ role: "system", content: "sys" }, ...msgs.map((x) => ({ role: x.role === "user" ? "user" : "assistant", content: x.data }))];
  assert.equal((await api.rep(req, "model")).length, req.length + 1, "기본 꺼짐");
  await store.updateIndex((i) => { i.settings.inject.trimOld = true; i.settings.inject.trimKeep = 4; });
  const out = await api.rep(req, "model");
  assert.equal(inj.lastRequest().dropped, 16, "12턴 중 최근 4턴(8개)만 남김");
  assert.equal(out.length, req.length - 16 + 1);
  assert.equal(out[0].content, "sys");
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
  const api = { pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } },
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
test("followup (sufficiency check): extra queries reach raw recall only when switched on", async () => {
  const msgs = [];
  for (let i = 0; i < 40; i++) msgs.push({ role: i % 2 ? "char" : "user", data: i === 3 ? "우리 고양이 이름은 나비야, 작년에 데려왔어" : `오늘 날씨 이야기 ${i}번째, 별일 없었어` });
  msgs.push({ role: "user", data: "그때 산 장난감은 누구 주려던 거였지?" });
  const m = new Map(), chat = { id: "t", message: msgs };
  const api = { pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); } },
    getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => ({ chaId: "c", name: "봇" }), getChatFromIndex: async () => chat };
  const embedder = { cfg: () => ({}), scores: async () => null, rawScores: async () => null };
  const store = createMemoryStore(api);
  await store.updateFolder("c", "t", (f) => { f.cursor = { at: 39 }; f.scenes.push({ id: "s", at: 10, sum: "장면", facts: [], who: [], when: "2023-05-01" }); });
  let seen = null; const followup = async (x) => { seen = x; return ["고양이 이름"]; };
  const inj = createMemoryInjector(api, { store, embedder, followup });
  const off = await inj.compose({ character: { chaId: "c", name: "봇" }, chat }, { mark: false });
  assert.equal(seen, null, "기본 꺼짐: 부르지 않는다"); assert.doesNotMatch(off.text, /나비/);
  await store.updateIndex((i) => { i.settings.inject.followup = true; });
  const on = await inj.compose({ character: { chaId: "c", name: "봇" }, chat }, { mark: false });
  assert.match(seen.query, /장난감/); assert.match(seen.block, /장면/);
  assert.match(on.text, /나비/); assert.deepEqual(on.manifest.followup, ["고양이 이름"]);
  const bad = createMemoryInjector(api, { store, embedder, followup: async () => { throw new Error("x"); } });
  assert.ok((await bad.compose({ character: { chaId: "c", name: "봇" }, chat }, { mark: false })).text, "검사가 실패해도 블록은 나온다");
});
