// 인물 관계도 탭 (v1.9.3): {{user}}를 가운데 두고 인물을 거리(호감도)·높이(중요도)·방향(소속)으로 보여 주는 탐색 화면.
// 관계도에서 직접 고치는 건 인물 합치기뿐이다(12-12). 인물·선을 누르면 오른쪽에 위키 요약, 두 번 누르면 인물 위키로 이동.
// 빨리 뜨게: 같은 채팅이면 만든 화면을 그대로 다시 붙이고(ctx.state.relmap), 뒤에서 데이터만 새로 읽어 바뀐 때만 다시 그린다.
// 탭이 안 보이면 그리기 루프는 알아서 멈춘다(canvas.js).
import { readChat } from "../../data/apiread.js";
import { loadUserName, watchUserName, userLabel } from "./memory/username.js";
import { loadLiveUserNames } from "../../data/liveusernames.js";
import { userAliasesFor } from "../../engine/useralias.js";
import { setPastPersonas, withoutPast } from "../../engine/pastpersona.js";
import { personaNames } from "../../engine/personas.js";
import { autoMergeUser } from "../../data/usermerge.js";
import { h, replace } from "../dom.js";
import { chip, emptyState, loading, pageHead } from "../kit.js";
import { buildRelMap as buildRelMapRaw, nameUser, STATUS_LABEL, relmapTurns, folderAt } from "../../engine/relmap.js";
import { ensureMemAddonCss } from "./memory/memaddoncss.js";
import { linkBox, goLink } from "./memory/wikilinkui.js";
import { mem } from "./memory/common.js";
import { createRelMapCanvas } from "./relmap/canvas.js";

// 12-18 신고 #275: 이 봇에서 기록하지 않을 이름은 예전에 쌓인 관계·감정 기록이 있어도 관계도에 그리지 않는다
let ignoreNow = [], unameNow = "";
const buildRelMap = (f, o = {}) => nameUser(buildRelMapRaw(f, { ...o, ignore: ignoreNow }), unameNow);   // 화면 글의 {{user}}는 페르소나 이름으로(#320-14)
const sigOf = (m) => `${m.nowAt}|${m.nodes.map((n) => `${n.id}:${n.aff}:${n.imp}:${n.records}`).join(",")}|${m.edges.map((e) => `${e.id}:${e.w}:${e.items.length}`).join(",")}`;
const HELP = [["가운데", "나"], ["점 색", "호박색 = 페르소나(나·옛 페르소나), 분홍 = 여성, 파랑 = 남성. 성별을 모르면 소속·호감 색이에요(이성적 감정 관계도에서는 끌림 색)"], ["거리", "호감도가 높을수록 가까이 (이성적 감정 관계도에서는 나에게 끌릴수록)"], ["오른쪽 단추", "호감도 ↔ 이성적 감정 관계도 바꾸기"], ["아래 막대", "끌어서 지난 응답 시점의 관계도 보기"], ["높이", "지금 대화에서 중요할수록 위로"], ["방향", "같은 소속끼리 한쪽으로 (소속이 없으면 고르게)"], ["선 색", "따뜻한 관계는 붉게, 차가운 관계는 파랗게"], ["굵기", "관계의 강도"], ["점선", "풀리지 않은 갈등·오해가 있는 관계"], ["빛남", "최근에 바뀐 관계"], ["모양", "점선 빈 원은 실종, ?는 정체 불명"], ["조작", "누르면 확대, 두 번 누르면 위키로, 끌면 회전, 휠·두 손가락으로 확대·축소"]];

