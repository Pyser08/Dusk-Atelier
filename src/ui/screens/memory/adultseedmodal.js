// 2.2.6 ‘처음 등장 때 성인 항목 무작위로’ 설정 창(임베딩 창처럼 기억 옵션 줄에서 연다).
// 켜기 · 무작위로 정할 것(월경 · 성적 관심/성적 항목 · 성적 욕망 · 이상성향) · 성향 분류별 항목 켜고 끄기 · 직접 항목 넣기.
import { h } from "../../dom.js";
import { icon } from "../../icons.js";
import { btn, modal, switchEl, setSwitch, note, segmented } from "../../kit.js";
import { readSeedOpt, saveSeedOpt } from "../../../data/adultseed.js";
import { poolOf, normalizeSeedOpt, DESIRE_CATS, KINK_CATS, CUSTOM_CAT } from "../../../engine/adultseed.js";
import { ensureMemAddonCss } from "./memaddoncss.js";

export const seedLine = (o) => !o.on ? "꺼짐" : `켜짐 · ${[o.cycle && "월경", o.sexual && "성적 수치", o.desires && "성적 욕망·이상성향", o.lewd && "음란도", o.first && "첫인상"].filter(Boolean).join("·") || "고른 항목 없음"}`;

// 기억 옵션에 넣는 줄(누르면 창). onSaved(opt)로 줄 글자를 바꾼다.
export function adultSeedRow(ctx) {
  const sub = h("small", null, "켠 뒤 처음 나오는 인물에게 성인 항목을 무작위로 정해 줘요 · 꺼짐");
  const row = h("button", { type: "button", class: "rb-srow", id: "rb-adult-seed-row", onClick: () => openAdultSeedModal(ctx, { onSaved: (o) => { sub.textContent = `처음 나오는 인물에게 성인 항목을 무작위로 · ${seedLine(o)}`; } }) },
    h("span", { class: "t" }, "처음 등장 때 성인 항목 무작위로", sub), h("span", { class: "go", "aria-hidden": "true" }, icon("chevron", 16)));
  readSeedOpt(ctx.api).then((o) => { sub.textContent = `처음 나오는 인물에게 성인 항목을 무작위로 · ${seedLine(o)}`; }).catch(() => {});
  return row;
}

