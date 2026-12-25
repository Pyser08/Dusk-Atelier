// 홈이 보여 주는 값: 이전 홈과 같은 homeData를 읽어 화면 모양으로 바꾼다
import { homeData, setMemoryEverywhere, openWiki, openMem, openAnalyze } from "../homedata.js";
import { homeAct } from "../../ui2/screens/home2/index.jsx";
import { loadUserName } from "../screens/memory/username.js";
import { faceUrl } from "../../ui2/moon/face.js";

const ago = (ms) => { if (!ms) return ""; const m = Math.floor((Date.now() - ms) / 6e4); if (m < 1) return "방금"; if (m < 60) return `${m}분 전`; const d = new Date(ms), n = new Date(), day = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); return day <= 0 ? `${Math.floor(m / 60)}시간 전` : day === 1 ? "어제" : day < 7 ? `${day}일 전` : `${d.getMonth() + 1}월 ${d.getDate()}일`; };
export function createHomeFeed(ctx, { changed }) {
  let d = null, act = null, run = 0;
  const A = () => (act ??= homeAct(ctx));
  async function load() {
    const my = ++run; act = null;
    try { [d] = await Promise.all([homeData(ctx), loadUserName(ctx)]); } catch (e) { console.log("[Dusk 달] 홈을 읽지 못했어요", e?.message ?? e); return; }
    if (my !== run) return;
    const c = d.s.cur, x = {
      ready: true, on: d.globalOn !== false && !!d.s.M, getMem: !!A().getMemory, kind: d.status.kind, say: d.status.text,
      cur: c ? { id: c.chaId, bot: c.botName || "이름 없는 봇", chat: c.chatName ?? "", ci: c.ci, ti: c.ti } : null,
      nums: d.nums ?? { n1: 0, n2: 0, n3: 0, n4: 0 }, recs: d.recent.map((r) => ({ who: r.who, act: r.act, when: ago(r.ms), fresh: Date.now() - (r.ms || 0) < 3e5 })), who: d.whoRecent, canAnalyze: d.canAnalyze, provider: !!A().provider,
    };
    changed(x);
    if (c) faceUrl(ctx, c.chaId, c.ci).then((u) => { if (my === run) changed({ face: u ?? null }); }).catch(() => {}); else changed({ face: null });
    A().notices(() => load()).then((n) => { if (my === run) changed({ cards: [n.top, n.disc] }); }).catch(() => {});
  }
  return {
    load, wiki: (n) => d && openWiki(ctx, d, n), mem: (j) => openMem(ctx, j), analyze: () => openAnalyze(ctx),
    setAll: async (v) => { if (!d) await load(); if (!d) { ctx.toast("저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.", { error: true }); return false; } const ok = await setMemoryEverywhere(ctx, d.s, v); load(); return ok; }, getMem: () => A().getMemory?.(),
    tour: () => A().tour(), changelog: () => A().changelog(), go: (tab) => ctx.go(tab),
    flat: () => ctx.prefs.ui?.homeFlat, setFlat: (v) => ctx.prefs.saveUi?.({ homeFlat: v })?.catch?.(() => {}),
    grid: () => ctx.prefs.ui?.moonHome ?? null, setGrid: (L) => ctx.prefs.saveUi?.({ moonHome: L })?.catch?.(() => {}),
  };
}
