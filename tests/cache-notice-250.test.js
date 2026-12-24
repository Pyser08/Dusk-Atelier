// 2.5.0 사용자가 고칠 수 있는 캐시 깨짐은 그 자리 알림에 무엇을 바꾸면 되는지까지 · 응답에 캐시 숫자가 없는 턴은 깨짐으로 세지 않는다
import { test } from "node:test";
import assert from "node:assert/strict";
import { causeLine } from "../src/engine/breakcause.js";
import { cacheStats, isWarm, skipKind } from "../src/engine/cachestats.js";
test("원인별 바꿀 것 안내", () => {
  assert.match(causeLine({ o: "route", h: "none" }), /한 곳으로 고정/);
  assert.match(causeLine({ o: "preset", h: "move" }), /대화 뒤로/);
  assert.match(causeLine({ o: "rxpreset", h: "edit" }), /정규식을 끄거나/);
  assert.match(causeLine({ o: "cfg", h: "think" }), /생각/);
  assert.match(causeLine({ o: "cfg", h: "temp" }), /온도/);
  assert.match(causeLine({ o: "packed", h: "none" }), /합치기를 꺼/);
  assert.match(causeLine({ o: "nofield", h: "none" }), /캐시 숫자/);
  assert.doesNotMatch(causeLine({ o: "lorebot", h: "edit" }), /→/, "안내가 없는 원인은 이름만");
});
test("캐시 숫자가 없는 응답은 이어져야 할 턴에서 빠진다", () => {
  const T = { mv: "2.5.0", model: "gemini-3-pro", route: "google", n: 5, gap: 60e3, trim: false, input: 10000, cached: 0, at: 5 };
  assert.equal(isWarm(T), true); assert.equal(isWarm({ ...T, nf: 1 }), false); assert.equal(skipKind({ ...T, nf: 1 }), "nofield");
  const [r] = cacheStats([{ ...T, nf: 1 }], 0); assert.equal(r.w.t, 0); assert.deepEqual(r.x.e, { nofield: [1, 1] });
});
