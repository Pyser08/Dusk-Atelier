import test from "node:test";
import assert from "node:assert/strict";
import { BUILTIN_GENRES, normalizeGenreOpt, genreList, matchGenres, genreSection, parseGenre, genrePrompt } from "../src/engine/genrelore.js";
import { DESIRE_CATS, KINK_CATS } from "../src/engine/adultseed.js";

const folder = (desire, kink, extra = {}) => ({ wiki: { documents: { d1: { id: "d1", type: "Character", title: "미나", aliases: [] } }, people: { profiles: { d1: { sexualDesire: { text: desire }, paraphilia: { text: kink } } }, candidates: extra } } });

test("every built-in category has a lore", () => {
  for (const [id] of [...DESIRE_CATS, ...KINK_CATS]) { const g = BUILTIN_GENRES.find((x) => x.id === id); assert.ok(g?.text && g.items.length, id); }
});
test("matches built-in item sentence and keywords", () => {
  assert.equal(matchGenres({}, ["느리고 다정한 관계를 좋아한다"])[0].id, "romance");
  assert.equal(matchGenres({}, ["제복 차림에 약하다"])[0].id, "fetish");
  assert.deepEqual(matchGenres({}, ["손님을 맞았다"]), []);
});
test("off, edits and custom genres", () => {
  const o = { off: ["romance"], edits: { ds: { text: "MY DS" } }, custom: [{ id: "g1", label: "임신 환상", kind: "kink", keys: "임신, 아이", text: "Custom text" }] };
  assert.deepEqual(matchGenres(o, ["느리고 다정한 관계를 좋아한다"]), []);
  assert.equal(matchGenres(o, ["복종하는 쪽이 되고 싶어 한다"])[0].text, "MY DS");
  assert.equal(matchGenres(o, ["임신 환상이 있다"])[0].id, "g1");
  assert.equal(genreList(o).length, BUILTIN_GENRES.length + 1);
});
test("section lists scene people only, skips rejected candidates, respects off switch", () => {
  const f = folder("", "", { c1: { documentId: "d1", axis: "paraphilia", pattern: "가벼운 구속 놀이에 호기심이 있다", status: "review" }, c2: { documentId: "d1", axis: "sexual_desire", pattern: "질투를 느끼면 욕망이 커진다", status: "rejected" } });
  const s = genreSection(f, ["미나"], {});
  assert.match(s, /미나 · 놀이/); assert.doesNotMatch(s, /관계 방식/);
  assert.equal(genreSection(f, ["다른 사람"], {}), "");
  assert.equal(genreSection(f, ["미나"], { on: false }), "");
});
test("token cap and per-person limit", () => {
  const f = folder("주도권을 쥐고 상대를 이끌고 싶어 한다. 느리고 다정한 관계를 좋아한다. 연상에게 끌린다", "");
  assert.equal(genreSection(f, ["미나"], { maxPer: 1 }).split("\n").length, 2);
  assert.equal(genreSection(f, ["미나"], { tokens: 80 }).split("\n").length <= 2, true);
});
test("model choice and AI parse", () => {
  assert.equal(normalizeGenreOpt({}).model, "submodel");
  assert.equal(normalizeGenreOpt({ model: "model" }).model, "model");
  assert.deepEqual(parseGenre('앞말 {"keys":["임신"],"text":"T"} 뒷말'), { keys: ["임신"], text: "T" });
  assert.throws(() => parseGenre("없음"));
  assert.match(genrePrompt({ label: "x", kind: "kink" })[1].content, /kink/);
});
