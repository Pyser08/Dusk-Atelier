import test from "node:test";
import assert from "node:assert/strict";
import * as G from "../src/engine/gauge.js";
import { checkUrl } from "../src/engine/websearch.js";
import { safeFetchUrl } from "../src/engine/provider/tools.js";

test("#211 4-1 게이지 꾸밈 값에 따옴표 차단", () => {
  assert.equal(G.safeCss(`color:red" onpointerenter="alert(1)`), "");
  assert.equal(G.safeCss(`color:red' x='1`), "");
  assert.match(G.safeCss("color:red"), /color:red/);
});
test("#211 4-3 끝 점 붙은 내부 주소 차단", () => {
  for (const u of ["http://localhost./", "http://foo.local./", "http://metadata.google.internal./"]) {
    assert.equal(checkUrl(u).ok, false, u); assert.equal(safeFetchUrl(u).ok, false, u);
  }
  assert.equal(checkUrl("https://example.com/").ok, true);
});
import { cutUntil } from "../src/engine/historytrim.js";
test("#211 6 빈 대화 자르기는 바로 끝남", () => { assert.equal(cutUntil([]).moved, false); });
import { PeopleImportController } from "../src/data/pot/people-import.js";
test("#215 반영 전 인물 후보를 꺼내 두었다가 같은 채팅에서 되살림", () => {
  let rev = 3; const snap = () => ({ scope: { characterId: "c", chatKey: "k" }, revision: rev });
  const C = new PeopleImportController({ api: {}, settingsStore: {}, keyStore: {}, wikiController: { snapshot: snap } });
  C.phase = "review"; C.candidates = [{ id: "a", name: "레온" }, { id: "b", name: "모호", ambiguous: true }]; C.selected = new Set(["a"]); C.scopeToken = "c\nk\n3";
  const d = JSON.parse(JSON.stringify(C.draft()));
  assert.equal(d.candidates.length, 2);
  const D = new PeopleImportController({ api: {}, settingsStore: {}, keyStore: {}, wikiController: { snapshot: snap } });
  rev = 5;
  assert.equal(D.restoreDraft(d), true);
  assert.equal(D.status().phase, "review"); assert.equal(D.scopeToken, "c\nk\n5"); assert.deepEqual([...D.selected], ["a"]);
  const E = new PeopleImportController({ api: {}, settingsStore: {}, keyStore: {}, wikiController: { snapshot: () => ({ scope: { characterId: "x", chatKey: "k" }, revision: 1 }) } });
  assert.equal(E.restoreDraft(d), false);
});
import { mergeFolder } from "../src/data/memoryremote.js";
test("#211 3-4 Cellar 3방향 합치기: 지운 항목은 안 살아나고, 안 바꾼 칸은 서버 값", () => {
  const base = { emo: { a: 1 }, gauge: { g: 1 }, people: { 레온: { trait: "x", records: [{ id: 1 }, { id: 2 }] }, 지운: { records: [] } }, scenes: [{ id: "s1" }, { id: "s2" }] };
  const server = { emo: { a: 2 }, gauge: { g: 1 }, people: { 레온: { trait: "x", records: [{ id: 1 }, { id: 2 }, { id: 3 }] }, 지운: { records: [] } }, scenes: [{ id: "s1" }, { id: "s2" }] };
  const local = { emo: { a: 1 }, gauge: { g: 9 }, people: { 레온: { trait: "y", records: [{ id: 1 }] } }, scenes: [{ id: "s1" }] };
  const m = mergeFolder(server, local, base);
  assert.deepEqual(m.emo, { a: 2 }); assert.deepEqual(m.gauge, { g: 9 });
  assert.equal(m.people.지운, undefined); assert.equal(m.people.레온.trait, "y");
  assert.deepEqual(m.people.레온.records.map((r) => r.id), [1, 3]);
  assert.deepEqual(m.scenes.map((x) => x.id), ["s1"]);
});
test("ProtLink+ 0.1.10: 릴름 주소는 리스가 막으므로 받지 않음", async () => {
  const { createProtLink, REALM_BLOCKED } = await import("../src/data/protlink.js");
  const api = { pluginStorage: { getItem: async () => null, setItem: async () => {}, removeItem: async () => {}, keys: async () => [] } };
  const pl = createProtLink(api, {});
  await assert.rejects(() => pl.inspect("https://realm.risuai.net/character/abcdefgh"), (e) => e.message === REALM_BLOCKED);
  await assert.rejects(() => pl.add({ url: "https://realm.risuai.net/character/abcdefgh", kind: "character" }), (e) => e.message === REALM_BLOCKED);
  pl.stop?.();
});
