// '달' 화면의 AI 부르기: 어떤 모델을 쓸지는 이전 화면(테마 빌더, 합치기)과 같은 저장값(rbm:aiModel:v1)을 쓴다.
import { AI_MODES } from "../../engine/merge.js";
import { runAITask } from "../../engine/runai.js";
const KEY = "rbm:aiModel:v1";
export function createAiFeed(ctx) {
  let ai = { mode: "submodel", staticModel: "" };
  const load = async () => { try { ai = { ...ai, ...JSON.parse(await ctx.api.pluginStorage.getItem(KEY) || "{}") }; } catch { /* 처음 값 */ } return ai; };
  return {
    load, modes: AI_MODES, get: () => ai,
    set: async (p) => { ai = { ...ai, ...p }; await ctx.api.pluginStorage.setItem(KEY, JSON.stringify({ mode: ai.mode, staticModel: ai.staticModel })); },
    run: (task, msgs, signal) => { if (ai.mode === "static" && !ai.staticModel) throw new Error("모델 이름을 먼저 적어 주세요"); return runAITask(task, ctx.api, msgs, ai, signal); },
  };
}
