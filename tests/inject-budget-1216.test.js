// 12-16 문의: 예산을 키워도 인물당 5개·비슷한 기억 16개로 묶여 있었다
import test from "node:test";
import assert from "node:assert/strict";
import { buildBlock, perPersonOf, recallCapOf, recallMaxOf } from "../src/engine/memoryinject.js";
import { injectReasonText } from "../src/engine/tokens.js";
const folder = () => { const people = {}, sem = new Map(); let id = 0;
  for (let p = 0; p < 6; p++) { const recs = []; for (let i = 0; i < 40; i++) { const rid = `r${id++}`; recs.push({ id: rid, act: `인물${p} 일 ${i}`, g: "B", at: i }); sem.set(rid, 0.5 + (i % 10) / 100); } people[`p${p}`] = { name: `인물${p}`, records: recs }; }
  return { f: { people, scenes: [] }, sem }; };
test("기본값(2,000·8,000)은 예전과 같다", () => { assert.equal(perPersonOf(2000), 5); assert.equal(recallCapOf(8000), 700); assert.equal(recallMaxOf(700), 16); assert.equal(perPersonOf(200), 5); });
test("예산을 키우면 넣는 기록이 는다", () => {
  const { f, sem } = folder(), recent = Array.from({ length: 6 }, (_, p) => `인물${p}`).join(" ");
  const n = (t, c) => buildBlock(f, { messageCount: 200, recentText: recent, settings: { targetTokens: t, capTokens: c }, sem, semMin: 0.32 }).manifest.recordIds.length;
  const a = n(2000, 8000), b = n(20000, 100000); assert.ok(b > a * 2, `${a} → ${b}`);
});
test("시간 초과 이유 글", () => { assert.match(injectReasonText("timeout"), /12초/); });
