import test from "node:test";
import assert from "node:assert/strict";
import { parseFixes, stripFixes, applyFix } from "../src/engine/runeask.js";
import { editCycleDay } from "../src/engine/pregedit.js";
test("12-07 루네 기억 고치기: 조각 수정·삭제·주기 줄을 읽고 폴더에 반영한다", () => {
  const a = "네, 고칠게요. [조각수정:1|리나: 도서관에서 화해함] [조각삭제:2] [주기:리나|3|28] [표정:smile]";
  const fx = parseFixes(a); assert.equal(fx.length, 3); assert.ok(!stripFixes(a).includes("조각"));
  const f = { people: { a: { name: "리나", records: [{ id: "r1", act: "싸움" }] } }, scenes: [{ id: "s1", sum: "x" }], bonds: [], wiki: { documents: { d: { id: "d", title: "리나", sections: [{ id: "w1", heading: "말투", body: "존댓말" }] } } } };
  assert.ok(applyFix(f, { kind: "기록", id: "r1" }, fx[0])); assert.equal(f.people.a.records[0].act, "도서관에서 화해함");
  assert.ok(applyFix(f, { kind: "장면", id: "s1" }, fx[1])); assert.equal(f.scenes.length, 0);
  assert.ok(applyFix(f, { kind: "위키", id: "w1" }, { kind: "edit", text: "반말" })); assert.equal(f.wiki.documents.d.sections[0].body, "반말");
  assert.equal(applyFix(f, { kind: "기록", id: "none" }, fx[0]), false);
});
test("신고 #122: 주기 직접 고치기 — 이야기 날짜가 그 날째가 되게 시작일을 맞춘다, 임신 중·날짜 없음은 안 바꿈", () => {
  const s = editCycleDay({ length: 28, start: "2026-01-01", date: "2026-01-10", conception: "" }, { day: 15, length: 30 });
  assert.deepEqual([s.length, s.start], [30, "2025-12-27"]);
  assert.equal(editCycleDay({ length: 28, start: "", date: "", conception: "" }, { day: 3 }), null);
  assert.equal(editCycleDay({ length: 28, start: "2026-01-01", date: "2026-01-10", conception: "2026-01-05" }, { day: 3 }), null);
});
