// Dusk Atelier 빌드: src/main.js(본체) + src/boot/loader.js(시작점) → dusk_atelier.js (한 파일)
// 본체는 함수 안에 통째로 넣고, 시작점이 '받아 둔 새 본체'와 견줘 하나만 켠다(2.8.0 자동 업데이트, src/boot/coreupdate.js)
// 사용: node tools/build.mjs            (package.json의 version 사용)
//       node tools/build.mjs --check    (빌드 결과를 저장소 파일과 비교만 함)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { parse } from 'acorn';
import { toAscii } from './ascii.mjs';
import { CORE_END, coreMark } from './corefile.mjs';
import { IPC_PLUGINS } from '../src/engine/providerusage.js';   // 메시지를 주고받을 플러그인 목록

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const version = pkg.version;
const outFile = path.join(root, 'dusk_atelier.js');

// 머리말도 ASCII로만 쓴다: 한글이 한 자라도 있으면 파일 전체가 램을 두 배로 쓴다(tools/ascii.mjs)
const banner = [
  '//@name dusk_atelier',
  '//@display-name Dusk Atelier',
  '//@api 3.0',
  `//@version ${version}`,
  // 2.8.0부터 본체는 스스로 업데이트한다. 여기에는 시작점이 바뀔 때만 새 파일이 올라가서(tools/publish-core.mjs) 평소에는 리스에 업데이트 버튼이 뜨지 않는다
  '//@update-url https://raw.githubusercontent.com/Pyser08/Dusk-Atelier/core/dusk_atelier.js',
  '//@link https://github.com/Pyser08/Dusk-Atelier GitHub',
  `//@allowed-ipc ${IPC_PLUGINS.join(' ')}`,
  '',
  `/* Dusk Atelier v${version} - source: https://github.com/Pyser08/Dusk-Atelier (src/ folder). This file is a build output. */`,
  '/* License: Dusk Atelier License (source-available, permission required: analyzing, feeding to AI, redistributing, or publishing modified versions needs permission). Full text (Korean): LICENSE in the repository. No warranty. Third-party notices: NOTICE.md in the repository. */'
].join('\n');

// 변경 기록: CHANGELOG.md의 최근 8개 버전을 번들에 넣어 업데이트 뒤 "새로 바뀐 점" 창에 보여 준다
const changelog = (() => {
  try {
    const md = fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8');
    return md.split(/^## /m).slice(1).map((sec) => {
      const [head, ...rest] = sec.split('\n');
      const m = /^v?(\d+(?:\.\d+)*)\s*(?:\(([^)]*)\))?/.exec(head.trim());
      return m ? { v: m[1], date: m[2] ?? '', body: rest.join('\n').trim().slice(0, 6000) } : null;
    }).filter(Boolean).slice(0, 8);
  } catch {
    return [];
  }
})();
// 새 화면(ui-kit) CSS를 먼저 만든다(Tailwind). 쓰인 클래스만 담긴다.
const { buildKitCss } = await import('../ui-kit/build-css.mjs');
await buildKitCss();
const pack = async (entry, name) => toAscii((await build({
  entryPoints: [path.join(root, entry)],
  bundle: true,
  format: 'iife',
  target: 'es2022',
  charset: 'ascii',
  legalComments: 'none',
  // minifySyntax는 쓰지 않는다: 줄바꿈 든 문자열을 템플릿 문자열로 바꿔 줄 맨 앞에 //@ 가 생길 수 있다.
  minifyWhitespace: true,
  minifyIdentifiers: true,
  define: { __VERSION__: JSON.stringify(version), __CHANGELOG__: JSON.stringify(changelog), 'process.env.NODE_ENV': '"production"' },
  alias: { fflate: path.join(root, 'src/vendor/fflate.js') },
  write: false,
  logLevel: 'warning'
})).outputFiles[0].text, { name });
const core = coreMark(version) + (await pack('src/main.js', '본체')).trim(), loader = await pack('src/boot/loader.js', '시작점');
if (core.includes(CORE_END) || loader.includes(coreMark(version))) { console.error('빌드 중단: 본체를 가르는 표시가 코드 안에 있어요 (tools/corefile.mjs)'); process.exit(1); }
// 받아 둔 본체는 모듈로 켜지므로 늘 엄격 모드다 → 엄격 모드에서 읽히지 않는 코드가 섞이면 여기서 막는다
parse(core, { ecmaVersion: 'latest', sourceType: 'module' });
const code = `${banner}\n(()=>{const __DUSK_BUILTIN__=()=>{\n${core}${CORE_END}};\n${loader.trim()}\n})();\n`;
// 크기 제한 없이 번들을 출력하되, 크기는 계속 표시한다.
console.log(`번들 크기 ${(Buffer.byteLength(code, 'utf8') / 1024).toFixed(0)} KB (시작점 ${(loader.length / 1024).toFixed(1)} KB)`);

// RisuAI는 파일 전체에서 줄 맨 앞의 //@ 줄을 머리말로 읽는다 (같은 이름이면 뒤쪽 값이 이김).
// 문자열 안에 줄 맨 앞 //@ 가 들어가면 버전이 엉뚱하게 바뀌므로 머리말 밖의 그런 줄은 빌드를 막는다.
const stray = code.split('\n').slice(banner.split('\n').length).filter((l) => /^\s*\/\/@/.test(l));
if (stray.length) {
  console.error('빌드 중단: 머리말 밖에 //@ 로 시작하는 줄이 있어요 (RisuAI가 버전 등으로 잘못 읽어요):');
  for (const l of stray.slice(0, 5)) console.error('  ' + l.slice(0, 80));
  process.exit(1);
}

if (process.argv.includes('--check')) {
  const cur = fs.existsSync(outFile) ? fs.readFileSync(outFile, 'utf8') : '';
  if (cur === code) { console.log(`동일함 (v${version})`); process.exit(0); }
  console.log('다름'); process.exit(1);
}
fs.writeFileSync(outFile, code);
console.log(`dusk_atelier.js v${version} (${(code.length / 1024).toFixed(1)} KB)`);
