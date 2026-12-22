// 기록 보기 (1.8.3 목업 3): 인물 위키 · 상황 · 시간선 · 열린 항목 · 관계 중 한 번에 한 구역만 보여 준다.
// 구역 칩에 개수를 붙이고(모바일 한 줄 가로 스크롤), PC는 왼쪽 구역 목록 + 오른쪽 내용. 채팅 고르기는 머리의 ▾ 하나.
import { renderBehind, behindCount } from "./plusui.js";
import { wkLayoutOf, ensureMemAddonCss } from "./memaddoncss.js";
import { h, replace } from "../../dom.js";
import { btn, loading, note } from "../../kit.js";
import { mem, loadBots, loadChats, countOf, loadFolder, fail, potOn } from "./common.js";
import { renderPeopleTab } from "./wikiview.js";
import { renderScenes } from "./scenes.js";
import { renderOpen, renderTimeline } from "./ledger.js";
import { openItems, timelineOf } from "../../../engine/memoryplus.js";
import { renderBotSettings } from "./settings.js";
// 2.5.0 새 위키 화면은 이 애드온 안에 든다(예전엔 코어가 ctx.ui2.memoryWiki로 넘겨 줌)
import { mountMemoryWiki } from "../../../ui2/screens/memhome/index.jsx";
import { loadUserName, watchUserName } from "./username.js";
import { renderWorld, worldCount } from "./worldtab.js";
import { wikiAreas, wikiPeople, NEW_TAB, OLD_TAB } from "./wikimodel.js";

// 2.4.0: 👤 인물 위키 · 🌍 세계 · 🎬 상황 · 🕰️ 시간선 · 🎭 뒤에서 · 📌 열린 항목 (관계 칸은 인물 위키 › 관계로 옮겨 뺌)
export const DETAIL_TABS = [["people", "👤 인물 위키"], ["world", "🌍 세계"], ["scenes", "🎬 상황"], ["timeline", "🕰️ 시간선"], ["behind", "🎭 뒤에서"], ["open", "📌 안 풀린 이야기"]];
const DRAW = { people: renderPeopleTab, world: renderWorld, scenes: renderScenes, timeline: renderTimeline, behind: renderBehind, open: renderOpen };

