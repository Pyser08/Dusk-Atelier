// 12-06 신고: 봇 정규식이 `{{trim::$1}}.png`처럼 확장자를 붙이는데 교정이 hina_smiling.png로 바꿔 hina_smiling.png.png를 찾았다.
import test from "node:test";
import assert from "node:assert/strict";
import { buildAssetIndex, fixImgTags, regexAppendsExt } from "../src/engine/imgtagfix.js";

const RPF = { in: "<img=\"(.*?)\">", out: "{{settempvar::asset_name_input_RPF::{{trim::$1}}}}\n    {{settempvar::asset_name_to_find_RPF::{{gettempvar::asset_name_input_RPF}}.png}}" };
const idxOf = (append) => { const g = [["hina_smiling.png", "hina_crying.png", "hina_default.png"]]; g.appendExt = append; return buildAssetIndex(g); };

test("확장자를 붙이는 이미지 정규식 찾기", () => {
  assert.equal(regexAppendsExt([RPF]), true);
  assert.equal(regexAppendsExt([{ in: "<img=\"(.*?)\">", out: "<img src=\"{{raw::$1}}\">" }]), false);
  assert.equal(regexAppendsExt([{ in: "hello", out: "$1.png" }]), false);   // img 태그가 아닌 정규식
});

test("확장자를 붙이는 봇: 확장자 없는 이름은 그대로, 고칠 때도 확장자를 떼고", () => {
  const idx = idxOf(true);
  assert.equal(fixImgTags('<img="hina_smiling">', idx).changed, false);
  assert.equal(fixImgTags('<img="hina_smiling.png">', idx).text, '<img="hina_smiling">');
  assert.equal(fixImgTags('<img="hina_smile">', idx).text, '<img="hina_smiling">');
});

test("그 밖의 봇은 예전처럼 실제 이름(확장자째)", () => {
  const idx = idxOf(false);
  assert.equal(fixImgTags('<img="hina_smiling.png">', idx).changed, false);
  assert.equal(fixImgTags('<img="hina_smile">', idx).text, '<img="hina_smiling.png">');
});
