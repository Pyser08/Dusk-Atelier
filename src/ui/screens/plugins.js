// 플러그인 탭 — 목록·카테고리·업데이트 확인 / DA Interop 연동 설정 / 플러그인 만들기 / 저장소 보기
import { download, fmtBytes, fmtWhen, h, replace } from '../dom.js';
import { icon } from '../icons.js';
import { badge, btn, confirmDialog, iconBtn, loading, note, openMenu, promptDialog, segmented, switchEl } from '../kit.js';
import * as P from '../../data/plugins.js';
import * as T from '../../data/pluginTemplate.js';
import { codeEditor, highlight } from '../codeedit.js';
import { createCellar } from '../../data/cellar.js';
import { hasPluginEdit } from '../../data/cellarplugins.js';
import { openPluginEdit } from './pluginedit.js';
import * as MG from './pluginmgr.js';
import { introOf } from './intro.js';
import * as M from '../../data/pluginmgr.js';
import * as SM from '../../data/storagemgr.js';
import { openStorageNew, openStorageImport, editStorageItem } from './storageedit.js';

var VIEWS = [["list", "목록"], ["interop", "연동 설정"], ["create", "만들기"], ["storage", "저장소"]];
var INTEROP_URL = "https://pyser08.github.io/dusk-atelier-interop/";
var PLUGINS_TTL = 6e4;

// ── 캐시 ── 탭을 오갈 때마다 DB를 다시 읽지 않게 한다 (plugins는 코드까지 들어 있어 큼)
var memo = (ctx) => ctx.state.pluginCache ??= {};
async function getPlugins(ctx, fresh) {
  const c = memo(ctx);
  if (fresh || !c.plugins || Date.now() - c.pluginsAt > PLUGINS_TTL) {
    const db = await P.listPlugins(ctx.api).catch(() => []);
    c.plugins = db; c.reloadNeeded = false; c.serverList = false;
    // 서버(Cellar)가 목록 수정을 지원하면 서버가 아는 목록을 보여 준다(리스는 새로고침 전까지 옛 목록을 들고 있어서)
    const st = cellarOf(ctx).peek();
    if (hasPluginEdit(st)) {
      try {
        const sv = M.fromServerList((await MG.mgrOf(ctx, st).list()).plugins, await P.loadCategories(ctx.api));
        c.reloadNeeded = M.needsReload(db, sv); c.plugins = sv; c.serverList = true;
      } catch { /* 서버를 못 읽으면 리스 쪽 목록 그대로 */ }
    }
    c.pluginsAt = Date.now();
    ctx.setNavCount("plugins", c.plugins.length || void 0);
  }
  return c.plugins;
}
// Cellar가 플러그인 코드 수정을 지원하는지(1.8.3). 목록 화면을 막지 않도록 화면을 열 때 미리 한 번 물어 두고(1분 기억),
// ··· 메뉴를 열 때는 있는 값을 쓴다. 아직 답이 없으면 잠깐만 기다리고, 없으면 '코드 수정'을 보여 주지 않는다.
var cellarOf = (ctx) => ctx.cellar ??= ctx.memory?.cellar ?? createCellar(ctx.api);
async function cellarStatus(ctx) {
  const c = cellarOf(ctx);
  const k = c.peek(); if (k?.ok) return k;
  return await Promise.race([c.status().catch(() => null), new Promise((r) => setTimeout(() => r(null), 1500))]);
}
async function getInterop(ctx, fresh) {
  const c = memo(ctx);
  // 연동 값은 다른 플러그인이 바꾸므로 짧게만 기억한다
  if (fresh || !c.interop || Date.now() - c.interopAt > 3e3) {
    const names = c.plugins ? new Set(c.plugins.map((p) => p.name)) : null;
    c.interop = await P.listInterop(ctx.api, names).catch(() => []);
    c.interopAt = Date.now();
  }
  return c.interop;
}

// ── 화면 틀 ── 머리글과 보기 전환 버튼은 한 번만 만들고, 아래 내용만 바꾼다
var LOADERS = { list: viewList, interop: viewInterop, create: viewCreate, storage: viewStorage };

export async function renderPlugins(ctx, { fresh = false } = {}) {
  const st = ctx.state;
  if (LOADERS[st.sub] && st.subApplied !== st.sub) { st.pluginView = st.sub; st.subApplied = st.sub; }   // 기능 찾기로 들어오면 그 보기로(tab: plugins, sub: interop)
  if (!st.sub) st.subApplied = null;
  if (!LOADERS[st.pluginView]) st.pluginView = "list";
  let shell = ctx.main.querySelector(":scope > .rb-plugins");
  if (!shell) {
    const seg = segmented(VIEWS, st.pluginView, (v) => {
      if (v === st.pluginView) return;
      st.pluginView = v;
      ctx.closeSheet();
      renderPlugins(ctx);
    }, "보기");
    const SUB = { list: "설치한 플러그인", interop: "다른 플러그인 설정 바꾸기", create: "내 플러그인 만들기", storage: "플러그인이 저장한 값" };
    seg.querySelectorAll("button[data-v]").forEach((b) => { if (SUB[b.dataset.v]) b.dataset.sub = SUB[b.dataset.v]; });
    const head = introOf(ctx, "plugins");
    shell = h(
      "div",
      { class: "rb-section rb-scroll rb-plugins", style: "flex:1" },
      head,
      h(
        "div",
        { class: "rb-plug-seg", style: "display:flex;align-items:center;gap:10px;flex-wrap:wrap" },
        // 설명은 위쪽 도움말 줄에 이미 있어서 제목만 둔다(1.8.3 목업 4). 12-21 새 머리가 있으면 제목은 머리가 맡는다
        head ? null : h("div", { style: "flex:1;min-width:120px" }, h("h2", { class: "rb-h2" }, "플러그인")),
        seg
      ),
      h("div", { class: "rb-plugins-body", style: "display:flex;flex-direction:column;gap:14px;transition:opacity .12s" })
    );
    replace(ctx.main, shell);
  }
  shell.querySelectorAll(".rb-seg button").forEach((b) => b.setAttribute("aria-checked", b.dataset.v === st.pluginView ? "true" : "false"));
  const body = shell.querySelector(".rb-plugins-body");
  const view = st.pluginView;
  // 마지막 요청만 화면에 반영한다 (빠르게 연달아 눌러도 늦게 끝난 이전 탭이 덮어쓰지 않게)
  const token = st.pluginToken = (st.pluginToken ?? 0) + 1;
  const slow = setTimeout(() => {
    if (token === st.pluginToken) replace(body, loading("불러오는 중", { rows: view === "list" ? 4 : 0 }));
  }, 150);
  body.style.opacity = ".55";
  try {
    const node = await LOADERS[view](ctx, { fresh });
    if (token !== st.pluginToken) return;
    if (body.firstElementChild !== node) replace(body, node);
  } catch (err) {
    if (token === st.pluginToken) replace(body, note("err", `화면을 열지 못했어요: ${err?.message ?? err}`));
  } finally {
    clearTimeout(slow);
    if (token === st.pluginToken) body.style.opacity = "";
  }
}
var refresh = (ctx) => renderPlugins(ctx, { fresh: true });

