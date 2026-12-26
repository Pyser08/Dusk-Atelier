// 신고 #351: 토글로 지침을 바꿔도(그림을 본문에 넣기 ↔ 보조 모델에 맡기기) 옛 지침이 켜진 채로 남아 새로 고른 쪽이 안 먹었다
import test from "node:test";
import assert from "node:assert/strict";
import { run } from "../tools/sim/cache-pipeline.mjs";
import { settleRules, readRule, liveIn } from "../src/engine/liverules.js";
import { createAutoFit, autoFit, unitsOf, autoFitToJSON, autoFitFromJSON, AF_MARK } from "../src/engine/autofit.js";
import { dropDupDusk } from "../src/engine/gemtail.js";

const rule = (k, n = 12) => `### 그림 지침 ${k}\n` + Array.from({ length: n }, (_, i) => `- ${k} 방식 규칙 ${i}: 장면마다 ${k} 쪽 방법으로 처리한다.`).join("\n") + `\nEND-${k}`;
const TXT = { A: rule("본문"), B: rule("보조") }, NAME = { A: "그림 지침 본문", B: "그림 지침 보조" }, END = { A: "END-본문", B: "END-보조" };
// 보낸 글을 앞에서부터 읽었을 때 켜진 것으로 보이는 지침
function believed(list) {
  const on = {};
  for (const m of list) { const c = String(m.content); if (!c.startsWith(AF_MARK)) { for (const k of ["A", "B"]) if (c.includes(END[k])) on[k] = true; continue; }
    for (const s of c.split(/\n\n(?=### (?:Updated|Added|Applies again|No longer applies))/).slice(1)) { const [h, ...b] = s.split("\n"), body = b.join("\n"); for (const k of ["A", "B"]) { if (/^### Updated/.test(h) && h.includes(NAME[k])) on[k] = false; if (/^### No longer/.test(h)) { if (body.includes(NAME[k])) on[k] = false; } else if (body.includes(END[k]) || (/still above/.test(h) && body.includes(NAME[k]))) on[k] = true; } } }
  return ["A", "B"].filter((k) => on[k]).join("");
}
async function play(states, where) {
  let T = 0, updates = 0; const got = [], log = console.log; console.log = () => {};
  const edit = (r, t) => { T = t; const x = TXT[states[t - 1]]; if (!x) return r; const m = { role: "system", content: x }, u = r.findLastIndex((q) => q.role === "user"); if (where === "front") r.splice(1, 0, m); else if (where === "post") r.push(m); else r.splice(u, 0, m); return r; };
  let rows; try { rows = await run({ model: "gemini-4-pro", old: 10, turns: states.length, limit: 120000, inject: {}, risuMaxTok: 250000, mcInfo: true, replyN: 20, liftPost: true, autoFit: true, edit, onOut: (l) => { got[T - 1] = believed(l); updates = l.filter((m) => String(m.content).startsWith(AF_MARK)).length; } }); } finally { console.log = log; }
  return { got: got.map((x) => x || "-").join(""), breaks: rows.filter((r) => r.brk).length, updates };
}
for (const where of ["front", "mid", "post"]) test(`지침을 여러 번 바꿔도 모델이 아는 지침은 늘 지금 고른 하나다 (자리: ${where})`, async () => {
  const states = "AABBAAB-AAB"; const r = await play([...states], where);
  assert.equal(r.got, states); assert.equal(r.breaks, 0, "캐시는 그대로 이어진다");
});
test("토글을 건드리지 않으면 바뀌었다는 알림이 없다", async () => { const r = await play([..."AAAAAAAA"], "mid"); assert.equal(r.got, "AAAAAAAA"); assert.equal(r.updates, 0); });

const S_ = (c) => ({ role: "system", content: c }), U = (n) => ({ role: "user", content: `내 말 ${n}`, memo: "u" + n }), label = (u, n = 70) => u.split("\n")[0].slice(0, n), o = { unitsOf, label, mark: AF_MARK, title: `${AF_MARK}]` };
test("장부가 지난 자리에 다시 넣은 옛 지침은 켜진 것으로 치지 않는다: 원래 요청에 없으면 꺼졌다고 알린다", () => {
  const live = liveIn([S_(TXT.B), U(2)], unitsOf), r = settleRules([S_(TXT.A), U(1), S_(TXT.B), U(2)], live, o);
  assert.ok(live.stale(TXT.A)); assert.match(r.cell.content, /### No longer applies\n- “### 그림 지침 본문”/); assert.doesNotMatch(r.cell.content, /그림 지침 보조/);
});
test("키워드로 켜지는 로어북은 꺼졌다고 알리지 않는다", () => {
  assert.equal(settleRules([S_(TXT.A), U(1)], liveIn([U(1)], unitsOf), { ...o, skip: (u) => u === TXT.A }), null);
});
test("한 줄짜리 지침: 꺼짐 목록에 적힌 제목을 지침 글로 읽어 다시 켜진 줄 알지 않는다", () => {
  const u = "- 이 줄은 마흔 글자가 넘는 한 줄짜리 지침이라서 제목이 글 전체와 똑같습니다. 정말로 그렇습니다."; assert.ok(u.length >= 40);
  const cells = [S_(u), { role: "user", content: `${AF_MARK}]\n\n### No longer applies\n- “${u}”` }];
  assert.equal(readRule(cells, u, { mark: AF_MARK, label }).on, false); assert.equal(settleRules(cells, liveIn([U(1)], unitsOf), o), null, "이미 알렸으면 또 알리지 않는다");
});
test("메모 칸으로 옮겨져 나간 지침도 다음 턴에 꺼지면 알리고, 저장했다 불러와도 이어진다", () => {
  let S = createAutoFit(); const pre = S_("# 규칙\n" + "- 한국어로 쓴다.\n".repeat(3)), A = { role: "assistant", content: "응답 " + "본문 ".repeat(60), memo: "a1" };
  autoFit(S, [pre, U(1)], { raw: [pre, U(1)] });
  const note = { role: "user", content: `[Dusk · notes for this turn]\n${TXT.A}` };
  autoFit(S, [pre, U(1), A, note, U(2)], { raw: [pre, U(1), A, U(2), S_(TXT.A)] });
  assert.ok(S.rules.includes(TXT.A)); S = autoFitFromJSON(JSON.parse(JSON.stringify(autoFitToJSON(S)))); assert.ok(S.rules.includes(TXT.A), "저장 뒤에도 남는다");
  const l = [pre, U(1), A, note, U(2), { ...A, memo: "a2" }, U(3)], r = autoFit(S, l, { raw: [pre, U(1), A, U(2), { ...A, memo: "a2" }, U(3)] });
  assert.ok(r.messages.some((m) => m.content.startsWith(AF_MARK) && /No longer applies\n.*그림 지침 본문/.test(m.content)));
});
test("같은 긴 지침을 두 번째로 다시 켰다는 알림을 겹친 글로 보고 지우지 않는다", () => {
  const on = { role: "user", content: `${AF_MARK}]\n\n### Applies again\n${rule("본문", 40)}` }, off = { role: "user", content: `${AF_MARK}]\n\n### No longer applies\n- “### 그림 지침 본문”` }; assert.ok(on.content.length >= 1000);
  assert.equal(dropDupDusk([on, off, { ...on }, U(1)]).messages.length, 4); assert.equal(dropDupDusk([on, { ...on }, U(1)]).messages.length, 2, "바로 이어 겹친 것만 지운다");
});
