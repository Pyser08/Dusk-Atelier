// 채팅 메뉴 정리 애드온: 리스 채팅 입력창 ☰ 메뉴의 항목을 숨기거나 순서를 바꾼다(리스 기본 항목·다른 플러그인 항목 모두).
// 항목 목록은 메뉴를 한 번 열면 채워진다(보이는 글로 알아봄). 설정은 이 애드온 저장소(ctx.dusk.storage)에 남는다.
import { createChatMenu } from "./runner.js";
import { displayList, mergeSeen, move, normCfg } from "../../src/engine/menuorder.js";

export const meta = { id: "chatmenu", name: "채팅 메뉴 정리", version: "0.1.0", author: "Dusk Atelier", minCore: "2.2.4",
  desc: "채팅 입력창 ☰ 메뉴의 항목을 숨기거나 순서를 바꿔요. 리스 기본 항목과 다른 플러그인이 넣은 항목 모두요." };

export async function activate(api, ctx) {
  const dusk = ctx.dusk, { ui, storage } = dusk, { h } = ui;
  const toast = (t, o) => { try { dusk.toast(t, o); } catch { /* 알림 없이 */ } };
  let cfg = normCfg(await storage.get("cfg", {})), seen = (await storage.get("seen", [])) || [];
  const views = new Set();
  const repaint = () => { for (const v of [...views]) { if (v.isConnected) draw(v); else views.delete(v); } };
  const R = createChatMenu(api, {
    getCfg: () => cfg,
    onSeen: (labels) => { const n = mergeSeen(seen, labels); if (n) { seen = n; storage.set("seen", seen).catch(() => {}); repaint(); } },
    onDenied: () => toast("리스 화면 접근을 허락해야 채팅 메뉴를 정리할 수 있어요. 애드온을 다시 켜면 다시 물어봐요.", { error: true }),
    log: (m) => console.log(`[Dusk Atelier] 채팅 메뉴 정리: ${m}`)
  });
  const save = async (next) => {
    cfg = normCfg(next);
    try { await storage.set("cfg", cfg); } catch (e) { toast(`저장하지 못했어요: ${e?.message ?? e}`, { error: true }); }
    repaint(); R.refresh().catch(() => {});
  };

  function draw(el) {
    const list = displayList(cfg, seen);
    const keys = list.map((x) => x.key);
    const rows = list.map((it, i) => h("div", { class: "rb-srow rb-cm-row", dataset: { key: it.key }, style: `display:flex;align-items:center;gap:8px;${it.hidden ? "opacity:.5" : ""}` },
      h("span", { class: "t", style: "flex:1;min-width:0" }, it.key),
      ui.btn("▲", { size: "sm", disabled: i === 0, title: `${it.key} 위로`, onClick: () => save({ ...cfg, order: move(keys, i, -1) }) }),
      ui.btn("▼", { size: "sm", disabled: i === list.length - 1, title: `${it.key} 아래로`, onClick: () => save({ ...cfg, order: move(keys, i, 1) }) }),
      ui.switchEl(!it.hidden, { label: `${it.key} 보이기`, onChange: (v) => save({ order: keys, hidden: v ? cfg.hidden.filter((k) => k !== it.key) : [...cfg.hidden, it.key] }) })));
    ui.replace(el,
      ui.note("info", "채팅 입력창 오른쪽 ☰ 메뉴의 순서를 ▲▼로 바꾸고, 스위치를 끄면 숨겨요. 상황에 따라 나오는 항목(그룹 자동 모드, TTS 멈추기 등)은 메뉴에 한 번 나타나야 목록에 생겨요."),
      ...(rows.length ? rows : [ui.emptyState({ title: "아직 본 항목이 없어요", text: "채팅 화면에서 ☰ 메뉴를 한 번 열면 여기에 항목이 나와요." })]),
      h("div", { style: "display:flex;gap:8px;justify-content:flex-end;margin-top:10px;flex-wrap:wrap" },
        ui.btn("목록 비우기", { onClick: async () => { seen = cfg.order.slice(); await storage.set("seen", seen).catch(() => {}); repaint(); } }),
        ui.btn("처음대로", { onClick: async () => { if (await ui.confirm({ title: "처음대로 되돌릴까요?", body: "순서와 숨김을 모두 리스 기본으로 돌려요.", ok: "되돌리기" })) save({}); } })));
  }
  const body = (el) => { views.add(el); draw(el); };
  dusk.addPage({ title: "채팅 메뉴 정리", render: (el) => body(el) });
  if (typeof dusk.addSettingsCard === "function") dusk.addSettingsCard({ title: "채팅 메뉴 정리", render: (el) => body(el) });
  await R.setEnabled(true);
  return { async deactivate() { views.clear(); await R.dispose().catch(() => {}); } };
}
