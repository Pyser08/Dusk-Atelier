import test from "node:test";
import assert from "node:assert/strict";
import { dropOoc, onlyOoc } from "../src/engine/ooc.js";
import { canonName } from "../src/engine/memorylines.js";
import { isNoneReply } from "../src/engine/recorder.js";

test("#253 OOC만 빠지고 RP는 남는다", () => {
  assert.equal(dropOoc("(OOC: 설정 7가지 점검해 줘)"), "");
  assert.equal(dropOoc("민지가 문을 열었다.\n(OOC: 다음엔 비 오는 장면)"), "민지가 문을 열었다.");
  assert.equal(dropOoc("OOC: 이건 상담이야\n그녀가 웃었다."), "그녀가 웃었다.");
  assert.equal(dropOoc("((작가님 이거 맞나요))그가 말했다."), "그가 말했다.");
  assert.equal(dropOoc("그녀가 웃었다(웃음)."), "그녀가 웃었다(웃음).");   // 그냥 괄호는 그대로
  const plain = "OOC 표시 없는 글"; assert.equal(dropOoc("평범한 글"), "평범한 글"); void plain;
  assert.ok(onlyOoc("[OOC: 전개 상담]")); assert.ok(!onlyOoc("(OOC: 넘겨 줘) 그는 떠났다."));
});
test("#255 {{char}} 같은 자리표시는 인물 이름이 아니다", () => {
  assert.equal(canonName("{{char}}"), ""); assert.equal(canonName("char"), ""); assert.equal(canonName("{{user}}"), "{{user}}"); assert.equal(canonName("민지"), "민지");
});
test("#255 {\"lines\":[]}는 '기록할 것 없음'", () => { assert.ok(isNoneReply('{"lines":[]}')); });
