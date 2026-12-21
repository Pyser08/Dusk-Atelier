// 신고 #314: 내 말 → 프리셋 뒤 지침(system·프리필) → 인물 위키(user) → "Alright" 모양에서 Gemini 4 이어붙이기가 매 턴 깨졌다(위키 3~4천 토큰)
import test from "node:test";
import assert from "node:assert/strict";
import { appendLedger, createLedger, wikiUp } from "../src/engine/appendledger.js";
import { fitGemini, TAIL_MARK } from "../src/engine/gemtail.js";
const S = (c) => ({ role: "system", content: c }), T = (c) => ({ role: "user", content: TAIL_MARK + c });
const U = (id, c) => ({ role: "user", content: c, memo: id }), A = (id, c) => ({ role: "assistant", content: c, memo: id });
const WIKI = (n) => ({ role: "user", content: "<!-- RISUPOT_WIKI_REFERENCE_START -->\n[CONTROL] wiki " + `위키${n} `.repeat(1100) + "\n<!-- RISUPOT_WIKI_REFERENCE_END -->" });
const req = (n) => { const h = []; for (let i = 1; i < n; i++) h.push(U(`u${i}`, `말${i} `.repeat(20)), A(`a${i}`, `응답${i} `.repeat(80)));
  return [S("메인 ".repeat(300)), ...h, T(`[Dusk Memory]\n- 기억 ${n}`), U(`u${n}`, `말${n} `.repeat(20)),
    S("### System Message " + "규칙 ".repeat(120)), S("Pictures for the scene " + "그림 ".repeat(60)), S("Profile continuity " + "연속 ".repeat(60)),
    { role: "assistant", content: "No harms detected. I will proceed." }, WIKI(n), { role: "user", content: "Alright. Go ahead." }]; };
const tok = (t) => { let n = 0; for (const c of String(t)) n += c.charCodeAt(0) > 0x2e80 ? 1 : 0.28; return n; };
const flat = (l) => l.map((m) => `<${m.role === "assistant" ? "model" : m.role}>${m.content}`).join("");
const left = (a, b) => { const x = flat(a), y = flat(b); let k = 0; while (k < x.length && x[k] === y[k]) k++; return tok(x.slice(k)); };

test("신고 #314: 위키가 뒤 지침 뒤에 있어도 직전 요청에서 갈라진 뒤 남는 글이 Gemini 4 봐주는 끝(약 2,050토큰) 안", () => {
  const L = createLedger(); let prev = null;
  for (let n = 3; n <= 10; n++) { const out = appendLedger(fitGemini(req(n)), L).messages; if (prev) assert.ok(left(prev, out) < 2050, `턴 ${n}: ${Math.round(left(prev, out))}토큰`); prev = out; }
});
test("wikiUp: 위키를 내 말 바로 뒤로, 끝이 assistant가 되면 그대로", () => {
  const u = U("u1", "말"), w = WIKI(1), s = S("지침"), a = { role: "assistant", content: "프리필" }, ok = { role: "user", content: "Alright" };
  assert.deepEqual(wikiUp([u, s, a, w, ok], u), [u, w, s, a, ok]);
  assert.deepEqual(wikiUp([u, w, s], u), [u, w, s], "이미 바로 뒤");
  assert.deepEqual(wikiUp([u, a, w], u), [u, a, w], "올리면 끝이 assistant");
});
