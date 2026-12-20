# 작업별 읽을 파일 (이것만 읽고 시작)

전체 지도는 `HandOff/source-map.md`. 아래는 자주 하는 작업의 최소 묶음. 테스트는 같은 이름의 `tests/<이름>.test.js`.

| 작업 | 먼저 읽을 파일 |
|---|---|
| 앱 진입·훅 등록 | `src/main.js` |
| 메뉴·탭 구성 | `src/ui/tabs.js`, `src/ui/app.js`(사이드바 섹션 접기·레일·⋯ 메뉴·위쪽 메뉴 알약·모바일 탭바·검색 칸 옮겨 붙이기), 모양 `src/ui/navcss.js`, e2e `tests/e2e/run-nav.mjs` |
| 홈 화면 | `src/ui/screens/home.js`(위젯 내용), 격자 `src/ui/homegrid.js`(배치 계산)·`src/ui/screens/homegridui.js`(끌기·크기)·`homegridcss.js`, 둘러보기 `src/ui/screentours.js`, e2e `run-home-grid.mjs` |
| 꾸미기·테마 | 12-20부터 라이트·다크 + 포인트 색: `src/ui/theme.js`(simpleTheme·effectiveTheme·kitLook·POINTS, 예전 값은 theme.legacy), 적용 `app.js` applyTheme·ui-kit `mountKit` vars, 고르기 `src/ui/lookparts.js` simpleParts·`screens/settings.js`, 시험 `tests/theme-simple.test.js`. 옛 글래스(`glasscss.js`·`glassthemes.js`)는 코드만 남음 |
| 탭 이동 경합(늦게 끝난 화면) | `src/ui/staleguard.js`, `src/ui/dom.js` clear, e2e `run-tab-race.mjs` |
| 위젯 홈(켜고 끄기·수명) | `src/data/widgethome.js`, 설정 카드 `src/ui/screens/devtools.js` `widgetHomeCard`, 테스트 `tests/widgethome-ctrl.test.js` |
| 위젯 홈 화면·자동 열기·음악·배치 | `src/widgethome/home.js`(원본 view.js), `src/widgethome/lib/*.cjs`, `style.js`, 테스트 `tests/widgethome-*.test.cjs`, e2e `tests/e2e/run-widgethome.mjs` |
| 프로바이더(요청 만들기·해독·키·사슬·예산) | `src/engine/provider/*`(순수), `src/data/provider/runner.js`·`index.js`, 테스트 `tests/provider-*.test.js` |
| 용량 측정(도구 탭) | `src/engine/sizemeter.js`(순수), `src/data/sizemeter.js`, `src/ui/screens/sizemeter.js`, 테스트 `tests/sizemeter*.test.js`, e2e `tests/e2e/run-sizemeter.mjs` |
| 프로바이더 화면 | `src/ui/screens/provider.js`, `provider/more.js`, e2e `tests/e2e/run-provider.mjs` |
| 장기기억 — 메시지 식별/앵커 | `src/engine/chattext.js`, `src/engine/memoryreconcile.js`, `src/data/memoryload.js` |
| 장기기억 — 자동 분석 흐름 | `src/data/memoryrunner.js`(분석·백필), `src/data/memoryturn.js`(턴 흐름·확정), `src/engine/memoryapply.js`(결과 반영) |
| 장기기억 — 프롬프트 | `src/engine/memoryprompt.js`, `src/data/memory-default-prompts.js` |
| 장기기억 — 주입 | `src/data/memoryinject.js`, `src/engine/memoryinject.js`, `src/engine/recall.js` |
| 장기기억 — 정규식 전처리·[Dusk.memory]·HypaPlus 가져오기 | `src/engine/regexprep.js`, `src/data/regexprep.js`, `src/engine/memoryinject.js`(insertBlock), `src/engine/hypaimport.js`, `src/data/hypaimport.js`, `src/ui/screens/memory/hypamodal.js` |
| 장기기억 — 저장소 | `src/data/memorystore3.js` (키 `dusk.mem.v3.*`), 마이그레이션 `src/engine/memoryv3.js` |
| 장기기억 — 화면 | `src/ui/screens/memory/index.js` → 필요한 하위 파일(`mhome.js`, `wikiview.js`, `settings.js` …) |
| 스킬(코코아전트 호환)·웹 도구 | `src/engine/skills.js`, `src/engine/skillcfg.js`, `src/engine/skillhook.js`, `src/data/skillstore.js`, `src/engine/cocoamigrate.js`, `src/ui/screens/memory/skills.js` / 웹: `src/engine/websearch.js`, `src/data/webtools.js`, `src/engine/webhook.js` / 주입 지점: `src/data/memoryturn.js`(stageCall), `src/data/memoryrunner.js`(run) |
| 모델·API 호출 | `src/data/modelhub.js`, `src/engine/runai.js`, `src/engine/modelcfg.js` |
| 로어북 | `src/engine/lorerules.js`, `src/data/lorerules.js`, `src/ui/screens/loredusk.js` |
| 로어북 더스크화 규칙 설계 | `src/dev/aibuild/lorerefine.js`(duskdesign.js 규격 재사용), `src/ui/screens/loredusk.js` |
| 봇빌더 연동(AI로 봇 만들기) | `src/engine/workshop.js`, `src/data/workshop.js`, `src/data/workshoppatch.js`, `src/ui/screens/workshoplink.js`, `src/data/plugins.js`(DA Interop 동작) |
| 페르소나 빌더 | `src/data/personabuilder.js`(코어 공유), `src/data/personasop.js`(SOP 3단계·NAI 태그·비교, 애드온 전용), `src/ui/screens/personabuilder.js` |
| 모듈 호환(모듈 이미지가 봇 이미지처럼) | `src/engine/modcompat.js`(태그 모양 학습·등록부·지키기·그리기, 순수), `src/engine/modcompatprompt.js`(모델 안내), `src/data/modcompat.js`(훅·캐시·진단), `src/ui/screens/modcompat.js`, `addons/modcompat/index.js` — 전부 애드온 전용 |
| AI로 봇 만들기 | `src/ui/screens/aibuild.js`, `src/ui/screens/newbot.js` |
| 테마 빌더/꾸미기 | `src/ui/screens/themebuilder.js`, `src/ui/screens/chattheme.js`, `src/ui/theme.js` |
| Erosync(NSFW 장면 강화, 격리 이식) | `src/erosync/erosync.js`(본체 — addon-rebuild부터 조각별로 모듈로 나누는 중, 원본은 git 이력과 비교), `src/erosync/axes.js`(8축·성적 축 정의), `src/erosync/prompts.js`(지시문 등록부 기본 글), `src/erosync/pure.js`(엔진 상태를 안 쓰는 순수 조각 — 나머지 + 아래 파일 다시 내보냄), `pure-util/cbs/cycle/provider/source/backup/config/koco/profile/session/relation/analysis/director/lore.js`(주제별, 앞쪽 층이 뒤쪽을 안 부름), `src/data/erosync.js`(켜기/끄기), `src/ui/screens/memory/erosyncui.js`(기억 설정 카드) · 매 턴 계산: `src/erosync/turnupdate.js`, `src/data/erosyncturn.js`, `src/ui/screens/memory/erosyncturnui.js`(HandOff/EROSYNC-TURN.md) · 위키/관계도 연동: `src/engine/erosyncview.js`, `src/ui/screens/memory/erosyncwiki.js`(+`personv2.js`), `src/ui/screens/relmap.js`(Erosync 층 칩) |
| 플러그인 탭·DA Interop | `src/data/plugins.js`, `src/data/interopSnippet.js`, `src/ui/screens/plugins.js` |
| 플러그인 코드 수정(Cellar가 대신 고침, RisuBard) | `src/data/cellarplugins.js`, `src/ui/screens/pluginedit.js`, `src/ui/screens/plugins.js`(행 메뉴), Cellar 저장소 `plugins.cjs` |
| 플러그인 매니저 기능(켜기/끄기·별칭·순서·삭제·등록·중복·백업복원·프리셋·메타·스토리지 편집) | `src/data/pluginmgr.js`, `storagemgr.js`, `ui/screens/pluginmgr.js`, `storageedit.js`, `plugins.js`, Cellar `plugins.cjs` mutate | tests/pluginmgr·storagemgr, e2e run-pluginmgr |
| 설정 | `src/ui/screens/settingstab.js`, `src/ui/screens/settings.js` |
| 리수폿 통합 (addon-rebuild부터 직접 고치는 소스) | `src/engine/pot/*`, `src/data/pot/*` 직접 수정. `tools/pot-split.mjs`는 `--check`(원본과 차이 보기)만, 덮어쓰기는 `--force`. `tools/pot-patches.json`은 예전 생성 때 패치 기록(이미 반영됨). 원본은 `ref/risupot` 브랜치 |
| 스크립트 훅 합치기·호스트 부담 | `src/data/hookbus.js`(input·output·display 훅을 종류당 1개로), `src/main.js`(api 프록시), `src/ui/watch.js`(폴링 간격), `src/data/dbcache.js`(읽기 전용 DB 캐시 `dbRead`) |
| 빌드·릴리스 (릴리스·버전은 사용자 지시 시만) | `tools/build.mjs`, `.github/workflows/release.yml`, `package.json`, `CHANGELOG.md` |

## 빠른 검색 팁
- 함수 위치: `grep -rn "export function 이름" src/`
- 사용처: `grep -rln "이름" src/ tests/`
- 큰 파일은 필요한 줄 범위만 읽기.
- 스텔스 모양 만들기·고치기 → docs/STEALTH.md
