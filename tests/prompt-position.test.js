import { humanRules } from "../src/engine/memoryhuman.js";
import test from "node:test";
import assert from "node:assert/strict";
import { normalizeCustomPrompts, customPromptBlock } from "../src/engine/pot/custom-prompts.js";

const mk = (position, text) => ({ id: text, name: text, stages: ["writer"], scope: { kind: "all" }, enabled: true, text, ...(position ? { position } : {}) });

test("프롬프트 위치: 기본은 뒤, 위치별로 나뉘어 들어간다", () => {
  const s = { customPrompts: normalizeCustomPrompts([mk("front", "AAA"), mk("middle", "BBB"), mk(null, "CCC")]) };
  assert.deepEqual(s.customPrompts.map((p) => p.position), ["front", "middle", "back"]);
  const f = customPromptBlock(s, "writer", null, "front"), m = customPromptBlock(s, "writer", null, "middle"), b = customPromptBlock(s, "writer", null, "back");
  assert.ok(f.includes("AAA") && !f.includes("BBB") && !f.includes("CCC"));
  assert.ok(m.includes("BBB") && !m.includes("AAA"));
  assert.ok(b.includes("CCC") && !b.includes("AAA"));
});

test("프롬프트 위치: 잘못된 값은 거부", () => {
  assert.throws(() => normalizeCustomPrompts([mk("top", "X")]));
});

import { withCustom, SYSTEM_PROMPT, buildMessages } from "../src/engine/memoryprompt.js";
import { customPromptPlain } from "../src/engine/pot/custom-prompts.js";
test("장기기억 분석: 앞·중간·뒤 위치에 끼워진다", () => {
  const first = SYSTEM_PROMPT.split("\n")[0];
  const out = withCustom({ front: "FFF", middle: "MMM", back: "BBB" });
  assert.ok(out.startsWith("FFF") && out.endsWith("BBB"));
  assert.ok(out.indexOf(first) < out.indexOf("MMM") && out.indexOf("MMM") < out.indexOf("Return ONE JSON"));
  assert.equal(withCustom(null), SYSTEM_PROMPT);
  assert.equal(buildMessages({ bot: "b", newest: { index: 0, text: "x" } })[0].content, SYSTEM_PROMPT + "\n" + humanRules({}));   // 가칭이 없으면 가칭 규칙도 없음
  // v1.8.3: 추가 규칙(사람다운 기억·게이지)이 붙어도 '뒤' 프롬프트는 맨 끝, '앞'은 맨 앞
  const withExtra = buildMessages({ bot: "b", newest: { index: 0, text: "x" }, custom: { front: "FFF", back: "BBB" }, suggestGauge: true, beliefsOn: true })[0].content;
  assert.ok(withExtra.startsWith("FFF") && withExtra.endsWith("BBB"));
  assert.ok(withExtra.includes("`belief`") && withExtra.includes("`talk`"));
  const s = { customPrompts: normalizeCustomPrompts([{ ...mk("middle", "ZZZ"), stages: ["memory"] }]) };
  assert.ok(customPromptPlain(s, "memory", null, "middle").includes("ZZZ"));
  assert.equal(customPromptPlain(s, "memory", null, "back"), "");
  assert.equal(customPromptPlain(s, "writer", null, "middle"), "");
});
