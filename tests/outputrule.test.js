import test from "node:test";
import assert from "node:assert/strict";
import { withOutputRule, OUTPUT_RULE } from "../src/engine/outputrule.js";
test("system 칸 끝에 한 번만 붙인다", () => {
  const m = [{ role: "system", content: "S" }, { role: "user", content: "U" }];
  const a = withOutputRule(m), b = withOutputRule(a);
  assert.equal(a[0].content, "S" + OUTPUT_RULE); assert.deepEqual(b, a); assert.equal(m[0].content, "S");
  assert.deepEqual(withOutputRule([{ role: "user", content: "x" }]), [{ role: "user", content: "x" }]);
});
import { failureKind, RETRY_NOTE } from "../src/engine/memorylines.js";
// 신고 #65: lines 없는 JSON은 'json' — 다시 물을 때 {"lines":[…]} 형식을 정확히 알려 준다
test("lines 없는 JSON 답은 json 종류로 다시 묻는다", () => {
  assert.equal(failureKind('{"status": "completed"}'), "json");
  assert.equal(failureKind('```json\n{"status":"success","message":"Task processed."}\n```'), "json");
  assert.equal(failureKind("그냥 글"), "format");
  assert.match(RETRY_NOTE.json, /"lines"/);
  assert.doesNotMatch(OUTPUT_RULE, /NONE|code fences/, "형식은 JSON 지시와 부딪히지 않게");
});
