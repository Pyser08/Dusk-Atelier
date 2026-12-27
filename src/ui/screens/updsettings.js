// 도구 → 업데이트 설정: 업데이트 알림, 새 봇 자동 감지, 받은 사본 정리, 채팅 백업
import { h, replace } from '../dom.js';
import { icon } from '../icons.js';
import { btn, iconBtn, setSwitch, switchEl } from '../kit.js';
import { persistentWrites, watchDefaults } from '../watch.js';
import { applyCore, coreLine, verJosa } from '../hostupdate.js';

// 코어 애드온(2.8.2): 쓰는 버전과 할 일 하나, 알아서 업데이트, 앞 버전으로. 상태가 바뀌면 이 카드만 다시 그린다
function coreCard(ctx) {
  const up = ctx.coreUp; if (!up) return null;
  const card = h("div", { class: "rb-row", style: "background:var(--rb-surf);padding:16px;cursor:default;align-items:center;flex-wrap:wrap" });
  const run = (f) => Promise.resolve().then(f).then((t) => { if (typeof t === "string" && t) ctx.toast(t); }, (e) => ctx.toast(String(e?.message ?? e), { error: true }));
  const paint = () => {
    const s = up.status(), L = coreLine(s, watchDefaults(ctx.prefs.ui).coreIdle && !!ctx.canIdle?.());
    const sw = switchEl(s.auto, { label: "알아서 업데이트", onChange: (on, el) => { setSwitch(el, on); run(() => up.setAuto(on)); } });
    replace(card,
      h("span", { class: "txt", style: "flex:1 1 220px" }, h("span", { class: "name" }, `코어 애드온 v${s.running}${L.v ? ` → v${L.v}` : ""}`), h("span", { class: "meta", style: "white-space:normal", role: "status" }, [L.t, L.s].filter(Boolean).join(". "))),
      L.b ? btn(L.b, { size: "sm", kind: L.go === "check" || L.wait ? undefined : "primary", onClick: () => { if (L.go) run(() => (L.go === "apply" ? applyCore(up) : up.check({ want: L.go === "get" }).then(() => ""))); } }) : null,
      s.back && !L.wait && s.next === s.running ? btn(`v${verJosa(s.back, "으로", "로")} 되돌리기`, { size: "sm", onClick: () => run(async () => { await up.revert(); return ""; }) }) : null,
      h("div", { style: "display:flex;gap:12px;align-items:center;flex:1 1 100%" }, h("span", { class: "txt" }, h("span", { class: "name" }, "알아서 업데이트"), h("span", { class: "meta", style: "white-space:normal" }, "새 버전이 나오면 뒤에서 받아 둬요.")), sw));
  };
  paint(); const off = up.onChange(() => (card.isConnected ? paint() : off())); up.checkSoon().catch(() => {});
  return card;
}

