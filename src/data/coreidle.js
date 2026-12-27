// 받아 둔 코어 애드온을 새로고침 없이, 쓰지 않는 틈에 바꾼다(2.8.0~). 바꾸는 일은 시작점(src/boot/coreaddon.js)의 apply가 하고, 여기서는 '지금 해도 되는가'만 본다.
// 리스에는 Dusk만 다시 켜는 길이 없어 다른 플러그인도 함께 다시 켜진다(리스 설정에서 플러그인 하나를 켜고 끌 때와 같다). 그래서
// - 답변을 기다리거나 받는 중, Dusk의 AI 일이나 저장이 도는 중, Dusk나 다른 플러그인 창이 떠 있는 동안에는 하지 않는다(쓰던 글이 사라질 수 있다)
// - 리스 화면을 볼 수 없으면(권한 없음) 다른 창이 떠 있는지 알 수 없으니 하지 않는다 → 다음에 리스를 열 때 바뀐다. 여기서 권한을 새로 묻지 않는다
// - 같은 버전은 한 번만 해 본다(바뀌지 않는데 되풀이해 다시 켜지 않게)
import { lastChunk } from "./genstate.js";

export const IDLE_KEY = "dusk.core.idle.v1";
const MIN = 60e3, TICK = MIN;
export const QUIET = { hidden: 2 * MIN, shown: 5 * MIN, blind: 15 * MIN, reply: 15 * MIN };
// 요청이 나간 시각. 요청 훅을 리스에 다는 곳(main.js)이 감싼다. 훅이 하나도 없으면 요청을 알 길이 없다(genstate.js에 두면 애드온까지 다시 빌드해야 해서 여기 둔다)
let lastReqAt = 0, reqHook = false;
export const watchRequests = (fn) => { reqHook = true; return typeof fn === "function" ? function (...a) { lastReqAt = Date.now(); return fn.apply(this, a); } : fn; };
/** 지금 하면 안 되는 까닭. 해도 되면 빈 글자 */
export function whyNot({ now, request, output, used, hidden, busy, open, hooked }) {
  if (open) return "Dusk 창이 열려 있음";
  if (busy) return "AI가 일하는 중";
  if (request > output && now - request < QUIET.reply) return "답변을 기다리는 중";
  // 요청이 시작된 것을 알 길이 없으면(요청 훅이 하나도 없음) 더 오래 조용해야 한다
  const need = !hooked ? QUIET.blind : hidden ? QUIET.hidden : QUIET.shown;
  return now - Math.max(request, output, used) < need ? "방금까지 씀" : "";
}
// 리스는 플러그인 창을 iframe의 display로 보이고 숨긴다(세 리스 모두)
const OPEN_FRAME = 'iframe[style*="display: block"]';

export function createCoreIdle(up, { on, open, busy, doc, store, timers = globalThis, now = () => Date.now(), hidden = () => typeof document !== "undefined" && document.hidden, log = () => {} }) {
  let used = now(), going = false, timer = null;
  const target = () => { const s = up.status(); return s.next && s.next !== s.running ? s.next : ""; };
  const why = () => { const o = open(), b = busy(); if (o || b) used = now(); return whyNot({ now: now(), request: lastReqAt, output: lastChunk(), used, hidden: hidden(), busy: b, open: o, hooked: reqHook }); };
  let told = "";
  const tick = async () => { const r = await step(), v = target(), k = v && r ? `v${v}은(는) 아직 바꾸지 않아요: ${r}` : ""; if (k && k !== told) log(k); told = k; return r; };
  async function step() {
    if (going) return ""; const no = why(), v = target();   // 바꿀 것이 없어도 '방금까지 씀'은 적어 둔다
    if (!v || no) return no; going = true;
    try {
      if (!await on()) return "꺼 둠";
      if (await store.getItem(IDLE_KEY).catch(() => v) === v) return "이미 해 봄";
      const d = await doc(); if (!d) return "리스 화면을 볼 수 없음";
      if (await d.querySelector(OPEN_FRAME)) { used = now(); return "다른 플러그인 창이 열려 있음"; }
      await store.setItem(IDLE_KEY, v);
      const late = why(); if (late || target() !== v) { await store.setItem(IDLE_KEY, ""); return late || "바뀜"; }   // 확인하는 사이에 쓰기 시작했으면 다음에
      log(`쓰지 않는 틈에 v${v}로 바꿔요`);
      return (await up.apply()) ? "" : "리스가 다시 켜지 못함";
    } catch (e) { return String(e?.message ?? e); } finally { going = false; }
  }
  return { tick, start() { timer ??= timers.setInterval(() => { tick().catch(() => {}); }, TICK); timer?.unref?.(); }, stop() { timers.clearInterval(timer); timer = null; } };
}