// ── 목록 ──
async function viewList(ctx, { fresh }) {
  // 서버 기능은 이미 찾은 값만 쓴다(기다리지 않는다). 아직 못 찾았으면 찾은 뒤에 한 번 다시 그린다.
  const cellar0 = cellarOf(ctx).peek();
  const canMgr = hasPluginEdit(cellar0);
  if (!canMgr) cellarOf(ctx).status().then((st) => { if (hasPluginEdit(st) && ctx.state.pluginView === "list" && ctx.main?.querySelector(".rb-plugins")) renderPlugins(ctx, { fresh: true }); }).catch(() => {});
  // 플러그인 목록과 연동 값을 동시에 읽는다(1.8.3). 연동의 '설치됨' 표시는 목록이 오면 바로 채운다.
  const [plugins, interop] = await Promise.all([getPlugins(ctx, fresh), getInterop(ctx, fresh)]);
  { const names = new Set(plugins.map((p) => p.name)); for (const e of interop) if (e.pluginName) e.installed = names.has(e.pluginName); }
  const upd = ctx.state.pluginUpd ?? {};
  const linked = new Map(interop.filter((e) => e.pluginName).map((e) => [e.pluginName, e]));
  const q = (ctx.state.search ?? "").trim().toLowerCase();
  const shown = q ? plugins.filter((p) => `${p.displayName} ${p.name} ${p.category}`.toLowerCase().includes(q)) : plugins;
  const groups = /* @__PURE__ */ new Map();
  for (const p of shown) {
    const g = p.category || "미분류";
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(p);
  }
  const keys = [...groups.keys()].sort((a, b) => a === "미분류" ? 1 : b === "미분류" ? -1 : a.localeCompare(b));
  const updCount = Object.values(upd).filter((u) => u.hasUpdate).length;
  const row = (p) => {
    const u = upd[p.name];
    return h(
      "div",
      { class: ["rb-row", !p.enabled && "off"], style: "cursor:default" },
      h("span", { style: "display:flex;color:var(--rb-sub)" }, icon("plugin", 18)),
      h(
        "div",
        { class: "txt" },
        h(
          "div",
          { class: "ttl" },
          h("span", { class: "name" }, p.displayName),
          p.self && badge("이 플러그인", "acc"),
          !p.enabled && badge("꺼짐", "mute"),
          linked.has(p.name) && badge("연동", "acc2"),
          u?.hasUpdate && badge(`v${u.latest} 있음`, "acc"),
          p.dup && badge("중복", "warn")
        ),
        h("span", { class: "meta" }, [p.name, p.version && `v${p.version}`, fmtBytes(p.size)].filter(Boolean).join(" · "))
      ),
      canMgr ? switchEl(p.enabled, { disabled: p.self, label: `${p.displayName} ${p.enabled ? "끄기" : "켜기"}`, onChange: (on) => MG.toggleEnabled(ctx, cellar0, p, on, () => refresh(ctx)).then((ok) => { if (!ok) renderPlugins(ctx); }) }) : null,
      iconBtn("more", `${p.displayName} 메뉴`, { onClick: async (ev) => {
        const anchor = ev.currentTarget;
        rowMenu(ctx, p, linked.get(p.name), anchor, await cellarStatus(ctx), plugins);
      } })
    );
  };
  async function checkUpd() {
    ctx.toast("업데이트를 확인하고 있어요");
    ctx.state.pluginUpd = await P.checkUpdates(ctx.api, plugins).catch(() => ({}));
    const n = Object.values(ctx.state.pluginUpd).filter((x) => x.hasUpdate).length;
    ctx.toast(n ? `새 버전이 있는 플러그인 ${n}개` : "모두 최신이에요 (업데이트 주소가 있는 것만 확인)");
    renderPlugins(ctx);
  }
  // 관리 개요 '플러그인 업데이트 확인'에서 왔으면 바로 확인한다(12-21)
  if (ctx.state.pluginCheckNext) { ctx.state.pluginCheckNext = false; setTimeout(checkUpd, 0); }
  // 12-21 새 버전 띠: 새 버전이 있는 플러그인을 맨 위에 모아 이름·버전을 보여 준다(설치는 줄 메뉴 그대로)
  const updList = plugins.filter((p) => upd[p.name]?.hasUpdate);
  const updBand = updList.length && ctx.ui2 && !globalThis.__duskOldUI ? h("section", { class: "rb-plug-upd", role: "status" },
    h("span", { class: "ico", "aria-hidden": "true" }, icon("download", 16)),
    h("span", { class: "t" }, h("b", null, `새 버전이 있는 플러그인 ${updList.length}개`), h("small", null, updList.map((p) => `${p.displayName} v${p.version || "?"} → v${upd[p.name].latest}`).join(" · "))),
    h("span", { class: "rb-ping", "aria-hidden": "true" })) : null;
  return h(
    "div",
    { style: "display:flex;flex-direction:column;gap:14px" },
    updBand,
    h(
      "div",
      { class: "rb-plug-tools", style: "display:flex;gap:8px;align-items:center" },
      h("span", { class: "rb-muted", style: "font-size:12.5px;white-space:nowrap" }, `설치된 플러그인 ${plugins.length}개`),
      h("div", { class: "rb-spacer" }),
      Object.assign(btn(updCount ? `업데이트 ${updCount}개` : "업데이트 확인", { size: "sm", icon: "download", onClick: checkUpd }), { id: "rb-plug-upd" }),
      // 드물게 쓰는 새로고침·내보내기는 ··· 메뉴로
      iconBtn("more", "플러그인 더 보기", { id: "rb-plug-more", onClick: (ev) => openMenu(ctx.win, ev.currentTarget, [
        { label: "새로고침", icon: "refresh", onClick: () => refresh(ctx) },
        canMgr && { label: "파일에서 등록", icon: "plus", onClick: () => MG.openRegister(ctx, cellar0, () => refresh(ctx)) },
        canMgr && { label: "글로벌 프리셋", icon: "sliders", onClick: () => MG.openPresets(ctx, cellar0, () => refresh(ctx)) },
        canMgr && { label: "중복 정리", icon: "trash", onClick: () => MG.openDup(ctx, cellar0, () => refresh(ctx)) },
        canMgr && { label: "전체 백업", icon: "download", onClick: () => MG.backupAll(ctx, cellar0) },
        canMgr && { label: "백업 복원", icon: "upload", onClick: () => MG.openRestore(ctx, cellar0, () => refresh(ctx)) },
        canMgr && { label: "메타데이터 정리", icon: "refresh", onClick: () => MG.openMetaClean(ctx, cellar0, () => refresh(ctx)) },
        { label: "내보내기", icon: "upload", onClick: async () => download(`dusk-plugins-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.json`, await P.exportAll(ctx.api), "application/json") }
      ]) })
    ),
    memo(ctx).reloadNeeded ? note("warn", "서버에서 바꾼 내용이 있어요. 리스를 새로고침(F5 또는 앱 다시 시작)하면 적용돼요. 지금 목록은 서버 기준이에요.") : null,
    shown.length ? null : h("div", { class: "rb-empty" }, q ? "찾는 플러그인이 없어요." : "플러그인이 없어요."),
    // 2.2.0(4번 A): 카테고리 = 색띠 카드(카테고리마다 다른 색, 미분류는 회색), 머리는 폴더 아이콘·이름·개수 칩·접기 화살표
    keys.map((g, k) => h(
      "details",
      { class: ["rb-plug-group", "rb-plcat", g === "미분류" ? "k-none" : `k-${k % 5}`], open: !(ctx.state.pluginFold ??= {})[g], onToggle: (e) => { ctx.state.pluginFold[g] = !e.target.open; } },
      h("summary", { class: "rb-h3 hd" }, h("span", { class: "ico", "aria-hidden": "true" }, icon("folder", 18)), h("span", { class: "t" }, g), h("span", { class: "n" }, `${groups.get(g).length}개`), h("span", { class: "chev", "aria-hidden": "true" }, icon("down", 16))),
      h("div", { class: "rb-plcat-b" }, groups.get(g).map(row))
    ))
  );
}

