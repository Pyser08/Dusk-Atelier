// 12-13 동적 로어북 봇: 리스가 프리셋·설명과 한 칸으로 합친 키워드 로어북을 꺼내는지(글 보존·남는 글 고정), 여러 턴에서 캐시가 이어지는지
import test from "node:test";
import assert from "node:assert/strict";
import { splitCell, splitLore } from "../src/engine/loresplit.js";
import { run, sum, cbs } from "../tools/sim/dynlore.mjs";
const prof = (n, k = 30) => `### ${n} Profile\n\n- Name: ${n}\n- Sex: Female\n\n#### 설명\n\n` + Array.from({ length: k }, (_, i) => `- ${n}의 성격과 과거를 적은 줄 ${i}번이다. 강가에서 자랐고 {{user}}를 안다.`).join("\n");
const NAMES = ["하나코", "두리안", "세찬이", "네모난", "다솜이", "여울이", "일곱별", "여덟째", "구름이", "열매양"];
const key = (n, content, o = {}) => ({ key: n, comment: n, content, insertorder: 500, mode: "normal", alwaysActive: false, ...o });
const LORE = [
  ...NAMES.slice(0, 5).map((n) => key(n, prof(n))), ...NAMES.slice(5, 8).map((n) => key(n, `{{#if {{equal::{{getvar::M}}::0}}}}\n${prof(n)}\n{{/if}}`)),
  key(NAMES[8], `{{#if {{equal::{{getvar::S}}::0}}}}\n{{#if {{equal::{{getvar::M}}::0}}}}\n${prof(NAMES[8])}\n{{/if}}\n{{#if {{equal::{{getvar::M}}::1}}}}\n${prof(NAMES[8] + " 다른 모습")}\n{{/if}}{{/if}}`), key(NAMES[9], prof(NAMES[9])),
  key("", "## 세계 규칙\n\n" + Array.from({ length: 60 }, (_, i) => `세계를 다스리는 규칙 ${i}번은 언제나 지켜야 한다.`).join("\n"), { alwaysActive: true, insertorder: 900 }),
  key("", "## 지역 안내\n\n" + Array.from({ length: 60 }, (_, i) => `지역 ${i}번에는 시장과 다리가 있다.`).join("\n"), { alwaysActive: true, insertorder: 100 }) ];
const cellOf = (on, vars) => ["PRESET\n\n\n규칙", ...[...LORE.filter((l) => l.alwaysActive), ...on].sort((a, b) => b.insertorder - a.insertorder).map((l) => cbs(l.content, vars)).filter(Boolean)].join("\n\n");
test("무엇이 켜지든 남는 글이 똑같고, 꺼낸 글은 보낸 글자 그대로다", () => {
  const K = LORE.filter((l) => !l.alwaysActive);
  for (const vars of [{ M: "0", S: "0" }, { M: "1", S: "0" }]) { const base = cellOf([], vars); assert.equal(splitCell(base, LORE), null, "키워드 로어가 없으면 손대지 않는다");
    for (const on of [...K.map((k) => [k]), K.slice(0, 4), K.slice(3), K]) { const want = on.map((k) => cbs(k.content, vars)).filter(Boolean); if (!want.length) continue; const s = splitCell(cellOf(on, vars), LORE); assert.equal(s.rest, base, on.map((k) => k.key).join()); assert.deepEqual(s.lores.map((x) => x.trim()).sort(), want.sort()); } }
});
test("애매하면 그대로 둔다: 일부만 맞음 · 다른 글 사이에 붙음 · 항상 켜진 글 · 너무 짧음", () => {
  const p = prof("하나코").replaceAll("{{user}}", "유리아"), L = [key("하나코", prof("하나코"))];
  assert.equal(splitCell("앞 글\n\n" + p.split("\n").slice(0, -1).join("\n") + "\n\n뒤 글", L), null, "마지막 줄이 없으면");
  assert.equal(splitCell("앞 글\n" + p + "\n뒤 글", L), null, "빈 줄로 떨어져 있지 않으면 다른 글의 일부");
  assert.equal(splitCell("앞 글\n\n" + p, [...L, key("", prof("하나코"), { alwaysActive: true })]), null); assert.equal(splitCell("앞 글\n\n짧은 글", [key("가", "짧은 글")]), null);
  assert.equal(splitCell("앞 글\n\n{{이상한", [key("가", "{{#if 안 닫힘\n{{이상한 매크로 ((( [[[ 글이 이어지는 줄이다 길게")]), null);
});
test("대화 앞 system만, 원본은 바꾸지 않는다", () => {
  const p = prof("하나코").replaceAll("{{user}}", "유리아"), L = [key("하나코", prof("하나코"))], chat = [{ role: "user", content: "안녕", memo: "u1" }, { role: "assistant", content: p, memo: "a1" }, { role: "user", content: "그래", memo: "u2" }];
  const list = [{ role: "system", content: "프리셋\n\n" + p + "\n\n끝 규칙" }, ...chat, { role: "system", content: "뒤 지침\n\n" + p }], copy = structuredClone(list), out = splitLore(list, L);
  assert.deepEqual(list, copy); assert.deepEqual(out.slice(0, 2), [{ role: "system", content: "프리셋\n\n끝 규칙" }, { role: "system", content: p }]); assert.deepEqual(out.slice(2), list.slice(1));
  assert.equal(splitLore([{ role: "system", content: p }, ...chat], L).length, 4, "칸 전체가 로어뿐이면 그대로"); assert.equal(splitLore(list, []), list);
});
for (const hoist of [false, true]) test(`합쳐 보내는 연결에서 인물이 매 턴 바뀌어도 Gemini 4 캐시가 이어진다${hoist ? "(system을 앞으로 모으는 곳)" : ""}`, async () => {
  const lore = LORE.map((l) => (l.alwaysActive ? l : { ...l, content: l.content.replace("#### 설명", "#### 설명\n\n" + `${l.key} 소개 `.repeat(300)) }));
  const rows = await run({ lore, vars: { M: "0", S: "0" }, turns: 16, merged: true, hoist, churn: 1, presetLen: 3000 }), bad = rows.slice(3).filter((r) => r.pct < 30); assert.deepEqual(bad.map((r) => r.turn), [], JSON.stringify(sum(rows)));
});
