// 페르소나 선택기 + 봇 맞춤 설명 창 (떠 있는 막대 '페르소나' 칸). Dusk 창 없이 리스 화면 위에 뜬다(dialogAnywhere).
// 1) 이 봇에 쓸 페르소나 할당  2) 그 페르소나의 '이 봇용 설명' — AI에게 물어보기(견본 여러 개 중 고르기) / AI에게 시키기(지시대로 하나) / 직접 고치기.
// 실제로 바꿔 넣는 일은 data/personafit.js의 요청 훅이 한다(저장된 리스 페르소나는 그대로).
import { h, replace } from "../dom.js";
import { btn, modal, segmented, switchEl, badge } from "../kit.js";
import { isStopError } from "../../engine/aistop.js";

const CSS = `
.rb-pfit{width:min(640px,96vw);max-height:min(88vh,900px);display:flex;flex-direction:column;gap:12px;overflow:auto}
.rb-pfit h4{margin:4px 0 2px;font-size:14px}
.rb-pfit-list{display:flex;flex-direction:column;gap:6px}
.rb-pfit-row{display:flex;align-items:center;gap:8px;padding:9px 11px;border-radius:12px;border:1px solid var(--rb-line,rgba(127,127,127,.2));background:rgba(127,127,127,.06);cursor:pointer;text-align:left;color:inherit;font:inherit;width:100%}
.rb-pfit-row[aria-pressed=true]{border-color:var(--rb-acc,#7c5cf0);background:color-mix(in srgb,var(--rb-acc,#7c5cf0) 14%,transparent)}
.rb-pfit-row .nm{flex:1;min-width:0;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rb-pfit-ava{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;flex:none;font-weight:800;color:#fff;background:color-mix(in srgb,var(--rb-acc,#7c5cf0) 70%,#555)}
.rb-pfit-box{display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:14px;border:1px solid var(--rb-line,rgba(127,127,127,.2))}
.rb-pfit-box textarea{min-height:160px;resize:vertical;font:inherit;line-height:1.5}
.rb-pfit-pre{white-space:pre-wrap;max-height:220px;overflow:auto;margin:0;padding:10px;border-radius:10px;background:rgba(127,127,127,.1);font:inherit;font-size:13px;line-height:1.5}
.rb-pfit-two{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.rb-pfit-big{display:flex;flex-direction:column;align-items:flex-start;gap:3px;padding:12px;border-radius:12px;border:1px solid var(--rb-line,rgba(127,127,127,.25));background:rgba(127,127,127,.08);color:inherit;font:inherit;cursor:pointer;text-align:left}
.rb-pfit-big b{font-size:14px}.rb-pfit-big small{opacity:.75;font-size:12px}
.rb-pfit-warn{padding:8px 10px;border-radius:10px;background:rgba(240,170,60,.15);font-size:12.5px}
.rb-pfit-bar{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
@media (max-width:520px){.rb-pfit-two{grid-template-columns:1fr}}`;

const MODEL_KEY = "dusk.personafit.model";
const nameOf = (p) => p?.name || "(이름 없음)";

