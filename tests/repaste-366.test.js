// 신고 #366(12-27): 내 말 바로 앞에 매 턴 들어오는 로어북 묶음이 값 하나만 달라져도 통째로 다시 붙어, 입력이 4만 3천 → 10만 8천까지 불었다
// 바뀐 문장만 보낸다. 그래도 모델이 앞에서부터 읽어 아는 '지금 켜진 글과 값'은 실제와 같아야 하고, 내 말은 한 번도 빠지지 않아야 한다
import test from "node:test";
import assert from "node:assert/strict";
import { applyItems, codeOf, hadPart, lineStates, newestIs, partFrom, partOf, partsIn, segsOf, withoutParts } from "../src/engine/partdiff.js";
import { liveIn, orphaned, readRule, settleRules } from "../src/engine/liverules.js";
import { createAutoFit, autoFit, unitsOf, AF_MARK } from "../src/engine/autofit.js";
import { fuzz } from "../tools/sim/fuzz-parts.mjs";
import { run } from "../tools/sim/dynlore.mjs";
import { viaParts } from "../tools/sim/readparts.mjs";

const rng = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const word = (R) => Array.from({ length: 2 + Math.floor(R() * 3) }, () => String.fromCharCode(0xac00 + Math.floor(R() * 11000))).join(""), say = (R, n) => Array.from({ length: n }, () => word(R)).join(" ");
const label = (u) => u.split("\n")[0].slice(0, 70), items = (p) => p.split("\n").slice(1);

test("바뀐 문장만 적은 글은 풀면 지금 글과 같고, 줄일 수 없으면 만들지 않는다", () => {
  const R = rng(11); let made = 0;
  for (let i = 0; i < 1500; i++) {
    const sep = R() < 0.5 ? " " : "\n", A = Array.from({ length: 12 + Math.floor(R() * 20) }, () => say(R, 5) + "다."), B = A.slice(); for (let k = 0; k < 1 + R() * 4; k++) { const x = R(), at = Math.floor(R() * B.length); if (x < 0.5) B[at] = B[at].replace(/^\S+/, word(R)); else if (x < 0.75) B.splice(at, 0, say(R, 5) + "다."); else B.splice(at, 1); }
    const a = "# 글\n" + A.join(sep), b = "# 글\n" + B.join(sep), p = partOf(a, b); if (!p || a === b) continue; made++;
    assert.deepEqual(applyItems(a, items(p)), segsOf(b)); assert.ok(p.length <= b.length / 2); assert.deepEqual([partsIn(p)[0].base, partsIn(p)[0].now], [codeOf(a), codeOf(b)]);
  }
  assert.ok(made > 400, `만든 수 ${made}`); assert.equal(partOf("짧은 글", "짧은 글 둘"), null); const R2 = rng(3); assert.equal(partOf(say(R2, 200), say(R2, 200)), null);
});

test("값이 A→B→A로 돌아오면 온전한 글로 돌아왔다고 적고, 옛 부분 수정이 있으면 '위에 있다'만으로 가리키지 않는다", () => {
  const R = rng(5), body = Array.from({ length: 20 }, () => say(R, 6) + "다.").join(" "), A = `# 연표\n${body} 병력은 100이다.`, B = `# 연표\n${body} 병력은 200이다.`, p = partFrom([A], [A], A, B), back = partFrom([A, p], [A, B], B, A);
  assert.match(p, /병력은 200이다/); assert.ok(p.length < A.length / 2); assert.match(back, /back to exactly its full text/); assert.ok(hadPart([A, p], A)); assert.ok(!hadPart([A], A));
  assert.equal(withoutParts(`앞\n${p}\n뒤`), "앞\n뒤"); const st = lineStates([A.split("\n")[1], p.replace(partsIn(p)[0].base, codeOf(A.split("\n")[1])).replace(partsIn(p)[0].now, codeOf(B.split("\n")[1]))]); assert.equal(st.of(B.split("\n")[1], new Set()), "same");
});

