import { dbRead } from '../../data/dbcache.js';
import { FOLDER_COLORS, FOLDER_COLOR_CSS, FOLDER_COLOR_KO, colorFolder, createFolder2, deleteFolder2, folderOf, layout, moveChar, moveFolder, renameFolder2, setMembers } from '../../data/charorder.js';
import { newId } from '../../engine/util.js';
import { characterAssetKeys } from '../../engine/character.js';
import { createStore } from '../../engine/store.js';
import { Busy, isGenerating } from '../../engine/safety.js';
import { loadCharacters } from '../../data/modules.js';
import { fmtWhen, h, replace, vanish } from '../dom.js';
import { icon } from '../icons.js';
import { emptyState, badge, btn, trayBtn, tray, sortChips, sortLabel, sortShort, sortBy, fmtSize, confirmDialog, loading, folderDialog, folderPickPrefs, iconBtn, note, openMenu, promptDialog } from '../kit.js';
import { createMulti } from '../multiselect.js';
import { dragBadge, gripDrag } from '../sortable.js';
import { openCharAssets, openCharEditor } from './chareditor.js';
import { addProjects, findProject } from './dev.js';
import { isDev, openPatchMaker } from './devtools.js';
import { applyPatchFile, exportMyChanges } from './patchui.js';
import { createBotAndEdit } from './newbot.js';
import { introOf } from './intro.js';

