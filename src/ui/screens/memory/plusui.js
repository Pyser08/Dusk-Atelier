// 2.4.0 새 기능 화면(HandOff/NEWUI-2.4.0.md A·B·C·E·F): 🎭 뒤에서 칸 · 인물 목표 탭(다음 행동·주사위·모순 카드·이력) · 마음 탭 사람다움 카드 · 한눈에 요약.
import { REACT_LABEL, STAGE_LABEL, stageOf } from "../../../engine/arc.js";
import { grainPicks, grainLevel } from "../../../engine/grain.js";
import { drawGrain } from "../../../data/grain.js";
import { h, replace } from "../../dom.js";
import { btn, confirmDialog, segmented } from "../../kit.js";
import { mem, at, shownName, fail } from "./common.js";
import { memStore } from "./memstore.js";
import { BEHIND_KINDS, contradictionsOf, setConflict, plusOf, livePlans } from "../../../engine/storyplus.js";
import { extraOf } from "../../../engine/memextra.js";

const nk = (v) => String(v ?? "").normalize("NFKC").toLowerCase().replace(/\s+/g, "");
const TAG_C = { secret: "#ff8c9a", plan: "#ffb36b", inner: "#ff9ac4", daily: "#7fb8ff", rumor: "#c4a7ff" };
const editFolder = (env, fn) => Promise.resolve().then(() => memStore(env.ctx).updateFolder(env.bot.id, env.chatItem.id, fn)).then(() => env.redraw()).catch(fail(env.ctx));
const plusIn = (f) => (f?.extra?.plus && typeof f.extra.plus === "object" ? f.extra.plus : {});
const mine = (names) => { const s = new Set([].concat(names).map(nk)); return (n) => s.has(nk(n)); };

// 뒷이야기 한 줄: 유저가 모를 일(비밀·계획)은 흐리게 + 👀 엿보기
export function behindRow(b, { onHint, onReveal, onDel, compact = false } = {}) {
  const txt = h("span", { class: ["rb-bh-t", b.hidden && "blur"] }, b.what);
  return h("li", { class: ["rb-bh-row", b.revealed != null && "known"] },
    h("span", { class: "rb-bh-tag", style: `--tc:${TAG_C[b.type] ?? "#9a9aa8"}` }, BEHIND_KINDS[b.type] ?? b.type),
    h("div", { class: "rb-bh-main" }, h("b", null, shownName(b.name)), " ", txt,
      b.revealed != null ? h("small", { class: "rb-muted" }, ` · ${at(b.revealed)}에 드러남`) : null),
    h("small", { class: "rb-muted" }, at(b.at)),
    compact ? null : h("span", { class: "rb-bh-acts" },
      b.hidden ? btn("👀 엿보기", { size: "sm", onClick: (e) => { txt.classList.toggle("blur"); e.currentTarget.textContent = txt.classList.contains("blur") ? "👀 엿보기" : "🙈 가리기"; } }) : null,
      onHint ? btn(b.hint ? "복선 ✓" : "복선으로", { size: "sm", title: "요청에 넣어 은근히 복선으로 써요", onClick: onHint }) : null,
      onReveal && b.hidden ? btn("들켰어요", { size: "sm", onClick: onReveal }) : null,
      onDel ? btn("지우기", { size: "sm", onClick: onDel }) : null));
}

// 기록 보기 🎭 뒤에서 칸
export function behindCount(folder) { return (plusIn(folder).behind ?? []).length; }
export function renderBehind(env, host) {
  const m = mem(env.ctx), f = env.folder, p = plusIn(f), local = env.backend?.id === "local";
  m.bhWho ??= "";
  const set = (id, patch) => editFolder(env, (fo) => { fo.extra ??= {}; const pl = plusOf(fo.extra); const b = pl.behind.find((x) => x.id === id); if (b) Object.assign(b, patch); });
  const draw = () => {
    const all = [...(p.behind ?? [])].reverse(), who = [...new Set(all.map((b) => b.name))];
    const list = m.bhWho ? all.filter((b) => nk(b.name) === nk(m.bhWho)) : all;
    replace(host,
      h("p", { class: "rb-muted" }, "유저가 없는 자리에서 인물들이 한 일·계획·속마음이에요. 기록할 때 같이 써요. 비밀·계획은 유저가 모를 일이라 흐리게 보여요."),
      who.length > 1 ? segmented([["", "전체"], ...who.slice(0, 12).map((n) => [n, shownName(n)])], m.bhWho, (v) => { m.bhWho = v; draw(); }, "인물") : null,
      list.length ? h("ul", { class: "rb-bh-feed" }, list.map((b) => behindRow(b, local ? {
        onHint: () => set(b.id, { hint: !b.hint }), onReveal: () => set(b.id, { hidden: false, revealed: f.cursor?.at ?? b.at, hint: false }),
        onDel: async () => { if (await confirmDialog(env.ctx.win, { title: "이 뒷이야기를 지울까요?", body: b.what, ok: "지우기", danger: true })) editFolder(env, (fo) => { const pl = plusOf(fo.extra ??= {}); pl.behind = pl.behind.filter((x) => x.id !== b.id); }); } } : {})))
        : h("p", { class: "rb-mem-empty1" }, env.idx?.settings?.inject?.behind === "off" ? "‘이야기 뒤에서’가 꺼져 있어요. 장기 기억 › 설정 › 이야기 장치 › 목표·전개에서 켜요." : "아직 뒷이야기가 없어요. 이야기가 이어지면 가끔 쌓여요."));
  };
  draw();
}

