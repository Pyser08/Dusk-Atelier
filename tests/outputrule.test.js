import test from "node:test";
import assert from "node:assert/strict";
import { withOutputRule, OUTPUT_RULE } from "../src/engine/outputrule.js";
test("system 칸 끝에 한 번만 붙인다", () => {
  const m = [{ role: "system", content: "S" }, { role: "user", content: "U" }];
  const a = withOutputRule(m), b = withOutputRule(a);
  assert.equal(a[0].content, "S" + OUTPUT_RULE); assert.deepEqual(b, a); assert.equal(m[0].content, "S");
  assert.deepEqual(withOutputRule([{ role: "user", content: "x" }]), [{ role: "user", content: "x" }]);
});
