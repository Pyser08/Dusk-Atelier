// 12-04 인물 위키 › 기본 › 성향 상자(목업 확정본: docs/mockups/_app/romance-contra.html)
// 위: 성격 한 줄(유형 이름 + 낱말 형광펜, 낱말을 누르면 그 축) · 가운데: 10각형 레이더(폭 전체) · 축 설명 한 줄 · 아래: 칩 두 줄(뚜렷한 축 / 보통 근처)
// '막대로 보기'는 예전 막대(bars)로 바꿔 보여 준다. 축 선택·보기 전환은 이 상자만 다시 그린다(부분 갱신).
import { h, replace } from "../../dom.js";
import { btn } from "../../kit.js";
import { AXIS_META, AXIS_GROUPS, axisPole, axisBand, isStrong, personaLine } from "../../../engine/axismeta.js";

const N = AXIS_META.length;
const SVG = (tag, attrs, ...kids) => h(tag, { ...attrs, svg: true }, ...kids);

// profile: 인물 프로필(axes·axesEmpty·axesEst·typeLine) · pinned(key) · bars: 예전 막대 요소
// onEditLine/onPinLine: 성격 한 줄 고치기·고정(없으면 버튼 숨김) · onFill: 빈 축 지금 채우기(없으면 숨김)
// toward: [{label, axes}] — 상대별 '이 사람 앞에서의 성격'(관계 보정). 칩을 누르면 레이더에 점선으로 겹친다
export function axesBox({ profile, pinned = () => false, bars = null, state = {}, onEditLine = null, onPinLine = null, onFill = null, toward = [] }) {
  const root = h("div", { class: "rb-axb" });
  const empty = new Set(profile?.axesEmpty ?? []), est = new Set(profile?.axesEst ?? []);
  const axes = Object.fromEntries(AXIS_META.map((a) => [a.key, Number(profile?.axes?.[a.key] ?? 50)]));
  const strong = (k) => !empty.has(k) && isStrong(axes[k]);
  const auto = personaLine(axes, [...empty]), line = profile?.typeLine ?? auto, fixed = !!profile?.typeLine;
  const badges = (k) => [pinned(`axis:${k}`) ? h("i", { class: "rb-axb-pin", title: "고정됨: AI가 고치지 않아요" }, "📌") : null,
    est.has(k) ? h("em", { class: "rb-axb-est", title: "기록이 없어 기질 낱말로 어림한 값 · 관찰이 쌓이면 바로잡혀요" }, "추정") : null,
    empty.has(k) ? h("em", { class: "rb-axb-empty", title: "아직 정해지지 않았어요 · 대화가 이어지면 채워져요" }, "빈 칸") : null];
  const poleOf = (k) => (empty.has(k) ? "아직 몰라요" : axisPole(k, axes[k]));
  const pick = (k) => { state.sel = state.sel === k ? null : k; paint(); };

  const oneLine = () => h("div", { class: "rb-axb-one" },
    h("div", { class: "nm" }, h("small", null, "성격 유형"), h("b", null, line.name), fixed ? h("small", { class: "fx", title: "직접 고치거나 고정한 한 줄 — 수치가 바뀌어도 그대로예요" }, "고정됨") : null),
    h("p", null, line.parts.map(([t, k]) => (k ? h("button", { type: "button", class: ["rb-axb-kw", `g${AXIS_META.find((a) => a.key === k)?.group ?? 0}`, state.sel === k && "sel"], title: AXIS_META.find((a) => a.key === k)?.label, onClick: () => pick(k) }, t) : t))),
    onEditLine || onPinLine ? h("span", { class: "acts" },
      onEditLine ? h("button", { type: "button", class: "rb-axb-ib", title: "고치기", "aria-label": "성격 한 줄 고치기", onClick: () => onEditLine(line) }, "✎") : null,
      onPinLine ? h("button", { type: "button", class: ["rb-axb-ib", fixed && "on"], title: fixed ? "고정 풀기 (수치대로 다시 만들기)" : "고정 (수치가 바뀌어도 그대로)", "aria-pressed": fixed ? "true" : "false", "aria-label": "성격 한 줄 고정", onClick: () => onPinLine(fixed ? null : auto) }, "📌") : null) : null);

  const radar = () => {
    const cx = 200, cy = 170, R = 120;
    const pt = (i, v) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / N, r = (v / 100) * R; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
    const poly = (vals, cls) => SVG("polygon", { class: cls, points: vals.map((v, i) => pt(i, v).map((n) => n.toFixed(1)).join(",")).join(" ") });
    const ring = (v, cls) => poly(AXIS_META.map(() => v), cls);
    return h("div", { class: "rb-axb-radar" },
      SVG("svg", { viewBox: "-70 -10 540 360", role: "img", "aria-label": "성향 10축 레이더" },
        ring(100, "rg"), ring(75, "rg"), ring(50, "rg mid"), ring(25, "rg"),
        ...AXIS_META.map((_, i) => { const [x, y] = pt(i, 100); return SVG("line", { class: "sp", x1: cx, y1: cy, x2: x.toFixed(1), y2: y.toFixed(1) }); }),
        poly(AXIS_META.map((a) => axes[a.key]), "me"),
        ...(() => { const t = toward.find((x) => x.label === state.toward); return t ? [poly(AXIS_META.map((a) => Number(t.axes?.[a.key] ?? axes[a.key])), "rel")] : []; })(),
        ...AXIS_META.map((a, i) => { const [x, y] = pt(i, axes[a.key]); return SVG("circle", { class: ["dt", strong(a.key) && "st", est.has(a.key) && "est", empty.has(a.key) && "emp"], cx: x.toFixed(1), cy: y.toFixed(1), r: strong(a.key) ? 6 : 4.5, "data-ax": a.key, onClick: () => pick(a.key) }, SVG("title", {}, `${a.label} ${empty.has(a.key) ? "빈 칸" : axes[a.key]}`)); }),
        ...AXIS_META.map((a, i) => { const [x, y] = pt(i, 136), anc = Math.abs(x - cx) < 10 ? "middle" : x > cx ? "start" : "end";
          return SVG("text", { class: ["lb", `g${a.group}`, strong(a.key) && "st", state.sel === a.key && "sel", empty.has(a.key) && "emp"], x: x.toFixed(1), y: y.toFixed(1), "text-anchor": anc, onClick: () => pick(a.key) },
            SVG("tspan", { x: x.toFixed(1), dy: "-3" }, a.label), SVG("tspan", { class: "pw", x: x.toFixed(1), dy: "16" }, `${poleOf(a.key)}${empty.has(a.key) ? "" : ` ${axes[a.key]}`}`)); })),
      h("div", { class: "rb-axb-leg" }, AXIS_GROUPS.map((g, i) => h("span", { class: `g${i}` }, `● ${g}`)), h("small", null, "가운데 = 낮은 쪽 · 바깥 = 높은 쪽 · 점선 = 보통 · 이름을 누르면 설명")),
      toward.length ? h("div", { class: "rb-axb-tw" }, h("small", null, "이 사람 앞에서:"), toward.map((t) => h("button", { type: "button", class: ["rb-axb-twb", state.toward === t.label && "on"], "aria-pressed": state.toward === t.label ? "true" : "false", onClick: () => { state.toward = state.toward === t.label ? null : t.label; paint(); } }, `${t.label} 앞 겹쳐 보기`))) : null);
  };

  const detail = () => {
    const a = AXIS_META.find((x) => x.key === state.sel);
    if (!a) return null;
    const v = axes[a.key], l = Math.min(v, 50), w = Math.abs(v - 50);
    return h("div", { class: "rb-axb-det" }, h("b", null, a.label, ...badges(a.key)), h("span", { class: "ends" }, `${a.lo} ↔ ${a.hi}`),
      h("span", { class: ["rb-axb-bar", `g${a.group}`, (est.has(a.key) || empty.has(a.key)) && "soft"] }, h("u"), h("s", { style: { left: `${l}%`, width: `${w}%` } }), h("i", { style: { left: `${v}%` } })),
      h("em", null, empty.has(a.key) ? "빈 칸" : `${poleOf(a.key)} · ${v}`), h("p", null, empty.has(a.key) ? "아직 정해지지 않았어요. 대화가 이어지면 채워져요." : axisBand(a.key, v)));
  };

  const chips = () => {
    const keys = AXIS_META.map((a) => a.key), st = keys.filter(strong).sort((x, y) => Math.abs(axes[y] - 50) - Math.abs(axes[x] - 50)), rest = keys.filter((k) => !strong(k));
    const chip = (k, cls) => { const a = AXIS_META.find((x) => x.key === k); return h("button", { type: "button", class: ["rb-axb-chip", cls, `g${a.group}`, state.sel === k && "sel"], onClick: () => pick(k) },
      h("small", null, a.label), h("b", null, poleOf(k)), empty.has(k) ? null : h("em", null, String(axes[k])), ...badges(k).filter((b) => b && b.tagName !== "I")); };
    return [st.length ? h("div", { class: "rb-axb-chips" }, h("span", { class: "lab" }, `뚜렷한 축 ${st.length}`), st.map((k) => chip(k, "st"))) : null,
      rest.length ? h("div", { class: "rb-axb-chips" }, h("span", { class: "lab" }, `보통 근처 ${rest.length}`), rest.map((k) => chip(k, "mu"))) : null];
  };

  const fillRow = () => (empty.size && onFill ? h("div", { class: "rb-axb-fill" }, h("span", null, `성향 ${empty.size}칸이 아직 비어 있어요 · 대화가 이어지면 채워지고, 지금 채울 수도 있어요`), btn("지금 채우기", { size: "sm", onClick: onFill })) : null);

  function paint() {
    const barsMode = state.view === "bars" && bars;
    replace(root,
      oneLine(),
      h("div", { class: "rb-axb-head" }, h("small", { class: "rb-muted" }, "📌 직접 고정 · 추정 = 관찰 전 임시값"), bars ? btn(barsMode ? "레이더로 보기" : "막대로 보기", { size: "sm", onClick: () => { state.view = barsMode ? "radar" : "bars"; paint(); } }) : null),
      barsMode ? bars : [radar(), detail(), ...chips()],
      fillRow());
  }
  paint();
  return root;
}

