// 장기기억 0.3.75 '기억 묻기' 창(떠 있는 막대의 세 번째 칸·기억 홈): 루네가 이 채팅의 기억을 찾아 대답한다.
// '기억에서 찾기'(기본)는 기록·장면·위키·추억에서 찾고(임베딩이 켜져 있으면 의미로도), '그냥 물어보기'는 기억 없이 AI에게 묻는다.
import { h } from "../../dom.js";
import { btn, modal, segmented } from "../../kit.js";
import { runeFace } from "../../mascot.js";
import { searchMemory, askMessages, splitMood } from "../../../engine/runeask.js";
import { runAITask } from "../../../engine/runai.js";
import { isStopError } from "../../../engine/aistop.js";
import { pickForStage } from "../../../data/modelhub.js";
import { folderIdOf } from "../../../data/memorystore.js";

const ASK_CSS = `.rb-ask{display:flex;flex-direction:column;gap:10px;width:min(560px,96vw);max-height:88vh}
.rb-ask-log{flex:1;min-height:200px;max-height:56vh;overflow:auto;display:flex;flex-direction:column;gap:10px;padding:4px 2px}
.rb-ask-row{display:flex;gap:8px;align-items:flex-start}.rb-ask-row.me{justify-content:flex-end}
.rb-ask-b{max-width:82%;padding:9px 12px;border-radius:16px;line-height:1.55;white-space:pre-wrap;word-break:break-word;font-size:13.5px}
.rb-ask-row.rune .rb-ask-b{background:rgba(255,255,255,.10);border:1px solid rgba(255,255,255,.2);border-top-left-radius:6px}
.rb-ask-row.me .rb-ask-b{background:color-mix(in srgb,var(--rb-accent,#7c5cf0) 55%,transparent);color:#fff;border-top-right-radius:6px}
.rb-ask-src{font-size:11.5px;opacity:.75;margin-top:4px}.rb-ask-src summary{cursor:pointer}
.rb-ask-in{display:flex;gap:8px}.rb-ask-in textarea{flex:1;resize:none}`;

export async function openAsk(ctx, { question = "", host = null } = {}) {
  const M = ctx.memory, api = ctx.api;
  const H = host ?? ctx.win, doc = H.ownerDocument ?? H.document ?? document;
  if (!doc.getElementById("rb-ask-css")) { const st = doc.createElement("style"); st.id = "rb-ask-css"; st.textContent = ASK_CSS; (doc.head ?? doc.body).appendChild(st); }
  const history = []; let mode = "memory", busy = false, ac = null;
  // 2.2.73 묻는 모델: 보조 모델(기본) · 메인 모델 · Dusk 설정(정리 노트 모델). 이 기기에 기억
  const MODEL_KEY = "dusk.rune.model";
  let model = "submodel"; try { const v = await api.pluginStorage?.getItem?.(MODEL_KEY); if (["submodel", "model", "dusk"].includes(v)) model = v; } catch { /* 기본 */ }
  const pickOf = async () => (model === "dusk" ? pickForStage(api, "director") : { mode: model, stage: "기억 묻기" });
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
      let hits = [], bot = "", people = [];
      if (mode === "memory") {
        const cur = await M.switches.currentChat().catch(() => null);
        if (!cur) throw Object.assign(new Error("열린 채팅이 없어서 기록을 찾을 수 없어요. 리스에서 채팅을 연 뒤 다시 물어봐 주세요."), { rune: "sorry" });
        const f = await M.store.getFolder(cur.chaId, cur.chatId).catch(() => null);
        if (!f) throw Object.assign(new Error("이 채팅에는 아직 모아 둔 기억이 없어요. 대화가 조금 쌓이면 찾아 드릴게요!"), { rune: "sorry" });
        let sem = null; try { sem = await M.embedder?.scores?.(folderIdOf(cur.chaId, cur.chatId), f, q, { budgetMs: 4000 }); } catch { sem = null; }
        hits = searchMemory(f, q, { sem });
        bot = cur.name ?? cur.botName ?? ""; people = Object.values(f.wiki?.documents ?? {}).filter((d) => d?.type === "Character").map((d) => d.title);
      }
      ac = new AbortController();
      const raw = await runAITask("기억 묻기", api, askMessages({ question: q, mode, hits, bot, people, history }), await pickOf(), ac.signal);
      const a = String(raw ?? "").replace(/<think>[\s\S]*?<\/think>/gi, "").trim() || "앗, 대답을 만들지 못했어요. 한 번만 더 물어봐 주세요.";
      const sm = splitMood(a);
      wait.row.remove(); add("rune", sm.text, { mood: sm.mood, src: mode === "memory" ? hits : null });
      history.push({ q, a: sm.text });
    } catch (e) {
      wait.row.remove();
      add("rune", isStopError(e) ? "알겠어요, 찾던 걸 멈췄어요." : e?.rune ? e.message : `앗, 대답하다가 문제가 생겼어요. (${String(e?.message ?? e).slice(0, 140)})`, { mood: "sorry" });
    } finally { busy = false; sendBtn.disabled = false; ac = null; input.focus(); }
  }
  input.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(); } });
  const sendBtn = btn("묻기", { kind: "primary", onClick: ask });
  if (question) setTimeout(ask, 0);
  return modal(H, (done) => h("div", { class: "rb-dialog rb-ask", role: "dialog", "aria-modal": "true", "aria-label": "루네에게 기억 묻기" },
    h("div", { style: "display:flex;align-items:center;gap:10px" }, runeFace("basic", 34), h("h3", { style: "margin:0;flex:1" }, "루네에게 묻기"), btn("닫기", { size: "sm", onClick: () => { ac?.abort?.(); done(null); } })),
    modeSeg, log, h("div", { class: "rb-ask-in" }, input, sendBtn),
    h("div", { style: "display:flex;gap:8px;align-items:center;flex-wrap:wrap" }, h("small", { class: "rb-muted" }, "묻는 모델"),
      segmented([["submodel", "보조 모델"], ["model", "메인 모델"], ["dusk", "Dusk 설정"]], model, (v) => { model = v; try { api.pluginStorage?.setItem?.(MODEL_KEY, v); } catch { /* 이번만 */ } }, "묻는 모델"),
      h("small", { class: "rb-muted" }, "질문마다 1번 호출 · ‘기억에서 찾기’는 이 채팅의 기록만 봐요."))));
}
