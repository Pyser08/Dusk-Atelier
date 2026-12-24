// 12-24: 리스의 온보딩(채팅 시작 화면) 칸을 Dusk가 가져오기·내보내기에서 버리던 것
import test from "node:test";
import assert from "node:assert/strict";
import { cardToCharacter, normOnboarding, readCharx } from "../src/engine/formats/card.js";
import { buildMergedCharacter, buildNewCharacter, characterFieldChanges } from "../src/engine/character.js";
import { charIncomingView, charSpec, merge3, applyView } from "../src/engine/merge3.js";
import { buildCharx } from "../src/engine/devfile.js";

const plan = { emotions: [], additional: [], cc: [], image: null, vits: null, emoExtra: [], addExtra: [] }, none = new Map();
const card = (risuai, spec = "chara_card_v3") => ({ spec, data: { name: "루나", description: "사서", first_mes: "안녕", extensions: { risuai } } });
const read = (risuai, spec) => cardToCharacter(card(risuai, spec), null, () => null, null);
const html = { enabled: true, mode: "html", title: "시작", description: "", html: '<button risu-change-var-name="길" risu-change-var-value="숲">숲</button>', fullCustomHTML: true, floatingButton: true, floatingButtonHTML: "<b>?</b>", questions: [] };
const form = { ...html, mode: "form", html: "", fullCustomHTML: false, questions: [{ id: "a1", title: "이름", description: "", type: "single", varName: "nm", required: true, placeholder: "", options: [{ label: "가", value: "1" }] }] };

test("봇을 새로 가져오면 온보딩이 그대로 들어온다(V2·V3, HTML·질문)", () => {
  for (const spec of ["chara_card_v2", "chara_card_v3"]) for (const ob of [html, form])
    assert.deepEqual(buildNewCharacter(read({ onboarding: ob }, spec), plan, none, []).onboarding, ob);
});
test("온보딩이 없는 카드는 빈 칸을 만들지 않고, 있던 온보딩도 지우지 않는다", () => {
  const inc = read({ defaultVariables: "a=1" });
  assert.equal("onboarding" in inc.risuFields, false);
  assert.equal("onboarding" in buildNewCharacter(inc, plan, none, []), false);
  assert.deepEqual(buildMergedCharacter({ name: "루나", onboarding: html }, inc, plan, none, true).character.onboarding, html);
  assert.equal("onboarding" in cardToCharacter({ spec: "chara_card_v3", data: { name: "x" } }, null, () => null, null).risuFields, false);
});
test("업데이트: 새 온보딩으로 바뀌고, 내가 고친 것과 부딪히면 고르게 한다", () => {
  const inc = read({ onboarding: html }), view = charIncomingView(inc, plan, none), spec = charSpec(inc);
  const run = (base, cur, choice) => { const r = merge3(base, cur, view, spec, { choices: new Map(choice ? [["f:onboarding", choice]] : []) }); return { out: applyView(cur, r.view).onboarding, it: r.items.find((x) => x.id === "f:onboarding") }; };
  // 예전 Dusk로 받아 온보딩이 빠진 봇: 업데이트하면 되살아난다
  const lost = run({ name: "루나" }, { name: "루나" }); assert.deepEqual(lost.out, html); assert.equal(lost.it.kind, "added"); assert.equal(lost.it.label, "온보딩");
  assert.deepEqual(run({ onboarding: form }, { onboarding: form }).out, html);
  const mine = { ...form, title: "내 제목" }, c = run({ onboarding: form }, { onboarding: mine }, "cur");
  assert.equal(c.it.kind, "conflict"); assert.deepEqual(c.out, mine);
  assert.ok(characterFieldChanges({ name: "루나" }, inc).includes("온보딩"));
});
test("charx로 내보냈다가 다시 읽어도 온보딩이 같다", async () => {
  for (const ob of [html, form]) {
    const ch = buildNewCharacter(read({ onboarding: ob }), plan, none, []), back = await readCharx(await buildCharx(ch, async () => null));
    assert.deepEqual((back.character ?? back).risuFields.onboarding, ob);
  }
  const plain = await readCharx(await buildCharx(buildNewCharacter(read({}), plan, none, []), async () => null));
  assert.equal("onboarding" in (plain.character ?? plain).risuFields, false);
});
test("망가진 온보딩은 리스가 읽을 수 있는 모양으로 다듬고, 모르는 새 칸은 남긴다", () => {
  for (const bad of [null, undefined, "x", 3, []]) assert.equal(normOnboarding(bad), undefined);
  const r = normOnboarding({ enabled: "yes", mode: "zzz", title: 5, later: { a: 1 }, questions: [null, "x", { varName: "v", type: "?", options: [null, { label: "가", later: 2 }] }, {}] });
  assert.equal(r.enabled, false); assert.equal(r.mode, "form"); assert.equal(r.title, ""); assert.deepEqual(r.later, { a: 1 });
  assert.deepEqual(r.questions.map((q) => [q.id, q.type, q.varName]), [["q1", "single", "v"], ["q2", "single", ""]]);
  assert.deepEqual(r.questions[0].options, [{ label: "가", value: "", later: 2 }]);
  assert.deepEqual(normOnboarding(r), r);
});
