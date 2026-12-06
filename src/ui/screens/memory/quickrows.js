// 장기기억 애드온(0.3.22): 홈 빠른 설정에 붙는 줄 — 캐릭터 상태창(본문 이름 링크)·장면 상태창(응답 아래). 장기 기억 설정과 같은 값.
import { h } from "../../dom.js";
import { switchEl } from "../../kit.js";

const ROWS = [
  ["nameLinks", "캐릭터 상태창", "본문에 나온 인물 이름을 누르면 사진·수치·상태·옷차림이 떠요."],
  ["scenePanel", "장면 상태창", "응답 아래에 날짜·시간·장소·날씨·등장인물을 보여줘요."],
];
export function quickRows(ctx, memory) {
  if (!memory?.store?.getIndex) return null;
  const box = h("div", { style: "display:contents" });
  memory.store.getIndex().then((idx) => {
    const inj = idx?.settings?.inject ?? {};
    for (const [key, title, text] of ROWS) box.append(h("div", { class: "rb-srow", "data-quick": key }, h("span", { class: "t" }, title, h("small", null, text)),
      switchEl(inj[key] !== false, { label: title, onChange: async (v, el) => {
        el.setAttribute("aria-checked", v ? "true" : "false");
        try { await memory.store.updateIndex((i) => { i.settings.inject ??= {}; i.settings.inject[key] = v; }); memory.nameLinks?.invalidate?.(); ctx.toast?.(`${title}을 ${v ? "켰어요" : "껐어요"}. 응답을 다시 그리면 바뀌어요.`); }
        catch (e) { ctx.toast?.(e?.message ?? String(e), { error: true }); }
      } })));
  }).catch(() => {});
  return box;
}

// 12-06 Gemini 3 PDF 모드 — 빠른 설정 맨 위(사용자 지시)
export function quickTopRows(ctx, memory) {
  if (!memory?.store?.getIndex) return null;
  const box = h("div", { style: "display:contents" });
  memory.store.getIndex().then((idx) => {
    const inj = idx?.settings?.inject ?? {};
    // 12-06 Gemini 3 PDF 모드(기본 꺼짐): 지난 대화를 글자 층 PDF로 보내 입력 토큰을 줄인다. 캐시 맞춤(요청 기록 권한)이 Gemini 3으로 확인한 채팅만
    box.append(h("div", { class: "rb-srow", "data-quick": "geminiPdf" }, h("span", { class: "t" }, "Gemini 3 PDF 모드", h("small", null, "프롬프트·로어북·지난 대화를 통째로 PDF 한 장으로 보내 입력 비용을 크게 줄여요(PDF 글자는 청구되지 않고 쪽 값만). Gemini 3만, 지시를 조금 덜 따를 수 있어요.")),
      switchEl(inj.geminiPdf === true, { label: "Gemini 3 PDF 모드", onChange: async (v, el) => {
        el.setAttribute("aria-checked", v ? "true" : "false");
        try { await memory.store.updateIndex((i) => { i.settings.inject ??= {}; i.settings.inject.geminiPdf = v; }); ctx.toast?.(v ? "Gemini 3 PDF 모드를 켰어요. 다음 요청부터 PDF로 보내요." : "Gemini 3 PDF 모드를 껐어요. 다음 요청부터 글로 보내요."); }
        catch (e) { ctx.toast?.(e?.message ?? String(e), { error: true }); }
      } })));
  }).catch(() => {});
  return box;
}
