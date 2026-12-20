// 화면 속도 재기(12-20, 폰 버벅임 찾기용): 플러그인 창 오른쪽 위에 작은 표를 띄워 1초에 화면을 몇 번 그렸는지와
// 최근 2초 동안 끊긴 횟수(한 장에 50ms 넘게 걸림)·가장 긴 멈춤을 보여 준다. 끄면 바로 없어지고, 이 창을 닫으면 꺼진다(저장 안 함).
// 재는 일 자체는 매 프레임 시각만 적어 두고 표는 0.5초마다 한 번 고친다(재는 것 때문에 느려지지 않게).
import { h } from './dom.js';

let meter = null;
export const fpsOn = () => !!meter;
export function toggleFps(win, on = !meter) {
  if (!on) { meter?.stop(); meter = null; return false; }
  if (meter) return true;
  const box = h("div", { class: "rb-fps", "aria-live": "off", role: "status",
    style: "position:absolute;top:58px;right:10px;z-index:2147483000;pointer-events:none;padding:6px 10px;border-radius:10px;background:rgba(0,0,0,.72);color:#fff;font:600 12px/1.4 ui-monospace,monospace;white-space:pre" }, "재는 중…");
  win.append(box);
  const times = [];
  let raf = 0, timer = 0, last = performance.now();
  const tick = (t) => { times.push(t - last); last = t; if (times.length > 240) times.shift(); raf = requestAnimationFrame(tick); };
  raf = requestAnimationFrame(tick);
  timer = setInterval(() => {
    let sum = 0, n = 0, jank = 0, worst = 0;
    for (let i = times.length - 1; i >= 0 && sum < 2000; i--) { const d = times[i]; sum += d; n++; if (d > 50) jank++; if (d > worst) worst = d; }
    const fps = sum ? Math.round((n * 1000) / sum) : 0;
    box.textContent = `${fps} fps · 2초간 끊김 ${jank}번\n가장 긴 멈춤 ${Math.round(worst)}ms`;
    box.style.background = jank ? "rgba(180,40,40,.82)" : "rgba(0,0,0,.72)";
  }, 500);
  meter = { stop: () => { cancelAnimationFrame(raf); clearInterval(timer); box.remove(); } };
  return true;
}
