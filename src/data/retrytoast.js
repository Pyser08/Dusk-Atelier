// 채팅 화면 오른쪽 아래에 뜨는 작은 알림. 자동 위키 기록이 막혔을 때 플러그인을 열지 않고 바로 다시 시도·열기를 누를 수 있다.
// 리스 본문 DOM에 붙이므로 mainDom 권한이 필요하다(진행 패널이 이미 받는 권한). 권한이 없거나 DOM을 못 만들면 아무것도 하지 않는다.
import { listen, removeWith } from "./domlisten.js";
import { setPendingReason } from "./memlog.js";
const ATTR = "x-dusk-retry-toast";
const CARD = "pointer-events:auto;box-sizing:border-box;width:min(340px,calc(100vw - 24px));padding:12px 14px;border:1px solid rgba(255,255,255,.14);border-radius:16px;background:rgba(24,26,34,.97);color:#eef0f6;box-shadow:0 12px 32px rgba(0,0,0,.45);font-family:Inter,system-ui,sans-serif;";
const BTN = (primary) => `cursor:pointer;min-height:36px;padding:0 14px;border-radius:999px;font-size:13px;font-weight:700;border:1px solid ${primary ? "transparent" : "rgba(255,255,255,.2)"};background:${primary ? "linear-gradient(135deg,#8a7bff,#c07bff)" : "transparent"};color:${primary ? "#fff" : "#dfe3ee"};`;

export function createRetryToast(api, { onRetry, onOpen, scheduler = globalThis, seconds = 25 } = {}) {
  let ui = null, timer = null, busy = false, denied = false;
  const clear = () => { if (timer !== null) scheduler.clearTimeout(timer); timer = null; };
  const offs = [];   // 신고 #31: 버튼 리스너를 지우기 전에 뗀다
  const hide = async () => { clear(); const old = ui; ui = null; if (old) await removeWith(old.wrap, offs); };
  const build = async () => {
    if (typeof api.getRootDocument !== "function" || denied) return null;
    try {
      if (typeof api.requestPluginPermission === "function" && !await api.requestPluginPermission("mainDom")) { denied = true; return null; }
      const root = await api.getRootDocument(); if (!root) return null;
      for (let n = 0; n < 4; n++) { const stale = await root.querySelector(`[${ATTR}="1"]`); if (!stale) break; try { await stale.remove(); } catch { break; } }
      const host = await root.querySelector("body") || root;
      const wrap = await root.createElement("div"); await wrap.setAttribute(ATTR, "1");
      await wrap.setStyleAttribute("position:fixed;right:max(12px,env(safe-area-inset-right));bottom:max(76px,calc(env(safe-area-inset-bottom) + 76px));z-index:999;pointer-events:none;");
      const card = await root.createElement("div"); await card.setStyleAttribute(CARD);
      const title = await root.createElement("div"); await title.setTextContent("Dusk Atelier · 기억"); await title.setStyleAttribute("font-size:11px;font-weight:800;letter-spacing:.08em;color:#a99bff;margin-bottom:6px;");
      const text = await root.createElement("div"); await text.setStyleAttribute("font-size:13px;line-height:1.5;word-break:keep-all;margin-bottom:10px;");
      const row = await root.createElement("div"); await row.setStyleAttribute("display:flex;gap:8px;flex-wrap:wrap;");
      const mk = async (label, primary, fn) => { const b = await root.createElement("button"); await b.setTextContent(label); await b.setStyleAttribute(BTN(primary)); await listen(b, "click", fn, offs); await row.appendChild(b); return b; };
      const retryBtn = await mk("다시 시도", true, async () => { if (busy) return; busy = true; try { await hide(); await onRetry?.(); } finally { busy = false; } });
      // 2.2.4 이유 보기: 플러그인을 열면서 실패 기록의 그 항목을 바로 보여 준다
      const reasonBtn = await mk("이유 보기", false, async () => { setPendingReason(reasonId); await hide(); await onOpen?.(); });
      await mk("기억 열기", false, async () => { await hide(); await onOpen?.(); });
      await mk("닫기", false, () => hide());
      await card.appendChild(title); await card.appendChild(text); await card.appendChild(row); await wrap.appendChild(card); await host.appendChild(wrap);
      return { wrap, text, retryBtn, reasonBtn };
    } catch { return null; }
  };
  let reasonId = null;
  const show = async (message, { retry = true, reason = null } = {}) => {
    clear(); if (!ui) ui = await build(); if (!ui) return false;
    reasonId = reason;
    try { await ui.text.setTextContent(String(message).slice(0, 220)); await ui.retryBtn.setStyleAttribute(retry ? BTN(true) : "display:none;"); await ui.reasonBtn.setStyleAttribute(reason ? BTN(false) : "display:none;"); } catch { return false; }
    timer = scheduler.setTimeout(() => { hide(); }, seconds * 1000);
    return true;
  };
  return { show, hide };
}

