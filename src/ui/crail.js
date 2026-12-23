// 12-20 사이드바 C안(사용자 선택): 왼쪽은 아이콘 줄만, 아이콘을 누르면 가운데에 그 묶음의 세부 화면 판이 뜬다.
// 폰은 아래 탭(홈·기억·찾기·관리·작업실)이고 가운데 둥근 찾기 단추를 누르면 같은 판이 아래에서 올라오며 찾기 칸이 엄지 자리(아래)에 있다.
// 찾기는 화면 이름·설명과 새 설정 칸을 함께 찾는다. 설정 칸을 고르면 새 설정 화면이 그 줄로 가서 반짝인다(ctx.state.set2Pick).
// 옛 사이드바·위쪽 바·아래 탭바 DOM은 그대로 두고(다른 코드·시험이 읽음) CSS(crailcss.js)가 숨긴다. 메뉴 위치 '위쪽'을 고르면 PC는 옛 위쪽 바.
// 리스 CSS 규칙: 창(.rb-win) 안에 absolute로만 띄운다(fixed 안 씀). 넓고 좁음은 기존 창 틀과 같은 760px 기준.
import { h } from './dom.js';
import { icon } from './icons.js';
import { TABS, SECTION_IDS, SECTION_NAMES, tabHidden, tabMissing } from './tabs.js';
import { openTab } from './opentab.js';
import { DEFS, GROUPS } from '../ui2/settings/defs.js';
import { ctxDefs } from '../ui2/settings/ctxdefs.js';
import { findByWords, wordHit } from '../engine/featurefind.js';
import { openFeature } from './screens/featurefind.js';

const SEC_ICON = { memory: "brain", manage: "module", work: "tools" };
const SETTINGS_TABS = new Set(["settings2", "settings", "look"]);
const norm = (s) => String(s ?? "").toLowerCase().replace(/\s+/g, "");

