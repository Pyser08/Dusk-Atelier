// 신고 #334: 새 리스(2026.12.240)에서 스텔스 메뉴가 사라짐 · 화면 어긋남, 신고 #335: 새 화면에서 일기가 안 써짐
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildStealth, PRESET_IDS } from "../src/data/stealth.js";
import { setUserName, watchUserName } from "../src/ui/screens/memory/username.js";

const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("#334 스텔스: 입력줄 안으로 들어온 ☰ 메뉴를 아이콘 버튼으로 보고 숨기거나 눌러 줄이지 않는다", () => {
  for (const id of PRESET_IDS) for (const minimal of [false, true]) {
    const css = buildStealth(id, { minimal }).css, at = `${id}${minimal ? " 가볍게" : ""}`;
    if (!minimal) assert.match(css, /> \.risu-chat-menu \{ position: absolute; right: 0; width: max-content;/, at);   // 가볍게는 입력줄을 건드리지 않는다
    for (const m of css.matchAll(/:is\(div, button\):not\(\.text-input-area\)([^,{]*)/g)) assert.ok(m[1].startsWith(":not(.risu-chat-menu)"), `${at}: 메뉴가 버튼 규칙에 걸린다`);
    assert.doesNotMatch(css, /[>}] *div(?::hover)?, > button/, `${at}: 메뉴를 빼지 않은 규칙`);
    assert.match(css, /\.risu-sidebar, [^{]*\.sidebar-layout-slot \.setting-area \{ background/, `${at}: 새 리스의 옆 목록 바탕`);
  }
});

test("#334 {{user}}: 기억 화면의 보이는 글만 이름으로, 빼라고 한 자리와 저장 칸은 그대로", () => {
  setUserName("미오");
  const text = (v, p) => ({ nodeType: 3, nodeValue: v, parentElement: p }), el = (tagName, skip) => ({ nodeType: 1, tagName, skip, isContentEditable: false });
  const list = [text("{{user}}와 걸었다", el("P")), text("{{user}}는 원문", el("PRE", true)), text("{{user}}", el("TEXTAREA"))];
  const host = { nodeType: 1, tagName: "DIV", isContentEditable: false, ownerDocument: { createTreeWalker: () => { let i = -1; return { nextNode: () => ++i < list.length, get currentNode() { return list[i]; } }; } } };
  watchUserName(host, (p) => !p.skip); setUserName("");
  assert.deepEqual(list.map((t) => t.nodeValue), ["미오와 걸었다", "{{user}}는 원문", "{{user}}"]);
});

test("#334 플러그인 버전은 리스가 쓰는 칸(versionOfPlugin)에서 읽고, 새 화면 설정에 이전 화면의 메뉴 위치를 넣지 않는다", () => {
  const feed = read("src/ui/moonui/managefeed.js"); assert.match(feed, /v: p\.versionOfPlugin/); assert.match(feed, /"displayName", "versionOfPlugin"/);
  assert.match(read("src/ui/moonui/setrows.js"), /filter\(\(d\) => d\.id !== "app\.layout"\)/);
});

test("#335 ctx를 { ...ctx }로 복사해 넘기지 않는다: memory는 그때그때 읽는 칸이라 빠진다", () => {
  const ctx = {}; let M = { store: 1 }; Object.defineProperty(ctx, "memory", { configurable: true, get: () => M });
  assert.equal({ ...ctx }.memory, undefined, "옛 본체(2.6.2까지)의 ctx"); const c = Object.assign(Object.create(ctx), { toast: () => {} }); assert.equal(c.memory.store, 1); M = null; assert.equal(c.memory, null);
  const src = read("src/ui/screens/memory/wikifeed.js"); assert.doesNotMatch(src, /\{ \.\.\.ctx,/); assert.match(src, /openDiary\(Object\.assign\(Object\.create\(ctx\)/);
  assert.match(read("src/main.js"), /defineProperty\(app\.ctx, k, \{ configurable: true, enumerable: true, get:/);
});
