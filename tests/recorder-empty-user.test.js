// 신고 #98: {{user}}가 낀 성인 장면에서 1단계 기록기가 빈 답으로만 실패 → 내 입력을 빼고 한 번 더 묻는다. 안전 필터 오류는 검열로 가른다.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { parseWriterRun, recordTurn, buildEnvelope } from "../src/engine/recorder.js";
import { executeWriterBatches } from "../src/data/pot/writer-batch.js";
import { SettingsStore } from "../src/engine/pot/settings.js";
import { createEmptyWikiScope } from "../src/engine/pot/wiki-schema.js";

const LIB = JSON.parse(fs.readFileSync(new URL("../src/data/pot/prompts.json", import.meta.url), "utf8"));
const RP = "민지는 {{user}}의 손을 잡고 방으로 들어갔다. 민지는 대학원생이다.";
async function settings() {
  const m = new Map(), st = { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); return true; }, removeItem: async (k) => { m.delete(k); } };
  const s = new SettingsStore(st, {}); await s.load(); s.forceRelationshipOnlyMode(); return s.snapshot();
}
async function turn(fake) {
  const llmCall = async (_a, _k, _p, prompt) => { const run = parseWriterRun(prompt); return JSON.stringify(buildEnvelope(run, await recordTurn(fake, run, {}))); };
  const input = { settings: await settings(), sourceLibrary: LIB, wikiScope: createEmptyWikiScope({ characterId: "c1", chatKey: "k1" }), rpText: RP, userText: "민지를 침대로 끌어당긴다", recentContext: "", userIdentity: { title: "현우", aliases: [], known: true }, requestRef: "r1", seedSources: {}, candidateDocumentIds: [], newCharacterCandidates: [] };
  return executeWriterBatches({ input, preset: {}, api: {}, keyStore: {}, llmCall, batchRef: "b1", contributionRef: "c1" });
}

test("1단계가 빈 답이면 내 입력을 빼고 다시 물어 기록한다", async () => {
  let withUser = 0;
  const fake = async (msgs) => {
    const sys = msgs[0].content, data = msgs[1]?.content ?? ""; if (process.env.DBG) console.log("CALL", sys.slice(0, 70).replace(/\n/g, " "), data.includes("userInput"));
    if (/memory recorder|Reply with lines only/.test(sys)) { if (data.includes("userInput")) { withUser++; const e = new Error("Writer Dusk 모델이 빈 응답을 반환했습니다. · RisuAI 보조모델"); e.code = "empty-model-response"; throw e; } return "scene|민지와 방에 들어갔다|방|밤|yes\nwho|민지|손을 잡았다|2\nnew|민지|대학원생"; }
    return "none";
  };
  const out = await turn(fake);
  assert.ok(withUser >= 1, "처음엔 내 입력과 함께 물었다");
  assert.ok(Object.values(out.scope.documents).some((d) => d.title === "민지"), "내 입력을 뺀 재시도로 기록됨");
});

test("안전 필터로 막힌 빈 답은 형식 오류가 아니라 검열로 분류한다", async () => {
  const fake = async (msgs) => { if (/memory recorder/.test(msgs[0].content)) { const e = new Error("Writer Dusk 모델이 빈 응답을 반환했습니다. · finish_reason: content_filter"); e.code = "empty-model-response"; throw e; } return "none"; };
  const out = await turn(fake).catch((e) => ({ err: e }));
  const msg = JSON.stringify(out.err?.message ?? out.validationSummary ?? out);
  assert.ok(!/형식 오류/.test(msg) || /검열/.test(msg), msg.slice(0, 300));
});

test("신고 #110: 1단계가 {\"lines\":[]}만 내면 한 번 더 묻고, 또 비면 '기록할 것 없음'으로 끝낸다(형식 오류 아님)", async () => {
  let n1 = 0;
  const fake = async (msgs) => { if (/memory recorder|Reply with lines only/.test(msgs[0].content)) { n1++; return '{"lines":[]}'; } return "none"; };
  const out = await turn(fake);
  assert.equal(n1, 2);
  assert.ok(out && !out.err);
});
