import test from "node:test";
import assert from "node:assert/strict";
import * as G from "../src/engine/gauge.js";
import { checkUrl } from "../src/engine/websearch.js";
import { safeFetchUrl } from "../src/engine/provider/tools.js";

test("#211 4-1 게이지 꾸밈 값에 따옴표 차단", () => {
  assert.equal(G.safeCss(`color:red" onpointerenter="alert(1)`), "");
  assert.equal(G.safeCss(`color:red' x='1`), "");
  assert.match(G.safeCss("color:red"), /color:red/);
});
test("#211 4-3 끝 점 붙은 내부 주소 차단", () => {
  for (const u of ["http://localhost./", "http://foo.local./", "http://metadata.google.internal./"]) {
    assert.equal(checkUrl(u).ok, false, u); assert.equal(safeFetchUrl(u).ok, false, u);
  }
  assert.equal(checkUrl("https://example.com/").ok, true);
});
import { cutUntil } from "../src/engine/historytrim.js";
test("#211 6 빈 대화 자르기는 바로 끝남", () => { assert.equal(cutUntil([]).moved, false); });
