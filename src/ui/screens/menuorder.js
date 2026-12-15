// 설정 → 로어북 · 채팅 메뉴 → '채팅 메뉴 순서·숨기기' 창. 리스 입력창 ☰ 메뉴 항목을 ▲▼로 옮기고 스위치로 숨긴다.
import { h, replace } from "../dom.js";
import { btn, confirmDialog, emptyState, modal, note, switchEl } from "../kit.js";
import { displayList, move } from "../../engine/menuorder.js";

export function openMenuOrder(ctx, svc) {
  return modal(ctx.win, (done) => {
    const body = h("div", { style: "display:grid;gap:6px;max-height:60vh;overflow:auto" });
    let st = null;
    const fail = (e) => ctx.toast?.(e?.message ?? String(e), { error: true });
    const save = (order, hidden) => svc.save({ order, hidden }).catch(fail);
    function paint() {
      if (!st) return;
      const list = displayList(st, st.seen), keys = list.map((x) => x.key);
      const rows = list.map((it, i) => h("div", { class: "rb-srow", dataset: { key: it.key }, style: `display:flex;align-items:center;gap:8px;${it.hidden ? "opacity:.5" : ""}` },
        h("span", { class: "t", style: "flex:1;min-width:0" }, it.key),
        btn("▲", { size: "sm", disabled: i === 0, title: `${it.key} 위로`, onClick: () => save(move(keys, i, -1), st.hidden) }),
        btn("▼", { size: "sm", disabled: i === list.length - 1, title: `${it.key} 아래로`, onClick: () => save(move(keys, i, 1), st.hidden) }),
        switchEl(!it.hidden, { label: `${it.key} 보이기`, onChange: (v) => save(keys, v ? st.hidden.filter((k) => k !== it.key) : [...st.hidden, it.key]) })));
      const stt = svc.status?.();
      const denied = svc.isDenied() ? [note("warn", "리스 화면 접근 허락이 없어서 메뉴를 볼 수 없어요. 아래 ‘다시 허락 요청’을 누르면 리스가 다시 물어봐요(허락 창이 안 보이면 이 창을 닫아 보세요)."),
        btn("다시 허락 요청", { kind: "primary", onClick: async () => { svc.retry(); await svc.use().catch(fail); await refresh(); } })] : [];
      // 신고 #210: 왜 비었는지 알 수 있게 감지 상태를 보여 준다
      const info = stt ? h("small", { class: "rb-muted", style: "display:block" }, stt.found ? `메뉴를 ${stt.found}번 찾았어요.` : stt.listening ? `☰ 메뉴를 기다리는 중이에요(확인 ${stt.checks}번).` : "아직 리스 화면을 보고 있지 않아요.", stt.err ? ` 오류: ${stt.err}` : "") : null;
      replace(body, ...denied, info,
        ...(rows.length ? rows : [emptyState({ title: "아직 본 항목이 없어요", text: "이 창을 닫고 채팅 입력창 오른쪽 ☰ 메뉴를 한 번 열었다 오면 여기에 항목이 나와요." })]));
    }
    const refresh = async () => { st = await svc.state(); paint(); };
    const off = svc.subscribe(refresh);
    if (svc.isDenied()) svc.retry();
    svc.use().catch(fail).finally(refresh);
    const close = () => { off(); done(null); };
    return h("div", { class: "rb-dialog", role: "dialog", "aria-modal": "true", "aria-label": "채팅 메뉴 순서·숨기기", style: "max-width:520px;width:100%;display:grid;gap:10px" },
      h("h3", { class: "rb-h3" }, "채팅 메뉴 순서·숨기기"),
      h("p", { class: "rb-muted", style: "margin:0;white-space:normal" }, "입력창 오른쪽 ☰ 메뉴의 순서를 ▲▼로 바꾸고, 스위치를 끄면 숨겨요. 리스 기본 항목과 다른 플러그인 항목 모두 돼요. 상황에 따라 나오는 항목(그룹 자동 모드 등)은 메뉴에 한 번 나타나야 목록에 생겨요."),
      body,
      h("div", { class: "rb-dialog-actions", style: "display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap" },
        btn("목록 비우기", { onClick: () => svc.clearSeen().catch(fail) }),
        btn("처음대로", { onClick: async () => { if (await confirmDialog(ctx.win, { title: "처음대로 되돌릴까요?", body: "순서와 숨김을 모두 리스 기본으로 돌려요.", ok: "되돌리기" })) svc.reset().catch(fail); } }),
        btn("닫기", { kind: "primary", onClick: close })));
  });
}
