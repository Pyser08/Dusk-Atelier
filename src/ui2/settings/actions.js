// 설정 칸이 쓰는 창·목록(새 설정 화면과 홈 '즐겨찾기' 판이 함께 씀). 옛 창(임베딩·HypaPlus·변경 이력)은 장기기억 애드온이 내주는 것을 빌려 연다.
import { AI_MODES } from "../../engine/merge.js";
import { getCfg as getModelCfg } from "../../data/modelhub.js";

export function settingsActions(ctx, redraw = () => {}) {
  const oops = (e) => ctx.toast(String(e?.message ?? e), { error: true });
  const mem = (name, ...a) => { const f = ctx.ext?.get?.("svc", "memoryui")?.[name]; if (!f) return ctx.toast("장기 기억 애드온을 업데이트하면 열 수 있어요.", { error: true }); return Promise.resolve(f(...a)).catch(oops); };
  return {
    aiModes: AI_MODES.map(([value, label]) => ({ value, label })),
    embed: () => mem("openEmbedModal", ctx), hypa: () => mem("openHypaModal", ctx, {}), refresh: () => mem("askRefresh", ctx),
    history: () => mem("openSettingsHistory", ctx, { apply: () => ctx.memory.flow?.apply?.(), redraw }),
    serverPresets: async () => ((await getModelCfg(ctx.api)).presets ?? []).filter((p) => p.preset?.provider !== "risuai").map((p) => ({ value: p.id, label: p.name, hint: `${p.preset.provider} / ${p.preset.model}` })),
  };
}