function rowMenu(ctx, p, entry, anchor, cellar, all = []) {
  openMenu(ctx.win, anchor, [
    entry && { label: "연동 설정 열기", icon: "sliders", onClick: () => {
      ctx.state.pluginView = "interop";
      ctx.state.pluginOpen = entry.id;
      renderPlugins(ctx);
    } },
    // 리스는 플러그인이 다른 플러그인을 고치지 못하게 막아서, 서버(Dusk Cellar)가 대신 고친다(RisuBard·PocketRisu·순정 리스AI)
    hasPluginEdit(cellar) && { label: "코드 수정", icon: "code", onClick: () => openPluginEdit(ctx, p, cellar) },
    hasPluginEdit(cellar) && { label: p.alias ? "별칭 바꾸기" : "별칭 추가", icon: "edit", onClick: () => MG.editAlias(ctx, cellar, p, () => refresh(ctx)) },
    hasPluginEdit(cellar) && p.order > 0 && { label: "위로", icon: "up", onClick: () => MG.movePlugin(ctx, cellar, p, -1, () => refresh(ctx)) },
    hasPluginEdit(cellar) && p.order < all.length - 1 && { label: "아래로", icon: "down", onClick: () => MG.movePlugin(ctx, cellar, p, 1, () => refresh(ctx)) },
    hasPluginEdit(cellar) && !p.self && { label: "삭제", icon: "trash", onClick: () => MG.removePlugin(ctx, cellar, p, () => refresh(ctx)) },
    { label: p.category ? `카테고리: ${p.category}` : "카테고리 지정", icon: "folder", onClick: async () => {
      const c = await promptDialog(ctx.win, { title: "카테고리", label: "비우면 미분류로 돌아가요", value: p.category, placeholder: "예: 번역, UI" });
      if (c === null) return;
      await P.setCategory(ctx.api, p.name, c.trim());
      p.category = c.trim();
      renderPlugins(ctx);
    } }
  ]);
}

// ── 연동 설정 ──
// 12-21 처음 보는 사람용으로 다시 짰다: ① 이곳이 무엇인지 세 걸음 ② 연동한 플러그인(상태 뜻을 글로) ③ Dusk 기능 허용(무엇을 허용하는지).
//   기능·값은 그대로(설정 창 showInterop, 허용 스위치·지우기).
var ISTATE = (e) => e.lastError ? ["err", "오류", `마지막 적용 오류: ${e.lastError}`] : e.installed === false ? ["off", "설치 안 됨", "플러그인을 지운 것 같아요. 설정 창 아래 '연동 정보 지우기'로 정리할 수 있어요."]
  : e.pendingRev ? ["wait", "적용 대기", "보낸 설정을 아직 적용하지 않았어요. 해당 플러그인이 켜져 있어야 적용돼요."] : ["ok", "적용됨", "지금 설정이 플러그인에 들어가 있어요."];
async function viewInterop(ctx, { fresh }) {
  if (globalThis.__duskOldUI || !ctx.ui2) return viewInteropOld(ctx, { fresh });
  if (!memo(ctx).plugins) await getPlugins(ctx).catch(() => []);
  const interop = await getInterop(ctx, true);
  const open = ctx.state.pluginOpen && interop.find((e) => e.id === ctx.state.pluginOpen);
  if (open) setTimeout(() => showInterop(ctx, open), 0);
  ctx.state.pluginOpen = null;
  const perms = await bridgePerms(ctx);
  const toMake = () => { ctx.state.pluginView = "create"; renderPlugins(ctx); };
  const steps = h("section", { class: "rb-card pad bordered rb-io-intro" },
    h("div", { class: "hd" }, h("h3", { class: "rb-h3" }, "연동 설정은 이런 곳이에요"), h("p", { class: "rb-muted" }, "다른 플러그인의 설정을 Dusk 화면에서 바꾸는 곳이에요. 플러그인을 쓰기만 한다면 아래 목록만 보면 돼요.")),
    h("ol", { class: "rb-io-steps" },
      [["플러그인이 연동을 지원하면", "DA Interop 스니펫이 들어 있는 플러그인은 켜면 저절로 아래 목록에 나타나요."], ["눌러서 설정을 바꾸고", "줄을 누르면 그 플러그인의 설정 칸이 열려요. 미리 맞춰 둔 프리셋도 한 번에 고를 수 있어요."], ["적용하면 플러그인이 받아요", "플러그인이 켜져 있으면 바로, 꺼져 있으면 다음에 켤 때 적용돼요."]]
        .map(([t, x], k) => h("li", { style: { animationDelay: `${60 + k * 60}ms` } }, h("span", { class: "n" }, String(k + 1)), h("span", null, h("b", null, t), h("small", null, x))))),
    h("p", { class: "rb-io-maker" }, "플러그인을 만드는 분이라면 ", h("button", { type: "button", class: "rb-textlink", onClick: toMake }, "만들기"), "에서 스니펫이 들어간 플러그인을 바로 만들 수 있어요."));
  const counts = interop.reduce((a, e) => { const k = ISTATE(e)[0]; a[k] = (a[k] ?? 0) + 1; return a; }, {});
  const list = h("section", { class: "rb-io-list" },
    h("div", { class: "rb-io-head" }, h("h3", { class: "rb-h3" }, `연동한 플러그인 ${interop.length}개`),
      interop.length ? h("span", { class: "rb-muted" }, [counts.ok && `적용됨 ${counts.ok}`, counts.wait && `적용 대기 ${counts.wait}`, counts.err && `오류 ${counts.err}`, counts.off && `설치 안 됨 ${counts.off}`].filter(Boolean).join(" · ")) : null),
    interop.length ? interop.map((e, k) => {
      const [kind, label, why] = ISTATE(e);
      return h("button", { type: "button", class: ["rb-row", "rb-io-row", `k-${kind}`], style: { animationDelay: `${k * 45}ms` }, onClick: () => showInterop(ctx, e) },
        h("span", { class: "ico", "aria-hidden": "true" }, icon("sliders", 18)),
        h("div", { class: "txt" },
          h("div", { class: "ttl" }, h("span", { class: "name" }, e.name), badge(label, kind === "ok" ? "acc2" : kind === "wait" ? "warn" : kind === "err" ? "danger" : "mute")),
          h("span", { class: "meta" }, [e.version && `v${e.version}`, `설정 칸 ${e.fields.length}개`, e.presets.length && `프리셋 ${e.presets.length}개`, e.updatedAt && `${fmtWhen(e.updatedAt)} 바꿈`].filter(Boolean).join(" · ")),
          h("small", { class: "why" }, why)),
        h("span", { class: "go" }, "설정 열기", icon("chevron", 16)));
    }) : h("div", { class: "rb-card pad bordered rb-io-empty" },
      h("b", null, "연동한 플러그인이 아직 없어요"),
      h("p", { class: "rb-muted" }, "DA Interop 스니펫을 넣은 플러그인은 여기에 설정 화면이 자동으로 생겨요. 플러그인 제작자라면 생성기에서 스니펫을 만들 수 있어요."),
      h("p", { class: "rb-muted", style: "user-select:all;word-break:break-all" }, INTEROP_URL)));
  return h("div", { class: "rb-io", style: "display:flex;flex-direction:column;gap:14px" }, steps, list, permsCard(ctx, perms));
}

