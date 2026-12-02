import test from "node:test";
import assert from "node:assert/strict";
import { tonesOf, parseHex, colorOf, setColor } from "../src/engine/pcolor.js";
import { extraFrom, applyExtra } from "../src/engine/memextra.js";

test("색 보정: 너무 어둡거나 흐린 색도 밝은·진한 두 단계가 범위 안", () => {
  for (const c of ["#000000", "#ffffff", "#5b78e6", "#101010", "#ffe0f0"]) {
    const t = tonesOf(c); assert.ok(t, c);
    const L = (hex) => { const n = parseInt(hex.slice(1), 16); const r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255; return (Math.max(r, g, b) + Math.min(r, g, b)) / 2 / 255 * 100; };
    assert.ok(L(t.light) >= 60 && L(t.light) <= 82, `${c} light ${t.light}`);
    assert.ok(L(t.dark) >= 38 && L(t.dark) <= 60, `${c} dark ${t.dark}`);
  }
  assert.equal(parseHex("abc"), "#aabbcc"); assert.equal(parseHex("zz"), null);
});

test("기록기 color 줄 → 저장, 사용자 색은 덮지 않음", () => {
  const f = { extra: {} };
  const rep = extraFrom("color|시로코|#5B78E6|스틸 블루|은발·푸른 눈\ncolor|{{user}}|#ff0000|빨강|x", (n) => n);
  assert.equal(rep.length, 1);
  applyExtra(f, rep, { turn: 3 });
  assert.equal(colorOf(f, "시로코").c, "#5b78e6");
  assert.equal(colorOf(f, "시로코").name, "스틸 블루");
  setColor(f, "시로코", { c: "#ff8800", label: "주황" });
  applyExtra(f, extraFrom("color|시로코|#00ff00|초록|x", (n) => n), { turn: 4 });
  assert.equal(colorOf(f, "시로코").c, "#ff8800");
});
