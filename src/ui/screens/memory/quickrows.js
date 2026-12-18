// 장기기억 애드온(0.3.22): 홈 빠른 설정에 붙는 줄 — 캐릭터 상태창(본문 이름 링크)·장면 상태창(응답 아래). 장기 기억 설정과 같은 값.
import { h } from "../../dom.js";
import { setRisuSubPdf } from "../../../data/wikipdf.js";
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
    // 12-06 장기기억 PDF(보조 모델, 기본 꺼짐): 위키 기록·인물 고르기 요청의 참고자료를 PDF로. 모델 판정 없음 — Gemini 3 보조 모델일 때만 켜라고 안내
    setRisuSubPdf(inj.wikiPdf === true);
    box.append(h("div", { class: "rb-srow", "data-quick": "wikiPdf" }, h("span", { class: "t" }, "장기기억 PDF (보조 모델)", h("small", null, "위키 기록·인물 고르기·연출 요청을 통째로(지침 포함) PDF로 보내 보조 모델 입력 비용을 줄여요. 리스 보조 모델이 Gemini 3일 때만 켜 주세요(다른 모델은 기록이 실패할 수 있어요).")),
      switchEl(inj.wikiPdf === true, { label: "장기기억 PDF (보조 모델)", onChange: async (v, el) => {
        el.setAttribute("aria-checked", v ? "true" : "false");
        try { await memory.store.updateIndex((i) => { i.settings.inject ??= {}; i.settings.inject.wikiPdf = v; }); setRisuSubPdf(v); ctx.toast?.(v ? "장기기억 PDF를 켰어요. 다음 위키 기록부터 PDF로 보내요. 보조 모델이 Gemini 3인지 확인해 주세요." : "장기기억 PDF를 껐어요."); }
        catch (e) { ctx.toast?.(e?.message ?? String(e), { error: true }); }
      } })));
  }).catch(() => {});
  return box;
}

// 12-18 새 홈용: 같은 줄을 데이터로(코어 새 홈이 직접 그림). get() → 켜짐, set(v) → 알림 글
export function quickRowData(ctx, memory) {
  if (!memory?.store?.getIndex) return [];
  return ROWS.map(([key, title, desc]) => ({ id: `mem-${key}`, kind: "switch", title, desc,
    get: async () => ((await memory.store.getIndex())?.settings?.inject?.[key] !== false),
    set: async (_c, v) => { await memory.store.updateIndex((i) => { i.settings.inject ??= {}; i.settings.inject[key] = v; }); memory.nameLinks?.invalidate?.(); return `${title}을 ${v ? "켰어요" : "껐어요"}.`; } }));
}