// 옛 연동 설정(미리보기 '원래 UI'·옛 모양)
async function viewInteropOld(ctx, { fresh }) {
  if (!memo(ctx).plugins) await getPlugins(ctx).catch(() => []);
  const interop = await getInterop(ctx, true);
  const open = ctx.state.pluginOpen && interop.find((e) => e.id === ctx.state.pluginOpen);
  if (open) setTimeout(() => showInterop(ctx, open), 0);
  ctx.state.pluginOpen = null;
  const perms = await bridgePerms(ctx);
  return h(
    "div",
    { style: "display:flex;flex-direction:column;gap:6px" },
    permsCard(ctx, perms),
    interop.length ? null : h(
      "div",
      { class: "rb-card pad bordered", style: "display:flex;flex-direction:column;gap:8px" },
      h("h3", { class: "rb-h3" }, "연동한 플러그인이 아직 없어요"),
      h("p", { class: "rb-p" }, "DA Interop 스니펫을 넣은 플러그인은 여기에 설정 화면이 자동으로 생겨요. 플러그인 제작자라면 생성기에서 스니펫을 만들 수 있어요."),
      h("p", { class: "rb-muted", style: "user-select:all;word-break:break-all" }, INTEROP_URL)
    ),
    interop.map((e) => h(
      "button",
      { type: "button", class: "rb-row", onClick: () => showInterop(ctx, e) },
      h("span", { style: "display:flex;color:var(--rb-acc-text)" }, icon("sliders", 18)),
      h(
        "div",
        { class: "txt" },
        h(
          "div",
          { class: "ttl" },
          h("span", { class: "name" }, e.name),
          e.pendingRev ? badge("적용 대기", "warn") : null,
          e.lastError ? badge("오류", "danger") : null,
          e.installed === false ? badge("설치 안 됨", "mute") : null
        ),
        h("span", { class: "meta" }, [e.version && `v${e.version}`, `항목 ${e.fields.length}`, e.presets.length && `프리셋 ${e.presets.length}`, e.updatedAt && fmtWhen(e.updatedAt)].filter(Boolean).join(" · "))
      ),
      icon("chevron", 16)
    ))
  );
}

// Dusk 기능 허용(2.2.11, data/duskbridge.js): 다른 플러그인이 createDuskClient로 Dusk 기능을 부르도록 허용한 목록
async function bridgePerms(ctx) {
  try { return ctx.bridge ? await ctx.bridge.perms() : {}; } catch { return {}; }
}
function permsCard(ctx, perms) {
  const ids = Object.keys(perms).sort();
  const set = async (id, allow) => {
    try { await ctx.bridge?.setPerm(id, allow); ctx.toast(allow == null ? `‘${id}’ 허용을 지웠어요` : allow ? `‘${id}’를 허용했어요` : `‘${id}’를 막았어요`); }
    catch (e) { ctx.toast(e?.message ?? String(e), { error: true }); }
    renderPlugins(ctx);
  };
  return h(
    "section",
    { class: "rb-card pad bordered", id: "rb-bridge-perms", style: "display:flex;flex-direction:column;gap:8px" },
    h("h3", { class: "rb-h3" }, ctx.ui2 && !globalThis.__duskOldUI ? "Dusk 기능을 쓰게 허용한 플러그인" : "Dusk 기능 허용"),
    h("p", { class: "rb-muted" }, "다른 플러그인이 Dusk의 기억·위키·AI 기능을 쓰도록 허용한 목록이에요. 처음 부를 때 리스 화면 알림으로 허용하고, 기억을 바꾸는 요청은 매번 물어요."),
    ctx.ui2 && !globalThis.__duskOldUI && h("div", { class: "rb-io-can" }, ["기억 읽기", "위키 보기", "AI 부르기"].map((t) => h("span", null, t)), h("small", null, "스위치를 끄면 막음, 휴지통은 허용 기록을 지워 다음에 다시 물어요")),
    ids.length ? ids.map((id) => {
      const p = perms[id] ?? {};
      return h(
        "div",
        { class: "rb-srow", dataset: { bridge: id } },
        h("span", { class: "t" }, id, h("small", null, [p.allow ? "허용됨" : "막음", p.at && fmtWhen(p.at)].filter(Boolean).join(" · "))),
        h("span", { class: "end", style: "display:flex;gap:6px" },
          switchEl(!!p.allow, { label: `${id} 허용`, onChange: (v) => set(id, v) }),
          iconBtn("trash", `${id} 허용 지우기`, { onClick: () => set(id, null) }))
      );
    }) : h("p", { class: "rb-muted" }, "아직 허용한 플러그인이 없어요.")
  );
}

// 목록·JSON 같은 묶음 값은 <label> 안에 두면 버튼 클릭이 엉키므로 div로 감싼다
var BLOCK_TYPES = /* @__PURE__ */ new Set(["list", "json", "multiselect"]);
var clone = (v) => v === void 0 ? void 0 : JSON.parse(JSON.stringify(v));
var itemDefault = (f) => {
  if (Array.isArray(f.itemFields)) return Object.fromEntries(f.itemFields.map((x) => [x.key, clone(x.default ?? null)]));
  return clone(f.item?.default ?? (f.item?.type === "toggle" ? false : f.item?.type === "number" || f.item?.type === "slider" ? 0 : ""));
};

