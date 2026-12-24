// 2.5.7 화면 다듬기: 지운 것 되돌리기 · 작은 화면 이름표 · 튕기지 않기
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { clearDiceLog, loadDiceLog, restoreDiceLog, DICE_LOG_KEY } from "../src/data/fairplay.js";
import { subLabel } from "../src/ui/tabs.js";

const api = (init = {}) => { const m = new Map(Object.entries(init)); return { pluginStorage: { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); } } }; };
test("판정 기록: 지운 뒤 되돌리면 그대로, 그새 굴린 것도 남는다", async () => {
  const a = api({ [DICE_LOG_KEY]: JSON.stringify({ v: 1, recs: [{ n: 1 }, { n: 2 }] }) });
  const old = await loadDiceLog(a);
  await clearDiceLog(a); assert.deepEqual(await loadDiceLog(a), []);
  await a.pluginStorage.setItem(DICE_LOG_KEY, JSON.stringify({ v: 1, recs: [{ n: 3 }] }));
  await restoreDiceLog(a, old);
  assert.deepEqual((await loadDiceLog(a)).map((x) => x.n), [1, 2, 3]);
});
test("판정 기록 되돌리기도 최근 300개까지만", async () => {
  const a = api(); await restoreDiceLog(a, Array.from({ length: 320 }, (_, n) => ({ n })));
  const l = await loadDiceLog(a); assert.equal(l.length, 300); assert.equal(l.at(-1).n, 319);
});
test("도구 안쪽 화면은 모두 이름표가 있다(위 설명 줄을 되풀이하지 않게)", () => {
  for (const s of ["presets", "chattheme", "themebuilder", "themestudio", "lorelog", "inspector", "sizemeter"]) assert.ok(subLabel("tools", s), s);
});
test("장기 기억: 그릴 안쪽 화면을 그리기 시작할 때 정해 넘긴다", () => {
  const ix = readFileSync(new URL("../src/ui/screens/memory/index.js", import.meta.url), "utf8"), mh = readFileSync(new URL("../src/ui/screens/memory/mhome.js", import.meta.url), "utf8");
  assert.match(ix, /const startSub = m\.homeSub \?\? null/); assert.match(ix, /\{ redraw, startSub \}/); assert.match(mh, /startPage: startSub \?\? m\.homeSub/);
});
