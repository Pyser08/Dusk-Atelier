// 12-27 사용자 제보: 기억 요약을 시키니 비중 높은 등장인물이 {{user}}로 나왔다
import test from "node:test";
import assert from "node:assert/strict";
import { searchMemory, askMessages, castCounts, wantsWhole, applyFix, wikiDigest, mentionedDocs } from "../src/engine/runeask.js";
import { nameUser, tagUser } from "../src/engine/usertext.js";

const recs = (n, k, act) => Array.from({ length: n }, (_, i) => ({ id: `${k}${i}`, at: i, act: act(i), g: "C" }));
const F = () => ({
  people: { "{{user}}": { name: "{{user}}", records: recs(30, "u", (i) => `${i}번째 문을 열었다`) }, 리나: { name: "리나", records: recs(20, "r", () => "{{user}}에게 우산을 건넸다") }, 카이: { name: "카이", records: [...recs(5, "k", () => "길을 안내했다"), { id: "kx", at: 9, act: "없어진 기록", orphan: true }] } },
  scenes: Array.from({ length: 100 }, (_, i) => ({ id: `s${i}`, at: i * 2, sum: `${i}장. {{user}}와 리나가 걸었다` })), bonds: [{ id: "b1", a: "{{user}}", b: "리나", moment: "첫 우산" }],
  wiki: { documents: { d: { id: "d", type: "Character", title: "리나", aliases: [], sections: [{ id: "x", heading: "관계", body: "{{user}}를 믿는다" }] }, m: { id: "m", type: "Character", title: "{{user}}", aliases: [], sections: [{ id: "y", heading: "개요", body: "학생" }] } } },
});
const Q = "지금까지의 기억을 요약해 줘. 비중 높은 등장인물도 알려 줘";

test("요약을 시키면 {{user}} 대신 내 이름으로 넘기고, 내가 맡은 인물이라고 알려 준다", () => {
  for (const user of ["서준", ""]) {
    const f = F(), hits = searchMemory(f, Q, { user: user || "플레이어" }), m = askMessages({ question: Q, hits, people: ["{{user}}", "리나", "카이"], wiki: wikiDigest(f, mentionedDocs(f, "모두 알려 줘")), user, cast: castCounts(f, { user }) });
    assert.doesNotMatch(JSON.stringify(m), /\{\{user\}\}/i); assert.match(m[0].content, new RegExp(`사용자가 맡은 인물: ${user || "플레이어"}`)); assert.match(m[0].content, /등장인물: 리나, 카이\n/); assert.match(m[0].content, /인물별 기록 수\(비중 참고\): 리나 20, 카이 5/);
  }
});
test("요약은 처음부터 끝까지 고르게 고른 장면을 순서대로 준다", () => {
  const at = searchMemory(F(), Q, { user: "서준" }).filter((x) => x.kind === "장면").map((x) => x.at);
  assert.equal(at[0], 0); assert.equal(at.at(-1), 198); assert.ok(at.length >= 14 && at.length <= 20); assert.deepEqual(at, [...at].sort((a, b) => a - b)); assert.ok(Math.max(...at.slice(1).map((v, i) => v - at[i])) <= 16);
  assert.ok(!wantsWhole("리나랑 처음 싸운 게 언제야?")); assert.ok(searchMemory(F(), "우산 누가 줬어?", { user: "서준" }).every((x) => /우산/.test(x.text)));
});
test("내 이름으로 물어도 {{user}}로 적힌 기록을 찾는다", () => { assert.ok(searchMemory(F(), "서준이 문을 언제 열었지", { user: "서준" }).some((x) => x.id.startsWith("u"))); assert.equal(mentionedDocs(F(), "서준은 어떤 사람이야", { user: "서준" })[0].id, "m"); });
test("애드온이 쓰는 찾기(user 없음)는 예전처럼 원문을 준다", () => { assert.ok(searchMemory(F(), "우산").every((x) => !/플레이어/.test(x.text))); assert.match(searchMemory(F(), "우산")[0].text, /\{\{user\}\}/); });
test("루네가 이름으로 고쳐 쓴 글은 {{user}}로 되돌려 저장한다", () => {
  const f = F(); assert.ok(applyFix(f, { kind: "기록", id: "r0" }, { kind: "edit", text: "리나: 서준에게 우산을 돌려받았다" }, { user: "서준" })); assert.equal(f.people["리나"].records[0].act, "{{user}}에게 우산을 돌려받았다");
  assert.ok(applyFix(f, { kind: "장면", id: "s0" }, { kind: "edit", text: "서준과 리나가 화해했다" }, { user: "서준" })); assert.equal(nameUser(f.scenes[0].sum, "서준"), "서준과 리나가 화해했다"); assert.equal(nameUser(f.scenes[0].sum, "지호"), "지호와 리나가 화해했다");
  assert.ok(applyFix(f, { kind: "기록", id: "k0" }, { kind: "edit", text: "서준이라는 이름을 들었다" }, { user: "서준" })); assert.equal(f.people["카이"].records[0].act, "서준이라는 이름을 들었다", "원래 {{user}}가 없던 글은 그대로");
  assert.equal(tagUser("하나만 골라 하나에게 줬다", "하나"), "하나만 골라 {{user}}에게 줬다");
});