// list: 값은 배열. itemFields(객체 배열) 또는 item(값 배열) 중 하나로 항목 모양을 정한다.
//   항목의 다른 속성(id 등 화면에 없는 값)은 그대로 보존된다.
function listInput(f, v) {
  const items = (Array.isArray(v) ? v : []).map((x) => ({ orig: x, read: null }));
  const canAdd = f.addable !== false && !f.readonly, canRemove = f.removable !== false && !f.readonly, canSort = f.sortable !== false && !f.readonly;
  const box = h("div", { style: "display:flex;flex-direction:column;gap:8px" });
  const titleOf = (x, i) => {
    const k = f.itemLabel ?? f.itemFields?.find((y) => y.type === "text")?.key;
    const t = k && x && typeof x === "object" ? x[k] : typeof x !== "object" ? x : null;
    return t != null && t !== "" ? String(t) : `#${i + 1}`;
  };
  const snapshot = () => items.forEach((it) => { if (it.read) it.orig = it.read(); });
  const render = () => {
    box.replaceChildren();
    items.forEach((it, i) => {
      let body, read;
      if (Array.isArray(f.itemFields)) {
        const subs = {};
        body = h("div", { style: "display:flex;flex-direction:column;gap:10px" }, f.itemFields.map((sf) => {
          const r = fieldInput(sf, it.orig?.[sf.key] ?? sf.default);
          subs[sf.key] = r;
          return fieldRow(sf, r);
        }));
        read = () => {
          const o = it.orig && typeof it.orig === "object" ? { ...it.orig } : {};
          for (const [k, r] of Object.entries(subs)) o[k] = r.read();
          return o;
        };
      } else {
        const r = fieldInput({ type: "text", ...f.item, readonly: f.readonly || f.item?.readonly }, it.orig);
        body = r.el;
        read = r.read;
      }
      it.read = read;
      const tools = h(
        "div",
        { style: "display:flex;gap:4px;align-items:center" },
        Array.isArray(f.itemFields) ? h("b", { style: "flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" }, titleOf(it.orig, i)) : null,
        canSort ? btn("", { size: "sm", icon: "up", title: "위로", disabled: i === 0, onClick: () => { snapshot(); [items[i - 1], items[i]] = [items[i], items[i - 1]]; render(); } }) : null,
        canSort ? btn("", { size: "sm", icon: "down", title: "아래로", disabled: i === items.length - 1, onClick: () => { snapshot(); [items[i + 1], items[i]] = [items[i], items[i + 1]]; render(); } }) : null,
        canRemove ? btn("", { size: "sm", kind: "danger", icon: "trash", title: "삭제", onClick: () => { snapshot(); items.splice(i, 1); render(); } }) : null
      );
      box.append(Array.isArray(f.itemFields)
        ? h("div", { class: "rb-card pad bordered", style: "display:flex;flex-direction:column;gap:10px" }, tools, body)
        : h("div", { style: "display:flex;gap:6px;align-items:center" }, h("div", { style: "flex:1;min-width:0" }, body), tools));
    });
    if (!items.length) box.append(h("div", { class: "rb-muted" }, "항목이 없어요."));
    const full = f.max != null && items.length >= f.max;
    if (canAdd) box.append(h("div", null, btn("항목 추가", { size: "sm", icon: "plus", disabled: full, onClick: () => { snapshot(); items.push({ orig: itemDefault(f), read: null }); render(); } })));
  };
  render();
  return { el: box, read: () => items.map((it) => it.read ? it.read() : it.orig) };
}

function fieldRow(f, r) {
  const head = h("span", { style: "display:flex;flex-direction:column;gap:2px" }, h("span", { class: "rb-label" }, f.label ?? f.key), f.description ? h("small", { class: "rb-muted" }, f.description) : null);
  if (BLOCK_TYPES.has(f.type)) return h("div", { class: "rb-field" }, head, r.el);
  return h("label", { class: "rb-field", style: f.type === "toggle" ? "display:flex;flex-direction:row;align-items:center;justify-content:space-between;gap:10px" : "" }, head, r.el);
}

function fieldInput(f, v) {
  const t = f.type;
  if (f.readonly && !BLOCK_TYPES.has(t)) {
    const shown = t === "select" ? ((f.options ?? []).find((o) => String(o?.value ?? o) === String(v))?.label ?? v) : typeof v === "object" ? JSON.stringify(v) : v;
    return { el: h("span", { class: "rb-muted", style: "word-break:break-all" }, shown == null || shown === "" ? "—" : String(shown)), read: () => v };
  }
  if (t === "list") return listInput(f, v);
  if (t === "multiselect") {
    const set = new Set((Array.isArray(v) ? v : []).map(String));
    const opts = (f.options ?? []).map((o) => typeof o === "object" ? o : { value: o, label: o });
    const boxes = opts.map((o) => {
      const el = h("input", { type: "checkbox", checked: set.has(String(o.value)), disabled: f.readonly });
      return { o, el, row: h("label", { style: "display:flex;gap:6px;align-items:center" }, el, h("span", null, o.label ?? o.value)) };
    });
    return { el: h("div", { style: "display:flex;flex-wrap:wrap;gap:6px 14px" }, boxes.map((b) => b.row)), read: () => boxes.filter((b) => b.el.checked).map((b) => b.o.value) };
  }
  if (t === "json") {
    const el = h("textarea", { class: "rb-input", rows: f.rows ?? 8, spellcheck: false, readOnly: !!f.readonly, style: "height:auto;padding:10px 14px;resize:vertical;font-family:var(--rb-mono, monospace);font-size:12px" });
    el.value = JSON.stringify(v ?? null, null, 2);
    const err = h("small", { style: "color:var(--rb-danger, #e5484d)" });
    el.addEventListener("input", () => { try { JSON.parse(el.value); err.textContent = ""; } catch (e) { err.textContent = `JSON 오류: ${e.message}`; } });
    return { el: h("div", { style: "display:flex;flex-direction:column;gap:4px" }, el, err), read: () => {
      try { return JSON.parse(el.value); } catch (e) { throw new Error(`'${f.label ?? f.key}' JSON 형식 오류: ${e.message}`); }
    } };
  }
  if (t === "toggle") {
    const el = switchEl(!!v, { label: f.label ?? f.key, onChange: (on) => el.setAttribute("aria-checked", on ? "true" : "false") });
    return { el, read: () => el.getAttribute("aria-checked") === "true" };
  }
  if (t === "select") {
    const opts = (f.options ?? []).map((o) => typeof o === "object" ? o : { value: o, label: o });
    const el = h("select", { class: "rb-input" }, opts.map((o) => h("option", { value: String(o.value), selected: String(o.value) === String(v) }, o.label ?? o.value)));
    return { el, read: () => opts.find((o) => String(o.value) === el.value)?.value ?? el.value };
  }
  if (t === "number" || t === "slider") {
    const el = h("input", { class: "rb-input", type: t === "slider" ? "range" : "number", min: f.min, max: f.max, step: f.step ?? "any" });
    el.value = String(v ?? 0);
    if (t !== "slider") return { el, read: () => el.value === "" ? null : Number(el.value) };
    const out = h("b", { style: "min-width:48px;text-align:right" }, String(el.value));
    el.style.cssText = "height:auto;padding:0;border:0;background:transparent";
    el.addEventListener("input", () => out.textContent = el.value);
    return { el: h("div", { style: "display:flex;gap:10px;align-items:center" }, el, out), read: () => Number(el.value) };
  }
  if (t === "textarea") {
    const el = h("textarea", { class: "rb-input", rows: 4, style: "height:auto;padding:10px 14px;resize:vertical" });
    el.value = v ?? "";
    return { el, read: () => el.value };
  }
  if (t === "color") {
    const el = h("input", { class: "rb-input", type: "color", value: v || "#000000", style: "padding:4px;width:64px" });
    return { el, read: () => el.value };
  }
  const el = h("input", { class: "rb-input", type: "text", value: v ?? "" });
  return { el, read: () => el.value };
}