export const AXESBOX_CSS = `
.rb-axb{display:flex;flex-direction:column;gap:10px;min-width:0}
.rb-axb-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.rb-axb-one{position:relative;display:flex;flex-direction:column;gap:6px;padding:14px 16px;border-radius:16px;border:1px solid var(--rb-line);background:color-mix(in srgb,var(--rb-acc) 6%,var(--rb-surf2,transparent))}
.rb-axb-one .nm{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;padding-right:84px}
.rb-axb-one .nm small{font-size:10.5px;letter-spacing:.08em;color:var(--rb-mute)}
.rb-axb-one .nm b{font-size:21px;letter-spacing:-.03em;background:linear-gradient(90deg,var(--rb-text),var(--rb-acc));-webkit-background-clip:text;background-clip:text;color:transparent}
.rb-axb-one .nm .fx{padding:1px 7px;border-radius:999px;border:1px solid var(--rb-line2);letter-spacing:0}
.rb-axb-one p{margin:0;font-size:17px;line-height:1.6;font-weight:700;letter-spacing:-.02em;color:var(--rb-sub);min-width:0;white-space:normal}
.rb-axb-one .acts{position:absolute;top:12px;right:12px;display:flex;gap:4px}
.rb-axb-ib{width:34px;height:34px;border-radius:50%;border:1px solid var(--rb-line2);background:color-mix(in srgb,var(--rb-surf) 60%,transparent);color:inherit;cursor:pointer;font-size:13px}
.rb-axb-ib.on{border-color:var(--rb-acc);background:var(--rb-acc-soft)}
.rb-axb-kw{font:inherit;color:var(--rb-text);border:0;padding:0 2px;border-radius:2px;cursor:pointer;background:linear-gradient(transparent 62%,color-mix(in srgb,var(--tc) 38%,transparent) 62%)}
.rb-axb-kw.sel{background:color-mix(in srgb,var(--tc) 40%,transparent);outline:1px solid var(--tc)}
.rb-axb .g0{--tc:#8fbcff}.rb-axb .g1{--tc:#c4a2ff}
.rb-axb-radar{display:flex;flex-direction:column;align-items:center;gap:6px}
.rb-axb-radar svg{width:100%;max-width:640px;height:auto;overflow:visible}
.rb-axb-radar .rg{fill:none;stroke:var(--rb-line);stroke-width:1}
.rb-axb-radar .rg.mid{stroke:var(--rb-line3);stroke-width:1.6;stroke-dasharray:3 3}
.rb-axb-radar .sp{stroke:var(--rb-line);stroke-width:1}
.rb-axb-radar .me{fill:color-mix(in srgb,var(--rb-acc) 26%,transparent);stroke:var(--rb-acc);stroke-width:2.2;stroke-linejoin:round}
.rb-axb-radar .dt{fill:var(--rb-text);cursor:pointer}
.rb-axb-radar .dt.st{fill:var(--rb-acc);stroke:var(--rb-text);stroke-width:1.5}
.rb-axb-radar .dt.est{fill:transparent;stroke:var(--rb-warn);stroke-width:1.8;stroke-dasharray:2 2}
.rb-axb-radar .dt.emp{fill:transparent;stroke:var(--rb-mute);stroke-width:1.5;stroke-dasharray:2 2}
.rb-axb-radar .lb{font-size:13px;fill:var(--rb-sub);font-weight:600;cursor:pointer}
.rb-axb-radar .lb.g0 tspan:first-child{fill:var(--tc)}.rb-axb-radar .lb.g1 tspan:first-child{fill:var(--tc)}
.rb-axb-radar .lb .pw{font-size:11.5px;font-weight:400;fill:var(--rb-mute)}
.rb-axb-radar .lb.st .pw{fill:var(--rb-acc);font-weight:700}
.rb-axb-radar .lb.emp{opacity:.6}
.rb-axb-radar .lb.sel tspan:first-child{text-decoration:underline;text-underline-offset:3px}

.rb-axb-radar .rel{fill:color-mix(in srgb,#ffb07a 16%,transparent);stroke:#ffb07a;stroke-width:1.8;stroke-dasharray:5 3}
.rb-axb-tw{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:6px}
.rb-axb-tw small{color:var(--rb-mute);font-size:11.5px}
.rb-axb-twb{padding:4px 11px;border-radius:999px;border:1px solid var(--rb-line2);background:none;color:inherit;font:inherit;font-size:12px;cursor:pointer;min-height:32px}
.rb-axb-twb.on{border-color:#ffb07a;background:color-mix(in srgb,#ffb07a 16%,transparent)}
.rb-axb-leg{display:flex;flex-wrap:wrap;justify-content:center;gap:4px 14px;font-size:12px}
.rb-axb-leg .g0,.rb-axb-leg .g1{color:var(--tc)}
.rb-axb-leg small{color:var(--rb-mute);font-size:11.5px}
.rb-axb-det{display:grid;grid-template-columns:auto auto minmax(80px,1fr) auto;gap:4px 12px;align-items:center;padding:12px 14px;border-radius:12px;background:var(--rb-surf2,transparent);border:1px solid var(--rb-line);font-size:12.5px}
.rb-axb-det b{display:flex;align-items:center;gap:4px}
.rb-axb-det .ends{color:var(--rb-mute);font-size:11.5px}
.rb-axb-det em{font-style:normal;font-weight:700;color:var(--rb-acc)}
.rb-axb-det p{grid-column:1/-1;margin:0;color:var(--rb-sub);white-space:normal}
.rb-axb-bar{position:relative;display:block;height:6px;border-radius:4px;background:var(--rb-line);min-width:80px}
.rb-axb-bar u{position:absolute;left:50%;top:-2px;width:1px;height:10px;background:var(--rb-line3)}
.rb-axb-bar s{position:absolute;top:0;height:6px;border-radius:4px;background:var(--tc)}
.rb-axb-bar i{position:absolute;top:-3px;width:12px;height:12px;border-radius:50%;transform:translateX(-50%);background:var(--rb-text);box-shadow:0 0 0 2px var(--tc)}
.rb-axb-bar.soft i{background:transparent;box-shadow:0 0 0 2px var(--rb-warn)}
.rb-axb-chips{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
.rb-axb-chips .lab{font-size:11.5px;color:var(--rb-mute);min-width:78px}
.rb-axb-chip{display:inline-flex;align-items:baseline;gap:5px;padding:5px 11px;border-radius:999px;font:inherit;font-size:12.5px;cursor:pointer;color:inherit;min-height:34px;border:1px solid var(--rb-line);background:var(--rb-surf2,transparent)}
.rb-axb-chip small{font-size:11px;color:var(--rb-mute)}
.rb-axb-chip em{font-style:normal;font-size:11px;color:var(--rb-mute);font-variant-numeric:tabular-nums}
.rb-axb-chip.st{border-color:color-mix(in srgb,var(--tc) 55%,var(--rb-line));background:color-mix(in srgb,var(--tc) 14%,transparent)}
.rb-axb-chip.mu b{color:var(--rb-sub);font-weight:600}
.rb-axb-chip.sel{box-shadow:0 0 0 2px var(--rb-acc)}
.rb-axb-est,.rb-axb-empty{font-style:normal;font-size:10.5px;font-weight:700;padding:0 6px;border-radius:999px;border:1px solid}
.rb-axb-est{color:var(--rb-warn);border-color:color-mix(in srgb,var(--rb-warn) 55%,transparent);background:color-mix(in srgb,var(--rb-warn) 12%,transparent)}
.rb-axb-empty{color:var(--rb-mute);border-color:var(--rb-line2);border-style:dashed}
.rb-axb-pin{font-style:normal;font-size:11px}
.rb-axb-fill{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 14px;border-radius:12px;border:1px dashed var(--rb-line2);font-size:12.5px;color:var(--rb-sub)}
.rb-axb-fill span{flex:1;min-width:200px}
@media (max-width:760px){.rb-axb-radar .lb .pw{display:none}.rb-axb-radar .lb{font-size:24px}.rb-axb-radar .dt{r:7}.rb-axb-det{grid-template-columns:minmax(0,1fr) auto}.rb-axb-det .ends{display:none}.rb-axb-det .rb-axb-bar{grid-column:1/-1}.rb-axb-chips .lab{flex-basis:100%}.rb-axb-one p{font-size:16px}}
`;
