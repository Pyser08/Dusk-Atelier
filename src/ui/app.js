import { reportBell } from './screens/reportbell.js';
import { checkCellarUpdate } from '../data/cellarlatest.js';
import { dbRead } from '../data/dbcache.js';
import { safeGet } from '../data/safeget.js';
import { runeLogo } from './mascot.js';
import { applyDroppedPatch } from './screens/patchui.js';
import { maybeShowTour } from './tour.js';
import { maybeOnboarding, openOnboarding } from './onboarding.js';
import { runScreenTour } from './screentours.js';
import { installTooltips } from './tooltip.js';
import { maybeShowWhatsNew, maybeShowAddonNotes, openChangelog, CHANGELOG } from './whatsnew.js';
import { btn, iconBtn, moreNav, openMenu, toast, emptyState, confirmDialog } from './kit.js';
import { CSS2, FONT_LINK } from './styles.js';
import { effectiveTheme, normalizeTheme, resolveMode, simpleTheme, themeVars } from './theme.js';
import { GLASS_BACKS } from './themekit.js';
import { glassThemeInput, glassExtraVars } from './glassthemes.js';
import { createPrefs } from './prefs.js';
import { renderSettings } from './screens/settings.js';
import { renderTools } from './screens/tools.js';
import { renderPlaceholder } from './screens/placeholder.js';
import { renderPresets } from './screens/presets.js';
import { renderHistory } from './screens/history.js';
import { onNotice } from '../data/modules.js';
import { WHEN } from '../ui2/screens/memhub/when.js';
import { fadeUp, h, motion, replace, installImeGuard, EASE_OUT, EASE_IN } from './dom.js';
import { icon } from './icons.js';
import { createService } from '../data/service.js';
import { openEditor } from './screens/editor.js';
import { createAssetLoader } from './assets.js';
import { openAssets } from './screens/assetmgr.js';
import { renderDev } from './screens/dev.js';
import { renderSettings2, mountSettingsPanel } from '../ui2/screens/settings/index.jsx';
import { memIntro } from '../ui2/screens/memintro/index.jsx';
import { renderHome2, openQuickPanel } from '../ui2/screens/home2/index.jsx';
import { renderSettingsTab } from './screens/settingstab.js';
import { renderCocoaTab } from './screens/cocoa.js';
import { checkWorkshopReturn } from './screens/workshoplink.js';
import { scopeCtx } from './staleguard.js';
import { renderHome } from './screens/home.js';
import { installScrollGuard } from './scrollguard.js';
import { createCRail } from './crail.js';
import { createExt } from './ext.js';
import { createPlacer } from './placer.js';
import { renderSectionHome } from './screens/sectionhome.js';
import { renderAiBot } from './screens/aibot.js';
import { BASE_IDS, SEARCH, SECTION_IDS, SECTION_NAMES, TABS, subLabel, tabHidden, tabMissing, setAddonCheck } from './tabs.js';
import { openTab } from './opentab.js';
import { createMoonNav } from './moon/nav.js';
import { createMoonHost } from './moonui/host.js';
import { isMoon, moonPoint, moonRb } from './moon/look.js';
import { toneFrom } from '../data/boxtone.js';
import { pushRecent } from './screens/workhome.js';

