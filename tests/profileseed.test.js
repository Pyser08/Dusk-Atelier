import test from "node:test";
import assert from "node:assert/strict";
import { ensureProfiles, missingProfiles } from "../src/data/profileseed.js";
import { planPeopleBatches, peopleImportBatchPrompt } from "../src/data/pot/people-import.js";

test("기본 성격 없는 인물만 골라 묶음으로 만든다(최대 max명)", async () => {
  const scope = { documents: { a: { id: "a", type: "Character", title: "가" }, b: { id: "b", type: "Character", title: "나" }, c: { id: "c", type: "Character", title: "다" }, l: { id: "l", type: "Location" } }, people: { profiles: { a: {} } } };
  assert.deepEqual(missingProfiles(scope).map((d) => d.id), ["b", "c"]);
  const calls = [];
  const imp = { runCharacters: async (ids) => { calls.push(ids); for (const id of ids) scope.people.profiles[id] = {}; return { made: ids, failed: [] }; } };
  const memory = { flow: { runtime: () => ({ wiki: { snapshot: () => scope }, settings: { snapshot: () => ({}) } }), tools: () => ({ importer: imp, busy: () => false }) } };
  assert.equal(await ensureProfiles(memory, { max: 4 }), 2);
  assert.deepEqual(calls, [["b", "c"]], "한 번에 넘긴다");
});

test("인물 프로필을 꺼 두었거나 다른 작업 중이면 만들지 않는다", async () => {
  const scope = { documents: { z: { id: "z", type: "Character" } }, people: { profiles: {} } };
  const imp = { runCharacters: async () => assert.fail("부르면 안 됨") };
  const mk = (off, busy) => ({ flow: { runtime: () => ({ wiki: { snapshot: () => scope }, settings: { snapshot: () => ({ peopleProfileEnabled: !off }) } }), tools: () => ({ importer: imp, busy: () => busy }) } });
  assert.equal(await ensureProfiles(mk(true, false)), 0);
  assert.equal(await ensureProfiles(mk(false, true)), 0);
});

test("묶음 나누기: 겹치는 자료는 한 번만 세고, 한도를 넘으면 나누고, 혼자 넘는 인물은 한 사람씩", () => {
  const S = (ref, n) => ({ ref, label: ref, content: "x".repeat(n) });
  const card = S("card", 400);
  const it = (id, extra) => ({ id, related: [card, ...extra] });
  const { batches, single } = planPeopleBatches([it("a", [S("la", 100)]), it("b", [S("lb", 100)]), it("c", [S("lc", 100)]), it("big", [S("huge", 5000)]), it("d", [S("ld", 100)]), it("e", [S("le", 100)])], { max: 4, limit: 1200 });
  assert.deepEqual(batches.map((b) => b.map((x) => x.id)), [["a", "b", "c", "d"], ["e"]]);
  assert.deepEqual(single.map((x) => x.id), ["big"]);
});