const DICE_C = { success: ["성공", "#3fcfa6"], partial: ["부분 성공", "#f5c451"], fail: ["실패", "#ff8c9a"] };
const MODE = [["character", "성격대로 풀기"], ["fix", "기록 고치기"], ["keep", "그냥 두기"]];
// 인물 🎯 목표 탭 추가 상자: 다음 행동 · 주사위 기록 · 이룬/접은 목표 · 모순 카드
export function goalBoxes(env, card, names, { local = false } = {}) {
  const f = env.folder, p = plusIn(f), is = mine(names), e = extraOf(f), out = [];
  const plan = livePlans(p, f?.cursor?.at ?? 0).find((x) => is(x.name));
  if (plan) out.push(card("➡️ 다음 행동", [h("p", { class: "rb-wk2-p" }, plan.step),
    h("small", { class: "rb-muted" }, plan.target === "user" ? "유저가 상대 → 주사위 없이, 유저 입력에 결과가 있으면 그대로, 없으면 관계·신뢰·유저 페르소나로 AI가 정해요" : `인물끼리·상황 속 행동 → 주사위로 성패(난이도 ${({ easy: "쉬움", normal: "보통", hard: "어려움", extreme: "극악" })[plan.diff] ?? "보통"})`)]));
  // 좌절·전환점(engine/arc.js): 지우면 요청에서도 빠진다
  const arc = Object.values(f?.arc?.p ?? {}).find((x) => is(x.name)), drop = (key, x) => editFolder(env, (fo) => { const a = Object.values(fo.arc?.p ?? {}).find((y) => is(y.name)); if (a) a[key] = (a[key] ?? []).filter((y) => !(y.at === x.at && y.what === x.what)); });
  if (arc?.set?.length) out.push(card("🩹 좌절 뒤의 대응", h("ul", { class: "rb-pb-hist" }, [...arc.set].reverse().map((x) => h("li", null, h("b", null, REACT_LABEL[x.react] ?? x.react), h("span", null, x.what), h("small", { class: "rb-muted" }, at(x.at)), local ? btn("지우기", { size: "sm", onClick: () => drop("set", x) }) : null)))));
  if (arc?.turn?.length) out.push(card("🌗 전환점", h("ul", { class: "rb-pb-hist" }, [...arc.turn].reverse().map((x) => h("li", null, h("b", null, STAGE_LABEL[stageOf(x)]), h("span", null, `${x.from ? `${x.from} → ` : ""}${x.to}${x.left ? ` · 남은 모습: ${x.left}` : ""}`), h("small", { class: "rb-muted" }, `${x.what} · ${at(x.first)}`), local ? btn("지우기", { size: "sm", onClick: () => drop("turn", x) }) : null)))));
  // 이번 판의 결: 보기·다시 뽑기·끄기(하던 채팅은 여기서 직접 켠다)
  if (grainLevel(env.idx?.settings?.inject?.grain) !== "off" && local) {
    const g = f?.grain, pk = g?.seed && !g.off ? grainPicks(g.seed, names[0]) : null;
    const draw = () => drawGrain(env.ctx.api, { chaId: String(env.bot.id), chatId: env.chatItem.id, name: names[0], level: grainLevel(env.idx?.settings?.inject?.grain), at: f?.cursor?.at ?? 0, salt: String(Date.now()) }).then((v) => editFolder(env, (fo) => { fo.grain = v; }));
    out.push(card("🌱 이번 판의 결", [h("p", { class: "rb-wk2-p" }, pk ? `${pk.lean[0]} · ${pk.worry[0]}` : "이 채팅에는 없어요."),
      h("div", { class: "rb-wk2-acts" }, btn(pk ? "다시 뽑기 (이 채팅 전체)" : "이 채팅에 넣기", { size: "sm", onClick: draw }), pk ? btn("이 채팅에서 끄기", { size: "sm", onClick: () => editFolder(env, (fo) => { if (fo.grain) fo.grain.off = true; }) }) : null)]));
  }
  const dice = (p.dice ?? []).filter((d) => d.vs ? is(d.a) || is(d.b) : is(d.name)).slice(-8).reverse();
  if (dice.length) out.push(card("🎲 주사위 기록", h("ul", { class: "rb-pb-dice" }, dice.map((d) => d.vs
    ? h("li", null, h("span", { class: "r" }, `${d.ra}:${d.rb}`), h("span", { class: "t" }, `${shownName(d.a)} vs ${shownName(d.b)} — ${d.over}`), h("em", { style: `--rc:${d.win && is(d.win) ? "#3fcfa6" : "#ff8c9a"}` }, d.win ? `${shownName(d.win)} 이김` : "비김"), h("small", { class: "rb-muted" }, at(d.turn)))
    : h("li", null, h("span", { class: "r" }, `${d.roll}/${d.cut}`), h("span", { class: "t" }, d.step), h("em", { style: `--rc:${DICE_C[d.ok]?.[1]}` }, DICE_C[d.ok]?.[0] ?? d.ok), h("small", { class: "rb-muted" }, at(d.turn)))))));
  const g = Object.values(e.goals ?? {}).find((x) => is(x.name));
  const hist = (g?.list ?? []).filter((x) => x.status !== "active");
  if (hist.length) out.push(card("📜 이룬 목표 · 접은 목표", h("ul", { class: "rb-pb-hist" }, hist.map((x) => h("li", null, h("b", null, x.status === "done" ? "✓" : "✗"), h("span", null, x.goal), h("small", { class: "rb-muted" }, `${x.status === "done" ? "이룸" : "접음"}${x.ended != null ? ` · ${at(x.ended)}` : ""}`))))));
  if (g && local) out.push(h("div", { class: "rb-wk2-acts" }, btn(g.lock ? "🔒 목표 잠김 (AI가 안 바꿈)" : "목표 잠그기", { size: "sm", onClick: () => editFolder(env, (fo) => { const e2 = extraOf(fo); const x = Object.values(e2.goals).find((y) => is(y.name)); if (x) x.lock = !x.lock; fo.extra = e2; }) })));
  // C 모순 카드(E-7: 카드마다 처리 방식)
  const cs = contradictionsOf(f, { turn: f.cursor?.at ?? 0, within: 200 }).filter((c) => is(c.person)).slice(0, 4);
  if (cs.length) out.push(card("🧩 이야기 모순 풀기", cs.map((c) => {
    const st = p.conflicts?.[c.id] ?? {}, mode = st.mode ?? (env.idx?.settings?.inject?.conflict ?? "character");
    return h("div", { class: ["rb-pb-ct", st.state === "done" && "done"] },
      h("div", { class: "rb-pb-vs" }, h("div", null, h("small", null, "예전 기록"), h("b", null, c.a)), h("span", { class: "op", "aria-hidden": "true" }, "⚡"), h("div", null, h("small", null, "새 기록"), h("b", null, c.b))),
      h("small", { class: "rb-muted" }, mode === "character" ? (st.state === "done" ? "풀림" : "풀이 중 · 다음 응답에서 인물 성격대로(거짓말·착각·마음이 바뀜) 이야기 안에서 풀어요") : mode === "fix" ? `기록 고침 · ${c.kept === "new" ? "새 기록" : "예전 기록"}을 남겼어요` : "그냥 둠"),
      local ? h("div", { class: "rb-wk2-acts" }, ...MODE.map(([k, l]) => btn(l, { size: "sm", kind: mode === k ? "primary" : "", onClick: () => editFolder(env, (fo) => setConflict(fo, c.id, { mode: k, state: "open" })) })),
        st.state !== "done" ? btn("풀렸어요", { size: "sm", onClick: () => editFolder(env, (fo) => setConflict(fo, c.id, { state: "done" })) }) : null) : null);
  }), null, "rb-pb-cts"));
  // 이 인물이 나온 뒷이야기
  const bh = (p.behind ?? []).filter((b) => is(b.name)).slice(-5).reverse();
  if (bh.length) out.push(card("🎭 이야기 뒤에서", h("ul", { class: "rb-bh-feed one" }, bh.map((b) => behindRow(b, { compact: true })))));
  return out;
}