function showInterop(ctx, e) {
  const inputs = {};
  const groups = /* @__PURE__ */ new Map();
  for (const f of e.fields) {
    const g = f.group ?? "";
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(f);
  }
  const apply = async (values, preset = null) => {
    try {
      const rev = await ctx.svc.serial(() => P.sendPatch(ctx.api, e.id, values, preset));
      ctx.toast(preset ? `'${preset}' 프리셋을 보냈어요` : "설정을 보냈어요");
      const r = await P.waitAck(ctx.api, e.id, rev);
      if (r.ok) ctx.toast(`${e.name}에 적용됐어요`);
      else ctx.toast(r.error === "timeout" ? `${e.name}이(가) 아직 응답하지 않아요. 켜져 있는지 확인해 주세요` : `적용 중 오류: ${r.error}`, { error: true, seconds: 8 });
    } catch (err) {
      ctx.toast(err?.message ?? String(err), { error: true });
    }
    const fresh = (await P.listInterop(ctx.api).catch(() => [])).find((x) => x.id === e.id);
    if (fresh && ctx.state.pluginView === "interop") showInterop(ctx, fresh);
    if (ctx.state.pluginView === "interop") refresh(ctx);
  };
  const readAll = () => {
    const out = { ...e.values };
    for (const [k, r] of Object.entries(inputs)) out[k] = r.read();
    return out;
  };
  ctx.showDetail(h(
    "div",
    { class: "rb-section", style: "gap:14px" },
    h("div", null, h("h2", { class: "rb-h2" }, e.name), h("p", { class: "rb-p" }, e.description || `id: ${e.id}`)),
    e.lastError ? note("err", `마지막 적용 오류: ${e.lastError}`) : null,
    e.pendingRev ? note("warn", "보낸 설정을 아직 적용하지 않았어요. 해당 플러그인이 켜져 있어야 적용돼요.") : null,
    e.presets.length ? h(
      "div",
      { style: "display:flex;flex-direction:column;gap:6px" },
      h("span", { class: "rb-label" }, "프리셋"),
      h("div", { style: "display:flex;gap:6px;flex-wrap:wrap" }, e.presets.map((p) => btn(p.name, { size: "sm", onClick: () => apply(P.presetValues(e, p.name), p.name) })))
    ) : null,
    [...groups].map(([g, fields]) => h(
      "div",
      { class: g ? "rb-card pad bordered" : "", style: "display:flex;flex-direction:column;gap:12px" },
      g ? h("h3", { class: "rb-h3" }, g) : null,
      fields.map((f) => {
        const r = fieldInput(f, e.values?.[f.key] ?? f.default);
        if (!f.readonly) inputs[f.key] = r;
        return fieldRow(f, r);
      })
    )),
    e.fields.length ? h("div", { style: "display:flex;gap:8px" }, btn("적용", { kind: "primary", icon: "check", onClick: () => {
      let v;
      try { v = readAll(); } catch (err) { return ctx.toast(err?.message ?? String(err), { error: true, seconds: 8 }); }
      apply(v);
    } })) : note("info", "바꿀 수 있는 항목이 없어요."),
    h("hr", { style: "border:0;border-top:1px solid var(--rb-line);width:100%" }),
    btn("연동 정보 지우기", { size: "sm", kind: "danger", icon: "trash", onClick: async () => {
      if (!await confirmDialog(ctx.win, { title: `${e.name} 연동 정보를 지울까요?`, body: "플러그인을 지웠을 때 정리용이에요. 플러그인이 켜져 있으면 다음 실행 때 다시 등록돼요.", ok: "지우기", danger: true })) return;
      await ctx.svc.serial(() => P.pruneInterop(ctx.api, e.id)).catch((err) => ctx.toast(err?.message ?? String(err), { error: true }));
      ctx.closeSheet();
      refresh(ctx);
    } })
  ));
  ctx.openSheet();
}

