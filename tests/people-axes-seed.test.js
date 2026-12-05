// 12-04 기본 성격·성향 6축이 기록 안 되던 문제
// ① 성인 칸(성적 욕망·이상성향)이 꺼진 기본 설정에서 기록기의 profile init이 검증에서 늘 거절됐다(꺼진 칸을 넣어서)
// ② 6축은 늘 50으로 시작하고 근거 4개·장면 3곳이 쌓여야 움직여서 사실상 안 바뀌었다 → profile 줄 넷째 칸 / axes 줄로 출발값
// ③ 가벼운 지침에서는 profile 줄을 아예 묻지 않았다
// 12-04 10축: 새 4축(자신감·눈치·장난기·다정함). 옛 6개 숫자 답도 받고, 빠진 축은 axesEmpty로 남아 다음에 다시 묻는다
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { parseWriterRun, recordTurn, buildEnvelope, parseAxes } from "../src/engine/recorder.js";
import { linesStage2 } from "../src/engine/memorylines.js";
import { executeWriterBatches } from "../src/data/pot/writer-batch.js";
import { SettingsStore } from "../src/engine/pot/settings.js";
import { createEmptyWikiScope } from "../src/engine/pot/wiki-schema.js";

const LIB = JSON.parse(fs.readFileSync(new URL("../src/data/pot/prompts.json", import.meta.url), "utf8"));
const RP = "민지는 {{user}}에게 다가와 \"오늘은 같이 있고 싶어.\" 하고 속삭였다. 민지는 대학원생이다.";
async function settingsWith(sex) {
  const m = new Map(), st = { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); return true; }, removeItem: async (k) => { m.delete(k); } };
  const s = new SettingsStore(st, {}); await s.load(); s.forceRelationshipOnlyMode(); s.update((v) => { v.sexualDesireEnabled = sex; });
  return s.snapshot();
}
async function turn(settings, scope, stage2, ref) {
  const sys = [], usr = [];
  const fake = async (msgs) => { sys.push(msgs[0].content); usr.push(msgs[1]?.content ?? ""); return /memory recorder/.test(msgs[0].content) ? "scene|민지가 다가왔다|방|밤|yes\nwho|민지|다가왔다|2\nnew|민지|대학원생" : stage2; };
  const llmCall = async (_a, _k, _p, prompt) => { const run = parseWriterRun(prompt); return JSON.stringify(buildEnvelope(run, await recordTurn(fake, run, {}))); };
  const input = { settings, sourceLibrary: LIB, wikiScope: scope, rpText: RP, userText: "", recentContext: "", userIdentity: { title: "현우", aliases: [], known: true }, requestRef: ref, seedSources: {}, candidateDocumentIds: Object.keys(scope.documents ?? {}), newCharacterCandidates: [] };
  const out = await executeWriterBatches({ input, preset: {}, api: {}, keyStore: {}, llmCall, batchRef: "b" + ref, contributionRef: "c" + ref });
  return { out, sys, usr };
}

for (const sex of [false, true]) test(`처음 등장: 기본 성격과 6축 출발값이 저장된다 (성적 욕망 ${sex ? "켬" : "끔"})`, async () => {
  const { out } = await turn(await settingsWith(sex), createEmptyWikiScope({ characterId: "c1", chatKey: "k1" }), "id|대학원생\nprofile|다정하고 솔직함|다정함,솔직함|가족|70,80,65,20,40,75", "r1");
  assert.equal(out.validationSummary.rejected, 0, JSON.stringify(out.validationSummary.details));
  const [p] = Object.values(out.scope.people.profiles);
  assert.ok(p, "프로필 생김");
  assert.equal(p.summary, "다정하고 솔직함");
  assert.deepEqual(p.axes, { relationalInitiative: 70, expressionDirectness: 80, emotionalExpressiveness: 65, guardedness: 20, impulsivity: 40, relationshipPersistence: 75, selfAssurance: 50, perceptiveness: 50, playfulness: 50, warmth: 50 });
  assert.deepEqual(p.axesEmpty, ["selfAssurance", "perceptiveness", "playfulness", "warmth"], "옛 6개 답이면 새 4축은 빈 칸");
});

