// 12-06 프로바이더 개발 중단: 목록에 retired면 새로 받을 수 없고, 이미 받은 사람은 그대로.
import test from "node:test";
import assert from "node:assert/strict";
import { rowState } from "../src/engine/addons.js";

test("retired 애드온은 받기 전이면 retired, 받았으면 원래대로", () => {
  const a = { id: "provider", version: "0.2.15", minCore: "2.4.0", retired: true };
  assert.equal(rowState(a, null, "2.4.3"), "retired");
  assert.equal(rowState(a, { version: "0.2.15", on: true }, "2.4.3"), "installed");
  assert.equal(rowState({ ...a, retired: false }, null, "2.4.3"), "available");
});
