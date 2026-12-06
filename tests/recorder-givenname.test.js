// 12-06 사용자 요청: 새 인물 문서는 성을 뺀 이름만(‘백예원’ → 제목 ‘예원’, 별칭 ‘백예원’). 같은 응답에 예원·백예원이 함께 나와도 문서 하나.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { parseWriterRun, recordTurn, buildEnvelope } from "../src/engine/recorder.js";
import { koGivenName } from "../src/engine/namekr.js";
import { executeWriterBatches } from "../src/data/pot/writer-batch.js";
import { SettingsStore } from "../src/engine/pot/settings.js";
import { createEmptyWikiScope } from "../src/engine/pot/wiki-schema.js";

const LIB = JSON.parse(fs.readFileSync(new URL("../src/data/pot/prompts.json", import.meta.url), "utf8"));
async function potSettings() {
  const m = new Map(), st = { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); return true; }, removeItem: async (k) => { m.delete(k); } };
  const s = new SettingsStore(st, {}); await s.load(); s.forceRelationshipOnlyMode(); return s.snapshot();
}

test("koGivenName", () => {
  assert.equal(koGivenName("백예원"), "예원"); assert.equal(koGivenName("남궁민수"), "민수");
  assert.equal(koGivenName("예원"), "예원");
  assert.equal(koGivenName("Alice"), "Alice"); assert.equal(koGivenName("김 철수"), "김 철수");
});

test("같은 응답의 예원·백예원은 문서 하나, 제목은 이름만", async () => {
  const settings = await potSettings();
  const rp = "백예원은 {{user}}에게 커피를 건넸다. \"오늘도 늦었네.\" 예원이 웃었다.";
  const model = async (msgs) => {
    const sys = msgs[0].content, u = JSON.parse(msgs[1].content);
    if (sys.startsWith("You are the memory recorder")) return "scene|예원이 {{user}}에게 커피를 건넸다|카페|아침|yes\nwho|백예원|{{user}}에게 커피를 건넴|2\nwho|예원|웃었다|1";
    return "id|카페 직원";
  };
  const llmCall = async (_a, _k, _p, prompt) => { const run = parseWriterRun(prompt); return JSON.stringify(buildEnvelope(run, await recordTurn(model, run, {}))); };
  const input = { settings, sourceLibrary: LIB, wikiScope: createEmptyWikiScope({ characterId: "c", chatKey: "k" }), rpText: rp, userText: "", recentContext: "", userIdentity: { title: "현우", aliases: [], known: true }, requestRef: "rx", seedSources: {}, candidateDocumentIds: [], newCharacterCandidates: [], allowCreate: true };
  const out = await executeWriterBatches({ input, preset: {}, api: {}, keyStore: {}, llmCall, batchRef: "bx", contributionRef: "cx" });
  const chars = Object.values(out.scope.documents).filter((d) => d.type === "Character");
  assert.deepEqual(chars.map((d) => d.title), ["예원"], JSON.stringify(out.validationSummary.details));
  assert.ok((chars[0].aliases ?? []).includes("백예원"));
});

test("이름만 부른 적이 없으면(마리아 같은 외국 이름) 그대로 둔다", async () => {
  const settings = await potSettings();
  const rp = "마리아는 광장 분수대 앞에서 {{user}}에게 크게 손을 흔들었다. \"여기야, 여기!\" 마리아가 환하게 웃으며 달려왔다.";
  const model = async (msgs) => msgs[0].content.startsWith("You are the memory recorder") ? "scene|마리아가 인사했다|광장|낮|yes\nwho|마리아|손을 흔듦|2\nnew|마리아|광장의 소녀" : "id|광장의 소녀";
  const llmCall = async (_a, _k, _p, prompt) => { const run = parseWriterRun(prompt); return JSON.stringify(buildEnvelope(run, await recordTurn(model, run, {}))); };
  const input = { settings, sourceLibrary: LIB, wikiScope: createEmptyWikiScope({ characterId: "c", chatKey: "k" }), rpText: rp, userText: "", recentContext: "", userIdentity: { title: "현우", aliases: [], known: true }, requestRef: "rx", seedSources: {}, candidateDocumentIds: [], newCharacterCandidates: [], allowCreate: true };
  const out = await executeWriterBatches({ input, preset: {}, api: {}, keyStore: {}, llmCall, batchRef: "bx", contributionRef: "cx" });
  assert.deepEqual(Object.values(out.scope.documents).filter((d) => d.type === "Character").map((d) => d.title), ["마리아"], JSON.stringify(out.validationSummary));
});
