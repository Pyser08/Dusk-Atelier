// 신고 #383: 한 인물 위키가 항목 128개를 채우면 같은 답에 든 다른 인물 기록까지 통째로 버려졌다
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { parseWriterRun, recordTurn, buildEnvelope } from "../src/engine/recorder.js";
import { executeWriterBatches } from "../src/data/pot/writer-batch.js";
import { SettingsStore } from "../src/engine/pot/settings.js";
import { WIKI_LIMITS, createEmptyWikiScope, createWikiDocument } from "../src/engine/pot/wiki-schema.js";
import { applyWriterProposalAtomic } from "../src/engine/pot/writer-apply.js";

const LIB = JSON.parse(fs.readFileSync(new URL("../src/data/pot/prompts.json", import.meta.url), "utf8"));
const RP = '민지는 {{user}}의 손을 잡았다. "오늘 와 줘서 정말 고마워." 민지가 웃었다. 옆에 있던 민준은 "나는 먼저 간다"며 자리를 떴다. 하윤이 들어왔다.';
const now = "2026-01-01T00:00:00Z";
const sec = (i, body = `내용 ${i}`) => ({ id: `s${i}`, heading: `메모 ${i}`, body, provenance: { kind: "manual" } });
const person = (scope, id, title, sections) => createWikiDocument(scope, { id, type: "Character", title, aliases: [], tags: [], sections, metrics: [], links: [] }, { now });
const answer = ["scene|민지가 고마워했다|카페|오후|no", "who|민지|손을 잡고 고마워했다|2", "who|민준|먼저 자리를 떴다|1", "who|하윤|들어왔다|1", "new|하윤|민지의 친구",
  "@|민지", "like|+2|오늘 와 줘서 정말 고마워", "now|고마운 마음이 크다", "id|민준의 여동생", "@|민준", "id|민지의 오빠", "now|집에 가고 싶다", "@|하윤", "id|민지의 친구"].join("\n");
async function play(sections) {
  const m = new Map(), st = { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); return true; }, removeItem: async (k) => { m.delete(k); } };
  const s = new SettingsStore(st, {}); await s.load(); s.forceRelationshipOnlyMode();
  let scope = createEmptyWikiScope({ characterId: "c", chatKey: "k" }); scope = person(scope, "a", "민지", sections); scope = person(scope, "b", "민준", [sec(0)]);
  let calls = 0; const llmCall = async (_a, _k, _p, prompt) => { calls++; const run = parseWriterRun(prompt); return JSON.stringify(buildEnvelope(run, await recordTurn(async () => answer, run, { group: true, single: true, cache: new Map() }))); };
  const out = await executeWriterBatches({ input: { settings: s.snapshot(), sourceLibrary: LIB, wikiScope: scope, rpText: RP, userText: "", recentContext: "", userIdentity: { title: "현우", aliases: [], known: true }, requestRef: "r1", seedSources: {}, candidateDocumentIds: ["a", "b"], newCharacterCandidates: [], allowCreate: true }, preset: {}, api: {}, keyStore: {}, llmCall, batchRef: "b1", contributionRef: "c1" });
  const get = (t) => Object.values(out.scope.documents).find((d) => d.title === t);
  return { out, calls, get, codes: out.validationSummary.details.map((d) => `${d.documentTitle}:${d.code}`) };
}
const fill = (n, body) => Array.from({ length: n }, (_, i) => sec(i, body));
const has = (d, re) => d.sections.some((x) => re.test(x.body));

