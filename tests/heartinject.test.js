import { test } from "node:test";
import assert from "node:assert/strict";
import { heartInject, heartSignals } from "../src/engine/heartinject.js";
import { HEART_TITLE } from "../src/engine/mixedheart.js";

const doc = (id, title) => ({ id, type: "Character", title, aliases: [] });
function folder({ tags = { affection: 8, hostility: 6 }, trigger = [], axes = null, rifts = [] } = {}) {
  return {
    cursor: { at: 10 },
    wiki: { documents: { a: doc("a", "서윤"), b: doc("b", "하준") }, people: { profiles: axes ? { a: { axes } } : {} } },
    emo: { "서윤>{{user}}": { from: "서윤", to: "{{user}}", tags, log: [] } },
    nsfw: { a: { human: { trigger } } },
    rifts,
  };
}

test("충돌이 있으면 마음 블록 한 줄", () => {
  const s = heartInject(folder(), { present: ["서윤"], text: "안녕", turn: 10, key: "t1" });
  assert.ok(s.startsWith(HEART_TITLE)); assert.match(s, /- 서윤→\{\{user\}\}: /);
  assert.equal(s.split("\n").length, 2);
});

test("충돌 없으면 빈 글(토큰 0)", () => {
  assert.equal(heartInject(folder({ tags: { affection: 9 } }), { present: ["서윤"], text: "", turn: 10, key: "t2" }), "");
});

test("꺼짐이면 빈 글", () => {
  assert.equal(heartInject(folder(), { present: ["서윤"], turn: 10, key: "t3", on: false }), "");
});

test("장면에 없는 인물은 안 넣음", () => {
  assert.equal(heartInject(folder(), { present: ["하준"], turn: 10, key: "t4" }), "");
});

test("민감한 주제가 최근 글에 나오면 회피", () => {
  const s = heartSignals(folder({ trigger: ["화재"] }), "서윤", "{{user}}", { text: "그 화재 얘기 좀 해 봐", turn: 10, present: ["서윤"] });
  assert.equal(s.trigger, true);
});

test("성격 축: 표현 직접성·경계 성향을 읽음", () => {
  const s = heartSignals(folder({ axes: { expressionDirectness: 90, guardedness: 30 } }), "서윤", "{{user}}", { turn: 10, present: ["서윤"] });
  assert.ok(s.axes.directness >= 90);
});

test("리롤(같은 턴·키)은 같은 결과", () => {
  const f = folder(), o = { present: ["서윤"], text: "", turn: 10, key: "t5" };
  assert.equal(heartInject(f, o), heartInject(f, o));
});

test("기억 저장소를 바꾸지 않음", () => {
  const f = folder(), before = JSON.stringify(f);
  heartInject(f, { present: ["서윤"], turn: 10, key: "t6" });
  assert.equal(JSON.stringify(f), before);
});

test("유저→인물: user 옵션이 켜졌을 때만", () => {
  const f = folder({ tags: { affection: 2 } });
  f.emo["{{user}}>서윤"] = { from: "{{user}}", to: "서윤", tags: { affection: 8, hostility: 7 }, log: [] };
  assert.doesNotMatch(heartInject(f, { present: ["서윤"], turn: 10, key: "u1" }), /\{\{user\}\}→/);
  assert.match(heartInject(f, { present: ["서윤"], turn: 10, key: "u2", user: true }), /- \{\{user\}\}→서윤: /);
});

test("성인 장면에서도 넣음", () => {
  const f = folder(); f.nsfw.a.sexual = { eroticInterest: 80 }; f.life = { p: { a: { lust: 95, fat: 0 } } };
  assert.match(heartInject(f, { present: ["서윤"], text: "침대 위에서", turn: 10, key: "u3" }), /서윤→/);
});
