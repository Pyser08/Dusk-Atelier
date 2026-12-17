import test from "node:test";
import assert from "node:assert/strict";
import { wikiRisuMode } from "../src/engine/wikimode.js";
test("#152 위키 흐름: 보조 모델(기본)은 리스 submodel로, 직접 고른 모드는 그대로", () => {
  assert.equal(wikiRisuMode(undefined), "submodel"); assert.equal(wikiRisuMode({ mode: "submodel" }), "submodel");
  assert.equal(wikiRisuMode({ mode: "static" }), "submodel"); assert.equal(wikiRisuMode({ mode: "memory" }), "memory");   // 12-17
  assert.equal(wikiRisuMode({ mode: "memory", explicit: true }), "memory"); assert.equal(wikiRisuMode({ mode: "otherAx" }), "otherAx"); assert.equal(wikiRisuMode({ mode: "model" }), "model");
});
