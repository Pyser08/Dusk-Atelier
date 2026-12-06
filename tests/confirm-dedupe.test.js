// 12-06 신고: 새 턴을 취소하고(기록은 끝까지) 다시 돌리면 직전 응답 기록이 또 시작됐다.
// 기록 상태는 위키 기록부(automation.records)에 응답 id+본문 해시로 남으므로, 같은 열쇠의 완료 기록이 있으면 다시 맡기지 않는다.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { sourceIdentity, doneRecordFor } from "../src/engine/autoretry.js";
import { messageText } from "../src/data/pot/chat-source.js";

test("sourceIdentity는 리수폿 자동 기록 identity와 같은 값", async () => {
  const m = { role: "char", chatId: "abc-1", data: "안녕하세요. 오늘은 비가 와요." };
  const want = "source_" + createHash("sha256").update(`abc-1\n${messageText(m)}`).digest("hex");
  assert.equal(await sourceIdentity(m, 4, messageText(m)), want);
  const noId = { role: "char", data: "x" };
  assert.equal(await sourceIdentity(noId, 7, "x"), "source_" + createHash("sha256").update("index:7\nx").digest("hex"));
});

test("doneRecordFor는 완료 기록만 찾는다", async () => {
  const id = await sourceIdentity({ chatId: "a" }, 0, "t");
  const scope = (status) => ({ automation: { records: { r1: { identity: id, status } } } });
  assert.ok(doneRecordFor(scope("completed"), id));
  assert.equal(doneRecordFor(scope("failed"), id), null);
  assert.equal(doneRecordFor(scope("pending"), id), null);
  assert.equal(doneRecordFor(null, id), null);
  assert.equal(doneRecordFor(scope("completed"), await sourceIdentity({ chatId: "a" }, 0, "바뀐 본문")), null);
});
