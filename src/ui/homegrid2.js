// 새 홈(UI 리뉴얼 home2) 위젯 격자: 위젯 목록·크기·기본 배치, 옛 홈 배치에서 옮겨 오기(DOM 없음).
// 계산(맞추기·겹침 풀기·칸에 붙기)은 옛 홈과 같은 homegrid.js를 쓰고, 저장도 같은 칸 prefs.ui.homeGrid[6|2]에 한다.
// 새 홈은 바로가기 5개를 커버 플로우 하나(sc)로, 숫자 4칸을 막대 하나(nums)로 묶는다. 나머지 위젯 id는 옛 홈과 같다.
import { fitSize, normalizeLayout, settle } from "./homegrid.js";

// 한 칸 = 높이 96px, 사이 16px(옛 홈과 같음)
export var CELL = 96, GAP = 16;

// 크기 범위(칸): min [w, h], max [w, h]. autoH = 높이는 내용에 맞춤(저장하지 않고 그때그때)
export var HOME2_SIZES = {
  sc: { min: [2, 3], max: [6, 4] },      // 바로가기(커버 플로우) — 카드가 잘리지 않는 최소 3줄
  nums: { min: [2, 2], max: [6, 3] },    // 숫자 4칸(넓으면 한 줄, 좁으면 2×2)
  disc: { min: [2, 1], max: [6, 4], autoH: true },   // 추천
  rec: { min: [2, 2], max: [6, 5] },
  cont: { min: [2, 1], max: [6, 3] },
  qs: { min: [2, 3], max: [3, 10] },     // 빠른 설정(길면 안에서 스크롤). 기본 5줄(12-20: 7줄은 너무 컸다)
  cache: { min: [2, 2], max: [3, 8] },
  add: { min: [2, 2], max: [6, 60], autoH: true }
};
// 홈에 놓이는 위젯. 빠른 설정(qs)·애드온(add)·캐시·PDF(cache)는 12-20부터 꺼내는 판(머리 버튼·폰 손잡이)으로만 연다 —
// 크기표에는 남겨 두어 예전 저장값이 있어도 깨지지 않고, 저장할 때도 그 자리는 그대로 남는다(keepUnseen).
export var HOME2_IDS = ["sc", "nums", "disc", "rec", "cont"];
// 폰(2칸)에서 반 칸(한 칸 너비)으로 줄일 수 있는 위젯(3부, 12-20). 바로가기·숫자·애드온은 반 칸이면 내용이 안 들어가 두 칸만.
export var NARROW_HALF = ["rec", "cont", "disc", "qs", "cache"];
// 칸 수에 맞는 크기 범위표
export function sizesFor(cols) {
  if (cols !== 2) return HOME2_SIZES;
  const out = {};
  for (const [id, s] of Object.entries(HOME2_SIZES)) out[id] = NARROW_HALF.includes(id) ? { ...s, min: [1, s.min[1]] } : s;
  return out;
}

var row = (a) => ({ id: a[0], x: a[1], y: a[2], w: a[3], h: a[4] });
// 넓은 화면: 바로가기 4칸 + 숫자 2칸(2×2), 그 아래 추천 한 줄, 최근 기록·이어서 하기 반씩(12-20 빠른 설정·애드온·캐시는 꺼내는 판으로)
export var HOME2_DEFAULT = {
  6: [["sc", 0, 0, 4, 3], ["nums", 4, 0, 2, 3], ["disc", 0, 3, 6, 1], ["rec", 0, 4, 3, 3], ["cont", 3, 4, 3, 3]],
  2: [["sc", 0, 0, 2, 3], ["nums", 0, 3, 2, 3], ["disc", 0, 6, 2, 2], ["rec", 0, 8, 2, 3], ["cont", 0, 11, 2, 2]]
};
export var home2Default = (cols) => (HOME2_DEFAULT[cols] ?? HOME2_DEFAULT[2]).map(row);

// 옛 홈 위젯 → 새 홈 위젯 묶음
export var OLD_GROUPS = { sc: ["imp", "mem", "man", "wrk", "bug"], nums: ["n1", "n2", "n3", "n4"] };

