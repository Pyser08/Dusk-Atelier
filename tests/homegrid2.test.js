// 12-18 새 홈(home2) 위젯 격자: 기본 배치·옛 홈 배치 옮겨 읽기·저장 칸 함께 쓰기
import test from "node:test";
import assert from "node:assert/strict";
import { HOME2_IDS, HOME2_SIZES, home2Default, home2Layout, home2Source, fromOldLayout, cellBox, rowsFor, flowLayout, moveTo, flowInsert, flowIndex, resizeTo, flowResize, hideWidget, showWidget, resetLayout } from "../src/ui/homegrid2.js";
import { defaultLayout, overlaps, keepUnseen, normalizeLayout } from "../src/ui/homegrid.js";

test("새 홈 기본 배치는 PC·모바일 모두 겹치지 않고 칸 안에 있고 위젯을 다 담고 크기 범위 안이다", () => {
  for (const cols of [6, 2]) {
    const L = home2Default(cols);
    assert.equal(overlaps(L), false);
    assert.ok(L.every((i) => i.x >= 0 && i.x + i.w <= cols));
    assert.deepEqual(L.map((i) => i.id).sort(), [...HOME2_IDS].sort());
    for (const i of L) { const s = HOME2_SIZES[i.id]; assert.ok(i.w >= Math.min(s.min[0], cols) && i.w <= s.max[0] && i.h >= s.min[1] && i.h <= s.max[1], i.id); }
  }
});

test("저장값이 없으면 새 기본 배치", () => {
  assert.deepEqual(home2Source({}, 6), home2Default(6));
  assert.deepEqual(home2Source(undefined, 2), home2Default(2));
});

test("옛 홈 배치를 옮겨 읽기: 같은 위젯은 그 자리, 바로가기 5칸·숫자 4칸은 감싸는 자리에 하나로", () => {
  const L = home2Layout({ 6: defaultLayout(6) }, 6, HOME2_IDS);
  const at = (id) => L.find((i) => i.id === id);
  assert.equal(overlaps(L), false);
  assert.equal(at("qs"), undefined);                                     // 빠른 설정은 홈 위젯이 아니다(꺼내는 판)
  assert.equal(at("rec").x, 0); assert.equal(at("rec").w, 2);
  assert.deepEqual([at("sc").x, at("sc").w, at("sc").h], [2, 2, 3]);   // 옛 바로가기(2~3열·3줄)
  assert.deepEqual([at("nums").x, at("nums").w], [0, 4]);                // 옛 숫자 4칸(0~3열)
  assert.ok(!L.some((i) => ["imp", "n1", "bug"].includes(i.id)));
});

test("옛 바로가기를 다 숨겼으면 새 바로가기도 숨김", () => {
  const old = defaultLayout(6).filter((i) => !["imp", "mem", "man", "wrk", "bug"].includes(i.id));
  assert.ok(!fromOldLayout(old).some((i) => i.id === "sc"));
});

test("새 홈에서 꾸며 저장한 칸 수는 저장값 그대로(숨긴 위젯을 다시 넣지 않음)", () => {
  const mine = [{ id: "rec", x: 0, y: 0, w: 2, h: 2 }, { id: "imp", x: 2, y: 0, w: 1, h: 1 }];
  const L = home2Layout({ 6: mine }, 6, HOME2_IDS, { 6: true });
  assert.deepEqual(L.map((i) => i.id), ["rec"]);
});

test("저장할 때 못 보이는 위젯(옛 홈 위젯·열린 채팅 없을 때 숫자)의 자리는 남긴다 → 옛 홈 배치가 안 깨짐", () => {
  const prev = [...defaultLayout(6), { id: "nums", x: 0, y: 3, w: 4, h: 2 }];
  const out = keepUnseen([{ id: "rec", x: 0, y: 0, w: 3, h: 2, extra: 1 }], prev, ["rec", "sc"]);
  assert.deepEqual(out[0], { id: "rec", x: 0, y: 0, w: 3, h: 2 });
  assert.ok(out.some((i) => i.id === "imp") && out.some((i) => i.id === "nums"));
  assert.ok(!out.slice(1).some((i) => i.id === "rec" || i.id === "sc"));
  // 옛 홈은 새 위젯을 모르는 위젯으로 빼고 자기 것만 정리한다
  const old = normalizeLayout(out, 6, Object.keys({ imp: 1, mem: 1, rec: 1 }));
  assert.ok(old.every((i) => ["imp", "mem", "rec"].includes(i.id)) && old.some((i) => i.id === "imp"));
});

test("칸 → 픽셀, 내용 높이 → 줄 수", () => {
  assert.deepEqual(cellBox({ x: 1, y: 2, w: 2, h: 3 }, 6, 6 * 100 + 5 * 16), { left: 116, top: 224, width: 216, height: 320 });
  assert.equal(rowsFor("add", 1), 2);          // 최소
  assert.equal(rowsFor("add", 400), 4);        // (400+16)/112 → 4
  assert.equal(rowsFor("disc", 9999), 4);      // 최대
});

