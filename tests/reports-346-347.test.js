import { test } from "node:test"; import assert from "node:assert/strict";
import { mem } from "../src/ui/memstate.js"; import { dropEmpty } from "../src/ui/screens/memory/wikifeed.js";
import { createScript, scriptPrint, scriptToJSON, scriptFromJSON, PROOF } from "../src/engine/scriptedit.js"; import { cutUntil, CUT_FULL } from "../src/engine/historytrim.js"; import { run } from "../tools/sim/cache-pipeline.mjs";
const quiet = async (sc) => { const l = console.log; console.log = () => {}; try { return await run(sc); } finally { console.log = l; } };

test("#346 다른 화면이 { jump }만 든 상태를 먼저 만들어도 옛 위키 화면의 기본값이 채워진다", () => {
  const ctx = { state: { mem: { jump: "people" } } }, m = mem(ctx);
  assert.equal(m.personSearch.trim(), ""); assert.deepEqual(m.grades, []); assert.equal(m.jump, "people"); assert.equal(mem(ctx), m);
  m.personSearch = "미나"; assert.equal(mem(ctx).personSearch, "미나");
});
test("#346 목록에 섞인 빈 항목만 빼고 [글, null] 같은 짝은 그대로 둔다", () => {
  const g = dropEmpty({ scenes: [{ id: "a" }, null, { id: "b" }], parts: [["글", null]], extra: { list: [undefined, { x: 1 }] } });
  assert.deepEqual(g, { scenes: [{ id: "a" }, { id: "b" }], parts: [["글", null]], extra: { list: [{ x: 1 }] } });
});
const chatOf = (n, edit = {}) => ({ message: Array.from({ length: n }, (_, i) => [{ role: "user", chatId: "u" + i, data: "내 말" }, { role: "char", chatId: "a" + i, data: edit["a" + i] ?? "글".repeat(100) }]).flat().slice(0, -1) });
const pr = (chat) => (id) => { const m = chat.message.find((x) => x.chatId === id); return m ? `${m.data.length}:${m.data.slice(0, 3)}${m.data.slice(-3)}` : null; };
test("#347 같은 깊이의 옛 답변이 매 턴 저절로 바뀌면 보낸 글을 지키고, 직접 고친 말은 바로 내보낸다", () => {
  let S = createScript(); const edit = {}, was = `100:${"글".repeat(6)}`, kept = [];
  for (let n = 10; n < 16; n++) { const id = "a" + (n - 6); edit[id] = "글".repeat(80) + "접음"; const c = chatOf(n, edit), p = pr(c), f = scriptPrint(S, [[id, was]], c, p); kept.push(f(id) === was); S = scriptFromJSON(JSON.parse(JSON.stringify(scriptToJSON(S)))); }
  assert.deepEqual(kept, [false, false, true, true, true, true]); assert.equal(PROOF, 2);
  // 스크립트로 본 답변을 사용자가 다시 고치면 새 글이 나간다
  edit.a9 = "직접 고친 글".repeat(12); const c = chatOf(16, edit); assert.equal(scriptPrint(S, [["a9", was]], c, pr(c))("a9"), pr(c)("a9"));
  // 최근 답변 · 내 말 · 크게 줄인 글은 몇 번이 바뀌어도 직접 고친 것
  const T = createScript(); for (let n = 10; n < 16; n++) { const id = "a" + (n - 2), e = { [id]: "글".repeat(90) }, k = chatOf(n, e); assert.notEqual(scriptPrint(T, [[id, was]], k, pr(k))(id), was); const id2 = "a" + (n - 7), k2 = chatOf(n, { [id2]: "짧게" }); assert.notEqual(scriptPrint(T, [[id2, was]], k2, pr(k2))(id2), was); }
});
test("#347 모듈이 옛 답변의 상태창을 매 턴 접는 채팅: 처음 몇 턴 뒤로는 이어진다", async () => {
  const fold = (l) => { const a = l.flatMap((m, i) => (m.role !== "user" ? [i] : [])); a.forEach((i, k) => { const t = l[i].data.split("\n[상태]")[0]; l[i] = { ...l[i], data: `${t}\n[상태]${a.length - 1 - k >= 5 ? " 접음" : " 호감 50 의심 20".repeat(30)}` }; }); };
  const r = await quiet({ model: "gemini-4-pro", turns: 16, old: 10, mcMax: 1000000, replyN: 60, rewrite: fold }); assert.ok(r.filter((x) => x.g4miss).length <= 2, JSON.stringify(r.filter((x) => x.g4miss).map((x) => x.turn))); assert.equal(r.lost ?? 0, 0);
});
test("#347 창을 넘긴 턴(early에 숫자)은 한도 전에도 자른다", () => {
  const l = Array.from({ length: 40 }, (_, i) => ({ role: i % 2 ? "char" : "user", data: "가".repeat(150) })), o = { limit: 8000, coveredAt: 39 };   // 말 하나 100토큰, 합 4천
  assert.equal(cutUntil(l, o).moved, false); assert.equal(cutUntil(l, { ...o, early: true }).moved, false); assert.equal(cutUntil(l, { ...o, early: CUT_FULL }).moved, true);
});
test("#347 리스 최대 컨텍스트가 작은 채팅: 쌓인 글까지 합쳐 창의 1.45배를 넘지 않는다", async () => {
  const lore = (r, t) => { const i = r.findIndex((m) => m.memo); r.splice(i < 0 ? r.length : i, 0, { role: "system", content: `장면 로어 ${t}\n` + Array.from({ length: 120 }, (_, k) => `로어 ${t} 항목 ${k}`).join("\n") }); return r; };
  const r = await quiet({ model: "gemini-4-pro", turns: 34, old: 12, presetRep: 4000, risuMaxTok: 60000, mcInfo: true, limit: 120000, edit: lore, replyN: 60 }), max = Math.max(...r.map((x) => x.allTok)); assert.ok(max < 87000, String(max));
});