test("'위에 있는 본문'은 이름이 같은 글 가운데 가장 나중 판을 뜻하고, 다른 글의 목록과 섞어 읽지 않는다", () => {
  const u1 = "# 성문\n지키는 사람은 열 명이다. 밤에는 닫는다.\n열쇠는 성주가 갖는다.", u2 = u1.replace("열 명", "두 명"), pt = `${AF_MARK} x]\n\n### Applies again (cancels the earlier “No longer applies” — the full text is still above)\n- “# 성문”`, o = { mark: AF_MARK, label };
  assert.ok(newestIs([u1, u2], u2)); assert.ok(!newestIs([u1, u2], u1));
  const cells = [u1, u2, `${AF_MARK} x]\n\n### No longer applies\n- “# 성문”`, pt].map((content) => ({ role: "user", content })); assert.equal(readRule(cells, u2, o).on, true); assert.equal(readRule(cells, u1, o).on, false);
  const other = [{ role: "system", content: u1 }, { role: "user", content: `${AF_MARK} x]\n\n### Updated (replaces earlier: “# 성문”)\n${u2}\n\n### Applies again (cancels the earlier “No longer applies” — the full text is still above)\n- “# 우물”` }]; assert.equal(readRule(other, u1, o).on, false); assert.equal(readRule(other, u2, o).on, true);
});