test("폰 흐름: 내용 높이 그대로 빈틈없이 쌓고, 반 칸 위젯은 나란히, 모르는 높이는 줄 수로 어림", () => {
  const L = [{ id: "sc", x: 0, y: 0, w: 2, h: 3 }, { id: "rec", x: 0, y: 3, w: 1, h: 3 }, { id: "cont", x: 1, y: 3, w: 1, h: 2 }, { id: "qs", x: 0, y: 6, w: 2, h: 7 }];
  const { boxes, height } = flowLayout(L, { sc: 300, rec: 150, cont: 90 }, 2, 2 * 100 + 16);
  assert.deepEqual(boxes.sc, { left: 0, top: 0, width: 216, height: 300 });
  assert.deepEqual(boxes.rec, { left: 0, top: 316, width: 100, height: 150 });
  assert.deepEqual(boxes.cont, { left: 116, top: 316, width: 100, height: 90 });
  assert.equal(boxes.qs.top, 316 + 150 + 16);                 // 둘 중 더 긴 쪽 아래
  assert.equal(boxes.qs.height, 7 * 96 + 6 * 16);             // 아직 안 잰 높이 → 7줄
  assert.equal(height, boxes.qs.top + boxes.qs.height);
});

test("끌어 옮기기(넓은 화면): 칸으로 옮기면 겹친 위젯은 밀리고 원본은 그대로", () => {
  const L = home2Default(6), before = JSON.stringify(L);
  const out = moveTo(L, "rec", 3, 0, 6);
  assert.equal(JSON.stringify(L), before);
  const rec = out.find((i) => i.id === "rec");
  assert.deepEqual([rec.x, rec.y], [3, 0]);
  assert.ok(!overlaps(out));
  assert.equal(moveTo(L, "sc", 9, -3, 6).find((i) => i.id === "sc").x, 2);   // 칸 밖은 안으로
});

test("끌어 옮기기(폰): k번째 차례로 넣고 반 칸은 나란히, 겹침 없음", () => {
  const L = home2Default(2);
  const out = flowInsert(L, "cont", 0);
  const order = [...out].sort((a, b) => a.y - b.y || a.x - b.x).map((i) => i.id);
  assert.equal(order[0], "cont");
  assert.ok(!overlaps(out));
  const half = [{ id: "rec", x: 0, y: 0, w: 1, h: 3 }, { id: "cont", x: 0, y: 3, w: 1, h: 2 }];
  const o2 = flowInsert(half, "cont", 1, 1);
  assert.deepEqual(o2.find((i) => i.id === "cont"), { id: "cont", x: 1, y: 0, w: 1, h: 2 });
  assert.equal(flowIndex({ a: { top: 0, height: 100 }, b: { top: 116, height: 100 }, c: { top: 232, height: 100 } }, ["a", "b", "c"], "a", 300), 2);
});

test("크기 바꾸기(넓은 화면): 범위 안으로 맞추고 겹친 위젯은 밀린다", () => {
  const L = home2Default(6);
  const out = resizeTo(L, "rec", 4, 4, 6);
  const rec = out.find((i) => i.id === "rec");
  assert.deepEqual([rec.w, rec.h], [4, 4]);
  assert.ok(!overlaps(out));
  const big = resizeTo(L, "rec", 9, 99, 6).find((i) => i.id === "rec");
  assert.deepEqual([big.w, big.h], [6, 5]);         // 최근 기록 최대 6×5
  assert.ok(big.x + big.w <= 6);
  const small = resizeTo(L, "sc", 1, 1, 6).find((i) => i.id === "sc");
  assert.deepEqual([small.w, small.h], [2, 3]);     // 바로가기 최소 2×3
});

test("크기 바꾸기(폰): 반 칸이 되는 위젯만 한 칸으로, 나란히 서고 저장값도 유지", () => {
  const L = home2Default(2);
  const a = flowResize(L, "rec", 1);
  assert.equal(a.find((i) => i.id === "rec").w, 1);
  const b = flowResize(a, "cont", 1);
  const rec = b.find((i) => i.id === "rec"), cont = b.find((i) => i.id === "cont");
  assert.equal(cont.w, 1);
  assert.deepEqual([rec.x, cont.x, rec.y], [0, 1, cont.y]);   // 나란히
  assert.ok(!overlaps(b));
  assert.equal(flowResize(L, "sc", 1).find((i) => i.id === "sc").w, 2);   // 바로가기는 두 칸 그대로
  assert.ok(home2Layout({ 2: b }, 2, HOME2_IDS, { 2: true }).find((i) => i.id === "rec").w === 1);   // 다시 읽어도 반 칸
  void rec;
});

test("숨기기·다시 놓기·기본 배치로: 빈 곳은 당기고, 다시 놓으면 기본 크기로 맨 아래, 기본 배치는 보일 수 있는 것만", () => {
  const L = home2Default(6);
  const h = hideWidget(L, "disc");
  assert.ok(!h.some((i) => i.id === "disc"));
  assert.equal(h.find((i) => i.id === "rec").y, 3);         // 추천 자리만큼 위로
  const back = showWidget(h, "disc", 6), d = back.find((i) => i.id === "disc");
  assert.deepEqual([d.w, d.h], [6, 1]);
  assert.equal(d.y, Math.max(...h.map((i) => i.y + i.h)));
  assert.ok(!overlaps(back));
  assert.deepEqual(resetLayout(6, ["sc", "rec"]).map((i) => i.id), ["sc", "rec"]);
  // 숨긴 채 저장(home2Grid 표시)하면 다시 읽어도 숨김
  assert.ok(!home2Layout({ 6: h }, 6, HOME2_IDS, { 6: true }).some((i) => i.id === "disc"));
});
