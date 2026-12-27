// 12-27 사용자: 관계 횟수·체위 같은 성인 줄은 성인 장면에서만 묻는다 + 위키 성인 지시문 순화
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { isSexScene, sexSceneNow } from "../src/engine/sexscene.js";
import { parseWriterRun, recordTurn, buildEnvelope, isHotText, sceneTier, NSFW_LITE_STAGE1, NSFW_WARM_STAGE1 } from "../src/engine/recorder.js";
import { NSFW_RULES, NSFW_ADULT_RULES, sceneHeated } from "../src/engine/nsfwprofile.js";
import { peopleImportBatchPrompt, peopleSexualPromptRules } from "../src/data/pot/people-import.js";
import { executeWriterBatches } from "../src/data/pot/writer-batch.js";
import { SettingsStore } from "../src/engine/pot/settings.js";
import { createEmptyWikiScope } from "../src/engine/pot/wiki-schema.js";

// 예전엔 모두 성인 장면으로 잡혔거나 잡힐 뻔한 평범한 글
const PLAIN = ["그는 끝내 돌아보지 않았다.", "창밖을 보지도 못했다.", "그쪽은 보지 마.", "아직 자지 않고 있었구나.", "오늘은 자지 말고 기다려.", "이걸 왜 이제야 보지?", "사정을 설명하자 상사가 고개를 끄덕였다.", "제발 봐 달라고 사정했다.", "집안 사정이 어려웠다.", "클리닉 문이 열렸다.", "마지막 관문을 클리어했다.",
  "축제는 절정이었다.", "갈등이 절정으로 치달았다.", "늙은 성기사가 검을 들었다.", "그 가문의 전성기였다.", "자위대 차량이 지나갔다.", "사물의 본질 안에 답이 있다.", "팔굽혀펴기를 열 개씩 3번 했다.", "전화를 5번 했다.", "두 나라는 우호 관계를 맺었다.", "정사각형 상자였다.", "코트를 벗어 의자에 걸었다.", "아이가 엄마를 끌어안았다.", "부상병이 병원 침대에서 신음했다.", "가슴을 움켜쥐고 쓰러졌다.", "그는 혀를 찼다. 침대 정리가 엉망이었다. 목덜미가 서늘했다."];
const ADULT = ["그날 밤 둘은 몸을 섞었다. 모두 세 번이었다.", "그렇게 5번 했다", "그녀와 세 번째로 정사를 나눴다", "그는 허리를 흔들었다", "둘은 하나가 되었다. 침대가 삐걱였다", "하나가 되어 몸을 겹쳤다", "둘은 관계를 맺었다.", "두 사람은 처음으로 관계를 가졌다.", "그날 이후 둘은 성관계를 했다.", "둘은 침대에서 서로의 옷을 벗기고 키스했다.", "둘은 침대에서 밤을 보냈다. 이불 속이 따뜻했다.", "그녀 안에 사정했다.", "They had sex."];

test("성인 장면 판단: 흔한 말과 겹치는 낱말은 성인 장면으로 보지 않는다", () => { for (const t of PLAIN) assert.equal(isSexScene(t), false, t); });
test("성인 장면 판단: 드러나거나 에둘러 쓴 성인 장면은 알아본다", () => { for (const t of ADULT) assert.equal(isSexScene(t), true, t); });
test("성인 장면 판단: 여러 낱말이 멀리 흩어져 있으면 성인 장면이 아니다", () => {
  const far = "그는 오래 걸었다. ".repeat(40); assert.equal(isSexScene(`침대에서 일어났다. ${far}외투를 벗기고 ${far}이마에 키스했다.`), false);
});
test("앞 답변이 성인 장면으로 끝났으면 이어지는 답변(불 꺼짐·다음 날)도 성인 장면으로 본다", () => {
  const after = "불이 꺼졌다. 다음 날 아침, 둘은 나란히 눈을 떴다.";
  assert.equal(sexSceneNow(after, ""), false); assert.equal(sexSceneNow(after, "둘은 침대에서 서로의 옷을 벗기고 키스했다."), true);
  assert.equal(sexSceneNow(after, "둘은 몸을 섞었다. " + "그 뒤로 한참 걸었다. ".repeat(200)), false, "한참 전 일은 아님");
});
test("세 단계: 성인 장면 · 키스와 포옹 · 평범한 장면", () => {
  assert.equal(sceneTier({}, null, "둘은 몸을 섞었다."), "sex"); assert.equal(sceneTier({}, null, "그는 이마에 키스했다."), "warm"); assert.equal(sceneTier({}, null, "그는 끝내 돌아보지 않았다."), "calm");
  assert.equal(sceneTier({ user: "우리 어젯밤 3번 했다" }, null, "그녀가 웃었다."), "sex", "내 입력도 본다"); assert.equal(sceneTier({}, { recent: ["둘은 몸을 섞었다."] }, "불이 꺼졌다."), "sex");
});
test("본문에 싣는 성인 프로필도 흔한 말에는 켜지지 않는다", () => {
  for (const t of PLAIN.filter((x) => !/신음/.test(x))) assert.equal(sceneHeated(t), false, t);
  assert.ok(sceneHeated("그녀가 신음을 흘렸다") && sceneHeated("그녀 안에 사정했다."));
  for (const t of PLAIN.slice(0, 15)) assert.equal(isHotText(t), false, t);
});