function statusCard(ctx) {
  const w = ctx.watcher;
  const txt = h("span", { class: "meta", style: "white-space:normal" });
  const paint = () => {
    const s = w?.status;
    if (!s) return txt.textContent = "감지가 아직 시작되지 않았어요.";
    if (!s.enabled) return txt.textContent = "자동 감지가 꺼져 있어요.";
    const ago = s.lastAt ? Math.max(0, Math.round((Date.now() - s.lastAt) / 1e3)) : null;
    txt.textContent = [
      ago === null ? "아직 확인 전" : `마지막 확인 ${ago}초 전`,
      `봇 ${s.chars}개 · 모듈 ${s.mods}개 지켜보는 중`,
      s.mode === "dom" ? "+ 메뉴 버튼 켜짐" : "+ 메뉴 버튼 없음(메인 화면 접근 미허락)",
      s.found ? `지금까지 찾은 새 버전 ${s.found}개` : "",
      s.lastError ? `문제: ${s.lastError}` : ""
    ].filter(Boolean).join(" · ");
  };
  paint();
  const t = setInterval(() => {
    if (!txt.isConnected) return clearInterval(t);
    paint();
  }, 1e3);
  return h(
    "div",
    { class: "rb-row", style: "background:var(--rb-surf);padding:16px;cursor:default;align-items:center" },
    h("span", { style: "width:40px;height:40px;border-radius:12px;background:var(--rb-ok-soft,rgba(95,211,181,.13));color:var(--rb-ok,#5fd3b5);display:flex;align-items:center;justify-content:center;flex-shrink:0" }, icon("info", 20)),
    h("span", { class: "txt" }, h("span", { class: "name" }, "감지 상태"), txt),
    btn("지금 확인", { size: "sm", icon: "refresh", onClick: async () => {
      await w?.check(true);
      paint();
      ctx.toast(w?.status?.lastError ? `확인하지 못했어요: ${w.status.lastError}` : "확인했어요");
    } })
  );
}
export async function renderUpdateSettings(ctx) {
  const ui = watchDefaults(ctx.prefs.ui);
  const node = await persistentWrites(ctx.api);
  const row = (key, ic, title, desc, extra) => {
    const sw = switchEl(ui[key], {
      label: title, onChange: async (on, el) => {
        ui[key] = on;
        setSwitch(el, on);
        await ctx.prefs.saveUi({ [key]: on }).catch(() => {
        });
        if (key === "autoDetect") ctx.watcher?.setEnabled(on);
        ctx.toast(on ? `${title}: 켰어요` : `${title}: 껐어요`);
      }
    });
    return h(
      "div",
      { class: "rb-row", style: "background:var(--rb-surf);padding:16px;cursor:default;align-items:flex-start" },
      h("span", { style: "width:40px;height:40px;border-radius:12px;background:var(--rb-acc-soft);color:var(--rb-acc-text);display:flex;align-items:center;justify-content:center;flex-shrink:0" }, icon(ic, 20)),
      h("span", { class: "txt" }, h("span", { class: "name" }, title), h("span", { class: "meta", style: "white-space:normal" }, desc), extra ? h("span", { class: "meta", style: "white-space:normal;color:var(--rb-warn)" }, extra) : null),
      sw
    );
  };
  replace(ctx.main, h(
    "div",
    { class: "rb-section rb-scroll", style: "flex:1;max-width:760px" },
    h("div", { style: "display:flex;align-items:center;gap:10px" }, iconBtn("back", "설정으로 돌아가기", { onClick: () => ctx.go("settings") }), h("div", null, h("span", { class: "rb-muted" }, "설정"), h("h2", { class: "rb-h2" }, "업데이트 설정"))),
    h(
      "div",
      { style: "display:flex;flex-direction:column;gap:10px" },
      coreCard(ctx),
      ctx.coreUp ? row("coreIdle", "refresh", "쓰지 않는 틈에 바꾸기", ctx.canIdle?.() ? "리스를 다시 열지 않아도 새 버전으로 바뀌어요. 그때 다른 플러그인도 함께 다시 켜져요. 끄면 리스를 다시 열 때 바뀌어요." : "리스 화면을 볼 수 있게 허락해야 쓸 수 있어요. 지금은 리스를 다시 열 때 바뀌어요.") : null,
      row("updateNotice", "info", "업데이트 알림", "Dusk나 애드온에 새 버전이 나오면 화면 오른쪽 위에 알려요. 알림을 꺼도 자동 업데이트는 유지돼요."),
      row("autoDetect", "refresh", "새로 가져온 봇 자동 감지", "봇이나 모듈을 새로 가져오면 기존 항목의 새 버전인지 확인해 이어 붙일지 물어요."),
      row("trashCopies", "trash", "이어 붙인 뒤 받은 사본을 휴지통으로", "새 버전을 이어 붙인 뒤, 대화가 없는 사본 봇은 자동으로 휴지통으로 옮겨요.", node ? null : "이 앱(원본 RisuAI 웹·데스크톱)에서는 자동 정리가 안 돼요. 사본은 직접 지워 주세요."),
      statusCard(ctx),
      row("chatBackup", "message", "업데이트 전 백업에 채팅도 넣기", "업데이트 전 백업에 채팅도 함께 담아요. 채팅이 많으면 백업 용량이 커져요.")
    )
  ));
}
