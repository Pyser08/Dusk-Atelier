// 2단계(줄 형식)가 적은 속성이 저장 직전에 버려지던 버그(v1.9.1~): fromStage2는 배열, validateTrust는 객체만 받았다
import test from "node:test";
import assert from "node:assert/strict";
import { fromStage2, parseLines } from "../src/engine/memorylines.js";
import { analyzeStaged } from "../src/engine/memoryprompt.js";
import { applyAnalysis, knownPeople } from "../src/engine/memoryapply.js";
import { buildBlock } from "../src/engine/memoryinject.js";
import { currentAttrs, momentsOf } from "../src/engine/memoryhuman.js";
import { currentState, injectable } from "../src/engine/memorytrust.js";
import { pruneRecords } from "../src/engine/memorygrade.js";
import { undigested } from "../src/engine/memorydigest.js";

const folder = () => ({ people: {}, scenes: [], rels: [], emo: {}, open: [], cursor: { at: 0 } });
let n = 0;
async function turn(f, at, s2, act = "산에 다녀왔다고 말했다") {
  const call = async (m) => (/focus character/.test(String(m[0].content)) ? s2 : `scene|민지가 이야기를 나눴다|집|2023-05-0${at}|no\nwho|민지|${act}|2|`);
  const res = await analyzeStaged(call, { bot: "봇", known: [], newest: { index: at, text: "민지는 산에 다녀왔다고 말했다. 민지는 요즘 그림도 그린다고 했다. 민지는 웃었다. 이야기가 길게 이어졌다. " + "가나다라마바사 ".repeat(40) }, recent: [] }, {});
  applyAnalysis(f, res, { at, mid: `m${at}`, h: `h${++n}` }, { ignore: [], cool: false });
  return f.people[Object.keys(f.people).find((k) => /민지/.test(k))];
}
const live = (p) => p.records.filter((r) => r.side && r.valid !== false).map((r) => `${r.attr.k}:${r.attr.v}`);

test("2단계가 적은 속성이 따로 저장되고, 행동 기록에는 붙지 않는다", async () => {
  const p = await turn(folder(), 1, "attr|pref|취미|하이킹|\nattr|job|직업|간호사|");
  assert.deepEqual(live(p), ["취미:하이킹", "직업:간호사"]);
  const act = p.records.find((r) => !r.side); assert.match(act.act, /산에/); assert.equal(act.attr, undefined);
  assert.deepEqual(currentAttrs(p).map((a) => a.v), ["하이킹", "간호사"]);
});
test("여럿일 수 있는 속성(취미)은 쌓이고, 하나만 참인 속성(직업)은 바뀐다. 행동 기록은 하나도 사라지지 않는다", async () => {
  const f = folder(); await turn(f, 1, "attr|pref|취미|하이킹|\nattr|job|직업|간호사|지금"); const p = await turn(f, 2, "attr|pref|취미|그림|\nattr|job|직업|의사|이직함", "그림을 시작했다고 말했다");
  assert.deepEqual(live(p), ["취미:하이킹", "취미:그림", "직업:의사"]);
  assert.deepEqual(currentAttrs(p).map((a) => a.v).sort(), ["그림", "의사", "하이킹"].sort());
  assert.equal(p.records.filter((r) => !r.side && r.valid !== false).length, 2);
});
test("이름이 또렷한 취향은 새 값으로 바뀐다, 같은 값은 또 쌓지 않는다", async () => {
  const f = folder(); await turn(f, 1, "attr|pref|매운 음식|좋아함|"); await turn(f, 2, "attr|pref|매운 음식|싫어함|", "매운 음식이 싫어졌다고 했다"); const p = await turn(f, 3, "attr|pref|매운 음식|싫어함|", "라면을 거절했다");
  assert.deepEqual(live(p), ["매운 음식:싫어함"]);
});
test("2단계의 status는 받지 않는다(사망·부상 같은 지금 상태를 덮지 않게)", async () => {
  const p = await turn(folder(), 1, "attr|status|식단|탄산수로 바꿔 보기로 함|");
  assert.equal(p.records.some((r) => r.side), false); assert.equal(currentState(p), null);
});
test("속성 기록은 블록·요약·마지막 행동에 섞이지 않고, 다음 분석의 입력에는 들어간다", async () => {
  const f = folder(); const p = await turn(f, 1, "attr|pref|취미|하이킹|");
  const side = p.records.find((r) => r.side); assert.equal(injectable(side), false); assert.equal(undigested(p).some((r) => r.side), false);
  assert.doesNotMatch(buildBlock(f, { messageCount: 60, recentText: "민지 하이킹" }).text, /취미: 하이킹/);
  assert.equal((momentsOf(p, 60) ?? []).some((m) => /취미/.test(JSON.stringify(m))), false);
  const k = knownPeople(f).find((x) => /민지/.test(x.name)); assert.match(k.last, /산에/); assert.deepEqual(k.attrs.map((a) => a.v), ["하이킹"]);
});
test("속성 기록은 행동 기록의 자리(상한)를 빼앗지 않고, 따로 60개까지만 남는다", () => {
  const r = (i, o = {}) => ({ id: `r${i}`, g: "D", act: `a${i}`, ...o });
  const recs = [...Array.from({ length: 10 }, (_, i) => r(i)), ...Array.from({ length: 70 }, (_, i) => r(100 + i, { side: true }))];
  const out = pruneRecords(recs, 10);
  assert.equal(out.filter((x) => !x.side).length, 10); assert.equal(out.filter((x) => x.side).length, 60); assert.equal(out.at(-1).id, "r169");
});
test("fromStage2: 속성은 attrs로 따로 나오고 entry에는 없다", () => {
  const g = fromStage2(parseLines("trust|f|H\nattr|job|직업|형사|"), "민지", {});
  assert.equal(g.entry.attr, undefined); assert.equal(g.attrs[0].k, "직업");
});
test("속성을 바꾼 응답이 사라지면(다시 생성·삭제) 예전 값이 돌아온다", async () => {
  const { reconcile } = await import("../src/engine/memoryreconcile.js");
  const { messageIdentity } = await import("../src/engine/chattext.js");
  const msgs = [{ role: "char", data: "첫 응답 내용이에요 간호사" , chatId: "c1" }, { role: "char", data: "둘째 응답 내용이에요 의사", chatId: "c2" }];
  const f = folder(), id = (i) => ({ at: i, mid: msgs[i].chatId, h: messageIdentity(msgs[i]) });
  const put = async (i, v) => { const call = async (m) => (/focus character/.test(String(m[0].content)) ? `attr|job|직업|${v}|` : `scene|장면|집||no\nwho|민지|${v} 이야기를 했다|2|`); const r = await analyzeStaged(call, { bot: "봇", known: [], newest: { index: i, text: "민지는 이야기를 했다. ".repeat(30) }, recent: [] }, {}); applyAnalysis(f, r, id(i), { ignore: [], cool: false, now: 1000 + i }); };
  await put(0, "간호사"); await put(1, "의사");
  const p = Object.values(f.people)[0]; assert.deepEqual(live(p), ["직업:의사"]);
  reconcile(f, [msgs[0]]);
  assert.deepEqual(p.records.filter((r) => r.side && !r.orphan && r.valid !== false).map((r) => r.attr.v), ["간호사"]);
  reconcile(f, msgs);   // 되돌아오면 다시 새 값
  assert.deepEqual(p.records.filter((r) => r.side && !r.orphan && r.valid !== false).map((r) => r.attr.v), ["의사"]);
});
