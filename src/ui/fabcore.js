// 떠 있는 달에 넣을 수 있는 Dusk 기본 버튼들(12-24). 애드온이 붙이는 칸(기억 묻기·관계도·채팅 이사·전투·가방)은 fabhub가 따로 받는다.
import { memoryGlobalOn } from "../engine/memoryswitch.js";
import { loadFairOn } from "../data/fairplay.js";
import { moonPalette } from "../engine/moonpal.js";
import { TONE_KEY } from "../engine/boxskin.js";
import { moonOf } from "./moon/phase.js";
import { isMoon } from "./moon/look.js";

export const moonPaint = () => ({ moon: moonOf(0.75), c: moonPalette(globalThis[TONE_KEY], true) });
/** Dusk 창을 열지 않은 채로도 어느 화면을 쓰는지 */
export async function firstStyle(api) { const raw = await api.pluginStorage?.getItem?.("rbm:ui:v1"), ui = typeof raw === "string" ? JSON.parse(raw) : raw ?? {}; return isMoon(ui?.theme) ? "moon" : "bar"; }
/** Dusk 창을 열고 새 화면이 다 그려지면 fn(화면 API) */
export async function fabGo(app, fn) {
  await app.open({ tab: "home" });
  for (let i = 0; i < 60; i++) { const a = app.ctx.moonui?.api?.(); if (a && a.at()) { await new Promise((r) => setTimeout(r, 60)); return fn(a); } await new Promise((r) => setTimeout(r, 50)); }
  throw new Error("Dusk 화면을 열지 못했어요");
}
export function fabCore(app) {
  const go = (t, g) => () => fabGo(app, (a) => a.go(t, g)), M = () => app.ctx.memory;
  return [
    { key: "home", title: "Dusk 열기", open: () => app.open({ tab: "home" }) },
    { key: "quick", title: "빠른 설정", open: () => fabGo(app, (a) => a.quick()) },
    { key: "wiki", title: "인물위키", open: go("world", "ppl") },
    { key: "line", title: "지난 이야기", open: go("world", "line") },
    { key: "find", title: "찾기", open: () => fabGo(app, (a) => a.openFind()) },
    { key: "turns", title: "캐시 기록", open: go("turns") },
    { key: "kitmove", title: "버튼 자리 옮기기", fresh: true, open: () => app.ctx.moveButtons?.() },   // 12-25 사용자: "버튼 위치를 옮기는 버튼"
    { key: "mem", title: "자동 기억", toggle: { get: async () => !!M()?.store && memoryGlobalOn(await M().store.getIndex()), set: async (v) => { if (!M()?.switches) { app.ctx.toast?.("장기기억 애드온을 먼저 받아 주세요."); return false; } await M().switches.setMemoryEverywhere(v); return true; } } },
    { key: "fair", title: "공정한 전개", toggle: { get: () => loadFairOn(app.ctx.api), set: async (v) => { await app.ctx.fairPlay.set(v); return true; } } },
  ];
}
