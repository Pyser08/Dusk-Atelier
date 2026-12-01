import test from "node:test";
import assert from "node:assert/strict";
import { embedBannerText as T } from "../src/ui/screens/memory/embedbanner.js";
test("임베딩 띠: 정상일 때만 없고, 꺼짐·키 없음·연결 실패는 서로 다른 글", () => {
  assert.equal(T({ on: true, ready: true, lastError: "" }), null);
  assert.match(T({ on: false, ready: false, lastError: "" }).button, /켜기/);
  assert.match(T({ on: true, ready: false, lastError: "" }).title, /키/);
  assert.match(T({ on: true, ready: true, lastError: "HTTP 401" }).text, /HTTP 401/);
  assert.equal(T(null), null);
});
