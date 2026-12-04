// 12-04 기본 성격·성향 6축이 기록 안 되던 문제
// ① 성인 칸(성적 욕망·이상성향)이 꺼진 기본 설정에서 기록기의 profile init이 검증에서 늘 거절됐다(꺼진 칸을 넣어서)
// ② 6축은 늘 50으로 시작하고 근거 4개·장면 3곳이 쌓여야 움직여서 사실상 안 바뀌었다 → profile 줄 넷째 칸 / axes 줄로 출발값
// ③ 가벼운 지침에서는 profile 줄을 아예 묻지 않았다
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
  assert.deepEqual(p.axes, { relationalInitiative: 70, expressionDirectness: 80, emotionalExpressiveness: 65, guardedness: 20, impulsivity: 40, relationshipPersistence: 75 });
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
  // 이미 움직인 축이 있으면 다시 묻지 않는다
  const third = await turn(settings, second.out.scope, "axes|90,90,90,90,90,90", "r3");
  assert.ok(!third.usr.some((t) => /"missing":\[[^\]]*"axes"/.test(t)), "출발값이 있으면 다시 묻지 않음");
  assert.equal(new Set([...second.sys, ...third.sys].filter((t) => /update the memory of ONE/.test(t))).size, 1, "빈 칸이 있든 없든 지침 글이 같다");
  assert.equal(Object.values(third.out.scope.people.profiles)[0].axes.guardedness, 85);
});

test("가벼운 지침에서도 빈 칸(기본 성격) 줄을 묻는다", () => {
  const t = linesStage2("x", { light: true, wiki: true, fillLines: ["profile|..."], extraLines: ["deep|..."] });
  assert.ok(t.includes("profile|..."));
  assert.ok(!t.includes("deep|..."), "깊은 칸은 가벼운 지침에서 그대로 뺀다");
});

test("parseAxes: 6개 숫자만, 0~100으로 자름", () => {
  assert.deepEqual(Object.values(parseAxes("10, 20,30 ,40,50,150")), [10, 20, 30, 40, 50, 100]);
  assert.equal(parseAxes("10,20,30"), null);
  assert.equal(parseAxes("a,b,c,d,e,f"), null);
});
