// 12-27 사용자: 체위·장소·플레이 첫 목록은 AI에게 묻지 않고 프로그램이 수치·성격으로 고른다
import test from "node:test";
import assert from "node:assert/strict";
import { fillPositions, maybeMinor, aboutOf, eraOf, PICK_LISTS } from "../src/engine/positionpick.js";
import { normalizeNsfw, cleanPosLabel, NSFW_RULES, NSFW_ADULT_RULES, NSFW_SHAPE, NSFW_ADULT_SHAPE, nsfwInjectLine } from "../src/engine/nsfwprofile.js";

const N = (sexual = 50, axes = {}) => normalizeNsfw({ sexual: Object.fromEntries(["eroticInterest", "sexualSpontaneity", "sexualOpenness", "sexualMomentum"].map((k) => [k, typeof sexual === "number" ? sexual : sexual[k] ?? 50])), axes });
const ADULT = "서지안, 27세, 출판사 편집자.";
const likes = (n, kind) => n.positions.filter((p) => p.preference === "preferred" && (!kind || p.kind === kind)).map((p) => p.label);

test("AI에게 보내는 성인 지시문에 체위·장소·플레이가 없다", () => {
  for (const t of [NSFW_RULES, NSFW_ADULT_RULES, JSON.stringify(NSFW_SHAPE), JSON.stringify(NSFW_ADULT_SHAPE)]) assert.doesNotMatch(t, /positions|정상위|펠라치오|스팽킹|체위/);
  assert.match(NSFW_ADULT_RULES, /sexual: four 0-100/);
});
test("갈래마다 고르게 15개, 겹침 없음, 같은 인물이면 늘 같은 결과", () => {
  const a = fillPositions(N(60), { seed: "a|서지안", about: ADULT }), b = fillPositions(N(60), { seed: "a|서지안", about: ADULT });
  assert.deepEqual(a.positions, b.positions); assert.equal(a.positions.length, 15); assert.equal(new Set(a.positions.map((p) => p.label)).size, 15);
  assert.deepEqual(["position", "place", "play"].map((k) => likes(a, k).length), [3, 3, 4]); assert.equal(a.positions.filter((p) => p.preference === "disliked").length, 5);
  assert.notDeepEqual(likes(a), likes(fillPositions(N(60), { seed: "b|다른 사람", about: ADULT })), "다른 인물이면 다른 목록");
  assert.deepEqual(normalizeNsfw(a).positions, a.positions, "저장 형식 그대로"); assert.match(nsfwInjectLine("서지안", a), /좋아함: .+싫어함: /);
});
test("수치와 성격을 따른다: 주도적이면 이끄는 쪽, 남의 눈을 신경 쓰면 밖을 싫어함", () => {
  const count = (axes, label) => Array.from({ length: 60 }, (_, i) => fillPositions(N(50, axes), { seed: `s${i}`, about: ADULT })).filter((n) => likes(n).includes(label)).length;
  assert.ok(count({ initiative: 95 }, "기승위") > count({ initiative: 5 }, "기승위") + 25); assert.ok(count({ publicOpenness: 95 }, "야외") > count({ publicOpenness: 5 }, "야외") + 25);
});
test("성적 욕망 글에 적힌 것이 먼저고, 싫다고 적힌 것과 금기는 넣지 않는다", () => {
  for (let i = 0; i < 20; i++) {
    const n = fillPositions(N(50), { seed: `t${i}`, about: ADULT, taste: "소파를 좋아한다. 거울 앞은 싫어한다.", limits: ["야외"] });
    assert.ok(likes(n).includes("소파")); assert.ok(!likes(n).includes("거울 앞")); assert.ok(!n.positions.some((p) => p.label === "야외"));
  }
});
test("옛날·판타지 이야기에는 차나 사무실을 고르지 않는다", () => {
  assert.equal(eraOf("왕국의 기사단이 마법으로 드래곤을 잡았다"), "old"); assert.equal(eraOf("회사 앞 카페에서 만났다"), "now"); assert.equal(eraOf(""), "now");
  const NOW = ["샤워실", "부엌", "사무실", "차 안", "호텔"], OLD = ["온천", "여관방", "마차 안", "천막 안", "서재"], places = (world) => Array.from({ length: 20 }, (_, i) => fillPositions(N(50), { seed: `e${i}`, about: ADULT, world })).flatMap((n) => n.positions.map((p) => p.label));
  assert.ok(!places("왕국 기사단 마법 드래곤").some((x) => NOW.includes(x))); assert.ok(!places("회사 카페").some((x) => OLD.includes(x)));
});
test("이미 목록이 있거나 직접 고친 프로필, 수치가 없는(AI가 거절한) 인물은 그대로", () => {
  const has = normalizeNsfw({ sexual: { eroticInterest: 50 }, positions: [{ label: "소파", kind: "place", preference: "preferred" }] }); assert.equal(fillPositions(has, { about: ADULT }), has);
  const mine = { ...N(50), by: "user" }; assert.equal(fillPositions(mine, { about: ADULT }), mine);
  const gen = normalizeNsfw({ axes: { initiative: 60 } }); assert.equal(fillPositions(gen, { about: ADULT }), gen); assert.equal(fillPositions(null, {}), null);
});
test("기록에 미성년이나 학생으로 적힌 인물에게는 고르지 않는다", () => {
  for (const t of ["17세, 검도부", "나이: 16", "열일곱 살 소년", "고등학생이며 반장", "여고생", "중학교 2학년", "고2", "초등학생", "게헨나 학원 2학년, 선도부", "학생회 소속 학생", "어른스러운 학생", "대학 입시를 준비하는 학생", "10대 후반", "마을의 어린 소녀", "외모는 14살, 실제로는 300살", "아직 성인이 아닌 학생", "a 16-year-old high school student", "Age: 15", "a quiet student", "미성년자"]) {
    assert.equal(maybeMinor(t), true, t); const n = N(70); assert.equal(fillPositions(n, { seed: "m", about: t }), n, t); assert.equal(n.positions.length, 0);
  }
});
test("어른은 막지 않는다: 어린 시절 이야기, 나이 차이, 대학생, 나이를 모르는 어른", () => {
  for (const t of [ADULT, "다섯 살 때 부모를 잃은 32세 형사", "7살 때 고아가 된 용병. 28세", "남편보다 3살 연상, 34세 의사", "21세 대학생", "대학생", "고등학교 동창과 결혼한 회사원", "20대 후반 바리스타", "300세 엘프 여왕", "14세기에 태어난 흡혈귀", "왕국 기사단장", "a 25-year-old college student", ""]) assert.equal(maybeMinor(t), false, t);
});
test("그 인물 자신을 적은 글만 본다: '아는 것'에 나온 다른 사람의 나이는 섞지 않는다", () => {
  const doc = { title: "서지안", tags: ["편집자"], sections: [{ heading: "인물 개요", body: ADULT, provenance: { slotId: "core.identity" } }, { heading: "알고 있는 정보", body: "조카가 중학생이다", provenance: { slotId: "core.knowledge" } }] };
  assert.equal(maybeMinor(aboutOf(doc, { summary: "차분하다" })), false); doc.sections[0].body = "고등학생"; assert.equal(maybeMinor(aboutOf(doc)), true);
});
test("준비된 이름은 화면에서 쓰는 이름 그대로다", () => { for (const list of Object.values(PICK_LISTS)) for (const [label] of list) if (label !== "옆으로 누워서") assert.equal(cleanPosLabel(label), label); });
test("저장까지: AI가 만들어 준 어른만 채우고, 거절된 인물과 학생은 비워 둔다. AI 호출은 늘지 않는다", async () => {
  const { ensureProfiles } = await import("../src/data/profileseed.js");
  const doc = (id, title, body) => ({ id, type: "Character", title, sections: [{ heading: "인물 개요", body, provenance: { slotId: "core.identity" } }] });
  const documents = { a: doc("a", "서지안", ADULT), b: doc("b", "이도현", "34세 형사"), c: doc("c", "한유리", "고등학교 2학년 학생"), d: doc("d", "최가람", "도예가") };
  const profiles = Object.fromEntries(Object.keys(documents).map((k) => [k, { summary: "차분함", sexualDesire: { text: k === "a" ? "소파를 좋아한다" : "" }, axes: {} }])), scope = { documents, people: { profiles } };
  const folder = { nsfw: Object.fromEntries(Object.keys(documents).map((k) => [k, { axes: { initiative: 70 }, human: { speech: ["음"] }, sexual: {}, positions: [], by: "ai", log: [] }])) }, calls = [], raw = { sexual: { eroticInterest: 60, sexualOpenness: 70 } };
  const imp = { runCharacters: async () => ({ made: [], failed: [] }), runAxes: async () => ({ made: [], failed: [], general: {} }),
    runNsfw: async (people) => { calls.push(people.length); return { byId: { a: raw, c: raw, d: raw }, failed: [{ id: "b", error: "검열: 모델이 거절했어요" }], loreChecked: [], ownLore: { d: "[프로필] 나이: 17" } }; } };
  const memory = { flow: { runtime: () => ({ wiki: { snapshot: () => scope }, settings: { snapshot: () => ({ sexualDesireEnabled: true, paraphiliaEnabled: true }) } }), tools: () => ({ importer: imp, busy: () => false }) }, switches: { currentChat: async () => ({ chaId: "c", chatId: "t" }) },
    store: { getFolder: async () => structuredClone(folder), updateFolder: async (_a, _b, fn) => { fn(folder); return folder; } } };
  await ensureProfiles(memory, { max: 5 });
  assert.equal(calls.length, 1, "호출은 한 번"); const n = (k) => folder.nsfw[k].positions.length;
  assert.deepEqual([n("a"), n("b"), n("c"), n("d")], [15, 0, 0, 0]); assert.ok(likes(folder.nsfw.a).includes("소파")); assert.equal(folder.nsfw.a.human.speech[0], "음", "일반 칸은 그대로");
});
test("‘다시 만들기’도 프로그램이 고른다: 어른은 새 목록, 거절되면 예전 것 그대로, 학생은 비움", async () => {
  const { regenerate } = await import("../src/ui/screens/memory/nsfwcard.js");
  const doc = (id, title, body) => ({ id, type: "Character", title, sections: [{ heading: "인물 개요", body, provenance: { slotId: "core.identity" } }] }), documents = { a: doc("a", "서지안", ADULT), c: doc("c", "한유리", "고등학생") };
  const wiki = { documents, people: { profiles: { a: { summary: "차분함" }, c: { summary: "활발함" } } } }, folder = { wiki, nsfw: {} }; let answer = { sexual: { eroticInterest: 60 } };
  const store = { getFolder: async () => folder, updateFolder: async (_a, _b, fn) => { fn(folder); return folder; } }, flow = { tools: () => ({ importer: { runNsfw: async (p) => (answer ? { byId: { [p[0].id]: answer }, failed: [] } : { byId: {}, failed: [{ id: p[0].id, error: "검열: 모델이 거절했어요" }] }) } }), runtime: () => ({ wiki: { snapshot: () => wiki } }) };
  const env = { ctx: { memory: { flow, store }, toast() {} }, bot: { id: "b" }, chatItem: { id: "t" }, folder };
  assert.equal(await regenerate(env, documents.a, { quiet: true }), true); const first = folder.nsfw.a.positions; assert.equal(first.length, 15);
  folder.nsfw.a.at = "2026-12-01T00:00:00.000Z"; await regenerate(env, documents.a, { quiet: true }); assert.notDeepEqual(folder.nsfw.a.positions.map((p) => p.label), first.map((p) => p.label), "다시 만들면 달라진다");
  const kept = folder.nsfw.a; answer = null; await regenerate(env, documents.a, { quiet: true }); assert.equal(folder.nsfw.a, kept);
  answer = { sexual: { eroticInterest: 60 } }; await regenerate(env, documents.c, { quiet: true }); assert.deepEqual(folder.nsfw.c.positions, []);
});
