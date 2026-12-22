// 12-22 처음 쓰는 사람: 안 받은 기능도 메뉴에 보이고, 누르면 받아서 열린다
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { TABS, setAddonCheck, tabHidden, tabMissing } from "../src/ui/tabs.js";
import { openTab } from "../src/ui/opentab.js";

const setup = (idx = {}) => {
  const on = new Set(), log = [];
  setAddonCheck((id) => on.has(id));
  const ctx = { prefs: { ui: {} }, toast: (t) => log.push(["toast", t]), go: (id) => log.push(["go", id]),
    addons: { getIndex: async () => idx, install: async (id) => { log.push(["install", id]); on.add(id); }, setOn: async (id) => { log.push(["setOn", id]); on.add(id); } } };
  return { ctx, on, log };
};
test("메뉴에 보이는 탭마다 쉬운 한 줄 설명이 있다", () => {
  for (const t of TABS.filter((x) => !x.mobileOnly && !x.retired && !x.dev && !x.exp)) assert.ok(t.short && t.short.length <= 22, t.id);
});
test("안 받은 기능은 '받을 수 있음', 개발 중단·개발자용은 아님", () => {
  setup(); const by = (id) => TABS.find((t) => t.id === id);
  for (const id of ["memory", "characters", "aibot"]) { assert.equal(tabMissing(by(id), {}), true, id); assert.equal(tabHidden(by(id), {}), true); }
  for (const id of ["provider", "dev", "settings", "home", "cocoa"]) assert.equal(tabMissing(by(id), {}), false, id);
});
test("받은 기능은 묻지 않고 바로 연다", async () => {
  const { ctx, on, log } = setup(); on.add("memory");
  assert.equal(await openTab(ctx, "memory"), true); assert.deepEqual(log, [["go", "memory"]]);
});
test("켜져 있는데 아직 시작 전이면 다시 받지 않고 기다렸다 연다", async () => {
  const { ctx, on, log } = setup({ memory: { on: true } }); setTimeout(() => on.add("memory"), 20);
  assert.equal(await openTab(ctx, "memory", null, { wait: 1000, step: 5 }), true);
  assert.ok(!log.some(([k]) => k === "install" || k === "setOn")); assert.deepEqual(log.at(-1), ["go", "memory"]);
});
test("끝내 시작하지 않으면 열지 않고 새로고침을 안내한다", async () => {
  const { ctx, log } = setup({ memory: { on: true } });
  assert.equal(await openTab(ctx, "memory", null, { wait: 20, step: 5 }), false); assert.match(log.at(-1)[1], /새로고침/);
});
test("홈 바로가기: 3D 카드가 기본이고, 위의 버튼으로 바꾼 2D 모습은 저장된다", () => {
  const src = fs.readFileSync(new URL("../src/ui2/screens/home2/Home.jsx", import.meta.url), "utf8");
  assert.match(src, /useState\(\(\) => ctx\.prefs\?\.ui\?\.homeFlat\)/); assert.match(src, /saveUi\?\.\(\{ homeFlat: v \}\)/);
  assert.ok(src.indexOf('id="rb-home-flat"') > 0 && src.indexOf('id="rb-home-flat"') < src.indexOf("<CoverFlow className"));
});
test("신고 #317: 설정의 옛 자리 줄은 기억 탭 안쪽 자리까지 넘긴다", async () => {
  const { GROUPS } = await import("../src/ui2/settings/defs.js");
  const rows = GROUPS.flatMap((g) => g.soon ?? []).filter((r) => r[2] === "memory");
  assert.ok(rows.length); for (const r of rows) assert.ok(r[3], r[0]);
  assert.equal(rows.find((r) => r[0] === "주입 로어 편집")[3], "lore");
  assert.match(fs.readFileSync(new URL("../src/ui/screens/memory/index.js", import.meta.url), "utf8"), /j === "lore"/);
});
