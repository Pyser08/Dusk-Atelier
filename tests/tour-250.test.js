// 2.5.0: 첫 둘러보기·화면별 ? 안내가 새 메뉴(왼쪽 아이콘 줄·폰 아래 탭)와 새 기억 화면을 가리키는지
import { test } from "node:test";
import assert from "node:assert/strict";
import { TOUR, TOUR_VER, visibleTour } from "../src/ui/tour.js";
import { SCREEN_TOURS, screenTourKey, screenTourSteps } from "../src/ui/screentours.js";

test("첫 둘러보기는 새 메뉴 순서(홈·오른쪽 사이드바 2장·기억·관리·작업실·찾기·설정·?)로 10장", () => {
  assert.equal(TOUR.length, 10);
  assert.deepEqual([TOUR[2].target[0], TOUR[3].panel], ["#rb-home-pull", true]);
  assert.equal(visibleTour({}).length, 8, "새 홈이 없으면 사이드바 두 장은 뺀다");
  assert.equal(visibleTour({ homePanel() {} }).length, 10);
  assert.ok(TOUR_VER >= 4);
  const keys = TOUR.flatMap((s) => s.target ?? []).join(" ");
  for (const k of ["home", "section:memory", "section:manage", "section:work", "find", "settings"]) assert.ok(keys.includes(`data-key="${k}"`), k);
  assert.ok(!TOUR.some((s) => s.tab), "옛 탭 단추(data-tab)를 가리키지 않는다");
  assert.ok(!TOUR.some((s) => /더보기/.test(s.title)));
});

test("기억 탭 안쪽 화면마다 ? 안내가 따로 있다", () => {
  const ctx = (mem) => ({ state: { tab: "memory", mem } });
  assert.equal(screenTourKey(ctx({ page: "home" })), "memory:home");
  assert.equal(screenTourKey(ctx({ page: "home", inner: "settings" })), "memory:home:settings");
  assert.equal(screenTourKey(ctx({ page: "home", inner: "wiki5" })), "memory:home");
  assert.equal(screenTourKey(ctx({ page: "detail", inner: "settings" })), "memory:detail");
  const st = screenTourSteps(ctx({ page: "home", inner: "settings" }));
  assert.match(st[0].title, /장기 기억 설정/);
  assert.ok(SCREEN_TOURS.settings2?.length >= 3);
  // 옛 화면 선택자가 남지 않았다
  const all = JSON.stringify(SCREEN_TOURS);
  for (const old of [".rb-mem-statuscard", ".rb-mem4-tabs", "#rb-mem-tab-opt", ".rb-mem-sectabs", "#rb-pot-tabs", "#rb-erosync-tabs", ".rb-scard .has-seg"]) assert.ok(!all.includes(old), old);
});
