// 설정 정의 표(UI 리뉴얼 2단계): 옛 화면과 같은 값·같은 저장 방식인지
import test from "node:test";
import assert from "node:assert/strict";
import { DEFS, GROUPS, readDef, writeDef, isChanged, engineDefault } from "../src/ui2/settings/defs.js";
import { DEFAULT_SETTINGS } from "../src/data/memorystore.js";

test("칸 이름은 겹치지 않고 묶음은 모두 있는 묶음", () => {
  assert.equal(new Set(DEFS.map((d) => d.id)).size, DEFS.length);
  for (const d of DEFS) assert.ok(GROUPS.some((g) => g.id === d.group), d.id);
});
test("기본값이 엔진 기본값과 같고, 새로 설치한 상태에선 '바뀜'이 하나도 없다", () => {
  for (const d of DEFS) { const e = engineDefault(d, DEFAULT_SETTINGS); if (e !== undefined) assert.equal(d.def, e, d.id); }
  const S = structuredClone(DEFAULT_SETTINGS);
  assert.deepEqual(DEFS.filter((d) => (!d.show || d.show(S)) && isChanged(d, S)).map((d) => d.id), []);
});
test("옛 화면의 특수 저장을 그대로 따른다", () => {
  const S = structuredClone(DEFAULT_SETTINGS), by = Object.fromEntries(DEFS.map((d) => [d.id, d]));
  writeDef(by.confirm, S, "now"); assert.equal(S.confirm, "now"); assert.equal(S.potStore.confirm, "now");
  writeDef(by["model.mode"], S, "memory"); assert.deepEqual(S.model, { mode: "memory", explicit: true });
  writeDef(by.censorFallback, S, ""); assert.equal(S.censorFallback, null);
  writeDef(by.personCap, S, 5); assert.equal(S.personCap, 20);
  writeDef(by.modelTimeoutSec, S, 99999); assert.equal(S.modelTimeoutSec, 3600);
  writeDef(by["inject.fromTurn"], S, 7); assert.equal(S.inject.fromTurn, 7); assert.equal(readDef(by["inject.fromTurn"], S), 7);
  writeDef(by.serverModel, S, "p1"); assert.deepEqual(S.serverModel, { presetId: "p1" });
});
