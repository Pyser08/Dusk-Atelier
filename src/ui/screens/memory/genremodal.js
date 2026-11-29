// 장기기억 0.4.0 ‘성적 취향 장르 로어’ 설정 창(기억 옵션 줄에서 연다).
// 장면 인물의 성적 욕망·이상성향에 맞는 장르 로어를 기억 블록에 넣어, 친밀한 장면을 그 장르로 풀어 가게 한다.
// 기본 장르(성향 분류별)는 글·키워드를 고치거나 끈다. 새 장르는 직접 쓰거나 AI(메인·보조 선택)로 쓴다.
import { h } from "../../dom.js";
import { icon } from "../../icons.js";
import { btn, modal, switchEl, setSwitch, note } from "../../kit.js";
import { readGenreOpt, saveGenreOpt, writeGenreWithAI } from "../../../data/genrelore.js";
import { BUILTIN_GENRES, genreList, normalizeGenreOpt } from "../../../engine/genrelore.js";
import { ensureMemAddonCss } from "./memaddoncss.js";

export const genreLine = (o) => !o.on ? "꺼짐" : `켜짐 · ${genreList(o).filter((g) => g.on).length}개 장르 · AI는 ${o.model === "model" ? "메인" : "보조"} 모델`;

export function genreLoreRow(ctx) {
  const sub = h("small", null, "성적 욕망·이상성향에 맞는 장르로 장면을 풀어 가요");
  const paint = (o) => { sub.textContent = `성적 욕망·이상성향에 맞는 장르로 장면을 풀어 가요 · ${genreLine(o)}`; };
  const row = h("button", { type: "button", class: "rb-srow", id: "rb-genre-row", onClick: () => openGenreModal(ctx, { onSaved: paint }) },
    h("span", { class: "t" }, "성적 취향 장르 로어", sub), h("span", { class: "go", "aria-hidden": "true" }, icon("chevron", 16)));
  readGenreOpt(ctx.api).then(paint).catch(() => {});
  return row;
}