// 옛 홈 배치를 새 홈 위젯으로: 같은 id는 그 자리 그대로, 바로가기·숫자는 옛 칸들을 감싸는 자리에 하나로.
// 옛 칸이 하나도 없으면(사용자가 다 숨김) 새 위젯도 숨김. 옛 위젯 칸은 그대로 남긴다(정리할 때 빠지고, 저장할 때 다시 붙는다).
export function fromOldLayout(saved) {
  const L = (Array.isArray(saved) ? saved : []).filter((i) => i && typeof i.id === "string");
  const out = L.map((i) => ({ ...i }));
  for (const [id, olds] of Object.entries(OLD_GROUPS)) {
    if (L.some((i) => i.id === id)) continue;
    const g = L.filter((i) => olds.includes(i.id));
    if (!g.length) continue;
    const x = Math.min(...g.map((i) => i.x)), y = Math.min(...g.map((i) => i.y));
    out.push({ id, x, y, w: Math.max(...g.map((i) => i.x + i.w)) - x, h: Math.max(...g.map((i) => i.y + i.h)) - y });
  }
  return out;
}

// 새 홈이 읽을 배치(정리 전): 저장값이 없으면 새 기본 배치, 새 홈에서 한 번이라도 꾸며 저장했으면(done[칸 수]) 저장값 그대로,
// 아니면 옛 홈 배치에서 옮겨 온다(읽기만 하고 저장은 꾸밀 때만).
export function home2Source(saved, cols, done = {}) {
  const L = saved?.[cols];
  if (!Array.isArray(L) || !L.length) return home2Default(cols);
  return done?.[cols] ? L : fromOldLayout(L);
}

// 정리까지: 보일 수 있는 위젯(avail)만, 크기 맞추고 겹침 풀기
export function home2Layout(saved, cols, avail, done = {}) {
  return normalizeLayout(home2Source(saved, cols, done), cols, avail, sizesFor(cols), home2Default);
}

// 칸 → 픽셀(격자 안쪽 너비 width 기준)
export function cellBox(it, cols, width, cell = CELL, gap = GAP) {
  const cw = (width - gap * (cols - 1)) / cols;
  return { left: it.x * (cw + gap), top: it.y * (cell + gap), width: it.w * cw + (it.w - 1) * gap, height: it.h * cell + (it.h - 1) * gap };
}

// 내용 높이(px)에 맞는 줄 수(autoH)
export function rowsFor(id, px, cell = CELL, gap = GAP) {
  const s = HOME2_SIZES[id] ?? { min: [1, 1], max: [6, 60] };
  return Math.max(s.min[1], Math.min(s.max[1], Math.ceil((px + gap) / (cell + gap))));
}

// 폰(좁은 화면, 2칸): 높이는 칸 수가 아니라 내용 높이 그대로 쓰고, 위에서부터 빈틈없이 쌓는다.
// 차례·가로 자리(x, w)는 저장된 배치를 따르고, 세로는 각 칸 줄의 바닥에 이어 붙인다(위젯 안 스크롤 없음).
// heights = { id: 내용 높이 px }(아직 모르면 저장된 줄 수로 어림). 돌려줌: { boxes: { id: {left,top,width,height} }, height }
export function flowLayout(list, heights, cols, width, gap = GAP, cell = CELL) {
  const cw = (width - gap * (cols - 1)) / cols, bottom = Array(cols).fill(0), boxes = {};
  for (const it of [...list].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const x = Math.min(it.x, cols - 1), w = Math.max(1, Math.min(it.w, cols - x));
    const span = bottom.slice(x, x + w), top = Math.max(...span);
    const h = Math.round(heights[it.id] ?? it.h * cell + (it.h - 1) * gap);
    boxes[it.id] = { left: x * (cw + gap), top, width: w * cw + (w - 1) * gap, height: h };
    for (let c = x; c < x + w; c++) bottom[c] = top + h + gap;
  }
  return { boxes, height: Math.max(0, Math.max(...bottom) - gap) };
}