// 마음 탭: 사람다움 카드(F) — 기분·피로 · 말과 속 · 약속 · 곱씹기 · 취향 · 넘지 않는 선
export function mindBoxes(env, card, names) {
  const p = plusIn(env.folder), is = mine(names), out = [];
  const md = Object.values(p.mood ?? {}).find((x) => is(x.name));
  if (md) out.push(card("🌤️ 기분 · 컨디션", [h("div", { class: "rb-pb-mood" }, h("b", null, md.mood || "—"), md.cause ? h("small", { class: "rb-muted" }, md.cause) : null),
    h("div", { class: "rb-pb-meter" }, h("span", null, "피로"), h("span", { class: "tr" }, h("i", { style: `width:${(md.tired ?? 0) * 10}%;background:${(md.tired ?? 0) >= 8 ? "#ff8c9a" : "#7fb8ff"}` })), h("b", null, `${md.tired ?? 0}/10`)),
    (md.tired ?? 0) >= 8 ? h("small", { class: "rb-muted" }, "피로가 많이 쌓여 ‘탈진’ 상태이상이 생겼어요(쉬면 회복, 상태이상 동안은 천천히).") : null]));
  const inner = (p.inner ?? []).filter((x) => is(x.name)).slice(-3).reverse();
  if (inner.length) out.push(card("🎭 말과 속마음", inner.map((x) => h("div", { class: "rb-pb-vs" }, h("div", null, h("small", null, "말한 것"), h("b", null, `“${x.said}”`)), h("span", { class: "op", "aria-hidden": "true" }, "≠"), h("div", { class: "t" }, h("small", null, "속마음"), h("b", null, x.meant))))));
  const pr = (p.promises ?? []).filter((x) => is(x.from) || is(x.to)).slice(-6).reverse();
  if (pr.length) out.push(card("🤝 약속 · 빚", h("ul", { class: "rb-pb-hist" }, pr.map((x) => h("li", null, h("b", null, x.state === "kept" ? "✓" : x.state === "broken" ? "✗" : "…"), h("span", null, `${shownName(x.from)} → ${shownName(x.to)}: ${x.what}`), h("small", { class: "rb-muted" }, x.state === "kept" ? "지킴" : x.state === "broken" ? "어김 — 마음에 남아요" : "아직"))))));
  const br = Object.values(p.brood ?? {}).find((x) => is(x.name));
  if (br) out.push(card("🌀 곱씹는 일", [h("p", { class: "rb-wk2-p" }, br.about), br.read ? h("small", { class: "rb-muted" }, `지금은 이렇게 생각해요: ${br.read}`) : null]));
  const ts = (p.taste ?? []).filter((x) => is(x.name)).slice(-8).reverse();
  if (ts.length) out.push(card("🍰 취향 변화", h("ul", { class: "rb-pb-hist" }, ts.map((x) => h("li", null, h("b", null, x.like ? "♥" : "✗"), h("span", null, `${x.thing}${x.was != null ? ` (${x.was ? "좋아했는데" : "싫어했는데"} → ${x.like ? "좋아짐" : "싫어짐"})` : ""}`), x.why ? h("small", { class: "rb-muted" }, x.why) : null)))));
  const vl = Object.values(p.values ?? {}).find((x) => is(x.name));
  if (vl?.lines?.length) out.push(card("🧱 넘지 않는 선", h("ul", { class: "rb-pb-hist" }, vl.lines.map((t) => h("li", null, h("b", null, "•"), h("span", null, t))))));
  return out;
}

