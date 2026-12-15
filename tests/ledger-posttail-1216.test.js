// 12-16 허브 깨짐 글: 최신 내 말 뒤 짧은 꼬리(프리셋 지시) — Gemini가 이어진 user 칸을 합치면 직전 요청 마지막 칸이 끝만 줄어 깨진다
import test from "node:test";
import assert from "node:assert/strict";
import { appendLedger, createLedger, tailCut, ledgerToJSON, ledgerFromJSON } from "../src/engine/appendledger.js";
import { TAIL_MARK } from "../src/engine/gemtail.js";
const S = (c) => ({ role: "system", content: c }), T = (c) => ({ role: "user", content: TAIL_MARK + c });
const U = (id, c) => ({ role: "user", content: c, memo: id }), A = (id, c) => ({ role: "assistant", content: c, memo: id });
const TAIL = "(Describe the story from third person deep POV.)\n\nAlright. Go ahead.";
const req = (n) => { const h = []; for (let i = 1; i < n; i++) h.push(U(`u${i}`, `말${i} `.repeat(20)), A(`a${i}`, `응답${i} `.repeat(80)));
  return [S("메인 ".repeat(300)), ...h, ...[T(`[Dusk Memory]\n- 기억 ${n}`)], U(`u${n}`, `말${n} `.repeat(20)), { role: "user", content: TAIL }]; };
// Gemini처럼 이어진 같은 역할 칸을 합친 뒤, 직전 요청 전체가 이번 요청의 앞부분인지(봐주는 끝 없이)
const merge = (l) => l.reduce((o, m) => { const r = m.role === "assistant" ? "model" : m.role; if (o.length && o.at(-1).r === r) o.at(-1).t += "\n\n" + m.content; else o.push({ r, t: m.content }); return o; }, []);
const strictHit = (a, b) => { const A1 = merge(a), B1 = merge(b); const k = A1.length - 1; return A1.slice(0, k).every((x, i) => x.r === B1[i]?.r && x.t === B1[i].t) && B1[k]?.r === A1[k].r && B1[k].t.startsWith(A1[k].t); };
const run = (postAll) => { const L = createLedger(); L.postAll = postAll; let prev = null, hit = 0; for (let n = 3; n <= 12; n++) { const out = appendLedger(req(n), L).messages; if (prev && strictHit(prev, out)) hit++; prev = out; } return hit; };

test("작은 꼬리: 배우기 전엔 매 턴 깨지고, 배운 뒤(postAll)엔 이어진다", () => {
  assert.equal(run(false), 0); assert.equal(run(true), 9);
});
test("tailCut: 마지막 칸 끝만 줄고 바로 응답 칸이면 줄어든 글자 수", () => {
  assert.equal(tailCut({ was: "⟦대화 9번째(user) · 3571자⟧\n\n(Describe…)", now: "⟦대화 9번째(user) · 3356자⟧\n\n⟦대화 10번째(model) · 1991자⟧\n## Response" }), 215);
  assert.equal(tailCut({ was: "⟦대화 9번째(user) · 3571자⟧\nA", now: "⟦대화 9번째(user) · 3356자⟧\nB 다른 글" }), 0, "중간이 바뀜");
  assert.equal(tailCut({ was: "⟦대화 9번째(user) · 3356자⟧\n", now: "⟦대화 9번째(user) · 3571자⟧\n\n⟦대화 10번째(model) · 1자⟧" }), 0, "늘어남");
  assert.equal(tailCut({ was: "⟦대화 9번째(user) · 9000자⟧\n", now: "⟦대화 9번째(user) · 3000자⟧\n\n⟦대화 10번째(model) · 1자⟧" }), 0, "너무 큼");
  assert.equal(tailCut(null), 0);
});
test("postAll은 저장·복원된다", () => { const L = createLedger(); L.postAll = true; assert.equal(ledgerFromJSON(JSON.parse(JSON.stringify(ledgerToJSON(L)))).postAll, true); });

// 끝 assistant 프리필: 다음 턴엔 그 자리에 실제 답이 온다
const PRE = "No harms detected. I will proceed with drafting a response.";
const reqP = (n) => { const h = []; for (let i = 1; i < n; i++) h.push(U(`u${i}`, `말${i} `.repeat(20)), A(`a${i}`, `응답${i} `.repeat(80)));
  return [S("메인 ".repeat(300)), ...h, T(`[Dusk Memory]\n- 기억 ${n}`), U(`u${n}`, `말${n} `.repeat(20)), { role: "user", content: TAIL }, { role: "assistant", content: PRE }]; };
// 직전 요청 끝 프리필 뒤에 실제 답이 이어 붙는 모양(같은 model 칸)이면 이어진 것으로 본다
const runP = (postAll) => { const L = createLedger(); L.postAll = postAll; let prev = null, hit = 0; for (let n = 3; n <= 12; n++) { const out = appendLedger(reqP(n), L).messages; if (prev && strictHit(prev, out)) hit++; prev = out; } return hit; };
test("끝 프리필: 배운 뒤엔 지난 턴 프리필을 그 답 앞에 다시 넣어 이어진다", () => { assert.equal(runP(false), 0); assert.equal(runP(true), 9); });
test("lastSegBreak: 마지막 칸이 바뀐 때만", async () => {
  const { lastSegBreak } = await import("../src/engine/appendledger.js");
  const P = (...t) => ({ segs: t.map((x, i) => ({ k: `c${i}`, t: x })) });
  assert.equal(lastSegBreak(P("a", "b", "프리필"), P("a", "b", "진짜 답", "말")), 3);
  assert.equal(lastSegBreak(P("a", "b", "말"), P("a", "b", "말\n\n더", "답")), 0, "이어 붙음");
  assert.equal(lastSegBreak(P("a", "b", "c"), P("a", "X", "c")), 0, "중간에서 깨짐");
});

// 후보: 배운 직후 턴도 이어진다(깨지는 턴 2 → 1)
test("후보 기억: 배운 다음 턴부터 바로 이어진다", async () => {
  const { learnPostAll } = await import("../src/engine/appendledger.js");
  for (const mk of [req, reqP]) {
    const L = createLedger(); const outs = []; for (let n = 3; n <= 8; n++) { outs.push(appendLedger(mk(n), L).messages); if (n === 5) assert.ok(learnPostAll(L)); }
    // n=5 응답 뒤 배움 → n=6 요청이 n=5 요청을 품어야 한다
    assert.ok(strictHit(outs[2], outs[3]), "배운 직후 턴"); assert.ok(strictHit(outs[3], outs[4]));
    assert.ok(!strictHit(outs[1], outs[2]), "배우기 전 턴은 깨짐(그대로)");
  }
});
test("후보는 저장·복원된다", () => { const L = createLedger(); appendLedger(req(4), L); const J = ledgerFromJSON(JSON.parse(JSON.stringify(ledgerToJSON(L)))); assert.ok(J.postCand?.[1]?.length >= 1); });
