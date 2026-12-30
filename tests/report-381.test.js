// 신고 #381: '이 인물만 추적 끄기'가 만든 칸에 출처가 없어서, 다시 열면 그 채팅의 인물 위키 전체가 잠겼다
import test from "node:test";
import assert from "node:assert/strict";
import { editCycleDoc } from "../src/data/cyclesync.js";
import { CYCLE_HEADING, isCycleSection, parseCycleBody } from "../src/engine/pot/cycle-tracking.js";
import { createEmptyWikiScope, createWikiDocument, normalizeWikiScope } from "../src/engine/pot/wiki-schema.js";
import { WikiRepository } from "../src/data/pot/wiki-store.js";
import { wikiScopeStorageKey } from "../src/engine/pot/chat-scope.js";

const meta = { characterId: "bot", chatKey: "chat", characterName: "봇", chatName: "채팅" };
const base = () => createWikiDocument(createEmptyWikiScope(meta), { type: "Character", title: "민지", aliases: [], markdown: "## 프로필\n서른두 살 회계사." });
const off = (scope) => { const id = Object.keys(scope.documents)[0]; return editCycleDoc(scope, id, (s) => ({ ...(s ?? { length: 28, start: "", date: "", conception: "", birth: "" }), paused: true }), { create: true }); };
const storage = (init) => { const m = new Map(Object.entries(init)); return { m, getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, structuredClone(v)); }, removeItem: async (k) => { m.delete(k); }, keys: async () => [...m.keys()] }; };

test("추적을 끄며 만든 칸은 출처가 있고, 저장했다 다시 읽어도 그대로다", () => {
  const r = off(base()); assert.equal(r.changed.length, 1);
  const saved = JSON.parse(JSON.stringify(r.scope)), back = normalizeWikiScope(saved), doc = Object.values(back.documents)[0], sec = doc.sections.find(isCycleSection);
  assert.equal(sec.heading, CYCLE_HEADING); assert.equal(sec.provenance.kind, "writer"); assert.equal(parseCycleBody(sec.body).paused, true);
  assert.deepEqual(JSON.parse(JSON.stringify(back.documents)), saved.documents);
});

test("이미 잠긴 채팅(출처 없는 칸이 저장됨)도 다시 열리고 쓸 수 있다", async () => {
  const bad = JSON.parse(JSON.stringify(off(base()).scope));
  for (const d of [...Object.values(bad.documents), ...bad.history.map((h) => h.after)]) for (const s of d?.sections ?? []) if (s.heading === CYCLE_HEADING) delete s.provenance;
  assert.ok(Object.values(bad.documents)[0].sections.some((s) => !s.provenance));
  const key = wikiScopeStorageKey(meta.characterId, meta.chatKey), st = storage({ [key]: bad });
  const repo = new WikiRepository(st), store = await repo.openScope(meta);
  assert.equal(store.status().phase, "ready"); assert.equal(store.blocked, false);
  const doc = Object.values(store.snapshot().documents)[0]; assert.equal(doc.title, "민지");
  assert.deepEqual(doc.sections.find((s) => s.heading === CYCLE_HEADING).provenance, { kind: "manual" });
});

test("출처 값이 있는데 깨진 것은 예전처럼 오류로 본다", () => {
  for (const v of [null, "x", { kind: "writer" }]) { const s = JSON.parse(JSON.stringify(base())); Object.values(s.documents)[0].sections[0].provenance = v; assert.throws(() => normalizeWikiScope(s)); }
});