var r2 = (ctx) => !globalThis.__duskOldUI && !!ctx.ui2;   // 12-21 새 UI(옛 코어·미리보기 '원래'면 옛 모양)
var hueOf = (s) => { let x = 7; for (const ch of String(s ?? "")) x = (x * 131 + ch.codePointAt(0) * 17) % 997; return (x * 137) % 360; };
var COARSE = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
// 카드 크기: 채팅 기록을 뺀 캐릭터 데이터의 크기 (에셋 파일 자체는 포함하지 않음)
function cardSize(c) {
  try {
    const { chats, ...rest } = c;
    return new TextEncoder().encode(JSON.stringify(rest)).length;
  } catch {
    return 0;
  }
}
function charSummary(c, i) {
  return {
    i,
    chaId: c.chaId,
    name: c.name ?? "",
    type: c.type,
    image: c.image,
    creator: c.creator,
    version: c.characterVersion,
    lore: (c.globalLore ?? []).length,
    assets: characterAssetKeys(c).length,
    chats: (c.chats ?? []).length,
    modules: c.modules ?? [],
    streaming: isGenerating(c),
    desc: (c.creatorNotes || c.desc || "").slice(0, 400),
    size: null
  };
}
/** 봇 하나를 저장한 뒤: 전체를 다시 읽지 않고 그 봇만 목록에 바로 반영한다 */
export function patchSavedChar(ctx, index, saved) {
  const st = ctx.state;
  st.charSizeDirty = true;
  st.charsAt = Date.now();   // 신고 #320-21: 저장 전에 시작한 뒤 새로 고침이 늦게 끝나 방금 저장한 이름을 옛것으로 되돌렸다 → 그 읽기는 버린다
  if (!st.chars || !saved || saved.trashTime) {
    st.charsDirty = true;
  } else {
    const next = charSummary(saved, index);
    const at = st.chars.findIndex((c) => c.chaId === next.chaId);
    if (at >= 0) st.chars[at] = next;
    else st.charsDirty = true;
  }
  if (ctx.state.tab === "characters") ctx.refresh();
}
export async function renderCharacters(ctx) {
  const st = ctx.state;
  // 오래된 목록: 먼저 있는 걸로 그리고, 뒤에서 새로 읽어 바뀌었으면 다시 그린다
  if (st.chars && !st.charsDirty && st.charsBg) {
    st.charsBg = false;
    const sig = (l) => l.map((c) => [c.chaId, c.name, c.chats, c.modules.join(","), c.streaming].join("\u0001")).join("\u0002");
    const before = sig(st.chars);
    const at = st.charsAt;
    setTimeout(async () => {
      try {
        // 신고 #320-20: 창을 다시 열 때마다 뒤에서 모든 봇을 채팅까지 한꺼번에 읽어 그동안 리스가 멈췄다 → 12개씩, 사이사이 쉬면서, 읽자마자 목록에 쓸 것만 남긴다
        // 저장하는 동안은 쉬고(#320-21), 탭을 옮기거나 다른 곳에서 새로 읽었으면 그만둔다(다음에 이 탭을 열 때 다시)
        const stale = () => st.charsAt !== at || st.charsDirty;
        const got = await fetchCharsQuiet(ctx, async () => { do { await new Promise((r) => setTimeout(r, ctx.api.isWriting?.() ? 150 : 24)); } while (ctx.api.isWriting?.()); return !stale() && ctx.state.tab === "characters"; });
        if (stale()) return;
        if (!got) { st.charsBg = true; return; }
        applyChars(ctx, got.db, got.lc);
        if (ctx.state.tab === "characters" && sig(st.chars) !== before) renderCharacters(ctx);
      } catch {
      }
    }, 0);
  }
  if (!st.chars || st.charsDirty) {
    replace(ctx.main, loading("캐릭터를 불러오는 중", { rows: 7 }));
    const { lc, db } = await fetchCharsStaged(ctx);
    applyChars(ctx, db, lc);
  }
  return drawCharacters(ctx);
}
// 처음 읽을 때(캐시 없음) 봇이 많으면 한 번에 통째로 받지 않고 단계별로 읽는다(1.8.3, '응답 없음' 방지):
// 순서 → 모듈 → 봇을 12개씩(사이사이 화면에 숨 쉴 틈) — 24개가 모이면 일단 목록을 보여 주고 끝나면 다시 그린다.
// 다 읽으면 캐시에 넣어 다른 탭이 다시 읽지 않게 한다. 봇이 적거나 캐시가 있으면 평소처럼 읽는다.
var STAGE_MIN = 30, STAGE_SHOW = 24;
async function fetchCharsStaged(ctx) {
  const api = ctx.api;
  if (typeof api.hasDbCache !== "function" || api.hasDbCache(["characters"])) return fetchChars(ctx);
  let order = [];
  try { order = (await api.getDatabase(["characterOrder"]))?.characterOrder ?? []; } catch { return fetchChars(ctx); }
  const count = (o) => (Array.isArray(o) ? o.reduce((n, x) => n + (typeof x === "string" ? 1 : x && Array.isArray(x.data) ? count(x.data) : 0), 0) : 0);
  if (count(order) < STAGE_MIN) return fetchChars(ctx);
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const modules = (await dbRead(api, ["modules"], { modules: ["id", "name"] }))?.modules ?? [];
  await tick();
  let shown = false;
  const lc = await loadCharacters(api, undefined, { onBatch: (list) => {
    if (shown || list.length < STAGE_SHOW || ctx.state.tab !== "characters") return;
    shown = true;
    applyChars(ctx, { characterOrder: order, modules, characters: null }, { list: list.slice(), unloaded: 0 });
    drawCharacters(ctx).catch(() => {});
  } });
  api.storeDbCache?.(["characters"], { characters: lc.list });
  return { lc, db: { characters: lc.list, modules, characterOrder: order } };
}
async function fetchCharsQuiet(ctx, rest) {
  const api = ctx.api;
  if (api.hasDbCache?.(["characters"])) return fetchChars(ctx);   // 다른 탭이 이미 읽어 둔 것이 있으면 그것으로
  const order = (await api.getDatabase(["characterOrder"]))?.characterOrder ?? [];
  const modules = (await dbRead(api, ["modules"], { modules: ["id", "name"] }))?.modules ?? [];
  const lc = await loadCharacters(api, undefined, { map: (c, i) => (c.trashTime ? { chaId: c.chaId, gone: true } : charSummary(c, i)), rest });
  return lc && { lc: { list: [], unloaded: lc.unloaded }, db: { modules, characterOrder: order, summaries: lc.list.filter((c) => c && !c.gone) } };
}
async function fetchChars(ctx) {
  const db = await dbRead(ctx.api, ["characters", "modules", "characterOrder"], { modules: ["id", "name"] });
  const lc = await loadCharacters(ctx.api, db?.characters);
  return { lc, db };
}
function applyChars(ctx, db, lc) {
  const st = ctx.state;
  {
    st.charOrder = Array.isArray(db?.characterOrder) ? db.characterOrder : [];
    db.characters = lc.list;
    st.charsUnloaded = lc.unloaded;
    st.chars = db.summaries ?? (db?.characters ?? []).map((c, i) => c && !c.trashTime ? charSummary(c, i) : null).filter(Boolean);
    st.charModNames = new Map((db?.modules ?? []).map((m) => [m.id, m.name]));
    st.charsDirty = false;
    st.charSizeDirty = true;
    st.charsAt = Date.now();
    st.charOrderStale = false;
  }
}
async function drawCharacters(ctx) {
  const st = ctx.state;
  if (st.charOrderStale) {
    st.charOrderStale = false;
    try {
      const o = (await ctx.api.getDatabase(["characterOrder"]))?.characterOrder;
      if (Array.isArray(o)) st.charOrder = o;
    } catch {
    }
  }
  const q = st.search.trim().toLowerCase();
  const filtering = !!q;
  const sort = ctx.prefs.ui?.charSort ?? null;
  // 전체 캐릭터 JSON 크기는 기본 목록 렌더링에서 계산하지 않는다. 크기 정렬을 고른 경우에만 읽는다.
  if (sort?.key === "size" && st.charSizeDirty !== false) {
    const { lc } = await fetchChars(ctx);
    const sizes = new Map(lc.list.filter(Boolean).map((c) => [c.chaId, cardSize(c)]));
    for (const c of st.chars) c.size = sizes.get(c.chaId) ?? 0;
    st.charSizeDirty = false;
  }
  st.charSorted = !!sort;
  const srt = (arr, get) => sortBy(arr, sort, (x) => get(x)?.name ?? "", (x) => get(x)?.size ?? 0);
  const list = srt(st.chars, (c) => c).filter((c) => !q || c.name.toLowerCase().includes(q) || String(c.creator ?? "").toLowerCase().includes(q));
  ctx.setNavCount("characters", st.chars.length);
  if (!st.charSel || !st.chars.some((c) => c.chaId === st.charSel)) st.charSel = list[0]?.chaId ?? null;
  // 2.2.0(4번 B): 기본은 카드 갤러리(게이지로 카드 크기), 옆 버튼으로 목록 보기. 줄 DOM은 같고 모양만 CSS로 바꾼다(끌기·폴더·여러 개 고르기 그대로).
  // 12-21(사용자): 폰은 목록형이 기본. 폰·PC 보기는 따로 기억한다(폰: charViewM)
  const vKey = ctx.isMobile() ? "charViewM" : "charView";
  const gallery = (ctx.prefs.ui?.[vKey] ?? (ctx.isMobile() ? "list" : "grid")) !== "list";
  const cardPx = Math.min(260, Math.max(110, Number(ctx.prefs.ui?.charCard) || 160));
  const box = h("div", { class: ["rb-list rb-scroll", gallery && "rb-chargal"], role: "listbox", "aria-label": "캐릭터 목록", style: `padding-top:12px;--cg:${cardPx}px` });
  const lazy = ctx.assets.lazy(box);
  const byId = new Map(st.chars.map((c) => [c.chaId, c]));
  const collapsed = ctx.prefs.meta.charFoldersCollapsed ?? {};
  const mu = multiOf2(ctx);
  if (filtering) mu.clear();
  const rowBtn = (label, ic, run) => {
    const b = btn(label, { size: "sm", icon: ic, onClick: (ev) => {
      ev.stopPropagation();
      return Promise.resolve(run()).catch((e) => ctx.toast(e?.message ?? String(e), { error: true }));   // 약속을 돌려줘야 여는 동안 단추가 잠긴다(#320-4)
    } });
    b.classList.add("rb-rowedit");
    return b;
  };
  const rowOf = (c) => {
    const img = c.image ? h("img", { alt: "", dataset: { path: c.image, ext: "png" }, style: "width:40px;height:40px;border-radius:12px;object-fit:cover;background:var(--rb-surf2);flex-shrink:0" })
      // 12-21 새 UI: 그림 없는 봇은 이름 첫 글자 + 이름에서 고른 색 그라데이션(옛 UI는 사람 아이콘)
      : r2(ctx) ? h("span", { class: "rb-cface", style: `--h:${hueOf(c.name)};width:40px;height:40px;border-radius:12px;flex-shrink:0`, "aria-hidden": "true" }, (c.name || "?").trim().slice(0, 1))
      : h("span", { style: "width:40px;height:40px;border-radius:12px;background:var(--rb-surf2);display:flex;align-items:center;justify-content:center;color:var(--rb-mute);flex-shrink:0" }, icon("character", 18));
    const grip = filtering ? null : h("span", { class: "grip", title: "끌어서 순서 바꾸기·폴더에 넣기 · Ctrl/⌘·Shift+클릭으로 여러 개", "aria-hidden": "true" }, icon("grip", 14));
    const mcb = filtering ? null : h("span", { class: "rb-mcb", role: "checkbox", "aria-checked": "false", "aria-label": `${c.name} 고르기` });
    const row2 = h(
      "div",
      {
        class: ["rb-row", st.justMoved?.includes(c.chaId) && "just-moved"],
        role: "option",
        tabindex: "0",
        "aria-selected": st.charSel === c.chaId ? "true" : "false",
        dataset: filtering ? { id: c.chaId } : sort ? { id: c.chaId, pick: c.chaId } : { id: c.chaId, dropRow: c.chaId, pick: c.chaId },
        onClick: (ev) => {
          if (!filtering && mu.click(ev, c.chaId, st.charSel)) return;
          st.charSel = c.chaId;
          box.querySelectorAll(".rb-row").forEach((r) => r.setAttribute("aria-selected", "false"));
          row2.setAttribute("aria-selected", "true");
          // 일반 모드: 오른쪽 패널 없이, 모바일은 이름을 누르면 편집. 상세 패널은 개발자 모드에서만.
          if (!isDev(ctx)) {
            if (ctx.isMobile()) openCharEditor(ctx, c.i, c.chaId).catch((e) => ctx.toast(e?.message ?? String(e), { error: true }));
            return;
          }
          detail2(ctx, c);
          if (ctx.isMobile()) ctx.openSheet();
        },
        onKeydown: (ev) => {
          if (ev.target === row2 && (ev.key === "Enter" || ev.key === " ")) {
            ev.preventDefault();
            row2.click();
          }
        }
      },
      mcb,
      grip,
      img,
      h(
        "div",
        { class: "txt" },
        h("div", { class: "ttl" }, h("span", { class: "name" }, c.name || "(이름 없음)"), c.type === "group" && badge("그룹", "mute"), c.streaming && badge("응답 생성 중", "warn")),
        h("span", { class: "meta" }, [c.creator && `제작자 ${c.creator}`, `로어 ${c.lore}`, `에셋 ${c.assets}`, `채팅 ${c.chats}`, sort?.key === "size" && fmtSize(c.size)].filter(Boolean).join(" · "))
      ),
      // 1.8.3(목업 4): 줄에는 '편집'과 ···만. AI로 다듬기·에셋·폴더 이동은 ··· 메뉴에.
      rowBtn("편집", "edit", () => openCharEditor(ctx, c.i, c.chaId)),
      iconBtn("more", `${c.name} 메뉴`, { onClick: (ev) => {
        ev.stopPropagation();
        charMenu(ctx, c, ev.currentTarget);
      } })
    );
    if (grip) gripDrag({
      grip,
      row: row2,
      root: box,
      scroller: box,
      count: () => mu.dragIds(c.chaId).length,
      skip: (t) => mu.dragIds(c.chaId).includes(t.getAttribute("data-drop-row")),
      onDrop: (d) => {
        const ids = mu.dragIds(c.chaId);
        st.justMoved = ids;
        return saveOrder(ctx, (o) => moveChar(o, ids, d), ids.length > 1 ? `봇 ${ids.length}개를 옮겼어요` : null);
      }
    });
    if (img.tagName === "IMG") lazy.observe(img);
    return row2;
  };
  if (filtering) {
    for (const c of list.slice(0, 600)) box.appendChild(rowOf(c));
  } else {
    let shown = 0;
    const items = layout(st.charOrder, st.chars.map((c) => ({ chaId: c.chaId })));
    if (sort) {
      // 폴더 안은 폴더 안끼리, 폴더 밖은 밖끼리. 폴더 자리는 그대로 두고 봇 자리만 다시 채운다
      const get = (id) => byId.get(id);
      for (const it of items) if (it.type === "folder") it.ids = srt(it.ids, get);
      const top = srt(items.filter((x) => x.type === "char").map((x) => x.id), get);
      let k = 0;
      for (const it of items) if (it.type === "char") it.id = top[k++];
    }
    const hasFolders = items.some((x) => x.type === "folder");
    for (const it of items) {
      if (shown > 600) break;
      if (it.type === "char") {
        const c = byId.get(it.id);
        if (c) {
          box.appendChild(rowOf(c));
          shown++;
        }
        continue;
      }
      const f = it.folder, open = !collapsed[f.id];
      const color = FOLDER_COLOR_CSS[f.color] ?? "var(--rb-sub)";
      const head = h(
        "div",
        { style: "display:flex;align-items:center;gap:4px", dataset: { dropFolder: f.id } },
        h(
          "button",
          { type: "button", class: "rb-folder", "aria-expanded": open ? "true" : "false", onClick: () => {
            ctx.svc.meta((m) => {
              m.charFoldersCollapsed ??= {};
              if (open) m.charFoldersCollapsed[f.id] = true;
              else delete m.charFoldersCollapsed[f.id];
            }).catch(() => {
            });
            if (!open) st.justOpened = f.id;
            renderCharacters(ctx);
          } },
          h("span", { class: "chev" }, icon("chevron", 14)),
          h("span", { style: { color, display: "flex" } }, icon("folder", 16)),
          h("b", null, f.name || "(이름 없는 폴더)"),
          h("small", null, String(it.ids.length))
        ),
        iconBtn("more", `${f.name} 폴더 메뉴`, { onClick: (e) => charFolderMenu(ctx, f, e.currentTarget) })
      );
      box.appendChild(head);
      if (open) {
        const body = h("div", { class: ["rb-folder-body", st.justOpened === f.id && "just-opened"] });
        for (const id of it.ids) {
          const c = byId.get(id);
          if (c) {
            body.appendChild(rowOf(c));
            shown++;
          }
        }
        if (!it.ids.length) body.appendChild(h("div", { class: "rb-muted", style: "padding:8px 10px" }, "봇을 여기로 끌어다 놓으세요"));
        box.appendChild(body);
      }
    }
    if (hasFolders) {
      const outside = h("div", { class: "rb-label", style: "padding:14px 12px 6px;border-radius:10px", dataset: { dropFolder: "" } }, "여기에 놓으면 폴더 밖으로");
      box.appendChild(outside);
    }
  }
  if (!list.length) box.appendChild(st.chars.length ? h("div", { class: "rb-empty" }, "찾는 캐릭터가 없어요.") : emptyState({ icon: "character", title: "아직 캐릭터가 없어요", text: "캐릭터 파일을 가져오면 폴더로 정리하고 에셋·로어북을 다듬을 수 있어요.", actions: [{ label: "파일 가져오기", icon: "upload", onClick: () => ctx.legacy.open() }] }));
  const keep = ctx.main.querySelector(".rb-list")?.scrollTop ?? 0;
  const bar = h("div", { class: "rb-pickbar", role: "toolbar", "aria-label": "고른 봇" });
  const openTray = () => {
    st.charTray = !st.charTray;
    renderCharacters(ctx);
  };
  const sortTray = st.charTray ? tray(
    ...sortChips(sort, (next) => {
      ctx.prefs.saveUi({ charSort: next }).catch(() => {
      });
      renderCharacters(ctx);
    }),
    h("span", { class: "rb-muted", style: "font-size:12px;white-space:nowrap" }, sort ? "폴더마다 따로 정렬해요 · 끌어서 순서 바꾸기는 원래대로에서" : "끌어서 정한 순서예요")
  ) : null;
  // 1.8.3(목업 4): 도구는 한 줄 — 정렬·폴더·개수(밖에 그대로) · 'AI로 봇 만들기' · '＋ 새 봇' · ···(선택·가져오기)
  const aiBot = !ctx.ext?.get("svc", "aibuild") ? null : btn("AI로 봇 만들기", { size: "sm", kind: "primary", icon: "sparkle", onClick: () => createBotAndEdit(ctx, { tab: "ai" }) });
  const newBot = btn("새 봇", { size: "sm", icon: "plus", onClick: async () => {
    const name = await promptDialog(ctx.win, { title: "새 봇", label: "봇 이름", value: "새 봇" });
    if (name?.trim()) createBotAndEdit(ctx, { name });
  } });
  const toolMore = iconBtn("more", "캐릭터 더 보기", { id: "rb-char-more", onClick: (ev) => openMenu(ctx.win, ev.currentTarget, [
    filtering ? null : { label: mu.active ? "선택 끝" : "여러 개 선택하기", icon: "check", onClick: () => mu.setMode(!mu.active) },
    { label: "가져오기", icon: "upload", onClick: () => ctx.legacy.open() }
  ]) });
  // '선택 끝'을 바로 누를 수 있게: 선택 중일 때만 버튼으로 보인다
  const pickEnd = filtering ? null : btn("선택 끝", { size: "sm", icon: "check", id: "rb-pick-toggle", onClick: () => mu.setMode(false) });
  if (pickEnd) pickEnd.hidden = !mu.active;
  const sizeIn = gallery ? h("input", { type: "range", class: "rb-cgsize", id: "rb-char-size", min: "110", max: "260", step: "10", value: String(cardPx), "aria-label": "카드 크기", title: "카드 크기" }) : null;
  sizeIn?.addEventListener("input", () => box.style.setProperty("--cg", `${sizeIn.value}px`));
  sizeIn?.addEventListener("change", () => ctx.prefs.saveUi({ charCard: Number(sizeIn.value) }).catch(() => {}));
  const viewBtn = iconBtn(gallery ? "list" : "grid", gallery ? "목록으로 보기" : "카드로 보기", { id: "rb-char-view", onClick: () => {
    ctx.prefs.saveUi({ [vKey]: gallery ? "list" : "grid" }).catch(() => {});
    if (ctx.prefs.ui) ctx.prefs.ui[vKey] = gallery ? "list" : "grid";
    renderCharacters(ctx);
  } });
  const viewBox = h("div", { class: "rb-charview" }, sizeIn, viewBtn);
  const makeRow = ctx.isMobile() ? h("div", { class: "rb-chips", style: "flex-wrap:nowrap;overflow:visible" }, aiBot, newBot, h("div", { class: "rb-spacer" }), toolMore) : null;
  replace(ctx.main, introOf(ctx, "characters"), h(
    "div",
    { class: "rb-chips" },
    trayBtn("정렬", { icon: "preset", value: sortShort(sort), title: sortLabel(sort), open: !!st.charTray, active: !!sort, onClick: openTray }),
    btn("폴더", { size: "sm", icon: "folderPlus", onClick: () => newCharFolder(ctx) }),
    h("span", { class: "rb-muted", style: "white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;flex:0 1 auto" }, `캐릭터 ${st.chars.length}명${list.length > 600 ? " · 앞쪽 600명만 표시 (검색으로 좁혀 보세요)" : ""}${st.charsUnloaded ? ` · 앱이 아직 불러오는 중인 봇 ${st.charsUnloaded}명은 빠져 있어요` : ""}`),
    st.charsUnloaded ? btn("새로 고침", { size: "sm", icon: "refresh", onClick: () => {
      st.charsDirty = true;
      renderCharacters(ctx);
    } }) : null,
    h("div", { class: "rb-spacer" }),
    viewBox,
    pickEnd,
    ...ctx.isMobile() ? [] : [aiBot, newBot, toolMore]
  ), makeRow, sortTray, bar, box, h("p", { class: "rb-muted rb-list-hint" }, gallery ? "카드의 ··· 에서 ‘AI로 다듬기’·에셋 관리·폴더로 옮기기 등을 해요. 게이지로 카드 크기를 바꿔요." : "줄의 ··· 에서 ‘AI로 다듬기’·에셋 관리·폴더로 옮기기 등을 해요."));
  // 지금 열린 채팅의 봇에 '지금 채팅' 라벨(늦게 와도 그 줄에만 붙인다)
  ctx.memory?.switches?.currentChat?.().then((cur) => {
    const row = cur && box.querySelector(`.rb-row[data-id="${CSS.escape(String(cur.chaId))}"] .ttl`);
    if (row && !row.querySelector(".rb-curchat")) { const b = badge("지금 채팅", "ok"); b.classList.add("rb-curchat"); row.appendChild(b); }
  }).catch(() => {});
  box.scrollTop = keep;
  st.justOpened = null;
  st.justMoved = null;
  mu.bar = bar;
  mu.attach(box);
  paintBar2(ctx);
  const sel = st.chars.find((c) => c.chaId === st.charSel);
  if (!isDev(ctx)) return;
  if (sel) detail2(ctx, sel);
  else ctx.showDetail(h("div", { class: "rb-empty" }, "캐릭터를 고르면 여기에 자세히 보여요."));
}
var orderQ = Promise.resolve();
function saveOrder(ctx, fn, done) {
  const st = ctx.state;
  const next = fn(st.charOrder ?? []);
  st.charOrder = next;
  renderCharacters(ctx);
  if (done) ctx.toast(done);
  const p = orderQ.then(async () => {
    const fresh = (await ctx.api.getDatabase(["characterOrder"]))?.characterOrder;
    const out = Array.isArray(fresh) ? fn(fresh) : st.charOrder;
    await ctx.api.setDatabaseLite({ characterOrder: out });
    if (JSON.stringify(out) !== JSON.stringify(st.charOrder)) {
      st.charOrder = out;
      if (st.tab === "characters") renderCharacters(ctx);
    }
  }).catch(async (e) => {
    ctx.toast(`순서를 저장하지 못했어요: ${e?.message ?? e}`, { error: true });
    try {
      const cur = (await ctx.api.getDatabase(["characterOrder"]))?.characterOrder;
      if (Array.isArray(cur)) {
        st.charOrder = cur;
        renderCharacters(ctx);
      }
    } catch {
    }
  });
  orderQ = p;
  return p;
}
function multiOf2(ctx) {
  ctx.state.charMulti ??= createMulti({ onChange: () => paintBar2(ctx) });
  return ctx.state.charMulti;
}
function paintBar2(ctx) {
  const mu = multiOf2(ctx), bar = mu.bar;
  if (!bar) return;
  const tb = ctx.main.querySelector("#rb-pick-toggle");
  if (tb) tb.hidden = !mu.active;   // 1.8.3: '선택'은 ··· 메뉴로 옮겼고, 이 버튼은 선택 중에 '선택 끝'으로만 보인다
  bar.hidden = !mu.active;
  if (!mu.active) {
    bar.replaceChildren();
    return;
  }
  const n = mu.sel.size;
  const visible = () => [...ctx.main.querySelectorAll(".rb-list [data-pick]")].map((r) => r.dataset.pick);
  bar.replaceChildren(
    h("b", null, n ? `${n}개 고름` : "고를 봇을 누르세요"),
    btn("폴더로", { size: "sm", icon: "folder", disabled: !n, onClick: (ev) => {
      const ids = mu.ordered();
      const folders = (ctx.state.charOrder ?? []).filter((x) => x && typeof x === "object" && Array.isArray(x.data));
      openMenu(ctx.win, ev.currentTarget, [
        ...folders.map((f) => ({ label: f.name || "(이름 없는 폴더)", icon: "folder", onClick: () => saveOrder(ctx, (o) => moveChar(o, ids, { folderId: f.id }), `봇 ${ids.length}개를 '${f.name}'(으)로 옮겼어요`) })),
        folders.length ? "sep" : null,
        { label: "새 폴더…", icon: "folderPlus", onClick: async () => {
          const name = await promptDialog(ctx.win, { title: "새 봇 폴더", label: `고른 봇 ${ids.length}개를 넣어요`, placeholder: "폴더 이름" });
          if (name?.trim()) saveOrder(ctx, (o) => createFolder2(o, { id: "df_" + newId().slice(0, 10), name: name.trim(), ids }), `'${name.trim()}' 폴더를 만들었어요 (봇 ${ids.length}개)`);
        } }
      ].filter(Boolean));
    } }),
    btn("폴더 밖으로", { size: "sm", disabled: !n, onClick: () => {
      const ids = mu.ordered();
      saveOrder(ctx, (o) => moveChar(o, ids, { folderId: null }));
    } }),
    btn("보이는 것 모두", { size: "sm", onClick: () => {
      const v = visible();
      mu.set(v.every((id) => mu.has(id)) ? [] : v);
    } }),
    iconBtn("x", "고르기 끝내기", { onClick: () => mu.clear() })
  );
}
function charItems(ctx) {
  return ctx.state.chars.map((c) => {
    const f = folderOf(ctx.state.charOrder, c.chaId);
    return { id: c.chaId, label: c.name, folder: f?.id ?? null, sub: [f ? `지금: ${f.name}` : "폴더 없음", c.creator && `제작자 ${c.creator}`].filter(Boolean).join(" · ") };
  });
}
async function newCharFolder(ctx) {
  const r = await folderDialog(ctx.win, { title: "새 봇 폴더", items: charItems(ctx), noun: "봇", ...folderPickPrefs(ctx) });
  if (!r) return;
  await saveOrder(ctx, (o) => createFolder2(o, { id: "df_" + newId().slice(0, 10), name: r.name, ids: r.ids }), `'${r.name}' 폴더를 만들었어요${r.ids.length ? ` (봇 ${r.ids.length}개)` : ""}. RisuAI 사이드바에도 같은 폴더가 생겨요.`);
}
function charFolderMenu(ctx, f, anchor) {
  openMenu(ctx.win, anchor, [
    { label: "넣을 봇 고르기…", icon: "plus", onClick: async () => {
      const r = await folderDialog(ctx.win, { title: `'${f.name}' 폴더에 넣을 봇`, items: charItems(ctx), checked: [...f.data], ok: "저장", withName: false, noun: "봇", current: f.id, ...folderPickPrefs(ctx) });
      if (r) await saveOrder(ctx, (o) => setMembers(o, f.id, r.ids));
    } },
    { label: "이름 바꾸기", icon: "edit", onClick: async () => {
      const n = await promptDialog(ctx.win, { title: "폴더 이름", value: f.name });
      if (n?.trim()) await saveOrder(ctx, (o) => renameFolder2(o, f.id, n.trim()));
    } },
    { label: "폴더 색", icon: "palette", onClick: async () => {
      const c = await new Promise((res) => openMenu(ctx.win, anchor, FOLDER_COLORS.map((k) => ({ label: FOLDER_COLOR_KO[k], icon: "folder", onClick: () => res(k) }))));
      if (c) await saveOrder(ctx, (o) => colorFolder(o, f.id, c));
    } },
    { label: "위로", icon: "up", onClick: () => saveOrder(ctx, (o) => moveFolder(o, f.id, -1)) },
    { label: "아래로", icon: "down", onClick: () => saveOrder(ctx, (o) => moveFolder(o, f.id, 1)) },
    "sep",
    { label: "폴더 삭제 (봇은 남음)", icon: "trash", danger: true, onClick: async () => {
      if (await confirmDialog(ctx.win, { title: `'${f.name}' 폴더를 지울까요?`, body: "안에 있던 봇은 폴더 밖으로 나와요. 봇은 지워지지 않아요.", ok: "폴더 삭제", danger: true })) await saveOrder(ctx, (o) => deleteFolder2(o, f.id));
    } }
  ]);
}
function detail2(ctx, c) {
  const st = ctx.state;
  const stat = (label, v) => h("div", { class: "rb-stat" }, h("small", null, label), h("b", null, String(v)));
  const timeline = h("div", { style: "display:flex;flex-direction:column;gap:8px" });
  const full = async () => {
    const cur = await ctx.api.getCharacterFromIndex(c.i);
    if (!cur || cur.chaId !== c.chaId) throw new Error("캐릭터를 다시 찾지 못했어요. 목록을 새로 고쳐 주세요.");
    return cur;
  };
  ctx.showDetail(
    h(
      "div",
      { style: "display:flex;flex-direction:column;gap:6px" },
      c.creator ? h("span", { style: "font-size:12px;color:var(--rb-acc-text)" }, c.creator + (c.version ? ` · ${c.version}` : "")) : null,
      h("h2", { class: "rb-h2" }, c.name || "(이름 없음)"),
      c.desc ? h("p", { class: "rb-p", style: "white-space:pre-line;max-height:120px;overflow:auto" }, c.desc) : null,
      c.streaming ? note("warn", "지금 응답을 생성하는 중이에요. 끝난 뒤에 업데이트할 수 있어요.") : null
    ),
    h("div", { class: "rb-stats" }, stat("로어북", c.lore), stat("에셋", c.assets), stat("채팅", c.chats), stat("연결 모듈", c.modules.length)),
    h(
      "div",
      { class: "rb-field" },
      h("span", { class: "rb-label" }, "연결된 모듈"),
      h("div", { class: "rb-card" }, c.modules.length ? c.modules.map((id) => h(
        "div",
        { class: "rb-kv" },
        h("span", null, st.charModNames.get(id) ?? "(꺼졌거나 없는 모듈)"),
        h("a", { href: "#", style: "font-size:12px;color:var(--rb-acc-text)", onClick: (ev) => {
          ev.preventDefault();
          st.modSel = id;
          ctx.go("modules");
        } }, "열기")
      )) : h("div", { class: "rb-kv" }, h("span", { class: "rb-muted" }, "연결된 모듈이 없어요")))
    ),
    h("div", { class: "rb-field" }, h(
      "div",
      { style: "display:flex;align-items:center" },
      h("span", { class: "rb-label", style: "flex:1" }, "버전 타임라인"),
      h("a", { href: "#", style: "font-size:12px;color:var(--rb-acc-text)", onClick: (ev) => {
        ev.preventDefault();
        st.histTarget = c.chaId;
        ctx.go("history");
      } }, "전체 보기")
    ), timeline),
    h("div", { style: "flex:1" }),
    r2(ctx) ? h("span", { class: "rb-actlbl" }, "고치기") : null,
    h(
      "div",
      { class: "rb-actrow", style: "display:flex;gap:8px;flex-wrap:wrap" },
      btn("편집", { kind: "primary", size: "lg", icon: "edit", onClick: () => openCharEditor(ctx, c.i, c.chaId).catch((e) => ctx.toast(e?.message ?? String(e), { error: true })) }),
      btn("에셋", { size: "lg", icon: "image", onClick: () => openCharAssets(ctx, c.i, c.chaId).catch((e) => ctx.toast(e?.message ?? String(e), { error: true })) }),
      r2(ctx) ? null : btn("삭제", { kind: "danger", size: "lg", icon: "trash", onClick: () => removeCharacter(ctx, c) })
    ),
    r2(ctx) ? h("span", { class: "rb-actlbl" }, "새 버전 받기 · 제작자용") : null,
    h(
      "div",
      { class: "rb-actrow", style: "display:flex;gap:8px;flex-wrap:wrap" },
      btn("업데이트 가져오기", { size: "lg", icon: "upload", onClick: () => ctx.legacy.open() }),
      isDev(ctx) ? btn(findProject(ctx, "character", c.chaId) ? "개발 탭에서 보기" : "개발 목록에 넣기", { size: "lg", icon: "code", onClick: async () => {
        await addProjects(ctx, [{ kind: "character", id: c.chaId }]);
        ctx.state.devSel = `c:${c.chaId}`;
        ctx.go("dev");
      } }) : null,
      isDev(ctx) ? btn("패치 만들기", { size: "lg", icon: "code", onClick: () => openPatchMaker(ctx, { kind: "character", key: `c:${c.chaId}`, i: c.i, chaId: c.chaId, name: c.name }) }) : btn("내 수정 내보내기", { size: "lg", icon: "download", onClick: async () => {
        try {
          await exportMyChanges(ctx, "character", await full());
        } catch (e) {
          ctx.toast(e.message, { error: true });
        }
      } }),
      btn("패치 적용", { size: "lg", icon: "refresh", onClick: () => applyPatchFile(ctx, "character", full, async (res) => {
        const last2 = await full();
        if (isGenerating(last2)) throw new Busy();
        await ctx.api.setCharacterToIndex(c.i, { ...res, chats: last2.chats });   // 신고 #323-5: 채팅은 늘 방금 읽은 것
        st.charsDirty = true;
        renderCharacters(ctx);
      }) })
    ),
    // 12-21 새 UI: 지우기는 맨 아래 따로(실수로 누르지 않게)
    r2(ctx) ? h("div", { class: "rb-actdanger" }, btn("이 봇 삭제", { kind: "danger", size: "lg", icon: "trash", onClick: () => removeCharacter(ctx, c) })) : null
  );
  (async () => {
    const list = (await createStore(ctx.api).listBackups()).filter((b) => b.target === c.chaId).slice(0, 3);
    replace(timeline, list.length ? list.map((b) => h("div", { class: "rb-card pad", style: "padding:10px 14px" }, h("div", { style: "display:flex;gap:8px" }, h("b", { style: "font-size:13px" }, b.note || "업데이트 전"), h("span", { class: "rb-muted" }, fmtWhen(b.t))), b.summary ? h("div", { class: "rb-muted" }, b.summary) : null)) : h("div", { class: "rb-muted", style: "padding:12px 14px;border-radius:12px;border:1px dashed var(--rb-line)" }, "아직 기록이 없어요."));
  })().catch(() => {
  });
}

