// 신고 #377: 긴 채팅(메시지·기억 1만 개)에서 느리던 되풀이 계산을 줄였다. 결과가 그대로인지와, 다시 되풀이하지 않는지 본다
import { test } from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
import { cachedText, textLookup } from "../src/engine/textlookup.js";
import { detectInPrompt } from "../src/engine/lorelog.js";
const src = (f) => readFileSync(new URL("../src/" + f, import.meta.url), "utf8");
const rnd = (seed) => { let s = seed; return (n) => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return Math.floor(s / 4294967296 * n); }; };

test("같은 글의 계산을 기억한다: 한 묶음에 드는 만큼은 다시 계산하지 않고, 넘쳐도 답은 같다", () => {
  let n = 0; const f = cachedText((t) => { n++; return t.length * 7; }, { count: 1000, chars: 1e7 }), T = Array.from({ length: 1000 }, (_, i) => `${i}번째 답변 `.repeat(20));
  for (const t of T) assert.equal(f(t), t.length * 7); assert.equal(n, 1000); for (const t of T) assert.equal(f(t), t.length * 7); assert.equal(n, 1000);
  const s = "짧은 글", big = "가".repeat(20000); f(s); f(s); f(big); f(big); assert.equal(n, 1004, "짧은 글과 아주 긴 글은 담지 않는다");
  for (let k = 0; k < 3; k++) for (let i = 0; i < 3200; i++) { const t = `${i}번째 긴 채팅의 답변 `.repeat(12); assert.equal(f(t), t.length * 7); }
});
test("긴 글에서 여러 번 찾기: includes와 늘 같은 답", () => {
  const R = rnd(7), AB = "가나다라마바 사아자abc\n", mk = (n) => Array.from({ length: n }, () => AB[R(AB.length)]).join(""), T = mk(40000), f = textLookup(T, { first: 1 });
  let yes = 0; for (let i = 0; i < 4000; i++) { const at = R(T.length), s = i % 2 ? T.slice(at, at + 1 + R(30)) : mk(1 + R(9)), w = T.includes(s); assert.equal(f(s), w); yes += w; } assert.ok(yes > 1000 && yes < 4000);
  assert.equal(f(""), true); assert.equal(f(T), true); assert.equal(f(T + "!"), false); assert.equal(textLookup("짧은 글")("은 "), true); assert.equal(textLookup(null)("x"), false);
});
test("로어북 로그: 긴 프롬프트에서도 들어간 항목만 고르고, 띄어쓰기가 조금 달라진 것도 찾는다", () => {
  const E = Array.from({ length: 400 }, (_, i) => ({ src: "봇", entry: { comment: "항목" + i, key: "k" + i, mode: "normal", enabled: true, content: `${i}번 마을은 강가의 ${i * 7}번째 언덕에 있고 겨울이 길다.` } }));
  const fill = "이야기가 이어지고 바람이 분다. ".repeat(3000), P = [E[3].entry.content, fill, E[200].entry.content.replace(/ /g, ""), fill, E[399].entry.content].join("\n");
  assert.deepEqual(detectInPrompt(E, P).map((x) => x.n), ["항목3", "항목200", "항목399"]);
});
test("달 화면: 온 화면을 지켜보는 감시는 하나뿐이고, 숫자·날씨가 매 프레임 온 화면을 다시 계산하게 하지 않는다", () => {
  const P = new URL("../src/ui/moonui/parts/", import.meta.url), order = readFileSync(new URL("order.txt", P), "utf8").split(/\s+/).filter((f) => f.endsWith(".js")); let n = 0;
  for (const f of order) n += (readFileSync(new URL(f, P), "utf8").match(/\.observe\(app, \{ childList: true, subtree: true \}\)/g) ?? []).length; assert.equal(n, 1);
  assert.match(src("ui/moonui/parts/src.js"), /numT\(b, Math\.round/); assert.doesNotMatch(src("ui/moonui/css/wx.css"), /@keyframes[^}]*\{[^}]*background-position/);
});
test("작은 관계도: 사람 수가 같으면 자리를 다시 재지 않고, 얼굴끼리 겹치지 않는다", () => {
  const s = src("ui/moonui/parts/wiki.js"), code = s.slice(s.indexOf("const SPOT"), s.indexOf("const relMap")), spots = new Function(code + "return spots;")();
  for (const n of [1, 6, 7, 14, 15, 33, 34, 120]) { const a = spots(n); assert.equal(a.at.length, n); assert.equal(spots(n), a); if (n <= 33) for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(a.at[i][0] - a.at[j][0], a.at[i][1] - a.at[j][1]) > 5, `${n}명 ${i}·${j}`); }
});
