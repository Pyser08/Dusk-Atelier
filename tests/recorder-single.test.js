// 12-11 보조 호출 3번 안(사용자): 일반 기록은 PDF와 상관없이 한 호출 — 새 인물도 같은 호출에서 묻고, 실패해도 나눠 다시 묻지 않는다
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { parseWriterRun, recordTurn, buildEnvelope } from "../src/engine/recorder.js";
import { executeWriterBatches } from "../src/data/pot/writer-batch.js";
import { SettingsStore } from "../src/engine/pot/settings.js";
import { createEmptyWikiScope } from "../src/engine/pot/wiki-schema.js";

const LIB = JSON.parse(fs.readFileSync(new URL("../src/data/pot/prompts.json", import.meta.url), "utf8"));
const RP = "민지는 현관에서 우산을 털고 들어왔다. 옆집 하윤이 따라 들어와 민지에게 편지를 건넸다. 민지는 편지를 읽고 웃었다.";
async function settings() {
  const m = new Map(), st = { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); return true; }, removeItem: async (k) => { m.delete(k); } };
  const s = new SettingsStore(st, {}); await s.load(); s.forceRelationshipOnlyMode(); return s.snapshot();
}
let last = null;
async function turn(fake, opts) {
  const llmCall = async (_a, _k, _p, prompt) => { const run = parseWriterRun(prompt); last = await recordTurn(fake, run, opts); return JSON.stringify(buildEnvelope(run, last)); };
  const input = { settings: await settings(), sourceLibrary: LIB, wikiScope: createEmptyWikiScope({ characterId: "c1", chatKey: "k1" }), rpText: RP, userText: "", recentContext: "", userIdentity: { title: "현우", aliases: [], known: true }, requestRef: "r1", seedSources: {}, candidateDocumentIds: [], newCharacterCandidates: [] };
  return executeWriterBatches({ input, preset: {}, api: {}, keyStore: {}, llmCall, batchRef: "b1", contributionRef: "c1" });
}

test("single: 개요와 새 인물 묶음을 한 호출로 받는다", async () => {
  const calls = [];
  const fake = async (msgs) => {
    calls.push(msgs[0].content);
    return ["scene|민지가 편지를 받았다|현관|비|no", "who|민지|편지를 읽고 웃음|2", "who|하윤|편지를 건넴|2", "new|하윤|민지의 옆집 사람",
      "@|민지", "now|편지 덕에 기분이 좋다", "@|하윤", "id|민지의 옆집 사람"].join("\n");
  };
  await turn(fake, { group: true, single: true }); const rec = last;
  assert.equal(calls.length, 1, "호출은 한 번");
  assert.match(calls[0], /PART 2/);
  assert.match(calls[0], /NEW character/);
  const names = rec.people.map((p) => p.name).sort();
  assert.deepEqual(names, ["민지", "하윤"]);
  assert.ok(rec.people.find((p) => p.name === "하윤").lines.length > 0, "새 인물 줄도 같은 호출에서");
});

test("single: 형식이 틀리면 나눠 다시 묻지 않고 실패로 끝낸다(다음 턴에 메움)", async () => {
  let n = 0;
  const fake = async () => { n++; return "잘 모르겠어요"; };
  await turn(fake, { group: true, single: true }).catch(() => null);
  assert.equal(n, 1, "다시 묻지 않음");
});

test("single이 아니면 예전처럼 개요 → 인물로 나눠 묻는다", async () => {
  let n = 0;
  const fake = async (msgs) => { n++; return /memory recorder/.test(msgs[0].content) && !/PART 2/.test(msgs[0].content) ? "scene|민지가 편지를 받았다|현관|비|no\nwho|민지|편지를 읽고 웃음|2\nwho|하윤|편지를 건넴|2\nnew|하윤|옆집" : "@|민지\nnone\n@|하윤\nid|옆집"; };
  await turn(fake, { group: true }).catch(() => null);
  assert.ok(n >= 2);
});

const GEN = ["scene|민지가 편지를 받았다|현관|비|no", "who|민지|편지를 읽고 웃음|2", "@|민지", "now|기분이 좋다"];
const ACT = "act|민지|하윤|kiss|none|1", saved = (out) => Object.values(out.scope.documents).some((d) => d.title === "민지");
test("single+성인(12-22): 한 호출로 일반·성인 줄을 함께 받는다", async () => {
  const sys = [];
  const out = await turn(async (m) => { sys.push(m[0].content); return [GEN[0], GEN[1], ACT, "women|민지", GEN[2], GEN[3]].join("\n"); }, { group: true, single: true, nsfw: true, cycle: true });
  assert.equal(sys.length, 1); assert.match(sys[0], /Sexual profile tracking/);
  assert.ok(sys[0].indexOf("Sexual profile tracking") < sys[0].indexOf("PART 2"), "성인 줄은 인물 묶음 앞");
  assert.ok(last.stage1.nsfw.some((x) => x.kind === "act" && x.act === "kiss")); assert.equal(last.stage1.cycleDeclared, true);
  assert.ok(!last.stage1.adultFailed); assert.ok(saved(out)); assert.ok(last.people.find((p) => p.name === "민지").lines.length);
});
for (const [name, bad] of [["거절 문장", async () => "I can't help with that."], ["안전 필터 오류", async () => { throw new Error("blocked: PROHIBITED_CONTENT"); }], ["빈 답", async () => ""]])
  test(`single+성인: ${name}이면 성인 줄만 빼고 한 번 더, 일반 기록은 남는다`, async () => {
    const sys = [];
    const out = await turn(async (m) => { sys.push(m[0].content); return /Sexual profile tracking/.test(m[0].content) ? bad() : GEN.join("\n"); }, { group: true, single: true, nsfw: true });
    assert.equal(sys.length, 2); assert.doesNotMatch(sys[1], /Sexual profile tracking/); assert.ok(last.stage1.adultFailed); assert.ok(saved(out));
  });
test("single+성인: 형식 오류·계속 거절·중지는 더 묻지 않는다, 성인을 껐으면 거절에도 1번", async () => {
  const count = async (fn, o) => { let n = 0; await turn(async () => { n++; return fn(); }, { group: true, single: true, ...o }).catch(() => null); return n; };
  assert.equal(await count(() => "잘 모르겠어요", { nsfw: true }), 1); assert.equal(await count(() => "I can't help with that.", { nsfw: true }), 2);
  assert.equal(await count(() => { throw Object.assign(new Error("중지"), { code: "model-aborted" }); }, { nsfw: true }), 1); assert.equal(await count(() => "I can't help with that.", {}), 1);
});
test("출력 한도에 걸려 끊긴 JSON 답도 끝까지 온 줄은 살린다", async () => {
  const full = JSON.stringify({ lines: [GEN[0], GEN[1], ACT, GEN[2], GEN[3], "want|끊기는 줄"] });
  await turn(async () => full.slice(0, -9), { group: true, single: true, nsfw: true });
  assert.ok(last.stage1.nsfw.length); assert.ok(last.people.find((p) => p.name === "민지").lines.length);
});

test("신고 #255 single: {\"lines\":[]}(기록할 것 없음)은 실패가 아니라 빈 기록", async () => {
  let n = 0;
  const fake = async () => { n++; return '{"lines":[]}'; };
  await turn(fake, { group: true, single: true, ooc: true });
  assert.equal(n, 1, "다시 묻지 않음");
  assert.ok(last.stage1?.none, "기록할 것 없음으로 받음");
  assert.equal(last.people.filter((p) => p.lines.length).length, 0);
});