export function createCRail({ getCtx, go, prefs, state, onOpen }) {
  const shown = (t) => !t.mobileOnly && !tabHidden(t, prefs.ui) && (!t.dev || prefs.ui?.devMode);
  const tabsOf = (sec) => TABS.filter((t) => t.section === sec && shown(t) && t.id !== "settings2" && t.id !== "settings");
  // 아직 안 받은 기능(12-22): 숨기지 않고 '받기'로 보여 준다. 애드온을 받을 수 없는 환경이면 예전처럼 숨긴다
  const missOf = (sec) => (getCtx()?.addons ? TABS.filter((t) => (!sec || t.section === sec) && tabMissing(t, prefs.ui)) : []);
  const btns = [];   // [{ el, key }] — key: home | section:x | find | settings
  const mk = (key, ic, label, onClick, cls = "") => {
    const el = h("button", { type: "button", class: `rb-crail-btn ${cls}`.trim(), dataset: { key }, "aria-label": label, onClick },
      h("span", { class: "ci", "aria-hidden": "true" }, icon(ic, 20)), h("span", { class: "t" }, label));
    btns.push({ el, key });
    return el;
  };

  // PC 아이콘 줄
  const rail = h("nav", { class: "rb-crail", "aria-label": "메뉴" },
    mk("home", "home", "홈", () => { close(); go("home"); }),
    ...SECTION_IDS.map((sec) => mk(`section:${sec}`, SEC_ICON[sec], SECTION_NAMES[sec], () => toggle(sec))),
    h("div", { class: "rb-crail-sp" }),
    mk("find", "search", "찾기", () => toggle("find")),
    mk("settings", "cog", "설정", () => { close(); go("settings2"); }));

  // 폰 아래 탭: 가운데 둥근 찾기
  const bar = h("nav", { class: "rb-cbar", "aria-label": "메뉴" },
    mk("home", "home", "홈", () => { close(); go("home"); }),
    mk("section:memory", SEC_ICON.memory, SECTION_NAMES.memory, () => toggle("memory")),
    mk("find", "search", "찾기", () => toggle("find"), "rb-cbar-find"),
    mk("section:manage", SEC_ICON.manage, SECTION_NAMES.manage, () => toggle("manage")),
    mk("section:work", SEC_ICON.work, SECTION_NAMES.work, () => toggle("work")));

  // 가운데 판(12-20 2차 다듬기, 사용자 '안 이쁘게 뜬다'): 긴 흰 줄 목록 → 아이콘 격자. 이름은 짧게, 설명은 찾기 결과 줄에서만.
  //   아이콘은 포인트 색 옅은 바탕, 지금 화면은 포인트 색으로 채움. 개발자용 화면은 맨 아래 '개발자' 묶음으로.
  //   찾기 칸은 찾기 판에만(묶음 판엔 없음 — 아래 둥근 찾기 단추와 두 번 겹치지 않게). 판 높이는 내용만큼.
  const title = h("b", { class: "rb-cpanel-title", id: "rb-cpanel-title" });
  const count = h("small", { class: "rb-cpanel-n" });
  const body = h("div", { class: "rb-cpanel-body", id: "rb-cpanel-list", role: "listbox", "aria-labelledby": "rb-cpanel-title" });
  const input = h("input", { type: "search", class: "rb-cpanel-input", id: "rb-cpanel-find", "data-ime": "live", placeholder: "화면이나 설정 찾기 (예: 로어북, 테마)", autocomplete: "off",
    role: "combobox", "aria-expanded": "true", "aria-controls": "rb-cpanel-list", "aria-autocomplete": "list" });
  const find = h("label", { class: "rb-cpanel-find" }, icon("search", 17), input);
  const card = h("div", { class: "rb-cpanel-card", role: "dialog", "aria-modal": "true", "aria-labelledby": "rb-cpanel-title", tabindex: "-1" },
    h("div", { class: "rb-cpanel-head" }, h("span", { class: "rb-cpanel-mk", "aria-hidden": "true" }), title, count,
      h("button", { type: "button", class: "rb-cpanel-x", "aria-label": "닫기", onClick: () => close() }, icon("x", 18))),
    find, body);
  const panel = h("div", { class: "rb-cpanel", hidden: true }, h("div", { class: "rb-cpanel-back", onClick: () => close() }), card);

  let mode = null, items = [], act = -1, setIdx = null;
  const settingIndex = () => {
    if (setIdx) return setIdx;
    let cx = [];
    try { cx = ctxDefs(getCtx()); } catch { cx = []; }
    const gname = Object.fromEntries(GROUPS.map((g) => [g.id, g.title ?? g.label ?? g.id]));
    setIdx = [...DEFS, ...cx].filter((d) => d.title).map((d) => ({ kind: "set", id: d.id, title: d.title, desc: d.desc ?? "", sub: d.sub ?? "", where: `설정 · ${gname[d.group] ?? ""}${d.sub ? ` · ${d.sub}` : ""}` }));
    return setIdx;
  };
  // 기억 탭 안쪽 화면(2.5.0): 장기기억 애드온이 켜져 있을 때만 찾기에 나온다. 고르면 기억 탭의 그 화면으로 바로 간다(screens/memory/index.js m.jump)
  const MEM_PAGES = [
    ["people", "인물 위키", "book", "인물마다 성격·마음·관계·목표·기억을 문서로 봐요.", "위키 인물 문서 성격 관계 호감 초상"],
    ["world", "세계", "globe", "장소·물건·세력·목표·소문을 모아 봐요.", "위키 세계 장소 물건 세력 소문"],
    ["scenes", "상황", "list", "장면마다 누가 어디서 무엇을 했는지 봐요.", "위키 상황 장면"],
    ["timeline", "시간선", "clock", "이야기 속 날짜 순서로 봐요.", "위키 시간선 날짜 캘린더"],
    ["behind", "뒤에서", "eye", "내가 없는 자리에서 인물들이 한 일·계획·속마음을 봐요.", "위키 뒤에서 비밀 계획 속마음 뒷이야기"],
    ["open", "안 풀린 이야기", "list", "아직 안 풀린 약속·복선·의문을 봐요. 끝난 일은 ‘해결’로 닫아요.", "위키 안 풀린 이야기 약속 복선 의문 확인할 것 열린 항목 해결"],
    ["story", "이야기와 기록", "history", "쌓인 기록·숫자·노리는 것·뒤에서 있었던 일을 봐요.", "기록 이야기 노리는 것 뒤에서"],
    ["tools", "장기 기억 도구", "tools", "세계·상황·시간선 둘러보기와 정리·되돌리기 도구예요.", "도구 정리 되돌리기 내보내기"],
    ["settings", "장기설정", "sliders", "장기 기억 설정 · 고급 설정을 열어요.", "장기 기억 설정 장기설정 고급 설정"],
    ["pot", "인물 위키 · NSFW 설정", "shield", "무엇을 얼마나 자세히 기억할지, 성인 항목과 수위를 정해요.", "인물 위키 설정 NSFW 성인 수위 erosync"],
  ];
  // '기억' 묶음 판에 바로 놓는 안쪽 화면(12-22): 제일 많이 찾는 인물 위키가 메뉴에 없었다. 나머지는 찾기에서
  const MEM_SHORT = { people: "인물별 성격·관계를 보고 고쳐요", open: "아직 안 풀린 약속·복선을 봐요", settings: "무엇을 얼마나 기억할지 정해요" };
  const memItems = () => { const t = TABS.find((x) => x.id === "memory"); return t && shown(t) ? MEM_PAGES.map(([jump, title, ic, desc, keys]) => ({ kind: "mem", id: `mem:${jump}`, jump, title, desc, keys, short: MEM_SHORT[jump] ?? "", icon: ic, where: "기억 · 장기 기억" })) : []; };
  const tabItem = (t) => ({ kind: "tab", id: t.id, title: t.menu ?? t.label,   /* menu: 모르는 사람용 쉬운 이름(괄호 안이 원래 이름) */ desc: t.desc ?? "", short: t.short ?? "", icon: t.icon, dev: !!t.dev, get: tabMissing(t, prefs.ui), where: t.section ? SECTION_NAMES[t.section] : "" });
  // 격자 칸(묶음·찾기 첫 화면) / 줄(찾기 결과)
  const cell = (it, i, row) => {
    const cur = it.kind === "tab" && it.id === state.tab;
    return h("button", { type: "button", role: "option", id: `rb-cp-${i}`, class: row ? "rb-cp-row" : "rb-cp-tile", "aria-selected": i === act ? "true" : "false", "aria-current": cur ? "page" : null,
      title: row ? null : it.desc || null, dataset: { kind: it.kind, id: it.id }, onClick: () => pick(it), onMouseenter: () => { act = i; paintAct(); } },
      h("span", { class: "ci", "aria-hidden": "true" }, icon(it.icon ?? (it.kind === "set" ? "sliders" : "grid"), row ? 18 : 22)),
      h("span", { class: "tx" }, h("b", { class: row ? null : "lb" }, it.title), h("small", null, row ? (it.get ? "아직 안 받았어요 · 누르면 받아요" : it.where || it.desc) : it.short || it.desc)),
      it.get ? h("span", { class: "rb-cp-get" }, "받기") : null);
  };
  const GET_HEAD = "받으면 쓸 수 있어요";
  // 묶음의 칸: 기억은 장기 기억 바로 뒤에 인물 위키·안 풀린 이야기, 맨 끝에 장기설정
  const secItems = (sec) => {
    const L = tabsOf(sec).filter((t) => !t.dev).map(tabItem);
    if (sec !== "memory") return L;
    const m = Object.fromEntries(memItems().map((x) => [x.jump, x])), i = L.findIndex((x) => x.id === "memory");
    if (i >= 0 && m.people) { L.splice(i + 1, 0, m.people, m.open); L.push(m.settings); }
    return L;
  };
  const paintAct = () => { body.querySelectorAll("[role=option]").forEach((el, i) => el.setAttribute("aria-selected", i === act ? "true" : "false")); input.setAttribute("aria-activedescendant", act >= 0 && items[act] ? `rb-cp-${act}` : ""); };
  function fill() {
    const q = norm(input.value);
    let groups;   // [{ head, items, row, dev }]
    if (q) {
      const tabs = [...TABS.filter((t) => shown(t) && t.id !== "settings"), ...missOf()].filter((t) => wordHit(`${t.menu ?? ""} ${t.label} ${t.desc ?? ""} ${t.keys ?? ""} ${(t.help ?? []).join(" ")}`, input.value)).map(tabItem);
      // 이름이 맞는 것을 먼저: 기억 탭 안쪽 화면 이름이 맞으면 화면 목록 앞에 둔다
      const mems = memItems().filter((x) => wordHit(`${x.title} ${x.desc} ${x.keys}`, input.value));
      const named = (x) => norm(x.title).includes(q);
      tabs.unshift(...mems.filter(named)); tabs.push(...mems.filter((x) => !named(x)));
      const sets = settingIndex().filter((s) => wordHit(`${s.title} ${s.desc} ${s.sub}`, input.value));
      // 2.5.7 다른 말로 찾기: 화면 글과 다른 말(생리·백필·수위…)도 지금 있는 자리로 잇는다(engine/featurefind.js)
      const memOn = memItems(), onTab = (id) => { const t = TABS.find((x) => x.id === id); return !!t && shown(t); };
      const alias = [];
      for (const r of findByWords(input.value, settingIndex(), { has: (f) => (f.tab === "memory" ? memOn.length > 0 : f.tab === "settings" || onTab(f.tab)) })) {
        if (r.set) { const s = settingIndex().find((x) => x.id === r.set); if (s && !sets.includes(s)) sets.push(s); continue; }
        const m = r.jump && memOn.find((x) => x.jump === r.jump); if (m) { alias.push({ ...m, id: `${m.id}:${r.f.t}`, title: r.f.t, where: `기억 · ${m.title}` }); continue; }
        if ((r.f.tab === "settings" || onTab(r.f.tab)) && !tabs.some((x) => x.kind === "tab" && x.id === r.f.tab && !r.f.sub)) alias.push({ kind: "feat", id: `feat:${r.f.t}`, title: r.f.t, icon: TABS.find((x) => x.id === r.f.tab)?.icon ?? "grid", where: r.f.path, f: r.f });
      }
      tabs.push(...alias.filter((x) => !tabs.some((y) => norm(y.title) === norm(x.title))));
      const near = (x) => (norm(x.title) === q ? 0 : norm(x.title).startsWith(q) ? 1 : named(x) ? 2 : 3); tabs.sort((a, b) => near(a) - near(b)); sets.sort((a, b) => near(a) - near(b));   // 이름이 맞는 것부터(같으면 원래 차례)
      groups = [{ head: tabs.length ? "화면" : "", items: tabs.slice(0, 8), row: true }, { head: sets.length ? "설정" : "", items: sets.slice(0, 10), row: true }];
      if (sets.length && tabs.length && near(sets[0]) < near(tabs[0])) groups.reverse();   // 이름이 맞는 묶음이 위로
      title.textContent = "찾기";
    } else if (mode === "find") {
      const top = ["home", "settings2"].map((id) => TABS.find((t) => t.id === id)).filter(Boolean).map(tabItem);
      groups = [{ head: "", items: top }, ...SECTION_IDS.map((sec) => ({ head: SECTION_NAMES[sec], items: secItems(sec) })), { head: GET_HEAD, items: missOf().map(tabItem) }];
      title.textContent = "어디로 갈까요?";
    } else {
      const all = [...secItems(mode), ...tabsOf(mode).filter((t) => t.dev).map(tabItem)];
      if (mode === "work") all.push(tabItem(TABS.find((t) => t.id === "settings2")));
      groups = [{ head: "", items: all.filter((x) => !x.dev) }, { head: GET_HEAD, items: missOf(mode).map(tabItem) }, { head: "개발자", items: all.filter((x) => x.dev), dev: true }];
      title.textContent = SECTION_NAMES[mode] ?? "";
    }
    groups = groups.filter((g) => g.items.length);
    items = groups.flatMap((g) => g.items);
    count.textContent = q ? `${items.length}개` : "";
    if (act >= items.length) act = items.length ? 0 : -1;
    let i = 0;
    body.replaceChildren(...(items.length ? groups.map((g) => h("div", { class: `rb-cp-group${g.dev ? " dev" : ""}`, role: "group", "aria-label": g.head || title.textContent },
      g.head ? h("p", { class: "rb-cp-gh" }, g.head) : null,
      h("div", { class: g.row ? "rb-cp-rows" : "rb-cp-grid" }, ...g.items.map((it) => cell(it, i++, g.row))))) : [h("p", { class: "rb-cp-empty" }, "맞는 화면이나 설정이 없어요. 다른 말로 찾아 보세요.")]));
    panel.dataset.mode = q || mode === "find" ? "find" : mode;
    find.hidden = mode !== "find";
    paintAct();
  }
  function pick(it) {
    if (!it) return;
    close();
    if (it.kind === "set") { state.set2Pick = it.id; go("settings2"); return; }
    if (it.kind === "mem") { const m = (state.mem ??= {}); m.jump = it.jump; m.page = "home"; go("memory"); return; }
    if (it.kind === "feat") { openFeature(getCtx(), it.f); return; }
    if (it.get) { openTab(getCtx(), it.id); return; }
    go(it.id);
  }
  const move = (d) => { if (!items.length) return; act = act < 0 ? 0 : Math.max(0, Math.min(items.length - 1, act + d)); paintAct(); body.querySelector(`#rb-cp-${act}`)?.scrollIntoView({ block: "nearest" }); };
  // 한글 조합 중에도 적는 대로 바로(data-ime="live": 창 전체의 조합 보호에서 뺌). 칸은 그대로라 조합이 끊기지 않는다
  const live = () => { act = input.value.trim() ? 0 : -1; fill(); };
  input.addEventListener("input", live);
  input.addEventListener("compositionupdate", () => setTimeout(live, 0));
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
    else if (e.key === "Enter" || (e.keyCode === 13)) { e.preventDefault(); live(); pick(items[Math.max(0, act)]); }
  });
  // Esc: 문서 잡기 단계에서 받는다(다른 창의 잡기 단계 Esc 처리가 먼저 전파를 끊어도 같은 문서 단계라 우리 것도 돈다). 판이 열렸을 때만 걸어 둔다
  const onEsc = (e) => { if (e.key !== "Escape" || panel.hidden) return; e.preventDefault(); e.stopPropagation(); close(); };

  let opener = null;
  function open(m) {
    mode = m; input.value = ""; act = -1; setIdx = null;
    opener = card.ownerDocument.activeElement;
    fill();
    panel.hidden = false;
    card.ownerDocument.addEventListener("keydown", onEsc, true);
    paint();
    onOpen?.();
    body.scrollTop = 0;
    // 찾기는 칸에 바로 커서. 묶음 판은 판 자체에(첫 칸에 주면 폰에서 회색으로 골라진 듯 보이고 스크롤이 움직였다)
    setTimeout(() => (m === "find" ? input : card)?.focus?.({ preventScroll: true }), 30);
  }
  function close() {
    if (panel.hidden) return;
    panel.hidden = true; mode = null;
    card.ownerDocument.removeEventListener("keydown", onEsc, true);
    paint();
    if (opener?.isConnected && opener.focus) opener.focus({ preventScroll: true });
    opener = null;
  }
  function toggle(m) { if (!panel.hidden && mode === m) close(); else open(m); }
  // 지금 자리 표시(묶음 판이 열려 있으면 그 단추)
  function paint() {
    const sec = TABS.find((t) => t.id === state.tab)?.section;
    const here = SETTINGS_TABS.has(state.tab) ? "settings" : state.tab === "home" ? "home" : sec ? `section:${sec}` : "";
    const openKey = panel.hidden ? null : mode === "find" ? "find" : `section:${mode}`;
    for (const { el, key } of btns) {
      if (key === here) el.setAttribute("aria-current", "page"); else el.removeAttribute("aria-current");
      el.toggleAttribute("data-open", key === openKey);
      if (key.startsWith("section:")) {
        el.setAttribute("aria-expanded", key === openKey ? "true" : "false");
        el.hidden = !tabsOf(key.slice(8)).length && !missOf(key.slice(8)).length && key !== "section:work";
      }
    }
  }
  // '달' 메뉴(moon/nav.js)와 묶음 첫 화면이 쓰는 한 묶음의 모든 화면(안 받은 기능·개발자 화면까지)
  const itemsOf = (sec) => [...secItems(sec), ...tabsOf(sec).filter((t) => t.dev).map(tabItem), ...missOf(sec).map(tabItem)];
  return { rail, bar, panel, paint, open, close, isOpen: () => !panel.hidden, itemsOf, pick };
}