// 메인 한눈에: 🎯 인물들이 노리는 것 · 🎭 그동안 뒤에서는(E-9: 마지막으로 연 뒤 쌓인 것)
export function glanceStory(folder, { seenAt = null, onAll } = {}) {
  const p = plusIn(folder), e = extraOf(folder), out = [];
  const rows = [];
  for (const pl of livePlans(p, folder?.cursor?.at ?? 0).slice(-4)) rows.push(h("div", { class: "row" }, h("b", null, shownName(pl.name)), h("span", null, pl.step), h("em", { class: pl.target === "user" ? "wait" : "ok" }, pl.target === "user" ? "🙋 흐름대로" : "🎲 주사위")));
  if (!rows.length) for (const g of Object.values(e.goals ?? {})) for (const x of (g.list ?? []).filter((y) => y.status === "active").slice(-1)) if (rows.length < 4) rows.push(h("div", { class: "row" }, h("b", null, shownName(g.name)), h("span", null, x.goal), h("em", { class: "ok" }, `${x.prog ?? 0}%`)));
  const cs = contradictionsOf(folder, { turn: folder?.cursor?.at ?? 0 }).filter((c) => (p.conflicts?.[c.id]?.state ?? "open") !== "done");
  if (cs.length) rows.push(h("div", { class: "row warn" }, h("b", null, "🧩"), h("span", null, `모순 ${cs.length}건 · ${shownName(cs[0].person)} 쪽을 풀어 가는 중`)));
  if (rows.length) out.push(h("section", { class: "rb-card bordered rb-mh-card gl-mini" }, h("h3", null, "🎯 인물들이 노리는 것", onAll ? h("button", { type: "button", class: "rb-textlink", onClick: () => onAll("goal") }, "모두 보기") : null), ...rows));
  const all = (p.behind ?? []), fresh = seenAt == null ? all.slice(-3) : all.filter((b) => (b.at ?? 0) > seenAt);
  const list = (fresh.length ? fresh : all.slice(-3)).slice(-4).reverse();
  if (list.length) out.push(h("section", { class: "rb-card bordered rb-mh-card gl-mini" }, h("h3", null, fresh.length && seenAt != null ? `🎭 그동안 뒤에서는 · 새로 ${fresh.length}개` : "🎭 그동안 뒤에서는", onAll ? h("button", { type: "button", class: "rb-textlink", onClick: () => onAll("behind") }, "모두 보기") : null),
    h("ul", { class: "rb-bh-feed one" }, list.map((b) => behindRow(b, { compact: true })))));
  return out;
}

