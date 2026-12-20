// 화면 속도 재기(12-20, 폰 버벅임 찾기용): 플러그인 창 오른쪽 위에 작은 표를 띄워 1초에 화면을 몇 번 그렸는지와
// 최근 2초 동안 끊긴 횟수(한 장에 50ms 넘게 걸림)·가장 긴 멈춤을 보여 준다. 끄면 바로 없어지고, 이 창을 닫으면 꺼진다(저장 안 함).
// 재는 일 자체는 매 프레임 시각만 적어 두고 표는 0.5초마다 한 번 고친다(재는 것 때문에 느려지지 않게).
// 12-20: 둘째 줄은 원인 가르기 — '긴 작업'(자바스크립트가 50ms 넘게 붙잡음)과 '화면 바뀜'(창 안 DOM이 1초에 몇 번 바뀌나, React 다시 그리기 포함).
//   둘 다 거의 0인데 fps가 낮으면 자바스크립트가 아니라 그리기(GPU: 3D·빛·그림자)가 무거운 것.
// 12-20: 표 아래 단추로 효과를 하나씩 끈다(html[data-dk-off], 새 화면은 tokens.css :host-context, 옛 화면은 아래 style). 숫자가 어떤 단추에서 오르는지 보면 원인이 나온다.
import { h } from './dom.js';

