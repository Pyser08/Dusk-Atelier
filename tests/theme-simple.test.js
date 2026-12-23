// 12-20 새 꾸미기: 라이트·다크 두 판 + 포인트 색 하나. 예전 저장값은 legacy에 그대로 남는다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { POINTS, POINT_DEFAULT, simpleTheme, pointOf, pointFor, effectiveTheme, kitLook, themeVars, contrastOf } from '../src/ui/theme.js';

test('처음 쓰는 사람: 새 기본 포인트 색, 보관할 예전 값 없음', () => {
  const t = simpleTheme(undefined);
  assert.equal(t.point, POINT_DEFAULT);
  assert.equal(t.v, 3);
  assert.equal(t.skin, "classic");
  assert.equal(t.legacy, undefined);
});

test('예전 값은 지우지 않고 legacy에 통째로 남긴다(한 번만)', () => {
  const old = { v: 2, set: "midnight", a: "#5b7cfa", b: "#3b5bd9", mode: "dark", round: "round", font: "serif", mine: [{ id: "m1", name: "밤", theme: { a: "#111111", b: "#222222" } }], useDark: "m1", skin: "classic", zoom: 110 };
  const t = simpleTheme(old);
  assert.deepEqual(t.legacy, old);
  assert.equal(t.round, "normal");
  assert.equal(t.font, "base");
  assert.equal(t.set, "");
  assert.deepEqual(t.mine, []);
  assert.equal(t.mode, "dark", "밝기는 그대로");
  assert.equal(t.zoom, 110, "글자 크기는 그대로");
  assert.equal(t.point, "#5b7cfa", "묶음을 쓰던 사람은 그 강조 색");
  const again = simpleTheme({ ...t, point: "#3b82f6" });
  assert.deepEqual(again.legacy, old, "다시 바꿔도 처음 보관한 값 그대로");
  assert.equal(again.point, "#3b82f6");
});

test('예전 색 옮기기: 글래스 테마 강조색 · 그라데이션 첫 색 · 고른 강조 색 · 기본은 새 기본색', () => {
  assert.equal(pointOf({ skin: "glass", gtheme: "night" }), "#6ea8ff");
  assert.equal(pointOf({ skin: "glass", gtheme: "dusk" }), POINT_DEFAULT);
  assert.equal(pointOf({ skin: "glass", gtheme: "mine", preset: "teal", a: "#0f766e", b: "#0b5f59" }), "#0f766e");
  assert.equal(pointOf({ skin: "classic", grad: "neon" }), "#22e0c8");
  assert.equal(pointOf({ skin: "classic" }), POINT_DEFAULT);
  assert.equal(pointOf({ v: 3, point: "#ABCDEF" }), "#abcdef");
});

test('포인트 색은 밝기마다 읽을 수 있게 맞춘다', () => {
  for (const [, , c] of POINTS) {
    assert.ok(contrastOf(pointFor(c, "light"), "#ffffff") >= 4.5, `${c} 라이트`);
    assert.ok(contrastOf(pointFor(c, "dark"), "#161619") >= 4.5, `${c} 다크`);
    for (const m of ["light", "dark"]) {
      const v = themeVars(effectiveTheme({ v: 3, point: c }, m), m).vars;
      assert.ok(contrastOf(v["--rb-text"], v["--rb-win"]) >= 4.5);
      assert.ok(contrastOf(v["--rb-acc-text"], v["--rb-surf"]) >= 4.5, `${c} ${m} 강조 글자`);
    }
  }
});

test('새 화면(ui-kit)도 같은 밝기·포인트 색', () => {
  const m = kitLook({ v: 3, point: "#3b82f6", mode: "light" }, "light");   // 달 화면
  assert.ok(m.moon && contrastOf(m.vars["--d-accent-ink"], m.vars["--d-accent"]) >= 4.5);
  const k = kitLook({ v: 3, point: "#3b82f6", mode: "light", look: "classic" }, "light");
  assert.equal(k.theme, "light");
  assert.equal(k.vars["--d-accent"], pointFor("#3b82f6", "light"));
  assert.ok(contrastOf(k.vars["--d-accent-ink"], k.vars["--d-accent"]) >= 4.5);
  assert.equal(kitLook(undefined, undefined).theme, "dark");
});
