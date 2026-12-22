/** @jsxRuntime automatic */
// 새 홈 위젯 격자(12-18 홈 5차). 배치 계산은 src/ui/homegrid.js·homegrid2.js(옛 홈과 같은 계산, 같은 저장 칸 prefs.ui.homeGrid).
// 넓으면 6칸 격자(칸 크기대로, 넘치는 내용은 위젯 안에서 스크롤), 640px보다 좁으면(폰) 2칸 흐름:
// 폰에서는 위젯 높이가 내용 높이 그대로라 위젯 안 스크롤이 없고, 손가락으로 밀면 화면만 내려간다.
// 가볍게(12-19 폰 버벅임): 자리는 transform만으로 옮기고, 불러오는 동안 생기는 자리 바뀜은 움직이지 않고 바로 놓는다.
// 2부(12-20) 꾸미기: editing이면 위젯 안은 눌리지 않고(inert), 끌어 옮길 수 있다.
//   마우스는 위젯 아무 데나, 손가락은 위젯 위 손잡이로만 끈다(나머지 자리를 밀면 화면이 그대로 스크롤된다).
//   끄는 동안 놓일 자리(점선)가 보이고 다른 위젯들이 통통 튀며 비켜 가며, 놓으면 그 자리로 붙고 바로 저장한다.
//   화면 위·아래 끝 가까이 끌면 저절로 스크롤되고, Esc는 끌기를 그만둔다(제자리로).
// 3부(12-20) 크기: 오른쪽 아래 모서리 손잡이를 끌면 PC는 가로·세로 칸 수, 폰은 너비만(한 칸·두 칸, 반 칸이 되는 위젯만).
//   끄는 동안 위젯 크기가 손을 따라오고, 놓일 크기는 점선으로, 다른 위젯은 비켜 간다.
// 4부(12-20): 위젯 왼쪽 위 ✕로 숨기고(작아지며 사라짐, 되돌리기 알림), 숨긴 위젯은 위쪽 모음에서 + 로 다시 놓는다(맨 아래, 기본 크기).
//   '기본 배치로'는 지금 칸 수의 배치를 처음 모양으로(되돌리기 알림).
// 5부(12-20) 키보드: 꾸미는 중 위젯에 Tab으로 가서 화살표 = 옮기기, Shift+화살표 = 크기(PC 가로·세로, 폰 너비만).
//   폰(흐름)에서 위·아래 = 차례 앞·뒤, 왼쪽·오른쪽 = 반 칸 위젯의 자리. Delete = 숨기기. 바뀐 자리는 화면 읽기 프로그램에 알려 준다.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { EyeOff, GripHorizontal, MoveDiagonal2, MoveHorizontal, Plus, RotateCcw } from "lucide-react";
import { Button, cn, stagger, toast } from "../../../../ui-kit/index.js";
import { GRID_COLS, gridHeight, snapResize } from "../../../ui/homegrid.js";
import { CELL, GAP, HOME2_SIZES, NARROW_HALF, cellBox, flowIndex, flowInsert, flowLayout, flowResize, hideWidget, home2Layout, moveTo, resetLayout, resizeTo, rowsFor, showWidget, sizesFor } from "../../../ui/homegrid2.js";

const NARROW = 640;
const EDGE = 64;   // 화면 끝에서 이만큼(px) 안으로 끌면 저절로 스크롤

// 가장 가까운 스크롤 상자(Shadow DOM 밖까지 거슬러 올라간다)
function scrollParent(el) {
  let n = el;
  while (n) {
    const root = n.getRootNode?.();
    n = n.parentElement ?? (typeof ShadowRoot === "function" && root instanceof ShadowRoot ? root.host : null);
    if (!n) break;
    const oy = getComputedStyle(n).overflowY;
    if ((oy === "auto" || oy === "scroll") && n.scrollHeight > n.clientHeight) return n;
  }
  return document.scrollingElement ?? document.documentElement;
}

// 넓은 화면 배치: autoH 위젯은 내용에 맞춘 줄 수로 늘리고 겹치면 아래를 민다(저장된 y는 그대로)
function fitAuto(list, px) {
  const L = list.map((i) => (HOME2_SIZES[i.id]?.autoH && px[i.id] ? { ...i, h: rowsFor(i.id, px[i.id]) } : i));
  const order = [...L].sort((a, b) => a.y - b.y || a.x - b.x), placed = [];
  const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  return order.map((it) => { const n = { ...it }; while (placed.some((p) => hit(p, n))) n.y++; placed.push(n); return n; });
}