const LIB = JSON.parse(fs.readFileSync(new URL("../src/data/pot/prompts.json", import.meta.url), "utf8"));
const ASK = /\ncum\||\nact\|Name\|partner\|sex|\ntouch\||\nsat\||\nzone\||\ntaste\|Name/;
async function sysOf(rpText, recentContext = "") {
  const m = new Map(), st = { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); return true; }, removeItem: async (k) => { m.delete(k); } };
  const s = new SettingsStore(st, {}); await s.load(); s.forceRelationshipOnlyMode(); let sys = "";
  const fake = async (msgs) => { sys ||= msgs[0].content; return "scene|둘이 함께 있다|방|밤|no\nwho|민지|함께 있음|2\n@|민지\nnow|편안하다"; };
  const llmCall = async (_a, _k, _p, prompt) => { const run = parseWriterRun(prompt); return JSON.stringify(buildEnvelope(run, await recordTurn(fake, run, { group: true, single: true, nsfw: true }))); };
  await executeWriterBatches({ input: { settings: s.snapshot(), sourceLibrary: LIB, wikiScope: createEmptyWikiScope({ characterId: "c1", chatKey: "k1" }), rpText, userText: "", recentContext, userIdentity: { title: "현우", aliases: [], known: true }, requestRef: "r1", seedSources: {}, candidateDocumentIds: [], newCharacterCandidates: [] }, preset: {}, api: {}, keyStore: {}, llmCall, batchRef: "b1", contributionRef: "c1" });
  return sys;
}
test("실제 요청문: 평범한 답변엔 관계·체위·사정·성감대 줄이 없고, 성인 장면엔 있다", async () => {
  const calm = await sysOf("민지는 끝내 돌아보지 않았다. 집안 사정을 설명하고 싶지 않았기 때문이다. 창밖에는 비가 내렸다.");
  assert.match(calm, /gauge\|Name\|lust or fatigue/); assert.doesNotMatch(calm, ASK); assert.doesNotMatch(calm, /ejaculation/);
  const warm = await sysOf("민지는 우산을 접고 다가와 이마에 키스했다. 그리고 한참 동안 말없이 웃으며 창밖을 바라보았다.");
  assert.doesNotMatch(warm, ASK); assert.match(warm, /\nact\|Name\|partner\|kiss or touch/); assert.match(warm, /\nmark\|/); assert.doesNotMatch(warm, /ejaculation/);
  const sex = await sysOf("그날 밤 민지는 현우와 몸을 섞었다. 비가 그치고 창밖이 밝아 올 때까지 둘은 잠들지 못했다."); assert.match(sex, ASK); assert.match(sex, /\ncum\|/);
  const after = await sysOf("불이 꺼졌다. 다음 날 아침 민지는 현우보다 먼저 눈을 떴고, 조용히 커피를 내렸다.", "민지와 현우는 침대에서 서로의 옷을 벗기고 키스했다."); assert.match(after, ASK, "앞 답변에서 이어지는 장면");
  assert.doesNotMatch(NSFW_LITE_STAGE1 + NSFW_WARM_STAGE1, ASK);
});
test("위키 성인 지시문: 노골적으로 쓰라는 말과 속어 예시가 없다", () => {
  for (const t of [NSFW_RULES, NSFW_ADULT_RULES]) { assert.doesNotMatch(t, /blunt|euphemism|softening/i); assert.match(t, /Write styles and situations in Korean\./); }
  for (const x of [true, false]) { const t = peopleSexualPromptRules(x); assert.doesNotMatch(t, /talking dirty|crude|blunt|cruder|0\.10\.7|\\uBCF4|[보자]지[`,]/i); assert.match(t, /[Nn]o(?:t use)? (?:vulgar )?slang/); }
  assert.notEqual(peopleSexualPromptRules(true), peopleSexualPromptRules(false));
  const w = JSON.stringify(LIB.base.writer); assert.doesNotMatch(w, /talking dirty|crude|blunt everyday/i); assert.match(w, /no vulgar slang/);
});
test("성적 욕망·이상성향을 끄면 기본 성격 요청문에 성적인 규칙이 들어가지 않는다", () => {
  const ask = (o) => peopleImportBatchPrompt([{ name: "가", aliases: [], source_refs: ["r"] }], [{ ref: "r", content: "c" }], "req:z", o);
  assert.doesNotMatch(ask({}), /Sexual desire is|Paraphilia is|vulgar/); assert.match(ask({}), /Disabled sexual fields must not be output/);
  assert.match(ask({ sexualDesireEnabled: true, paraphiliaEnabled: true }), /Sexual desire is a concrete list/);
});
