// 장기기억 0.3.75 '기억 묻기' 창(떠 있는 막대의 세 번째 칸·기억 홈): 루네가 이 채팅의 기억을 찾아 대답한다.
// '기억에서 찾기'(기본)는 기록·장면·위키·추억에서 찾고(임베딩이 켜져 있으면 의미로도), '그냥 물어보기'는 기억 없이 AI에게 묻는다.
import { h } from "../../dom.js";
import { btn, modal, segmented } from "../../kit.js";
import { runeFace } from "../../mascot.js";
import { searchMemory, askMessages, splitMood, mentionedDocs, wikiDigest, parseEdits, stripEdits, parseFixes, stripFixes, applyFix, castCounts } from "../../../engine/runeask.js";
import { loadUserName, userLabel, userText } from "./username.js";
import { isUserTag } from "../../../engine/usertext.js";
import { runAITask } from "../../../engine/runai.js";
import { isStopError } from "../../../engine/aistop.js";
import { pickForDusk, runeDefaultPick } from "../../../data/modelhub.js";
import { folderIdOf } from "../../../data/memorystore.js";
import { editCycleDoc } from "../../../data/cyclesync.js";
import { editCycleDay } from "../../../engine/pregedit.js";

const ASK_CSS = `.rb-ask{display:flex;flex-direction:column;gap:10px;width:min(560px,96vw);max-height:88vh}
.rb-ask-log{flex:1;min-height:200px;max-height:56vh;overflow:auto;display:flex;flex-direction:column;gap:10px;padding:4px 2px}
.rb-ask-row{display:flex;gap:8px;align-items:flex-start}.rb-ask-row.me{justify-content:flex-end}
.rb-ask-b{max-width:82%;padding:9px 12px;border-radius:16px;line-height:1.55;white-space:pre-wrap;word-break:break-word;font-size:13.5px}
.rb-ask-row.rune .rb-ask-b{background:rgba(255,255,255,.10);border:1px solid rgba(255,255,255,.2);border-top-left-radius:6px}
.rb-ask-row.me .rb-ask-b{background:color-mix(in srgb,var(--rb-accent,#7c5cf0) 55%,transparent);color:#fff;border-top-right-radius:6px}
.rb-ask-src{font-size:11.5px;opacity:.75;margin-top:4px}.rb-ask-src summary{cursor:pointer}
.rb-ask-edit{margin-top:8px;padding:8px 10px;border-radius:12px;border:1px solid rgba(255,255,255,.25);background:rgba(0,0,0,.18);display:flex;flex-direction:column;gap:6px;white-space:normal}.rb-ask-edit ul{margin:0;padding-left:18px}
.rb-ask-in{display:flex;gap:8px}.rb-ask-in textarea{flex:1;resize:none}
@media (max-width:560px){.rb-ask .rb-seg{width:100%}.rb-ask .rb-seg button{padding-inline:4px;white-space:nowrap;font-size:13px}}`;