test("처음 등장: 10개 숫자면 10축이 모두 정해진다", async () => {
  const { out } = await turn(await settingsWith(false), createEmptyWikiScope({ characterId: "c1", chatKey: "k1" }), "id|대학원생\nprofile|다정하고 솔직함|다정함,솔직함|가족|70,80,65,20,40,75,35,25,30,80", "r1");
  assert.equal(out.validationSummary.rejected, 0, JSON.stringify(out.validationSummary.details));
  const [p] = Object.values(out.scope.people.profiles);
  assert.equal(p.axes.selfAssurance, 35); assert.equal(p.axes.warmth, 80);
  assert.deepEqual(p.axesEmpty, []);
});

test("이미 있는 프로필의 6축이 50 그대로면 axes 줄을 묻고 한 번만 출발값을 넣는다", async () => {
  const settings = await settingsWith(false);
  const first = await turn(settings, createEmptyWikiScope({ characterId: "c1", chatKey: "k1" }), "id|대학원생\nprofile|다정함|다정함|가족", "r1");
  const scope1 = first.out.scope, [p1] = Object.values(scope1.people.profiles);
  assert.ok(Object.values(p1.axes).every((v) => v === 50), "숫자를 안 주면 50");
  const second = await turn(settings, scope1, "axes|30,60,70,85,20,55", "r2");
  assert.ok(second.usr.some((t) => /"missing":\[[^\]]*"axes"/.test(t)), "사용자 데이터에 missing: axes");
  assert.equal(new Set(second.sys.filter((t) => /update the memory of ONE/.test(t))).size, 1, "2단계 지침 글은 하나(캐시)");
  assert.equal(second.out.validationSummary.rejected, 0, JSON.stringify(second.out.validationSummary.details));
  const [p2] = Object.values(second.out.scope.people.profiles);
  assert.equal(p2.axes.guardedness, 85);
  assert.equal(p2.axes.relationalInitiative, 30);
  assert.deepEqual(p2.axesEmpty, ["selfAssurance", "perceptiveness", "playfulness", "warmth"], "6개 답이면 새 4축은 아직 빈 칸");
  // 새 4축이 비어 있으니 다시 묻는다 — 이미 정해진 옛 6축은 덮어쓰지 않고 빈 칸만 채운다
  const third = await turn(settings, second.out.scope, "axes|90,90,90,90,90,90,40,20,65,75", "r3");
  assert.ok(third.usr.some((t) => /"missing":\[[^\]]*"axes"/.test(t)), "빈 축이 남았으면 다시 묻는다");
  const p3 = Object.values(third.out.scope.people.profiles)[0];
  assert.equal(p3.axes.guardedness, 85, "정해진 축은 그대로");
  assert.equal(p3.axes.perceptiveness, 20); assert.equal(p3.axes.warmth, 75);
  assert.deepEqual(p3.axesEmpty, []);
  // 다 채워지면 더는 묻지 않는다
  const fourth = await turn(settings, third.out.scope, "axes|10,10,10,10,10,10,10,10,10,10", "r4");
  assert.ok(!fourth.usr.some((t) => /"missing":\[[^\]]*"axes"/.test(t)), "다 정해지면 다시 묻지 않음");
  assert.equal(new Set([...second.sys, ...third.sys, ...fourth.sys].filter((t) => /update the memory of ONE/.test(t))).size, 1, "빈 칸이 있든 없든 지침 글이 같다");
  assert.equal(Object.values(fourth.out.scope.people.profiles)[0].axes.warmth, 75);
});

test("가벼운 지침에서도 빈 칸(기본 성격) 줄을 묻는다", () => {
  const t = linesStage2("x", { light: true, wiki: true, fillLines: ["profile|..."], extraLines: ["deep|..."] });
  assert.ok(t.includes("profile|..."));
  assert.ok(!t.includes("deep|..."), "깊은 칸은 가벼운 지침에서 그대로 뺀다");
});

test("parseAxes: 6개(옛 축) 또는 10개 숫자, 0~100으로 자름", () => {
  assert.deepEqual(Object.values(parseAxes("10, 20,30 ,40,50,150")), [10, 20, 30, 40, 50, 100]);
  assert.deepEqual(Object.keys(parseAxes("10,20,30,40,50,60")), ["relationalInitiative", "expressionDirectness", "emotionalExpressiveness", "guardedness", "impulsivity", "relationshipPersistence"]);
  assert.equal(parseAxes("1,2,3,4,5,6,7,8,9,10").warmth, 10);
  assert.equal(parseAxes("1,2,3,4,5,6,7,8"), null);
  assert.equal(parseAxes("10,20,30"), null);
  assert.equal(parseAxes("a,b,c,d,e,f"), null);
});
