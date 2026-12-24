// 11-21 제보: Writer가 한 번 실패한 응답은 그 뒤 입력마다 ‘인물 위키 자동 기록 실패’가 다시 떴다(이미 알린 실패를 되풀이).
// 이제 시간이 지나면 자동으로 한 번 다시 해 보고, 그 뒤엔 조용히 기다린다(알림의 ‘다시 시도’는 그대로).
import test from "node:test";
import assert from "node:assert/strict";
import { failedAutoRecord, autoRetryDue, AUTO_RETRY_GAP } from "../src/engine/autoretry.js";

const rec = (o = {}) => ({ identity: "id1", status: "failed", at: "2026-11-21T13:00:00.000Z", ...o });
const t0 = Date.parse("2026-11-21T13:00:00.000Z");

test("같은 응답의 실패 기록 찾기(수동 재시도면 무시)", () => {
  const scope = { automation: { records: { a: rec(), b: rec({ identity: "id2", status: "completed" }) } } };
  assert.equal(failedAutoRecord(scope, "id1")?.identity, "id1");
  assert.equal(failedAutoRecord(scope, "id2"), null);
  assert.equal(failedAutoRecord(scope, "id1", { manual: true }), null);
  assert.equal(failedAutoRecord(null, "id1"), null);
});

test("자동 재시도: 실패 뒤 일정 시간이 지나면 한 번만", () => {
  assert.equal(autoRetryDue(rec(), t0 + 1000), false);              // 방금 실패 → 기다림(알림이 막 떴으니)
  assert.equal(autoRetryDue(rec(), t0 + AUTO_RETRY_GAP + 1), true);  // 시간이 지남 → 한 번 다시
  assert.equal(autoRetryDue(rec({ autoTry: 1 }), t0 + AUTO_RETRY_GAP * 10), false);   // 이미 자동으로 한 번 했음 → 조용히 기다림
  assert.equal(autoRetryDue(rec({ at: "이상한 값" }), t0), true);    // 시각을 모르면 다시 해 봄
});

// 12-06 미해결 기록: 다음 턴에 새 응답과 함께 오래된 것부터 차례로 다시 한다
import { catchUpRecords, TURN_RETRY_MAX, refusedText } from "../src/engine/autoretry.js";
test("미해결 기록 고르기: 실패만, 순서대로, 리롤·검열·횟수 초과는 빼고", () => {
  const messages = [{ chatId: "u0" }, { chatId: "a1" }, { chatId: "u2" }, { chatId: "a3" }, { chatId: "u4" }, { chatId: "a5" }, { chatId: "u6" }, { chatId: "a7" }];
  const r = (k, o) => [k, { identity: k, status: "failed", at: "2026-12-06T10:00:00.000Z", characterIndex: 0, chatIndex: 1, ...o }];
  const scope = { automation: { records: Object.fromEntries([
    r("x5", { messageIndex: 5, messageId: "a5" }),
    r("x1", { messageIndex: 1, messageId: "a1" }),
    r("x3", { messageIndex: 3, messageId: "old" }),                       // 리롤된 응답
    r("x7", { messageIndex: 7, messageId: "a7" }),                        // 이번 응답(except)
    r("ok", { messageIndex: 1, messageId: "a1", identity: "done", status: "completed" }),
    r("x1b", { messageIndex: 1, messageId: "a1", identity: "done" }),     // 이미 완료된 같은 내용
    r("ref", { messageIndex: 5, messageId: "a5", refused: true, at: "2026-12-06T11:00:00.000Z" }),
  ]) } };
  assert.deepEqual(catchUpRecords(scope, { characterIndex: 0, chatIndex: 1, messages, except: 7 }).map((x) => x.identity), ["x1", "x5"]);
  scope.automation.records.x1.turnTry = TURN_RETRY_MAX;
  assert.deepEqual(catchUpRecords(scope, { characterIndex: 0, chatIndex: 1, messages, except: 7 }).map((x) => x.identity), ["x5"]);
  assert.deepEqual(catchUpRecords(scope, { characterIndex: 0, chatIndex: 1, messages, except: 7, manual: true }).map((x) => x.identity), ["x1", "x5"]);   // 직접 다시 하기는 횟수 무시
  assert.deepEqual(catchUpRecords(scope, { characterIndex: 0, chatIndex: 2, messages }), []);   // 다른 채팅
  assert.ok(refusedText("Dusk 기록기 실패 — 모델이 기록을 거절했어요")); assert.ok(!refusedText("기록기 응답 형식 오류"));
});

test("#157: 같은 응답의 실패 기록이 여러 개면 횟수가 가장 많은 것을 집어 (1/3)에 멈추지 않는다", async () => {
  const { failedAutoRecord, catchUpRecords, TURN_RETRY_MAX } = await import("../src/engine/autoretry.js");
  const base = { identity: "s1", status: "failed", messageIndex: 1, messageId: "m1" };
  const scope = { automation: { records: { a: { ...base, at: "2026-12-11T01:00:00Z" }, b: { ...base, at: "2026-12-11T02:00:00Z", turnTry: 1 }, c: { ...base, at: "2026-12-11T03:00:00Z", turnTry: 2 } } } };
  assert.equal(failedAutoRecord(scope, "s1").turnTry, 2);
  scope.automation.records.d = { ...base, at: "2026-12-11T04:00:00Z", turnTry: TURN_RETRY_MAX };
  assert.equal(failedAutoRecord(scope, "s1").turnTry, TURN_RETRY_MAX);
  assert.equal(catchUpRecords(scope, { messages: [{}, { chatId: "m1" }] }).length, 0, "3번 채우면 더 다시 하지 않음");
});

test("직접 누른 '다시 정리'는 거절·중지된 기록도 다시 하고, 바뀌거나 사라진 답변은 세지 않는다(12-24)", () => {
  const messages = [{ chatId: "a0" }, { chatId: "a1" }, { chatId: "a2" }, { chatId: "a3" }], r = (i, errorCode, messageId = "a" + i) => [`r${i}`, { identity: `r${i}`, status: "failed", at: "2026-12-24T10:00:00.000Z", messageIndex: i, messageId, errorCode }];
  const scope = { automation: { records: Object.fromEntries([r(0, "refused"), r(1, "stopped"), r(2, "source-changed"), r(3, "timeout", "old")]) } };
  assert.deepEqual(catchUpRecords(scope, { messages, manual: true }).map((x) => x.identity), ["r0", "r1"]);
  assert.deepEqual(catchUpRecords(scope, { messages }), [], "저절로는 다시 하지 않는다");
});
