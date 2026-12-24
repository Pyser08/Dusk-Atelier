import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fabIcon } from "../src/data/fabicons.js";

// 리스 화면에 직접 그리는 파일들. 실제로 띄워 누르는 시험은 tests/e2e/run-hostrules.mjs
const FILES = ["data/fabmoon.js", "data/fabdock.js", "data/floatbtn.js", "data/stealth-shell.js", "data/stealth-apply.js", "data/themes.js", "data/latebox.js", "data/cacheview.js", "data/namelinks.js", "data/cardoverlay.js", "data/menuorder.js", "data/turninfo.js", "ui/cachefx.js", "ui/hostupdate.js"];
const lines = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8").split("\n").map((l, i) => [i + 1, l.replace(/\/\/.*$/, "").replace(/\/\*.*?\*\//g, "")]);
test("리스 화면 요소에 없는 기능을 부르지 않는다(부르면 실기기에서만 멈춘다)", () => {
  for (const f of FILES) for (const [n, l] of lines(f)) assert.doesNotMatch(l, /\.(removeAttribute|getChecked|getValue|insertBefore|closest)\(/, `${f}:${n}`);
});
test("setInnerHTML에 x-* 표시를 넣고 믿지 않는다(리스가 지운다) → 자리로 찾거나 createElement로", () => {
  for (const f of FILES) for (const [n, l] of lines(f)) { const m = l.match(/setInnerHTML\(([\s\S]*)/); if (m) assert.doesNotMatch(m[1], /<[a-z][^>]*\sx-[a-z-]+=/, `${f}:${n}`); }
});
test("떠 있는 달의 버튼은 모두 그림이 있다", () => {
  for (const k of ["home", "ask", "map", "move", "me", "quick", "wiki", "line", "find", "turns", "auto", "gen", "bag", "mem", "fair", "edit"]) assert.match(fabIcon(k, 23), /^<svg/, k);
});
