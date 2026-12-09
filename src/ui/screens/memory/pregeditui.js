// 12-05 임신 상태 직접 바꾸기: 인물 위키 › 성인 › 상태의 '월경·임신' 아래 한 줄.
// 캐릭터는 위키 '월경·임신' 칸(cycle.state), 나({{user}})는 채팅 폴더 f.userCycle.state를 고친다. 기준은 이야기 날짜.
import { h } from "../../dom.js";
import { btn, confirmDialog } from "../../kit.js";
import { memStore } from "./memstore.js";
import { fail } from "./common.js";
import { editPregnancy, pregWeeks, PREG_MAX_WEEKS, editCycleDay, cycleDayNow } from "../../../engine/pregedit.js";
import { editCycleDoc } from "../../../data/cyclesync.js";
import { USER_NSFW_ID } from "../../../engine/usernsfw.js";

// st: 지금 주기 상태(없으면 null) · doc: 인물 문서(나는 USER_NSFW_ID 문서)
export function pregEditRow(env, doc, st) {
  if (!doc || env.backend?.id !== "local") return null;
  if (!st) return null;
  const isUser = doc.id === USER_NSFW_ID;
  const save = (fn, ok) => Promise.resolve().then(() => memStore(env.ctx).updateFolder(env.bot.id, env.chatItem.id, (f) => {
    if (isUser) { const cur = f.userCycle?.state; const next = cur && fn(cur); if (!next) throw new Error("바꿀 수 없어요."); f.userCycle = { ...(f.userCycle ?? {}), state: next }; return; }
    const r = editCycleDoc(f.wiki, doc.id, fn); if (!r.changed.length) throw new Error("바꿀 수 없어요."); f.wiki = r.scope;
  })).then(() => { env.ctx.toast?.(ok); env.redraw?.(); }).catch(fail(env.ctx));
  if (!st.date) return h("p", { class: "rb-muted rb-preg-ed", style: "margin:0" }, "임신 상태는 이야기 날짜가 정해지면 직접 바꿀 수 있어요.");
  const preg = !!st.conception, wk = pregWeeks(st);
  const weeks = h("input", { class: "rb-input", type: "number", min: 0, max: PREG_MAX_WEEKS, step: 1, value: String(wk ?? 4), "aria-label": "임신 주차" });
  const partner = h("input", { class: "rb-input", type: "text", maxlength: 40, value: st.partner ?? "", placeholder: "상대(비워도 돼요)", "aria-label": "상대" });
  const known = h("input", { type: "checkbox", checked: preg ? !!st.known || null : null, "aria-label": "본인이 알고 있음" });
  const apply = () => save((s) => editPregnancy(s, "preg", { weeks: weeks.value, partner: partner.value, known: known.checked }), preg ? "임신 상태를 고쳤어요. 다음 응답부터 반영돼요." : "임신 중으로 바꿨어요. 다음 응답부터 반영돼요.");
  // 신고 #122: 주기 직접 고치기(오늘이 며칠째인지·주기 길이)
  const cycleRow = () => {
    const dayIn = h("input", { class: "rb-input", type: "number", min: 1, max: 45, step: 1, value: String(cycleDayNow(st) ?? 1), "aria-label": "오늘이 주기 며칠째" });
    const lenIn = h("input", { class: "rb-input", type: "number", min: 21, max: 45, step: 1, value: String(st.length ?? 28), "aria-label": "주기 길이(일)" });
    return h("div", { class: "rb-preg-row" }, h("label", null, h("small", null, "오늘 며칠째"), dayIn), h("label", null, h("small", null, "주기 길이"), lenIn),
      btn("주기 고치기", { size: "sm", onClick: () => save((s) => editCycleDay(s, { day: dayIn.value, length: lenIn.value }), "월경 주기를 고쳤어요. 다음 응답부터 반영돼요.") }));
  };
  const end = (act, label) => async () => { if (await confirmDialog(env.ctx.win, { title: `${label}으로 바꿀까요?`, body: act === "birth" ? "임신이 끝나고 6주 회복 뒤 새 주기가 시작돼요." : "임신이 끝나고 그날부터 새 주기가 시작돼요.", ok: "바꾸기" })) save((s) => editPregnancy(s, act), `${label}으로 바꿨어요.`); };
  return h("details", { class: "rb-preg-ed", open: null },
    h("summary", null, h("b", null, "✎ 월경·임신 직접 바꾸기"), h("small", { class: "rb-muted" }, preg ? ` 지금 임신 ${wk ?? "?"}주` : " 지금 임신 아님")),
    h("div", { class: "rb-preg-row" },
      h("label", null, h("small", null, "임신 주차"), weeks),
      h("label", { class: "wide" }, h("small", null, "상대"), partner),
      h("label", { class: "chk" }, known, h("span", null, "본인이 알고 있음")),
      btn(preg ? "고치기" : "임신 중으로", { size: "sm", kind: "primary", onClick: apply })),
    !preg ? cycleRow() : null,
    preg ? h("div", { class: "rb-preg-row ends" }, btn("출산", { size: "sm", onClick: end("birth", "출산") }), btn("유산", { size: "sm", onClick: end("loss", "유산") }), btn("임신 아님", { size: "sm", onClick: end("none", "임신 아님") })) : null,
    h("p", { class: "rb-muted", style: "margin:0;white-space:normal" }, `이야기 날짜(${st.date}) 기준이에요. 주차를 넣으면 그만큼 거슬러 수정일을 정해요. 직접 바꾼 뒤에도 기록기가 이어서 날짜·출산을 따라가요.`));
}
export const PREGEDIT_CSS = `.rb-preg-ed{margin-top:10px;padding:10px 12px;border-radius:14px;background:var(--rb-surf2)}.rb-preg-ed>summary{cursor:pointer;list-style:none;display:flex;gap:6px;align-items:baseline}.rb-preg-ed>summary::-webkit-details-marker{display:none}
.rb-preg-row{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end;margin-top:10px}.rb-preg-row label{display:flex;flex-direction:column;gap:3px;min-width:84px}.rb-preg-row label.wide{flex:1 1 140px}.rb-preg-row label small{font-size:11.5px;color:var(--rb-sub)}
.rb-preg-row label.chk{flex-direction:row;align-items:center;gap:6px;min-width:0;padding-bottom:6px}.rb-preg-row input[type=number]{width:84px}.rb-preg-row.ends{gap:6px}`;