test("가득 찬 인물은 새 항목만 빠지고, 다른 인물·새 인물·수치는 저장된다", async () => {
  const r = await play(fill(WIKI_LIMITS.sections));
  assert.equal(r.get("민지").sections.length, WIKI_LIMITS.sections); assert.ok(has(r.get("민지"), /^내용 127$/), "원래 있던 항목은 그대로");
  assert.ok(has(r.get("민준"), /집에 가고 싶다/)); assert.ok(r.get("하윤"), "새 인물도 저장된다");
  assert.ok(r.get("민지").metrics.some((x) => x.slotId === "affinity.score" && x.value > 0), "가득 찬 인물의 수치도 남는다");
  assert.ok(r.codes.length && r.codes.every((c) => c === "민지:document-full"), r.codes.join()); assert.match(r.out.validationSummary.details[0].reason, /‘민지’ 위키 문서가 가득 차서\(항목 128개\)/);
});

test("한 자리가 남았으면 실제 내용이 들어가고, 빈 개요 칸은 붙이지 않는다", async () => {
  const r = await play(fill(WIKI_LIMITS.sections - 1)), d = r.get("민지");
  assert.equal(d.sections.length, WIKI_LIMITS.sections); assert.ok(has(d, /고마운 마음이 크다/)); assert.ok(!d.sections.some((x) => x.heading === "인물 개요")); assert.deepEqual(r.codes, []);
});

const entry = (text, ref = null) => ({ operation: "upsert", entry_ref: ref, slot_id: "core.current_state", target_refs: [], context_key: null, label: "현재 상태", assertion: "fact", text, evidence_refs: ["source:rp"], links: [], reason: "시험" });
const change = (ref, ...entries) => ({ document_ref: ref, operation: "update", type: "character", title: null, aliases_add: [], aliases_remove: [], tags_add: [], tags_remove: [], event_context: null, entries });
const apply = (scope, documents, more = {}) => applyWriterProposalAtomic(scope, { schema_version: 1, request_ref: "q", documents, metric_ops: [], people_ops: [], issues: [] }, { catalog: { documentRefs: { A: "a" }, documents: {}, entryRefs: { "entry:old": { documentId: "a", sectionId: "s5" } } }, knownCharacterNames: [], featureModes: {}, ...more }, { now });
const base = (n) => person(createEmptyWikiScope({ characterId: "c", chatKey: "k" }), "a", "민지", fill(n).map((x) => x.id === "s5" ? { ...x, provenance: { kind: "writer", entryRef: "entry:old", slotId: "core.current_state", featureId: "core", mode: "core", targetRefs: [], contextKey: null, assertion: "fact", evidenceRefs: ["source:rp"], links: [], reason: "전", requestRef: "p" } } : x));

test("가득 찬 문서도 있던 항목은 고칠 수 있고, 새 항목은 받은 그대로 짚어 준다", () => {
  const full = base(WIKI_LIMITS.sections), edited = apply(full, [change("A", entry("고친 상태", "entry:old"))]).scope.documents.a;
  assert.equal(edited.sections.length, WIKI_LIMITS.sections); assert.equal(edited.sections.find((x) => x.id === "s5").body, "고친 상태");
  const fresh = entry("새 상태"); assert.throws(() => apply(full, [change("A", entry("고친 상태", "entry:old"), fresh)]), (e) => e.documentFull === true && e.writerUnit.kind === "entry" && e.writerUnit.documentRef === "A" && e.writerUnit.value === fresh);
});

test("가득 찬 문서에 빈 개요 칸·주기 칸을 붙이다가 멈추지 않는다", () => {
  const r = apply(base(WIKI_LIMITS.sections), [], { overviewRequiredRefs: ["A"], cycle: { date: "2026-01-01", rate: 1 } }); assert.equal(r.scope.documents.a.sections.length, WIKI_LIMITS.sections);
});

test("글이 10만 자를 채운 문서도 새 항목을 짚어 준다", () => {
  const big = person(createEmptyWikiScope({ characterId: "c", chatKey: "k" }), "a", "민지", [sec(0, "가".repeat(99_980))]);
  assert.throws(() => apply(big, [change("A", entry("새 상태를 길게 적는다"))]), (e) => e.documentFull === true && /글 100,000자/.test(e.message) && e.writerUnit.documentRef === "A");
});