// ── 저장소 (모든 플러그인이 함께 쓰는 pluginStorage) ──
async function viewStorage(ctx, { fresh }) {
  if (!P.storageAvailable(ctx.api)) return note("info", "이 RisuAI에서는 저장소 목록을 볼 수 없어요.");
  const c = memo(ctx);
  if (fresh || !c.storageKeys || Date.now() - c.storageAt > 1e4) {
    c.storageKeys = await P.storageKeyList(ctx.api);
    c.storageAt = Date.now();
  }
  const keys = c.storageKeys;
  const q = (ctx.state.search ?? "").trim().toLowerCase();
  const shown = q ? keys.filter((k) => k.toLowerCase().includes(q)) : keys;
  // 키 앞부분(첫 ':' 앞)으로 묶어서 어느 플러그인 값인지 보이게
  const groups = /* @__PURE__ */ new Map();
  for (const k of shown) {
    const g = k.includes(":") ? k.slice(0, k.indexOf(":")) : "(기타)";
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(k);
  }
  const label = (g) => ({ rbm: "Dusk Atelier", da_interop: "DA Interop 연동" })[g] ?? g;
  return h(
    "div",
    { style: "display:flex;flex-direction:column;gap:12px" },
    h(
      "div",
      { style: "display:flex;gap:8px;align-items:center;flex-wrap:wrap" },
      h("p", { class: "rb-muted", style: "flex:1;min-width:200px" }, `플러그인 저장소 키 ${keys.length}개. 모든 플러그인이 함께 쓰는 저장소예요. 누르면 값을 읽어요. 다른 플러그인 값을 지우면 그 플러그인 설정이 사라질 수 있어요.`),
      btn("＋ 새 키", { size: "sm", id: "rb-st-new", onClick: () => openStorageNew(ctx, () => refresh(ctx)) }),
      btn("내보내기", { size: "sm", id: "rb-st-export", onClick: async () => download(`dusk-plugin-storage-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.json`, await SM.exportStorage(ctx.api, shown), "application/json") }),
      btn("가져오기", { size: "sm", id: "rb-st-import", onClick: () => openStorageImport(ctx, keys, () => refresh(ctx)) }),
      btn("새로고침", { size: "sm", icon: "refresh", onClick: () => refresh(ctx) })
    ),
    shown.length ? null : h("div", { class: "rb-empty" }, q ? "찾는 키가 없어요." : "저장된 값이 없어요."),
    [...groups].map(([g, list]) => h(
      "div",
      { style: "display:flex;flex-direction:column;gap:2px" },
      h("h3", { class: "rb-h3", style: "display:flex;gap:6px;align-items:center" }, icon("folder", 16), label(g), h("small", { class: "rb-muted" }, String(list.length))),
      list.map((k) => h(
        "button",
        { type: "button", class: "rb-row", style: "padding:9px 14px", onClick: () => openStorageItem(ctx, k) },
        h("span", { style: "display:flex;color:var(--rb-sub)" }, icon("text", 16)),
        h("div", { class: "txt" }, h("div", { class: "ttl" }, h("span", { class: "name", style: "font-weight:500" }, k))),
        icon("chevron", 16)
      ))
    ))
  );
}
async function openStorageItem(ctx, key) {
  const token = ctx.state.storageOpen = Symbol();
  ctx.showDetail(h("div", { class: "rb-section" }, h("h2", { class: "rb-h2", style: "word-break:break-all" }, key), loading("값 읽는 중")));
  ctx.openSheet();
  try {
    const it = await P.storageGet(ctx.api, key);
    if (ctx.state.storageOpen === token) showStorageItem(ctx, it);
  } catch (err) {
    if (ctx.state.storageOpen === token) ctx.showDetail(h("div", { class: "rb-section" }, h("h2", { class: "rb-h2", style: "word-break:break-all" }, key), note("err", err?.message ?? String(err))));
  }
}
function showStorageItem(ctx, it) {
  const raw = typeof it.value === "string" ? it.value : JSON.stringify(it.value, null, 2) ?? "";
  // 큰 값은 보기 좋게 바꾸는 데도 오래 걸려서 그대로 앞부분만 보여 준다
  const text = raw.length > 2e5 ? raw : typeof it.value === "string" ? prettyJson(raw) : raw;
  ctx.showDetail(h(
    "div",
    { class: "rb-section", style: "gap:10px" },
    h("h2", { class: "rb-h2", style: "word-break:break-all" }, it.key),
    h("p", { class: "rb-muted" }, fmtBytes(it.size)),
    h("pre", { class: "rb-card pad bordered rb-scroll", style: "margin:0;max-height:60vh;overflow:auto;font-size:12px;white-space:pre-wrap;word-break:break-all" }, text.length > 2e5 ? text.slice(0, 2e5) + "\n…(잘림)" : text),
    h(
      "div",
      { style: "display:flex;gap:8px" },
      btn("내려받기", { size: "sm", icon: "download", onClick: () => download(`${it.key.replace(/[^\w.-]+/g, "_")}.json`, text, "application/json") }),
      raw.length <= 2e6 && btn("수정", { size: "sm", icon: "edit", id: "rb-st-edit", onClick: () => editStorageItem(ctx, it, () => { ctx.closeSheet(); refresh(ctx); }) }),
      btn("지우기", { size: "sm", kind: "danger", icon: "trash", onClick: async () => {
        if (!await confirmDialog(ctx.win, { title: `'${it.key}'을(를) 지울까요?`, body: "이 값을 쓰는 플러그인의 설정이나 기록이 사라질 수 있어요.", ok: "지우기", danger: true })) return;
        await ctx.api.pluginStorage.removeItem(it.key);
        ctx.closeSheet();
        refresh(ctx);
      } })
    )
  ));
  ctx.openSheet();
}
function prettyJson(s) {
  try {
    return JSON.stringify(JSON.parse(s), null, 2);
  } catch {
    return s;
  }
}

// ── 만들기 ──
// 코드에서 해당 부분을 찾을 때 쓰는 글자
var FIND = { header: "//@name", snippet: "const registerInterop", body: "===== 플러그인 본체", fields: "fields: [", presets: "presets: [", getValues: "getValues:", apply: "apply: async", id: "id: '", name: "//@name", displayName: "//@display-name", version: "//@version", description: "description:" };

function helpBtn(ctx, key, editor) {
  return h("button", { type: "button", class: "rb-help-q", "aria-label": `${T.HELP[key]?.[0] ?? key} 도움말`, title: "도움말", onClick: (e) => {
    e.preventDefault();
    e.stopPropagation();
    showHelp(ctx, key, editor);
  } }, "?");
}

function showHelp(ctx, key, editor) {
  const [title, desc, example] = T.HELP[key] ?? ["도움말", "", ""];
  const ex = example ? h("div", { class: "rb-code", style: "min-height:0;max-height:none" }, h("pre", { style: "padding:10px 12px" })) : null;
  if (ex) ex.firstChild.innerHTML = highlight(example);
  ctx.showDetail(h(
    "div",
    { class: "rb-section", style: "gap:12px" },
    h("h2", { class: "rb-h2" }, title),
    h("p", { class: "rb-p", style: "white-space:pre-line" }, desc),
    ex,
    FIND[key] && editor ? h("div", null, btn("코드에서 보기", { size: "sm", icon: "search", onClick: () => {
      if (!editor.reveal(FIND[key])) ctx.toast("코드에서 찾지 못했어요", { error: true });
      else if (ctx.isMobile()) ctx.closeSheet();
    } })) : null,
    h("hr", { style: "border:0;border-top:1px solid var(--rb-line);width:100%" }),
    h("span", { class: "rb-label" }, "다른 도움말"),
    h("div", { style: "display:flex;gap:6px;flex-wrap:wrap" }, T.HELP_ORDER.filter((k) => k !== key).map((k) => btn(T.HELP[k][0], { size: "sm", onClick: () => showHelp(ctx, k, editor) })))
  ));
  ctx.openSheet();
}

