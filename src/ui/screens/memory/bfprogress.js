// 장기기억 애드온: 지난 대화 분석 진행 표시를 화면 밖에 둔다. 다른 창에 갔다 와서 화면을 다시 그려도
//   진행 막대·취소 버튼이 이어서 보이게 한다(분석 자체는 그대로 돈다). 키: 캐릭터 번호|채팅 번호
import { h, replace } from "../../dom.js";
import { btn, progressBar } from "../../kit.js";

const RUN = new Map();
export const bfKey = (ci, ti) => `${ci}|${ti}`;
export const bfRunning = (key) => RUN.has(key);
// 신고 #62: 일시정지·계속·한 단계씩. 분석기는 묶음마다 control.wait()를 기다리고, 429·검열이 이어지면 control.pause(이유)로 스스로 멈춘다
export function createBfControl(onChange = () => {}) {
  let paused = false, steps = 0, reason = "", waiters = [];
  const wake = () => { const w = waiters; waiters = []; for (const f of w) f(); };
  const c = {
    get paused() { return paused; }, get reason() { return reason; },
    pause(why = "") { paused = true; steps = 0; reason = why; onChange(); },
    resume() { paused = false; reason = ""; onChange(); wake(); },
    step() { if (!paused) return; steps++; reason = ""; onChange(); wake(); },
    async wait(signal) {
      while (paused && steps <= 0 && !signal?.aborted) await new Promise((res) => { waiters.push(res); signal?.addEventListener?.("abort", res, { once: true }); });
      if (paused && steps > 0) steps--;
    }
  };
  return c;
}
function paint(r) {
  for (const el of r.els) {
    const c = r.control;
    const cancel = btn("취소", { size: "sm", onClick: () => { r.ctrl.abort(); c.resume(); } });
    const pause = c.paused ? btn("계속", { size: "sm", kind: "primary", onClick: () => c.resume() }) : btn("일시정지", { size: "sm", onClick: () => c.pause() });
    const step = c.paused ? btn("한 단계", { size: "sm", onClick: () => c.step(), title: "묶음 하나만 분석하고 다시 멈춰요" }) : null;
    const state = r.t ? `${r.n}/${r.t} · 실패 ${r.f}${c.paused ? " · 멈춤" : ""}` : c.paused ? "멈춤" : "";
    replace(el, h("div", { class: "rb-bfprog", style: "display:flex;flex-wrap:wrap;gap:6px;align-items:center" }, progressBar(r.t ? Math.round(r.n / r.t * 100) : 0), state ? h("span", { class: "rb-muted" }, state) : null, pause, step, cancel),
      c.reason ? h("p", { class: "rb-muted", style: "margin:6px 0 0" }, c.reason) : null);
  }
}
// 다시 그린 화면의 진행 칸을 붙인다. 진행 중이 아니면 false
export function bfAttach(key, prog) {
  const r = RUN.get(key); if (!r || !prog) return false;
  for (const el of [...r.els]) if (!el.isConnected) r.els.delete(el);
  r.els.add(prog); paint(r); return true;
}
// fn(onProgress) 를 돌리는 동안 진행을 기억한다
// fn(onProgress, control) — control은 분석기에 넘긴다(일시정지·한 단계씩). step: true면 멈춘 채로 시작(직접 한 단계씩)
export async function bfRun(key, ctrl, prog, fn, { step = false } = {}) {
  const r = { n: 0, t: 0, f: 0, ctrl, els: new Set([prog]) };
  r.control = createBfControl(() => paint(r));
  if (step) r.control.pause("‘한 단계’를 누를 때마다 묶음 하나씩 분석해요. ‘계속’을 누르면 끝까지 자동으로 해요");
  RUN.set(key, r); paint(r);
  try { return await fn((n, t, f) => { r.n = n; r.t = t; r.f = f; paint(r); }, r.control); }
  finally { if (RUN.get(key) === r) RUN.delete(key); for (const el of r.els) replace(el); }
}
