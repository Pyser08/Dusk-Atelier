// 12-11 보조 호출 3번 안: 턴마다 자리 장부
import test from "node:test";
import assert from "node:assert/strict";
import { createAuxSlots } from "../src/engine/auxslots.js";

test("응답 앞+일반+성인이면 남는 자리가 없고, 기다리는 일이 생기면 다음 턴은 응답 앞을 건너뛴다", () => {
  const s = createAuxSlots();
  assert.equal(s.allowPre(), true);
  s.begin({ general: true, adult: true });
  assert.equal(s.free(), 0);
  assert.equal(s.take("profile"), false, "자리 없음 → 기다림");
  assert.equal(s.allowPre(), false, "기다리는 일이 있으면 응답 앞 호출을 건너뜀");
  s.begin({ general: true, adult: true });
  assert.equal(s.free(), 1);
  assert.equal(s.take("profile"), true);
  assert.equal(s.take("gauge"), false, "한 턴에 하나만");
  assert.equal(s.state().used.length + s.state().reserved, 3);
});

test("우선순위: 높은 일이 기다리면 낮은 일은 자리를 양보한다", () => {
  const s = createAuxSlots();
  s.allowPre(); s.begin({ general: true, adult: true });   // 응답 앞+일반+성인 → 자리 없음
  s.take("retry"); s.take("digest");
  s.allowPre(); s.begin({ general: true, adult: true });
  assert.equal(s.take("digest"), false, "미해결 다시 하기가 먼저");
  assert.equal(s.take("retry"), true);
});

test("오래 다시 묻지 않은 기다림은 지운다", () => {
  const s = createAuxSlots();
  s.begin({}); s.take("x"); s.begin({ general: true, adult: true }); s.take("retry");
  for (let i = 0; i < 5; i++) s.begin({ general: true, adult: true });
  assert.deepEqual(s.state().wants, []);
});
