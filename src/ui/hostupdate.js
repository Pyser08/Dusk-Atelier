// 코어 애드온 업데이트를 알리는 곳(2.8.0~). 받기·바꾸기·되돌리기는 시작점(src/boot/coreaddon.js)이 하고, 여기서는 리스 화면 오른쪽 위에 작게 알린다.
// 설정 → 업데이트 설정의 '새 버전 알려 주기'를 끄면 조용하다. 다만 켜지지 않아 앞 버전으로 돌아온 것은 늘 알린다.
import { recentlyStreamed } from "../data/genstate.js";
import { activeCount } from "../engine/aistop.js";

const SHOW_MS = 20000;
const HOW = "리스 설정의 플러그인에서 Dusk 옆 + 를 한 번만 눌러 주세요.";
/** 버전 숫자 뒤의 조사: verJosa("2.8.1", "을", "를"). 끝 숫자를 읽는 소리로 고른다 */
export const verJosa = (v, a, b) => { const n = +String(v).slice(-1), k = [2, 4, 5, 9].includes(n) ? 0 : a === "으로" && [1, 7, 8].includes(n) ? 0 : 1; return v + (k ? a : b); };
export const coreBusy = () => recentlyStreamed() || activeCount() > 0;

/** 새로고침 없이 바꾸기. 리스가 플러그인을 모두 다시 켜므로 답변이나 기록이 도는 중에는 하지 않는다. 결과는 알려 줄 말(바뀌는 중이면 빈 글자) */
export async function applyCore(up, busy = coreBusy) {
  if (busy()) return "AI가 일하고 있어요. 끝난 뒤에 다시 눌러 주세요";
  return (await up.apply()) ? "" : "리스를 새로고침하면 바뀌어요";
}

/** say({ title, text, action, onClick, ms }) → 띄웠으면 true, inside(글): 리스 화면을 볼 수 없을 때 Dusk 창 안 알림 */
// idle(): 쓰지 않는 틈에 저절로 바뀌는가(data/coreidle.js) — 그러면 받아 둔 것은 따로 알리지 않고 바뀐 뒤에 한 번 알린다. open(): Dusk 열기
export function createCoreNotice(up, { on = async () => true, idle = async () => false, open = () => {}, say, inside = () => {}, busy = coreBusy } = {}) {
  const told = new Set();
  const show = async (key, o, always = false) => {
    if (told.has(key)) return; told.add(key);
    if (!always && !await on()) return;
    const ok = await Promise.resolve(say({ ms: SHOW_MS, icon: "⬇", ...o })).catch(() => false);
    if (!ok) inside(`${o.title}. ${o.text}`);
  };
  const tell = (text) => Promise.resolve(say({ title: "Dusk 업데이트", text, action: "눌러서 닫기", icon: "⬇", ms: 8000 })).then((ok) => { if (!ok) inside(text); }, () => inside(text));
  async function see(s) {
    if (s.fell) { await show(`fell:${s.fell}`, { title: `Dusk를 v${verJosa(s.running, "으로", "로")} 되돌렸어요`, text: `v${verJosa(s.fell, "이", "가")} 제대로 켜지지 않았어요. 고친 버전이 나오면 알아서 받아요.`, action: "눌러서 닫기", icon: "🛟" }, true); await up.clearFell().catch(() => {}); }
    if (s.fresh) await show(`fresh:${s.running}`, { title: `Dusk가 v${verJosa(s.running, "으로", "로")} 바뀌었어요`, text: "Dusk를 열면 바뀐 점을 볼 수 있어요.", action: "눌러서 열기", icon: "✨", onClick: () => { Promise.resolve(open()).catch(() => {}); } });
    if (s.phase === "pending" && s.pending && !await idle()) return show(`pending:${s.pending}`, { title: `Dusk v${verJosa(s.pending, "을", "를")} 받아 뒀어요`, text: "리스를 다시 열면 바뀌어요.", action: "눌러서 지금 바꾸기", onClick: () => { applyCore(up, busy).then((t) => { if (t) tell(t); }).catch(() => {}); } });
    if (s.phase === "available") return show(`available:${s.latest}`, { title: `Dusk 새 버전 v${s.latest}`, text: "자동 업데이트를 꺼 두었어요.", action: "눌러서 받기", onClick: () => { up.check({ want: true }).then((r) => { if (r.phase === "error") tell(r.error); }).catch(() => {}); } });
    if (s.phase === "reinstall") return show(`reinstall:${s.latest}`, { title: `Dusk 새 버전 v${s.latest}`, text: `이번에는 직접 받아야 해요. ${HOW}`, action: "눌러서 닫기" });
  }
  return { start() { const f = (s) => { see(s).catch(() => {}); }; const off = up.onChange(f); setTimeout(() => f(up.status()), 4000); return off; }, see };
}

