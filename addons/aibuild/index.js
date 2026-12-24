// AI로 봇·페르소나 만들기 애드온: 편집기의 AI 창·룰렛·'AI로 제작' 탭, 'AI로 봇 만들기'·'AI로 페르소나 만들기' 탭.
// 코어는 ctx.ext의 svc "aibuild"가 있을 때만 이 입구들을 보여 준다(editor.js hasAi, tabs.js addon 탭, characters.js 버튼).
// 페르소나 빌더 저장값(data/personabuilder.js loadPB)은 코어가 계속 읽어서, 애드온을 꺼도 만든 페르소나 설정은 그대로예요.
import * as controller from "../../src/dev/aibuild/controller.js";
import * as bridge from "../../src/dev/aibuild/bridge.js";
import * as aitab from "../../src/ui/screens/aitab.js";
import { openAiPopup, loadPopupGeom } from "../../src/ui/screens/aibuild.js";
import { renderPersonaBuilder } from "../../src/ui/screens/personabuilder.js";
import { createBotDefaults } from "../../src/data/personabotdef.js";
import * as sop from "../../src/data/personasop.js";
import * as roulette from "../../src/data/personaroulette.js";
import * as file from "../../src/data/personafile.js";
import { decodePreset } from "../../src/dev/aibuild/preset-format.js";
import { BLOCK_TYPES, toggleDefinitions } from "../../src/dev/aibuild/preset-engine.js";
import { activeModules, moduleOptions, readInstalledModules, selectInstalledModules } from "../../src/dev/aibuild/modules.js";

export async function activate(api, ctx) {
  const ext = ctx.ext;
  if (!ext) throw new Error("Dusk가 애드온 자리(ext)를 지원하지 않아요 — Dusk를 업데이트해 주세요");
  // 봇 기본 페르소나(요청 훅): 정해 둔 봇이 있을 때만 훅을 건다
  const botDefaults = createBotDefaults(api);
  botDefaults.start().catch((e) => console.log(`[Dusk Atelier] 봇 기본 페르소나 시작 실패 ${e?.message ?? e}`));
  const svc = { load: async () => [controller, bridge], aitab: async () => aitab, openAiPopup, loadPopupGeom, botDefaults,
    // '달' 화면(moonui/makefeed.js)이 같은 양식, 단계, 프리셋 함수를 쓴다
    kit: { sop, roulette, file, decodePreset, BLOCK_TYPES, toggleDefinitions, activeModules, moduleOptions, readInstalledModules, selectInstalledModules } };
  const off = [ext.add("svc", "aibuild", svc), ext.add("tab", "personabuilder", renderPersonaBuilder)];
  return { async deactivate() { off.forEach((f) => f()); await botDefaults.stop(); } };
}