export async function renderRelMap(ctx) {
  const M = ctx.memory, st = (ctx.state.relmap ??= {});
  ensureMemAddonCss(ctx);   // 11-23 관계도 CSS는 애드온이 넣는다(불러오는 중·빈 화면에도)
  if (!M) return replace(ctx.main, h("div", { class: "rb-empty" }, "기억 기능이 아직 준비되지 않았어요. 플러그인을 다시 불러와 주세요."));
  const win = ctx.win?.ownerDocument?.defaultView ?? window;
  const redraw = () => renderRelMap(ctx).catch((e) => ctx.toast?.(String(e?.message ?? e), { error: true }));

  const cur = await (M.switches.peekCurrent ? M.switches.peekCurrent({ onChange: () => { if (ctx.state.tab === "relmap") { st.view?.dispose?.(); st.view = null; redraw(); } } }) : M.switches.currentChat());
  try { const idx = await M.store.getIndex(); ignoreNow = [...(idx?.bots?.[cur?.chaId]?.ignore ?? [])]; } catch { ignoreNow = []; }
  if (!cur) return replace(ctx.main, h("div", { class: "rb-rm" }, (ctx.ui2?.memIntro?.("relmap") ?? pageHead("인물 관계도")), emptyState({ icon: "users", title: "열린 채팅이 없어요", text: "채팅을 열면 그 채팅의 인물 관계를 보여 줘요." })));
  // 가운데 이름(페르소나)도 화면 키에 넣는다 — 페르소나가 바뀌면 만든 화면을 버리고 다시 그린다(버그 3).
  // 신고 #11: 같은 채팅이면 전체 채팅을 읽기 전에 만든 화면부터 붙인다(페르소나가 바뀌었으면 아래에서 새로 만든다)
  const early = !!st.view?.key?.startsWith(`${cur.chaId}:${cur.chatId}:${ctx.prefs.advanced ? 1 : 0}:`);
  if (early) { replace(ctx.main, st.view.root); st.view.ctrl.start(); st.view.ctrl.resize(); }
  // 점검 보고(#83) 2-4: 사용자 이름 하나를 알려고 채팅을 통째로 새로 읽었다 → 3초 공유 캐시(다른 화면이 방금 읽은 것을 같이 씀)
  let liveChat = null; try { liveChat = await readChat(ctx.api, cur.ci, cur.ti); } catch { liveChat = null; }
  const uname = await loadUserName(ctx, { fresh: true, chat: liveChat });
  unameNow = uname;
  const key = `${cur.chaId}:${cur.chatId}:${ctx.prefs.advanced ? 1 : 0}:${uname}`;

  if (early && ctx.state.tab !== "relmap") return;
  // 같은 채팅이면 만든 화면을 그대로 붙이고, 뒤에서 새 데이터만 확인
  if (st.view?.key === key) {
    if (!early || !st.view.root.isConnected) { replace(ctx.main, st.view.root); st.view.ctrl.start(); st.view.ctrl.resize(); }
    (M.store.peekFolder ?? M.store.getFolder)(cur.chaId, cur.chatId).catch(() => null).then((f) => { const v = st.view; if (v?.key === key && ctx.state.tab === "relmap") v.update(buildRelMap(f), f); });
    return;
  }
  replace(ctx.main, h("div", { class: "rb-rm" }, loading("관계도를 불러오는 중")));
  const botNamed = (n) => String(n).replace(/\s+/g, "").toLowerCase() === String(cur.botName ?? "").replace(/\s+/g, "").toLowerCase();
  let folder = await M.store.getFolder(cur.chaId, cur.chatId).catch(() => null);
  // 페르소나 이름으로 따로 쌓인 옛 기록은 {{user}}로 자동으로 합친다. 가운데에는 그 채팅의 페르소나 이름을 보여 준다.
  setPastPersonas(personaNames(folder));   // 11-23 옛 페르소나는 나로 합치지 않는다
  const unames = withoutPast([...await loadLiveUserNames(ctx.api), ...userAliasesFor(uname ? [uname] : [], folder).filter((n) => !botNamed(n))]);
  try {
    const merged = await autoMergeUser(M.store, cur.chaId, cur.chatId, folder, unames);
    if (merged) { folder = await M.store.getFolder(cur.chaId, cur.chatId).catch(() => folder); ctx.toast?.(`'${merged.names.join("', '") || "다른 이름"}' 기록을 {{user}}(${uname})로 합쳤어요.`); }
  } catch { /* 합치기에 실패해도 관계도는 그대로 보여 준다 */ }
  const data = buildRelMap(folder);
  if (ctx.state.tab !== "relmap") return;
  if (data.empty) {
    return replace(ctx.main, h("div", { class: "rb-rm" }, (ctx.ui2?.memIntro?.("relmap") ?? pageHead("인물 관계도")), emptyState({ icon: "users", title: "아직 그릴 인물이 없어요", text: "대화가 쌓이고 장기 기억이 인물을 기록하면 여기에 관계도가 그려져요.", actions: [{ label: "장기 기억 열기", icon: "brain", onClick: () => ctx.go("memory") }] })));
  }
  st.view?.dispose();
  st.view = buildView(ctx, win, cur, key, data, uname, folder);
  replace(ctx.main, st.view.root);
  st.view.ctrl.start();
}

