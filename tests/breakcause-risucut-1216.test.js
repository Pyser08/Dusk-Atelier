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
test("12-22 리스가 앞을 더 뺐어도 실제로 보낸 첫 대화가 그대로면 리스 자르기가 아니다", () => {
  const O = (raw, out) => ({ ...S(raw), out: S(out).raw });
  assert.equal(risuCut(O(["m1", "m2", "m5", "m6"], ["m5", "m6"]), O(["m2", "m5", "m6", "m7"], ["m5", "m6", "m7"])), false, "Dusk가 이미 m5부터 보내고 있었다");
  assert.equal(risuCut(O(["m1", "m2", "m3"], ["m1", "m2", "m3"]), O(["m2", "m3", "m4"], ["m2", "m3", "m4"])), true, "보낸 글에서도 첫 대화가 빠짐");
  assert.equal(risuCut(O(["m1", "m2"], []), O(["m2", "m3"], [])), true, "보낸 글 기록이 없으면 예전 판정");
});
