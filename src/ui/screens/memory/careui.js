// 장기기억 0.3.75 '기억 돌보기' 창: 건강 검진(기록 못 한 응답·갈라진 기록·인물 후보·빈칸·실패·임베딩 크기)을 한 화면에 보이고 바로 고친다.
import { h } from "../../dom.js";
import { btn, modal, note, confirmDialog } from "../../kit.js";
import { healthOf, findSplits, mergeSplits, candidateList, resolveCandidate, CAND_SUGGEST_AT } from "../../../engine/memcare.js";
import { featureGaps, autoFill } from "../../../data/featurefill.js";
import { mergeSameNames } from "./mergeui.js";
import { createBlankPerson } from "../../../engine/wikiedit.js";
import { folderIdOf } from "../../../data/memorystore.js";
import { readChat, readChar } from "../../../data/apiread.js";

const LV = { ok: "rgba(110,200,140,.9)", info: "rgba(120,170,255,.9)", warn: "rgba(255,190,90,.95)" };
async function vecBytes(api, chaId, chatId) {   // 신고 #50 B2: 조각 저장(<키>.m 목록 + <키>.xx) + 예전 한 덩어리 키
  try {
    const s = typeof api.getLocalPluginStorage === "function" ? await api.getLocalPluginStorage() : api.safeLocalStorage, k = "dusk.embed.vec.v1." + folderIdOf(chaId, chatId);
    const len = async (x) => { const v = await s?.getItem?.(x); return typeof v === "string" ? v.length : 0; };
    let n = await len(k); const m = await s?.getItem?.(k + ".m"); let shards = []; try { shards = JSON.parse(m)?.shards ?? []; } catch { shards = []; }
    for (const x of shards) n += await len(k + "." + x);
    return n;
  } catch { return 0; }
}
export function userNamesOf(f) { return [f?.persona?.name, ...(f?.persona?.aliases ?? []), ...(f?.userAliases ?? [])].filter(Boolean).map(String); }