export async function renderMemoryDetail(ctx, host, { redraw }) {
  const m = mem(ctx), M = ctx.memory;
  const back = () => { m.page = "home"; redraw(); };
  const keepKit = !!ctx.ui2 && host.querySelector(":scope > .rb-mem-kit[data-wiki]");   // 12-21 새 위키를 다시 그릴 땐 화면을 비우지 않는다(보던 칸·스크롤 유지)
  if (!keepKit) replace(host, loading("불러오는 중", { rows: 4 }));
  await loadUserName(ctx);   // {{user}}를 페르소나 이름으로 보여 주려고(표시만)
  if (!host.__duskUser) host.__duskUser = watchUserName(host);
  const bots = await loadBots(ctx), bot = bots.find((b) => b.id === m.botId);
  if (!bot) { m.botId = ""; m.page = "home"; return redraw(); }
  const chats = await loadChats(ctx, bot);
  if (m.chatIndex >= chats.length) m.chatIndex = 0;
  const chatItem = chats[m.chatIndex];
  if (!chatItem) return replace(host, h("div", { class: "rb-mem2-head" }, btn("← 기억으로", { size: "sm", onClick: back })), h("div", { class: "rb-empty" }, "이 봇에는 채팅이 아직 없어요."));
  const view = await loadFolder(ctx, bot, chatItem);
  const { folder, backend, idx } = view, caps = M.capabilities(backend.id);
  const cycleOn = await M.flow?.settings?.().then((st) => { const r = st.rawSnapshot(); return r.features?.openness?.cycle === true && r.sexualDesireEnabled === true; }).catch(() => false);
  const advanced = potOn(idx.settings) && idx.settings.flow?.advanced === true && idx.settings.flow?.on === true;
  const env = { ctx, bot, chats, advanced, chatItem, folder, view, backend, caps, idx, cycleOn, redraw, redrawView: redraw, sess: M.runner?.session?.().calls ?? 0 };

  const chatRow = chats.length > 1 ? (chats.length > 12
    ? h("select", { class: "rb-input", "aria-label": "채팅 선택", onChange: (e) => { m.chatIndex = +e.target.value; m.personKey = ""; redraw(); } }, chats.map((c) => h("option", { value: c.index, selected: c.index === m.chatIndex }, `${c.name}${countOf(c)}`)))
    : h("div", { class: "rb-mem-chats", role: "tablist", "aria-label": "채팅 선택" }, chats.map((c) => h("button", { type: "button", class: "rb-chip", "aria-pressed": c.index === m.chatIndex ? "true" : "false", onClick: () => { m.chatIndex = c.index; m.personKey = ""; redraw(); } }, `${c.name}${c.count == null ? "" : " · " + c.count}`)))) : null;

  // 구역별 개수(칩에 표시)
  const counts = {
    people: Object.values(folder.people ?? {}).filter((p) => !p.orphan).length,
    world: (() => { try { return worldCount(folder); } catch { return 0; } })(),
    scenes: (folder.scenes ?? []).filter((x) => !x.orphan).length,
    timeline: (() => { try { return timelineOf(folder).length; } catch { return 0; } })(),
    open: (() => { try { return openItems(folder).length; } catch { return 0; } })(),
    behind: behindCount(folder),
  };
  if (!DRAW[m.tab]) m.tab = "people";
  const body = h("div", { class: "rb-mem-secbody", role: "tabpanel" });
  const worldOn = true;   // 11-23: 세계 탭은 늘 보인다(설정은 장소·소문·목표 기록만 켜고 끔). 꺼 두면 탭이 아예 없어 못 찾던 문제
  const tabBtns = DETAIL_TABS.filter(([id]) => id !== "world" || worldOn).map(([id, label]) => h("button", { type: "button", role: "tab", class: "rb-chip rb-mem-sectab", dataset: { sec: id }, "aria-selected": m.tab === id ? "true" : "false", "aria-pressed": m.tab === id ? "true" : "false", onClick: () => { if (m.tab === id) return; m.tab = id; if (id !== "people") m.personKey = ""; if (ctx.ui2?.memoryWiki && id !== "people") return redraw(); paintTabs(); drawSec(); } }, label, h("span", { class: "n" }, String(counts[id]))));
  const paintTabs = () => tabBtns.forEach((b) => { const on = b.dataset.sec === m.tab; b.setAttribute("aria-pressed", on ? "true" : "false"); b.setAttribute("aria-selected", on ? "true" : "false"); });
  let drawTok = 0;
  const drawSec = async () => {
    const tok = ++drawTok;
    replace(body, loading("불러오는 중", { rows: 3 }));
    const box = h("div", { class: "rb-mem-anchor", "data-sec": m.tab });
    try { await DRAW[m.tab](env, box); } catch (e) { fail(ctx)(e); }
    if (tok === drawTok) replace(body, box);
  };
  host.onscroll = null;
  const chatPick = chats.length > 1
    ? h("select", { class: "rb-input rb-mem-chatpick", "aria-label": "채팅 선택", onChange: (e) => { m.chatIndex = +e.target.value; m.personKey = ""; redraw(); } }, chats.map((c) => h("option", { value: c.index, selected: c.index === m.chatIndex }, `${c.index + 1}. ${c.name}${countOf(c)}`)))
    : h("span", { class: "rb-muted" }, chatItem.name ?? "");

  // 12-21 새 코어면 위키(인물 말고 다섯 구역)를 새 UI(ctx.ui2.memoryWiki)로 그린다. 값·동작은 옛 구역과 같다(wikimodel.js). 인물 구역은 아직 아래 옛 위키
  if (ctx.ui2) {
    ensureMemAddonCss(ctx);
    const bs = ctx.prefs.advanced ? h("details", { class: "rb-mem-man", open: "", slot: "dk-botset" }, h("summary", { style: "display:none" }, "이 봇의 세부 설정"), renderBotSettings(env)) : null;
    const model = {
      bot: bot.character.name || "이름 없는 캐릭터", chat: chatItem.name ?? "", back,
      chats: chats.map((c) => ({ index: c.index, name: `${c.name}${countOf(c)}` })), chatIndex: m.chatIndex, pickChat: (i) => { m.chatIndex = i; m.personKey = ""; redraw(); },
      area: NEW_TAB[m.tab] ?? "people", setArea: (a) => { m.tab = OLD_TAB[a] ?? "people"; m.wikiEdit = false; (m.wikiScroll ??= {})[a] = 0; redraw(); },
      edit: !!m.wikiEdit, setEdit: (v) => { m.wikiEdit = v; },   // 저장하면 화면을 다시 그리므로 편집 상태·보던 칸·스크롤은 m에 둔다
      counts: { people: counts.people, world: counts.world, scene: counts.scenes, timeline: counts.timeline, behind: counts.behind, open: counts.open },
      notices: [view.snapshot ? `스냅샷 ${new Date(folder.at_ms ?? 0).toLocaleString()} — 그 채팅을 열고 새로고침하면 갱신돼요.` : "", view.missing ? "이 채팅을 열면 볼 수 있어요." : ""].filter(Boolean),
      people: wikiPeople(folder), botSettings: !!bs,
      ...wikiAreas(env),
    };
    let kit = host.querySelector(":scope > .rb-mem-kit[data-wiki]");
    if (!kit) { kit = h("div", { class: "rb-mem-kit", "data-wiki": "" }); replace(host, kit); }
    host.removeAttribute("data-dk-skin");
    mountMemoryWiki(ctx, kit, model);
    const ak = model.area, y = m.wikiScroll?.[ak] ?? 0;
    kit.onscroll = () => { (m.wikiScroll ??= {})[ak] = kit.scrollTop; };
    if (y > 0) for (const t of [30, 120, 400]) setTimeout(() => { if (kit.isConnected && kit.scrollTop < y - 4) kit.scrollTop = y; }, t);
    for (const old of kit.querySelectorAll(':scope > [slot="dk-botset"], :scope > [slot="dk-people"], :scope > [data-wk-sec]')) old.remove();
    if (bs) kit.append(bs);
    // 인물 구역: 새 화면 틀(구역 탭·머리) 안에 원래 인물 위키를 그대로 비춘다(옛 CSS가 닿게 host 자식 + slot). 탭마다 새 화면으로 옮겨 가는 중
    if (m.tab === "people") {
      const pbox = h("div", { slot: "dk-people", class: "rb-mem-anchor", "data-sec": "people", "data-dk-skin": "2" });
      // 12-21 인물 위키도 새 화면으로: 인물 고르기 줄·표지·탭 줄은 새 코어가 그리고(wikiview·personv2가 값·동작을 넘김), 탭 안 칸은 원래 그대로 slot에
      if (ctx.ui2.wikiPeople) {
        let pw = null, ph = null;
        const push = () => kit.isConnected !== false && mountMemoryWiki(ctx, kit, { ...model, pw, ph });
        env.wikiNative = { people: (x) => { pw = x; push(); }, person: (x) => {
          // 시안 5 배치: 탭 안 칸(구역)마다 kit 바로 아래 slot="wk-n"으로 붙인다(옛 CSS가 닿게 data-dk-skin·rb-wk2를 감싼 채)
          if (x.secEls) { for (const o of kit.querySelectorAll(":scope > [data-wk-sec]")) o.remove(); kit.append(...x.secEls); }
          const { secEls, ...rest } = x; ph = rest; push(); } };
      }
      kit.append(pbox); try { await DRAW.people(env, pbox); } catch (e) { fail(ctx)(e); }
    }
    return;
  }
  ensureMemAddonCss(ctx);   // 구역 탭 가로 줄 등 개편 CSS(애드온이 붙임)
  if (ctx.ui2) host.setAttribute("data-dk-skin", "2"); else host.removeAttribute("data-dk-skin");   // 12-20 새 UI면 위키도 새 겉모양(WIKI_SKIN_CSS, 내용·배치는 그대로)
  const more = ctx.prefs.advanced ? h("details", { class: "rb-mem-man" }, h("summary", null, "이 봇의 세부 설정"), renderBotSettings(env)) : null;
  replace(host,
    h("div", { class: "rb-mem2-head rb-mem-dhead" }, btn("‹ 장기 기억", { size: "sm", onClick: back }), h("h2", { class: "rb-h2" }, bot.character.name || "이름 없는 캐릭터", h("span", { class: "rb-muted", style: "font-weight:500;font-size:14px;margin-left:6px" }, "기록 보기")), chatPick),
    view.snapshot ? note("warn", `스냅샷 ${new Date(folder.at_ms ?? 0).toLocaleString()} — 그 채팅을 열고 새로고침하면 갱신돼요.`) : null,
    view.missing ? note("warn", "이 채팅을 열면 볼 수 있어요.") : null,
    h("div", { class: ["rb-mem-dgrid", wkLayoutOf(m) && "rb-mem3"] },   // 개편 시안: 구역 탭을 위 가로 줄로
      h("div", { class: "rb-mem-tabs rb-mem-navtabs rb-mem-sectabs", role: "tablist", "aria-label": "이 채팅의 기억 구역" }, tabBtns),
      body),
    more);
  await drawSec();
}
