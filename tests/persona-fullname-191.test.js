// 12-15 신고 #191·#201: 페르소나 '준'의 풀네임 '카구야 준'을 별칭으로 — 위키가 두 인물로 갈라지지 않게
import test from "node:test";
import assert from "node:assert/strict";
import { normalizeUserActor } from "../src/engine/pot/user-identity.js";
const al = (title, description) => normalizeUserActor({ title, description }).aliases;
test("이름 칸이나 두 번 넘게 나온 '성 이름'은 별칭, 한 번 스친 말·조사는 아님", () => {
  assert.deepEqual(al("준", "이름: 카구야 준\n나이: 20"), ["카구야 준"]);
  assert.deepEqual(al("준", "카구야 준은 학생이다. 사람들은 카구야 준을 무서워한다."), ["카구야 준"]);
  assert.deepEqual(al("준", "준은 학생이다. 준은 조용하다. 오늘 준 선물."), []);
  assert.ok(al("Jade", "Name: Jade Kim").includes("Jade Kim"));
  assert.deepEqual(al("카구야 준", "이름: 카구야 준"), [], "이미 풀네임이면 그대로");
});