// ── 끌어 옮기기(2부) ──
// 넓은 화면: 위젯 하나를 칸 (x, y)로 옮기고, 나머지는 겹치지 않게 밀고 빈 곳은 당긴다. 새 목록을 돌려줌(원본은 그대로).
export function moveTo(list, id, x, y, cols) {
  const L = list.map((i) => ({ ...i })), it = L.find((i) => i.id === id);
  if (!it) return L;
  it.x = Math.max(0, Math.min(cols - it.w, Math.round(x)));
  it.y = Math.max(0, Math.round(y));
  return settle(L, it);
}
// 폰(흐름): 위젯 하나를 k번째 차례로 넣는다(다른 위젯들 중 k개 다음). 반 칸(w=1) 위젯은 x(0·1)로 왼쪽·오른쪽.
// 저장값은 칸 배치 그대로(옛 홈 2칸과 같은 칸)라, 차례대로 줄을 다시 매기고 빈 곳은 당긴다.
export function flowInsert(list, id, k, x = 0) {
  const it0 = list.find((i) => i.id === id);
  if (!it0) return list.map((i) => ({ ...i }));
  const others = list.filter((i) => i.id !== id).map((i) => ({ ...i })).sort((a, b) => a.y - b.y || a.x - b.x);
  const it = { ...it0, x: it0.w >= 2 ? 0 : Math.max(0, Math.min(1, x)) };
  const order = [...others.slice(0, k), it, ...others.slice(k)];
  order.forEach((i, n) => { i.y = n * 1000; });   // 차례만 남기고
  return settle(order);                            // 위로 당기면 같은 줄 반 칸끼리는 나란히 선다
}
// 폰(흐름)에서 끄는 위젯 가운데 높이(px)로 몇 번째 차례인지: 시작할 때 다른 위젯들의 가운데보다 아래인 개수
export function flowIndex(boxes, order, id, centerY) {
  return order.filter((o) => o !== id && boxes[o]).filter((o) => boxes[o].top + boxes[o].height / 2 < centerY).length;
}

// ── 크기 바꾸기(3부) ──
// 위젯 하나를 w×h 칸으로(크기 범위·칸 안으로 맞춤), 나머지는 겹치지 않게 밀고 당긴다. 새 목록(원본 그대로)
export function resizeTo(list, id, w, h, cols) {
  const L = list.map((i) => ({ ...i })), n = L.findIndex((i) => i.id === id);
  if (n < 0) return L;
  const it = fitSize({ ...L[n], w, h, x: L[n].x }, cols, sizesFor(cols));
  if (it.x + it.w > cols) it.x = Math.max(0, cols - it.w);
  L[n] = it;
  return settle(L, it);
}
// 폰(흐름): 너비만(한 칸·두 칸). 차례는 그대로, 반 칸이면 x(왼쪽 0·오른쪽 1)를 지킨다
export function flowResize(list, id, w) {
  const it = list.find((i) => i.id === id);
  if (!it) return list.map((i) => ({ ...i }));
  const s = sizesFor(2)[id] ?? { min: [1, 1] };
  const nw = Math.max(Math.min(s.min[0], 2), Math.min(2, Math.round(w)));
  const order = [...list].sort((a, b) => a.y - b.y || a.x - b.x), k = order.findIndex((i) => i.id === id);
  // 반 칸이 되면: 바로 앞 위젯이 왼쪽 반 칸이면 그 옆(오른쪽)에, 아니면 왼쪽에
  const prev = order[k - 1], x = nw >= 2 ? 0 : (prev && prev.w === 1 && prev.x === 0 ? 1 : Math.min(it.x, 1) && it.w === 1 ? it.x : 0);
  const L = list.map((i) => (i.id === id ? { ...i, w: nw, x } : { ...i }));
  return flowInsert(L, id, k, x);
}

// ── 숨기기·다시 놓기·기본 배치(4부) ──
// 숨기기: 목록에서 빼고 빈 곳은 당긴다(저장하면 그 칸 수에서 숨김으로 남는다 — home2Grid 표시가 있으면 다시 안 생김)
export function hideWidget(list, id) {
  return settle(list.filter((i) => i.id !== id).map((i) => ({ ...i })));
}
// 다시 놓기: 기본 배치의 크기로 맨 아래에(없으면 최소 크기)
export function showWidget(list, id, cols) {
  if (list.some((i) => i.id === id)) return list.map((i) => ({ ...i }));
  const d = home2Default(cols).find((i) => i.id === id), s = sizesFor(cols)[id] ?? { min: [cols, 1] };
  const bottom = list.reduce((m, i) => Math.max(m, i.y + i.h), 0);
  const it = fitSize({ id, x: 0, y: bottom, w: d?.w ?? s.min[0], h: d?.h ?? s.min[1] }, cols, sizesFor(cols));
  return settle([...list.map((i) => ({ ...i })), it]);
}
// 기본 배치로: 지금 보일 수 있는 위젯만
export function resetLayout(cols, avail) {
  return normalizeLayout(home2Default(cols), cols, avail, sizesFor(cols), home2Default);
}
