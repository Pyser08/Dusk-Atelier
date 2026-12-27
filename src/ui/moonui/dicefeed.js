// '달' 이야기 전개 → '성공 확률과 판정 기록'의 데이터 쪽 (신고 #361: 견본의 지어낸 값만 있고 앱에 이어지지 않아 눌러도 아무 일도 없었다)
// 값과 저장은 이전 상세 창(ui/dicedetail.js)과 같은 곳을 쓴다.
import { MAX_DICE, resolveDice, successPct, cutFromPct } from "../../engine/fairplay.js";
import { DICE_LEVEL_KEY, DICE_CUTS_KEY, DICE_COUNT_KEY, loadDiceLevel, loadDiceCustom, loadDiceLog, clearDiceLog, restoreDiceLog } from "../../data/fairplay.js";
import { diceStats, judgeRoll } from "../../engine/turninfo.js";

const KEYS = ["easy", "normal", "hard", "extreme"], FACE = { 대실패: 0, 실패: 0, 애매: 1, 성공: 2, 대성공: 2 };
// 하나를 바꾸면 쉬움 ≥ 보통 ≥ 어려움 ≥ 극악이 되게 옆 칸도 맞춘다
export function fitPct(pct, i, v) {
  const n = Math.min(100, Math.max(1, Math.round(Number(v)) || 1));
  return pct.map((p, j) => (j === i ? n : j < i ? Math.max(p, n) : Math.min(p, n)));
}
export function createDiceFeed(ctx) {
  const api = ctx.api, cur = async () => { try { return await ctx.memory?.switches?.currentChat?.() ?? null; } catch { return null; } };
  async function values() { const level = await loadDiceLevel(api), c = await loadDiceCustom(api), r = resolveDice(level, c.cuts, c.count); return { level, pct: KEYS.map((k) => successPct(r.cuts[k])), count: r.count, max: MAX_DICE }; }
  async function save(pct, count) {
    const cuts = Object.fromEntries(KEYS.map((k, i) => [k, cutFromPct(pct[i])]));
    if (ctx.fairPlay?.setDiceCustom) await ctx.fairPlay.setDiceCustom(cuts, count);
    else { await api.pluginStorage.setItem(DICE_CUTS_KEY, JSON.stringify(cuts)); await api.pluginStorage.setItem(DICE_COUNT_KEY, String(count)); await api.pluginStorage.setItem(DICE_LEVEL_KEY, "custom"); }
    return values();
  }
  return {
    load: values,
    setPct: async (i, v) => { const x = await values(); return save(fitPct(x.pct, i, v), x.count); },
    setCount: async (v) => { const x = await values(); return save(x.pct, Math.min(MAX_DICE, Math.max(1, Math.round(Number(v)) || 1))); },
    // 판정 기록: scope chat(이 채팅)·all. 채팅을 알 수 없으면 all
    log: async (scope) => {
      const all = await loadDiceLog(api), c = await cur(), here = !!c, on = scope === "chat" && here, L = on ? all.filter((r) => r.chaId === c.chaId && r.chatId === c.chatId) : all, s = diceStats(L), good = (s.verdicts["성공"] ?? 0) + (s.verdicts["대성공"] ?? 0);
      return { here, total: all.length, n: s.n, avg: s.avg, good: s.n ? Math.round(good / s.n * 100) : 0, L: [...L].reverse().slice(0, 60).map((r) => ({ at: r.at, bot: on ? "" : r.botName ?? "", chat: on ? "" : r.chatName ?? "", rolls: (r.rolls ?? []).map((v) => { const t = judgeRoll(v, r.cuts?.normal ?? 26); return [v, t, FACE[t]]; }) })) };
    },
    clear: async () => { const old = await loadDiceLog(api); await clearDiceLog(api); return { n: old.length, undo: () => restoreDiceLog(api, old) }; },
  };
}
