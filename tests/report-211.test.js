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
