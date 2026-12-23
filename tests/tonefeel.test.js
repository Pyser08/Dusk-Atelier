// 12-23 츤데레의 까칠한 말투가 적대감으로 쌓이던 것
import test from "node:test";
import assert from "node:assert/strict";
import { isRoughTongue, tameTone } from "../src/engine/tonefeel.js";
import { fromStage2, parseLines, linesStage2 } from "../src/engine/memorylines.js";
import { SYSTEM_PROMPT } from "../src/engine/memoryprompt.js";
import { applyAnalysis } from "../src/engine/memoryapply.js";
import { firstTone } from "../src/engine/affinityderive.js";

const doc = (title, body, targetRefs = []) => ({ id: title, type: "Character", title, aliases: [], sections: [{ body, provenance: { slotId: "core.overview", targetRefs } }] });
const folder = (extra = {}) => ({ people: {}, scenes: [], emo: {}, wiki: { documents: { a: doc("아리사", "입은 험하지만 뒤에서 챙기는 츤데레 소꿉친구"), b: doc("민지", "다정하고 조용한 사서") }, people: { profiles: {} } }, ...extra });
const say = (line, name = "아리사") => fromStage2(parseLines(line), name, { source: "흥, 널 위해서 만든 거 아니거든? 도시락을 내밀었다. 다신 오지 마. 칼을 겨눴다" }).emo;

test("까칠한 말투는 적대감도 호감도 바꾸지 않는다", () => {
  assert.deepEqual(say("to|{{user}}|prickly|none|널 위해서 만든 거 아니거든"), []);
  assert.deepEqual(say("to|{{user}}|까칠|none|널 위해서 만든 거 아니거든"), []);
});
test("차갑다고 답해도 도와줬으면 까칠한 것으로 본다", () => {
  assert.deepEqual(say("to|{{user}}|cold|help|도시락을 내밀었다")[0].t, { trust: 1, affection: 1 });
});
test("차갑게 대한 것만으로는 적대감이 오르지 않는다", () => {
  assert.deepEqual(say("to|{{user}}|cold|none|다신 오지 마", "민지")[0].t, { affection: -1 });
});
test("해치거나 진심으로 미워하면 적대감이 오른다", () => {
  assert.equal(say("to|{{user}}|cold|attack|칼을 겨눴다")[0].t.hostility, 2);
  assert.equal(say("to|{{user}}|cold|scorn|다신 오지 마", "민지")[0].t.hostility, 1);
});
test("까칠하다고 봤으면 거절로도 세지 않는다", () => {
  assert.deepEqual(say("to|{{user}}|prickly|refuse|다신 오지 마"), []);
});
test("말투가 거친 인물을 성격 글과 성향으로 알아본다", () => {
  const f = folder();
  assert.equal(isRoughTongue(f, "아리사"), true); assert.equal(isRoughTongue(f, "민지"), false); assert.equal(isRoughTongue(f, "없는 사람"), false);
  f.wiki.people.profiles.b = { axes: { guardedness: 80, warmth: 75 } }; assert.equal(isRoughTongue(f, "민지"), true);
  // 남에 대한 글에 나온 말은 그 사람 성격이 아니다
  const g = { wiki: { documents: { c: doc("하루", "까칠한 상사를 싫어한다", ["doc:x"]) } } }; assert.equal(isRoughTongue(g, "하루"), false);
});
test("약한 모델이 적대감 +1을 줘도 말투가 거친 인물이면 버린다", () => {
  assert.deepEqual(tameTone(folder(), [{ from: "아리사", to: "{{user}}", t: { hostility: 1, affection: -1 }, why: "바보라고 부름" }]), []);
  assert.deepEqual(tameTone(folder(), [{ from: "아리사", to: "{{user}}", t: { hostility: 2 }, why: "소리를 지름" }])[0].t, { hostility: 1 });
});
test("끌리면서 오른 적대감과 부끄러워서 툴툴댄 것은 누구든 뺀다", () => {
  assert.deepEqual(tameTone(folder(), [{ from: "민지", to: "{{user}}", t: { hostility: 1, attraction: 1 }, why: "고개를 돌림" }])[0].t, { attraction: 1 });
  assert.deepEqual(tameTone(folder(), [{ from: "민지", to: "{{user}}", t: { hostility: 2 }, why: "얼굴이 붉어져 툴툴거림" }]), []);
});
test("진짜 사건과 보통 인물의 적대감은 그대로 둔다", () => {
  const real = [{ from: "아리사", to: "{{user}}", t: { hostility: 2, trust: -2 }, why: "칼을 겨눴다" }, { from: "아리사", to: "준", t: { hostility: 1 }, why: "배신을 알게 됨" }, { from: "민지", to: "준", t: { hostility: 1, affection: -1 }, why: "모욕을 당함" }];
  assert.deepEqual(tameTone(folder(), real), real);
});
test("원본은 건드리지 않고, 고백·거절 표시는 남긴다", () => {
  const e = { from: "아리사", to: "{{user}}", t: { affection: -1 }, why: "싫다고 함", deed: "refuse" }, r = tameTone(folder(), [e]);
  assert.deepEqual(e.t, { affection: -1 }); assert.deepEqual(r[0], { ...e, t: {} });
  assert.deepEqual(tameTone(folder(), undefined), []);
});
test("열 번 툴툴대도 적대감이 쌓이지 않고, 한 번 해치면 오른다", () => {
  const f = folder(), add = (at, t, why) => applyAnalysis(f, { people: [], scene: null, emo: [{ from: "아리사", to: "{{user}}", t, why }] }, { at }, { now: at });
  for (let i = 1; i <= 10; i++) add(i, { hostility: 1, affection: -1 }, "퉁명스럽게 말함");
  const pair = () => Object.values(f.emo)[0]?.tags ?? {};
  assert.equal(pair().hostility ?? 0, 0);
  add(11, { hostility: 3, trust: -3 }, "비밀을 팔아넘김"); assert.equal(pair().hostility, 3);
});
test("지침에 말투와 미움을 나누는 글이 있다", () => {
  for (const o of [{ light: true, wiki: true }, { light: false, wiki: true }, {}]) { const s = linesStage2("x", o); assert.match(s, /warm or cold or prickly or same/); assert.match(s, /not tone/); }
  assert.match(SYSTEM_PROMPT, /NOT by tone/);
});
test("‘싫지 않다’는 나쁜 첫인상이 아니다", () => {
  assert.equal(firstTone("시끄럽지만 싫지 않은 사람"), 0); assert.equal(firstTone("나쁘지 않고 믿을 만하다"), 1); assert.equal(firstTone("싫은 사람"), -1);
});