export async function openCare(ctx, M, cur) {
  const body = h("div", { style: "display:flex;flex-direction:column;gap:10px" }), msg = h("div");
  const runtime = () => M.flow?.runtime?.() ?? null;
  const say = (kind, t) => msg.replaceChildren(note(kind, t));
  const run = (fn) => async () => { try { await fn(); } catch (e) { say("err", e?.message ?? String(e)); } await paint(); };
  async function paint() {
    const f = await M.store.getFolder(cur.chaId, cur.chatId).catch(() => null);
    if (!f) { body.replaceChildren(note("info", "이 채팅에는 아직 기억이 없어요.")); return; }
    const idx = await M.store.getIndex(), inj = idx.settings?.inject ?? {}, users = userNamesOf(f);
    const hv = healthOf(f, { userNames: users, fails: globalThis.__duskMemLog?.items ?? [], gaps: featureGaps(f, inj), retry: runtime()?.care?.pending?.() ?? 0, vecBytes: await vecBytes(ctx.api, cur.chaId, cur.chatId) });
    const act = {
      retry: hv.items[0].n ? btn("다시 하기", { size: "sm", kind: "primary", onClick: run(async () => { say("info", "실패한 기록을 다시 하는 중이에요…"); const n = await runtime()?.care?.retryNow?.(); say("ok", n ? `${n}개를 다시 기록했어요.` : "다시 할 기록을 준비하지 못했어요. 리스에서 이 채팅을 연 상태로 해 주세요."); }) }) : null,
      split: hv.splits.length ? btn("모두 합치기", { size: "sm", kind: "primary", onClick: run(async () => {
        if (!(await confirmDialog(ctx.win, { title: "갈라진 기록을 합칠까요?", body: `${hv.splits.length}묶음을 한 칸으로 모아요. 감정은 가장 최근 값, 호칭·태도는 직접 정한 것(없으면 최근 것)을 남기고 관계 종류는 모두 합쳐요. 되돌리기는 기억 백업으로만 할 수 있어요.`, ok: "합치기" }))) return;
        let n = 0; await M.store.updateFolder(cur.chaId, cur.chatId, (fo) => { n = mergeSplits(fo, findSplits(fo, { userNames: userNamesOf(fo) })); }); say("ok", `${n}묶음을 합쳤어요.`); }) }) : null,
      gap: hv.items[3].n ? btn("지금 채우기", { size: "sm", onClick: run(async () => {
        say("info", "빈칸을 채우는 중이에요…");
        const chat = await readChat(ctx.api, cur.ci, cur.ti).catch(() => null), char = await readChar(ctx.api, cur.ci, cur.ti).catch(() => null);
        const ch = await autoFill(ctx.api, M.store, { chaId: cur.chaId, chatId: cur.chatId, chat, char, inj: { ...inj, autoFill: true }, force: true });
        say(ch.length ? "ok" : "info", ch.length ? `채웠어요 · ${ch.slice(0, 6).join(", ")}` : "이야기에서 찾을 만한 게 없었어요."); }) }) : null,
    };
    const row = (it) => h("div", { class: "rb-card pad", style: `display:flex;gap:10px;align-items:center;border-left:4px solid ${LV[it.level]}` },
      h("div", { style: "flex:1;min-width:0" }, h("b", null, `${it.label} `, h("span", { class: "rb-muted" }, `${it.n}${it.unit ?? (it.key === "vec" ? "" : "개")}`)), it.hint ? h("div", { class: "rb-muted", style: "font-size:12px" }, it.hint) : null),
      act[it.key] ?? null);
    const splitList = hv.splits.length ? h("details", { class: "rb-mem-man" }, h("summary", null, "갈라진 기록 보기"), h("ul", null, hv.splits.slice(0, 30).map((s) => h("li", null, `${{ emo: "감정", talk: "호칭", face: "태도", tie: "관계 종류" }[s.kind]} · ${s.names.join("  /  ")}`)))) : null;
    const cands = candidateList(f, { withIgnored: true });
    const candBox = cands.length ? h("div", { class: "rb-card pad" }, h("b", null, "로어북 밖 인물 후보"),
      h("p", { class: "rb-muted", style: "font-size:12px;margin:4px 0" }, `‘로어북에 있는 인물만 새로 기록’ 때문에 문서를 만들지 않은 인물이에요. ${CAND_SUGGEST_AT}번 넘게 나오면 위로 올라와요. 문서로 만들면 다음 응답부터 이 인물도 기록해요.`),
      ...cands.slice(0, 20).map((c) => h("div", { style: `display:flex;gap:8px;align-items:center;padding:6px 0;border-top:1px solid rgba(127,127,127,.18);${c.ignored ? "opacity:.5" : ""}` },
        h("div", { style: "flex:1;min-width:0" }, h("b", null, c.name), h("span", { class: "rb-muted" }, ` · ${c.n}번${c.n >= CAND_SUGGEST_AT && !c.ignored ? " · 자주 나와요" : ""}`), c.quote ? h("div", { class: "rb-muted", style: "font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" }, c.quote) : null),
        c.ignored ? btn("다시 보기", { size: "sm", onClick: run(() => M.store.updateFolder(cur.chaId, cur.chatId, (fo) => { resolveCandidate(fo, c.k, "unignore"); })) })
          : btn("문서로 만들기", { size: "sm", kind: "primary", onClick: run(async () => {
            await M.store.updateFolder(cur.chaId, cur.chatId, (fo) => { if (!fo.wiki?.documents) throw new Error("인물 위키가 아직 없어요. 리스에서 이 채팅을 열고 한 번 응답을 받은 뒤 해 주세요."); fo.wiki = createBlankPerson(fo.wiki, c.name); resolveCandidate(fo, c.k, "made"); });
            say("ok", `${c.name} 문서를 만들었어요. 다음 응답부터 기록해요.`); }) }),
        c.ignored ? null : btn("무시", { size: "sm", onClick: run(() => M.store.updateFolder(cur.chaId, cur.chatId, (fo) => { resolveCandidate(fo, c.k, "ignore"); })) })))) : null;
    const env = { ctx: { win: ctx.win, memory: M, toast: (t) => ctx.toast(t) }, folder: f, bot: { id: cur.chaId }, chatItem: { id: cur.chatId }, redraw: () => {} };   // 12-13 신고 #182: 이름 표기 때문에 나뉜 인물
    const dupBox = hv.dups.length ? h("div", { class: "rb-card pad", id: "rb-care-dups" }, h("b", null, "같은 사람 같아요"),
      h("p", { class: "rb-muted", style: "font-size:12px;margin:4px 0" }, "소리나 이름이 같아서 골랐어요. 다른 사람이면 그대로 두세요. 합친 뒤에도 인물 메뉴의 ‘합치기 되돌리기’로 돌릴 수 있어요."),
      ...hv.dups.slice(0, 20).map((g) => h("div", { style: "display:flex;gap:8px;align-items:center;padding:6px 0;border-top:1px solid rgba(127,127,127,.18)" },
        h("div", { style: "flex:1;min-width:0" }, h("b", null, g[0].name), h("span", { class: "rb-muted" }, ` ← ${g.slice(1).map((e) => e.name).join(", ")}`)),
        btn("합치기", { size: "sm", kind: "primary", onClick: run(() => mergeSameNames(env, [], g)) })))) : null;
    body.replaceChildren(h("p", { class: "rb-muted", style: "margin:0" }, hv.score ? `살펴볼 곳이 ${hv.score}군데 있어요.` : "기억이 건강해요."), ...[...hv.items.map(row), dupBox, splitList, candBox].filter(Boolean));   // null을 넣으면 'null' 글자가 찍힌다(#320-12)
  }
  await paint();
  return modal(ctx.win, (done) => h("div", { class: "rb-dialog", role: "dialog", "aria-modal": "true", "aria-label": "기억 돌보기", style: "width:min(620px,96vw);max-height:88vh;overflow:auto;display:flex;flex-direction:column;gap:10px" },
    h("h3", null, "기억 돌보기"), msg, body, h("div", { class: "rb-dialog-actions" }, btn("닫기", { onClick: () => done(null) }))));
}
