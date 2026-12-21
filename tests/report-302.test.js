import test from "node:test";
import assert from "node:assert/strict";
import { saysNoPdf, markNoPdf, noPdfRecent } from "../src/engine/pot/pdf-reference.js";
test("신고 #302·#308: 생각 글이 길어도 그 뒤의 'DUSK_NO_PDF'를 첨부 없음으로 본다", () => {
  assert.equal(saysNoPdf("<Thoughts>" + "생각 ".repeat(400) + "</Thoughts>\nDUSK_NO_PDF"), true);
  assert.equal(saysNoPdf("DUSK_NO_PDF"), true);
  assert.equal(saysNoPdf("<think>" + "a".repeat(900) + "</think>scene|저녁|집|2026"), false);
  assert.equal(saysNoPdf("I'm sorry, but no PDF file was attached."), false, "12-18 결정: 말만으로는 다시 보내지 않음");
});
test("신고 #302: 첨부를 버린 칸은 30분 동안 처음부터 글로(입력을 두 번 보내지 않게)", () => {
  assert.equal(noPdfRecent("submodel"), false); markNoPdf("submodel"); assert.equal(noPdfRecent("submodel"), true); assert.equal(noPdfRecent("memory"), false);
  globalThis.__duskNoPdfSlots.set("submodel", Date.now() - 31 * 60e3); assert.equal(noPdfRecent("submodel"), false);
});