/** 상태를 한 줄로(두 설정 화면이 함께 쓴다): { t 큰 글, s 작은 글, go 할 일("get"|"apply"|"check"|""), b 버튼 글, wait 도는 중, v 바뀔 버전 } */
export function coreLine(s, idle = false) {
  const ago = s.checkedAt ? Math.floor((Date.now() - s.checkedAt) / 60e3) : -1, when = ago < 0 ? "" : ago < 1 ? "방금 확인했어요" : ago < 60 ? `${ago}분 전에 확인했어요` : `${Math.floor(ago / 60)}시간 전에 확인했어요`;
  const later = idle ? "쓰지 않는 틈에 바뀌어요" : "리스를 다시 열면 바뀌어요";
  switch (s.phase) {
    case "checking": return { t: "새 버전을 찾고 있어요", s: "", go: "", b: "찾는 중", wait: true };
    case "downloading": return { t: "새 버전을 받고 있어요", s: "다 받아도 쓰던 화면은 그대로예요", go: "", b: "받는 중", wait: true, v: s.latest };
    case "pending": return { t: "새 버전을 받아 뒀어요", s: later, go: "apply", b: "지금 바꾸기", v: s.pending };
  }
  if (s.next && s.next !== s.running) return { t: `${verJosa(s.next, "으로", "로")} 되돌려 뒀어요`, s: later, go: "apply", b: "지금 바꾸기", v: s.next };
  switch (s.phase) {
    case "available": return { t: "새 버전이 나왔어요", s: "", go: "get", b: "받기", v: s.latest };
    case "skipped": return { t: `${verJosa(s.latest, "은", "는")} 건너뛰고 있어요`, s: "다음 버전부터 다시 알아서 받아요", go: "get", b: "그래도 받기" };
    case "reinstall": return { t: "이번 버전은 직접 받아야 해요", s: HOW, go: "", b: "", v: s.latest };
    case "error": return { t: "새 버전을 확인하지 못했어요", s: s.error, go: "check", b: "다시 확인하기" };
    case "latest": return { t: "최신이에요", s: when, go: "check", b: "지금 확인하기" };
    default: return { t: "곧 확인해요", s: "", go: "check", b: "지금 확인하기" };
  }
}

// 2.7.x까지는 여기서 직접 띄운 알림이 있었다. 떠 있는 채로 2.8.0으로 바꾸면 닫을 주인이 없어 화면에 남으므로 켜질 때 지운다.
// 이때 받은 리스 화면을 onRoot로 넘긴다 → 쓰지 않는 틈에 바꿀 때 권한을 새로 묻지 않고 쓴다(data/coreidle.js)
export async function clearStaleUpdateToast(api, onRoot = null) {
  if (typeof api.getRootDocument !== "function") return 0;
  if (typeof api.requestPluginPermission === "function" && !await api.requestPluginPermission("mainDom")) return 0;
  const root = await api.getRootDocument();
  if (!root) return 0;
  onRoot?.(root);
  let n = 0;
  for (let i = 0; i < 5; i++) { const old = await root.querySelector('[x-dusk-update-toast="1"]'); if (!old) break; await old.remove(); n++; }
  return n;
}
