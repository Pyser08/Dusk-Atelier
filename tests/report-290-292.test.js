// 신고 #290-2: 앞서 켜졌던 Dusk가 남긴 이름 표시(x-dusk-hk)를 '이미 단 것'으로 보고 건너뛰어 클릭이 0개 → 펼침으로 바뀌던 것
// 신고 #292: [VNS|…|n=이름|…]·【이름】 표식 안의 이름까지 감싸 다른 모듈 정규식이 깨지던 것
import test from "node:test";
import assert from "node:assert/strict";
import { createCardOverlay } from "../src/data/cardoverlay.js";
import { linkNames } from "../src/engine/namecard.js";

function fakeDoc(els) {
  const has = (el, part) => {
    const nots = [...part.matchAll(/:not\(\[([\w-]+)\^="([^"]*)"\]\)/g)].every(([, a, v]) => !String(el.attrs[a] ?? "\u0000").startsWith(v));
    const base = part.replace(/:not\([^)]*\)/g, "").trim(), cls = el.attrs.class ?? "";
    let m;
    const ok = (m = /^\[data-pid="([^"]*)"\]$/.exec(base)) ? el.attrs["data-pid"] === m[1] : base === "[data-pid]" ? "data-pid" in el.attrs
      : (m = /^\.([\w-]+)$/.exec(base)) ? cls.split(/\s+/).includes(m[1]) : base === '[class*="dusk-pid-"]' ? cls.includes("dusk-pid-") : false;
    return ok && nots;
  };
  const q = (sel) => els.filter((el) => sel.split(/,\s*/).some((p) => has(el, p)));
  return { querySelectorAll: async (sel) => q(sel), querySelector: async (sel) => { const hid = /="([^"]+)"/.exec(sel)?.[1]; return els.find((e) => e.attrs["x-dusk-hk"] === hid) ?? null; } };
}
const elOf = (attrs) => { const e = { attrs: { ...attrs }, setAttribute: async (n, v) => { e.attrs[n] = v; }, addEventListener: async () => {}, removeEventListener: async () => {} }; return e; };
test("#290-2: 앞 Dusk가 남긴 표시가 있어도 새로 켜진 Dusk가 클릭을 단다", async () => {
  const el = elOf({ "data-dusk": "nm", "data-pid": "p1", class: "dusk-pid-p1", "x-dusk-hk": "h1", "data-hk": "h1" }), d = fakeDoc([el]);
  const ov = createCardOverlay({ ensureDoc: async () => d, cardOf: async () => "", pids: () => ["p1"] });
  assert.equal(await ov.hook(), 1); assert.equal(ov.total(), 1); assert.notEqual(el.attrs["x-dusk-hk"], "h1");
  assert.equal(await ov.hook(), 0, "자기가 단 것은 다시 달지 않는다"); ov.stop();
  const ov2 = createCardOverlay({ ensureDoc: async () => d, cardOf: async () => "", pids: () => ["p1"] });
  assert.equal(await ov2.hook(), 1, "또 다시 켜져도"); ov2.stop();
});
test("#292: 다른 모듈 표식 안의 이름은 감싸지 않고 바깥 첫 등장에 단다", () => {
  const P = [{ id: "p1", names: ["우스이 나나"] }, { id: "p2", names: ["옥창수"] }];
  const out = linkNames("[VNS|bg|n=옥창수|e=smile] 【우스이 나나】 \"안녕.\" 옥창수가 우스이 나나를 봤다.", P, { overlay: true });
  assert.ok(out.startsWith("[VNS|bg|n=옥창수|e=smile] 【우스이 나나】 "), out);
  assert.match(out, /data-pid="p2"[^>]*>옥창수<\/span>가/); assert.match(out, /data-pid="p1"[^>]*>우스이 나나<\/span>를/);
  assert.equal(linkNames("[링크](https://x) 옥창수", P, { overlay: true }).includes('data-pid="p2"'), true, "보통 대괄호는 그대로");
});
