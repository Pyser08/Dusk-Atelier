// 12-16 캐시 사용자 쪽 원인 시험(배포 전): 깨짐 기록에서 뽑은 모양을 흉내 낸다
import test from "node:test";
import assert from "node:assert/strict";
import { digitsOnly, keepSent } from "../src/engine/keepsent.js";

test("B: 숫자만 바뀐 지난 메시지는 보낸 글 그대로", () => {
  assert.equal(digitsOnly("호감도: 10 | 시간 21:05", "호감도: 12 | 시간 21:06"), true);
  assert.equal(digitsOnly("나이 20살", "나이 스무살"), false);
  assert.equal(digitsOnly("a1 b2 c3 d4 e5", "a9 b9 c9 d9 e9"), false);   // 너무 많이 바뀜 = 다른 글
  assert.equal(digitsOnly("1", "1"), false);
  const sent = new Map([["m1", "[상태] HP 80/100 · 3일째"]]);
  const r = keepSent([{ role: "assistant", memo: "m1", content: "[상태] HP 75/100 · 4일째" }, { role: "user", memo: "m2", content: "안녕" }], sent);
  assert.equal(r.kept, 1); assert.equal(r.messages[0].content, "[상태] HP 80/100 · 3일째");
  assert.equal(keepSent([{ role: "assistant", memo: "m1", content: "[상태] HP 75/100 · 4일째" }], sent, { digits: false }).kept, 0);
});
