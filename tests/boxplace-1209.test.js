// 12-09 신고 #119: 봇 표시 정규식이 '상태 줄부터 끝까지'를 패널로 감싸면 끝에 붙인 Dusk 상자가 패널 안으로 들어가 가로로 끼어들었다
import test from "node:test";
import assert from "node:assert/strict";
import { displayRules, placeBox, swallowed, BOX_ANCHOR } from "../src/engine/boxplace.js";
const panel = { type: "editdisplay", in: "\\[STATUS\\]([\\s\\S]*)$", out: "<div class=\"panel\" style=\"display:flex\">$1</div>", flag: "g", ableFlag: false };
const msg = "거실 소파에 앉아 있는 일이 많다.\n\n\"오늘은 뭐 해?\"\n[STATUS]\n한겨울 | 거실 | 오늘 보통\n신뢰 2 · 안정 0";
const run = (t, rules) => rules.reduce((c, r) => c.replace(r.re, r.out), t);
test("끝이 봇 패널에 잡히면 패널 바로 위에 넣고, 다음 상자도 그 자리에 차례로", () => {
  const rules = displayRules([panel]);
  assert.equal(swallowed(msg, msg.length, rules), true, "재현: 끝에 붙이면 패널 안");
  const a = placeBox(msg, "<div x-dusk=\"cache\">⚡</div>", rules), b = placeBox(a, "<div x-dusk=\"lore\">📚</div>", rules);
  const shown = run(b, rules), inPanel = shown.slice(shown.indexOf("class=\"panel\""));
  assert.ok(!inPanel.includes("x-dusk"), "상자는 패널 밖");
  assert.ok(shown.indexOf("x-dusk=\"cache\"") < shown.indexOf("x-dusk=\"lore\"") && shown.indexOf("x-dusk=\"lore\"") < shown.indexOf("class=\"panel\""), "글 → ⚡ → 📚 → 패널");
  assert.ok(b.includes(BOX_ANCHOR));
});
test("패널이 없는 봇은 예전처럼 끝에", () => {
  const rules = displayRules([{ type: "editdisplay", in: "\\*(.+?)\\*", out: "<i>$1</i>", flag: "g" }]);
  assert.equal(placeBox(msg, "<b>X</b>", rules), msg + "<b>X</b>");
  assert.equal(placeBox(msg, "<b>X</b>", []), msg + "<b>X</b>");
});
test("글 전체를 감싸는 봇은 어디에 넣어도 잡히므로 끝에(예전 그대로)", () => {
  const rules = displayRules([{ type: "editdisplay", in: "^([\\s\\S]*)$", out: "<div>$1</div>", flag: "g" }]);
  assert.equal(placeBox(msg, "<b>X</b>", rules), msg + "<b>X</b>");
});
test("표시용이 아니거나 CBS·잘못된 패턴은 뺀다", () => {
  assert.equal(displayRules([{ type: "editoutput", in: "a", out: "b" }, { type: "editdisplay", in: "{{char}}", out: "x" }, { type: "editdisplay", in: "(", out: "x" }]).length, 0);
});