export async function openGenreModal(ctx, { onSaved = null } = {}) {
  ensureMemAddonCss(ctx);
  let o = normalizeGenreOpt(await readGenreOpt(ctx.api, { fresh: true }));
  const msg = h("div", { "aria-live": "polite" }), listEl = h("div", { class: "rb-seed-pools", id: "rb-genre-list" });
  const base = (id) => BUILTIN_GENRES.find((g) => g.id === id);
  const modelSeg = h("div", { class: "rb-ac-seg", role: "radiogroup", "aria-label": "AI로 쓸 모델" }, ...[["submodel", "보조 모델"], ["model", "메인 모델"]].map(([k, label]) =>
    h("button", { type: "button", class: ["rb-ac-segb", o.model === k && "on"], role: "radio", "aria-checked": String(o.model === k), "data-k": k,
      onClick: () => { o.model = k; for (const b of modelSeg.children) { const on = b.dataset.k === k; b.classList.toggle("on", on); b.setAttribute("aria-checked", String(on)); } } }, label)));
  // 장르 한 칸: 켜기 · 이름 · 키워드 · 글 · (기본) 기본으로 / (내 것) 지우기 · AI로 쓰기
  const card = (g) => {
    const on = !o.off.includes(g.id);
    const keys = h("input", { class: "rb-input", value: (g.keys ?? []).join(", "), "aria-label": `${g.label} 키워드`, placeholder: "키워드(쉼표로) — 인물의 성적 욕망·이상성향 글에 나오면 이 장르를 써요" });
    const ta = h("textarea", { class: "rb-input", rows: 3, "aria-label": `${g.label} 로어`, style: "width:100%", placeholder: "이 장르로 친밀한 장면을 어떻게 풀어 갈지(영어 권장)" }, g.text ?? "");
    const label = g.builtin ? null : h("input", { class: "rb-input", value: g.label, maxlength: 40, "aria-label": "장르 이름" });
    const sync = () => {
      if (g.builtin) { const b = base(g.id), kv = keys.value.split(/[,，]/).map((x) => x.trim()).filter(Boolean); const e = {}; if (ta.value.trim() !== b.text) e.text = ta.value.trim(); if (kv.join(",") !== b.keys.join(",")) e.keys = kv; if (Object.keys(e).length) o.edits[g.id] = e; else delete o.edits[g.id]; }
      else { const c = o.custom.find((x) => x.id === g.id); if (c) Object.assign(c, { label: label.value.trim() || c.label, keys: keys.value, text: ta.value.trim() }); }
    };
    keys.addEventListener("input", sync); ta.addEventListener("input", sync); label?.addEventListener("input", sync);
    const ai = btn("AI로 쓰기", { size: "sm", onClick: async (e) => {
      const b = e.currentTarget; b.disabled = true; msg.replaceChildren(note("info", `${o.model === "model" ? "메인" : "보조"} 모델로 ‘${label?.value || g.label}’ 로어를 쓰는 중…`));
      try { const r = await writeGenreWithAI(ctx.api, { label: label?.value || g.label, kind: g.kind, hint: ta.value.trim(), items: g.items ?? [] }, o.model); ta.value = r.text; if (r.keys.length) keys.value = r.keys.join(", "); sync(); msg.replaceChildren(note("ok", "썼어요. 고친 뒤 저장해요.")); }
      catch (err) { msg.replaceChildren(note("err", String(err?.message ?? err))); }
      finally { b.disabled = false; }
    } });
    const tools = g.builtin
      ? btn("기본으로", { size: "sm", onClick: () => { delete o.edits[g.id]; paint(); } })
      : btn("지우기", { size: "sm", kind: "danger", onClick: () => { o.custom = o.custom.filter((x) => x.id !== g.id); o.off = o.off.filter((x) => x !== g.id); paint(); } });
    return h("div", { class: ["rb-seed-cat", "rb-genre-card", !on && "off"], "data-id": g.id },
      h("div", { class: "rb-seed-ch" }, label ?? h("span", null, g.label, g.edited ? h("small", { class: "rb-muted" }, " · 고침") : null),
        switchEl(on, { label: `${g.label} 사용`, onChange: (v, el) => { setSwitch(el, v); o.off = v ? o.off.filter((x) => x !== g.id) : [...o.off, g.id]; } })),
      keys, ta, h("div", { class: "rb-mem-edrow", style: "justify-content:flex-end;gap:6px" }, ai, tools));
  };
  const group = (kind, title) => {
    const gs = genreList(o).filter((g) => g.kind === kind);
    return h("section", { class: "rb-seed-kind", id: `rb-genre-${kind}` },
      h("div", { class: "rb-seed-kh" }, h("b", null, title), h("small", { class: "rb-muted" }, `${gs.filter((g) => g.on).length} / ${gs.length}개 켜짐`)),
      ...gs.map(card),
      h("div", { class: "rb-seed-add" }, btn(`새 ${kind === "kink" ? "이상성향" : "성적 욕망"} 장르`, { size: "sm", id: `rb-genre-new-${kind}`, onClick: () => { o.custom = [...o.custom, { id: `g_${Date.now().toString(36)}`, kind, label: "새 장르", keys: [], text: "" }]; paint(); } })));
  };
  function paint() { listEl.replaceChildren(group("desire", "성적 욕망 장르"), group("kink", "이상성향 장르")); }
  paint();
  const top = { on: o.on };
  return modal(ctx.win, (done) => h("div", { class: "rb-dialog rb-seed-dlg", role: "dialog", "aria-modal": "true", "aria-label": "성적 취향 장르 로어", id: "rb-genre-dlg" },
    h("h3", { class: "rb-h3" }, "성적 취향 장르 로어"),
    h("p", { class: "rb-muted" }, "장면에 나온 인물의 성적 욕망·이상성향에 맞는 장르 로어를 기억 블록에 넣어, 친밀한 장면을 그 장르로 풀어 가게 해요. 맞는 장르가 없으면 넣지 않아요. 키워드나 기본 항목 문장이 인물 위키의 성적 욕망·이상성향 글에 나오면 맞는 것으로 봐요."),
    h("div", { class: "rb-srow rb-seed-sw" }, h("span", { class: "t" }, "사용", h("small", null, "AI 호출은 늘지 않아요(넣는 글만 늘어요)")), switchEl(top.on, { label: "사용", onChange: (v, el) => { setSwitch(el, v); o.on = v; } })),
    h("div", { class: "rb-srow rb-seed-sw" }, h("span", { class: "t" }, "AI로 쓰기에 쓸 모델", h("small", null, "‘AI로 쓰기’를 누를 때만 불러요")), modelSeg),
    listEl, msg,
    h("div", { class: "rb-mem-edrow", style: "justify-content:flex-end;flex-wrap:wrap" },
      btn("닫기", { onClick: () => done(null) }),
      btn("저장", { kind: "primary", id: "rb-genre-save", onClick: async () => {
        try { o.custom = o.custom.filter((c) => c.label && c.text); o = await saveGenreOpt(ctx.api, o); onSaved?.(o); ctx.toast(o.on ? "장르 로어를 저장했어요." : "저장했어요 (꺼짐)."); done(o); }
        catch (e) { msg.replaceChildren(note("err", String(e?.message ?? e))); }
      } }))));
}
