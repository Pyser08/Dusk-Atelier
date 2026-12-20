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

// 요소 상태표(HandOff/ui-elements)와 맞는지: 옮겼다고 적은 칸은 정의 표에 있고, 정의 표의 칸은 옛 화면 어딘가에서 옮겨 온 것
import { readFileSync } from "node:fs";
const EL = JSON.parse(readFileSync(new URL("../HandOff/ui-elements/elements.json", import.meta.url), "utf8"));
const ST = JSON.parse(readFileSync(new URL("../HandOff/ui-elements/status.json", import.meta.url), "utf8"));
test("상태표: 적힌 요소는 모두 지금 화면 기록에 있다", () => {
  const keys = new Set(EL.screens.flatMap((s) => [...s.elements.map((e) => `${s.id}|${e.kind}|${e.section}|${e.label}`), ...(s.variants ?? []).flatMap((v) => v.extra.map((e) => `${v.id}|${e.kind}|${e.section}|${e.label}`))]));
  assert.deepEqual(Object.keys(ST).filter((k) => !k.startsWith("popup|") && !keys.has(k)), []);
});
test("상태표: 'settings2:…'로 옮긴 곳은 정의 표에 있고, 정의 표 칸은 모두 출처가 있다", () => {
  const ids = new Set(DEFS.map((d) => d.id)), to = Object.values(ST).map((s) => s.to).filter((t) => t?.startsWith("settings2:")).map((t) => t.slice(10));
  assert.deepEqual(to.filter((t) => !ids.has(t)), []);
  // 모델 ID 칸 둘은 '직접 입력'을 고를 때만 보여서 기록에 안 잡힌다. 변경 이력은 접이식 설정 머리에만 있다
  // 12-20: 캐시 유지 3칸·대화 기록 한도·OOC 칸은 main에서 온 칸이라 elements.json(브랜치 기록) 뒤에 생겼다
  const hiddenInOld = ["model.staticModel", "censorFallback.staticModel", "tool.history", "cache.keepAlive", "cache.keepAlive.every", "cache.keepAlive.idle", "cache.trimLimit", "mem.skipOoc", "dev.lustMax"];   // 성욕 가득 칸도 main에서 온 칸
  assert.deepEqual(DEFS.map((d) => d.id).filter((id) => !to.includes(id) && !hiddenInOld.includes(id)), []);
});