let meter = null;
export const fpsOn = () => !!meter;
export function toggleFps(win, on = !meter) {
  if (!on) { meter?.stop(); meter = null; return false; }
  if (meter) return true;
  const doc = win.ownerDocument, root = doc.documentElement;
  const off = new Set(String(root.getAttribute("data-dk-off") ?? "").split(/\s+/).filter(Boolean));
  const paintOff = () => { if (off.size) root.setAttribute("data-dk-off", [...off].join(" ")); else root.removeAttribute("data-dk-off"); };
  if (!doc.getElementById("rb-fps-style")) doc.head.append(h("style", { id: "rb-fps-style" }, 'html[data-dk-off~="motion"] .rb-win *,html[data-dk-off~="motion"] .rb-win *::before,html[data-dk-off~="motion"] .rb-win *::after{animation-play-state:paused!important;transition:none!important}html[data-dk-off~="shadow"] .rb-win *{box-shadow:none!important}'));
  const stat = h("div", { style: "white-space:pre" }, "재는 중…");
  const tryOn = new Set(String(root.getAttribute("data-dk-try") ?? "").split(/\s+/).filter(Boolean));
  const paintTry = () => { if (tryOn.size) root.setAttribute("data-dk-try", [...tryOn].join(" ")); else root.removeAttribute("data-dk-try"); };
  const TOGGLES = [["3d", "3D"], ["glow", "테두리 빛"], ["ping", "맥박"], ["shadow", "그림자·빛줄"], ["touch", "누르면 빛"], ["motion", "모든 움직임"], ["widgets", "홈 위젯"]];
  const chips = TOGGLES.map(([k, label]) => { const b = h("button", { type: "button", "aria-pressed": off.has(k) ? "true" : "false", onClick: () => { if (off.has(k)) off.delete(k); else off.add(k); paintOff(); b.setAttribute("aria-pressed", off.has(k) ? "true" : "false"); b.style.textDecoration = off.has(k) ? "line-through" : "none"; b.style.opacity = off.has(k) ? ".6" : "1"; },
    style: `pointer-events:auto;border:1px solid rgba(255,255,255,.3);background:transparent;color:#fff;border-radius:99px;padding:3px 8px;font:600 11px/1.3 system-ui,sans-serif;cursor:pointer;text-decoration:${off.has(k) ? "line-through" : "none"};opacity:${off.has(k) ? ".6" : "1"}` }, label); return b; });
  // 켜서 비교하는 단추: 카드를 가볍게(겹·그림자·광택 뺌)
  const TRY = [["lightcard", "카드 가볍게"]];
  for (const [k, label] of TRY) {
    const b = h("button", { type: "button", "aria-pressed": tryOn.has(k) ? "true" : "false", onClick: () => { if (tryOn.has(k)) tryOn.delete(k); else tryOn.add(k); paintTry(); b.setAttribute("aria-pressed", tryOn.has(k) ? "true" : "false"); b.style.background = tryOn.has(k) ? "rgba(255,255,255,.25)" : "transparent"; },
      style: `pointer-events:auto;border:1px dashed rgba(255,255,255,.45);background:${tryOn.has(k) ? "rgba(255,255,255,.25)" : "transparent"};color:#fff;border-radius:99px;padding:3px 8px;font:600 11px/1.3 system-ui,sans-serif;cursor:pointer` }, label);
    chips.push(b);
  }
  // 원인 가르기: 긴 작업(자바스크립트)·DOM 바뀜(다시 그리기) 세기. 새 화면(그림자 DOM) 안도 따로 지켜본다
  let longN = 0, longMax = 0, muts = 0;
  const W = doc.defaultView;
  let po = null;
  try { po = new W.PerformanceObserver((l) => { for (const e of l.getEntries()) { longN++; if (e.duration > longMax) longMax = e.duration; } }); po.observe({ type: "longtask", buffered: false }); } catch { po = null; }
  const mos = [], seen = new WeakSet();
  const watchMut = (node) => { if (seen.has(node)) return; seen.add(node); try { const mo = new W.MutationObserver((rs) => { for (const r of rs) if (!box.contains(r.target)) muts++; }); mo.observe(node, { subtree: true, childList: true, attributes: true, characterData: true }); mos.push(mo); } catch { /* 없음 */ } };
  const findRoots = () => { watchMut(win); for (const el of win.querySelectorAll("[data-dusk-kit]")) if (el.shadowRoot) watchMut(el.shadowRoot); };
  findRoots();
  let tickN = 0;
  const box = h("div", { class: "rb-fps", role: "status", "aria-live": "off",
    style: "position:absolute;top:58px;right:10px;z-index:2147483000;pointer-events:none;width:214px;padding:8px 10px;border-radius:12px;background:rgba(0,0,0,.78);color:#fff;font:600 12px/1.4 ui-monospace,monospace;display:flex;flex-direction:column;gap:6px" },
    stat, h("div", { style: "font:500 11px/1.3 system-ui,sans-serif;opacity:.8" }, "실선 단추는 그 효과를 꺼요(줄 그어짐), 점선 단추는 켜서 비교해요"), h("div", { style: "display:flex;flex-wrap:wrap;gap:4px" }, ...chips));
  win.append(box);
  const times = [];
  let raf = 0, timer = 0, last = performance.now();
  const tick = (t) => { times.push(t - last); last = t; if (times.length > 480) times.shift(); raf = requestAnimationFrame(tick); };
  raf = requestAnimationFrame(tick);
  timer = setInterval(() => {
    let sum = 0, n = 0, jank = 0, worst = 0, sum10 = 0, n10 = 0;
    for (let i = times.length - 1; i >= 0 && sum < 2000; i--) { const d = times[i]; sum += d; n++; if (d > 50) jank++; if (d > worst) worst = d; }
    for (let i = times.length - 1; i >= 0 && sum10 < 4000; i--) { sum10 += times[i]; n10++; }
    const fps = sum ? Math.round((n * 1000) / sum) : 0, fps4 = sum10 ? Math.round((n10 * 1000) / sum10) : 0;
    if (++tickN % 4 === 0) findRoots();   // 새로 열린 화면도 2초마다 찾아 붙는다
    const work = po ? `긴 작업 ${longN}번${longN ? `(최대 ${Math.round(longMax)}ms)` : ""}` : "긴 작업 잴 수 없음";
    stat.textContent = `${fps} fps (4초 평균 ${fps4})\n2초간 끊김 ${jank}번 · 가장 긴 ${Math.round(worst)}ms\n0.5초간 ${work} · 화면 바뀜 ${muts}번`;
    longN = 0; longMax = 0; muts = 0;
    box.style.background = jank ? "rgba(180,40,40,.86)" : "rgba(0,0,0,.78)";
  }, 500);
  meter = { stop: () => { cancelAnimationFrame(raf); clearInterval(timer); po?.disconnect(); for (const mo of mos) mo.disconnect(); box.remove(); off.clear(); paintOff(); tryOn.clear(); paintTry(); } };
  return true;
}