// 행 아무 곳이나 잡고 끌기 (마우스). 터치는 손잡이(gripDrag)로.
var charDragIds = null;
function charDragSource(ctx, el, id) {
  el.addEventListener("dragstart", (ev) => {
    charDragIds = multiOf2(ctx).dragIds(id);
    ev.dataTransfer.effectAllowed = "move";
    ev.dataTransfer.setData("text/x-rbm-char", charDragIds.join("\n"));
    if (charDragIds.length > 1) {
      const g = el.cloneNode(true);
      Object.assign(g.style, { position: "absolute", top: "-1000px", left: "0", width: `${el.offsetWidth}px`, background: "var(--rb-surf2)", borderRadius: "12px" });
      g.appendChild(dragBadge(el.ownerDocument, charDragIds.length));
      ctx.win.appendChild(g);
      ev.dataTransfer.setDragImage(g, 24, 20);
      setTimeout(() => g.remove(), 0);
      ctx.main.querySelectorAll(".rb-row.picked").forEach((r) => {
        r.style.opacity = "0.5";
      });
    }
    el.style.opacity = "0.5";
  });
  el.addEventListener("dragend", () => {
    charDragIds = null;
    ctx.main.querySelectorAll(".rb-row").forEach((r) => {
      r.style.opacity = "";
    });
    ctx.main.querySelectorAll("[data-drop]").forEach((x) => {
      x.removeAttribute("data-drop");
      x.style.boxShadow = "";
    });
  });
}
function charDropTarget(ctx, el, { beforeId, folderId }) {
  const ok = (ev) => charDragIds && [...ev.dataTransfer?.types ?? []].includes("text/x-rbm-char") && !(beforeId && charDragIds.includes(beforeId));
  el.addEventListener("dragover", (ev) => {
    if (!ok(ev)) return;
    ev.preventDefault();
    ev.stopPropagation();
    const after = beforeId && ev.offsetY > el.clientHeight / 2;
    const d = after ? "after" : "before";
    if (el.dataset.drop === d) return;
    el.dataset.drop = d;
    el.style.boxShadow = beforeId ? after ? "inset 0 -2px 0 var(--rb-acc-text)" : "inset 0 2px 0 var(--rb-acc-text)" : "inset 0 0 0 2px var(--rb-sel-ring)";
  });
  el.addEventListener("dragleave", (ev) => {
    if (el.contains(ev.relatedTarget)) return;
    el.style.boxShadow = "";
    el.removeAttribute("data-drop");
  });
  el.addEventListener("drop", (ev) => {
    if (!ok(ev)) return;
    ev.preventDefault();
    ev.stopPropagation();
    const ids = charDragIds, after = el.dataset.drop === "after";
    el.style.boxShadow = "";
    el.removeAttribute("data-drop");
    if (!ids?.length) return;
    const d = beforeId ? { beforeId, after, folderId: void 0 } : { beforeId: null, after: false, folderId: folderId || null };
    ctx.state.justMoved = ids;
    saveOrder(ctx, (o) => moveChar(o, ids, d), ids.length > 1 ? `봇 ${ids.length}개를 옮겼어요` : null);
  });
}
async function fullChar(ctx, c) {
  const cur = await ctx.api.getCharacterFromIndex(c.i);
  if (!cur || cur.chaId !== c.chaId) throw new Error("캐릭터를 다시 찾지 못했어요. 목록을 새로 고쳐 주세요.");
  return cur;
}
function charMenu(ctx, c, anchor) {
  const err = (e) => ctx.toast(e?.message ?? String(e), { error: true });
  const folders = (ctx.state.charOrder ?? []).filter((x) => x && typeof x === "object" && Array.isArray(x.data));
  const cur = folderOf(ctx.state.charOrder, c.chaId);
  openMenu(ctx.win, anchor, [
    { label: "편집", icon: "edit", onClick: () => openCharEditor(ctx, c.i, c.chaId).catch(err) },
    { label: "AI로 다듬기", icon: "sparkle", onClick: () => openCharEditor(ctx, c.i, c.chaId, { startTab: "ai" }).catch(err) },
    { label: "에셋 관리", icon: "image", onClick: () => openCharAssets(ctx, c.i, c.chaId).catch(err) },
    "sep",
    { label: "폴더로 옮기기", icon: "folder", onClick: () => openMenu(ctx.win, anchor, [
      ...folders.map((f) => ({ label: (cur?.id === f.id ? "✓ " : "") + (f.name || "(이름 없는 폴더)"), icon: "folder", onClick: () => saveOrder(ctx, (o) => moveChar(o, [c.chaId], { folderId: f.id })) })),
      folders.length ? "sep" : null,
      cur ? { label: "폴더에서 빼기", icon: "x", onClick: () => saveOrder(ctx, (o) => moveChar(o, [c.chaId], { folderId: null })) } : null,
      { label: "새 폴더…", icon: "folderPlus", onClick: async () => {
        const name = await promptDialog(ctx.win, { title: "새 봇 폴더", label: "폴더 이름" });
        if (name?.trim()) saveOrder(ctx, (o) => createFolder2(o, { id: "df_" + newId().slice(0, 10), name: name.trim(), ids: [c.chaId] }));
      } }
    ].filter(Boolean)) },
    { label: "업데이트 가져오기", icon: "upload", onClick: () => ctx.legacy.open() },
    { label: "다른 봇에서 가져오기·합치기", icon: "link", onClick: () => ctx.legacy.openMerge(c.chaId) },
    isDev(ctx) ? { label: "패치 만들기 (개발자)", icon: "code", onClick: () => openPatchMaker(ctx, { kind: "character", key: `c:${c.chaId}`, i: c.i, chaId: c.chaId, name: c.name }) } : { label: "내 수정만 내보내기 (.rbupatch)", icon: "download", onClick: async () => {
      try {
        await exportMyChanges(ctx, "character", await fullChar(ctx, c));
      } catch (e) {
        err(e);
      }
    } },
    { label: "패치 적용…", icon: "refresh", onClick: () => applyPatchFile(ctx, "character", () => fullChar(ctx, c), async (res) => {
      const last = await fullChar(ctx, c); if (isGenerating(last)) throw new Busy();
      await ctx.api.setCharacterToIndex(c.i, { ...res, chats: last.chats });
      ctx.state.charsDirty = true;
      renderCharacters(ctx);
    }) },
    { label: "기록 보기", icon: "refresh", onClick: () => {
      ctx.state.histTarget = c.chaId;
      ctx.go("history");
    } },
    "sep",
    { label: "삭제", icon: "trash", danger: true, onClick: () => removeCharacter(ctx, c) }
  ]);
}
// RisuAI와 같은 방식으로 휴지통에 넣는다 (trashTime). 휴지통에서 3일 안에 되살릴 수 있다.
async function removeCharacter(ctx, c) {
  try {
    if (await ctx.api.getCurrentCharacterIndex() === c.i) {
      ctx.toast("지금 열려 있는 봇은 지울 수 없어요. 다른 봇을 연 뒤 지워 주세요.", { error: true });
      return;
    }
    const cur = await fullChar(ctx, c);
    if (isGenerating(cur)) throw new Busy();
    const ok = await confirmDialog(ctx.win, { title: `'${c.name}'을(를) 지울까요?`, body: `RisuAI 휴지통으로 옮겨요. 채팅 ${c.chats}개도 함께 옮겨지고, 휴지통에서 3일 안에 되살릴 수 있어요.`, ok: "삭제", danger: true });
    if (!ok) return;
    const again = await fullChar(ctx, c);
    if (isGenerating(again)) throw new Busy();
    await vanish(ctx.main.querySelector(`.rb-row[data-id="${CSS.escape(c.chaId)}"]`));
    await ctx.api.setCharacterToIndex(c.i, { ...again, trashTime: Date.now() });
    if (ctx.state.charMulti?.has?.(c.chaId)) ctx.state.charMulti.set([...ctx.state.charMulti.sel].filter((x) => x !== c.chaId));
    ctx.state.charsDirty = true;
    await renderCharacters(ctx);
    ctx.toast(`'${c.name}'을(를) 휴지통으로 옮겼어요`);
  } catch (e) {
    ctx.toast(e instanceof Busy ? "응답을 생성하는 중이라 지금은 지울 수 없어요." : `지우지 못했어요: ${e?.message ?? e}`, { error: true });
  }
}
