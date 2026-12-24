// 12-10 루네 점검 창(사용자 요청): 무엇이 이상한지 적으면 루네가 볼 수 있는 리스·Dusk 상태를 넓게 보고 원인을 설명하고,
// 고칠 수 있는 것(설정·켜고 끄기)은 카드로 제안한다. 카드마다 '적용'을 눌러야 바뀌고 '되돌리기'로 돌아간다. 신고 창에서 왔으면 그 내용으로 신고도.
import { h } from "../dom.js";
import { btn, modal, note } from "../kit.js";

const SURE = { high: "확실", mid: "아마", low: "추측" };
const FOCUS_HINT = { cache: "예: 캐시가 매 턴 0%예요", error: "예: 이 오류가 왜 났나요?", report: "무엇을 하다가 어떤 일이 있었나요?", general: "예: 응답이 자꾸 끊겨요 / 캐시가 안 돼요 / 기억이 안 들어가는 것 같아요" };

// opts: { question, focus: "general"|"cache"|"error"|"report", context, title, onReport(text) }
export async function openRuneDoctor(ctx, opts = {}) {
  const doc = ctx.runeDoctor; if (!doc) { ctx.toast?.("루네 점검을 쓸 수 없어요(Dusk를 다시 켜 주세요)."); return null; }
  const build = (hostEl) => modal(hostEl, (done) => {
    const q = h("textarea", { class: "rb-input", rows: 3, placeholder: FOCUS_HINT[opts.focus] ?? FOCUS_HINT.general, style: "width:100%;flex:none;min-height:4.5em", "data-autofocus": true }); q.value = opts.question ?? "";
    const status = h("div"), result = h("div", { style: "display:flex;flex-direction:column;gap:10px" }), hist = h("div");
    let busy = false;
    const paintHist = async () => {
      const l = await doc.history().catch(() => []);
      hist.replaceChildren(...(l.length ? [h("details", null, h("summary", { class: "rb-muted" }, `루네가 고친 기록 ${l.length}개`),
        h("div", { style: "display:flex;flex-direction:column;gap:4px;margin-top:6px" }, ...[...l].reverse().slice(0, 10).map((u, i) => h("div", { style: "display:flex;gap:8px;align-items:center;justify-content:space-between" },
          h("small", null, `${new Date(u.at).toLocaleString([], { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })} · ${u.desc}`),
          btn("되돌리기", { size: "sm", onClick: async () => { try { const r = await doc.undo(l.length - 1 - i); ctx.toast?.(`되돌렸어요 · ${r.desc}`); paintHist(); } catch (e) { ctx.toast?.(e?.message ?? String(e), { error: true }); } } })))))] : []));
    };
    const card = (c) => {
      const st = h("small", { class: "rb-muted" });
      const apply = btn("적용", { size: "sm", kind: "primary", onClick: async () => {
        apply.disabled = true; st.textContent = "적용하는 중…";
        try { await doc.apply(c); st.textContent = "적용했어요. 다음 요청부터 반영돼요."; apply.replaceWith(btn("되돌리기", { size: "sm", onClick: async (e) => { try { await doc.undo(); st.textContent = "되돌렸어요."; e.currentTarget.remove(); paintHist(); } catch (er) { st.textContent = er?.message ?? String(er); } } })); paintHist(); }
        catch (e) { apply.disabled = false; st.textContent = e?.message ?? String(e); }
      } });
      return h("div", { class: "rb-card bordered", style: "padding:10px 12px;display:flex;flex-direction:column;gap:4px" },
        h("div", { style: "display:flex;gap:8px;align-items:center;justify-content:space-between" }, h("b", null, c.text), apply), c.why ? h("small", null, c.why) : null, st);
    };
    const show = (res) => {
      const reportText = () => [`[루네 점검] ${res.summary}`, ...res.causes.map((c) => `- (${SURE[c.sure]}) ${c.text}`), q.value.trim() ? `\n내가 적은 것: ${q.value.trim()}` : ""].filter(Boolean).join("\n");
      result.replaceChildren(...[
        h("div", { class: "rb-card", style: "padding:10px 12px" }, h("b", null, "루네: "), res.summary || "정리된 답이 없어요."),
        res.causes.length ? h("div", null, h("h4", { class: "rb-h4", style: "margin:0 0 4px" }, "원인"), h("ul", { style: "margin:0;padding-left:18px" }, ...res.causes.map((c) => h("li", null, `(${SURE[c.sure]}) ${c.text}`)))) : null,
        res.cards.length ? h("div", { style: "display:flex;flex-direction:column;gap:6px" }, h("h4", { class: "rb-h4", style: "margin:0" }, "루네가 고칠 수 있는 것"), ...res.cards.map(card)) : h("small", { class: "rb-muted" }, "루네가 직접 고칠 것은 없어요."),
        res.manual.length ? h("div", null, h("h4", { class: "rb-h4", style: "margin:0 0 4px" }, "직접 하실 일"), h("ul", { style: "margin:0;padding-left:18px" }, ...res.manual.map((m) => h("li", null, m)))) : null,
        res.dropped?.length ? h("details", null, h("summary", { class: "rb-muted" }, `루네가 낸 제안 중 고칠 수 없는 것 ${res.dropped.length}개(무시함)`), h("pre", { style: "white-space:pre-wrap;font-size:11px" }, res.dropped.map((d) => `${JSON.stringify(d.action)} → ${d.why}`).join("\n"))) : null,
        h("details", null, h("summary", { class: "rb-muted" }, `루네에게 보낸 상태 요약 보기(${res.snapshotChars.toLocaleString()}자)`), h("pre", { style: "white-space:pre-wrap;font-size:11px;max-height:260px;overflow:auto" }, res.snapshot)),
        (opts.onReport || res.report) ? h("div", { class: "btns" }, btn(res.report ? "Dusk 문제 같아요 · 이 내용으로 신고하기" : "이 내용으로 신고하기", { onClick: () => { done(null); if (opts.onReport) opts.onReport(reportText()); else import("./bugreport.js").then((m) => m.openBugReport(ctx, { text: reportText() })).catch(() => {}); } })) : null,
      ].filter(Boolean));
    };
    const go = btn("점검 시작", { kind: "primary", onClick: async () => {
      if (busy) return; busy = true; go.disabled = true; result.replaceChildren();
      status.replaceChildren(note("info", "루네가 리스와 Dusk 상태를 살펴보는 중이에요… (보조 모델 한 번 호출)"));
      try { const res = await doc.diagnose({ question: q.value.trim(), focus: opts.focus ?? "general", context: opts.context ?? "" }); status.replaceChildren(); show(res); }
      catch (e) { status.replaceChildren(note("err", `루네가 대답하지 못했어요: ${e?.message ?? e}`)); }
      finally { busy = false; go.disabled = false; go.textContent = "다시 점검"; }
    } });
    paintHist();
    if (opts.auto) setTimeout(() => { if (go.isConnected) go.click(); }, 0);
    return h("div", { class: "rb-dialog", role: "dialog", "aria-label": "루네 점검", style: "max-width:620px;display:flex;flex-direction:column;gap:10px" },
      h("h3", { class: "rb-h3" }, opts.title ?? "루네 점검"),
      h("p", { class: "rb-muted", style: "margin:0" }, "루네가 플러그인이 볼 수 있는 리스 설정(캐릭터·로어북·정규식·모듈·수치·플러그인)과 최근 요청·오류·Dusk 상태를 보고 원인을 찾아요. 루네 설정의 보조 모델로 보내고, 키처럼 보이는 글은 가려요. 고치는 건 '적용'을 누를 때만이고 되돌릴 수 있어요."),
      h("p", { class: "rb-muted", style: "margin:0" }, "메인 모델·프리셋·시스템 역할 바꾸기는 플러그인이 볼 수도 고칠 수도 없어서 '직접 하실 일'로 알려 드려요."),
      q, status, result, hist,
      h("div", { class: "btns" }, btn("닫기", { onClick: () => done(null) }), go));
  });
  if (ctx.dialogAnywhere) return ctx.dialogAnywhere((el) => build(el));   // 본창이 열렸는지는 그쪽이 안다(임시 창이 떠 있을 때 여기서 재면 틀린다, #320-5)
  return ctx.win && !ctx.root?.hidden ? build(ctx.win) : null;
}
