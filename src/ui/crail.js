// 12-20 사이드바 C안(사용자 선택): 왼쪽은 아이콘 줄만, 아이콘을 누르면 가운데에 그 묶음의 세부 화면 판이 뜬다.
// 폰은 아래 탭(홈·기억·찾기·관리·작업실)이고 가운데 둥근 찾기 단추를 누르면 같은 판이 아래에서 올라오며 찾기 칸이 엄지 자리(아래)에 있다.
// 찾기는 화면 이름·설명과 새 설정 칸을 함께 찾는다. 설정 칸을 고르면 새 설정 화면이 그 줄로 가서 반짝인다(ctx.state.set2Pick).
// 옛 사이드바·위쪽 바·아래 탭바 DOM은 그대로 두고(다른 코드·시험이 읽음) CSS(crailcss.js)가 숨긴다. 메뉴 위치 '위쪽'을 고르면 PC는 옛 위쪽 바.
// 리스 CSS 규칙: 창(.rb-win) 안에 absolute로만 띄운다(fixed 안 씀). 넓고 좁음은 기존 창 틀과 같은 760px 기준.
import { h } from './dom.js';
import { icon } from './icons.js';
import { TABS, SECTION_IDS, SECTION_NAMES, tabHidden } from './tabs.js';
import { DEFS, GROUPS } from '../ui2/settings/defs.js';
import { ctxDefs } from '../ui2/settings/ctxdefs.js';

const SEC_ICON = { memory: "brain", manage: "module", work: "tools" };
const SETTINGS_TABS = new Set(["settings2", "settings", "look"]);
const norm = (s) => String(s ?? "").toLowerCase().replace(/\s+/g, "");

