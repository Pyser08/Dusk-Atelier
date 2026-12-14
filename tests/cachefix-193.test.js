// 12-14 신고 #193: 내 말 앞뒤에 assistant 칸이 있는 프리셋 + 내 말 끝에 긴 지침을 붙이는 모듈(삽화) · 위키 역할이 user인 감싸개 프리셋
import test from "node:test";
import assert from "node:assert/strict";
import { appendLedger, createLedger } from "../src/engine/appendledger.js";
import { moveWiki, TAIL_MARK } from "../src/engine/gemtail.js";

const est = (t) => { let n = 0; for (const c of t) n += c.charCodeAt(0) > 0x2e80 ? 1 : 0.28; return n; };
const flat = (l) => l.map((m) => `${m.role}:${m.content}`).join("\n§\n");
const w = (k, n) => Array.from({ length: Math.ceil(n / 3) }, (_, z) => "규칙" + ((z * 7 + k) % 50)).join(" ");
// 턴마다 요청을 만들어 장부에 흘리고, 직전 요청에서 갈라진 뒤 남은 토큰을 잰다. 모듈 지침은 마지막 내 말에만 붙고, 다음 턴엔 보낸 글 그대로 남는 것(keepsent)까지 흉내낸다
function play({ turns = 10, reminder = 0, pre = [], post = [] }) {
  const L = createLedger(), sent = new Map(), tails = [], wides = []; let prev = null, all = 0;
  for (let t = 1; t <= turns; t++) {
    const chat = []; for (let i = 1; i < t; i++) chat.push({ role: "user", content: sent.get(i), memo: "u" + i }, { role: "assistant", content: `${i}번째 응답 ` + "본문 ".repeat(60), memo: "a" + i });
    sent.set(t, `${t}번째 말` + (reminder ? " " + w(99, reminder) : ""));
    const req = [{ role: "system", content: "지침" }, ...chat, ...pre, { role: "user", content: `${TAIL_MARK}[Dusk Memory]\n기억 ${t}` }, { role: "user", content: sent.get(t), memo: "u" + t }, ...post];
    const a = appendLedger(req, L, { cells: true, fixedFront: true }), v = flat(a.messages); wides.push(!!a.wide);
    if (prev) { let k = 0; while (k < prev.length && prev[k] === v[k]) k++; tails.push(est(prev.slice(k))); }
    prev = v; all = est(v);
    for (const c of [...pre, ...post]) assert.ok(v.includes(c.content), "글이 빠지지 않음");
    assert.equal(a.messages.at(-1).role, "user");
  }
  return { tails, wides, all };
}
const PRE = [{ role: "assistant", content: `<확인>\n${w(1, 187)}\n</확인>` }, { role: "user", content: w(2, 100) }];
const POST = [{ role: "user", content: w(4, 80) }, { role: "assistant", content: w(5, 1300) }, { role: "user", content: w(7, 19) }];

test("#193 assistant 칸과 긴 지침이 겹쳐 봐주는 끝을 넘으면 그 칸까지 기억해 이어진다", () => {
  const r = play({ reminder: 700, pre: PRE, post: POST });
  assert.ok(r.wides.some(Boolean), "넘칠 때 켜짐"); assert.ok(r.tails.slice(3).every((x) => x < 2050), r.tails.map(Math.round).join(" "));
});
test("#193 넘치지 않으면 쌓지 않는다(입력이 늘지 않게)", () => {
  const r = play({ reminder: 0, pre: PRE, post: [POST[0], { role: "assistant", content: w(5, 300) }, POST[2]] });
  assert.ok(!r.wides.some(Boolean)); assert.ok(r.tails.every((x) => x < 2050));
});
test("#193 system 칸·한쪽만 열린 태그가 섞이거나 assistant 칸이 없으면 하지 않는다", () => {
  for (const pre of [[...PRE, { role: "system", content: w(9, 900) }], [...PRE, { role: "user", content: "<Current Input>" }]]) assert.ok(!play({ reminder: 700, pre, post: POST }).wides.some(Boolean));
  assert.ok(!play({ reminder: 700, pre: [PRE[1]], post: [POST[0]] }).wides.some(Boolean));
});
const WIKI = "<!-- RISUPOT_WIKI_REFERENCE_START -->\n위키\n<!-- RISUPOT_WIKI_REFERENCE_END -->";
const req = (open, close) => [{ role: "system", content: "지침" }, { role: "user", content: "a", memo: "1" }, { role: "assistant", content: "b", memo: "2" }, ...open, { role: "user", content: "c", memo: "3" }, ...close, { role: "user", content: WIKI }];
test("user 역할 위키: 감싸개 프리셋이면 마지막 내 말 앞으로, 아니면 제자리", () => {
  const wrap = moveWiki(req([{ role: "user", content: "</Past>" }, { role: "user", content: "<Current Input>" }], [{ role: "user", content: "</Current Input>" }]));
const src = req([{ role: "user", content: "</Past>" }, { role: "user", content: "<Current Input>" }], [{ role: "user", content: "</Current Input>" }]);
  assert.deepEqual(wrap, moveWiki(src.map((m) => (m.content === WIKI ? { ...m, role: "system" } : m))), "system 위키와 같은 자리·같은 모양");
  const out = appendLedger(wrap, createLedger(), { cells: true, fixedFront: true }).messages, at = (t) => out.findIndex((m) => m.content.includes(t)), memo = out.findIndex((m) => m.memo === "3");
  assert.ok(at("RISUPOT_WIKI") >= 0 && at("RISUPOT_WIKI") < memo, "최종 요청에서는 내 말 앞"); assert.equal(out.filter((m) => m.content.includes("RISUPOT_WIKI_REFERENCE_START")).length, 1);
  for (const open of [[], [{ role: "user", content: "<Rules>\n규칙\n</Rules>" }]]) { const l = req(open, []); assert.equal(moveWiki(l), l); }
  const typed = [{ role: "user", content: "<x>" }, { role: "user", content: WIKI, memo: "9" }]; assert.equal(moveWiki(typed), typed, "사용자가 친 글은 안 옮김");
});
