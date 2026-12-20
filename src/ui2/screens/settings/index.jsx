/** @jsxRuntime automatic */
// 옛 장기 기억 창은 장기기억 애드온이 내주는 것(ext svc "memoryui")을 빌려 연다. 코어 파일에 기억 화면을 묶지 않는다(묶으면 380KB 커짐).
// 새 설정 화면을 옛 틀(app.js)에 붙이는 다리. 옛 창(임베딩·HypaPlus·변경 이력)은 그대로 열어 쓴다.
import { mountKit } from "../../../../ui-kit/index.js";
import { kitLook } from "../../../ui/theme.js";
import { SettingsScreen } from "./SettingsScreen.jsx";
import { AI_MODES } from "../../../engine/merge.js";
import { getCfg as getModelCfg } from "../../../data/modelhub.js";

export function renderSettings2(ctx) {
  const host = document.createElement("div");
  host.style.cssText = "display:block;flex:1 1 auto;min-height:0;height:100%;overflow-y:auto;overscroll-behavior:contain;border-radius:14px";
  ctx.main.replaceChildren(host);
  let stop;
  const go = () => { stop?.(); stop = mountKit(host, <SettingsScreen ctx={ctx} actions={actions} />, kitLook(ctx.prefs?.ui?.theme, ctx.state?.mode)); };
  const oops = (e) => ctx.toast(String(e?.message ?? e), { error: true });
  const mem = (name, ...a) => { const f = ctx.ext?.get?.("svc", "memoryui")?.[name]; if (!f) return ctx.toast("장기 기억 애드온을 업데이트하면 열 수 있어요.", { error: true }); return Promise.resolve(f(...a)).catch(oops); };
  const actions = {
    aiModes: AI_MODES.map(([value, label]) => ({ value, label })),
    embed: () => mem("openEmbedModal", ctx), hypa: () => mem("openHypaModal", ctx, {}), refresh: () => mem("askRefresh", ctx),
    history: () => mem("openSettingsHistory", ctx, { apply: () => ctx.memory.flow?.apply?.(), redraw: go }),
    serverPresets: async () => ((await getModelCfg(ctx.api)).presets ?? []).filter((p) => p.preset?.provider !== "risuai").map((p) => ({ value: p.id, label: p.name, hint: `${p.preset.provider} / ${p.preset.model}` })),
  };
  go();
}
