// 12-16 캐시 적중 이펙트: 단계·콤보·HTML 조각·켜기 저장
import test from "node:test";
import assert from "node:assert/strict";
import { fxTier, fxHtml, nextCombo, createCacheFx, FX_KEY } from "../src/ui/cachefx.js";

const seq = () => { let i = 0; return () => ((i++ * 0.37) % 1); };

test("단계: 40% 이하는 깨짐이라 무시, 41~69 반짝, 100은 PERFECT (12-17)", () => {
  assert.deepEqual([0, 40, 41, 69, 70, 80, 81, 90, 91, 99, 100].map(fxTier), [-1, -1, 0, 0, 2, 2, 3, 3, 4, 4, 5]);
  assert.equal(fxTier(NaN), -1);
});

test("HTML: 60% 미만은 빈 글, 금화는 70~90%에만", () => {
  assert.equal(fxHtml({ pct: 40, rnd: seq() }), "");
  for (const p of [70, 80, 81, 90]) assert.match(fxHtml({ pct: p, rnd: seq() }), /dfx-c/);
  for (const p of [65, 91, 97, 100]) assert.doesNotMatch(fxHtml({ pct: p, rnd: seq() }), /dfx-c/);
  assert.match(fxHtml({ pct: 97, rnd: seq() }), /LEGENDARY|L<\/span>/);
  assert.match(fxHtml({ pct: 100, rnd: seq() }), /dfx-st/);
});

test("HTML: 글은 이스케이프하고 스크립트·이벤트 속성이 없다", () => {
  const h = fxHtml({ pct: 85, sub: "<img onerror=x>", rnd: seq() });
  assert.doesNotMatch(h, /<img|<script/);
  assert.match(h, /&lt;img/);
});

test("콤보: 이어진 턴만 세고, 깨지면 BREAKER", () => {
  let c = 0, r;
  r = nextCombo(c, { pct: 0, warm: false }); assert.equal(r.show, null); c = r.combo;
  r = nextCombo(c, { pct: 90, warm: true }); assert.deepEqual(r, { combo: 1, show: "hit" }); c = r.combo;
  r = nextCombo(c, { pct: 96, warm: true }); assert.deepEqual(r, { combo: 2, show: "hit" }); c = r.combo;
  r = nextCombo(c, { pct: 10, warm: true }); assert.deepEqual(r, { combo: 0, show: "break" });
  assert.deepEqual(nextCombo(1, { pct: 10, warm: true }), { combo: 0, show: null });
  assert.deepEqual(nextCombo(3, { pct: 45, warm: true }), { combo: 4, show: "hit" }, "12-17: 41% 이상은 이어짐");
  assert.deepEqual(nextCombo(3, { pct: 40, warm: true }), { combo: 0, show: "break" }, "12-17: 40% 이하는 깨짐");
});

test("기본 꺼짐, 켜면 저장하고 화면 권한을 묻는다, 꺼져 있으면 안 그린다", async () => {
  const store = new Map(), asked = [];
  const api = { pluginStorage: { getItem: async (k) => store.get(k) ?? null, setItem: async (k, v) => { store.set(k, v); } }, requestPluginPermission: async (p) => { asked.push(p); return true; } };
  const fx = createCacheFx(api);
  assert.equal(await fx.load(), false);
  assert.equal(fx.play({ pct: 85, warm: true }), null);
  await fx.set(true);
  assert.equal(store.get(FX_KEY), "on"); assert.deepEqual(asked, ["mainDom"]);
  assert.equal(fx.play({ pct: 85, warm: true }), "hit");
});

test("반전: 91% 이상에서만, 깨짐 글씨에 점 둘·물음표가 늦게 붙고 반전 레전더리로", () => {
  const h = fxHtml({ pct: 97, combo: 4, sub: "적중률 97%", twist: true, rnd: seq() });
  const text = h.replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ");
  assert.match(text, /COMBO BREAKER\.\.\?/); assert.match(text, /콤보 3에서 끊김/); assert.match(text, /반전!! LEGENDARY ×4/);
  assert.match(h, /--d0:0\.9s">\.<\/span><span style="--i:0;--d0:1\.4s">\.<\/span><span style="--i:0;--d0:2s">\?<\/span>/);
  assert.match(text, /인 줄 알았죠\?/);
  assert.doesNotMatch(fxHtml({ pct: 88, twist: true, rnd: seq() }), /dfx-sh|반<\/span>/);
});

test("반전 확률: 처음엔 20%, 한 번 뜬 뒤로는 10%, 100%는 언제나", async () => {
  const store = new Map([["dusk.ui.cacheFx", "on"]]);
  const api = { pluginStorage: { getItem: async (k) => store.get(k) ?? null, setItem: async (k, x) => { store.set(k, x); } } };
  let v = 0.01; const fx = createCacheFx(api, { rand: () => v }); await fx.load();
  assert.equal(fx.play({ pct: 95, warm: true }), "twist");
  assert.equal(fx.play({ pct: 85, warm: true }), "hit");
  await new Promise((r) => setTimeout(r, 0)); assert.equal(store.get("dusk.ui.cacheFxTwist"), "1");
  v = 0.15; assert.equal(fx.play({ pct: 99, warm: true }), "hit");
  const fresh = createCacheFx({ pluginStorage: { getItem: async (k) => (k === "dusk.ui.cacheFx" ? "on" : null), setItem: async () => {} } }, { rand: () => 0.15 }); await fresh.load();
  assert.equal(fresh.play({ pct: 99, warm: true }), "twist");
  const again = createCacheFx(api, { rand: () => 0.15 }); await again.load(); assert.equal(again.play({ pct: 99, warm: true }), "hit");
  v = 0.99; assert.equal(fx.play({ pct: 100, warm: true }), "twist");
});

test("12-17 리스 class 앞붙임(x-risu-)에도 CSS 선택자가 맞는다", async () => {
  const { risuCss, FX_CSS } = await import("../src/ui/cachefx.js");
  const c = risuCss(FX_CSS);
  assert.ok(c.includes(":is(.dfx-b,.x-risu-dfx-b)"));
  assert.ok(!/x-risu-x-risu-/.test(c));
  assert.ok(!/@keyframes[^{]*:is\(/.test(c));   // keyframes 이름은 그대로
  assert.equal(risuCss(".a .b{x:1}"), ":is(.a,.x-risu-a) :is(.b,.x-risu-b){x:1}");
});
