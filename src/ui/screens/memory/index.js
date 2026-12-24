// 기억 탭 진입점 (1.7.0 3단계). 화면은 셋: home(기억) · detail(기록 보기) · bots(봇별 기억). 상태는 ctx.state.mem.page.
import { h, replace } from "../../dom.js";
import { ensureMemAddonCss } from "./memaddoncss.js";
import { mem, fail } from "./common.js";
import { renderMemoryHome } from "./mhome.js";
import { renderMemoryDetail } from "./mdetail.js";
import { renderMemoryBots } from "./mbots.js";
import { maybeAskHypa } from "./hypamodal.js";
import { renderMemorySkills } from "./skills.js";
import { renderMemoryMe } from "./mepage.js";
import { renderMemoryErosync } from "./erosyncpage.js";
import { renderMemoryPot } from "./potpage.js";

const PAGES = { home: renderMemoryHome, detail: renderMemoryDetail, bots: renderMemoryBots, skills: renderMemorySkills, me: renderMemoryMe, erosync: renderMemoryErosync, pot: renderMemoryPot };

export async function renderMemory(ctx) {
  ensureMemAddonCss(ctx);   // 장기기억 창들: 긴 창이 낮은 화면에서 잘리지 않게(창 안 스크롤)
  const m = mem(ctx);
  if (!ctx.memory) return replace(ctx.main, h("div", { class: "rb-empty" }, "기억 기능이 아직 준비되지 않았어요. 플러그인을 다시 불러와 주세요."));
  // 찾기(crail.js)에서 기억 탭 안쪽 화면을 골랐을 때(2.5.0): m.jump 하나를 받아 알맞은 페이지로 바꾼다
  if (m.jump) {
    const j = m.jump; m.jump = null;
    if (j === "pot") { m.page = "pot"; m.potTab = "settings"; }
    else if (j === "me") m.page = "me";
    else if (j === "settings" || j === "story" || j === "tools") { m.page = "home"; m.homeSub = j; }
    else if (j === "lore") { m.page = "home"; m.homeSub = "settings"; m.openLore = true; }   // 신고 #317: 설정의 ‘주입 로어 편집’ → 편집 창을 바로
    else if (["people", "world", "scenes", "timeline", "behind", "open"].includes(j)) { m.page = "home"; m.detailJump = j; }
  }
  const page = PAGES[m.page] ? m.page : "home";
  const host = h("div", { class: "rb-mem2 rb-scroll", "data-page": page });
  replace(ctx.main, host);
  const startSub = m.homeSub ?? null;   // 이번에 그릴 안쪽 화면. 잇달아 두 번 그리면 먼저 뜬 쪽이 m.homeSub를 비워 두 번째가 첫 화면으로 튕기던 것(2.5.7) → 그릴 때 정해 넘긴다
  ctx.headDesc?.(page === "home" && !startSub);
  // 장기 기억 안쪽 화면(이야기·도구·설정)을 보는 중에 다시 그리면 그 화면에 그대로 머문다(예전엔 분석 개수를 다 읽거나 창을 닫을 때 첫 화면으로 튕겼다)
  const redraw = () => { if (page === "home" && m.page === "home" && m.inner) m.homeSub ??= m.inner; return renderMemory(ctx).catch(fail(ctx)); };
  // 기능 맛보기: 가 본 장기 기억 페이지 기록(app.js noteVisit과 같은 칸)
  try { const key = `memory:${page}`, have = ctx.prefs.ui?.visited ?? []; if (ctx.prefs.ui && !have.includes(key)) { ctx.prefs.ui.visited = [...have, key].slice(-60); ctx.prefs.saveUi({ visited: ctx.prefs.ui.visited }).catch(() => {}); } } catch { /* 기록 없이 */ }
  try { await PAGES[page](ctx, host, { redraw, startSub }); } catch (e) { fail(ctx)(e); }
  maybeAskHypa(ctx).catch(() => {});  // 처음 들어갔을 때 HypaPlus가 있으면 안내(화면을 막지 않는다)
}