async function viewCreate(ctx) {
  // 만들기 화면은 한 번 만든 것을 그대로 다시 붙인다 (탭을 오가도 바로 뜨고, 쓰던 코드·커서가 그대로)
  const kept = memo(ctx).createNode;
  if (kept) return kept;
  if (!document.getElementById("rb-help-style")) document.head.appendChild(h("style", { id: "rb-help-style" }, `.rb-help-q{position:relative;width:22px;height:22px;border-radius:50%;border:1px solid var(--rb-line);background:var(--rb-surf);color:var(--rb-acc-text);font-size:12px;font-weight:700;line-height:1;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;padding:0}.rb-help-q:hover{background:var(--rb-acc-soft)}.rb-sec-chip{display:inline-flex;align-items:center;gap:6px;padding:4px 6px 4px 10px;border-radius:999px;border:1px solid var(--rb-line);font-size:12px;color:var(--rb-sub);cursor:pointer;background:transparent}.rb-sec-chip:hover{background:var(--rb-hover)}`));
  const saved = await (async () => {
    try {
      const raw = await ctx.api.pluginStorage.getItem(T.DRAFT_KEY);
      return raw ? typeof raw === "string" ? JSON.parse(raw) : raw : null;
    } catch {
      return null;
    }
  })();
  const meta = { ...T.DEFAULT_META, ...saved?.meta ?? {} };
  let saveTimer = null;
  const saveDraft = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => ctx.api.pluginStorage.setItem(T.DRAFT_KEY, JSON.stringify({ v: 1, meta, code: editor.value, at: Date.now() })).catch(() => {
    }), 600);
  };
  const editor = codeEditor(saved?.code || T.buildTemplate(meta), { label: "플러그인 코드", onChange: saveDraft, minHeight: "62vh", maxHeight: "82vh" });
  const results = h("div", { style: "display:flex;flex-direction:column;gap:6px" });
  const runCheck = () => {
    const r = T.checkCode(editor.value, meta);
    replace(results, r.length ? r.map((x) => note(x.level === "err" ? "err" : "warn", x.text)) : note("info", "문제를 찾지 못했어요."));
    return r;
  };
  const field = (key, label, placeholder) => {
    const input = h("input", { class: "rb-input", value: meta[key] ?? "", placeholder, "aria-label": label });
    input.addEventListener("input", () => {
      meta[key] = input.value.trim();
      editor.value = T.syncMeta(editor.value, meta);
      saveDraft();
    });
    return h("label", { class: "rb-field" }, h("span", { style: "display:flex;align-items:center;gap:6px" }, h("span", { class: "rb-label" }, label), helpBtn(ctx, key, editor)), input);
  };
  const sec = (key, label) => h("span", { class: "rb-sec-chip", role: "button", tabindex: "0", onClick: () => editor.reveal(FIND[key]) }, label, helpBtn(ctx, key, editor));
  const fileName = () => `${(meta.name || "plugin").replace(/[^\w.-]+/g, "_")}.js`;
  const node = h(
    "div",
    { style: "display:flex;flex-direction:column;gap:14px" },
    h("p", { class: "rb-p" }, "DA Interop이 들어간 플러그인을 바로 만들어요. 맨 위에는 스니펫, 맨 아래에는 등록 코드가 들어 있어요. ? 를 누르면 어디에 무엇을 넣는지 볼 수 있어요."),
    h("h3", { class: "rb-h3" }, "기본 정보"),
    h(
      "div",
      { class: "rb-card pad bordered", style: "display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:12px" },
      field("name", "플러그인 이름", "my_plugin"),
      field("displayName", "표시 이름", "내 플러그인"),
      field("version", "버전", "1.0.0"),
      field("id", "연동 id", "my-plugin"),
      h("div", { style: "grid-column:1/-1" }, field("description", "설명", "Dusk Atelier에 보일 한 줄 설명"))
    ),
    // 코드 칸: 위아래로 넉넉히 띄우고 선으로 구분해 스크롤하다가 바로 찾을 수 있게
    h(
      "div",
      { class: "rb-create-code", style: "display:flex;flex-direction:column;gap:12px;margin:26px 0;padding:22px 0;border-top:1px solid var(--rb-line);border-bottom:1px solid var(--rb-line)" },
      h(
        "div",
        { style: "display:flex;gap:8px;align-items:center;flex-wrap:wrap" },
        h("h3", { class: "rb-h3", style: "display:flex;align-items:center;gap:6px;margin-right:6px" }, icon("code", 18), "플러그인 코드"),
        sec("header", "① 머리말"),
        sec("snippet", "② 스니펫"),
        sec("body", "③ 본체"),
        sec("fields", "④ fields"),
        sec("presets", "presets"),
        sec("apply", "apply")
      ),
      editor.el
    ),
    h("h3", { class: "rb-h3" }, "검사·설치"),
    results,
    h(
      "div",
      { style: "display:flex;gap:8px;flex-wrap:wrap;align-items:center" },
      btn("검사", { icon: "check", onClick: () => runCheck() }),
      btn("설치", { kind: "primary", icon: "plus", onClick: () => installDraft(ctx, editor.value, meta, runCheck) }),
      btn("내려받기", { icon: "download", onClick: () => {
        if (runCheck().some((x) => x.level === "err")) return ctx.toast("오류를 먼저 고쳐 주세요", { error: true });
        download(fileName(), editor.value, "text/javascript");
      } }),
      helpBtn(ctx, "install", editor),
      h("span", { style: "flex:1" }),
      btn("처음부터 다시", { size: "sm", kind: "danger", icon: "refresh", onClick: async () => {
        if (!await confirmDialog(ctx.win, { title: "템플릿으로 되돌릴까요?", body: "지금 쓴 코드는 사라지고 위 칸의 이름으로 새 템플릿을 만들어요.", ok: "되돌리기", danger: true })) return;
        editor.value = T.buildTemplate(meta);
        saveDraft();
        replace(results);
      } })
    )
  );
  memo(ctx).createNode = node;
  return node;
}

async function installDraft(ctx, code, meta, runCheck) {
  const r = runCheck();
  if (r.some((x) => x.level === "err")) return ctx.toast("오류를 먼저 고쳐 주세요", { error: true });
  if (typeof ctx.api.setDatabase !== "function") return ctx.toast("이 RisuAI에서는 플러그인 안에서 설치할 수 없어요. 내려받아서 리스 설정 → 플러그인에서 가져와 주세요.", { error: true, seconds: 8 });
  const obj = T.toPluginObject(code);
  const before = (await ctx.api.getDatabase(["plugins"]).catch(() => null))?.plugins ?? [];
  const exists = before.some((p) => p.name === obj.name);
  if (!await confirmDialog(ctx.win, { title: `'${obj.displayName}' 플러그인을 설치할까요?`, body: `${exists ? "같은 이름의 플러그인이 있어서 덮어써요.\n" : ""}다음에 RisuAI가 한 번 더 확인 창을 띄워요. 허락해야 설치돼요.`, ok: "설치" })) return;
  try {
    await ctx.svc.serial(() => ctx.api.setDatabase({ plugins: [obj] }));
  } catch (err) {
    return ctx.toast(err?.message ?? String(err), { error: true });
  }
  const after = (await ctx.api.getDatabase(["plugins"]).catch(() => null))?.plugins ?? [];
  if (after.some((p) => p.name === obj.name && p.script === obj.script)) {
    ctx.toast(`'${obj.displayName}'을(를) 설치했어요. 실행되지 않으면 새로고침해 주세요.`, { seconds: 8 });
    memo(ctx).pluginsAt = 0;
  } else ctx.toast("설치되지 않았어요. 확인 창에서 취소했거나, 같은 코드가 이미 설치돼 있어요.", { error: true, seconds: 8 });
}
