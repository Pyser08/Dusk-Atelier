// 리스 꾸미기 애드온(커스텀 .dka, 12-25): 본체에 들어 있는 꾸미기를 새 엔진으로 바꿔 끼운다. 본체를 새로 내지 않고 새 꾸미기를 먼저 써 보는 용도.
// 만들기: node tools/build-kit-addon.mjs → test-addons/risu-skin-<버전>.dka
// ─ 화면(작업실 → 리스 꾸미기)은 본체 것을 그대로 쓴다. 화면이 들고 있는 kits 객체의 속만 바꾼다.
// ─ 저장 칸도 같은 것을 쓰되, 본체 눈에는 '멈춰 둔 상태'로 보이게 적는다(진짜 상태는 kx에). 안 그러면 켤 때마다 본체가 옛 모습을 한 번 입힌다.
// ─ 끄거나 지우면 본체 꾸미기가 고른 것을 이어받는다. 새 꾸미기가 이미 든 본체에서는 아무것도 하지 않고 상태만 돌려준다.
import { createKits, clearLooks } from "../../src/data/kitlive.js";
import { KITS_KEY } from "../../src/data/kitstore.js";
import { KIT_SKILL, KIT_STARTERS } from "../../src/data/kitstarters.gen.js";
import { isGenerating } from "../../src/engine/safety.js";
import { createHostToast } from "../../src/ui/toast.js";
import { promptDialog } from "../../src/ui/kit.js";
import { firstStyle } from "../../src/ui/fabcore.js";
import { moveButtons, MOVE_PIC } from "../../src/ui/kitmove.js";
import { say, parse, until, takeOver, addFab } from "./swap.js";

const LIB = () => globalThis.__duskLib ?? {};

/** '설명서 받기·복사' 버튼은 본체에 든 옛 설명서를 준다 → 누르는 순간 가로채 새 설명서를 준다 */
function newSkill(toast) {
  const hit = (e) => {
    const b = e.composedPath?.().find((x) => x?.dataset?.fx === "kisk" || x?.dataset?.fx === "kisc"); if (!b) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (b.dataset.fx === "kisc") { Promise.resolve(navigator.clipboard?.writeText(KIT_SKILL)).then(() => toast("새 설명서를 복사했어요. AI에게 붙여 넣으세요"), () => toast("복사하지 못했어요. ‘내려받기’를 눌러 주세요")); return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([KIT_SKILL], { type: "text/markdown" })); a.download = "리스-꾸미기-설명서.md"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast("새 설명서를 내려받았어요");
  };
  document.addEventListener("click", hit, true); return () => document.removeEventListener("click", hit, true);
}

export async function activate(api, ctx) {
  const kits = await until(() => globalThis.__duskKits); if (!kits) throw new Error("이 Dusk에는 리스 꾸미기가 없어요. Dusk를 업데이트해 주세요");
  // 본체에 새 꾸미기가 들어왔다(본체 설명서에 새 형식 이름 screens가 있다) → 고른 것만 돌려주고 비켜선다
  if (/\bscreens\b/.test(LIB()["src/data/kitstarters.gen.js"]?.KIT_SKILL ?? "")) {
    await kits.store.load(); const v = parse(await api.pluginStorage.getItem(KITS_KEY)); if (v?.kx && !v.kx.off) await kits.on();
    ctx.toast?.("이제 Dusk에 새 꾸미기가 들어 있어요. ‘리스 꾸미기’ 애드온은 지워도 돼요"); return {};
  }
  const fab = ctx.app.fab, tell = (t) => ctx.app.toast?.(t), docOf = async (may) => (await fab.docNow()) ?? ((await fab.ready()) || may ? (await fab.docNow()) ?? (await api.getRootDocument?.()) ?? null : null);
  let doc = null; const host = createHostToast(() => doc), pop = async (o) => { doc = await docOf(false).catch(() => null); if (!(await host.show({ compact: true, ms: 4000, ...o }).catch(() => false))) tell(o.title); };
  const swap = await takeOver(api, kits, (a) => createKits(a, { docOf, clear: (d) => clearLooks(api, d), busy: isGenerating, log: say,
    ask: (label, value) => ctx.app.dialogAnywhere((h) => promptDialog(h, { title: label, label, value })).catch(() => null), openDusk: () => { ctx.openDusk().catch(() => {}); }, toast: (title) => { pop({ title }); },
    onYield: () => { pop({ title: "리스 꾸미기를 멈췄어요", text: "리스 모양이 다른 곳에서 바뀌었어요. 작업실의 ‘리스 꾸미기’에서 다시 켤 수 있어요.", ms: 12e3 }); } }));
  // 본체 화면의 견본 목록은 이 배열을 본다 → 속만 새 견본으로
  const core = LIB()["src/data/kitstarters.gen.js"]?.KIT_STARTERS, was = core ? [...core] : null; core?.splice(0, core.length, ...KIT_STARTERS);
  const unskill = newSkill(tell); say(`v${ctx.version} 켜짐`);
  // 달의 ‘버튼 자리 옮기기’. 입힌 꾸미기가 없으면 Dusk 창을 열고, 화면이 다 그려지면 꾸미기 화면으로
  const openKits = async () => { await ctx.openDusk("home"); const a = await until(() => { const m = ctx.app.moonui?.api?.(); return m?.at() ? m : null; }, 4e3); if (a) setTimeout(() => a.go("kitx", "my"), 60); };
  const move = () => moveButtons({ kits, over: ctx.app.dialogAnywhere, say: (title) => { pop({ title }); }, pick: openKits });
  let gone = false, unfab = null; firstStyle(api).then((s) => addFab(fab, move, { moon: s === "moon", pic: MOVE_PIC })).then((f) => { if (gone) f?.(); else unfab = f; }).catch((e) => say("떠 있는 버튼 붙이기", e?.message ?? e));
  return { async deactivate() { gone = true; await unfab?.(); unskill(); if (was) core.splice(0, core.length, ...was); await swap.back(); } };
}
