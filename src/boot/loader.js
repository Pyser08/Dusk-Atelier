// 리스에 설치되는 파일의 전부(2.8.2): 코어 애드온을 받아서 켠다. 하는 일은 coreaddon.js, 켜지 못할 때의 안내는 trouble.js.
// tools/build.mjs가 이 파일을 묶어 dusk_atelier.js를 만든다. 여기나 위 두 파일을 고치면 coreaddon.js의 SHELL_VERSION을 올린다.
import { createCoreAddon } from "./coreaddon.js";
import { createTrouble } from "./trouble.js";

// 리스 화면에서 이 플러그인 iframe을 찾는 표식(srcdoc 안 글자). 위젯 홈이 홈 자리에 배치할 때 쓴다(home-layout.cjs) — 지우지 말 것
globalThis.__duskFrameMark = "dusk-atelier-plugin-frame";
const host = globalThis.risuai ?? globalThis.Risuai;
if (host) {
  // 코어는 이 이름으로 시작점에게 부탁한다(받기·바꾸기·되돌리기·모듈 불러오기). 이 약속을 바꾸면 LOADER를 올린다
  const up = createCoreAddon(host, { trouble: createTrouble(host) });
  globalThis.__duskCore = up;
  up.boot().catch((e) => console.log(`[Dusk Atelier] 코어 애드온을 켜지 못했어요 ${e?.message ?? e}`));
}
