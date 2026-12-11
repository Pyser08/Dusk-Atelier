// 12-11 깊이 고정 블록(끝에서 N번째에 매 턴 같은 글)이 대화가 늘며 밀리는 자리 → 대화 맨 앞으로
import test from "node:test";
import assert from "node:assert/strict";
import { moveDrift, createDrift, driftToJSON, driftFromJSON, DRIFT_FLAP, chatHead } from "../src/data/driftstatic.js";
const S = (c) => ({ role: "system", content: c }), C = (r, n) => ({ role: r, content: `${r} ${n}`, memo: `${r[0]}${n}` });
const RULE = "#Additional Information/Rule for 봇\n규칙";
const req = (turns, depth = 3, rule = RULE) => { const l = [S("프리셋")]; for (let t = 1; t <= turns; t++) l.push(C("user", t), C("assistant", t)); l.push(C("user", turns + 1)); l.splice(l.length - depth, 0, S(rule)); return l; };
test("글은 같은데 자리가 밀리면 다음부터 대화 맨 앞으로, 저장했다 불러도 이어진다", () => {
  const D = createDrift(), first = req(3); assert.equal(moveDrift(first, D), first, "처음 본 턴은 그대로"); assert.equal(moveDrift(req(3), D)[1].content, "user 1", "같은 자리(리롤)면 그대로");
  const E = createDrift(); moveDrift(req(3), E); const out = moveDrift(req(4), E);
  assert.equal(out[1].content, RULE, "첫 대화 말 바로 앞"); assert.equal(out.filter((m) => m.content === RULE).length, 1, "한 번만");
  const F = driftFromJSON(JSON.parse(JSON.stringify(driftToJSON(E)))); assert.equal(moveDrift(req(5), F)[1].content, RULE, "새로고침 뒤에도");
});
test("대화 말·Dusk 글·마지막 대화 뒤 칸은 건드리지 않는다", () => {
  const D = createDrift(); moveDrift(req(3, 1), D); const out = moveDrift(req(4, 1), D); assert.deepEqual(out, req(4, 1), "깊이 1(내 말 바로 앞)은 장부가 맡음");
  const G = createDrift(); const dusk = (t) => req(t, 3, "[Dusk Memory]\nx"); moveDrift(dusk(3), G); assert.deepEqual(moveDrift(dusk(4), G), dusk(4));
});
test("옮긴 블록이 사라졌다 돌아오는 일이 잦으면 더 옮기지 않는다", () => {
  const D = createDrift(); let t = 3;
  for (let k = 0; k < DRIFT_FLAP + 1; k++) { moveDrift(req(t++), D); moveDrift(req(t++), D); moveDrift(req(t++, 3, "다른 글"), D); }
  assert.ok(D.flap >= DRIFT_FLAP); moveDrift(req(t++), D); const out = moveDrift(req(t++), D); assert.notEqual(out[1].content, RULE);
});
test("user·assistant 깊이 블록이 매 턴 조금씩 바뀌면 내 말 바로 앞 Dusk 칸으로 보낸다", () => {
  const D = createDrift(), mk = (t) => { const l = req(t, 3, `상태 ${t}: 호감 ${t * 3}\n규칙`); const i = l.findIndex((m) => m.content.startsWith("상태")); l[i] = { ...l[i], role: "user" }; return l; };
  moveDrift(mk(3), D); moveDrift(mk(4), D); const out = moveDrift(mk(5), D);
  assert.ok(!out.some((m) => m.content.startsWith("상태")), "제자리에 없음"); const j = out.findIndex((m) => /상태 5/.test(m.content));
  assert.equal(out[j + 1].memo, "u6", "내 말 바로 앞"); assert.equal(out[j].role, "user");
  const E = driftFromJSON(JSON.parse(JSON.stringify(driftToJSON(D)))); assert.ok(moveDrift(mk(6), E).some((m) => /^\[System · Dusk\][\s\S]*상태 6/.test(m.content) || (m.content.includes("상태 6") && m.content !== mk(6).find((x) => x.content.includes("상태 6")).content)));
});
test("표식 없는 옛 대화 말이 대화 중간에 있어도(채팅 원문과 첫머리가 같으면) 옮기지 않는다", () => {
  const old = "오래된 메시지: 그녀는 창밖을 보며 한숨을 쉬었다. 비가 그칠 기미가 없었다.";
  const mk = (t, cut) => { const l = req(t, 3); l.splice(cut, 0, { role: "assistant", content: old }); return l; };
  const D = createDrift(), heads = new Set([chatHead(old)]);
  moveDrift(mk(3, 2), D, { chatHeads: heads }); const out = moveDrift(mk(4, 4), D, { chatHeads: heads });
  const src = mk(4, 4), j = out.findIndex((m) => m.content === old); assert.deepEqual(out[j - 1], src[3], "바로 앞 대화 말이 그대로(제자리)"); assert.equal(out[1].content, RULE, "깊이 블록은 옮김");
});
