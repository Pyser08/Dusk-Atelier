import test from "node:test";
import assert from "node:assert/strict";
import { isToggleLore, detectInPrompt, estimateUsed, loreButtonHtml } from "../src/engine/lorelog.js";
const B = "토글을 켜면 들어가는 긴 본문 문장입니다";
test("통째로 토글 조건 안에 있으면 토글 로어북", () => {
  for (const c of [`{{#when::toggle::sfw}}${B}{{/when}}`, `{{#if {{? {{getglobalvar::toggle_sfw}}=1}}}}\n${B}\n{{/if}}`, `{{#if_pure {{equal::{{getglobalvar::toggle_a}}::1}}}}${B}{{/}}`, `@@depth 0\n@@role system\n{{#when::{{getglobalvar::toggle_x}}::is::1}}${B}{{/}}`, `### 규칙\n<rule>\n{{#when::toggle::a}}${B}{{:else}}꺼졌을 때 쓰는 본문이에요{{/when}}\n</rule>`, `{{#when::toggle::a}}{{#if {{getvar::x}}}}${B}{{/if}}{{/when}}`, `{{#when::toggle::a}}${B}{{/when}}\n{{#when::toggle::b}}${B}{{/when}}`]) assert.equal(isToggleLore({ content: c }), true, c);
});
test("일부만 토글이거나 토글이 아니면 보통 로어북", () => {
  for (const c of [B, `${B}\n{{#when::toggle::a}}덧붙는 글{{/when}}`, `{{#if {{getvar::x}}}}${B}{{/if}}`, "toggle이라는 낱말이 본문에 나오는 글", "{{getglobalvar::toggle_a}} 값만 보여 주는 긴 본문입니다", "", "{{#when::toggle::a"]) assert.equal(isToggleLore({ content: c }), false, c);
});
const mk = (comment, content, o = {}) => ({ entry: { comment, content, key: "", mode: "normal", enabled: true, ...o }, src: "모듈 · 설정" });
test("항상 켜짐·키가 있어도 분류는 ‘토글’이고, 꺼진 토글은 안 들어간 것", () => {
  const list = [mk("말투", `{{#when::toggle::a}}${B}{{/when}}`, { alwaysActive: true }), mk("꺼짐", "{{#when::toggle::b}}꺼져 있어서 들어가지 않은 본문입니다{{/when}}", { alwaysActive: true }), mk("키", "{{#when::toggle::c}}키가 있어도 토글로 세는 본문입니다{{/when}}", { key: "마리" }), mk("세계관", "항상 들어가는 세계관 설명 본문입니다", { alwaysActive: true })];
  const r = detectInPrompt(list, `${B}\n키가 있어도 토글로 세는 본문입니다\n항상 들어가는 세계관 설명 본문입니다`);
  assert.deepEqual(r.map((x) => [x.n, x.w]), [["말투", "토글"], ["키", "토글"], ["세계관", "항상 켜짐"]]);
  assert.equal(estimateUsed([list[0]], [])[0].w, "토글");
  const html = loreButtonHtml({ entries: r, method: "prompt" });
  assert.match(html, /📖 로어북 1개 <span style="color:#4fd1c5">· 토글 2개<\/span>/); assert.match(html, /토글 로어북 2개/); assert.ok(html.indexOf("세계관") < html.indexOf("말투"), "토글은 아래에 모음");
  assert.ok(!html.slice(html.indexOf("토글 로어북 2개")).includes("항상 켜짐"));
  const none = loreButtonHtml({ entries: [r[2]], method: "prompt" }); assert.match(none, /📖 로어북 1개<\/summary>/); assert.ok(!none.includes("토글"));
});
