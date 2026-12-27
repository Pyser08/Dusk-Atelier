// 12-27 사용자 제보: 캐릭터 → 목표 탭의 '곧 하려는 일'이 해결돼도 사라지지 않는다
import test from "node:test";
import assert from "node:assert/strict";
import { plusOpts, plusStage1, plansFor, storySection, rollPlans, plusOf, PLAN_STALE } from "../src/engine/storyplus.js";
import { extraFrom, applyExtra, extraOf } from "../src/engine/memextra.js";
import { restoreBody, saveBody } from "../src/engine/bodysnap.js";

const rep = (...l) => extraFrom(l.join("\n"), (n) => n, { world: false, goals: true });
const start = (turn = 10) => { const f = { cursor: { at: turn } }; applyExtra(f, rep("goal|세리카|시로코의 비밀 알아내기|20|active|now|걱정", "nextstep|세리카|노노미를 설득하기|other|hard"), { turn }); return f; };
const plan = (f) => extraOf(f).plus.plans["세리카"];

test("기록기가 끝났다고 알리면 치우고, 새 계획이 함께 오면 새것으로 바뀐다", () => {
  for (const how of ["done", "failed", "dropped"]) { const f = start(); const ch = applyExtra(f, rep(`stepdone|세리카|${how}`), { turn: 12 }); assert.equal(plan(f), undefined); assert.ok(ch.some((x) => x.startsWith("다음 행동 세리카"))); assert.doesNotMatch(storySection(f, plusOpts({}), { present: ["세리카"], turn: 12, rng: () => 0.5 }).text, /intends/); }
  const f = start(); applyExtra(f, rep("stepdone|세리카|done", "nextstep|세리카|시로코에게 직접 묻기|other|normal"), { turn: 12 }); assert.equal(plan(f).step, "시로코에게 직접 묻기");
  const g = start(); applyExtra(g, rep("nextstep|세리카|시로코에게 직접 묻기|other|normal", "stepdone|세리카|done"), { turn: 12 }); assert.equal(plan(g).step, "시로코에게 직접 묻기", "줄 순서와 상관없이");
  const h = start(); applyExtra(h, rep("stepdone|세리카|done", "nextstep|세리카|노노미를 설득하기|other|hard"), { turn: 12 }); assert.equal(plan(h), undefined, "끝났다면서 같은 계획을 다시 적은 것");
  const k = start(); applyExtra(k, rep("stepdone|시로코|done", "stepdone|{{user}}|done"), { turn: 12 }); assert.ok(plan(k), "다른 사람 것은 그대로");
});
test("그 인물의 목표가 모두 끝나면 치우고, 남은 목표가 있으면 둔다", () => {
  const f = start(); applyExtra(f, rep("goal|세리카|시로코의 비밀 알아내기|100|done|now|"), { turn: 14 }); assert.equal(plan(f), undefined);
  const g = start(); applyExtra(g, rep("goal|세리카|가게 물려받기|5|active|long|"), { turn: 11 }); applyExtra(g, rep("goal|세리카|시로코의 비밀 알아내기|100|done|now|"), { turn: 14 }); assert.ok(plan(g));
  const h = start(); applyExtra(h, rep("goal|세리카|시로코의 비밀 알아내기|100|done|now|"), { turn: 14 }); applyExtra(h, rep("nextstep|세리카|쉬러 가기|other|easy"), { turn: 16 }); applyExtra(h, [], { turn: 18 }); assert.ok(plan(h), "목표가 끝난 뒤에 새로 세운 계획은 둔다");
});
test("주사위로 해낸 일은 그 답변이 기록된 뒤에 치우고, 실패·반쯤 성공이면 이어 간다", () => {
  for (const [ok, gone] of [["success", true], ["partial", false], ["fail", false]]) {
    const f = start(); plusOf(f.extra).dice.push({ name: "세리카", step: "노노미를 설득하기", ok, roll: 90, turn: 10, reply: 12 });
    applyExtra(f, [], { turn: 11 }); assert.ok(plan(f), "아직 그 답변 전"); applyExtra(f, [], { turn: 12 }); assert.equal(!plan(f), gone, ok);
  }
  const f = start(); plusOf(f.extra).dice.push({ name: "세리카", step: "예전 계획", ok: "success", turn: 10, reply: 12 }); applyExtra(f, [], { turn: 12 }); assert.ok(plan(f), "다른 계획의 주사위");
});
test("오래 새로 안 나온 계획·맞섬은 화면·요청·주사위에서 빠지고, 잠근 것과 직접 쓴 것은 남는다", () => {
  const late = 10 + PLAN_STALE + 1, f = start(); applyExtra(f, rep("vs|세리카|시로코|옆자리"), { turn: 10 });
  assert.equal(rollPlans(f.extra.plus, ["세리카", "시로코"], { turn: late - 1, rng: () => 0.5 }).length, 2);
  assert.equal(rollPlans(f.extra.plus, ["세리카", "시로코"], { turn: late, rng: () => 0.5 }).length, 0); assert.doesNotMatch(storySection(f, plusOpts({}), { present: ["세리카"], turn: late, rng: () => 0.5 }).text, /intends/);
  applyExtra(f, [], { turn: late }); assert.equal(plan(f), undefined); assert.equal(f.extra.plus.vs.length, 0);
  for (const key of ["lock", "user"]) { const g = start(); plan(g)[key] = true; g.extra.plus.plans["세리카"][key] = true; applyExtra(g, [], { turn: late }); assert.ok(plan(g), key); }
  const l = start(); l.extra.plus.plans["세리카"].lock = true; applyExtra(l, rep("stepdone|세리카|done"), { turn: 12 }); assert.ok(plan(l), "잠근 것은 AI가 못 지운다");
  const v = start(); applyExtra(v, rep("vs|세리카|시로코|옆자리"), { turn: 10 }); applyExtra(v, rep("vs|시로코|세리카|옆자리"), { turn: 40 }); applyExtra(v, [], { turn: late }); assert.equal(v.extra.plus.vs.length, 1, "다시 나온 맞섬은 이어 간다");
});
test("기록기에는 나온 인물의 지금 계획만 알려 주고, 목표 기능을 끄면 묻지 않는다", () => {
  const f = start(); assert.deepEqual(plansFor(f, ["세리카", "시로코"]), [{ name: "세리카", step: "노노미를 설득하기" }]); assert.deepEqual(plansFor(f, ["시로코"]), []); assert.deepEqual(plansFor(null, ["세리카"]), []);
  assert.match(plusStage1(plusOpts({})), /stepdone\|Name/); assert.doesNotMatch(plusStage1(plusOpts({ goalAct: "off" })), /stepdone/);
});
test("그 답변을 지우거나 다시 뽑으면 치운 계획이 돌아온다", () => {
  const f = start(); saveBody(f, { h: "h12", mid: "m12", at: 12 }); applyExtra(f, rep("stepdone|세리카|done"), { turn: 12 }); assert.equal(plan(f), undefined);
  restoreBody(f, () => false); assert.equal(plan(f).step, "노노미를 설득하기");
  const g = start(); saveBody(g, { h: "h12", mid: "m12", at: 12 }); applyExtra(g, rep("stepdone|세리카|done"), { turn: 12 }); g.extra.plus.plans["세리카"] = { name: "세리카", step: "내가 쓴 것", user: true, at: 12 }; restoreBody(g, () => false); assert.equal(plan(g).step, "내가 쓴 것");
});