function buildView(ctx, win, cur, key, data, uname, folder0 = null) {
  const adv = !!ctx.prefs.advanced;
  ensureMemAddonCss(ctx);
  const canvas = h("canvas", { "aria-label": "인물 관계도" });
  const ctrlsEl = h("div", { class: "rb-rm-ctrls" });
  const legendEl = h("div", { class: "rb-rm-legend" },
    h("span", null, h("i", { style: "border-color:var(--rb-rose)" }), "따뜻한 관계"), h("span", null, h("i", { style: "border-color:var(--rb-blue)" }), "차가운 관계"),
    h("span", null, h("i", { style: "border-color:var(--rb-acc);border-top-style:dashed" }), "풀리지 않은 갈등"), h("span", null, "굵기 = 강도"),
    h("span", null, h("b", { style: "display:inline-block;width:10px;height:10px;border-radius:50%;background:#ffc24d" }), "페르소나"), h("span", null, h("b", { style: "display:inline-block;width:10px;height:10px;border-radius:50%;background:#ff6fae" }), "여성"), h("span", null, h("b", { style: "display:inline-block;width:10px;height:10px;border-radius:50%;background:#4f8dff" }), "남성"));   // 11-23 점 색
  const tipEl = h("div", { class: "rb-rm-tip", hidden: true }), toastEl = h("div", { class: "rb-rm-toast", hidden: true });
  const helpPop = h("div", { class: "rb-rm-pop", role: "dialog", "aria-label": "관계도 읽는 법", hidden: true }, h("h3", null, "관계도 읽는 법"), h("ul", null, ...HELP.map(([a, b]) => h("li", null, h("b", null, a), b))));
  const helpBtn = h("button", { type: "button", class: "rb-rm-help", "aria-label": "관계도 읽는 법", "aria-expanded": "false", onClick: (e) => { e.stopPropagation(); setHelp(helpPop.hidden); } }, "?");
  const below = !!win.ownerDocument?.defaultView?.matchMedia?.("(max-width:760px)")?.matches;   // 2.5.7: 폰은 범례를 그림 아래에
  if (below) legendEl.classList.add("below");
  const stage = h("div", { class: "rb-rm-stage" }, canvas, ctrlsEl, below ? null : legendEl, helpBtn, helpPop, tipEl, toastEl);
  const panelBody = h("div", { "aria-live": "polite" }), qEl = h("input", { "data-ime": "live", type: "search", placeholder: "인물 이름 검색", autocomplete: "off", "aria-label": "인물 이름 검색" }), qres = h("div", { class: "rb-rm-qres", hidden: true });
  const filters = h("div", { class: "rb-rm-filters" }, qEl, qres);
  const panel = h("aside", { class: "rb-rm-panel" }, filters, panelBody);
  const root = h("div", { class: "rb-rm rb-scroll", "data-page": "relmap" }, (ctx.ui2?.memIntro?.("relmap", { sub: `${cur.botName ?? ""}${cur.chatName ? " · " + cur.chatName : ""}` }) ?? pageHead("인물 관계도", { sub: `${cur.botName ?? ""}${cur.chatName ? " · " + cur.chatName : ""}` })), h("div", { class: "rb-rm-app" }, stage, below ? legendEl : null, panel));

  let toastT = 0, pathFrom = "", data0 = data, pathNote = null;
  const toast = (m) => { toastEl.textContent = m; toastEl.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { toastEl.hidden = true; }, 1800); };
  const ctrl = createRelMapCanvas({ stage, canvas, ctrlsEl, legendEl, tipEl, win, onSelect: (sel) => choose(sel, true), onOpenWiki: (id) => openWiki(id), onToast: toast, userName: userLabel() });
  ctrl.setData(data);
  const nameWatch = watchUserName(root);   // 안내 글의 {{user}}도 페르소나 이름으로

  function setHelp(open) { helpPop.hidden = !open; helpBtn.setAttribute("aria-expanded", open ? "true" : "false"); }
  const onDoc = (ev) => { if (!helpPop.hidden && ev.target !== helpBtn && !helpPop.contains(ev.target)) setHelp(false); };
  const onKey = (ev) => { if (ev.key === "Escape" && !helpPop.hidden) { ev.stopPropagation(); setHelp(false); helpBtn.focus(); } };   // Esc는 도움말만 닫고 창은 닫지 않는다
  win.document.addEventListener("pointerdown", onDoc); win.document.addEventListener("keydown", onKey, true);
  helpPop.addEventListener("pointerdown", (e) => e.stopPropagation());

  // 인물 위키로 (두 번 누르거나 버튼)
  function openWiki(id) {
    const n = ctrl.nodeById(id); if (!n) return;
    const m = mem(ctx); m.botId = cur.chaId; m.chatIndex = cur.ti; m.tab = "people"; m.personKey = id; m.page = "detail";
    ctx.go("memory");
  }

  // 12-12 사용자 요청: 같은 사람이 둘로 보일 때 관계도에서 바로 합친다. 둘 중 남길 쪽을 고르고, 미리보기·백업은 인물 합치기 창 그대로 쓴다
  let merged = false;
  async function mergeFrom(id, other = null) {
    try {
      const store = ctx.memory.store, folder = await store.getFolder(cur.chaId, cur.chatId); if (!folder) return;
      const [{ openMerge, restoreLastMerge }, { mergeEntries, entryForNode }] = await Promise.all([import("./memory/mergeui.js"), import("../../engine/peoplemerge.js")]);
      const refresh = async () => { const f = await store.getFolder(cur.chaId, cur.chatId); if (f) update(buildRelMap(f), f); };
      const env = { ctx, bot: { id: cur.chaId }, chatItem: { id: cur.chatId }, folder, redraw: () => {} };
      if (id == null) { if (await restoreLastMerge(env)) { merged = false; await refresh(); choose(null); } return; }
      const base = mergeEntries(folder, { visible: (p) => !/^\{\{user\}\}$/i.test(p.name ?? "") }), byNode = new Map(), items = [];
      const put = (e) => { if (!items.some((x) => x.id === e.id)) items.push(e); };
      for (const n of ctrl.nodes()) if (!n.persona) { const e = entryForNode(folder, n.id, n.name, base); byNode.set(n.id, e.id); put(e); }   // 관계도에 보이는 인물 먼저
      const a = byNode.get(id); if (!a) return;
      for (const e of base) put(e);
      if (items.length < 2) return toast("합칠 다른 인물이 없어요.");
      const kept = await openMerge(env, [], { items, a, b: byNode.get(other) ?? null });
      if (!kept) return;
      merged = true; await refresh();
      const node = ctrl.nodes().find((n) => n.id === String(kept.name).toLowerCase().replace(/\s+/g, ""));
      choose(node ? { type: "node", id: node.id } : null);
    } catch (e) { ctx.toast?.(String(e?.message ?? e), { error: true }); }
  }
  // 12-15 신고 #201: 나(페르소나)와 같은 사람이 따로 생겼을 때
  async function mergeMe(id) {
    try {
      const store = ctx.memory.store, folder = await store.getFolder(cur.chaId, cur.chatId); if (!folder) return;
      const [{ mergeWithPersona }, { mergeEntries, entryForNode }] = await Promise.all([import("./memory/mergeui.js"), import("../../engine/peoplemerge.js")]);
      const n = ctrl.nodeById(id), e = entryForNode(folder, id, n?.name ?? "", mergeEntries(folder));
      const env = { ctx, bot: { id: cur.chaId }, chatItem: { id: cur.chatId }, folder, redraw: () => {} };
      if (await mergeWithPersona(env, e)) { merged = true; const f = await store.getFolder(cur.chaId, cur.chatId); if (f) update(buildRelMap(f), f); choose(null); }
    } catch (e) { ctx.toast?.(String(e?.message ?? e), { error: true }); }
  }
  const meBtn = (id) => atTurn == null ? h("button", { type: "button", class: "rb-btn rb-rm-merge", onClick: () => mergeMe(id) }, h("span", null, "나(페르소나)와 합치기")) : null;
  const mergeBtn = (label, ...a) => atTurn == null ? h("button", { type: "button", class: "rb-btn rb-rm-merge", onClick: () => mergeFrom(...a) }, h("span", null, label)) : null;   // 지난 시점을 볼 땐 숨김
  const undoBtn = () => merged && atTurn == null ? h("button", { type: "button", class: "rb-btn rb-rm-unmerge", onClick: () => mergeFrom(null) }, h("span", null, "합치기 되돌리기")) : null;

  // ── 위쪽 버튼 ──
  const flatBtn = chip("정면으로 보기", { onClick: () => { ctrl.setFlat(!ctrl.flat); syncBtns(); } });
  const spinBtn = adv ? chip("자동 회전", { pressed: true, onClick: () => { spin = !spin; ctrl.setSpin(spin); syncBtns(); } }) : null;
  const clearBtn = chip("선택 해제", { onClick: () => choose(null) }); clearBtn.hidden = true;
  const turnBtn = chip("이번 턴 등장 강조", { pressed: true, onClick: () => { hl = !hl; ctrl.setHighlight(hl); syncBtns(); } });
  let spin = true, hl = true;
  // addon-rebuild: Erosync 목표·경쟁 층은 Erosync 사용 중단(장기기억 성인 프로필로 옮김)과 함께 뺐다
  const legendDefault = [...legendEl.childNodes];
  const roLegend = [h("span", null, h("i", { style: "border-color:#ff4f9a" }), "애인 · 끌림"), h("span", null, h("i", { style: "border-color:#ff4f9a;border-top-style:dashed" }), "짝사랑 · 한쪽만"), h("span", null, h("i", { style: "border-color:var(--rb-blue);border-top-style:dashed" }), "연적 · 💔 전 애인"), h("span", null, "가까울수록 나에게 끌림 · 선을 누르면 연표")];
  const applyData = (o = {}) => {
    const mapped = data0;
    ctrl.setData(mapped, o); buildFilters(); curSel = null; ctrl.select(null);
    legendEl.replaceChildren(...(mode === "romance" ? roLegend : legendDefault));
    syncBtns(); paint();
  };
  // 2.2.6 관계도 두 가지(호감도 · 이성적 감정)와 지난 턴 보기. 아래 막대를 끌어 응답 시점을 고르고, ? 아래 단추로 관계도를 바꾼다.
  let fullFolder = folder0, atTurn = null, mode = ctx.state.relmap?.mode === "romance" ? "romance" : "affinity";
  const turnsOf = () => relmapTurns(fullFolder);
  const turnLabel = h("output", { class: "rb-rm-turnlbl", id: "rb-rm-turnlbl", "aria-live": "polite" }, "지금");
  const turnRange = h("input", { type: "range", id: "rb-rm-turn", min: 0, max: 0, step: 1, value: 0, "aria-label": "볼 응답 시점",
    onInput: (e) => { const ts = turnsOf(), i = Number(e.target.value); showTurn(i >= ts.length - 1 ? null : ts[i], false); } });
  const nowBtn = h("button", { type: "button", class: "rb-rm-turnnow", id: "rb-rm-now", hidden: true, onClick: () => showTurn(null, true) }, "지금으로");
  const turnBar = h("div", { class: "rb-rm-turnbar", role: "group", "aria-label": "지난 턴 보기" }, h("small", { class: "rb-muted" }, "시점"), turnRange, turnLabel, nowBtn);
  const build = () => buildRelMap(atTurn == null ? fullFolder : folderAt(fullFolder, atTurn), { mode });
  function showTurn(at, animate) {
    const ts = turnsOf();
    const next = at == null || !ts.length || at >= ts[ts.length - 1] ? null : at;
    if (next === atTurn && !animate) return;
    atTurn = next;
    data0 = build();
    root.classList.toggle("rb-rm-past", atTurn != null);
    applyData({ animate: "soft" }); syncTurn();   // 턴 이동은 부드럽게만
    if (data0.empty) toast("그 시점엔 그릴 인물이 없어요.");
  }
  function syncTurn() {
    const ts = turnsOf(), i = atTurn == null ? ts.length - 1 : ts.indexOf(atTurn);
    turnRange.max = String(Math.max(0, ts.length - 1)); turnRange.value = String(Math.max(0, i)); turnRange.disabled = ts.length < 2;
    turnRange.style.setProperty("--p", `${ts.length > 1 ? (Math.max(0, i) / (ts.length - 1)) * 100 : 100}%`);
    turnLabel.textContent = atTurn == null ? "지금" : `#${atTurn + 1} 응답`;
    nowBtn.hidden = atTurn == null;
  }
  const modeBtns = [["affinity", "호감도"], ["romance", "이성적 감정"]].map(([k, l]) => h("button", { type: "button", class: `rb-rm-mode m-${k}`, id: `rb-rm-mode-${k}`, "aria-pressed": String(mode === k), onClick: () => setMode(k) }, l));
  const modeBox = h("div", { class: "rb-rm-modes", role: "group", "aria-label": "관계도 고르기" }, ...modeBtns);
  function setMode(k) {
    if (k === mode) return;
    mode = k; ctx.state.relmap.mode = k;
    modeBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.id === `rb-rm-mode-${k}`)));
    root.classList.toggle("rb-rm-romance", k === "romance");
    stage.classList.remove("rb-rm-swap"); void stage.offsetWidth; stage.classList.add("rb-rm-swap");
    data0 = build(); sig = sigOf(data0);
    applyData({ animate: true });
    if (data0.empty || (k === "romance" && !data0.nodes.some((n) => n.aff > 0) && !data0.edges.length)) toast("아직 이성적 감정이 기록된 인물이 없어요.");
  }
  stage.append(modeBox, turnBar);
  root.classList.toggle("rb-rm-romance", mode === "romance");
  if (mode === "romance") { data0 = build(); ctrl.setData(data0); legendEl.replaceChildren(...roLegend); }
  ctrlsEl.append(flatBtn, ...(spinBtn ? [spinBtn] : []), clearBtn, turnBtn);
  syncTurn();
  function syncBtns() {
    flatBtn.firstChild.textContent = ctrl.flat ? "입체로 보기" : "정면으로 보기";
    flatBtn.setAttribute("aria-pressed", "false");
    turnBtn.setAttribute("aria-pressed", hl ? "true" : "false");
    if (spinBtn) { spinBtn.setAttribute("aria-pressed", spin ? "true" : "false"); spinBtn.disabled = ctrl.flat; spinBtn.style.opacity = ctrl.flat ? 0.45 : 1; }
  }
  syncBtns();

  // ── 패널 ──
  const dot = (c) => h("i", { class: "rb-rm-dot", style: { background: c } });
  const li = (btn) => h("li", null, btn);
  const rowBtn = (left, right, onClick, extra = {}) => h("button", { type: "button", onClick, ...extra }, h("span", null, left), right ? h("span", null, right) : null);
  const meter = (label, v) => h("div", { class: "rb-rm-meter" }, h("span", null, label), h("b", null, h("em", { style: `width:${v}%` })), h("span", null, String(v)));
  const recs = (arr) => arr.map(([a, b]) => h("div", { class: "rb-rm-rec" }, a ? h("small", null, a) : null, b));
  const dn = (n) => (n.status === "unknown" ? "???" : n.status === "missing" ? `${n.name} (실종)` : n.name);
  const goNode = (id) => choose({ type: "node", id });
  const goEdge = (id) => choose({ type: "edge", id });

  function overview() {
    const ns = ctrl.nodes().filter((n) => !ctrl.factions.length || true);
    const turn = ns.filter((n) => n.thisTurn);
    const byAff = ns.slice().sort((a, b) => b.aff - a.aff);
    return [
      turn.length ? h("div", null, h("h3", { style: "margin-top:0" }, `이번 턴 등장 · ${turn.length}명`), h("ul", { class: "rb-rm-list row" }, ...turn.map((n) => li(rowBtn(h("span", null, dot(ctrl.nodeColor(n)), n.name), null, () => goNode(n.id), { style: `border-color:${ctrl.nodeColor(n)}` }))))) : null,
      h("p", { style: "color:var(--rb-muted);margin-top:14px" }, "인물이나 선을 누르면 위키 내용이 여기에 나와요. 읽는 법은 관계도 오른쪽 위 ? 버튼에 있어요."),
      h("h3", null, mode === "romance" ? "끌림 순" : "호감도 순"),
      h("ul", { class: "rb-rm-list" }, ...byAff.map((n) => li(rowBtn(h("span", null, dot(ctrl.nodeColor(n)), dn(n)), `${mode === "romance" ? "끌림" : "호감"} ${n.aff}`, () => goNode(n.id)))))
    ];
  }
  function nodeView(n) {
    const ue = ctrl.edgeById("u~" + n.id);
    const rel = ctrl.edges().filter((e) => !e.user && (e.a.id === n.id || e.b.id === n.id));
    return [
      h("h2", null, dn(n)),
      h("p", null, n.faction ? h("span", { class: "rb-rm-badge" }, n.faction) : null, n.thisTurn ? h("span", { class: "rb-rm-badge new" }, "이번 턴 등장") : null, n.status ? h("span", { class: "rb-rm-badge" }, STATUS_LABEL[n.status]) : null),
      n.sum ? h("p", null, n.sum) : null,
      meter(mode === "romance" ? "끌림" : "호감도", n.aff), meter("중요도", n.imp),
      ...(ue ? [h("h3", null, "나와의 관계"),
      h("ul", { class: "rb-rm-list" }, li(rowBtn(h("span", null, dot(ctrl.warmth(ue.w)), `${ue.label}${ue.sp ? " · 갈등 중" : ""}`), `${ue.rc ? "최근 변화 · " : ""}자세히`, () => goEdge(ue.id))))] : []),
      h("h3", null, "NPC 간 관계"),
      h("ul", { class: "rb-rm-list" }, ...(rel.length ? rel.map((e) => { const o = e.a.id === n.id ? e.b : e.a; return li(rowBtn(h("span", null, dot(ctrl.warmth(e.w)), dn(o)), `${e.label}${e.rc ? " · 최근" : ""}`, () => goEdge(e.id))); }) : [h("li", { style: "color:var(--rb-muted)" }, "기록된 관계가 없어요.")])),
      n.rec.length ? h("h3", null, "최근 기록") : null, ...recs(n.rec),
      // 2.4.0 위키 연결: 이 인물과 엮인 장소·물건·세력·목표·소문 — 누르면 위키 그 항목으로
      linkBox(fullFolder, "person", n.name, (x) => goLink(ctx, x, { cur }), { title: "🔗 엮인 장소·물건·목표" }),
      h("div", { class: "rb-rm-act" },
        adv ? h("button", { type: "button", class: "rb-btn", onClick: () => { pathFrom = n.id; if (pathNote) pathNote.textContent = "경로를 볼 다른 인물을 관계도나 검색에서 눌러 주세요."; } }, h("span", null, "이 인물에서 경로 찾기")) : null,
        h("button", { type: "button", class: "rb-btn primary", onClick: () => openWiki(n.id) }, h("span", null, `${n.name} 위키 문서 열기`)),
        n.persona ? null : mergeBtn("다른 인물과 합치기", n.id), n.persona || n.id === "{{user}}" ? null : meBtn(n.id), undoBtn(),
        adv ? (pathNote = h("div", { class: "rb-rm-note" })) : null)
    ];
  }
  function edgeView(e) {
    if (e.user) {
      const n = e.b;
      return [h("h2", null, `나 · ${n.name}`), h("p", null, h("span", { class: "rb-rm-badge" }, e.label), e.rc ? h("span", { class: "rb-rm-badge new" }, "최근 변화") : null, e.sp ? h("span", { class: "rb-rm-badge new" }, "풀리지 않은 갈등") : null),
        h("p", null, `${n.name}이(가) 나에게 느끼는 ${mode === "romance" ? "이성적 끌림" : "호감도"}예요. 거리와 선 색에 그대로 반영돼요.`), meter(mode === "romance" ? "끌림" : "호감도", n.aff),
        n.rec.length ? h("h3", null, "최근 기록") : null, ...recs(n.rec),
        h("div", { class: "rb-rm-act" }, h("button", { type: "button", class: "rb-btn primary", onClick: () => goNode(n.id) }, h("span", null, `${n.name} 보기`)))];
    }
    return [h("h2", null, `${e.a.name} · ${e.b.name}`), h("p", null, h("span", { class: "rb-rm-badge" }, e.label), e.rc ? h("span", { class: "rb-rm-badge new" }, "최근 변화") : null),
      meter("강도", Math.round(e.s * 100)), e.items.length ? h("h3", null, "최근 변화") : null, ...recs(e.items),
      h("h3", null, "인물 보기"), h("ul", { class: "rb-rm-list" }, ...[e.a, e.b].map((n) => li(rowBtn(h("span", null, dot(ctrl.nodeColor(n)), n.name), "→", () => goNode(n.id))))),
      e.a.persona || e.b.persona ? null : h("div", { class: "rb-rm-act" }, mergeBtn("같은 사람이면 합치기", e.a.id, e.b.id))];
  }
  function pathView(res) {
    const A = ctrl.nodeById(res.ids[0]), B = ctrl.nodeById(res.ids.at(-1));
    const head = h("h2", null, `${dn(A)} → ${dn(B)}`);
    if (!res.ok) return [head, h("p", null, "두 사람을 잇는 관계 경로가 없어요. 나와의 관계와 숨긴 약한 관계는 경로에 넣지 않아요.")];
    const steps = [];
    res.ids.forEach((id, k) => {
      const n = ctrl.nodeById(id);
      steps.push(li(rowBtn(h("span", null, dot(ctrl.nodeColor(n)), dn(n)), n.faction || "", () => goNode(id))));
      if (k + 1 < res.ids.length) { const e = res.edges[k]; steps.push(h("li", { class: "rb-rm-hop", style: `color:${ctrl.warmth(e.w)}` }, `↓ ${e.label}`)); }
    });
    return [head, h("p", null, `${res.ids.length - 1}단계로 이어져요.`), h("ul", { class: "rb-rm-list" }, ...steps)];
  }
  let curSel = null;
  function paint() {
    const s = curSel;
    let kids;
    if (!s) kids = overview();
    else if (s.type === "node" && ctrl.nodeById(s.id)) kids = nodeView(ctrl.nodeById(s.id));
    else if (s.type === "edge" && ctrl.edgeById(s.id)) kids = edgeView(ctrl.edgeById(s.id));
    else if (s.type === "path" && s.res) kids = pathView(s.res);
    else kids = overview();
    replace(panelBody, ...kids);
    clearBtn.hidden = !s;
    panel.scrollTop = 0;
  }
  // fromCanvas: 캔버스에서 이미 선택이 바뀐 경우(다시 알릴 필요 없음)
  function choose(sel, fromCanvas = false) {
    if (pathFrom && sel && sel.type === "node" && sel.id !== pathFrom) {
      const from = pathFrom; pathFrom = "";
      const res = ctrl.showPath(from, sel.id);
      curSel = { type: "path", res }; paint(); return;
    }
    pathFrom = "";
    curSel = sel;
    if (!fromCanvas) ctrl.select(sel);
    paint();
  }

  // ── 검색·고급 필터 ──
  qEl.addEventListener("input", () => {
    const v = qEl.value.trim().toLowerCase();
    if (!v) { qres.hidden = true; replace(qres); return; }
    const m = ctrl.nodes().filter((n) => n.status !== "unknown" && n.name.toLowerCase().includes(v));
    replace(qres, ...(m.length ? m.map((n) => h("button", { type: "button", class: "rb-chip", onClick: () => { if (ctrl.factions.length) { ctrl.setFaction(""); syncFac(); } qEl.value = ""; qres.hidden = true; choose({ type: "node", id: n.id }); } }, dot(ctrl.nodeColor(n)), n.name)) : [h("span", null, "찾는 인물이 없어요.")]));
    qres.hidden = false;
  });
  let facWrap = null, facBtns = [];
  function syncFac() { facBtns.forEach(([f, b]) => b.setAttribute("aria-pressed", f === ctrlFaction ? "true" : "false")); }
  let ctrlFaction = "";
  function buildFilters() {
    if (!adv) return;
    facWrap?.remove();
    facBtns = [];
    if (ctrl.factions.length) {
      facWrap = h("div", { class: "rb-rm-fchips" });
      for (const f of ["", ...ctrl.factions]) { const b = chip(f || "전체", { pressed: f === ctrlFaction, onClick: () => { ctrlFaction = f; ctrl.setFaction(f); syncFac(); curSel = ctrl.nodeById(curSel?.id) || curSel?.type !== "node" ? curSel : null; paint(); } }); facBtns.push([f, b]); facWrap.append(b); }
      filters.append(facWrap);
    }
  }
  if (adv) {
    const lbl = h("b", null, "전체");
    const range = h("input", { type: "range", min: "0", max: "80", step: "10", value: "0", "aria-label": "약한 관계 숨기기", onInput: () => { const v = +range.value; ctrl.setMinStrength(v); lbl.textContent = v ? `${v} 미만 숨김` : "전체"; } });
    filters.append(h("label", { class: "rb-rm-range" }, "약한 관계 숨기기", range, lbl));
  }
  buildFilters();
  paint();

  // 새 데이터가 있을 때만 다시 그림 (화면 유지 중 백그라운드 갱신)
  let sig = sigOf(data);
  function update(next, f = null) {
    if (f) { fullFolder = f; syncTurn(); }
    if (atTurn != null) return;   // 지난 턴을 보는 중이면 화면을 바꾸지 않는다
    if (mode !== "affinity" && fullFolder) next = buildRelMap(fullFolder, { mode });
    if (next.empty || sigOf(next) === sig) return;
    sig = sigOf(next); data0 = next;
    const keep = curSel?.type === "node" ? curSel.id : "";
    ctrl.setData(next); buildFilters();
    curSel = keep && ctrl.nodeById(keep) ? { type: "node", id: keep } : null;
    ctrl.select(curSel); paint();
  }
  void data0;
  const dispose = () => { nameWatch?.disconnect?.(); ctrl.destroy(); clearTimeout(toastT); win.document.removeEventListener("pointerdown", onDoc); win.document.removeEventListener("keydown", onKey, true); };
  return { key, root, ctrl, update, dispose };
}
