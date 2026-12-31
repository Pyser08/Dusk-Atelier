// 신고 #382: 페르소나 성인 항목을 고쳐도 요청에는 다른 값(내 위키 문서에 따로 자동 생성된 것)이 들어갔다
import test from "node:test";
import assert from "node:assert/strict";
import { nsfwSection } from "../src/engine/nsfwprofile.js";
import { genreSection, normalizeGenreOpt } from "../src/engine/genrelore.js";
import { adultView, characterDocs, setUserNsfwNames, USER_NSFW_ID } from "../src/engine/usernsfw.js";
import { missingNsfw, missingGeneral, ensureProfiles } from "../src/data/profileseed.js";
import { detachPersona } from "../src/engine/personas.js";

const n = (f, m, by) => ({ sexual: { eroticInterest: 40 }, axes: {}, positions: [], pref: { f, m, x: 0 }, ...(by ? { by } : {}) });
const doc = (id, title, aliases = []) => ({ id, type: "Character", title, aliases, sections: [] });
const mk = () => ({ wiki: { documents: { d1: doc("d1", "하루", ["{{user}}"]), d2: doc("d2", "루나") }, people: { profiles: { d1: { sexualDesire: { text: "자동으로 적힌 내 욕망" } }, d2: { sexualDesire: { text: "루나 욕망" } } }, candidates: {} } },
  nsfw: { [USER_NSFW_ID]: n(100, 0, "user"), d1: n(0, 100), d2: n(50, 50) }, userAdult: [{ id: "ua1", axis: "sexual_desire", text: "내가 적은 욕망", src: "manual" }, { id: "ua2", axis: "sexual_desire", text: "둘째", src: "manual" }] });
const sec = (f, t = "하루와 루나가 걸었다", o) => nsfwSection(adultView(f), t, 4, o), line = (s, who) => s.split("\n").find((l) => l.startsWith(`- ${who}`)) ?? "";

test("요청에는 화면에서 고친 내 값이 들어가고, 다른 인물은 그대로다", () => {
  setUserNsfwNames(["하루"]); const f = mk(), was = structuredClone(f), s = sec(f);
  assert.match(line(s, "하루"), /성적 지향: 여 100%/); assert.doesNotMatch(s, /남 100%|자동으로 적힌/); assert.match(line(s, "하루"), /성적 욕망: 내가 적은 욕망, 둘째/);
  assert.equal(line(s, "루나"), line(nsfwSection(f, "하루와 루나가 걸었다"), "루나")); assert.equal(s.split("\n").filter((l) => l.startsWith("- 하루")).length, 1);
  assert.deepEqual(f, was, "저장된 것은 건드리지 않는다");
  assert.equal(line(sec(f, "루나가 걸었다"), "하루"), "", "장면에 없으면 전처럼 안 넣는다"); assert.equal(line(sec(f, "이 user는 유저다"), "하루"), "");
  assert.match(sec(f, "하루", { full: false }), /^- 하루: 성적 욕망: 내가 적은 욕망/m);
});

test("켠 뒤 이름을 아직 몰라도 {{user}} 별칭이나 ‘나의 다른 이름’으로 내 문서를 안다", () => {
  setUserNsfwNames([]); assert.match(line(sec(mk()), "하루"), /여 100%/);
  const f = mk(); f.wiki.documents.d1.aliases = []; assert.match(line(sec(f), "하루"), /남 100%/, "아무 단서도 없으면 알 수 없다");
  f.userAliases = ["하루"]; assert.match(line(sec(f), "하루"), /여 100%/);
});

test("내 위키 문서가 없던 사람: 직접 고친 값만 들어가고, 저절로 만든 값은 전처럼 안 들어간다", () => {
  setUserNsfwNames(["하루"]); const f = mk(); delete f.wiki.documents.d1; delete f.wiki.people.profiles.d1; delete f.nsfw.d1;
  assert.match(line(sec(f), "하루"), /여 100%/);
  f.nsfw[USER_NSFW_ID] = n(100, 0); f.userAdult = []; assert.equal(line(sec(f), "하루"), ""); assert.equal(adultView(f), f);
  assert.equal(adultView(null), null);
});

test("장르 로어도 내 문서가 아니라 내가 적은 욕망으로 고른다", () => {
  setUserNsfwNames(["하루"]); const f = mk(); f.wiki.people.profiles.d1.sexualDesire.text = "가가가"; f.userAdult[0].text = "나나나";
  const o = normalizeGenreOpt({ on: true, custom: [{ id: "a", label: "가", kind: "desire", keys: ["가가가"], text: "가 방향" }, { id: "b", label: "나", kind: "desire", keys: ["나나나"], text: "나 방향" }] });
  const s = genreSection(adultView(f), ["하루"], o); assert.match(s, /하루 · 나: 나 방향/); assert.doesNotMatch(s, /가 방향/);
});

test("내 문서에는 성인 칸·일반 칸을 따로 만들지 않는다", () => {
  setUserNsfwNames(["하루"]); const f = mk();
  assert.deepEqual(missingNsfw(f.wiki, {}).map((d) => d.id), ["d2"]); assert.deepEqual(missingGeneral(f.wiki, {}).map((d) => d.id), ["d2"]);
  setUserNsfwNames([]); f.wiki.documents.d1.aliases = []; assert.deepEqual(missingNsfw(f.wiki, {}, ["하루"]).map((d) => d.id), ["d2"]);
});

test("자동 만들기: 켠 뒤 첫 번에도 페르소나 이름을 먼저 읽어 나를 뺀다", async () => {
  setUserNsfwNames([]); const f = mk(); f.wiki.documents.d1.aliases = []; delete f.nsfw.d1; delete f.nsfw.d2; const asked = [];
  const api = { getDatabase: async () => ({ username: "하루", personas: [{ name: "하루", personaPrompt: "" }], selectedPersona: 0 }), pluginStorage: { getItem: async () => null } };
  const imp = { runNsfw: async (L) => { asked.push(...L.map((x) => x.id)); return { byId: {}, failed: [] }; } };
  const memory = { flow: { runtime: () => ({ wiki: { snapshot: () => f.wiki }, settings: { snapshot: () => ({ sexualDesireEnabled: true, paraphiliaEnabled: true }) } }), tools: () => ({ importer: imp }) },
    store: { getFolder: async () => f, getIndex: async () => ({ settings: {} }), updateFolder: async (_a, _b, fn) => fn(f) }, switches: { currentChat: async () => ({ chaId: "c", chatId: "t" }) } };
  await ensureProfiles(memory, { api, max: 4 }); assert.deepEqual(asked, ["d2"]);
});

test("페르소나를 바꿔 옛 페르소나로 떼어 둘 때도 화면에서 고친 값이 따라간다", () => {
  const f = { people: { "{{user}}": { name: "{{user}}", records: [] } }, ...mk() };
  assert.equal(detachPersona(f, "하루"), true); assert.deepEqual(f.nsfw.d1.pref, { f: 100, m: 0, x: 0 }); assert.equal(f.nsfw[USER_NSFW_ID], undefined);
  setUserNsfwNames([]);
});
