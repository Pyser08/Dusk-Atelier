// 12-12 신고 #156·#158·#162: '내 말 → 짧은 assistant 프리필 → 큰 지침 user 칸'으로 끝나는 프리셋 + Gemini 4.
// 다음 턴엔 프리필 자리에 실제 답이 와서 직전 요청의 끝(프리필·뒤 지침)이 매 턴 어긋났다 → 바뀌는 묶음은 그 말 뒤에 역할·글자 그대로 다시 넣는다
import test from "node:test";
import assert from "node:assert/strict";
import { run } from "../tools/sim/cache-pipeline.mjs";

const quiet = async (sc) => { const L = console.log; console.log = () => {}; try { return await run(sc); } finally { console.log = L; } };
const base = { model: "gemini-4-hydrogen", turns: 8, prefill: true, afterPrefillRole: "user" };

test("프리필 뒤 매 턴 바뀌는 큰 지침: 둘째 턴부터 Gemini 4 캐시가 이어진다", async () => {
  const r = await quiet({ ...base, afterPrefill: (t) => `출력 지침 · 상태 ${t * 37 % 100}\n` + "규칙 ".repeat(2500) });
  assert.deepEqual(r.filter((x) => x.g4miss).map((x) => x.turn), [], "끝이 어긋난 턴이 없어야");
  assert.ok(!r.endModel, "요청이 assistant로 끝나면 안 됨");
  assert.ok(!r.orderBad, "대화 순서 그대로");
});

test("프리필 뒤 고정 지침: 예전처럼 대화 앞으로 옮기고, 같은 지침을 대화 기록에 쌓지 않는다", async () => {
  const fixd = () => "출력 지침 고정\n" + "규칙 ".repeat(2500);
  const r = await quiet({ ...base, afterPrefill: fixd, turns: 10 });
  assert.ok(!r.endModel);
  // 대화 기록에 고정 지침 사본이 쌓이면 입력이 턴마다 지침 크기만큼 불어난다
  const grow = r.sentArr.at(-1) - r.sentArr.at(-2);
  assert.ok(grow < 3000, `턴당 증가 ${grow}토큰`);
});
