// 12-22 처음 쓰는 사람용: 화면 열기 하나로. 그 화면의 애드온이 없으면 막다른 화면 대신 그 자리에서 받거나 켜고 바로 연다.
// 전에는 애드온을 안 받은 기능이 메뉴에서 통째로 사라져(관리 묶음은 단추까지) 그런 기능이 있는 줄도 몰랐다.
import { TABS, tabMissing } from './tabs.js';
import { confirmDialog } from './kit.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let busy = false;

// then: 연 뒤 할 일(없으면 ctx.go(id)). 반환: 열었는지
export async function openTab(ctx, id, then = null, { wait = 8000, step = 150 } = {}) {
  const t = TABS.find((x) => x.id === id), run = () => { if (then) then(); else ctx.go(id); return true; };
  const missing = () => !!t && tabMissing(t, ctx.prefs?.ui);
  if (!missing() || !ctx.addons) return run();
  if (busy) return false;
  busy = true;
  try {
    const have = (await ctx.addons.getIndex().catch(() => ({})))?.[t.addon];
    if (!have || have.on === false) {
      const ok = await confirmDialog(ctx.win, have
        ? { title: `‘${t.label}’ 기능이 꺼져 있어요`, body: `${t.desc}\n\n켜면 바로 열려요.`, ok: "켜고 열기" }
        : { title: `‘${t.label}’ 기능을 받을까요?`, body: `${t.desc}\n\n무료 추가 기능이에요. 한 번 받으면 다음부터 바로 열려요.`, ok: "받고 열기" });
      if (!ok) return false;
      ctx.toast?.(have ? "켜는 중이에요…" : "받는 중이에요…", { seconds: 2 });
      if (have) await ctx.addons.setOn(t.addon, true); else await ctx.addons.install(t.addon);
    } else ctx.toast?.("기능을 준비하는 중이에요…", { seconds: 3 });   // 켜져 있는데 아직 시작 전
    for (let n = 0; missing() && n < wait; n += step) await sleep(step);
    if (missing()) { ctx.toast?.("리스를 새로고침하면 이 기능이 열려요.", { seconds: 8 }); return false; }
    return run();
  } catch (e) { ctx.toast?.(`열지 못했어요: ${e?.message ?? e}`, { error: true, seconds: 8 }); return false; }
  finally { busy = false; }
}
