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
