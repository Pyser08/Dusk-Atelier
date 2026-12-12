import test from "node:test";
import assert from "node:assert/strict";
import { ensureProfiles } from "../src/data/profileseed.js";
import { adultAllowed } from "../src/ui/screens/memory/adultallow.js";
import { dropNonAdult, dropNonAdultAims, seedZones } from "../src/data/nsfwturn.js";
import { seedWikiNow } from "../src/data/adultseed.js";
import { MEMORY_DEFAULT_PROMPT_1, DEFAULT_PROMPT_BLOCKS } from "../src/data/memory-default-prompts.js";

const doc = (id, title, age) => ({ id, type: "Character", title, aliases: [], sections: age ? [{ heading: "나이", body: age }] : [] });
const DOCS = { a: doc("a", "하연", "27세"), k: doc("k", "미나", "12세"), u: doc("u", "유리") };

test("MEMORY_DEFAULT_PROMPT_1은 앞쪽 기본 프롬프트 블록으로 연결된다", () => {
  assert.equal(DEFAULT_PROMPT_BLOCKS.front, MEMORY_DEFAULT_PROMPT_1);
  assert.ok(MEMORY_DEFAULT_PROMPT_1.length > 0);
});

test("자동 성인 프로필 생성은 나이와 무관하게 대상을 포함한다", async () => {
  const folder = { nsfw: {} }, asked = [], prof = { summary: "차분함" };
  const scope = { documents: DOCS, people: { profiles: { a: prof, k: prof, u: prof } } };
  const imp = { runNsfw: async (people) => { asked.push(...people.map((p) => p.id)); return { byId: Object.fromEntries(people.map((p) => [p.id, { sexual: { eroticInterest: 40 } }])), failed: [], loreChecked: [] }; } };
  const memory = { flow: { runtime: () => ({ wiki: { snapshot: () => scope }, settings: { snapshot: () => ({ sexualDesireEnabled: true, paraphiliaEnabled: true }) } }), tools: () => ({ importer: imp, busy: () => false }) },
    switches: { currentChat: async () => ({ chaId: "c", chatId: "t" }) }, store: { getFolder: async () => structuredClone(folder), updateFolder: async (a, b, fn) => fn(folder) } };
  await ensureProfiles(memory, { max: 5 });
  assert.deepEqual(asked, ["a", "k", "u", "actor:user"]);
});

test("대화 기록·성감대·계획은 나이 map 없이 그대로 반영된다", () => {
  const f = { wiki: { documents: DOCS }, nsfw: {} };
  const reports = ["하연", "미나", "유리"].map((name) => ({ kind: "taste", name }));
  assert.deepEqual(dropNonAdult(f, reports), reports);
  const aims = [{ aims: [{ kind: "sex", actor: "미나", target: "유리" }] }];
  assert.deepEqual(dropNonAdultAims(f, aims), aims);
  f.nsfw = { a: { sexual: { eroticInterest: 1 } }, k: { sexual: { eroticInterest: 1 } } };
  seedZones(f);
  assert.ok(f.nsfw.a.zones?.length);
  assert.ok(f.nsfw.k.zones?.length);
});

test("무작위 후보 생성은 나이와 무관하다", async () => {
  const folder = { wiki: { documents: structuredClone(DOCS), people: { profiles: { a: {}, k: {}, u: {} }, candidates: {} } } };
  const api = { pluginStorage: { getItem: async () => JSON.stringify({ on: true }) } };
  const memory = { switches: { currentChat: async () => ({ chaId: "c", chatId: "t" }) }, store: { getFolder: async () => folder, updateFolder: async (a, b, fn) => fn(folder) } };
  await seedWikiNow(api, memory);
  assert.deepEqual([...new Set(Object.values(folder.wiki.people.candidates).map((c) => c.documentId))].sort(), ["a", "k", "u"]);
});

test("성인 항목 화면은 나이 판정 없이 문서가 있으면 허용한다", async () => {
  assert.equal(await adultAllowed({}, DOCS.k), true);
  assert.equal(await adultAllowed({}, {}), false);
});
