import test from "node:test";
import assert from "node:assert/strict";
import { autoPortrait, charAssetList } from "../src/data/charimg.js";

const ch = { name: "아비도스", image: "bot.png",
  emotionImages: [["Shiroko_happy", "e1"], ["Shiroko_default_2", "e2"]],
  additionalAssets: [["Shiroko_school_default_smile", "a1", "png"], ["Shiroko.default", "a2", "webp"], ["Hoshino_default", "a3", "png"], ["Hoshino_sleepy", "a4", "png"], ["Serika_angry", "a5", "png"]] };

test("자동: 그 인물 에셋 중 default가 들어간 것, 이름이 가장 짧은 것", () => {
  assert.deepEqual(autoPortrait(ch, ["시로코", "Shiroko"]), { p: "a2", n: "Shiroko.default", by: "default" });
  assert.equal(autoPortrait(ch, ["Hoshino"]).p, "a3");
});
test("default가 없으면 예전 규칙(이름 맞는 에셋), 봇 본인이면 대표 이미지", () => {
  assert.equal(autoPortrait(ch, ["Serika"]).p, "a5");
  assert.equal(autoPortrait(ch, ["아비도스"]).p, "bot.png");
  assert.equal(autoPortrait(ch, ["없는사람"]), null);
});
test("이미지 목록은 [이름, 경로, 확장자]", () => {
  const l = charAssetList(ch);
  assert.equal(l.length, 7); assert.deepEqual(l.find((x) => x[0] === "Shiroko.default"), ["Shiroko.default", "a2", "webp"]);
});
