// 12-12: 이어붙이기에서 되돌아온 값이 빠지지 않는다
import test from "node:test";
import assert from "node:assert/strict";
import { createLedger, appendLedger } from "../src/engine/appendledger.js";
import { TAIL_MARK } from "../src/engine/gemtail.js";
const play = (texts) => { const L = createLedger(), h = [{ role: "assistant", memo: "a0", content: "처음" }]; let prev = null;
  return texts.map((t, i) => { const me = { role: "user", memo: "u" + i, content: "말" + i }, req = [...h, { role: "user", content: TAIL_MARK + "[Dusk Memory]\n" + t }, me]; const out = appendLedger(req, L).messages; assert.deepEqual(appendLedger(req, L).messages, out, "리롤도 같은 글");
    if (prev) assert.deepEqual(out.slice(0, prev.length).map((m) => m.content), prev, "직전 요청이 앞부분 그대로"); prev = out.map((m) => m.content); h.push(me, { role: "assistant", memo: "a" + i, content: "답" + i }); return L.blocks.get("u:u" + i) ?? ""; }); };
test("값이 10 → 8 → 10이면 마지막 10도 보낸다. 그 뒤 그대로면 다시 안 보낸다", () => {
  for (const f of [(v) => `- 호감도: ${v}`, (v) => `| 호감도 | ${v} |`, (v) => `현재 호감도는 ${v}점이다`]) { const b = play([10, 8, 10, 10].map((v) => `${f(v)}\n- 장소: 시장`)); assert.ok(b[1].includes(f(8))); assert.ok(b[2].includes(f(10)), b[2]); assert.ok(!b[2].includes("장소")); assert.equal(b[3], ""); }
});
test("글자로 된 값도(위치: 집 → 시장 → 집)", () => { const b = play(["집", "시장", "집"].map((v) => `위치: ${v}`)); assert.ok(b[2].includes("위치: 집")); });
test("꺼졌다 그대로 다시 켜진 글은 다시 보내지 않는다", () => { const lore = "- 소소의 성격: 쾌활함\n- 소소의 무공: 없음"; const b = play([`- 장소: 시장\n${lore}`, "- 장소: 시장", `- 장소: 시장\n${lore}`]); assert.equal(b[2], ""); });
test("같은 이름표 줄이 여러 개 함께 있으면 다시 보내지 않는다", () => { const b = play(["- 미나: 처음 만남", "- 미나: 처음 만남\n- 미나: 시장에 감", "- 미나: 처음 만남\n- 미나: 시장에 감"]); assert.ok(!b[1].includes("처음")); assert.equal(b[2], ""); });
test("번호만 다른 줄은 서로 다른 자리: 하나가 바뀌었다 돌아와도 그 줄만 보낸다", () => { const f = (v) => Array.from({ length: 30 }, (_, i) => `- 항목${i}의 상태 줄: 값 ${i === 3 ? v : 0}`).join("\n"), b = play([10, 8, 10].map(f)); assert.equal((b[2].match(/항목/g) ?? []).length, 1); assert.ok(b[2].includes("항목3의 상태 줄: 값 10")); });
