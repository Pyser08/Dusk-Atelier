import test from "node:test";
import assert from "node:assert/strict";
import { judgeAutoResult } from "../src/data/retrytoast.js";

const doc = (title, metrics = []) => ({ type: "Character", title, metrics });
test("실패는 알리되 곧 자동 재시도하는 중이면 조용히", () => {
  assert.ok(judgeAutoResult({ phase: "failed", message: "형식 오류" }));
  assert.equal(judgeAutoResult({ phase: "failed", message: "형식 오류 · 자동 재시도 1/2" }), null);
  assert.equal(judgeAutoResult({ phase: "failed", message: "대상 답변이 리롤되거나 삭제되어" }), null);
  assert.equal(judgeAutoResult({ phase: "failed", message: "형식 오류 · 미해결로 두고 다음 턴에 함께 다시 정리해요 (1/3)" }), null);
});
test("완료 후 문서가 없거나 수치 빈 인물이 둘 이상이면 알림", () => {
  assert.ok(judgeAutoResult({ phase: "completed", scope: { documents: {} } }));
  assert.ok(judgeAutoResult({ phase: "completed", scope: { documents: { a: doc("가"), b: doc("나"), c: doc("다", [1]) } } }));
  assert.equal(judgeAutoResult({ phase: "completed", scope: { documents: { a: doc("가"), c: doc("다", [1]) } } }), null);
});
test("위키 충돌(수동 확인 필요)은 전용 안내이고 '다시 시도'를 숨긴다", () => {
  const v = judgeAutoResult({ phase: "manual", message: "수동 확인 필요 · 이전 자동 변경 이후 같은 문서가 수정되어 안전하게 되돌릴 수 없습니다." });
  assert.equal(v.kind, "conflict"); assert.equal(v.retry, false); assert.match(v.text, /직접 고쳐서/); assert.doesNotMatch(v.text, /실패/);
  const m = judgeAutoResult({ phase: "manual", message: "이전 자동 기록이 정리된 범위입니다. 중복 반영을 막기 위해 자동 갱신하지 않았습니다." });
  assert.equal(m.kind, "manual"); assert.equal(m.retry, false);
  assert.equal(judgeAutoResult({ phase: "failed", message: "형식 오류" }).retry, true, "일반 실패는 다시 시도 버튼을 둔다");
});

test("#155 변화 없음·이미 반영된 RP는 '인물 문서 없음' 실패로 보지 않는다", async () => {
  const { judgeAutoResult } = await import("../src/data/retrytoast.js");
  const scope = { documents: {} };
  assert.equal(judgeAutoResult({ phase: "completed", message: "이번 RP에서 새로 반영할 인물관계 변화가 없었습니다 · 관계 Writer 1개 묶음", scope }), null);
  assert.equal(judgeAutoResult({ phase: "completed", message: "이미 반영된 RP", scope }), null);
  assert.equal(judgeAutoResult({ phase: "completed", message: "최근 확정 RP의 인물정보를 자동 반영했습니다", scope })?.kind, "empty");
});

test("신고 #339·#344: 호감도 숫자 기록이 꺼져 있으면 수치가 비어 있어도 알리지 않는다", async () => {
  const { affinityNumbers } = await import("../src/data/memoryturn.js"), S = (affinity) => ({ snapshot: () => ({ features: { affinity } }) });
  assert.equal(affinityNumbers(S({ enabled: true, numbers: true })), true); assert.equal(affinityNumbers(S({ enabled: true, numbers: false })), false); assert.equal(affinityNumbers(S({ enabled: false, numbers: true })), false);
  const scope = { documents: { a: { type: "Character", title: "가", metrics: [] }, b: { type: "Character", title: "나", metrics: [] } } };
  assert.equal(judgeAutoResult({ phase: "completed", scope, metrics: false }), null);
  assert.equal(judgeAutoResult({ phase: "completed", scope, metrics: true })?.kind, "nometric");
  assert.equal(judgeAutoResult({ phase: "completed", scope: { documents: {} }, metrics: false })?.kind, "empty", "문서가 없는 것은 그대로 알린다");
});

test("신고 #370: 완료 알림은 화면의 빈 사본 대신 이번 작업에서 저장한 위키를 판정한다", async () => {
  const { AutoWikiController } = await import("../src/data/pot/auto-wiki.js");
  const displayed = { documents: {} };
  const saved = { documents: { one: { type: "Character", title: "하나" } } };
  const status = { phase: "completed", message: "최근 확정 RP의 인물정보를 자동 반영했습니다 · 관계 Writer 1개 묶음" };
  assert.equal(judgeAutoResult({ ...status, scope: displayed })?.kind, "empty");
  let notice;
  AutoWikiController.prototype.emit.call({
    status: () => status,
    listeners: new Set([(st, completion) => {
      notice = judgeAutoResult({ ...st, scope: completion?.scope ?? displayed });
    }]),
  }, { scope: saved, attempt: "attempt-1" });
  assert.equal(notice, null);
});