/** ctx: Dusk 앱 ctx(api·toast), fit: createPersonaFit 결과, host: 띄울 곳 */
export async function openPersonaFit(ctx, { fit, host = null } = {}) {
  const api = ctx.api, H = host ?? ctx.win, doc = H.ownerDocument ?? document;
  if (!doc.getElementById("rb-pfit-css")) { const st = doc.createElement("style"); st.id = "rb-pfit-css"; st.textContent = CSS; (doc.head ?? doc.body).appendChild(st); }
  let model = "submodel"; try { const v = await api.pluginStorage?.getItem?.(MODEL_KEY); if (["submodel", "model"].includes(v)) model = v; } catch { /* 기본 */ }
  let st = await fit.info(), focus = "", busy = false, ac = null, samples = null, orderText = "", view = "main";
  const body = h("div", { style: "display:flex;flex-direction:column;gap:12px" });
  const msg = h("div", { class: "rb-muted", "aria-live": "polite", style: "font-size:12.5px;min-height:1em" });
  const say = (t) => { msg.textContent = t ?? ""; };
  const toast = (t, o) => { try { ctx.toast?.(t, o); } catch { /* 없음 */ } say(t); };
  const usedPid = () => st.plan?.wanted?.id ?? "";
  const pOf = (id) => st.personas.find((p) => p?.id === id) ?? null;
  const refresh = async () => { st = await fit.info(); draw(); };

  function personaRows() {
    const { personas, selected, bound, assigned } = st;
    const rows = personas.filter((p) => p?.id).map((p) => {
      const i = personas.indexOf(p), marks = [];
      if (bound === p.id) marks.push(badge("채팅에 연결됨", "acc"));
      else if (!bound && i === selected) marks.push(badge("리스에서 고른 것", "mute"));
      if (assigned === p.id) marks.push(badge("이 봇 할당", "ok"));
      if (st.fits?.[p.id]?.text) marks.push(badge(st.fits[p.id].on === false ? "맞춤 꺼짐" : "이 봇 맞춤", st.fits[p.id].on === false ? "mute" : "acc"));
      const b = h("button", { type: "button", class: "rb-pfit-row", "aria-pressed": String(focus === p.id), onClick: () => { focus = p.id; samples = null; view = "main"; draw(); } },
        h("span", { class: "rb-pfit-ava", "aria-hidden": "true" }, nameOf(p).slice(0, 1)), h("span", { class: "nm" }, nameOf(p)), ...marks);
      return b;
    });
    return rows.length ? h("div", { class: "rb-pfit-list", role: "list" }, ...rows) : h("p", { class: "rb-muted" }, "리스 페르소나가 없어요. 리스 설정 › 페르소나에서 먼저 만들어 주세요.");
  }

  async function run(mode, persona) {
    if (busy) return; busy = true; ac = new AbortController(); samples = null; view = mode === "ask" ? "asking" : "ordering"; draw();
    say(mode === "ask" ? "봇 설정을 읽고 견본을 만드는 중이에요…" : "말한 대로 고치는 중이에요…");
    try {
      const base = st.fits?.[persona.id]?.text ?? "";
      samples = await fit.generate({ persona, mode, instruction: orderText, base, pick: { mode: model, label: "페르소나 맞추기" }, signal: ac.signal });
      view = "pick"; say(mode === "ask" ? `견본 ${samples.length}개 — 마음에 드는 걸 고르세요. 고른 뒤에도 고칠 수 있어요.` : "결과예요. 마음에 들면 저장하세요.");
    } catch (e) {
      view = "main"; say(isStopError(e) || e?.name === "AbortError" ? "멈췄어요." : `만들지 못했어요: ${e?.message ?? e}`);
    } finally { busy = false; ac = null; draw(); }
  }

  async function save(persona, text, how) {
    if (!st.cur?.botId) return toast("이 봇의 id를 몰라서 저장할 수 없어요.", { error: true });
    await fit.saveFit(st.cur.botId, persona.id, { text, how, base: fit.baseOf(persona), bot: st.cur.botName });
    samples = null; view = "main";
    await refresh();
    toast(usedPid() === persona.id ? `'${st.cur.botName || "이 봇"}'에서는 이제 이 설명이 들어가요.` : `저장했어요. 이 페르소나를 이 봇에 할당하거나 고르면 들어가요.`);
  }

  function fitBox(persona) {
    const f = st.fits?.[persona.id], box = h("div", { class: "rb-pfit-box" });
    const used = usedPid() === persona.id;
    box.append(h("h4", null, `‘${nameOf(persona)}’의 이 봇용 설명`),
      h("small", { class: "rb-muted" }, used ? "지금 이 봇 채팅에 들어가는 페르소나예요." : "지금 이 봇에 들어가는 페르소나가 아니에요. 위에서 할당하면 이 설명이 들어가요."));

    if (view === "asking" || view === "ordering") {
      box.append(h("p", { class: "rb-p" }, view === "asking" ? "AI가 봇 설명·로어북을 읽고 견본을 만드는 중…" : "AI가 말한 대로 고치는 중…"),
        h("div", { class: "rb-pfit-bar" }, btn("멈추기", { size: "sm", onClick: () => ac?.abort?.() })));
      return box;
    }
    if (view === "pick" && samples?.length) {
      samples.forEach((s, i) => box.append(h("div", { class: "rb-pfit-box" },
        h("div", { class: "rb-pfit-bar" }, h("b", { style: "flex:1" }, s.title ? `견본 ${i + 1} · ${s.title}` : samples.length > 1 ? `견본 ${i + 1}` : "결과"),
          btn("이걸로", { kind: "primary", size: "sm", onClick: () => save(persona, s.text, samples.length > 1 ? "ask" : "order").catch((e) => say(`저장 실패: ${e?.message ?? e}`)) })),
        h("pre", { class: "rb-pfit-pre" }, s.text))));
      box.append(h("div", { class: "rb-pfit-bar" }, btn("다시 만들기", { size: "sm", onClick: () => run(samples.length > 1 ? "ask" : "order", persona) }), btn("그만두기", { size: "sm", onClick: () => { samples = null; view = "main"; say(""); draw(); } })));
      return box;
    }
    if (view === "order") {
      const ta = h("textarea", { class: "rb-input", rows: 3, placeholder: "예) 무협 세계니까 직업을 표국 호위무사로, 말투는 그대로 둬 줘", "aria-label": "AI에게 시킬 내용" });
      ta.value = orderText; ta.addEventListener("input", () => { orderText = ta.value; });
      box.append(h("b", null, "AI에게 시키기"), ta,
        h("div", { class: "rb-pfit-bar" }, btn("시키기", { kind: "primary", size: "sm", onClick: () => { if (!orderText.trim()) return say("무엇을 바꿀지 적어 주세요."); run("order", persona); } }), btn("취소", { size: "sm", onClick: () => { view = "main"; draw(); } })));
      setTimeout(() => ta.focus(), 30);
      return box;
    }

    const aiBtns = (again) => h("div", { class: "rb-pfit-two" },
      h("button", { type: "button", class: "rb-pfit-big", onClick: () => run("ask", persona) }, h("b", null, again ? "AI에게 다시 물어보기" : "AI에게 물어보기"), h("small", null, "핵심(이름·성격)은 두고 용어·설정만 이 봇 세계에 맞춘 견본 3개를 받아 골라요.")),
      h("button", { type: "button", class: "rb-pfit-big", onClick: () => { view = "order"; draw(); } }, h("b", null, "AI에게 시키기"), h("small", null, "어떻게 바꿀지 직접 말하면 그대로 고쳐 줘요.")));

    if (!f?.text) {
      box.append(h("p", { class: "rb-p", style: "margin:0" }, "아직 이 봇용 설명이 없어요. 지금은 원래 설명이 그대로 들어가요."), aiBtns(false));
      return box;
    }
    const sw = switchEl(f.on !== false, { label: "이 봇용 설명 쓰기", onChange: async (v, el) => { el.setAttribute("aria-checked", v ? "true" : "false"); await fit.setOn(st.cur.botId, persona.id, v); await refresh(); toast(v ? "이 봇용 설명을 켰어요." : "꺼서 원래 설명이 들어가요."); } });
    const ta = h("textarea", { class: "rb-input", "aria-label": "이 봇용 설명" }); ta.value = f.text;
    const orig = h("pre", { class: "rb-pfit-pre", hidden: true }, String(persona.personaPrompt ?? "") || "(비어 있음)");
    box.append(...[
      h("div", { class: "rb-pfit-bar" }, h("span", { style: "flex:1" }, "이 봇에서 쓰기"), sw),
      st.stale(persona.id) ? h("div", { class: "rb-pfit-warn" }, "맞춘 뒤에 원래 페르소나 설명이 바뀌었어요. 바뀐 내용을 반영하려면 다시 물어보거나 시키세요.") : null,
      ta,
      h("div", { class: "rb-pfit-bar" },
        btn("고친 내용 저장", { kind: "primary", size: "sm", onClick: () => { if (!ta.value.trim()) return say("비어 있으면 저장하지 않아요. 지우려면 '지우기'를 누르세요."); save(persona, ta.value, "edit").catch((e) => say(`저장 실패: ${e?.message ?? e}`)); } }),
        btn("원래 설명 보기", { size: "sm", onClick: (ev) => { orig.hidden = !orig.hidden; ev.currentTarget.textContent = orig.hidden ? "원래 설명 보기" : "원래 설명 숨기기"; } }),
        btn("지우기", { size: "sm", kind: "danger", onClick: async () => {
          const old = st.fits?.[persona.id], bot = st.cur.botId;
          await fit.removeFit(bot, persona.id); await refresh();
          toast("이 봇용 설명을 지웠어요. 원래 설명이 들어가요.", old ? { action: { label: "되돌리기", run: async () => { await fit.saveFit(bot, persona.id, { text: old.text, how: old.how, base: old.base, bot: old.bot }); if (old.on === false) await fit.setOn(bot, persona.id, false); await refresh(); } } } : {});
        } })),
      orig, aiBtns(true)].filter(Boolean));
    return box;
  }

  function draw() {
    if (!st.cur) return replace(body, h("p", { class: "rb-p" }, "열린 채팅이 없어요. 봇 채팅을 연 뒤 다시 눌러 주세요."));
    if (!st.cur.botId) return replace(body, h("p", { class: "rb-p" }, "이 봇의 id를 읽지 못해서 봇별로 기억할 수 없어요."));
    if (!focus || !pOf(focus)) focus = usedPid() || st.personas.find((p) => p?.id)?.id || "";
    const fp = pOf(focus);
    const used = st.plan?.wanted;
    const srcText = st.plan?.source === "bound" ? "채팅에 연결된 페르소나" : st.plan?.source === "bot" ? "이 봇에 할당한 페르소나" : "리스에서 고른 페르소나";
    const assignBar = fp ? h("div", { class: "rb-pfit-bar" },
      st.assigned === fp.id
        ? btn("할당 해제", { size: "sm", onClick: async () => { await fit.assign(st.cur.botId, "", st.cur.botName); await refresh(); toast("할당을 풀었어요. 리스에서 고른 페르소나가 들어가요."); } })
        : btn(`‘${nameOf(fp)}’을(를) 이 봇에 할당`, { kind: "primary", size: "sm", onClick: async () => { await fit.assign(st.cur.botId, fp.id, st.cur.botName); await refresh(); toast(`이 봇에 들어갈 때마다 ‘${nameOf(fp)}’ 설명을 써요.`); } }),
      h("small", { class: "rb-muted" }, "할당하면 이 봇 채팅마다 그 페르소나 설명이 들어가요(이름표·그림은 리스 그대로).")) : null;
    replace(body,
      h("div", { class: "rb-pfit-box" },
        h("div", null, h("b", null, "지금 들어가는 페르소나: "), used ? `${nameOf(used)} · ${srcText}` : "없음", used && st.plan?.fit ? h("span", null, " · ", badge("이 봇 맞춤 설명", "acc")) : null),
        st.bound ? h("small", { class: "rb-muted" }, "이 채팅은 리스에서 페르소나가 연결돼 있어 연결된 페르소나가 먼저예요(할당은 연결 안 된 채팅에 들어가요).") : null,
        st.hooked === false && (st.assigned || Object.keys(st.fits ?? {}).length) ? h("div", { class: "rb-pfit-warn" }, "리스가 요청을 바꾸는 연결을 허락하지 않아 아직 바꿔 넣지 못해요. 권한 창이 뜨면 허락해 주세요.") : null),
      h("h4", null, "페르소나 고르기"), personaRows(), assignBar,
      fp ? fitBox(fp) : null);
  }

  draw();
  return modal(H, (done) => h("div", { class: "rb-dialog rb-pfit", role: "dialog", "aria-modal": "true", "aria-label": "봇 맞춤 페르소나" },
    h("div", { style: "display:flex;align-items:center;gap:10px" },
      h("h3", { class: "rb-h3", style: "margin:0;flex:1" }, `페르소나${st.cur?.botName ? ` · ${st.cur.botName}` : ""}`),
      btn("닫기", { size: "sm", onClick: () => { ac?.abort?.(); done(null); } })),
    h("p", { class: "rb-muted", style: "margin:0;font-size:12.5px" }, "봇마다 페르소나를 정하고, 그 봇 세계에 맞게 살짝 고친 설명을 기억해 둬요. 리스에 저장된 원래 페르소나는 바뀌지 않고, 이 봇 요청에만 바뀐 설명이 들어가요."),
    body, msg,
    h("div", { class: "rb-pfit-bar" }, h("small", { class: "rb-muted" }, "맞추는 모델"),
      segmented([["submodel", "보조 모델"], ["model", "메인 모델"]], model, (v) => { model = v; try { api.pluginStorage?.setItem?.(MODEL_KEY, v); } catch { /* 이번만 */ } }, "맞추는 모델"))));
}
