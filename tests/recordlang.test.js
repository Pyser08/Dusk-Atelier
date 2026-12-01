import test from "node:test";
import assert from "node:assert/strict";
import { RECORD_KO, recordKoOn, withRecordLang, customWithLang } from "../src/engine/recordlang.js";

// 영어 본문을 보조 모델이 정리해도 기록은 한국어로(인용·이름은 원문 그대로 — 원문 대조 검증이 깨지지 않게)
test("기본 켬, 끌 수 있음", () => {
  assert.equal(recordKoOn({}), true); assert.equal(recordKoOn({ inject: { recordKo: false } }), false);
});
test("규칙 문장: 한국어로 쓰되 인용·이름은 원문", () => {
  assert.match(RECORD_KO, /Korean/); assert.match(RECORD_KO, /quote/i); assert.match(RECORD_KO, /names?/i);
});
test("Writer 단계에만 붙고, Director·라우터·끔이면 그대로(같은 설정이면 늘 같은 글)", () => {
  assert.equal(withRecordLang("P", "writer", true), `P\n\n${RECORD_KO}`);
  assert.equal(withRecordLang("P", "director", true), "P");
  assert.equal(withRecordLang("P", "router", true), "P");
  assert.equal(withRecordLang("P", "writer", false), "P");
  assert.equal(withRecordLang("P", "writer", true), withRecordLang("P", "writer", true));
});
test("예전 기록 경로: 사용자 규칙(back) 뒤에 붙인다", () => {
  assert.deepEqual(customWithLang(null, true), { back: RECORD_KO });
  assert.deepEqual(customWithLang({ front: "f", back: "b" }, true), { front: "f", back: `b\n\n${RECORD_KO}` });
  assert.equal(customWithLang({ front: "f" }, false).back, undefined);
});
