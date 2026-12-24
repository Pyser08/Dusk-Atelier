// 새 화면(달)의 누르기: 위키 쪽(wikiClick)이 설정 쪽(setClick)보다 먼저 가로챈다. 같은 data-이름을 다른 뜻으로 쓰면 설정 버튼이 조용히 안 눌린다
// 12-24 포켓리스 댓글 신고: data-open이 겹쳐 버그 신고·임베딩 등 창을 여는 줄이 모두 안 눌렸다
import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
const rd = (f) => readFileSync(new URL(`../src/ui/moonui/parts/${f}`, import.meta.url), "utf8");
const fn = (s, name) => { const i = s.indexOf(`function ${name}(`); assert.ok(i >= 0, name); let n = 0; for (let j = s.indexOf("{", i); j < s.length; j++) { if (s[j] === "{") n++; if (s[j] === "}" && !--n) return s.slice(i, j + 1); } };
const keys = (t) => new Set([...t.matchAll(/\bd\.(\w+)/g), ...t.matchAll(/"(\w+)" in d\b/g)].map((m) => m[1]));
test("위키와 설정이 같은 data-이름을 쓰지 않는다", () => {
  const w = keys(fn(rd("wiki.js"), "wikiClick")), s = keys(fn(rd("set.js"), "setClick"));
  assert.ok(w.size > 10 && s.has("open") && s.has("del")); assert.deepEqual([...w].filter((k) => s.has(k)), []);
});
test("안 풀린 이야기 버튼은 새 이름으로 이어져 있다", () => { const w = rd("wiki.js"); assert.match(w, /data-opn="\$\{i\}"/); assert.match(w, /if \(d\.opn\)/); });
test("붙인 듣기는 감싼 것으로 떼어 낸다", () => { assert.match(rd("src.js"), /removeEventListener = \(t, f, o\) => globalThis\.removeEventListener\(t, LISN\.get\(f\)/); });