test("기준 글이 이번 요청에서 빠지면 그것을 가리키던 부분 수정도 뺀다", () => {
  const R = rng(9), A = "# 상태\n" + Array.from({ length: 24 }, () => say(R, 6) + "다.").join(" "), B = A.replace(/다\.$/, "라."), p = partOf(A, B), own = { role: "user", content: `${AF_MARK} x]\n\n### Changed parts\n${p}\n\n### No longer applies\n- “# 옛 글”` }, base = { role: "system", content: A };
  assert.equal(orphaned([base, own], [base, own], AF_MARK, unitsOf), null); const fix = orphaned([own], [base, own], AF_MARK, unitsOf); assert.ok(fix.has(0)); assert.ok(!fix.get(0).includes("Changed parts")); assert.match(fix.get(0), /옛 글/);
  // '바뀐 글' 칸으로만 보낸 글도 꺼지면 꺼졌다고 알린다
  const list = [{ role: "system", content: "# 규칙\n" + "늘 지킨다. ".repeat(20).trim() }, { role: "user", content: "안녕", memo: "u" }], x = settleRules([list[0], { role: "user", content: `${AF_MARK} x]\n\n### Added\n${A}` }, list[1]], liveIn(list, unitsOf), { unitsOf, label, mark: AF_MARK, title: AF_MARK + "]" }); assert.equal(x.off, 1); assert.match(x.cell.content, /“# 상태”/);
});

test("무작위 판: 자리·칸 수·감싼 태그가 달라도 모델이 아는 상태가 실제와 같고 내 말이 빠지지 않는다", () => {
  for (const seed of [101, 202]) { const r = fuzz(seed, 48); assert.deepEqual(r.cnt, {}, JSON.stringify(r.bad).slice(0, 900)); assert.ok(r.부분수정 > 60, `부분 수정 ${r.부분수정}`); }
});

// 신고와 같은 표시(장부 칸 0, 매 턴 통째로 얼려 쌓임)가 나오던 모양: 장부가 알아보지 못하는 큰 묶음이 내 말 바로 앞(또는 내 말에 붙어) 들어온다
const bot = () => { const R = rng(77), L = Array.from({ length: 10 }, (_, i) => ({ key: "", alwaysActive: true, insertorder: 900 - i, content: `# 세계 규칙 ${i}\n` + Array.from({ length: 16 }, () => `- ${say(R, 8)}`).join("\n") })); L.push({ key: "", alwaysActive: true, insertorder: 700, content: `# 정세\n` + Array.from({ length: 14 }, (_, i) => `- 세력 ${i}: 병력 {{getvar::t${i}}} · ${say(R, 5)}`).join("\n") }); for (let i = 0; i < 24; i++) L.push({ key: `장수${String.fromCharCode(0xac00 + i * 97)}`, alwaysActive: false, insertorder: 500 - i, content: `# 장수${String.fromCharCode(0xac00 + i * 97)}\n` + Array.from({ length: 16 }, () => `- ${say(R, 8)}`).join("\n") + `\n- 있는 곳: {{getvar::p${i % 5}}}` }); return L; };
async function play(shape, turns = 10) {
  const R = rng(4), vars = {}, roll = () => { for (let i = 0; i < 14; i++) if (R() < 0.6 || !vars["t" + i]) vars["t" + i] = String(1000 + Math.floor(R() * 9000)); for (let i = 0; i < 5; i++) if (R() < 0.3 || !vars["p" + i]) vars["p" + i] = word(R); }; roll(); const lore = bot(), G = lore.filter((l) => l.key).map((l) => l.key), acc = [], msgs = [], steps = []; let on = [0, 1, 2, 3];
  for (let t = 1; t <= turns + 1; t++) { msgs.push({ role: "user", chatId: "u" + t, data: `${G[on[0]]}에게 ${t}번째 명을 내린다. ${say(R, 8)}` }); steps.push({ msgs: structuredClone(msgs) }); on = on.map((x) => (R() < 0.3 ? Math.floor(R() * 24) : x)); msgs.push({ role: "char", chatId: "a" + t, data: Array.from({ length: 24 }, (_, k) => `${G[on[k % 4]]}: ${say(R, 10)}`).join("\n") }); }
  const mine = []; const edit = (e) => { roll(); const txt = e.front.splice(2).map((m) => m.content.replace(/\n/g, "라\n")); mine.push(e.cells.at(-1).content); if (shape === "늘기") { for (const t of txt) if (!acc.includes(t)) acc.push(t); txt.splice(0, txt.length, ...acc); } if (shape === "붙음") { const u = e.cells.at(-1); u.content = txt.join("\n\n") + "\n\n" + u.content; } else e.cells.splice(-1, 0, { role: "user", content: shape === "태그" ? `<World Info>\n${txt.join("\n\n")}\n</World Info>` : txt.join("\n\n") }); e.cells = e.cells.map(({ memo, ...m }) => m); };
  const rows = await run({ lore, vars, turns, play: steps, edit, inject: { on: false } }); return { rows, lost: run.lost, mine };
}
for (const [shape, cap] of [["그냥", 2.2], ["태그", 2.2], ["늘기", 1.9], ["붙음", 2.4]]) test(`내 말 앞에 매 턴 들어오는 묶음(${shape})이 대화가 길어져도 통째로 쌓이지 않는다`, async () => {
  const { rows } = await play(shape), last = rows.at(-1), grow = (last.all - rows[1].all) / (rows.length - 2), lump = rows[1].base * 0.6; assert.ok(last.all < last.base * cap, `${shape}: 보냄 ${last.all} 원래 ${last.base}`); assert.ok(grow < lump, `턴마다 ${Math.round(grow)}씩 늘어남(묶음 ${Math.round(lump)})`);
});

test("로어북과 내 말이 한 칸으로 합쳐져 와도 내 말은 그대로 간다", () => {
  const R = rng(21), lore = (v) => Array.from({ length: 8 }, (_, i) => `# 항목 ${i}\n` + Array.from({ length: 20 }, (_, k) => `- 규칙 ${i}-${k} ${k === 3 ? v : ""}문장`).join("\n")).join("\n\n"), S = createAutoFit(), talk = []; void R;
  for (let t = 1; t <= 6; t++) { const say1 = `${t}번째로 문을 열고 들어간다`; talk.push({ role: "user", content: `${lore("값" + t)}\n\n${say1}`, memo: "u" + t }); const list = [{ role: "system", content: "기본 규칙이다. ".repeat(60) }, ...talk.map((m, i) => (i < talk.length - 1 && m.role === "user" ? { ...m, content: m.content.split("\n\n").at(-1) } : m))], r = autoFit(S, list, { whole: true, once: true, raw: structuredClone(list), talk: { mine: "u" + t, print: () => null, alive: () => true, pos: () => 0, added: () => "", room: 1e6 } }); assert.ok(r.messages.some((m) => m.content.includes(say1)), `${t}턴 내 말`); talk.push({ role: "assistant", content: `답 ${t}`, memo: "a" + t }); }
});

test("모의 도구는 부분 수정을 실제로 풀어서 '갔다'고 센다: 기준 글이 없거나 값이 다르면 안 간 것이다", () => {
  const R = rng(31), A = "# 상태\n" + Array.from({ length: 20 }, () => say(R, 6) + "다.").join(" ") + " 병력은 100이다.", B = A.replace("100이다", "200이다"), p = partOf(A, B), line = B.split("\n")[1];
  assert.equal(viaParts([A, p])(line), true); assert.equal(viaParts([p])(line), false); assert.equal(viaParts([A])(line), false); assert.equal(viaParts([A, p])(line.replace("200이다", "300이다")), false);
});
