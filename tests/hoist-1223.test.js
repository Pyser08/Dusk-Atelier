// 12-23 system 칸을 맨 앞으로 모으는 연결 알아내기 · 먼저 모아서 맞추기
import test from "node:test";
import assert from "node:assert/strict";
import { midSystems, judgeHoist, hoistNow } from "../src/engine/hoist.js";
const long = (t) => `${t} 지침은 이렇게 길게 적혀 있어서 첫머리만 봐도 어느 칸인지 가릴 수 있다. `.repeat(3);
const A = { role: "system", content: long("앞쪽") }, M = { role: "system", content: long("가운데") }, N = { role: "system", content: long("뒤쪽") };
const u = (t) => ({ role: "user", content: t }), a = (t) => ({ role: "assistant", content: t });
const body = (sys, chat) => ({ segs: [...sys.map((t) => ({ k: "시스템 글", t })), ...chat.map((t) => ({ k: "대화", t }))] });
test("맨 앞 묶음 뒤의 system 칸만 고르고, 짧은 칸과 앞에 이미 있는 글은 뺀다", () => {
  assert.equal(midSystems([A, u("안녕"), M, a("응"), N]).length, 2);
  assert.deepEqual(midSystems([A, u("안녕"), { role: "system", content: "짧음" }, { ...A }]), []);
  assert.deepEqual(midSystems([A, M]), []); assert.deepEqual(midSystems(null), []);
});
test("나간 본문에서 모두 시스템 글로 갔을 때만 모으는 연결로 본다", () => {
  const h = midSystems([A, u("안녕"), M, a("응"), N]);
  assert.equal(judgeHoist(body([A.content, M.content, N.content], ["안녕", "응"]), h), true);
  assert.equal(judgeHoist(body([A.content], ["안녕", M.content, "응", N.content]), h), false);
  assert.equal(judgeHoist(body([A.content, M.content], ["안녕", "응", N.content]), h), false, "하나라도 대화 속에 남으면 아님");
  assert.equal(judgeHoist(body([A.content], ["안녕"]), h), null, "어디에도 없으면 모름");
  assert.equal(judgeHoist(body([A.content], ["안녕"]), []), null); assert.equal(judgeHoist(null, h), null);
});
test("자동 맞춤이 대화 쪽에도 같은 글을 적어 둬도 판정이 뒤집히지 않는다", () => {
  const h = midSystems([A, u("안녕"), M]); assert.equal(judgeHoist(body([A.content, M.content], ["안녕", M.content]), h), true);
});
test("모으기: 순서와 글은 그대로, 그림·캐시 표시가 있는 칸은 옮기지 않는다", () => {
  const pic = { ...N, multimodals: [{ type: "image" }] }, list = [A, u("1"), M, a("2"), pic, u("3"), N], out = hoistNow(list);
  assert.deepEqual(out, [A, M, N, u("1"), a("2"), pic, u("3")]); assert.equal(out.length, list.length); assert.deepEqual(hoistNow(out), out, "두 번 해도 같다");
  const plain = [A, u("1"), a("2")]; assert.equal(hoistNow(plain), plain); assert.deepEqual(hoistNow([A]), [A]);
});