// widgets: [{ id, name, node }] — 지금 보일 수 있는 위젯만. grid: { saved(), done(), save(cols, list, avail) }
// editing: 꾸미기 중인지
export function WidgetGrid({ widgets, grid, editing = false }) {
  const box = useRef(null);
  const [width, setWidth] = useState(0);
  const cols = width && width < NARROW ? GRID_COLS.narrow : GRID_COLS.wide;
  const flow = cols === GRID_COLS.narrow;
  const avail = widgets.map((w) => w.id);
  const availKey = avail.join(",");
  const [list, setList] = useState([]);
  const [px, setPx] = useState({});             // 위젯 내용 높이(px) — 폰 흐름과 넓은 화면의 autoH 위젯이 쓴다(저장 안 함)
  const [preview, setPreviewState] = useState(null); // 끄는 동안의 배치(놓기 전)
  const previewRef = useRef(null);
  const setPreview = (p) => { previewRef.current = p; setPreviewState(p); };
  const [dragId, setDragId] = useState(null);
  const [settling, setSettling] = useState(null); // 방금 놓은 위젯(제자리로 붙는 동안 위에 둔다)
  const [leaving, setLeaving] = useState(null);   // 숨기는 중(작아지며 사라지는 동안)
  const [said, setSaid] = useState("");          // 화면 읽기 프로그램에 알려 줄 말(키보드로 바꿨을 때)
  const drag = useRef(null);
  const cells = useRef({});

  useLayoutEffect(() => {
    const el = box.current; if (!el) return;
    let raf = 0;
    const read = () => { raf = 0; const w = el.clientWidth; setWidth((o) => (o === w ? o : w)); };
    read();
    const ro = new ResizeObserver(() => { if (!raf) raf = requestAnimationFrame(read); });
    ro.observe(el);
    return () => { ro.disconnect(); cancelAnimationFrame(raf); };
  }, []);
  // 칸 수나 보일 수 있는 위젯이 바뀌면 저장값에서 다시 정리한다
  useLayoutEffect(() => { if (width) setList(home2Layout(grid.saved(), cols, avail, grid.done())); }, [cols, availKey, !!width]);   // eslint-disable-line

  // 높이 재기: 관찰기 하나로, 한 프레임에 모아서 한 번만 다시 그린다
  const roRef = useRef(null), els = useRef({}), refFns = useRef({}), pend = useRef({}), raf = useRef(0);
  const ro = () => roRef.current ??= new ResizeObserver((ents) => {
    for (const e of ents) { const id = e.target.dataset.inner; if (id && e.target.isConnected) pend.current[id] = Math.ceil(e.target.offsetHeight); }
    if (!raf.current) raf.current = requestAnimationFrame(() => {
      raf.current = 0; const p = pend.current; pend.current = {};
      setPx((o) => (Object.keys(p).some((k) => o[k] !== p[k]) ? { ...o, ...p } : o));
    });
  });
  const measure = (id) => refFns.current[id] ??= (el) => {
    const old = els.current[id];
    if (old && old !== el) ro().unobserve(old);
    els.current[id] = el;
    if (el) ro().observe(el);
  };

  const base = preview ?? list;
  const layout = useMemo(() => {
    if (!width) return { boxes: {}, height: 0, items: [] };
    if (flow) { const f = flowLayout(base, px, cols, width); return { ...f, items: base }; }
    const items = fitAuto(base, px), rows = gridHeight(items), boxes = {};
    for (const it of items) boxes[it.id] = cellBox(it, cols, width);
    return { boxes, height: rows ? rows * (CELL + GAP) - GAP : 0, items };
  }, [base, px, flow, cols, width]);
  // 꾸미는 중에는 맨 아래에 빈자리를 조금 남겨, 맨 끝으로도 옮길 수 있게
  const height = layout.height + (editing && layout.height ? (flow ? 120 : CELL + GAP) : 0);

  // ── 끌기 ── (끄는 동안 쓰는 값은 늘 지금 그리기의 것: api.current)
  const api = useRef(null);
  const dragTf = (d) => (d.mode === "size" ? `translate(${d.b.left}px,${d.b.top}px)`
    : `translate(${d.b.left + d.cx - d.sx}px,${d.b.top + d.cy - d.sy + (d.sc.scrollTop - d.s0)}px) scale(1.03)`);
  api.current = {
    place() {
      const d = drag.current; if (!d) return;
      const dx = d.cx - d.sx, dy = d.cy - d.sy + (d.sc.scrollTop - d.s0);
      d.el.style.transform = dragTf(d);
      let key, next = null;
      const cw = (width - GAP * (cols - 1)) / cols;
      if (d.mode === "size") {
        if (flow) {
          d.lw = Math.max(cw, Math.min(width, d.b.width + dx));
          d.el.style.width = `${d.lw}px`;
          const w = Math.max(1, Math.min(2, Math.round((d.lw + GAP) / (cw + GAP))));
          key = `${w}`;
          if (key !== d.key) next = flowResize(d.start, d.id, w);
        } else {
          const s = sizesFor(cols)[d.id];
          d.lw = Math.max(cw, Math.min(width - d.b.left, d.b.width + dx));
          d.lh = s?.autoH ? d.b.height : Math.max(CELL, d.b.height + dy);
          d.el.style.width = `${d.lw}px`; d.el.style.height = `${d.lh}px`;
          const r = snapResize(d.it, dx, s?.autoH ? 0 : dy, cw + GAP, CELL + GAP, cols, sizesFor(cols));
          key = `${r.w}x${r.h}`;
          if (key !== d.key) next = resizeTo(d.start, d.id, r.w, r.h, cols);
        }
        if (next) { d.key = key; setPreview(next); }
        return;
      }
      if (flow) {
        const k = flowIndex(d.boxes, d.order, d.id, d.b.top + dy + d.b.height / 2);
        const x = d.b.left + dx + d.b.width / 2 < width / 2 ? 0 : 1;
        key = `${k},${d.it.w >= 2 ? 0 : x}`;
        if (key !== d.key) next = flowInsert(d.start, d.id, k, x);
      } else {
        const ux = (width - GAP * (cols - 1)) / cols + GAP, uy = CELL + GAP;
        const x = Math.max(0, Math.min(cols - d.it.w, Math.round(d.it.x + dx / ux))), y = Math.max(0, Math.round(d.it.y + dy / uy));
        key = `${x},${y}`;
        if (key !== d.key) next = moveTo(d.start, d.id, x, y, cols);
      }
      if (next) { d.key = key; setPreview(next); }
    },
    stop(keep) {
      const d = drag.current; if (!d) return;
      drag.current = null;
      cancelAnimationFrame(d.loop);
      d.el.removeEventListener("pointermove", d.on.move);
      d.el.removeEventListener("pointerup", d.on.up);
      d.el.removeEventListener("pointercancel", d.on.cancel);
      removeEventListener("keydown", d.on.key, true);
      try { d.el.releasePointerCapture(d.pid); } catch { /* 이미 풀림 */ }
      const p = previewRef.current;
      const moved = keep && p && d.key && d.key !== d.key0;
      if (moved) { setList(p); grid.save?.(cols, p, avail); }
      setPreview(null);
      setDragId(null);
      setSettling(d.id);
      setTimeout(() => setSettling((s) => (s === d.id ? null : s)), 450);
    },
  };
  function start(e, id) {
    if (!editing || drag.current) return;
    const touch = e.pointerType !== "mouse";
    if (e.target.closest("[data-hide]") || leaving) return;
    const mode = e.target.closest("[data-resize]") ? "size" : "move";
    if (touch && mode === "move" && !e.target.closest("[data-handle]")) return;   // 손가락은 손잡이로만(나머지는 화면 스크롤)
    if (!touch && e.button !== 0) return;
    const el = cells.current[id], b = layout.boxes[id], it = layout.items.find((i) => i.id === id);
    if (!el || !b || !it) return;
    e.preventDefault();
    try { el.setPointerCapture(e.pointerId); } catch { /* 일부 호스트는 지원 안 함 */ }
    const sc = scrollParent(box.current);
    const order = [...list].sort((a, c) => a.y - c.y || a.x - c.x).map((i) => i.id);
    const on = {
      move: (ev) => { const d = drag.current; if (!d || ev.pointerId !== d.pid) return; d.cx = ev.clientX; d.cy = ev.clientY; api.current.place(); },
      up: () => api.current.stop(true),
      cancel: () => api.current.stop(false),
      key: (ev) => { if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); api.current.stop(false); } },
    };
    const key0 = mode === "size" ? (flow ? `${it.w}` : `${it.w}x${it.h}`) : flow ? `${order.indexOf(id)},${it.w >= 2 ? 0 : it.x}` : `${it.x},${it.y}`;
    drag.current = { id, mode, el, sc, b, it, start: list, lw: b.width, lh: b.height, boxes: layout.boxes, order, on, key0, key: key0,
      sx: e.clientX, sy: e.clientY, cx: e.clientX, cy: e.clientY, s0: sc.scrollTop, loop: 0, pid: e.pointerId };
    el.addEventListener("pointermove", on.move);
    el.addEventListener("pointerup", on.up);
    el.addEventListener("pointercancel", on.cancel);
    addEventListener("keydown", on.key, true);
    setDragId(id);
    setPreview(list);
    const tick = () => {   // 화면 끝 가까이에서는 저절로 스크롤(손을 멈춰도 계속)
      const d = drag.current; if (!d) return;
      const r = d.sc === document.scrollingElement || d.sc === document.documentElement ? { top: 0, bottom: innerHeight } : d.sc.getBoundingClientRect();
      const near = Math.max(EDGE - (d.cy - r.top), EDGE - (r.bottom - d.cy));
      if (near > 0) {
        const before = d.sc.scrollTop;
        d.sc.scrollTop += (d.cy - r.top < EDGE ? -1 : 1) * Math.min(18, 3 + near / 4);
        if (d.sc.scrollTop !== before) api.current.place();
      }
      d.loop = requestAnimationFrame(tick);
    };
    tick();
  }

  useEffect(() => () => { roRef.current?.disconnect(); cancelAnimationFrame(raf.current); api.current?.stop(false); }, []);
  // 꾸미기를 켜면 위젯들이 차례로 통 — 이제 옮길 수 있다는 신호. 끄면 끌던 것도 그만
  useEffect(() => {
    if (!editing) { api.current.stop(false); return; }
    if (box.current) stagger(box.current.querySelectorAll(":scope > [data-w]"), { step: 30, max: 12, duration: 360, kf: [{ scale: 0.96 }, { scale: 1 }] });
  }, [editing]);

  // 숨기기·다시 놓기·기본 배치로: 바로 저장하고, 숨기기·기본 배치는 알림에서 되돌릴 수 있다
  const commit = (next, msg, undo) => {
    setList(next); grid.save?.(cols, next, avail);
    if (msg) toast(msg, undo ? { action: { label: "되돌리기", onClick: () => { setList(undo); grid.save?.(cols, undo, avail); } } } : undefined);
  };
  const hide = (id) => {
    if (leaving) return;
    const before = list, name = widgets.find((x) => x.id === id)?.name ?? "위젯";
    setLeaving(id);
    setTimeout(() => { setLeaving(null); commit(hideWidget(before, id), `${name} 위젯을 숨겼어요`, before); }, 200);
  };
  const show = (id) => commit(showWidget(list, id, cols));
  const reset = () => { const before = list; commit(resetLayout(cols, avail), "기본 배치로 돌렸어요", before); };
  const hidden = widgets.filter((x) => !list.some((i) => i.id === x.id));

  // 키보드(5부): 화살표 = 옮기기, Shift+화살표 = 크기, Delete·Backspace = 숨기기
  const onKey = (e, id) => {
    if (!editing || drag.current || e.target !== cells.current[id]) return;
    const name = widgets.find((x) => x.id === id)?.name ?? "위젯";
    if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); hide(id); return; }
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d) return;
    e.preventDefault();
    const it = list.find((i) => i.id === id); if (!it) return;
    let next;
    if (flow) {
      const order = [...list].sort((a, b) => a.y - b.y || a.x - b.x).map((i) => i.id), k = order.indexOf(id);
      if (e.shiftKey) next = d[0] ? flowResize(list, id, it.w + d[0]) : null;
      else if (d[1]) next = flowInsert(list, id, Math.max(0, Math.min(order.length - 1, k + d[1])), it.x);
      else next = it.w === 1 ? flowInsert(list, id, k, d[0] < 0 ? 0 : 1) : null;
    } else next = e.shiftKey ? resizeTo(list, id, it.w + d[0], it.h + d[1], cols) : moveTo(list, id, it.x + d[0], it.y + d[1], cols);
    const n = next?.find((i) => i.id === id);
    if (!n || JSON.stringify(next) === JSON.stringify(list)) { setSaid(`${name}: 더 갈 수 없어요`); return; }
    commit(next);
    if (flow) { const order = [...next].sort((a, b) => a.y - b.y || a.x - b.x).map((i) => i.id); setSaid(`${name}: ${order.indexOf(id) + 1}번째${n.w === 1 ? (n.x ? ", 오른쪽 반 칸" : ", 왼쪽 반 칸") : ""}`); }
    else setSaid(e.shiftKey ? `${name}: 가로 ${n.w}칸, 세로 ${n.h}줄` : `${name}: ${n.x + 1}열 ${n.y + 1}줄`);
  };

  const ph = dragId ? layout.boxes[dragId] : null;   // 놓일 자리
  // 폰에서 꾸미기가 아닐 때(12-20 실기기: 위젯이 있으면 스크롤이 버벅임): 끌기 장치 없는 평범한 세로 흐름으로 그린다.
  //   자리 계산·절대 위치·transform·위젯마다 높이 재기(ResizeObserver)가 다 빠지고, 브라우저가 보통 글처럼 쌓는다.
  //   모양은 같다: 온 칸은 한 줄을 다 쓰고, 반 칸끼리는 왼쪽·오른쪽 기둥에 따로 쌓인다(flowLayout과 같은 규칙). 사이 간격도 GAP.
  const plain = flow && !editing && !!width;
  const plainRows = () => {
    const rows = [];
    for (const it of [...list].sort((a, b) => a.y - b.y || a.x - b.x)) {
      const w = widgets.find((x) => x.id === it.id); if (!w) continue;
      if (it.w >= 2) { rows.push({ full: it, w }); continue; }
      let last = rows[rows.length - 1];
      if (!last || last.full) rows.push(last = { cols: [[], []] });
      last.cols[Math.min(1, Math.max(0, it.x))].push({ it, w });
    }
    const cell = ({ it, w }) => (
      <div key={it.id} role="listitem" aria-label={w.name} data-w={it.id} data-size={`${it.w}x자동`} data-enter="" className="relative min-w-0 rounded-xl [contain:layout_style]">
        <div className="min-w-0">{w.node}</div>
      </div>
    );
    return rows.map((r, i) => (r.full ? cell({ it: r.full, w: r.w }) : (
      <div key={`r${i}`} role="none" className="grid grid-cols-2 items-start" style={{ columnGap: GAP }}>
        {r.cols.map((c, k) => <div key={k} role="none" className="flex min-w-0 flex-col" style={{ gap: GAP }}>{c.map(cell)}</div>)}
      </div>
    )));
  };
  return (
    <>
    {editing ? (
      <div data-tray="" className="mb-6 flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-line px-3 py-2.5 animate-[dk-pop-in_260ms_var(--ease-pop)]">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-faint"><EyeOff className="size-3.5" />숨긴 위젯</span>
        {hidden.length ? hidden.map((x) => (
          <Button key={x.id} size="sm" variant="secondary" data-add={x.id} onClick={() => show(x.id)} className="animate-[dk-pop-in_240ms_var(--ease-pop)]"><Plus />{x.name}</Button>
        )) : <span className="text-xs text-faint">없음</span>}
        <Button size="sm" variant="ghost" id="rb-home-reset" className="ml-auto" onClick={reset}><RotateCcw />기본 배치로</Button>
        <span className="w-full text-xs text-faint max-sm:hidden">키보드: Tab으로 위젯 고르고 화살표 = 옮기기, Shift+화살표 = 크기, Delete = 숨기기</span>
      </div>
    ) : null}
    <span role="status" aria-live="polite" className="sr-only">{editing ? said : ""}</span>
    <div ref={box} role="list" aria-label="홈 위젯" data-cols={cols} data-flow={flow ? "" : undefined} data-editing={editing ? "" : undefined}
      className={cn("relative w-full", plain && "flex flex-col", editing && "transition-[height] duration-300 [transition-timing-function:var(--ease-out)]")}
      style={plain ? { gap: GAP } : { height }}>
      {plain ? plainRows() : null}
      {ph ? <div aria-hidden="true" data-ph=""
        className="absolute top-0 left-0 rounded-xl border-2 border-dashed border-accent/60 bg-accent-soft transition-[transform,width,height] duration-[420ms] [transition-timing-function:var(--ease-pop)]"
        style={{ transform: `translate(${ph.left}px,${ph.top}px)`, width: ph.width, height: ph.height }} /> : null}
      {width && !plain ? layout.items.map((it) => {
        const w = widgets.find((x) => x.id === it.id);
        const b = layout.boxes[it.id];
        if (!w || !b) return null;
        const auto = flow || !!HOME2_SIZES[it.id]?.autoH;
        const isDrag = dragId === it.id && drag.current?.id === it.id;
        // 끄는 위젯은 손가락을 따라가고(다시 그려져도 그 자리), 나머지는 새 자리로 통통 옮겨 간다
        const tf = isDrag ? dragTf(drag.current) : `translate(${b.left}px,${b.top}px)`;
        return (
          <div key={it.id} ref={(el) => { cells.current[it.id] = el; }} role="listitem" aria-label={w.name}
            data-w={it.id} data-size={flow ? `${it.w}x자동` : `${it.w}x${it.h}`} data-enter="" data-drag={isDrag ? "" : undefined}
            onPointerDown={(e) => start(e, it.id)} onKeyDown={(e) => onKey(e, it.id)} tabIndex={editing ? 0 : undefined}
            aria-roledescription={editing ? "옮길 수 있는 위젯" : undefined} aria-keyshortcuts={editing ? "ArrowUp ArrowDown ArrowLeft ArrowRight Shift+ArrowLeft Shift+ArrowRight Delete" : undefined}
            className={cn("absolute top-0 left-0 min-w-0 rounded-xl [contain:layout_style]",
              editing && "transition-[transform,width,height,box-shadow] duration-[420ms] [transition-timing-function:var(--ease-pop)] outline-2 outline-offset-4 outline-dashed outline-line select-none [@media(hover:hover)]:cursor-grab focus-visible:outline-solid focus-visible:outline-accent",
              isDrag && "z-50 cursor-grabbing opacity-95 shadow-pop outline-accent",
              settling === it.id && !isDrag && "z-40",
              leaving === it.id && "pointer-events-none scale-90 opacity-0")}
            style={{ transform: tf, width: isDrag ? drag.current.lw : b.width, height: isDrag && !flow ? drag.current.lh : b.height, transition: isDrag ? "box-shadow 200ms" : leaving === it.id ? "opacity 180ms var(--ease-out), scale 200ms var(--ease-out)" : undefined }}>
            <div ref={auto ? measure(it.id) : undefined} data-inner={auto ? it.id : undefined} inert={editing}
              className={cn("min-w-0", auto ? "" : "h-full overflow-y-auto overscroll-contain rounded-xl [scrollbar-width:thin]", editing && "pointer-events-none")}>{w.node}</div>
            {editing ? (
              <span data-handle="" aria-hidden="true" title={`${w.name} 옮기기`}
                className={cn("absolute -top-4 left-1/2 z-10 grid h-8 w-14 -translate-x-1/2 cursor-grab place-items-center rounded-full border border-line bg-raised text-sub shadow-pop [touch-action:none] animate-[dk-pop-in_300ms_var(--ease-pop)_backwards]",
                  "before:absolute before:-inset-2 before:content-['']", isDrag && "cursor-grabbing border-accent text-accent")}>
                <GripHorizontal className="size-4" />
              </span>
            ) : null}
            {editing ? (
              <button type="button" data-hide="" aria-label={`${w.name} 숨기기`} title={`${w.name} 숨기기`} onClick={() => hide(it.id)}
                className="dk-press absolute -top-3 -left-3 z-10 grid size-8 place-items-center rounded-full border border-line bg-raised text-sub shadow-pop hover:border-bad/40 hover:text-bad animate-[dk-pop-in_300ms_var(--ease-pop)_60ms_backwards] before:absolute before:-inset-2 before:content-['']">
                <EyeOff className="size-4" />
              </button>
            ) : null}
            {editing && (!flow || NARROW_HALF.includes(it.id)) ? (
              <span data-resize="" aria-hidden="true" title={`${w.name} 크기 바꾸기`}
                className={cn("absolute -right-3 -bottom-3 z-10 grid size-8 place-items-center rounded-full border border-line bg-raised text-sub shadow-pop [touch-action:none] animate-[dk-pop-in_300ms_var(--ease-pop)_120ms_backwards]",
                  "before:absolute before:-inset-2 before:content-['']", flow ? "cursor-ew-resize" : "cursor-nwse-resize", isDrag && drag.current?.mode === "size" && "border-accent text-accent")}>
                {flow ? <MoveHorizontal className="size-4" /> : <MoveDiagonal2 className="size-4" />}
              </span>
            ) : null}
          </div>
        );
      }) : null}
    </div>
    </>
  );
}
