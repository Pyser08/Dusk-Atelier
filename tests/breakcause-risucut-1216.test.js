// 12-16 허브: 리스가 매 턴 앞 대화를 잘랐는데 'Dusk 원인'으로 나오던 것
import test from "node:test";
import assert from "node:assert/strict";
import { risuCut } from "../src/engine/breakcause.js";
const S = (ids) => ({ raw: [{ memo: "", t: "sys", r: "system" }, ...ids.map((id) => ({ memo: id, t: "말 " + id, r: "user" }))] });
test("직전 원본의 첫 대화 말이 이번 원본에 없으면 리스 자르기", () => {
  assert.equal(risuCut(S(["m3", "m4", "m5"]), S(["m5", "m6", "m7"])), true);
  assert.equal(risuCut(S(["m3", "m4"]), S(["m3", "m4", "m5"])), false, "그대로 이어짐");
  assert.equal(risuCut(S(["m3", "m4"]), S(["m2", "m3", "m4"])), false, "앞이 늘어남(자르기 아님)");
  assert.equal(risuCut({ ...S(["m3", "m4"]), empty: true }, S(["m5"])), false, "앞 기록 없음");
});