const sameName = (a, b) => { const k = (v) => (isUserTag(v) ? userLabel() : String(v)).replace(/\s+/g, ""); return k(a) === k(b); };
export async function openAsk(ctx, { question = "", host = null } = {}) {
  const M = ctx.memory, api = ctx.api;
  const H = host ?? ctx.win, doc = H.ownerDocument ?? H.document ?? document;
  if (!doc.getElementById("rb-ask-css")) { const st = doc.createElement("style"); st.id = "rb-ask-css"; st.textContent = ASK_CSS; (doc.head ?? doc.body).appendChild(st); }
  const history = []; let mode = "memory", busy = false, ac = null;
  // 2.2.73 묻는 모델: 보조 모델(기본) · 메인 모델 · Dusk 설정(정리 노트 모델). 이 기기에 기억
  const MODEL_KEY = "dusk.rune.model";
  let model = "submodel", chosen = false; try { const v = await api.pluginStorage?.getItem?.(MODEL_KEY); if (["submodel", "model", "dusk"].includes(v)) { model = v; chosen = true; } } catch { /* 기본 */ }
  // 12-18 신고 #267: 고르지 않았으면 장기기억 분석 모델 칸(메모리 등)을 따른다
  const pickOf = async () => (!chosen ? runeDefaultPick("기억 묻기") : model === "dusk" ? pickForDusk(api, "director") : { mode: model, stage: "기억 묻기" });
  const log = h("div", { class: "rb-ask-log", "aria-live": "polite" });
  const face = (mood) => runeFace(mood, 40);
  const add = (who, text, { mood = "smile", src = null } = {}) => {
    const b = h("div", { class: "rb-ask-b" }, text, src?.length ? h("details", { class: "rb-ask-src" }, h("summary", null, `찾은 기억 ${src.length}개`), h("ol", null, src.map((x) => h("li", null, `(${x.kind}) ${x.text}`)))) : null);
    const row = h("div", { class: `rb-ask-row ${who}` }, who === "rune" ? face(mood) : null, b);
    log.appendChild(row); log.scrollTop = log.scrollHeight; return { row, b };
  };
  add("rune", "안녕하세요, 루네예요! 이 채팅 기록장은 제가 다 들고 있어요. 궁금한 거 있으면 물어봐 주세요. 헤헤, 뭐든 찾아 드릴게요!", { mood: "wink" });
  const input = h("textarea", { class: "rb-input", rows: 2, placeholder: "예) 리나랑 처음 싸운 게 언제였지?", "aria-label": "루네에게 물어보기" });
  input.value = question;
  const modeSeg = segmented([["memory", "기억에서 찾기"], ["free", "그냥 물어보기"]], mode, (v) => { mode = v; input.placeholder = v === "memory" ? "예) 리나랑 처음 싸운 게 언제였지?" : "예) 장기기억 기록 모델은 어떤 게 좋아?"; }, "묻는 방식");
  async function ask() {
    const q = input.value.trim(); if (!q || busy) return;
    busy = true; sendBtn.disabled = true; input.value = ""; add("me", q);
    const wait = add("rune", "기록장 넘겨 보는 중이에요… 팔랑팔랑", { mood: "thinking" });
    try {
      let hits = [], bot = "", people = [], wiki = "", cur = null, f = null, user = "", cast = null;
      if (mode === "memory") {
        cur = await M.switches.currentChat().catch(() => null);
        if (!cur) throw Object.assign(new Error("열린 채팅이 없어서 기록을 찾을 수 없어요. 리스에서 채팅을 연 뒤 다시 물어봐 주세요."), { rune: "sorry" });
        f = await M.store.getFolder(cur.chaId, cur.chatId).catch(() => null);
        if (!f) throw Object.assign(new Error("이 채팅에는 아직 모아 둔 기억이 없어요. 대화가 조금 쌓이면 찾아 드릴게요!"), { rune: "sorry" });
        user = await loadUserName(ctx).catch(() => ""); if (user === "나") user = "";   // 12-27 기록 속 {{user}}가 누구인지(이름을 모르면 엔진이 '플레이어'라고 부른다)
        let sem = null; try { sem = await M.embedder?.scores?.(folderIdOf(cur.chaId, cur.chatId), f, q, { budgetMs: 4000 }); } catch { sem = null; }
        hits = searchMemory(f, q, { sem, user: user || "플레이어" }); cast = castCounts(f, { user });
        bot = cur.name ?? cur.botName ?? ""; people = Object.values(f.wiki?.documents ?? {}).filter((d) => d?.type === "Character").map((d) => d.title);
        wiki = wikiDigest(f, mentionedDocs(f, q + " " + (history.at(-1)?.q ?? ""), { user }));   // 2.4.0 질문(과 직전 질문)에 나온 인물의 위키 전체
      }
      ac = new AbortController();
      const raw = await runAITask("기억 묻기", api, askMessages({ question: q, mode, hits, bot, people, history, wiki, user, cast }), await pickOf(), ac.signal);
      const a = String(raw ?? "").replace(/<think>[\s\S]*?<\/think>/gi, "").trim() || "앗, 대답을 만들지 못했어요. 한 번만 더 물어봐 주세요.";
      const edits = mode === "memory" ? parseEdits(a) : [], fixes = mode === "memory" ? parseFixes(a) : [], sm = splitMood(userText(stripFixes(stripEdits(a))));
      wait.row.remove(); const said = add("rune", sm.text, { mood: sm.mood, src: mode === "memory" ? hits : null });
      history.push({ q, a: sm.text });
      for (const e of edits) said.b.appendChild(editCard(e, cur, f));
      for (const x of fixes) said.b.appendChild(fixCard(x, cur, hits, f, user));
    } catch (e) {
      wait.row.remove();
      add("rune", isStopError(e) ? "알겠어요, 찾던 걸 멈췄어요." : e?.rune ? e.message : `앗, 대답하다가 문제가 생겼어요. (${String(e?.message ?? e).slice(0, 140)})`, { mood: "sorry" });
    } finally { busy = false; sendBtn.disabled = false; ac = null; input.focus(); }
  }
  // 2.4.0 루네가 [수정:이름|지시]를 붙이면 → 인물 화면 '직접 지시하기'와 같은 컨트롤러로 변경안을 만들고, 사용자가 '반영'을 눌러야 저장
  function editCard(e, cur, f) {
    const box = h("div", { class: "rb-ask-edit" }), doc0 = Object.values(f?.wiki?.documents ?? {}).find((d) => d?.type === "Character" && [d.title, ...(d.aliases ?? [])].some((n) => sameName(n, e.name)));
    const say = (t) => box.replaceChildren(h("b", null, `✎ ${e.name}`), h("div", null, t));
    if (!doc0) { say(`위키에 ‘${e.name}’ 문서가 없어서 고칠 수 없어요.`); return box; }
    const go = async () => {
      say("변경안 만드는 중…");
      const { toolsFor } = await import("./aitools.js");
      const chk = await toolsFor({ ctx, folder: f, bot: { id: cur.chaId, index: cur.ci }, chatItem: { index: cur.ti, id: cur.chatId } });
      if (!chk.tools) return say(chk.why);
      const st = await chk.tools.command.generate(doc0.id, e.instruction), ch = st.proposal?.changes ?? [];
      if (st.phase === "failed" || !ch.length) return say(st.error || "바꿀 내용이 없대요.");
      box.replaceChildren(h("b", null, `✎ ${e.name} 변경안 ${ch.length}개`),
        h("ul", null, ch.slice(0, 12).map((c) => h("li", null, `${c.label ?? c.heading ?? c.key ?? "항목"}: ${String(c.after ?? c.value ?? c.text ?? "").slice(0, 160)}`))),
        h("div", { style: "display:flex;gap:6px" },
          btn("반영", { kind: "primary", size: "sm", onClick: async () => { const r = await chk.tools.command.apply(); say(r.phase === "failed" ? r.error : "반영했어요! 위키에 저장됐어요."); } }),
          btn("취소", { size: "sm", onClick: () => { chk.tools.command.cancel(); say("취소했어요."); } })));
    };
    box.append(h("b", null, `✎ ${e.name}`), h("div", null, e.instruction), btn("변경안 만들기", { kind: "primary", size: "sm", onClick: () => go().catch((x) => say(String(x?.message ?? x))) }));
    return box;
  }
  // 12-07 사용자 결정: 루네가 부탁받으면 기억 조각(기록·장면·추억·위키 칸)과 월경 주기도 고친다 — 줄마다 '반영'을 눌러야 저장
  function fixCard(x, cur, hits, f, user) {
    const box = h("div", { class: "rb-ask-edit" }), say = (t) => box.replaceChildren(h("b", null, "✎ 기억 고치기"), h("div", null, t));
    const hit = x.kind === "cycle" ? null : hits[x.n - 1];
    const doc0 = x.kind === "cycle" ? Object.values(f?.wiki?.documents ?? {}).find((d) => d?.type === "Character" && [d.title, ...(d.aliases ?? [])].some((n) => sameName(n, x.name))) : null;
    if (x.kind !== "cycle" && !hit) { say(`${x.n}번 조각을 찾지 못했어요.`); return box; }
    if (x.kind === "cycle" && !doc0) { say(`위키에 ‘${x.name}’ 문서가 없어서 주기를 고칠 수 없어요.`); return box; }
    const what = x.kind === "cycle" ? `${x.name} 월경 주기 → 오늘 ${x.day}일째 · 주기 ${x.length}일` : x.kind === "del" ? `(${hit.kind}) 지우기: ${hit.text.slice(0, 160)}` : `(${hit.kind}) ${hit.text.slice(0, 120)}\n→ ${x.text.slice(0, 300)}`;
    const go = async () => {
      let ok = false;
      await M.store.updateFolder(cur.chaId, cur.chatId, (fo) => {
        if (x.kind === "cycle") { const r = editCycleDoc(fo.wiki, doc0.id, (st) => editCycleDay(st, { day: x.day, length: x.length })); if (r.changed.length) { fo.wiki = r.scope; ok = true; } }
        else ok = applyFix(fo, hit, x, { user });
      });
      say(ok ? "반영했어요! 기록장에 저장됐어요." : x.kind === "cycle" ? "주기를 고칠 수 없어요(이야기 날짜가 아직 없거나 임신 중이에요)." : "이미 바뀌었거나 찾을 수 없어서 못 고쳤어요.");
    };
    box.append(h("b", null, "✎ 기억 고치기"), h("div", { style: "white-space:pre-wrap" }, what), h("div", { style: "display:flex;gap:6px" },
      btn("반영", { kind: "primary", size: "sm", onClick: () => go().catch((e) => say(String(e?.message ?? e))) }), btn("취소", { size: "sm", onClick: () => say("취소했어요.") })));
    return box;
  }
  input.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(); } });
  const sendBtn = btn("묻기", { kind: "primary", onClick: ask });
  if (question) setTimeout(ask, 0);
  return modal(H, (done) => h("div", { class: "rb-dialog rb-ask", role: "dialog", "aria-modal": "true", "aria-label": "루네에게 기억 묻기" },
    h("div", { style: "display:flex;align-items:center;gap:10px" }, runeFace("basic", 34), h("h3", { style: "margin:0;flex:1" }, "루네에게 묻기"), btn("닫기", { size: "sm", onClick: () => { ac?.abort?.(); done(null); } })),
    modeSeg, log, h("div", { class: "rb-ask-in" }, input, sendBtn),
    h("div", { style: "display:flex;gap:8px;align-items:center;flex-wrap:wrap" }, h("small", { class: "rb-muted" }, "루네 모델(점검·캐시 진단도 같이)"),
      // 12-19 신고 #287: 고르지 않았는데도 '보조 모델'이 켜져 보였고, 한 번 누르면 점검·캐시 진단까지 보조 모델로 굳었다 → '기억 모델 따라감'을 기본 칸으로 보이고, 누르면 고른 값을 지운다
      segmented([["auto", "기억 모델"], ["submodel", "보조 모델"], ["model", "메인 모델"], ["dusk", "Dusk 설정"]], chosen ? model : "auto", (v) => { chosen = v !== "auto"; if (chosen) model = v; try { if (chosen) api.pluginStorage?.setItem?.(MODEL_KEY, v); else if (api.pluginStorage?.removeItem) api.pluginStorage.removeItem(MODEL_KEY); else api.pluginStorage?.setItem?.(MODEL_KEY, "auto"); } catch { /* 이번만 */ } }, "루네 모델"),
      h("small", { class: "rb-muted" }, "질문마다 1번 호출 · ‘기억에서 찾기’는 이 채팅의 기록·위키를 보고, 부탁하면 위키·기록·장면·월경 주기도 고쳐요(반영을 눌러야 저장)."))));
}
