// 신고 #333: 서사관계 전용 모드를 끄면 새 인물 문서가 하나도 저장되지 않던 것 + 루네가 Cellar 찾기 신호(127.0.0.1)를 보조 모델 실패로 착각하던 것
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { parseWriterRun, recordTurn, buildEnvelope } from "../src/engine/recorder.js";
import { executeWriterBatches } from "../src/data/pot/writer-batch.js";
import { SettingsStore } from "../src/engine/pot/settings.js";
import { createEmptyWikiScope } from "../src/engine/pot/wiki-schema.js";
import { createRuneDoctor, dropCellarProbe } from "../src/data/runedoctor.js";
import { buildSnapshot } from "../src/engine/runedoctor.js";

const LIB = JSON.parse(fs.readFileSync(new URL("../src/data/pot/prompts.json", import.meta.url), "utf8"));
const RP1 = '민지는 {{user}}의 손을 잡았다. "오늘 와 줘서 정말 고마워." 민지가 웃었다. 옆에 있던 민준은 "나는 먼저 간다"며 자리를 떴다.';
const RP2 = '그날 밤 민준은 골목에서 칼에 찔려 죽었다. 민지는 오열했다. "오빠가 죽었어."';
const fake = async (m) => {
  const s = m[0].content, u = JSON.parse(m[1].content);
  if (s.startsWith("You are the memory recorder")) return u.newest.includes("죽었다")
    ? "scene|민준이 죽었다|골목|밤|yes\nstate|민준|사망|민준은 골목에서 칼에 찔려 죽었다\nwho|민지|오열했다|3"
    : "scene|민지가 고마워했다|카페|오후|yes\nwho|민지|손을 잡고 고마워했다|2\nwho|민준|먼저 자리를 떴다|1\nnew|민준|민지의 오빠";
  return u.focus === "민지" ? "like|+2|오늘 와 줘서 정말 고마워\nnow|{{user}}를 고마운 선배로 여긴다\nid|민준의 여동생" : "none";
};
async function play(only) {
  const m = new Map(), st = { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); return true; }, removeItem: async (k) => { m.delete(k); } };
  const s = new SettingsStore(st, {}); await s.load(); s.forceRelationshipOnlyMode(); s.update((v) => { v.relationshipOnlyMode = only; });
  assert.equal(s.snapshot().relationshipOnlyMode, only);
  let scope = createEmptyWikiScope({ characterId: "c", chatKey: "k" });
  for (const [ref, rp] of [["r1", RP1], ["r2", RP2]]) {
    const llmCall = async (_a, _k, _p, prompt) => { const run = parseWriterRun(prompt); return JSON.stringify(buildEnvelope(run, await recordTurn(fake, run, { cache: new Map() }))); };
    const out = await executeWriterBatches({ input: { settings: s.snapshot(), sourceLibrary: LIB, wikiScope: scope, rpText: rp, userText: "", recentContext: "", userIdentity: { title: "현우", aliases: [], known: true }, requestRef: ref, seedSources: {}, candidateDocumentIds: [], newCharacterCandidates: [], allowCreate: true }, preset: {}, api: {}, keyStore: {}, llmCall, batchRef: "b" + ref, contributionRef: "c" + ref });
    assert.equal(out.validationSummary.rejected, 0, JSON.stringify(out.validationSummary.details)); scope = out.scope;
  }
  return scope;
}
for (const only of [true, false]) test(`서사관계 전용 모드 ${only ? "켬" : "끔"}: 새 인물이 저장되고 다음 턴도 이어진다`, async () => {
  const docs = Object.values((await play(only)).documents), get = (t) => docs.find((d) => d.title === t);
  assert.deepEqual(docs.map((d) => d.title).sort(), ["민준", "민지"]);
  assert.ok(get("민지").metrics.some((x) => x.slotId === "affinity.score" && x.value > 0), "호감도도 남음");
  assert.match(get("민준").sections.find((x) => x.heading === "기본정보").body, /현재 상태: 사망/);
});
test("루네: Cellar 찾기 신호는 요청 기록에서 빼고, 실제 Cellar 실패와 모델 실패는 남긴다", async () => {
  const probe = { url: "http://127.0.0.1:6011/cellar/health", status: 500, response: "fetch failed" }, save = { url: "http://127.0.0.1:6011/cellar/kv/set", status: 500, response: "fetch failed" }, ai = { url: "https://api.example.com/v1/chat", status: 429, body: "{}", response: "busy" };
  assert.deepEqual(dropCellarProbe([probe, save, ai]), [save, ai]); assert.equal(dropCellarProbe(null), null);
  const raw = await createRuneDoctor({ getFetchLogs: async () => [probe, save, ai] }).collect();
  assert.deepEqual(raw.fetch.map((f) => [f.kind, f.status]), [["Cellar 저장(모델 아님)", 500], ["기타", 429]]);
});
test("루네: 실패한 동작 기록은 까닭이 잘리지 않는다", () => {
  const detail = "Writer 응답 형식 검증에 실패했습니다. · 검증을 통과한 변경이 없어 인물정보를 반영하지 않았습니다. " + "까닭 ".repeat(15) + "끝까지보임";
  const t = buildSnapshot({ dusk: { events: [{ kind: "fail", area: "인물 위키 기록", title: "failed", detail }] } }).text;
  assert.match(t, /끝까지보임/);
});