test("묶음 지시문: 한 사람 지시문 규칙을 그대로 쓰고 people 배열로 받는다", () => {
  const p = peopleImportBatchPrompt([{ name: "가", aliases: [], source_refs: ["r1"] }, { name: "나", aliases: [], source_refs: ["r2"] }], [{ ref: "r1", content: "c" }], "req:x", { sexualDesireEnabled: true });
  assert.match(p, /"people":\[\{"name"/);
  assert.match(p, /EACH identified person/);
  assert.match(p, /sexual_desire/);
  assert.match(p, /# PEOPLE\n/);
  assert.match(p, /Sexual desire is a concrete list/);
});

test("묶음 지시문 캐시: 요청 번호는 맨 끝에만, 같은 자료면 앞부분이 같다", () => {
  const src = [{ ref: "card", content: "카드" }, { ref: "lore1", content: "로어" }];
  const a = peopleImportBatchPrompt([{ name: "가", aliases: [], source_refs: ["card"] }], src, "req:aaa", {});
  const b = peopleImportBatchPrompt([{ name: "나", aliases: [], source_refs: ["card"] }], [...src].reverse(), "req:bbb", {});
  assert.equal(a.indexOf("req:aaa"), a.lastIndexOf("req:aaa"));
  assert.ok(a.indexOf("req:aaa") > a.indexOf("# PEOPLE"));
  const head = (t) => t.slice(0, t.indexOf("# PEOPLE"));
  assert.equal(head(a), head(b));
});

test("2.2.30 기본 성격: 위키 기록이 돌고 있으면 끝날 때까지 기다렸다가 만든다(예전엔 그냥 끝나 거의 안 생김)", async () => {
  const { ensureProfiles: ep } = await import("../src/data/profileseed.js");
  let busy = true, made = [];
  const memory = { flow: { runtime: () => ({ wiki: { snapshot: () => ({ documents: { a: { id: "a", type: "Character", title: "세라" } }, people: { profiles: {} } }) }, settings: { snapshot: () => ({}) }, auto: { status: () => ({ running: busy }) } }), tools: () => ({ busy: () => false, importer: { runCharacters: async (ids) => { made = ids; return { made: ids, failed: [] }; } } }) }, switches: { currentChat: async () => null } };
  setTimeout(() => { busy = false; }, 30);
  assert.equal(await ep(memory, { wait: 1000, step: 10 }), 1);
  assert.deepEqual(made, ["a"]);
});

// 12-05 신고: 무작위 성적 욕망·이상성향·성적 수치가 성인 프로필에 반영되지 않았다(성인 프로필을 먼저 만들고 무작위 항목은 그 뒤에 넣음)
test("12-05: 무작위가 켜져 있으면 기본 성격 → 무작위 항목 → 그 글로 성인 프로필, 성적 수치도 무작위 값", async () => {
  const { normalizeSeedOpt, rollAdult, SEED_KEY } = await import("../src/engine/adultseed.js");
  const wiki = { documents: { a: { id: "a", type: "Character", title: "세라" } }, people: { profiles: {} } };
  const folder = { wiki, nsfw: {} };
  const kv = new Map([[SEED_KEY, JSON.stringify(normalizeSeedOpt({ on: true, since: 1 }))]]);
  const api = { pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => void kv.set(k, v) } };
  const calls = [], sent = [];
  const imp = {
    runCharacters: async (ids, o) => { calls.push(o); for (const id of ids) wiki.people.profiles[id] = { summary: "다정함", sexualDesire: { text: "미확인" }, createdAt: new Date().toISOString() }; return { made: ids, failed: [], nsfw: {} }; },
    runNsfw: async (need) => { sent.push(...need); return { byId: Object.fromEntries(need.map((p) => [p.id, { sexual: { eroticInterest: 1, sexualSpontaneity: 1, sexualOpenness: 1, sexualMomentum: 1 }, positions: [{ label: "x" }] }])), failed: [] }; },
  };
  const store = { getFolder: async () => folder, updateFolder: async (_c, _t, fn) => fn(folder) };
  const memory = { store, switches: { currentChat: async () => ({ chaId: "c", chatId: "t" }) }, flow: { runtime: () => ({ wiki: { snapshot: () => structuredClone(wiki) }, settings: { snapshot: () => ({ sexualDesireEnabled: true, paraphiliaEnabled: true }) } }), tools: () => ({ importer: imp, busy: () => false }) } };
  await ensureProfiles(memory, { api });
  assert.equal(calls[0].nsfw, false, "기본 성격만 먼저(성인 프로필은 무작위 항목을 넣은 뒤)");
  const roll = rollAdult("세라", null, normalizeSeedOpt({ on: true }), null);
  const me = sent.find((p) => p.id === "a");
  assert.ok(me, "성인 프로필을 만들었다");
  for (const d of roll.desires) assert.ok(me.profile.includes(d), `성인 프로필 요청에 무작위 욕망: ${d}`);
  for (const k of roll.kinks) assert.ok(me.profile.includes(k), `성인 프로필 요청에 무작위 이상성향: ${k}`);
  assert.ok(!/미확인/.test(wiki.people.profiles.a.sexualDesire.text), "자리 글(미확인)은 지운다");
  assert.deepEqual(folder.nsfw.a.sexual, roll.sexual === null ? folder.nsfw.a.sexual : { ...roll.sexual }, "성적 수치는 무작위 값");
});

test("12-05: 내 성인 프로필을 자동으로 만들 때 내 칸의 성적 욕망·이상성향도 보낸다", async () => {
  const { ensureProfiles: ep } = await import("../src/data/profileseed.js?user");
  const wiki = { documents: {}, people: { profiles: {} } };
  const folder = { wiki, nsfw: {}, userAdult: [{ id: "ua1", axis: "sexual_desire", text: "위에서 이끄는 걸 좋아한다" }, { id: "ua2", axis: "paraphilia", text: "역할극을 좋아한다" }] };
  const api = { pluginStorage: { getItem: async () => null, setItem: async () => {} }, getDatabase: async () => ({ username: "하루", personas: [{ name: "하루", personaPrompt: "대학생" }], selectedPersona: 0 }) };
  const sent = [];
  const imp = { runCharacters: async () => ({ made: [], failed: [] }), runNsfw: async (need) => { sent.push(...need); return { byId: {}, failed: [] }; } };
  const store = { getFolder: async () => folder, updateFolder: async (_c, _t, fn) => fn(folder) };
  const memory = { store, switches: { currentChat: async () => ({ chaId: "c", chatId: "t" }) }, flow: { runtime: () => ({ wiki: { snapshot: () => wiki }, settings: { snapshot: () => ({ sexualDesireEnabled: true, paraphiliaEnabled: true }) } }), tools: () => ({ importer: imp, busy: () => false }) } };
  await ep(memory, { api });
  const me = sent.find((p) => p.id === "actor:user");
  assert.ok(me, "내 성인 프로필을 만들었다");
  assert.match(me.profile, /대학생/); assert.match(me.profile, /성적 욕망: 위에서 이끄는 걸 좋아한다/); assert.match(me.profile, /이상성향: 역할극을 좋아한다/);
});