export function createCRail({ getCtx, go, prefs, state, onOpen }) {
  const shown = (t) => !t.mobileOnly && !tabHidden(t, prefs.ui) && (!t.dev || prefs.ui?.devMode);
  const tabsOf = (sec) => TABS.filter((t) => t.section === sec && shown(t) && t.id !== "settings2" && t.id !== "settings");
  const btns = [];   // [{ el, key }] — key: home | section:x | find | settings
  const mk = (key, ic, label, onClick, cls = "") => {
    const el = h("button", { type: "button", class: `rb-crail-btn ${cls}`.trim(), dataset: { key }, title: label, "aria-label": label, onClick },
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

  // 가운데 판
  const title = h("b", { class: "rb-cpanel-title", id: "rb-cpanel-title" });
  const list = h("div", { class: "rb-cpanel-list", role: "listbox", id: "rb-cpanel-list", "aria-labelledby": "rb-cpanel-title" });
  const input = h("input", { type: "search", class: "rb-cpanel-input", id: "rb-cpanel-find", placeholder: "화면이나 설정 찾기 (예: 로어북, 테마)", autocomplete: "off",
    role: "combobox", "aria-expanded": "true", "aria-controls": "rb-cpanel-list", "aria-autocomplete": "list" });
  const find = h("label", { class: "rb-cpanel-find" }, icon("search", 16), input);
  const card = h("div", { class: "rb-cpanel-card", role: "dialog", "aria-modal": "true", "aria-labelledby": "rb-cpanel-title" },
    h("div", { class: "rb-cpanel-head" }, title,
      h("button", { type: "button", class: "rb-cpanel-x", "aria-label": "닫기", onClick: () => close() }, icon("x", 18))),
    list, find);
  const panel = h("div", { class: "rb-cpanel", hidden: true }, h("div", { class: "rb-cpanel-back", onClick: () => close() }), card);

  let mode = null, items = [], act = 0, setIdx = null;
  const settingIndex = () => {
    if (setIdx) return setIdx;
    let cx = [];
    try { cx = ctxDefs(getCtx()); } catch { cx = []; }
    const gname = Object.fromEntries(GROUPS.map((g) => [g.id, g.title ?? g.label ?? g.id]));
    setIdx = [...DEFS, ...cx].filter((d) => d.title).map((d) => ({ kind: "set", id: d.id, title: d.title, desc: d.desc ?? "", where: `설정 · ${gname[d.group] ?? ""}${d.sub ? ` · ${d.sub}` : ""}` }));
    return setIdx;
  };
  const tile = (it, i) => {
    const cur = it.kind === "tab" && it.id === state.tab;
    const el = h("button", { type: "button", role: "option", id: `rb-cp-${i}`, class: "rb-cp-item", "aria-selected": i === act ? "true" : "false", "aria-current": cur ? "page" : null,
      dataset: { kind: it.kind, id: it.id }, onClick: () => pick(it), onMouseenter: () => { act = i; paintAct(); } },
      h("span", { class: "ci", "aria-hidden": "true" }, icon(it.icon ?? (it.kind === "set" ? "sliders" : "grid"), 18)),
      h("span", { class: "tx" }, h("b", null, it.title), it.desc ? h("small", null, it.desc) : null),
      it.where ? h("span", { class: "wh" }, it.where) : null);
    return el;
  };
  const paintAct = () => { list.querySelectorAll(".rb-cp-item").forEach((el, i) => el.setAttribute("aria-selected", i === act ? "true" : "false")); input.setAttribute("aria-activedescendant", items[act] ? `rb-cp-${act}` : ""); };
  const tabItem = (t) => ({ kind: "tab", id: t.id, title: t.label, desc: t.desc ?? "", icon: t.icon, where: t.section ? SECTION_NAMES[t.section] : "" });
  function fill() {
    const q = norm(input.value);
    if (q) {
      const tabs = TABS.filter((t) => shown(t) && t.id !== "settings").filter((t) => norm(`${t.label}${t.desc ?? ""}${(t.help ?? []).join("")}`).includes(q)).map(tabItem);
      const sets = settingIndex().filter((s) => norm(`${s.title}${s.desc}`).includes(q));
      items = [...tabs.slice(0, 6), ...sets.slice(0, 10)];
      title.textContent = "찾기";
    } else if (mode === "find") {
      items = [tabItem(TABS.find((t) => t.id === "home")), ...SECTION_IDS.flatMap((s) => tabsOf(s).map(tabItem)), tabItem(TABS.find((t) => t.id === "settings2"))].filter(Boolean);
      title.textContent = "어디로 갈까요?";
    } else {
      items = tabsOf(mode).map((t) => ({ ...tabItem(t), where: "" }));
      if (mode === "work") items.push({ ...tabItem(TABS.find((t) => t.id === "settings2")), where: "" });
      title.textContent = SECTION_NAMES[mode] ?? "";
    }
    if (act >= items.length) act = 0;
    list.replaceChildren(...(items.length ? items.map(tile) : [h("p", { class: "rb-cp-empty" }, "맞는 화면이나 설정이 없어요. 다른 말로 찾아 보세요.")]));
    panel.dataset.mode = q ? "find" : mode;
    paintAct();
  }
  function pick(it) {
    if (!it) return;
    close();
    if (it.kind === "set") { state.set2Pick = it.id; go("settings2"); return; }
    go(it.id);
  }
  input.addEventListener("input", () => { act = 0; fill(); });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); act = Math.min(items.length - 1, act + 1); paintAct(); list.querySelector(`#rb-cp-${act}`)?.scrollIntoView({ block: "nearest" }); }
    else if (e.key === "ArrowUp") { e.preventDefault(); act = Math.max(0, act - 1); paintAct(); list.querySelector(`#rb-cp-${act}`)?.scrollIntoView({ block: "nearest" }); }
    else if (e.key === "Enter") { e.preventDefault(); pick(items[act]); }
  });
  // Esc: 문서 잡기 단계에서 받는다(다른 창의 잡기 단계 Esc 처리가 먼저 전파를 끊어도 같은 문서 단계라 우리 것도 돈다). 판이 열렸을 때만 걸어 둔다
  const onEsc = (e) => { if (e.key !== "Escape" || panel.hidden) return; e.preventDefault(); e.stopPropagation(); close(); };

  let opener = null;
  function open(m) {
    mode = m; input.value = ""; act = 0; setIdx = null;
    opener = card.ownerDocument.activeElement;
    fill();
    panel.hidden = false;
    card.ownerDocument.addEventListener("keydown", onEsc, true);
    paint();
    onOpen?.();
    // 찾기는 칸에 바로 커서. 묶음 판은 첫 줄에(폰 키보드가 저절로 올라오지 않게)
    setTimeout(() => (m === "find" ? input : list.querySelector(".rb-cp-item"))?.focus?.({ preventScroll: true }), 30);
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
        el.hidden = !tabsOf(key.slice(8)).length && key !== "section:work";
      }
    }
  }
  return { rail, bar, panel, paint, open, close, isOpen: () => !panel.hidden };
}