export async function openAdultSeedModal(ctx, { onSaved = null } = {}) {
  ensureMemAddonCss(ctx);
  let o = normalizeSeedOpt(await readSeedOpt(ctx.api));
  const msg = h("div", { "aria-live": "polite" });
  const sw = (label, key, hint, id) => h("div", { class: "rb-srow rb-seed-sw" }, h("span", { class: "t" }, label, hint ? h("small", null, hint) : null),
    switchEl(o[key], { label, onChange: (v, el) => { setSwitch(el, v); o[key] = v; if (key === "desires") o.kinks = v; paintPools(); } }));
  const poolsEl = h("div", { class: "rb-seed-pools" });
  let g = "f";   // 남·여 창: 켜기 · 나올 확률 · 쓸 항목을 성별마다 따로(직접 넣은 항목은 함께)
  const side = () => o.by[g];
  const kindBox = (kind, title) => {
    const box = h("section", { class: "rb-seed-kind", id: `rb-seed-${kind}` });
    const groups = poolOf(o, kind, g);
    const head = h("div", { class: "rb-seed-kh" }, h("b", null, title), h("small", { class: "rb-muted" }, `${groups.reduce((n, x) => n + x.on.length, 0)} / ${groups.reduce((n, x) => n + x.items.length, 0)}개 켜짐`));
    const chips = groups.map((gr) => h("div", { class: "rb-seed-cat" },
      h("div", { class: "rb-seed-ch" }, h("span", null, gr.label),
        h("button", { type: "button", class: "rb-wk2-link", onClick: () => { const allOn = gr.on.length === gr.items.length; side().off = allOn ? [...new Set([...side().off, ...gr.items])] : side().off.filter((t) => !gr.items.includes(t)); paintPools(); } }, gr.on.length === gr.items.length ? "모두 끄기" : "모두 켜기")),
      h("div", { class: "rb-seed-chips" }, gr.items.map((t) => {
        const on = !side().off.includes(t), mine = o.custom.some((c) => c.kind === kind && c.text === t);
        return h("span", { class: ["rb-seed-chip", on && "on", mine && "mine"] },
          h("button", { type: "button", "aria-pressed": String(on), onClick: () => { side().off = on ? [...side().off, t] : side().off.filter((x) => x !== t); paintPools(); } }, t),
          on ? rateIn(t) : null,
          mine ? h("button", { type: "button", class: "x", "aria-label": `${t} 지우기`, onClick: () => { o.custom = o.custom.filter((c) => !(c.kind === kind && c.text === t)); for (const k of ["m", "f"]) { o.by[k].off = o.by[k].off.filter((x) => x !== t); if (o.by[k].rate) { const r = { ...o.by[k].rate }; delete r[t]; o.by[k].rate = r; } } paintPools(); } }, "×") : null);
      }))));
    // 직접 넣기: 분류 고르고 글 적기
    const cats = (kind === "kink" ? KINK_CATS : DESIRE_CATS).map(([id, label]) => [id, label]).concat([[CUSTOM_CAT, "직접 넣은 항목"]]);
    const sel = h("select", { class: "rb-input", "aria-label": "분류" }, cats.map(([id, label]) => h("option", { value: id }, label)));
    const inp = h("input", { class: "rb-input", maxlength: 120, placeholder: kind === "kink" ? "예) 가죽 옷차림에 끌린다" : "예) 비 오는 날 분위기에 약하다", "aria-label": "직접 넣을 항목" });
    const addIt = () => { const t = inp.value.trim(); if (!t) return; if (o.custom.some((c) => c.kind === kind && c.text === t) || poolOf(o, kind).some((g) => g.items.includes(t))) { msg.replaceChildren(note("warn", "이미 있는 항목이에요.")); return; } o.custom = [...o.custom, { kind, cat: sel.value, text: t }]; inp.value = ""; paintPools(); };
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); addIt(); } });
    box.append(head, ...chips, h("div", { class: "rb-seed-add" }, sel, inp, btn("추가", { size: "sm", onClick: addIt })));
    return box;
  };
  // 12-04 항목마다 나올 확률(%) — 100이면 저장하지 않음. 고를 때 항목마다 따로 굴려 통과한 것 중에서 뽑는다
  const rateIn = (t) => h("input", { class: "rb-seed-rate", type: "number", min: 0, max: 100, step: 5, value: String(side().rate?.[t] ?? 100), title: "이 항목이 나올 확률(%)", "aria-label": `${t} 나올 확률(%)`, "data-seed-rate": t,
    onChange: (e) => { const n = Math.max(0, Math.min(100, Math.round(Number(e.target.value)))); const v = Number.isFinite(n) ? n : 100; const r = { ...(side().rate ?? {}) }; if (v >= 100) delete r[t]; else r[t] = v; side().rate = r; e.target.value = String(v); } });
  const pctBox = (key, label) => { const inp = h("input", { class: "rb-input", type: "number", min: 0, max: 100, step: 5, value: String(side()[key]), "aria-label": `${label} 나올 확률(%)`, "data-seed-pct": key,
      onChange: (e) => { const n = Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0))); side()[key] = n; e.target.value = String(n); } });
    return h("label", { class: "rb-seed-pct" }, h("span", null, label), inp, h("span", { class: "rb-muted" }, "%")); };
  function paintPools() {
    if (!o.desires) { poolsEl.replaceChildren(h("p", { class: "rb-muted" }, "성적 욕망·이상성향을 켜면 여자·남자 인물마다 따로 정할 수 있어요.")); return; }
    const tabs = segmented([["f", "여자"], ["m", "남자"]], g, (v) => { g = v; paintPools(); }, "성별 창");
    const s = side(), body = [h("div", { class: "rb-srow rb-seed-sw" }, h("span", { class: "t" }, `${g === "f" ? "여자" : "남자"} 인물에게 정하기`, h("small", null, "끄면 이 성별 인물은 성적 욕망·이상성향을 정하지 않아요. 성별을 모르는 인물은 여자·남자 창이 둘 다 켜져 있을 때만, 확률은 낮은 쪽, 항목은 둘 다 켜진 것만 써요.")),
      switchEl(s.on, { label: `${g === "f" ? "여자" : "남자"} 인물에게 정하기`, onChange: (v, el) => { setSwitch(el, v); s.on = v; paintPools(); } }))];
    if (s.on) body.push(h("p", { class: "rb-muted rb-seed-ratehint" }, "위 두 칸은 이 성별 인물에게 성적 욕망·이상성향이 붙을 확률이에요. 항목마다 옆의 %는 그 항목이 나올 확률이에요(100이면 다른 항목과 똑같이, 0이면 안 나와요)."),
      h("div", { class: "rb-seed-pcts" }, pctBox("desire", "성적 욕망 (전체)"), pctBox("kink", "이상성향 (전체)")), kindBox("desire", "성적 욕망 항목"), kindBox("kink", "이상성향 항목"));
    poolsEl.replaceChildren(tabs, ...body);
  }
  paintPools();
  return modal(ctx.win, (done) => h("div", { class: "rb-dialog rb-seed-dlg", role: "dialog", "aria-modal": "true", "aria-label": "처음 등장 때 성인 항목 무작위로" },
    h("h3", { class: "rb-h3" }, "처음 등장 때 성인 항목 무작위로"),
    h("p", { class: "rb-muted" }, "켠 뒤 처음 나오는 인물마다 아래에서 고른 것을 무작위로 정해 줘요. 같은 이름이면 늘 같은 결과라 다시 계산해도 맛이 바뀌지 않아요. 켜기 전부터 있던 인물·직접 고친 인물은 건드리지 않아요."),
    sw("사용", "on", null),
    h("h4", { class: "rb-seed-h4" }, "무작위로 정할 것"),
    sw("월경", "cycle", "Erosync를 켜 둔 경우에만 여성 인물의 Erosync 월경 추적을 켜요(Dusk 월경·임신 기록과는 따로)."),
    sw("성적 수치", "sexual", "성인 프로필의 성적 관심·즉흥성·개방성·추진력을 무작위로 정해요."),
    sw("성적 욕망 · 이상성향", "desires", "성적 욕망 1~2개와 이상성향 1개를 정해 인물 위키에 바로 반영해요(거부·삭제·다시 뽑기는 나중에). 아래 여자·남자 창에서 성별마다 켜고 끄기·나올 확률(전체·항목마다)·쓸 항목을 따로 정해요."),
    sw("음란도", "lewd", "끄면 0에서 시작해요. 켜면 인물마다 무작위로 정해요(인물 위키 수치)."),
    sw("첫인상", "first", "끄면 0(특별한 끌림·거부감 없음)에서 시작해요. 켜면 {{user}}에 대한 첫 끌림/거부감(-3~+3)을 무작위로 정해요."),
    poolsEl, msg,
    h("div", { class: "rb-mem-edrow", style: "justify-content:flex-end;flex-wrap:wrap" },
      btn("닫기", { onClick: () => done(null) }),
      btn("저장", { kind: "primary", id: "rb-seed-save", onClick: async () => {
        try { o = await saveSeedOpt(ctx.api, o); onSaved?.(o); ctx.toast(o.on ? "저장했어요. 이제부터 처음 나오는 인물에게 무작위로 정해 줘요." : "저장했어요 (꺼짐)."); done(o); }
        catch (e) { msg.replaceChildren(note("err", String(e?.message ?? e))); }
      } }))));
}