export const PLUS_CSS = `
.rb-bh-feed{list-style:none;margin:8px 0 0;padding:0;display:flex;flex-direction:column;gap:6px}
.rb-bh-row{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:4px 10px;align-items:start;padding:9px 11px;border-radius:12px;background:var(--rb-surf2);border:1px solid var(--rb-line)}
.rb-bh-row.known{opacity:.75}
.rb-bh-tag{font-size:11.5px;font-weight:700;padding:2px 8px;border-radius:999px;color:var(--tc);background:color-mix(in srgb,var(--tc) 16%,transparent);border:1px solid color-mix(in srgb,var(--tc) 40%,transparent);white-space:nowrap}
.rb-bh-main{min-width:0;font-size:13.5px;line-height:1.5}
.rb-bh-t.blur{filter:blur(4px);user-select:none;transition:filter .2s}
.rb-bh-acts{grid-column:1/-1;display:flex;gap:6px;flex-wrap:wrap}
.rb-bh-feed.one .rb-bh-row{grid-template-columns:auto minmax(0,1fr) auto}
.rb-pb-dice,.rb-pb-hist{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
.rb-pb-dice li{display:grid;grid-template-columns:56px minmax(0,1fr) auto auto;gap:8px;align-items:center;font-size:13px}
.rb-pb-dice .r{font-variant-numeric:tabular-nums;font-weight:700;color:var(--rb-sub)}
.rb-pb-dice em{font-style:normal;font-size:12px;font-weight:700;padding:2px 9px;border-radius:999px;color:var(--rc);background:color-mix(in srgb,var(--rc) 15%,transparent)}
.rb-pb-hist li{display:grid;grid-template-columns:18px minmax(0,1fr) auto;gap:8px;align-items:center;font-size:13.5px}
.rb-pb-ct{display:flex;flex-direction:column;gap:6px;padding:8px 0;border-bottom:1px solid var(--rb-line)}.rb-pb-ct:last-child{border:0}.rb-pb-ct.done{opacity:.65}
.rb-pb-mood{display:flex;align-items:baseline;gap:10px}.rb-pb-mood b{font-size:20px}
.rb-pb-meter{display:grid;grid-template-columns:40px minmax(0,1fr) 46px;gap:8px;align-items:center;font-size:13px;margin-top:6px}
.rb-pb-meter .tr{height:7px;border-radius:9px;background:var(--rb-line);overflow:hidden}.rb-pb-meter .tr i{display:block;height:100%}
.gl-mini h3{margin:0 0 6px;font-size:15px;display:flex;justify-content:space-between;align-items:center}
.gl-mini .row{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--rb-line);font-size:13.5px}.gl-mini .row:last-child{border:0}
.gl-mini .row span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gl-mini em{font-style:normal;font-size:12px;font-weight:800;padding:2px 9px;border-radius:999px}.gl-mini em.ok{background:rgba(63,207,166,.18);color:#8ff0cf}.gl-mini em.wait{background:rgba(255,140,192,.15);color:#ffc2dc}
.gl-mini .row.warn{color:#ffe08a}
`;
