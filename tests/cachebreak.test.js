// 12-09 캐시가 깨진 줄 바로 보기 · 직전 턴과 칸별 비교
import test from "node:test";
import assert from "node:assert/strict";
import { parseRequest } from "../src/engine/reqdiff.js";
import { breakMap, breakHtml, breakText } from "../src/engine/cachebreak.js";
import { readLogs } from "../src/engine/gemtail.js";
const G = (sys, ...m) => JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: m.map(([role, text]) => ({ role, parts: [{ text }] })) });
const sys = "규칙 1\n규칙 2\n[Dusk Time] 오후 3시\n규칙 4";
test("처음 달라진 줄·글자를 찾고 앞 칸은 캐시로 센다", () => {
  const a = parseRequest(G(sys, ["user", "안녕"], ["model", "반가워"])), b = parseRequest(G(sys.replace("3시", "4시"), ["user", "안녕"], ["model", "반가워"], ["user", "다음"]));
  const m = breakMap(a, b);
  assert.equal(m.cells[m.brk].k, "시스템 글"); assert.equal(m.line.n, 3); assert.equal(m.line.col, 15);
  assert.deepEqual(m.line.before, ["규칙 1", "규칙 2"]);
  assert.equal(m.line.prev.slice(...m.line.prevMark), "3"); assert.equal(m.line.cur.slice(...m.line.curMark), "4");
  assert.equal(m.cells.at(-1).state, "new"); assert.equal(m.cells[1].state, "same-after");
  const html = breakHtml(m, 1000); assert.match(html, /여기서 깨졌어요/); assert.match(html, /직전 턴과 비교/);
  assert.match(breakText(m, 1000).join("\n"), /3번째 줄 16자째/);
});
test("끝까지 같으면 깨진 자리 없음, 칸이 빠지면 '빠짐'", () => {
  const a = parseRequest(G(sys, ["user", "안녕"])), m = breakMap(a, a);
  assert.equal(m.brk, -1); assert.doesNotMatch(breakHtml(m, 100), /여기서 깨졌어요/);
  const b = parseRequest(G(sys, ["user", "안녕"], ["model", "x"])), m2 = breakMap(b, a);
  assert.equal(m2.gone.length, 1); assert.match(breakHtml(m2, 100), /빠짐/);
});
test("리스바드 plugin:// 기록(requestBody·inputTokens·cachedTokens)도 읽는다", () => {
  const r = readLogs([{ url: "plugin://yumi", timestamp: 10, requestBody: { contents: [{ role: "user", parts: [{ text: "안녕하세요 반가워" }] }] }, inputTokens: 9000, cachedTokens: 7000 }], 0, Infinity, "안녕하세요 반가워");
  assert.equal(r.input, 9000); assert.equal(r.cached, 7000);
});