export function createApp(api, { legacy, version, onPersonaChanged }) {
  const doc = document;
  if (!doc.getElementById("rb-style")) {
    doc.head.appendChild(h("link", { rel: "stylesheet", href: FONT_LINK }));
    doc.head.appendChild(h("style", { id: "rb-style" }, CSS2));
  }
  const prefs = createPrefs(api);
  const svc = createService(api, prefs);
  // 신고 #97: 휴대폰은 원본 보관 한도를 낮춘다(96MB → 32MB, 썸네일 400개) — 큰 봇의 이미지 창을 몇 번 열면 탭이 죽었다
  const assets = createAssetLoader(api, (() => { try { const w = globalThis.matchMedia?.("(pointer:coarse)")?.matches || (globalThis.innerWidth ?? 1200) < 760; return w ? { maxBytesCache: 32 * 1024 * 1024, concurrency: 4 } : {}; } catch { return {}; } })());
  const state = { tab: "home", search: "", risuScheme: "dark", mode: "dark", sub: null, opened: false, layout: "left", lastMore: "tools" };
  const root = h("div", { class: "rb-root", hidden: true });
  installTooltips(root);
  installImeGuard(root);   // 2.2.2 한글 조합이 첫 글자부터 끊기던 문제(천지인·원격 모바일)
  const win = h("div", { class: "rb-win", role: "dialog", "aria-modal": "true", "aria-label": "Dusk Atelier" });
  root.appendChild(win);
  doc.body.appendChild(root);
  const searchInput = h("input", { type: "search", placeholder: "검색", "aria-label": "검색" });
  let searchTimer = null;
  let lastTyped = 0;
  // 2.2.0 한글 조합 중에는 글자만 적어 두고(다시 그리기·화면 이동이 조합을 깨서 ‘안ㄴ녀녕’처럼 겹쳤다), 음절이 확정되면 찾는다.
  let composing = false;
  const runSearch = (q) => {
    // 다른 탭에서 기능 찾기로 홈에 왔다가 칸을 비우면 원래 탭으로 돌아간다
    if (!q.trim() && state.tab === "home" && state.findFrom) { const f = state.findFrom; state.findFrom = null; state.search = ""; go(f.tab, f.sub); return; }
    state.search = q;
    clearTimeout(searchTimer);
    // 2.2.4: 목록 탭(캐릭터·모듈·플러그인)은 다시 그리기가 무거워, 음절 사이에 그리면 모바일 키보드(천지인 등)의 조합이 끊겨 'ㅇㅣㅁ'처럼 갈라졌다
    //   → 입력이 멈춘 뒤에만 그린다(홈 기능 찾기는 가벼워 그대로 빠르게)
    const wait = 150;   // 12-20: 적는 대로(목록 다시 그리기만 0.15초 모아서)   // 칸을 옮겨 붙이는 첫 전환은 입력이 멈춘 뒤에
    const fire = () => {
      const left = wait - (Date.now() - lastTyped);
      if (left > 20) { searchTimer = setTimeout(fire, left); return; }
      // 기능 찾기 칸(목록 검색이 없는 탭)에서 적으면 홈의 기능 찾기 목록으로 간다. 신고 #11: 입력이 멈춘 뒤에 옮기고, 검색어를 들고 가서 칸을 비웠다 채우지 않는다
      if (state.findMode && state.tab !== "home" && searchInput.value.trim()) { const from = { tab: state.tab, sub: state.sub }; state.searchNext = searchInput.value; go("home"); state.findFrom = from; if (doc.activeElement !== searchInput) searchInput.focus(); return; }
      ctx.refresh();
    };
    searchTimer = setTimeout(fire, wait);
  };
  // 12-20 사용자(안드로이드): 엔터를 치거나 기다려야 결과가 떴다 → 한글 조합 중에도 적는 대로 찾는다(칸은 그대로 두고 목록만 다시 그린다)
  searchInput.dataset.ime = "live";
  searchInput.addEventListener("input", (e) => {
    lastTyped = Date.now();
    state.search = e.target.value;
    runSearch(e.target.value);
  });
  searchInput.addEventListener("compositionstart", () => { composing = true; lastTyped = Date.now(); });
  searchInput.addEventListener("compositionupdate", () => { lastTyped = Date.now(); });
  searchInput.addEventListener("keydown", () => { lastTyped = Date.now(); });
  searchInput.addEventListener("compositionend", () => { composing = false; setTimeout(() => { if (!composing) runSearch(searchInput.value); }, 0); });
  // 새 버전 알림: 열 때 업데이트 주소의 머리말(앞 512바이트)만 읽어 버전을 비교한다
  const UPDATE_URL = "https://raw.githubusercontent.com/Pyser08/Dusk-Atelier/main/dusk_atelier.js";
  const UPDATE_HOW = "RisuAI 설정 → 플러그인에서 Dusk Atelier 옆 초록색 + 버튼을 누르면 업데이트돼요.";
  let latest = null, updAt = 0;
  const updBtn = btn("업데이트", { size: "sm", kind: "soft", icon: "download", labelClass: "lbl", onClick: () => ctx.toast(`새 버전 v${latest}이 있어요. ${UPDATE_HOW}`, { seconds: 12 }) });
  updBtn.hidden = true; updBtn.classList.add("rb-updbtn");
  const newer = (a, b) => {
    const x = String(a).split(".").map((n) => parseInt(n, 10) || 0), y = String(b).split(".").map((n) => parseInt(n, 10) || 0);
    for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
    return false;
  };
  // 응답 앞부분만 읽고 끊는다 (Range가 무시돼 파일 전체가 와도 다 받지 않게)
  async function headText(res) {
    const rd = res.body?.getReader?.();
    if (!rd) return (await res.text()).slice(0, 2048);
    let out = "";
    const dec = new TextDecoder();
    try {
      while (out.length < 512) {
        const { done, value } = await rd.read();
        if (done) break;
        out += dec.decode(value, { stream: true });
      }
    } finally {
      rd.cancel().catch(() => {
      });
    }
    return out;
  }
  // RisuTide가 켜져 있으면 한 번 알려 준다 (둘이 동시에 업데이트·백업 기록을 쓰면 꼬일 수 있음)
  let tideChecked = false;
  function checkTide() {
    if (tideChecked) return;
    tideChecked = true;
    setTimeout(async () => {
      try {
        const db = await dbRead(api, ["plugins"], { plugins: ["name", "displayName", "enabled"] });
        const on = (db?.plugins ?? []).some((p) => /^risutide$/i.test(String(p?.name ?? "")) && p.enabled !== false);
        if (on) ctx.toast("RisuTide의 업데이트·백업 기능이 Dusk Atelier로 옮겨왔어요. RisuTide 백업과 기준은 Dusk에서 그대로 보여요. 둘이 함께 켜져 있으면 기록이 꼬일 수 있으니 RisuTide는 꺼 주세요.", { seconds: 14 });
      } catch {
      }
    }, 1500);
  }
  async function checkUpdate() {
    // 열 때마다 확인하되 10분에 한 번까지. 주소 뒤에 시각을 붙여 GitHub 쪽 캐시(약 5분)를 피한다
    if (version === "dev" || Date.now() - updAt < 10 * 60e3) return;
    updAt = Date.now();
    const url = `${UPDATE_URL}?t=${Math.floor(Date.now() / 60e3)}`;
    // 2.4.1: nativeFetch GET은 리스 웹에서 /proxy2 캐시로 다른 플러그인 응답까지 5분 막는다 → safeGet(브라우저 fetch → 허브 POST)
    const res = await safeGet(api, url, { range: "bytes=0-512" });
    if (!res || !(res.status >= 200 && res.status < 300)) return;
    const v = /\/\/@version\s+(\S+)/.exec(await headText(res))?.[1];
    if (!v || !newer(v, version)) return;
    const first = latest !== v;
    latest = v;
    replace(updBtn.querySelector("span"), h("i", { class: "v" }, `v${v} `), "업데이트");
    updBtn.title = `새 버전 v${v}`;
    updBtn.hidden = false; dk.updated?.(v);
    if (first) ctx.toast(`새 버전 v${v}이 나왔어요. ${UPDATE_HOW}`, { seconds: 12 });
  }
  const bell = reportBell(() => ctx);   // ctx·hub는 나중에 생긴다 → main.js가 hub를 만든 뒤 ctx.reportBell.attach(hub)
  const head = h(
    "header",
    { class: "rb-head" },
    h(
      "button",
      { type: "button", class: "rb-brand", title: "홈으로", "aria-label": "Dusk Atelier 홈으로", onClick: () => go("home") },
      runeLogo(),   // 마스코트 루네 로고(1.8.3)
      h("span", null, h("b", null, "Dusk Atelier"))
    ),
    h("div", { class: "rb-spacer" }),
    bell.el,
    updBtn,
    btn("가져오기", { icon: "upload", labelClass: "lbl", onClick: () => legacy.open(), id: "rb-import" }),
    iconBtn("palette", "플러그인 꾸미기", { onClick: () => go("look"), id: "rb-look" }),
    iconBtn("sliders", "빠른 설정", { onClick: () => ctx.openQuick(), id: "rb-quick" }),
    iconBtn("cog", "설정", { onClick: () => go("settings2"), id: "rb-settings" }),   // 12-20: 설정은 새 설정 화면(옛 화면은 아직 옮기지 않은 칸의 '옛 자리'로)
    iconBtn("x", "닫기", { onClick: () => close(), id: "rb-close" })
  );
  // 메뉴: 왼쪽(left) · 위쪽(top) · 모바일 아래 탭. 어떤 걸 보일지는 win 클래스(rb-lay-*)가 정한다
  const nav = h("nav", { class: "rb-nav", "aria-label": "탭" });
  const topnav = h("nav", { class: "rb-topnav", "aria-label": "탭" });
  const tabbar = h("nav", { class: "rb-tabbar", "aria-label": "탭" });
  const navLinks = /* @__PURE__ */ new Map(), topLinks = /* @__PURE__ */ new Map(), barLinks = /* @__PURE__ */ new Map();
  const mkLink = (t, size, withCount) => h("a", { href: "#", dataset: { tab: t.id }, onClick: (e) => {
    e.preventDefault();
    go(t.id);
  } }, icon(t.icon, size), withCount ? h("span", null, t.label) : t.label, withCount ? h("small") : null);
  // 사이드바·위쪽 바는 기억 → 관리 → 작업실 섹션별로 나눈다.
  // 2.2.0 사이드바: 섹션 제목을 눌러 접고 펴기(지금 섹션은 늘 펼침) · 섹션 색 · 아이콘만 보이는 레일(올리면 펼침, 핀으로 고정)
  let currentSection = null, navGroup = null;
  const navSecs = /* @__PURE__ */ new Map();
  let navTabSeen = null;   // 마지막으로 그린 탭(탭이 바뀔 때만 손으로 펼친 섹션을 닫음)
  const navOpen = new Set(Array.isArray(prefs.ui?.navOpen) ? prefs.ui.navOpen : []);
  const paintSecs = () => {
    const act = TABS.find((t) => t.id === state.tab)?.section;
    for (const [sec, { btn: b, group }] of navSecs) {
      const open = navOpen.has(sec) || sec === act;
      b.setAttribute("aria-expanded", open ? "true" : "false");
      b.classList.toggle("here", sec === act);
      group.classList.toggle("open", open);
      b.hidden = !TABS.some((t) => t.section === sec && !t.mobileOnly && !tabHidden(t, prefs.ui) && (!t.dev || prefs.ui?.devMode));
    }
  };
  const toggleSec = (sec) => {
    if (navOpen.has(sec)) navOpen.delete(sec); else navOpen.add(sec);
    paintSecs();
    prefs.saveUi?.({ navOpen: [...navOpen] })?.catch?.(() => {});
  };
  const homeT = TABS.find((t) => t.id === "home");
  const SEC_ICON = { memory: "brain", manage: "module", work: "tools" };
  for (const t of TABS) {
    if (t.mobileOnly) continue;
    if (t.section && t.section !== currentSection) {
      currentSection = t.section;
      const sec = currentSection;
      const b = h("button", { type: "button", class: `rb-nav-sec sec-${sec}`, dataset: { section: sec }, "aria-expanded": "false", title: SECTION_NAMES[sec], onClick: () => toggleSec(sec) },
        h("span", { class: "ci" }, icon(SEC_ICON[sec] ?? "tools", 16)), h("span", { class: "t" }, SECTION_NAMES[sec]), h("span", { class: "chev", "aria-hidden": "true" }, icon("chevron", 14)));
      navGroup = h("div", { class: `rb-nav-group sec-${sec}`, role: "group", "aria-label": SECTION_NAMES[sec] });
      navSecs.set(sec, { btn: b, group: navGroup });
      nav.append(b, navGroup);
      topnav.appendChild(h("span", { class: "rb-topsep", "aria-hidden": "true" }));
    }
    const a = mkLink(t, 18, true);
    navLinks.set(t.id, a);
    if (t === homeT) a.classList.add("rb-nav-home");
    (t.section && navGroup ? navGroup : nav).appendChild(a);
    const c = mkLink(t, 16, false);
    c.appendChild(h("small"));
    topLinks.set(t.id, c);
    topnav.appendChild(c);
  }
  // 메뉴 위치 바꾸기: 사이드바 맨 아래 · 위쪽 바 오른쪽의 `◧ 왼쪽 | ⬒ 위쪽` 분할 버튼 (설정 → 화면 → 메뉴 위치와 같은 값)
  const layoutSeg = () => {
    const seg = h("div", { class: "rb-layseg", role: "group", "aria-label": "메뉴 위치" });
    for (const [v, text, ic] of [["left", "왼쪽", "◧"], ["top", "위쪽", "⬒"]]) {
      seg.appendChild(h("button", { type: "button", dataset: { v }, "aria-pressed": "false", title: `메뉴를 ${text}에`, onClick: () => setLayout(v) }, h("span", { "aria-hidden": "true" }, ic), text));
    }
    return seg;
  };
  // 2.2.0 위쪽 메뉴: 홈 + 섹션 알약 3개(섹션 색) → 섹션 메뉴는 그 아래 칩 줄(moreNav). 탭별 링크는 DOM에 남기되 숨김.
  // 메뉴 위치 분할 버튼은 오른쪽 ⋯ 메뉴 안(글래스에서 글자와 겹치던 것 없앰)
  const topSecs = h("div", { class: "rb-topsecs" });
  const topHome = topLinks.get("home");
  if (topHome) topSecs.append(topHome);
  for (const section of SECTION_IDS) {
    const first = TABS.find((t) => t.section === section && t.mobileOnly) ?? TABS.find((t) => t.section === section);
    const a = h("a", { href: "#", class: `rb-topsec sec-${section}`, dataset: { section }, onClick: (e) => { e.preventDefault(); go(first.id); } },
      h("span", { class: "ci" }, icon(SEC_ICON[section] ?? "tools", 14)), SECTION_NAMES[section]);
    topLinks.set(`section:${section}`, a);
    topSecs.append(a);
  }
  const topMenu = h("div", { class: "rb-nav-menu rb-top-menu", role: "menu", hidden: true },
    h("div", { class: "rb-nav-menu-lab" }, "메뉴 위치"), layoutSeg(),
    h("button", { type: "button", role: "menuitem", onClick: () => { topMenu.hidden = true; openChangelog(ctx, CHANGELOG.slice(0, 4), "변경 기록"); } }, icon("history", 14), `v${version} · 변경 기록`),
    h("div", { class: "rb-nav-menu-tip" }, "파일을 창 어디에 끌어다 놓아도 바로 가져와요"));
  const topMore = h("button", { type: "button", class: "rb-nav-more rb-top-more", title: "메뉴 설정", "aria-label": "메뉴 설정", "aria-haspopup": "menu", onClick: (e) => { e.stopPropagation(); topMenu.hidden = !topMenu.hidden; } }, "⋯");
  topnav.prepend(topSecs);
  topnav.append(h("div", { class: "rb-top-tools" }, topMore, topMenu));
  win.addEventListener("click", (e) => { if (!e.target.closest?.(".rb-top-tools")) topMenu.hidden = true; });
  // 모바일 아래 탭바: 홈 + 기억 · 관리 · 작업실
  for (const id of BASE_IDS.filter((id) => id === "home")) {
    const t = TABS.find((x) => x.id === id);
    const b = h("a", { href: "#", class: "sec-home", dataset: { tab: t.id }, onClick: (e) => { e.preventDefault(); go(t.id); } }, h("span", { class: "ci" }, icon(t.icon, 18)), t.label);
    barLinks.set(id, b);
    tabbar.appendChild(b);
  }
  for (const section of SECTION_IDS) {
    const first = TABS.find((t) => t.section === section && t.mobileOnly) ?? TABS.find((t) => t.section === section);
    const b = h("a", { href: "#", dataset: { section }, onClick: (e) => {
      e.preventDefault();
      go(first.id);
    } }, h("span", { class: "ci" }, icon(SEC_ICON[section] ?? first.icon, 18)), SECTION_NAMES[section]);
    b.classList.add(`sec-${section}`);
    tabbar.appendChild(b);
    barLinks.set(`section:${section}`, b);
  }
  const navFoot = h("div", { class: "rb-nav-foot" });
  nav.appendChild(navFoot);
  // 레일: 기본은 아이콘만(올리거나 포커스하면 펼침). 핀을 누르면 늘 펼침(prefs.ui.navPinned)
  const navWrap = h("div", { class: "rb-navwrap" });
  const paintPin = () => win.classList.toggle("rb-nav-pinned", prefs.ui?.navPinned === true);
  let navMenuOpen = false;
  // 레일: 마우스를 떼면 접히므로 ⋯ 메뉴도 닫는다. 키보드(Tab)로 들어오면 펼치고, 나가면 접는다
  nav.addEventListener("mouseleave", () => { shutNavMenu?.(); nav.classList.remove("rb-nav-kbd"); });
  nav.addEventListener("keyup", (e) => { if (e.key === "Tab") nav.classList.add("rb-nav-kbd"); });
  nav.addEventListener("focusout", (e) => { if (!nav.contains(e.relatedTarget)) nav.classList.remove("rb-nav-kbd"); });
  nav.addEventListener("pointerdown", () => nav.classList.remove("rb-nav-kbd"));
  // ⋯ 메뉴 밖을 누르거나 Esc면 닫는다
  const shutNavMenu = () => { if (!navMenuOpen) return; navMenuOpen = false; navFoot.querySelector(".rb-nav-menu")?.setAttribute("hidden", ""); navFoot.querySelector(".rb-nav-more")?.setAttribute("aria-expanded", "false"); };
  win.addEventListener("click", (e) => { if (!e.target.closest?.(".rb-nav-foot")) shutNavMenu(); });
  win.addEventListener("keydown", (e) => { if (e.key === "Escape" && win.querySelector(".rb-top-menu:not([hidden])")) { e.stopPropagation(); win.querySelector(".rb-top-menu").hidden = true; win.querySelector(".rb-top-more")?.focus(); return; } if (e.key === "Escape" && navMenuOpen) { e.stopPropagation(); shutNavMenu(); navFoot.querySelector(".rb-nav-more")?.focus(); } });
  const moreHost = h("div", { class: "rb-morehost" });
  const main = h("section", { class: "rb-main", "aria-live": "polite", "data-keep-scroll": "" });
  const detail3 = h("aside", { class: "rb-detail rb-scroll", "aria-label": "상세" });
  const sheetBack = h("div", { class: "rb-sheet-back", onClick: () => ctx.closeSheet() });
  // 탭마다 맨 위 줄: 홈 › 탭(눌러서 다른 탭으로) · 한 줄 설명 · 검색 · 도움말
  const crumb = h("div", { class: "rb-crumb", "aria-label": "현재 위치" });
  const phDesc = h("div", { class: "rb-ph-desc" });
  const helpBtn = iconBtn("help", "이 화면 설명", { boxed: true, id: "rb-help-btn", onClick: () => toggleHelp() });
  // 목록 검색이 있는 탭에서도 기능 찾기는 ? 옆 단추로(누르면 홈의 기능 찾기 칸)
  const findBtn = iconBtn("sparkle", "기능 찾기", { boxed: true, id: "rb-find-btn", onClick: () => crail.open("find") });   // 12-20: 메뉴의 찾기 판
  // 검색 칸 하나를 홈(가운데 '기능 찾기')과 다른 탭(오른쪽 위 ? 옆)이 함께 쓴다 — 옮겨 붙일 때 입력 중이면 포커스·커서 유지
  const searchLabel = h("label", { class: "rb-search" }, icon("search", 16), searchInput, h("span", { class: "rb-kbd", "aria-hidden": "true" }, "/"));
  const phTools = h("div", { class: "rb-ph-tools" }, searchLabel, findBtn, helpBtn);
  const placeSearch = (parent, before = null) => {
    if (!parent || searchLabel.parentNode === parent || !parent.isConnected) return;   // 늦게 끝난 낡은 화면(붙지 않은 자리)이 칸을 가져가지 못하게
    // 다시 그리기로 칸이 잠깐 빠졌다 돌아오면 포커스가 사라지므로, 방금(1.5초 안) 적고 있었으면 다시 포커스
    const had = doc.activeElement === searchInput || Date.now() - lastTyped < 1500;
    const a = searchInput.selectionStart ?? searchInput.value.length, b = searchInput.selectionEnd ?? a;
    parent.insertBefore(searchLabel, before);
    // 신고 #96: type=search 칸은 브라우저에 따라 selectionStart가 0으로 읽혀, 다시 포커스하면 커서가 맨 앞으로 가서 다음 글자가 앞에 붙었다('장기' → '기장', 'ㅇㅈㅏ').
    //   검색어는 끝에 이어 쓰는 게 보통이라, 읽은 위치가 믿을 만하지 않으면(0인데 글이 있음) 끝에 둔다
    if (had) { searchInput.focus(); const n = searchInput.value.length, ok = !(a === 0 && b === 0 && n > 0); try { searchInput.setSelectionRange(ok ? a : n, ok ? b : n); } catch { /* type=search 일부 브라우저 */ } }
  };
  const pagehead = h(
    "div",
    { class: "rb-pagehead" },
    h("div", { class: "rb-ph-text" }, crumb, phDesc),
    phTools
  );
  const col = h("div", { class: "rb-col" }, moreHost, pagehead, main);
  navWrap.append(nav);
  // 12-20 사이드바 C안: 아이콘 줄(PC)·아래 탭(폰)·가운데 세부 판. 옛 메뉴 DOM은 남기고 CSS로 숨긴다(crail.js)
  const crail = createCRail({ getCtx: () => ctx, go: (id) => go(id), prefs, state });
  // 12-23 '달' 디자인: 새 메뉴와 머리(moon/). 이전 화면을 고르면 CSS가 숨긴다
  const moon = createMoonNav({ go: (id, sub) => go(id, sub), prefs, state, crail });
  pagehead.prepend(moon.heroEl); head.querySelector(".rb-brand").after(moon.fold);
  const shutOn = (el, y = el.scrollTop) => { const on = win.classList.contains("rb-mshut"); if (!on && y > 36 && el.scrollHeight - el.clientHeight > 220 && el.clientWidth > main.clientWidth * .7) win.classList.add("rb-mshut"); else if (on && y < 4) win.classList.remove("rb-mshut"); };   // 내려 읽으면 머리를 접는다(짧은 화면은 접었다 폈다 하지 않게)
  const shut = (e) => { const el = e.target; if (win.classList.contains("rb-moon") && main.contains(el) && !el.closest?.("[data-noshut]")) shutOn(el); };
  main.addEventListener("scroll", shut, { capture: true, passive: true });
  let absT = 0; new MutationObserver(() => { if (absT || !win.classList.contains("rb-moon")) return; absT = 1; queueMicrotask(() => { absT = 0; moon.absorb(main); }); }).observe(main, { childList: true, subtree: true });
  const body = h("div", { class: "rb-body" }, crail.rail, moon.side, navWrap, col, sheetBack, detail3);
  let wasLoading = false;
  new MutationObserver(() => {
    const now = !!main.querySelector(":scope > .rb-loading");
    if (wasLoading && !now) for (const el of main.children) motion(el, [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 240 });
    wasLoading = now;
  }).observe(main, { childList: true });
  win.append(head, topnav, body, tabbar, crail.bar, moon.bar, crail.panel);
  // 새 화면(moonui/): 창 안을 통째로 그리고, 아직 옮기지 않은 화면은 body를 종이 안에 담는다. 이전 화면을 고르면 비켜난다
  const dk = createMoonHost({ win, body, state, prefs, go: (t, s) => go(t, s), close: () => close(), getCtx: () => ctx, moved: (t) => { if (state.tab === t) return; stashPane(); renderToken++; state.tab = t; state.sub = null; noteVisit(); replace(main); } });
  installScrollGuard(win, main);   // 다시 그리기·불러오기 때 스크롤이 맨 위로 튀지 않게
  setAddonCheck((id) => !!ctx.ext.get("svc", id));   // 애드온 탭은 그 애드온이 켜졌을 때만
  // ? 버튼: 팝업 대신 처음 둘러보기와 같은 하이라이트 방식으로 지금 화면을 짚어 준다(ui/screentours.js)
  function toggleHelp() { runScreenTour(ctx).catch(() => {}); }
  const sep = () => h("span", { class: "sep", "aria-hidden": "true" }, icon("chevron", 14));
  const OWN_HEAD = new Set(["memory-home", "manage-home", "work-home", "settings2"]);
  function paintHead() {
    const t = TABS.find((x) => x.id === state.tab) ?? TABS[0];
    const sl = subLabel(state.tab, state.sub);
    const inMore = !!t.section;
    replace(
      crumb,
      h("button", { type: "button", title: "홈으로", onClick: () => go("home") }, icon("home", 14), "홈"),
      sep(),
      // 더보기 하위 화면은 `더보기 › 화면이름` 경로로 보인다
      ...inMore ? [h("button", { type: "button", id: "rb-crumb-more", onClick: () => go(TABS.find((x) => x.section === t.section)?.id ?? "home") }, SECTION_NAMES[t.section]), sep()] : [],
      h("button", { type: "button", class: sl ? "" : "cur", "aria-haspopup": "menu", id: "rb-tabmenu", onClick: (e) => {
        const dev = !!prefs.ui?.devMode;
        const list = TABS.filter((x) => x.id !== "home" && !tabHidden(x, prefs.ui) && (!x.dev || dev)), out = [];
        // 2.5.7: '개요'가 이름 구분 없이 세 번 나오던 것 → 묶음 이름을 붙이고 묶음 사이에 줄을 긋는다
        for (const [i, x] of list.entries()) { if (i && x.section !== list[i - 1].section) out.push("sep"); out.push({ icon: x.icon, label: x.label === "개요" ? `${SECTION_NAMES[x.section]} 개요` : x.label, onClick: () => go(x.id) }); }
        openMenu(win, e.currentTarget, out);
      } }, t.label, icon("down", 14)),
      ...sl ? [sep(), h("button", { type: "button", class: "cur", onClick: () => go(state.tab) }, sl)] : []
    );
    phDesc.hidden = false;
    const secHome = t.section ? `${t.section}-home` : "home", hub = t.id === secHome;
    moon.base({ title: sl || (hub && t.section ? SECTION_NAMES[t.section] : t.label), sub: sl ? "" : t.desc, phase: { home: 0.75, memory: 0.75, manage: 0.5, work: 0.25 }[t.section ?? "home"],
      back: sl ? { label: t.label, run: () => go(state.tab) } : t.section && !hub && t.id !== "settings2" ? { label: SECTION_NAMES[t.section], run: () => go(secHome) } : null });
    dk.base(moon.heroEl.__base ?? {});
    phDesc.textContent = OWN_HEAD.has(t.id) || sl || (WHEN[t.id] && t.id !== "memory") ? "" : t.desc;   // '이럴 때' 줄이 있는 화면도(같은 말을 두 번 읽지 않게). 2.5.7: 화면 안에 큰 제목과 한 줄이 따로 있으면 위에서 또 말하지 않는다
  }
  let dragDepth = 0, dropEl = null;
  const hasFiles = (e) => [...e.dataTransfer?.types ?? []].includes("Files");
  win.addEventListener("dragenter", (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth++;
    if (!dropEl) {
      dropEl = h("div", { class: "rb-drop" }, h("div", null, icon("upload", 20), "놓으면 종류와 대상을 알아서 찾아요 (.rbupatch 패치도 가능)"));
      win.appendChild(dropEl);
    }
  });
  win.addEventListener("dragover", (e) => {
    if (hasFiles(e)) e.preventDefault();
  });
  win.addEventListener("dragleave", () => {
    if (--dragDepth <= 0) {
      dragDepth = 0;
      dropEl?.remove();
      dropEl = null;
    }
  });
  const runPatches = (patches) => (async () => { for (const f of patches) await applyDroppedPatch(ctx, f).catch((e) => ctx.toast(e?.message ?? String(e), { error: true })); })();
  legacy.setPatchSink?.(runPatches);   // 가져오기 창에 놓은 .rbupatch도 같은 자동 적용으로
  win.addEventListener("drop", (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth = 0;
    dropEl?.remove();
    dropEl = null;
    const files = [...e.dataTransfer.files ?? []];
    const patches = files.filter((f) => /\.rbupatch$/i.test(f.name ?? ""));
    const rest = files.filter((f) => !patches.includes(f));
    if (rest.length) legacy.startWithFiles(rest);
    // 패치 파일은 이름이 같은 캐릭터·모듈을 찾아 하나씩 적용한다
    if (patches.length) runPatches(patches);
  });
  doc.addEventListener("keydown", (e) => {
    if (root.hidden || !mainOpen) return;
    if (e.key === "Escape" && !e.duskKitEsc && !win.querySelector(".rb-modal, .rb-menu, .rb-full, .rb-lightbox") && dk.esc()) return;
    if (e.key === "/" && isMoon(prefs.ui?.theme) && !/^(INPUT|TEXTAREA|SELECT)$/.test(doc.activeElement?.tagName ?? "") && !doc.activeElement?.isContentEditable) { e.preventDefault(); dk.find(); return; }
    if (e.key === "Escape" && !e.duskKitEsc && !win.querySelector(".rb-modal, .rb-menu, .rb-full, .rb-lightbox")) {   // duskKitEsc: 새 화면 팝업이 먹은 Esc
      if (detail3.classList.contains("open")) ctx.closeSheet();
      else close();
    } else if (e.key === "Escape" && !e.duskKitEsc && !win.querySelector(".rb-menu, .rb-lightbox")) {
      // 2.5.7: 직접 만든 창(편집기 CBS 사전·검증 결과·에셋 일괄 교체 등)은 Esc가 없었다 → 맨 위 창의 닫기·취소를 누른 것과 같게
      const top = [...win.querySelectorAll(":scope > .rb-modal")].at(-1);
      [...(top?.querySelectorAll("button") ?? [])].filter((b) => !b.disabled && /^(닫기|취소)$/.test(b.textContent.trim())).at(-1)?.click();
    }
    if (e.key === "/" && doc.activeElement?.tagName !== "INPUT" && doc.activeElement?.tagName !== "TEXTAREA") {
      e.preventDefault();
      if (state.findMode) crail.open("find"); else searchInput.focus();   // 목록 화면은 그 목록 검색, 나머지는 찾기 판
    }
  });
  function applyTheme() {
    const theme = prefs.ui?.theme;
    state.mode = resolveMode(theme ?? { mode: "auto" }, state.risuScheme);
    // 2.2.0 글래스 화면: 고른 글래스 테마의 바탕·강조로 토큰을 계산(밝은·어두운 모드 모두). 고대비에선 예전 모양
    // 12-20: 새 홈과 같은 라이트·다크 판 + 포인트 색 하나. 예전 글래스·묶음·모양 값은 저장만 남고 화면엔 안 쓴다(effectiveTheme)
    const th0 = effectiveTheme(theme, state.mode);
    const glassOn = th0.skin === "glass" && th0.contrast !== "high";
    const { vars, scheme } = themeVars(glassOn ? glassThemeInput(th0, state.mode) : th0, state.mode);
    const moonOn = isMoon(theme);
    if (moonOn) Object.assign(vars, moonRb(theme, state.mode));
    for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
    win.classList.toggle("rb-moon", moonOn); dk.set(moonOn, tabbar); dk.look(); toneFrom(prefs.ui); if (prefs.ui) ctx.fab?.setStyle?.(moonOn ? "moon" : "bar").then(() => ctx.fab.repaint()).catch(() => {});   // 채팅에 붙는 상자도 같은 색으로
    // 창 투명도: 창 바탕(--rb-win)만 비치게. 글래스 화면의 바탕(--rb-gbg)도 이 값을 따른다
    { const a = th0.winAlpha ?? 0; if (a > 0 && vars["--rb-win"]) root.style.setProperty("--rb-win", `color-mix(in srgb, ${vars["--rb-win"]} ${100 - a}%, transparent)`); if (a > 0 && vars["--rb-backdrop"]) root.style.setProperty("--rb-backdrop", `color-mix(in srgb, ${vars["--rb-backdrop"]} ${100 - a}%, transparent)`); win.classList.toggle("rb-see", a > 0); }
    for (const [k, v] of Object.entries(glassExtraVars(glassOn ? th0 : { gtheme: "mine" }, scheme))) { if (v) root.style.setProperty(k, v); else root.style.removeProperty(k); }
    doc.documentElement.style.colorScheme = state.risuScheme;
    win.style.colorScheme = scheme;
    win.dataset.scheme = scheme;
    const th = th0;
    state.layout = th.layout;
    for (const c of [...win.classList]) if (c.startsWith("rb-lay-") || c.startsWith("rb-den-")) win.classList.remove(c);
    win.classList.add(`rb-lay-${th.layout}`, `rb-den-${th.density}`);
    win.classList.toggle("rb-hc", th.contrast === "high");
    win.classList.toggle("rb-glass", th.glass === true && th.contrast !== "high");
    win.classList.toggle("rb-calm", th.motion === "reduce");
    // 2.2.0 글래스 화면: 어두운 모드·보통 대비에서만. 가벼운 화면은 설정 또는 PocketRisu·RisuBard(블러가 무거움)
    win.classList.toggle("rb-skin-glass", glassOn);
    win.classList.toggle("rb-glass-light", glassOn && scheme === "light");
    win.dataset.gtheme = glassOn ? th.gtheme : "";
    // 2.4.0 단색 배경: 배경만 바꾸고 글래스 변수는 그대로. 창 투명도도 따른다
    { const solid = glassOn && scheme !== "light" ? (GLASS_BACKS.find((g) => g[0] === th.gback)?.[2] ?? "") : "";
      win.dataset.gback = solid ? th.gback : "";
      const a = th.winAlpha ?? 0;
      if (solid) win.style.setProperty("--rb-gsolid", a > 0 ? `color-mix(in srgb, ${solid} ${100 - a}%, transparent)` : solid); else win.style.removeProperty("--rb-gsolid"); }
    win.classList.toggle("rb-lite", th.lite === true || /pocket|bard/i.test(globalThis.navigator?.userAgent ?? ""));
    paintLay();
  }
  // 메뉴 위치 분할 버튼(사이드바·위쪽 바)의 눌림 표시
  function paintLay() {
    for (const b of win.querySelectorAll(".rb-layseg button")) b.setAttribute("aria-pressed", b.dataset.v === state.layout ? "true" : "false");
  }
  async function setLayout(v) {
    const th = normalizeTheme({ ...prefs.ui?.theme, layout: v });
    prefs.ui.theme = th;
    applyTheme();
    try {
      await prefs.saveUi({ theme: th });
    } catch (e) {
      ctx.toast(`저장하지 못했어요: ${e?.message ?? e}`, { error: true });
    }
  }
  function go(tab, sub = null) {
    // 12-22: 애드온을 안 받은 화면이면 '준비 중' 막다른 화면 대신 받을지 묻고, 받으면 바로 연다
    if (ctx.addons && tabMissing(TABS.find((t) => t.id === tab) ?? {}, prefs.ui)) { openTab(ctx, tab, () => go(tab, sub)); return; }
    if (tab !== "home") state.findFrom = null;   // 기능 찾기에서 고른 곳으로 가거나 다른 데로 옮기면 ‘원래 탭으로’는 잊는다
    if (tab !== state.tab || sub !== state.sub) win.__scrollGuard?.markNav();   // 화면 이동만 맨 위에서 시작(다시 그리기는 위치 유지)
    if (tab === "tools" && sub === "personabuilder") { tab = "personabuilder"; sub = null; }
    // 기록은 설정 탭 안으로 옮겼다 (1.6.1, 그전엔 도구). 예전 go("history")·go("tools","history") 호출도 그대로 동작
    if (tab === "history" || tab === "tools" && sub === "history") {
      tab = "settings";
      sub = "history";
    }
    // 1.5.0: 프리셋은 도구 안으로, 색·업데이트 설정·설정 정리는 설정 탭으로
    if (tab === "presets") {
      tab = "tools";
      sub = "presets";
    }
    if (tab === "tools" && ["settings", "updset", "cleanup"].includes(sub)) {
      tab = "settings";
      sub = sub === "settings" ? "theme" : sub;
    }
    // 1.7.0: 테마 빌더·스튜디오는 도구 → 채팅 테마 빌더로 옮겼다 (예전 settings 호출도 그대로 동작)
    if (tab === "settings" && ["chattheme", "themebuilder", "themestudio"].includes(sub)) tab = "tools";
    // 12-20 6단계: 옛 설정 화면은 새 설정으로 갈아끼웠다. 하위 화면(기록·업데이트 설정·정리·꾸미기·프롬프트)은 그대로 옛 탭에서 연다
    if (tab === "settings" && !sub) tab = "settings2";
    const leaving = tab !== state.tab || sub !== state.sub;
    if (leaving) stashPane();
    if (tab !== state.tab || (sub === "history") !== (state.sub === "history") || (tab === "home" && state.search)) {   // 홈 기능 찾기에서 홈 안 기능(애드온)으로 갈 때도 검색을 비운다
      state.search = state.searchNext ?? "";   // 2.2.0: 관리 개요 통합 검색 결과는 검색어를 들고 넘어간다
      if (searchInput.value !== state.search) searchInput.value = state.search;
    }
    state.searchNext = null;
    if (tab === "characters" && Date.now() - (state.charsAt ?? 0) > 3e4) state.charsBg = true;
    if (tab === "characters") state.charOrderStale = true;
    if (tab === "provider" && !prefs.ui?.experimental) {
      tab = "work-home";
      sub = null;
    }
    if (tab === "dev" && !prefs.ui?.devMode) {
      tab = "tools";
      sub = null;
    }
    const changed = tab !== state.tab || sub !== state.sub;
    state.tab = tab;
    state.sub = sub;
    ctx.closeSheet();
    render({ reuse: changed });
    if (changed) fadeUp(main, { duration: 260 });
    // 12-21 새 UI: 탭을 막 연 뒤 잠깐만 목록 줄·카드가 차례로 들어온다(그 뒤 다시 그리기는 그대로 — 스위치 하나 눌렀다고 다시 들어오지 않게)
    if (changed) { main.setAttribute("data-r2-enter", ""); clearTimeout(main.__r2e); main.__r2e = setTimeout(() => main.removeAttribute("data-r2-enter"), 1500); }
  }
  // 1.6.3: 한 번 그린 탭은 DOM을 보존했다가 돌아오면 그대로 붙인다 (재렌더 생략)
  const paneCache = new Map();
  const CACHEABLE = /* @__PURE__ */ new Set(["plugins", "tools", "settings"]);
  const paneKey = () => `${state.tab}|${state.sub ?? ""}`;
  let paneReady = false;
  function stashPane() {
    if (!paneReady || !CACHEABLE.has(state.tab) || state.search) return;
    if (state.tab === "tools" && ["chattheme", "themebuilder", "themestudio"].includes(state.sub) || state.tab === "settings" && state.sub === "prompts") return; // 목록이 바뀌므로 다시 그린다
    paneCache.set(paneKey(), { nodes: [...main.childNodes], at: Date.now() });
  }
  function dropPanes() {
    paneCache.clear();
  }
  function refreshTabs() {
    const on = !!prefs.ui?.devMode;
    for (const links of [navLinks, topLinks]) {
      const a = links.get("dev");
      if (a) a.hidden = !on;
    }
    for (const t of TABS) for (const links of [navLinks, topLinks]) { const a = links.get(t.id); if (a && (t.exp || t.hideWhenExp || t.addon || t.retired)) a.hidden = tabHidden(t, prefs.ui); }
    // 모바일 아래 탭바: 보일 탭이 하나도 없는 묶음(예: 관리 애드온·ProtLink+가 다 없을 때 '관리')은 숨긴다
    for (const section of SECTION_IDS) { const live = TABS.some((t) => t.section === section && !t.mobileOnly && !tabHidden(t, prefs.ui) && (!t.dev || prefs.ui?.devMode)); const tb = topLinks.get(`section:${section}`); if (tb) tb.hidden = !live; }
    for (const section of SECTION_IDS) { const b = barLinks.get(`section:${section}`); if (b) b.hidden = !TABS.some((t) => t.section === section && !t.mobileOnly && !tabHidden(t, prefs.ui) && (!t.dev || prefs.ui?.devMode)); }
    paintSecs();   // 애드온이 늦게 켜져도 섹션 제목(관리 등)이 바로 보이게
    if (state.tab === "provider" && !prefs.ui?.experimental) go("tools");
    win.classList.toggle("rb-has-dev", on);
    if (!on && state.tab === "dev") go("tools");
  }
  const MORE = new Set(TABS.filter((t) => t.section).map((t) => t.id));
  // 화면 모드(간단/고급) 바꾸기: 고급 영역·개발자 모드가 바로 따라 바뀐다
  async function setUiMode(mode) {
    try {
      await prefs.setUiMode(mode);
    } catch (e) {
      return ctx.toast(`저장하지 못했어요: ${e?.message ?? e}`, { error: true });
    }
    ctx.toast(mode === "advanced" ? "고급 모드로 바꿨어요. 설정에서 언제든 되돌릴 수 있어요." : "간단 모드로 바꿨어요.");
    dropPanes();
    render();
  }
  let renderToken = 0;
  // 기능 맛보기용: 가 본 화면(탭, 장기 기억은 'memory:페이지')을 모아 둔다. 잠깐 뒤 한 번에 저장.
  function noteVisit() {
    const key = state.tab === "memory" ? `memory:${state.mem?.page || "home"}` : state.tab;
    if (prefs.ui && TABS.find((t) => t.id === state.tab)?.section === "work") { prefs.noteUi({ recentTabs: pushRecent(prefs.ui.recentTabs, state.tab) }); }
    const have = prefs.ui?.visited ?? [];
    if (!key || have.includes(key)) return;
    if (prefs.ui) prefs.noteUi({ visited: [...have, key].slice(-60) });
  }
  function render({ reuse = false, same = false } = {}) {
    const token = ++renderToken;   // 낡은 화면의 늦은 그리기를 막는 번호표(staleguard.js)
    noteVisit();
    try { ctx.ext?.beginRender(); } catch { /* ctx 만들기 전 */ }   // 이 화면이 읽는 애드온 자리만 다시 그리기 대상
    refreshTabs();
    if (!reuse) dropPanes();
    if (MORE.has(state.tab)) state.lastMore = state.tab;
    win.classList.toggle("rb-in-more", MORE.has(state.tab));
    // 개요 화면(기억·관리·작업실)에서는 위 칩 줄을 숨긴다: 목록이 같은 이동을 이미 보여 준다(목업 1)
    win.classList.toggle("rb-on-hub", String(state.tab).endsWith("-home"));
    const activeSection = TABS.find((t) => t.id === state.tab)?.section;
    win.dataset.sec = activeSection ?? "home";   // 섹션 색(칩 줄·탭바)
    // 다른 탭으로 옮기면 사이드바는 그 탭이 든 섹션만 펼친다(손으로 펼쳐 둔 다른 섹션은 닫음, 홈이면 모두 닫힘)
    if (state.tab !== navTabSeen) { navTabSeen = state.tab; if (navOpen.size) { navOpen.clear(); prefs.saveUi?.({ navOpen: [] })?.catch?.(() => {}); } }
    replace(moreHost, moreNav(TABS.filter((t) => t.section === activeSection && !tabHidden(t, prefs.ui) && (!t.dev || prefs.ui?.devMode)), state.tab, (id) => go(id)));
    for (const links of [navLinks, topLinks, barLinks]) for (const [id, a] of links) {
      const activeTab = TABS.find((t) => t.id === state.tab);
      const on = id === state.tab || id.startsWith("section:") && activeTab?.section === id.slice("section:".length);
      if (on) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    }
    crail.paint(); moon.paint(); win.classList.remove("rb-mshut");
    // 아래 칸: 한 줄(끌어다 놓기 · 버전) + ⋯ 메뉴(메뉴 위치·변경 기록·늘 펼침)
    const closeMenu = shutNavMenu;
    const menu = h("div", { class: "rb-nav-menu", role: "menu", hidden: !navMenuOpen },
      h("div", { class: "rb-nav-menu-lab" }, "메뉴 위치"), layoutSeg(),
      h("button", { type: "button", role: "menuitem", id: "rb-nav-pin", onClick: () => { const v = prefs.ui?.navPinned !== true; if (prefs.ui) prefs.ui.navPinned = v; paintPin(); closeMenu(); prefs.saveUi?.({ navPinned: v })?.catch?.(() => {}); } }, icon("sliders", 14), prefs.ui?.navPinned ? "아이콘만 보이게 접기" : "메뉴 늘 펼쳐 두기"),
      h("button", { type: "button", role: "menuitem", onClick: () => { closeMenu(); openChangelog(ctx, CHANGELOG.slice(0, 4), "변경 기록"); } }, icon("history", 14), `v${version} · 변경 기록`),
      h("div", { class: "rb-nav-menu-tip" }, "파일을 창 어디에 끌어다 놓아도 바로 가져와요"));
    replace(
      navFoot,
      h("div", { class: "rb-nav-mini" },
        h("span", { class: "ci", "aria-hidden": "true" }, icon("upload", 14)),
        h("span", { class: "t", title: "파일을 창 어디에 끌어다 놓아도 바로 가져와요" }, `끌어다 놓기 · v${version}`),
        h("button", { type: "button", class: "rb-nav-more", title: "메뉴 설정", "aria-label": "메뉴 설정", "aria-haspopup": "menu", "aria-expanded": navMenuOpen ? "true" : "false", onClick: (e) => { e.stopPropagation(); navMenuOpen = !navMenuOpen; menu.hidden = !navMenuOpen; e.currentTarget.setAttribute("aria-expanded", navMenuOpen ? "true" : "false"); } }, "⋯")),
      menu
    );
    paintLay(); paintSecs(); paintPin();
    const inHist = state.tab === "settings" && state.sub === "history";
    const showSearch = inHist || ["modules", "plugins", "characters"].includes(state.tab);
    // 2.2.0 오른쪽 위 검색 칸: 목록 검색이 있는 탭은 그 검색, 나머지 탭(홈 포함)은 '기능 찾기'(적으면 홈의 기능 찾기 목록으로)
    searchInput.placeholder = inHist ? "기록에서 이름 찾기" : showSearch ? SEARCH[state.tab] ?? "검색" : "기능 찾기 (예: 테마, 생리, API)";
    searchInput.setAttribute("aria-label", showSearch ? "검색" : "기능 찾기");
    state.findMode = !showSearch;
    win.classList.toggle("rb-nosearch", !showSearch);
    findBtn.hidden = !showSearch;
    if (state.tab !== "home") placeSearch(phTools, findBtn);   // 홈이 가운데로 가져갔던 칸을 되돌림
    win.classList.toggle("rb-is-home", state.tab === "home");
    paintHead();
    replace(detail3);
    detail3.hidden = true;
    if (dk.show(reuse && !same)) { replace(main); paneReady = false; return; }   // 새 화면이 다 그리는 탭
    main.setAttribute("data-view", String(paneKey()));   // 같은 화면 다시 그리기면 replace가 스크롤을 지킨다
    const hit = reuse ? paneCache.get(paneKey()) : null;
    if (hit) {
      paneCache.delete(paneKey());
      replace(main, ...hit.nodes);
      paneReady = true;
      return;
    }
    paneReady = false;
    const screen = { home: String(state.search ?? "").trim() ? renderHome : renderHome2, home1: renderHome, "memory-home": renderSectionHome, "manage-home": renderSectionHome, "work-home": renderSectionHome, aibot: renderAiBot,      cocoa: renderCocoaTab, look: renderSettings,   presets: renderPresets, tools: renderTools, settings: state.sub === "history" ? renderHistory : renderSettingsTab, dev: renderDev, settings2: renderSettings2, home2: renderHome2 }[state.tab] ?? ctx.ext.get("tab", state.tab) ?? renderPlaceholder;   // 애드온 탭(AI로 페르소나 만들기 등)
    // 장기기억을 쓰는 화면은 기억 시작이 끝난 뒤 그린다(새로고침 직후 먹통 방지). 최대 20초, 넘으면 그냥 그린다.
    const needsMem = ["memory-home"].includes(state.tab) || ctx.ext.get("needsMemory", state.tab);
    const waitMem = needsMem && ctx.memory?.isReady && !ctx.memory.isReady()
      ? (replace(main, h("div", { class: "rb-section" }, h("p", { class: "rb-muted", role: "status" }, "장기기억을 준비하는 중이에요…"))), Promise.race([ctx.memory.ready().catch(() => {}), new Promise((r) => setTimeout(r, 20000))]))
      : null;
    Promise.resolve(waitMem).then(() => token === renderToken ? screen(scopeCtx(ctx, main, () => token !== renderToken)) : null).then(() => {
      paneReady = true;
    }).catch((err) => {
      replace(main, h("div", { class: "rb-section" }, emptyState({ title: "화면을 열지 못했어요", mood: "sorry", text: String(err?.message ?? err) }), h("p", null, h("button", { type: "button", class: "rb-btn", onClick: () => render() }, "다시 시도"))));   // 1.8.3: 루네가 미안한 얼굴로
    });
  }
  async function open(opts) {
    api.invalidateDbCache?.({ soft: true, maxAge: 15000 });   // 리스 쪽에서 바뀐 것을 반영하되, 방금(15초 안) 읽은 건 남겨 통째 복사를 되풀이하지 않는다
    const prefsP = prefs.ui ? prefs.reloadMeta() : prefs.load();   // 신고 #11: 테마·설정을 같이 읽는다
    prefsP.catch(() => {});
    try {
      const cs = await api.getColorScheme();
      state.risuScheme = cs?.scheme?.type === "light" ? "light" : "dark";
    } catch {
      state.risuScheme = "dark";
    }
    await prefsP;
    // 첫 화면: 홈 카드 방식이면 홈, 메뉴(왼쪽·위쪽) 방식이면 모듈 (창을 연 뒤 다시 열 땐 보던 곳 그대로)
    if (!state.opened) {
      state.tab = "home";
      state.sub = null;
    }
    if (opts?.tab) { state.tab = opts.tab; state.sub = null; }
    // 기능 맛보기용: 연 횟수(창을 열 때마다 1)
    prefs.noteUi?.({ opens: (prefs.ui?.opens ?? 0) + 1 });
    state.modDirty = true;
    state.charOrderStale = true;
    if (state.chars) state.charsBg = true;
    dropPanes();
    svc.invalidate();
    applyTheme();
    mainOpen = true; win.style.visibility = ""; under(true);
    root.hidden = false;
    await api.showContainer("fullscreen");
    render();
    // 처음 둘러보기: 처음 설치한 사람, 그리고 둘러보기가 새로 바뀐 버전(TOUR_VER)으로 업데이트한 사람에게 한 번 띄운다
    // BardWiki 선택은 기억 탭에 들어갈 때 안내한다.
    // 1.8.3: 시작 안내가 먼저(이 버전을 처음 열 때 모두에게 한 번). 끝내면 처음 둘러보기는 본 것으로 친다.
    maybeOnboarding(ctx).catch(() => {}).then(() => maybeShowWhatsNew(ctx)).then((first) => first ? first : maybeShowAddonNotes(ctx).then(() => first)).then(() => maybeShowTour(ctx)).catch(() => {
    });
    checkWorkshopReturn(ctx).catch((e) => console.log("[Dusk Atelier] 봇빌더 결과 확인 실패", e?.message ?? e));
    checkUpdate().catch(() => {
    });
    if (ctx.cellar) checkCellarUpdate(api, ctx.cellar, { toast: (t) => ctx.toast(t, { seconds: 12 }) }).then((v) => { ctx.cellarNew = v; }).catch(() => {});
    checkTide();
    ctx.watcher?.check();
    motion(root, [{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: EASE_OUT });
    motion(win, [{ opacity: 0, transform: "translateY(18px) scale(.965)" }, { opacity: 1, transform: "none" }], { duration: 340 });
    state.opened = true;
    setTimeout(() => (win.querySelector(".rb-row") ?? searchInput).focus?.(), 50);
  }
  // 본창이 열려 있는가 / 본창 없이 띄운 임시 창 수(신고 #320-5). 떠 있는 버튼 막대는 창이 떠 있는 동안 창 아래로(#320-11)
  let mainOpen = false, temps = 0;
  const under = (v) => { try { globalThis.__duskFab?.under?.(v)?.catch?.(() => {}); } catch { /* 막대 없음 */ } };
  let closing = false;
  async function close() {
    if (legacy.busy || closing) return;
    closing = true;
    try {
      const out = motion(win, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(10px) scale(.975)" }], { duration: 150, fill: "forwards", easing: EASE_IN });
      motion(root, [{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: "forwards", easing: EASE_IN });
      // 애니메이션이 끝났다는 신호가 안 오는 환경(백그라운드 탭 등)에서도 창이 닫히도록 시간 제한을 둔다.
      if (out) await Promise.race([out.finished.catch(() => {}), new Promise((r) => setTimeout(r, 400))]);
      mainOpen = false;
      if (temps) win.style.visibility = "hidden"; else root.hidden = true;
      for (const a of [...win.getAnimations(), ...root.getAnimations()]) a.cancel();
    } finally { closing = false; }
    prefs.flushUi?.().catch?.(() => {});   // 닫기가 어차피 표시를 새로 하므로 통계 저장을 여기에 겹친다
    if (!temps) { under(false); await api.hideContainer(); }
    if (state.mem) { state.mem.bots = null; state.mem.oneBot = null; } state.chatCache = {};   // 12-22 튕김: 닫힌 창이 봇·채팅 사본을 붙잡지 않게(다시 열면 필요한 것만 읽는다)
    try { await ctx.onClosed?.(); } catch { /* 닫힌 뒤 알림은 실패해도 무시 */ }
  }
  let lastDetail = "";
  // 프로바이더 쓰기 도구의 확인창: Dusk 창이 닫혀 있어도(채팅 중) 확인창만 잠깐 띄운다. 띄울 수 없으면 허락하지 않은 것으로 본다.
  async function confirmAnywhere(opts) {
    try { return await dialogAnywhere((host) => confirmDialog(host, opts)); }
    catch { return false; }
  }
  // 2.2.73 Dusk 창을 열지 않고 리스 화면 위에 창 하나만(루네에게 묻기 등). Dusk 창이 열려 있으면 그 위에. fn(host) → 결과
  //   신고 #320-5: 임시 창이 떠 있는 동안 또 부르면 '창이 열려 있다'고 보고 안 보이는 본창에 그려 화면이 먹통이 됐다 → 본창 열림(mainOpen)과 임시 창 수(temps)를 따로 센다
  // 신고 #324-2: 본창을 한 번도 안 연 채 띄우면 색(테마)이 정해지지 않아 창 바탕이 비쳤다
  async function readyTheme() {
    if (!prefs.ui) await prefs.load();
    try { const cs = await api.getColorScheme(); state.risuScheme = cs?.scheme?.type === "light" ? "light" : "dark"; } catch { state.risuScheme ??= "dark"; }
    applyTheme();
  }
  async function dialogAnywhere(fn) {
    if (mainOpen && !root.hidden && !closing) return fn(win);   // 신고 #323-13: 닫히는 중인 본창에 그리면 숨겨진 채 답을 기다렸다
    if (root.hidden) await readyTheme().catch(() => {});
    temps++;
    win.style.visibility = "hidden"; root.hidden = false;
    try { under(true); await api.showContainer("fullscreen"); return await fn(root); }
    finally {
      temps--;
      if (!temps && !mainOpen) { root.hidden = true; win.style.visibility = ""; under(false); try { await api.hideContainer(); } catch { /* 이미 닫힘 */ } }
    }
  }
  let lookT = null;
  const ctx = {
    api,
    reportBell: bell,
    // 12-10 루네 점검 창(본체). 장기기억 화면·⚡ 상자·실패 기록·신고 창에서 연다
    openRuneDoctor: (o) => import('./screens/runedoctor.js').then((m) => m.openRuneDoctor(ctx, o)),
    confirmAnywhere,
    dialogAnywhere,
    // 홈이 검색 칸(기능 찾기)을 자기 자리에 붙인다
    mountSearch: (slot) => placeSearch(slot),
    // 12-20 애드온 화면 안 새 설정 모양: settingsPanel(host, { groups, only }) → 멈추는 함수. 애드온 칸은 addonOnly(애드온 id)로 고른다
    ui2: { settingsPanel: (host, o) => mountSettingsPanel(ctx, host, o), addonOnly: (id) => (d) => d.addonId === id, memIntro: (id, o) => memIntro(ctx, id, o), wikiPeople: 1 },   // 12-20 애드온 리뉴얼: 장기 기억 홈
    prefs,
    svc,
    assets,
    state,
    root,
    win,
    main,
    detail: detail3,
    version,
    legacy,
    onPersonaChanged,
    openEditor: (id) => openEditor(ctx, id),
    openAssets: (id) => openAssets(ctx, id),
    tabs: TABS,
    navLinks,
    go,
    updateInfo: () => updBtn.click(), newVersion: () => latest, heroBase: () => moon.heroEl.__base, openQuick: (open = true, tab) => isMoon(prefs.ui?.theme) ? dk.quick(open) : openQuickPanel(ctx, open, tab), hero: (o) => { moon.hero(o); dk.hero(o); }, moonui: dk, headScroll: (el) => shutOn(el), itemsOf: (sec) => crail.itemsOf(sec), pickItem: (it) => crail.pick(it),   // '달' 머리·묶음 화면 목록
    openMenu: (sec) => crail.open(sec),   // 홈 묶음 카드: 메뉴 판(안 받은 기능까지)
    refresh: () => render(),
    placer: createPlacer({ root: () => win, ctx: () => ctx, log: (m) => console.log(`[Dusk Atelier] ${m}`) }),   // 애드온이 코어 수정 없이 화면 어디든 부품을 넣는 자리(ui/placer.js)
    ext: createExt((keys) => { if (keys.every((k) => k.startsWith("tab|") || k.startsWith("svc|"))) { refreshTabs(); if (MORE.has(state.tab)) render({ reuse: true, same: true }); } else render(); }),   // 애드온이 끼어드는 자리(ui/ext.js) — 탭만 바뀌면 메뉴만 고친다
    close: () => close(),
    reopen: () => open(),
    applyTheme,
    refreshTabs: () => refreshTabs(),
    dropPanes: () => dropPanes(),
    setUiMode,
    setLayout,
    openOnboarding: (opts) => openOnboarding(ctx, opts),
    // 12-24 새 화면의 꾸미기: 고른 포인트 색·밝기를 저장한다(바꾼 것만. '리스 따라가기'였던 밝기는 직접 고를 때만 굳는다)
    setLookFrom(c, dark) {
      const t0 = prefs.ui?.theme ?? {}, t = { ...t0 };
      if (c && c.toLowerCase() !== moonPoint(t0).toLowerCase()) Object.assign(t, { point: c.toLowerCase(), pointSet: true });
      if (dark !== (state.mode !== "light")) t.mode = dark ? "dark" : "light";
      prefs.noteUi({ theme: simpleTheme(t) }); applyTheme();
      clearTimeout(lookT); lookT = setTimeout(() => prefs.saveUi({ theme: prefs.ui.theme }).catch((e) => ctx.toast(`꾸미기를 저장하지 못했어요: ${e?.message ?? e}`, { error: true })), 300);
    },
    setNavCount(tab, n) {
      for (const links of [navLinks, topLinks]) {
        const s = links.get(tab)?.querySelector("small");
        if (s) s.textContent = n === void 0 ? "" : String(n);
      }
    },
    openSheet() {
      detail3.hidden = false;
      detail3.classList.add("open");
      sheetBack.classList.add("open");
    },
    closeSheet() {
      detail3.classList.remove("open");
      sheetBack.classList.remove("open");
    },
    showDetail(...children) {
      replace(detail3, h("div", { class: "rb-sheet-head" }, iconBtn("x", "상세 닫기", { onClick: () => ctx.closeSheet() })), ...children);
      detail3.hidden = false;
      const key = state.tab + "|" + (detail3.querySelector("h2")?.textContent ?? detail3.textContent.slice(0, 40));
      if (key !== lastDetail) {
        lastDetail = key;
        if (!ctx.isMobile()) motion(detail3, [{ opacity: 0, transform: "translateX(12px)" }, { opacity: 1, transform: "none" }], { duration: 170 });
      }
    },
    toast: (text, opts) => toast(!mainOpen && temps > 0 ? root : win, text, opts),   // 2.5.7: 본창 없이 창만 띄웠을 때는 숨은 본창에 그려져 알림(되돌리기)이 안 보였다
    headDesc: (show) => { phDesc.hidden = !show; },   // 안쪽 화면에서는 위 설명 줄을 되풀이하지 않는다(2.5.7)
    isMobile: () => (root.clientWidth || 1e3) <= 760
  };
  onNotice((msg) => ctx.toast(msg, { seconds: 8 }));
  return { open, close, ctx };
}