// 자동 기록이 끝났을 때 토스트를 띄울지 가른다. 위키 문서가 하나도 없거나, 수치가 비어 있는 인물이 둘 이상이면 알린다.
// 반환: null(알리지 않음) 또는 {text, retry, kind}. retry=false면 '다시 시도' 버튼을 숨긴다(다시 해도 결과가 같은 경우).
// names: 이번 응답에서 기록한 인물 이름(Dusk 기록기). 주어지면 그 인물만 본다 — 이번에 나오지 않은 인물은 다시 시도해도 채워지지 않는다.
// metrics: 호감도 숫자를 기록하는 설정인지. 꺼져 있으면 수치가 비어 있는 게 정상이다(신고 #339·#344: 응답마다 알림이 떴다)
export function judgeAutoResult({ phase, message = "", scope = null, names = null, metrics = true }) {
  if (/자동 재시도 \d\/2/.test(message)) return null;  // 곧 스스로 다시 시도한다
  if (/다음 턴에 함께 다시 정리/.test(message)) return null;  // 12-06 미해결로 두고 다음 턴에 다시 한다(횟수를 다 쓰면 그때 알림)
  if (/리롤|삭제되어|RP 본문이 바뀌어/.test(message)) return null;
  if (phase === "manual") {  // 사람이 확인해야 하는 상태: 다시 시도해도 같은 결과라 버튼을 숨긴다
    if (/이전 자동 변경 이후|안전하게 되돌릴 수 없/.test(message)) return { kind: "conflict", retry: false, text: "이 응답을 고치기 전의 자동 기록이 있는데, 그 뒤에 인물 문서를 직접 고쳐서 자동으로 되돌릴 수 없어요. 인물 문서를 확인해 주세요." };
    return { kind: "manual", retry: false, text: String(message).replace(/^수동 확인 필요\s*·\s*/, "").trim().slice(0, 200) || "이 응답은 자동 기록하지 않았어요. 필요하면 직접 확인해 주세요." };
  }
  if (phase === "failed") return { kind: "failed", retry: true, text: "인물 자동 기록이 실패했어요. 다시 시도할까요?" };
  if (phase !== "completed" || !scope) return null;
  if (/새로 반영할 .*변화가 없었|이미 반영된 RP/.test(message)) return null;   // 12-11 #155: 이번 응답에 바뀐 게 없었을 뿐인데 '인물 문서가 안 만들어짐'으로 실패 기록·알림이 떴다
  const chars = Object.values(scope.documents ?? {}).filter((d) => d?.type === "Character");
  if (!chars.length) return { kind: "empty", retry: true, text: "인물 문서가 아직 만들어지지 않았어요. 다시 시도할까요?" };
  if (!metrics) return null;
  const noMetric = chars.filter((d) => !(d.metrics ?? []).length && (!Array.isArray(names) || names.includes(d.title)));
  if (noMetric.length >= 2) return { kind: "nometric", retry: true, text: `수치 상태가 비어 있는 인물이 ${noMetric.length}명이에요(${noMetric.slice(0, 3).map((d) => d.title).join(", ")}). 다시 시도할까요?` };
  return null;
}
