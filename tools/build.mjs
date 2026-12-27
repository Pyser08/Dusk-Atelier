// Dusk Atelier 빌드(2.8.2부터 둘로 나뉜다)
//   src/main.js        → addons/core.js + addons/core.json   코어 애드온. Dusk의 기능 전부. 버전은 package.json
//   src/boot/loader.js → dusk_atelier.js                      리스에 설치되는 시작점. 코어 애드온을 받아서 켜는 일만 한다. 버전은 SHELL_VERSION(src/boot/coreaddon.js)
// 사용: node tools/build.mjs            (package.json의 version 사용)
//       node tools/build.mjs --check    (빌드 결과를 저장소 파일과 비교만 함)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { parse } from 'acorn';
import { toAscii } from './ascii.mjs';
import { createHash } from 'node:crypto';
import { LOADER, SHELL_VERSION, coreMark } from '../src/boot/coreaddon.js';
import { IPC_PLUGINS } from '../src/engine/providerusage.js';   // 메시지를 주고받을 플러그인 목록

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const version = pkg.version;
const outFile = path.join(root, 'dusk_atelier.js'), coreFile = path.join(root, 'addons/core.js'), coreInfo = path.join(root, 'addons/core.json');

// 머리말도 ASCII로만 쓴다: 한글이 한 자라도 있으면 파일 전체가 램을 두 배로 쓴다(tools/ascii.mjs)
const banner = [
  '//@name dusk_atelier',
  '//@display-name Dusk Atelier',
  '//@api 3.0',
  `//@version ${SHELL_VERSION}`,
  // 시작점이 바뀔 때만 버전이 오르므로 평소에는 리스에 업데이트 버튼이 뜨지 않는다(코어는 애드온으로 업데이트된다)
  '//@update-url https://raw.githubusercontent.com/Pyser08/Dusk-Atelier/main/dusk_atelier.js',
  '//@link https://github.com/Pyser08/Dusk-Atelier GitHub',
  `//@allowed-ipc ${IPC_PLUGINS.join(' ')}`,
  '',
  `/* Dusk Atelier starter v${SHELL_VERSION} - loads the Dusk core add-on. source: https://github.com/Pyser08/Dusk-Atelier (src/ folder). This file is a build output. */`,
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
const core = `${coreMark(version)}${(await pack('src/main.js', '코어')).trim()}\n`, loader = await pack('src/boot/loader.js', '시작점');
// 코어는 모듈로 켜지므로 늘 엄격 모드다 → 엄격 모드에서 읽히지 않는 코드가 섞이면 여기서 막는다
parse(core, { ecmaVersion: 'latest', sourceType: 'module' });
const code = `${banner}\n${loader.trim()}\n`;
// 배포할 때 tools/publish-addons.mjs가 여기에 서명과 받을 파일 이름을 더해 애드온 목록(addons.json)의 core 칸에 넣는다
const info = `${JSON.stringify({ version, sha256: createHash('sha256').update(core).digest('hex'), size: core.length, loader: LOADER }, null, 2)}\n`;
const files = [[outFile, code], [coreFile, core], [coreInfo, info]];
console.log(`시작점 v${SHELL_VERSION} ${(code.length / 1024).toFixed(1)} KB · 코어 애드온 v${version} ${(core.length / 1048576).toFixed(1)} MB`);

// RisuAI는 파일 전체에서 줄 맨 앞의 //@ 줄을 머리말로 읽는다 (같은 이름이면 뒤쪽 값이 이김).
// 문자열 안에 줄 맨 앞 //@ 가 들어가면 버전이 엉뚱하게 바뀌므로 머리말 밖의 그런 줄은 빌드를 막는다.
const stray = code.split('\n').slice(banner.split('\n').length).filter((l) => /^\s*\/\/@/.test(l));
if (stray.length) {
  console.error('빌드 중단: 머리말 밖에 //@ 로 시작하는 줄이 있어요 (RisuAI가 버전 등으로 잘못 읽어요):');
  for (const l of stray.slice(0, 5)) console.error('  ' + l.slice(0, 80));
  process.exit(1);
}

if (process.argv.includes('--check')) {
  const bad = files.filter(([f, t]) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '') !== t).map(([f]) => path.relative(root, f));
  console.log(bad.length ? `다름: ${bad.join(', ')}` : `동일함 (v${version})`); process.exit(bad.length ? 1 : 0);
}
for (const [f, t] of files) fs.writeFileSync(f, t);
