import test from "node:test";
import assert from "node:assert/strict";
import { useOfKey, specPick, USES } from "../src/data/modeluse.js";

test("작업 이름으로 쓰임을 찾는다", () => {
  assert.equal(useOfKey("인물 일기 · 시로코")?.id, "diary");
  assert.equal(useOfKey("새 기능 채우기 · 목표·관계")?.id, "fill");
  assert.equal(useOfKey("기억 묻기 (플러그인)")?.id, "ask");
  assert.equal(useOfKey("애드온 만들기")?.id, "addonmake");
  assert.equal(useOfKey("애드온 쉬운 로어북")?.id, "addon");
  assert.equal(useOfKey("로어 충돌 정리")?.id, "import");
  assert.equal(useOfKey("장기 기억 분석"), null);
  assert.equal(useOfKey(""), null);
  assert.ok(new Set(USES.map((u) => u.id)).size === USES.length);
});
test("값 → pick", () => {
  assert.deepEqual(specPick("risu:model"), { mode: "model" });
  assert.deepEqual(specPick("risu:memory"), { mode: "memory", explicit: true });
  assert.deepEqual(specPick("static:gemini-3-flash"), { mode: "static", staticModel: "gemini-3-flash" });
  assert.equal(specPick("static:"), null);
  assert.deepEqual(specPick("preset:ab12"), { mode: "custom", presetId: "ab12" });
  assert.equal(specPick(""), null);
});
