// 12-12 나이 확인 함수 복구 + 성인 프로필 경로 연결
import test from "node:test";
import assert from "node:assert/strict";
import { ageEvidenceStatus, peopleMetricAdultEvidence } from "../src/engine/adultage.js";
import { adultStatuses } from "../src/data/adultgate.js";
import { ensureProfiles } from "../src/data/profileseed.js";
import { PeopleImportController } from "../src/data/pot/people-import.js";
import { dropNonAdult, dropNonAdultAims, seedZones } from "../src/data/nsfwturn.js";
import { seedWikiNow } from "../src/data/adultseed.js";

const doc = (id, title, age) => ({ id, type: "Character", title, aliases: [], sections: age ? [{ heading: "나이", body: age }] : [] });
const DOCS = { a: doc("a", "하연", "27세"), k: doc("k", "미나", "12세"), u: doc("u", "유리") };

test("나이 함수: 미성년·성인·모름을 원래대로 가른다", () => {
  for (const t of ["초등학생", "미성년자", "나이: 17", "15살", "a child"]) assert.equal(ageEvidenceStatus(t), "minor", t);
  for (const t of ["나이: 24", "31세", "성인 여성"]) assert.equal(ageEvidenceStatus(t), "adult", t);
  for (const t of ["", "차분하다", "성인이 아님"]) assert.equal(ageEvidenceStatus(t), "unknown", t);
});
test("카드·로어북: 이름이 맞는 자료만 보고, 미성년 근거가 위키 개요의 성인보다 먼저", async () => {
  const api = { getCharacter: async () => ({ name: "유리", desc: "나이: 30" }), getCurrentLorebookEntries: async () => [{ comment: "하연", content: "나이: 14" }, { comment: "다른 사람", content: "나이: 9" }] };
  assert.deepEqual(await adultStatuses(api, Object.values(DOCS)), { a: "minor", k: "minor", u: "adult" });
  assert.deepEqual(await adultStatuses(null, Object.values(DOCS)), { a: "adult", k: "minor", u: "unknown" }, "자료를 못 읽으면 위키만");
  assert.equal(peopleMetricAdultEvidence({ type: "Location" }).status, "unknown");
});
test("runNsfw: 미성년·모름은 모델에 보내지 않는다(모두 막히면 호출 0번)", async () => {
  const ctl = Object.create(PeopleImportController.prototype);
  Object.assign(ctl, { api: {}, wikiController: { snapshot: () => ({ documents: DOCS }) }, settingsStore: { snapshot: () => assert.fail("모델 준비까지 가면 안 됨") } });
  const r = await ctl.runNsfw([{ id: "k", name: "미나", profile: "" }, { id: "u", name: "유리", profile: "성인" }], { part: "adult" });
  assert.deepEqual(r.byId, {}); assert.deepEqual(r.failed.map((f) => [f.id, f.age]), [["k", "minor"], ["u", "unknown"]]);
});
test("자동 생성: 본문에 성인 내용이 없어도 성인 인물만 만든다", async () => {
  const folder = { nsfw: {} }, asked = [], prof = { summary: "차분함" };
  const scope = { documents: DOCS, people: { profiles: { a: prof, k: prof, u: prof } } };
  const imp = { runNsfw: async (people) => { asked.push(...people.map((p) => p.id)); return { byId: Object.fromEntries(people.map((p) => [p.id, { sexual: { eroticInterest: 40 } }])), failed: [] }; } };
  const memory = { flow: { runtime: () => ({ wiki: { snapshot: () => scope }, settings: { snapshot: () => ({ sexualDesireEnabled: true, paraphiliaEnabled: true }) } }), tools: () => ({ importer: imp, busy: () => false }) },
    switches: { currentChat: async () => ({ chaId: "c", chatId: "t" }) }, store: { getFolder: async () => structuredClone(folder), updateFolder: async (a, b, fn) => fn(folder) } };
  await ensureProfiles(memory, { max: 5 });
  assert.deepEqual(asked, ["a"]); assert.deepEqual(Object.keys(folder.nsfw), ["a"]);
});
test("대화 반영·성감대·성관계 계획: 성인으로 확인된 인물 것만", () => {
  const ages = { a: "adult", k: "minor", u: "unknown", "actor:user": "unknown" }, f = { wiki: { documents: DOCS }, nsfw: {} };
  const rs = ["하연", "미나", "유리"].flatMap((name) => [{ kind: "taste", name }, { kind: "trait", name, field: "dream" }, { kind: "trait", name, field: "fantasy" }]);
  assert.deepEqual(dropNonAdult(f, rs, ages).map((r) => `${r.name}:${r.field ?? r.kind}`), ["하연:taste", "하연:dream", "하연:fantasy", "미나:dream", "유리:dream"]);
  const aims = [["하연", "{{user}}"], ["미나", "{{user}}"], ["하연", "미나"]].map(([actor, target]) => ({ actor, target, kind: "sex" })).concat({ actor: "미나", target: "하연", kind: "social" });
  assert.deepEqual(dropNonAdultAims(f, [{ aims }], ages)[0].aims.map((x) => `${x.actor}>${x.target}`), ["하연>{{user}}", "미나>하연"]);
  assert.equal(dropNonAdultAims(f, [{ aims }], { ...ages, "actor:user": "minor" })[0].aims.length, 1);
  f.nsfw = { a: { sexual: { eroticInterest: 1 } }, k: { sexual: { eroticInterest: 1 } } }; seedZones(f, [], ages);
  assert.ok(f.nsfw.a.zones?.length); assert.equal(f.nsfw.k.zones, undefined);
});
test("무작위 채우기: 성인으로 확인된 인물에게만", async () => {
  const folder = { wiki: { documents: structuredClone(DOCS), people: { profiles: { a: {}, k: {}, u: {} }, candidates: {} } } };
  const api = { pluginStorage: { getItem: async () => JSON.stringify({ on: true }) } };
  const memory = { switches: { currentChat: async () => ({ chaId: "c", chatId: "t" }) }, store: { getFolder: async () => folder, updateFolder: async (a, b, fn) => fn(folder) } };
  await seedWikiNow(api, memory);
  assert.deepEqual([...new Set(Object.values(folder.wiki.people.candidates).map((c) => c.documentId))], ["a"]);
});
