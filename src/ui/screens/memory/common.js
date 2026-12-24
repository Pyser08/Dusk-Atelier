import { dbRead, cacheGen } from '../../../data/dbcache.js';
import { readChar } from '../../../data/apiread.js';
import { slimBot } from './chatload.js';
import { h } from '../../dom.js';
import { userLabel } from './username.js';
import { modal } from '../../kit.js';
import { loadCharacters } from '../../../data/modules.js';
import { emptyFolder } from '../../../data/memorystore.js';
import { mem, fail } from '../../memstate.js';
export { mem, fail };

export const gradeBadge = (g) => h("span", { class: "rb-grade", "data-g": g || "-", title: g ? `등급 ${g}` : "등급 없음" }, g || "–");
export const isMe = (n) => /^\{\{user\}\}$/i.test(String(n ?? "").trim());
// {{user}}는 동그라미에 '{'가 아니라 지금 페르소나 이름의 첫 글자를 넣고, 강조색으로 구분한다
export const shownName = (n) => (isMe(n) ? userLabel() : n);
export const avatar = (name, g) => h("span", { class: "rb-mem-av", "data-g": g || "-", ...(isMe(name) ? { "data-me": "1" } : {}), "aria-hidden": "true" }, [...String(shownName(name) || "?")][0]);
export const at = (n) => n == null ? "" : `#${n + 1}`;

export async function loadBots(ctx, force = false) {
  const m = mem(ctx);
  if (m.bots && !force) return m.bots;
  const db = await dbRead(ctx.api, ["characters", "characterOrder"]);
  const loaded = await loadCharacters(ctx.api, db?.characters);
  m.bots = loaded.list.map((c, index) => c && !c.trashTime ? { character: slimBot(c), index, id: String(c.chaId ?? c.id ?? index) } : null).filter(Boolean);
  return m.bots;
}
// 봇 하나만 필요한 화면(기록 보기·인물·위키·카드)용. 전에는 하나를 찾으려고 모든 봇을 채팅까지 읽었다(12-22 튕김).
// 지금 연 봇이나 전에 본 위치에서 그 봇만 읽고, 거기 없을 때만 전체를 읽는다.
const ONE_TTL = 20000;
export async function loadBot(ctx, id) {
  const m = mem(ctx), g = cacheGen(), one = m.oneBot;
  if (!id) return undefined;
  if (one && one.bot.id === id && one.g === g && Date.now() - one.t < ONE_TTL) return one.bot;
  const seen = m.bots?.find((b) => b.id === id); if (seen) return seen;
  let ci = -1, ti = ""; try { [ci, ti] = await Promise.all([ctx.api.getCurrentCharacterIndex(), ctx.api.getCurrentChatIndex()]); } catch { /* 아래에서 전체로 */ }
  for (const i of new Set([ci, one?.bot.id === id ? one.bot.index : -1])) {
    if (!(i >= 0)) continue;
    const c = await readChar(ctx.api, i, i === ci ? ti : "").catch(() => null);
    if (!c || c.trashTime || String(c.chaId ?? c.id ?? i) !== id) continue;
    const bot = { character: slimBot(c), index: i, id };
    m.oneBot = { bot, g, t: Date.now() };
    return bot;
  }
  return (await loadBots(ctx)).find((b) => b.id === id);
}
export { loadChats, countOf } from './chatload.js';
// 현재 백엔드에 맞춰 폴더를 읽는다. 반환: {folder, snapshot, live, backend}
export async function loadFolder(ctx, bot, chatItem) {
  const M = ctx.memory, idx = await M.store.getIndex(), backend = M.backend(idx.settings);
  const msgs = chatItem.chat?.message ?? [];
  if (backend.id === "bardwiki") {
    const ci = await ctx.api.getCurrentCharacterIndex().catch(() => -1), ti = await ctx.api.getCurrentChatIndex().catch(() => -1);
    const live = ci === bot.index && ti === chatItem.index;
    const f = await M.bardwiki.loadFolder(bot.id, chatItem.id, { live, messages: msgs, showHidden: mem(ctx).showHidden });
    return { folder: f ? M.bardwiki.withGrades(f) : emptyFolder(bot.id, chatItem.id), snapshot: !!f?.snapshot, live, missing: !f, backend, idx };
  }
  const f = await M.store.getFolder(bot.id, chatItem.id) ?? emptyFolder(bot.id, chatItem.id);
  M.reconcile?.(f, msgs);  // 화면용 사본: 저장하지 않는다(2.2.4: 기억 애드온이 준 정리기 — 코어에 기억 엔진을 넣지 않으려고)
  return { folder: f, snapshot: false, live: true, backend, idx };
}
export const visibleRecords = (p) => (p.records ?? []).filter((r) => !r.orphan);
export const topGrade = (p) => { const order = ["D", "C", "B", "A", "S", "EX"]; return visibleRecords(p).reduce((b, r) => r.g && order.indexOf(r.g) > order.indexOf(b) ? r.g : b, ""); };
export const lastAt = (p) => visibleRecords(p).reduce((m, r) => Math.max(m, r.at ?? -1), -1);

// v1.6.5: 리수폿 기능(인물 위키·턴 흐름) 사용 여부. 꺼져 있으면 v1.6.2 때의 Dusk 기능만 보인다. 기본 켜짐.
export const potOn = (settings) => settings?.potMode !== false;

// 기억 저장소를 바꾼 뒤: 화면 한가운데에 '리스 새로고침' 안내를 띄운다 (훅은 다시 불러와야 반영돼요)
export function askRefresh(ctx) {
  return modal(ctx.win, (done) => h("div", { class: "rb-dialog", role: "alertdialog", "aria-modal": "true", "aria-label": "새로고침 안내", style: "--dlg-p:20px;max-width:380px;text-align:center;display:flex;flex-direction:column;gap:12px;padding:20px" },
    h("b", { style: "font-size:16px" }, "리스를 새로고침해 주세요"),
    h("p", { class: "rb-muted", style: "margin:0;line-height:1.6" }, "기억 저장소를 바꾸면 리스를 다시 불러와야 반영돼요. 새로고침(F5 또는 앱 다시 시작) 전까지는 이전 방식이 계속 동작할 수 있어요."),
    h("button", { class: "rb-btn primary", type: "button", onClick: () => done(true) }, "확인")));
}
