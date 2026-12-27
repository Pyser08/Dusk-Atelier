// 설치된 파일의 시작점(2.8.0): 받아 둔 새 본체가 있으면 그것을, 없으면 함께 들어 있는 본체를 켠다. 하는 일은 coreupdate.js.
// tools/build.mjs가 이 파일과 본체(src/main.js)를 따로 묶어 한 파일로 만들고, 본체는 함수 __DUSK_BUILTIN__ 안에 넣는다(부르기 전에는 돌지 않는다).
/* global __DUSK_BUILTIN__, __VERSION__ */
import { createCoreUpdater } from "./coreupdate.js";

const host = globalThis.risuai ?? globalThis.Risuai;
if (!host || typeof globalThis.__RBU_TEST__ !== "undefined") __DUSK_BUILTIN__();
else {
  let ran = false;
  const runBuiltin = () => { if (ran) return; ran = true; __DUSK_BUILTIN__(); };
  // 본체는 이 이름으로 로더에게 부탁한다(받기·바꾸기·되돌리기). 이 약속을 바꾸면 LOADER를 올린다
  const up = createCoreUpdater(host, { builtin: __VERSION__, runBuiltin });
  globalThis.__duskCore = up;
  up.boot().catch((e) => { console.log(`[Dusk Atelier] 본체 업데이트: 설치된 본체로 켜요 ${e?.message ?? e}`); if (!up.status().stored) runBuiltin(); });
}
