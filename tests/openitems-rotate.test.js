// 홈 '안 풀린 이야기'가 계속 쌓이던 제보(12-22): 열린 항목이 24개를 넘으면 오래된 것은 분석에 안 보여 영영 안 닫혔다
import { test } from "node:test";
import assert from "node:assert/strict";
import { openForPrompt } from "../src/engine/memoryplus.js";
import { castCount } from "../src/engine/memoryusage.js";

const folder = (n) => ({ open: Array.from({ length: n }, (_, i) => ({ id: `o${i}`, kind: "promise", text: `약속${i} 번호`, closed: false })) });
const ids = (l) => l.map((x) => x.id);

test("24개 이하면 전부, 넘어도 보내는 수는 24개 그대로이고 최근 16개는 늘 들어간다", () => {
  assert.equal(openForPrompt(folder(24), 24, { text: "x", turn: 1 }).length, 24);
  const got = ids(openForPrompt(folder(60), 24, { text: "", turn: 7 }));
  assert.equal(got.length, 24); assert.equal(new Set(got).size, 24);
  for (let i = 44; i < 60; i++) assert.ok(got.includes(`o${i}`));
});
test("이번 응답과 말이 겹치는 오래된 항목이 먼저 들어간다", () => {
  const f = folder(60); f.open[3].text = "하경이 등대 열쇠를 돌려주기로 했다";
  for (let turn = 0; turn < 30; turn++) assert.ok(ids(openForPrompt(f, 24, { text: "하경은 등대로 올라와 낡은 열쇠를 내밀었다.", turn })).includes("o3"));
});
test("턴이 지나면 오래된 항목도 모두 한 번은 보인다(짝수 턴만 지나도)", () => {
  const seen = new Set();
  for (let turn = 1; turn < 121; turn += 2) for (const id of ids(openForPrompt(folder(60), 24, { text: "", turn }))) seen.add(id);
  assert.equal(seen.size, 60);
});
test("인물 수는 나·기록 없는 인물·고아를 빼고 센다(12명에서 멈추지 않는다)", () => {
  const people = Object.fromEntries(Array.from({ length: 15 }, (_, i) => [`p${i}`, { name: `인물${i}`, records: [{ id: i }] }]));
  assert.equal(castCount({ people: { ...people, me: { name: "{{user}}", records: [{ id: 1 }] }, none: { name: "빈", records: [] }, gone: { name: "옛", orphan: true, records: [{ id: 2 }] } } }), 15);
});
