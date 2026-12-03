import test from "node:test";
import assert from "node:assert/strict";
import { plusOpts, plusStage1, storySection, contradictionsOf, rollPlans, plusOf, setConflict } from "../src/engine/storyplus.js";
import { extraFrom, applyExtra, extraOf } from "../src/engine/memextra.js";

const rep = (raw) => extraFrom(raw, (n) => n, { world: false, goals: true });
const rng = () => 0.5;   // 굴림 51

test("기록기 줄 → 뒷이야기·다음 행동·기분·약속 저장, 유저 이름은 버림", () => {
  const f = {};
  applyExtra(f, rep([
    "behind|세리카|secret|노노미에게 시로코 이야기를 캐물었다",
    "behind|{{user}}|daily|잠",
    "nextstep|세리카|노노미를 설득해 비밀 알아내기|other|hard",
    "nextstep|시로코|선생님에게 고백하기|user|normal",
    "daymood|시로코|들뜸|순찰 약속|9",
    "promise|시로코|{{user}}|내일 같이 순찰|open",
    "goal|세리카|시로코의 비밀 알아내기|20|active|now|친구가 걱정돼서",
  ].join("\n")), { turn: 5 });
  const p = extraOf(f).plus;
  assert.equal(p.behind.length, 1); assert.equal(p.behind[0].hidden, true);
  assert.equal(p.plans["세리카"].diff, "hard"); assert.equal(p.plans["시로코"].target, "user");
  assert.equal(p.mood["시로코"].tired, 9);
  assert.ok(extraOf(f).status.some((s) => s.name === "시로코" && s.effect === "탈진"), "피로 8 이상 → 탈진 상태이상");
  assert.equal(p.promises.length, 1);
  assert.equal(extraOf(f).goals["세리카"].list[0].gk, "now");
});

test("들킴: 숨긴 일이 드러나면 흐림을 풀고 복선에서 뺀다", () => {
  const f = {};
  applyExtra(f, rep("behind|호시노|plan|서류를 서랍 깊숙이 숨겼다"), { turn: 1 });
  applyExtra(f, rep("revealed|호시노|서류를 서랍 깊숙이 숨겼다"), { turn: 3 });
  const b = extraOf(f).plus.behind[0];
  assert.equal(b.hidden, false); assert.equal(b.revealed, 3);
  const o = plusOpts({ behindHint: true });
  assert.doesNotMatch(storySection(f, o, { present: ["호시노"], turn: 4, rng }).text, /서랍/);
});

test("주사위: 유저가 상대인 행동은 굴리지 않고, 맞대결은 둘 다 있을 때만", () => {
  const p = { plans: { a: { name: "세리카", step: "몰래 따라가기", target: "other", diff: "normal" }, b: { name: "시로코", step: "고백", target: "user", diff: "normal" } }, vs: [{ a: "세리카", b: "시로코", over: "선생님 옆자리" }] };
  const d = rollPlans(p, ["세리카", "시로코"], { rng });
  assert.equal(d.filter((x) => !x.vs).length, 1);
  assert.equal(d.find((x) => !x.vs).name, "세리카");
  assert.equal(d.filter((x) => x.vs).length, 1);
  assert.equal(rollPlans(p, ["세리카"], { rng }).filter((x) => x.vs).length, 0);
});

test("요청 글: 유저 상대 행동은 주사위 없이 관계로 판단하라는 문장, 상한 지킴", () => {
  const f = { extra: { plus: { plans: { s: { name: "시로코", step: "고백", target: "user", diff: "normal" }, x: { name: "세리카", step: "a", target: "other" }, y: { name: "노노미", step: "b", target: "other" } } } } };
  const o = plusOpts({ plusCaps: { goals: 2 } });
  const t = storySection(f, o, { present: ["시로코", "세리카", "노노미"], turn: 1, rng }).text;
  assert.match(t, /no dice/);
  assert.equal((t.match(/ intends: /g) ?? []).length, 2);
  assert.equal(storySection(f, plusOpts({ goalAct: "off", human2: false }), { present: ["시로코"], turn: 1, rng }).text, "");
});

test("모순: contradiction으로 끝난 기록 쌍을 찾고, 카드에서 '그냥 두기'면 넣지 않음", () => {
  const f = { people: { a: { name: "시로코", records: [
    { id: "r1", act: "고양이를 싫어한다", at: 2, inv: { why: "contradiction", by: "r2" } },
    { id: "r2", act: "고양이를 키운다", at: 9 }] } } };
  const cs = contradictionsOf(f, { turn: 10 });
  assert.equal(cs.length, 1); assert.equal(cs[0].a, "고양이를 싫어한다");
  const o = plusOpts({});
  assert.match(storySection(f, o, { present: ["시로코"], turn: 10, rng, conflicts: cs }).text, /in character/);
  setConflict(f, cs[0].id, { mode: "keep" });
  assert.doesNotMatch(storySection(f, o, { present: ["시로코"], turn: 10, rng, conflicts: cs }).text, /Contradiction/);
});

test("1단계 줄: 끈 기능은 빠진다", () => {
  assert.equal(plusStage1(plusOpts({ behind: "off", goalAct: "off", human2: false })), "");
  assert.match(plusStage1(plusOpts({})), /behind\|/);
  assert.match(plusStage1(plusOpts({}), { goalLine: true }), /goal\|Name/);
});
