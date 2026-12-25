## [v2.7.2, 배포 전] 유미 호환 (12-25, 브랜치 fix/report-329-331) · 장기기억 1.7.7 · 캐싱 0.3.4
- **방법**: 진짜 유미 1.22.3 파일 + 빌드한 애드온 + 가짜 Gemini 서버를 브라우저에서 함께 돌려 쟀다(유료 호출 없음, 장치는 커밋 안 함).
- **훅을 끈 유미에서 상자가 사라짐**: 유미는 답이 끝나고 2초 뒤에 하루 합계를 저장한다. 그 사이 끝난 보조 호출과 한 줄로 합쳐져 못 가렸다 → ① 답 뒤 보조 호출은 숫자를 읽을 때까지 기다린다(`cacheview.js` `hold`, 보통 3초·길어도 6.5초, `main.js`가 부름) ② 답이 막 끝난 때의 합계를 한 번 더 적는다(`pmstats.js` `near`). 훅을 켠 사람은 안 기다린다.
  - 남은 한계: 앞 답의 기억 분석이 이번 답과 2초 안에 겹쳐 끝나면 못 가린다. 유미 훅을 켜야 정확하다.
- **PDF·그림 변환**: 파일이 매 턴 새로 만들어져 캐시는 원래 0%에 가깝다. 상자 머리를 ‘입력 N% 줄임’으로, 어느 쪽이 싼지 어림(`cachescore.js` `convertCost`, `cacheview.js` `convertNote`). `<pm-pdf>`로 나눠 보내기는 하지 않기로 함(통째 PDF가 이미 싸고 수동 지정을 켠 사람만 됨).
- **지난 턴 글이 다시 나감**: 훅이 새로 달린 직후 맨 뒤 훅이 기억 훅보다 먼저 불리면 지난 요청의 맞춤 작업(`fitJob`)이 쓰였다 → `memoryinject.js` `talkId`·`early`로 누구 요청인지 가린다. 대화 표식(memo)이 없는 요청은 가리지 못해 예전 그대로.
- **기록 실패 까닭**: `auto-wiki.js` `hiddenCause`. 모델 답 앞부분(이야기 글)은 뺀다.
- [ ] ‘기록 복구 직후 1초 안팎 실패’(신고 40여 개)의 원인은 못 찾았다. 첫 실패 뒤 복구·여러 번 실패·새로고침 뒤 복구는 모두 정상이었다. 다음 신고에 까닭이 남으니 그때 본다.
- [ ] `run-onboard`는 옛 시작 안내를 찾아 실패한다(새 안내는 화면으로 확인함). 낡은 화면 시험 정리 때 함께.
- 시험: `tests/yumi-1225.test.js`, `tests/hookorder-1225.test.js`, `tests/pmstats-1222.test.js`. 못 해 본 것: 실제 리스·실제 폰·실제 Gemini, OpenAI·Anthropic 형식, 모델 그룹 재시도, 라우터.

## [v2.7.1] 캐싱·플러그인 전체 점검 (12-25, 브랜치 fix/report-329-331) · 장기기억 1.7.6 · 캐싱 0.3.3 
- **이어붙이기**(`engine/appendledger.js`): ① 다시 생성 때 숫자만 바뀌면 옛 블럭이 그대로 갔다 → 보낸 블럭 뒤에 `UPDATED` 아래 바뀐 줄만 덧붙임(`L.base`). ② 양식이 같은 로어북은 앞 인물과 같은 줄이 빠졌다 → 제목 줄이 처음이면 통째로(`isNewEntry`, `ENTRY_SEEN` 0.85).
- **자동 맞춤**(`engine/autofit.js`): 새로 켜졌다고 알린 글이 꺼지면 `### No longer applies`. **저장**(`data/gemtail.js`): 원문 지문(`raws`), 채팅별 타이머(`afTimers`).
- **#341·#343**: 프로바이더가 글을 PDF·그림으로 바꿔 보내면 실제 입력이 보낸 글의 절반도 안 된다 → `cachescore.js` `converted`. 판정 문구를 바꾸고 깨짐 집계·학습에서 뺌. 입력 숫자 모양으로 짐작한 것이고, 제보자 설정은 확인 못 함.
- **이야기 날짜**: 상태이상·흔적·여파·몸 계산이 장면 시작 날짜(`when`)만 봤다 → `scenenow.js` `folderWhen` 한 곳으로(11곳). 월경 날짜는 대사 속 날짜를 뺀다(`dropSaid`).
- **리스 꾸미기**: ① `.dk-x ~ button`처럼 부품 옆을 가리키면 css 검사를 빠져나갔다 → `risukit.js` `inKit`(마지막에 가리키는 것이 부품이나 그 안쪽일 때만 통과). ② 값 바꾸기 뒤 묻기·채팅 옮기기를 이어 하면 값이 사라졌다 → `risukit-view.js` `run`의 `keep`.
- **루네 캐시 설명**(`engine/runecache.js`): 글이 바뀌어 나간 턴을 Dusk 버그로 자동 신고하지 않게 `converted` 사실을 넣음.
- 낡은 화면 시험 둘 고침: `run-regrade`(기다리는 시간), `run-cacheaddon`(2.6.4에서도 23/24, 이제 한 번도 안 깨져서 생긴 실패).
- 시험: `tests/cache-1225.test.js`, `tests/story-now-1225.test.js`, `tests/kit-1225.test.js`. `appendledger.test.js`의 '숫자만 바뀐 다시 보내기' 규칙은 ①에 맞춰 바꿈.
- **직접 지운·고친 기억**(사용자 결정 12-25): `engine/forget.js`가 화면 저장 앞뒤로 사라진 줄을 찾아, 캐시 엔진 `gemtail.forget`이 이어붙이기 장부와 자동 맞춤의 지난 요청에서 그 줄만 뺀다(그 턴 캐시 한 번 깨짐). 화면에서 지우는 저장은 꼭 `memStore(ctx)`로 한다(자동 기록은 저장소를 바로 씀 — 빼지 않음). 옛 캐싱 애드온이면 예전처럼 남는다. 시험 `tests/forget-1225.test.js`.
- **버전**: 2.7.0으로 가운데 숫자를 올린 것은 사용자에게 묻지 않은 실수였다. 다음부터 끝 숫자만 올리고, 가운데·앞 숫자는 먼저 묻는다.
- [ ] 화면 시험(e2e) 88개 중 50여 개가 새 화면 전의 버튼을 찾아 실패한다. 지금 화면을 보는 시험은 통과. 정리 필요.
- 못 해 본 것: 실제 폰·실제 리스·실제 AI.

## [v2.7.0] 기억이 다시 켜짐·새 인물 버튼·이야기 날짜·달 탭·신고 #339·#344 (12-25, 브랜치 fix/report-329-331) · 장기기억 1.7.5
- **기억이 다시 켜짐**: ① 꺼 둔 캐싱·기억카드를 업데이트하면 필요한 애드온(장기기억)까지 켰다(`addons.js` `install`). ② 새 화면 스위치가 저장에 실패해도 꺼진 것처럼 보였다(`parts/src.js` `memSet`), 저장 직후 새로고침하면 유실(`memoryswitches.js` `flush`).
- **위키 문서 직접 만들기**: 인물위키 제목 옆 ‘새 인물’(`FX.wnew`), 기록만 있는 인물에는 ‘문서 만들기’(`FX.mkdoc` → `wikifeed.js` `make`). 위키가 없는 채팅에서도 된다(`wikiOn`). 이름이 겹치면 그 문서를 연다.
- **이야기 날짜**: 글에 날짜 숫자가 없으면 첫날에 멈췄다 → `scenenow.js` `dayShiftOf`(다음 날·사흘 뒤), 밤 → 아침은 하루 넘김. 셈한 날짜는 `scene.day`(적힌 날짜가 늘 이긴다), 리롤 기준은 `scene.nowFrom`, 앞날짜로 바로잡힌 장면은 `scene.isoLine`. 대사 속 날짜는 뺀다(`storytime.js` `dropSaid`). 새 화면 ‘지금 장면’은 시작한 때(`when`)만 보여 주던 것 → `nowText`·`sceneOf`. 모두 더해진 칸이라 옛 데이터는 그대로 읽힌다.
- **달 탭**: 폰이 손 뗀 뒤 보내는 흉내 마우스가 두 번째 탭이 되어 바로 닫혔다 → `floatbtn.js` `pressGate`. 좌표가 있으면 길게 눌러도 자리를 안 바꾼다.
- **#339·#344**: 호감 수치를 끈 설정에서 빈 수치 알림(`retrytoast.js`, `memoryturn.js` `affinityNumbers`).
- [ ] 허브에서 #332~#337·#339·#344를 done으로(토큰으로는 안 됨).
- 조각(`parts/*`)을 고치면 `node tools/moonui.mjs`를 먼저 돌린다(`npm run build`는 다시 묶지 않는다).
- 시험: `tests/report19.test.js`, `addons`, `floatbtn`, `retrytoast`, `node tests/e2e/run-wikinew.mjs`, `run-hostrules.mjs`. `run-wiki-strangers.mjs` 실패는 고치기 전 코드에서도 같음.
- 못 해 본 것: 실제 폰·실제 리스·실제 AI 기록. 남은 신고: #338·#340·#342(건의), #341·#343(캐시), #345(링크만 있음).

## [v2.7.0] 리스 꾸미기 (12-25, 브랜치 fix/report-329-331)
- **무엇**: 작업실 → 리스 꾸미기(`kitx`). 코드 없는 JSON 한 장(꾸미기 파일)으로 리스 화면 전체를 바꾸고, 봇마다 다른 꾸미기를 고른다. 봇 화면 → 규칙 → 봇 설정에도 줄이 있다. 새 리스(2026.12.240부터) 본가만.
- **파일**: 형식·검사 `data/risukit.js`, 겉모습 `risuskin*.js`(설정 화면 네 가지는 `risuskin-settings.js`), 부품 `risukit-view.js`, 보관 `kitstore.js`, 입히기·봇마다·원래대로 `kitlive.js`(`ctx.kits`, `globalThis.__duskKits`), 화면 `ui/moonui/kitfeed.js` + `parts/kitlive.js` + `css/kit.css`. `risuskin-trial.js`는 안 쓴다.
- **스킬과 견본**: `docs/risu-skin/`을 고치면 `node tools/kitstarters.mjs` → `data/kitstarters.gen.js`(시험이 빠뜨림을 잡는다).
- **규칙**: 늘 쓰는 꾸미기는 리스 데이터(theme·guiHTML·customCSS)에 적어 켜지기 전부터 그 모습, 봇마다 고른 것은 화면의 `#customcss`에만(늘 쓰는 것이 없으면 그것을 적는다). 쓰던 모습은 `base`에 두고 원래대로·Dusk 끄기 때 되돌린다. 리스에서 테마를 직접 바꾸면 물러난다. 스텔스·채팅 테마와는 한 번에 하나만.
- **리스가 플러그인에 `username`·`userIcon`을 주지 않는다**(allowedDbKeys) → 내 이름은 페르소나에서(`youOf`).
- **끌 때 정리**: `unloadclean.js`가 리스의 원격 목록(SafeClassArray)을 펼치려다 실패해 아무것도 못 지웠다 → `length()`·`at(i)`.
- 시험: `tests/kits.test.js`, 진짜 리스 2026.12.240에 플러그인으로 설치해 PC·태블릿·폰 크기로 눌러 봄(봇 바꾸면 PC 0.06초 안팎).
- 못 해 본 것: 다른 AI가 스킬로 파일을 만드는 것(사용자가 나중에 하기로), 실제 폰.

## [v2.6.4] 포켓리스 댓글 3건·신고 #336·#337·다시 정리 버튼 (12-24, 브랜치 fix/report-329-331) · 장기기억 1.7.4 · Cellar 0.1.4
- **창 여는 줄이 안 눌림**: `wiki.js` `wikiClick`(먼저 가로챔)과 `set.js` `setClick`이 같은 `data-open`을 다른 뜻으로 썼다 → 위키 쪽을 `data-opn`으로. `tests/moon-clicks.test.js`가 겹침을 잡는다.
- **끌면 맨 위로**: `code.js` `oy`가 창 안 스크롤 칸(`.bd`, position 없음)을 건너뛰어 창 밖까지 더했다. `src.js`의 `removeEventListener`는 감싼 함수를 못 떼던 것도 같이.
- **#336 폰 끊김**: 하늘(`.cel`)이 종이 뒤까지 화면 전체를 그렸다 → `celFit`(폰·태블릿은 머리 높이+150, 관계도·투명 종이·넓은 화면은 전체), 종이가 덮으면 opacity 0. 폰은 뒤 흐림을 뺌(유리 값을 바꾼 사람은 `data-lk-glass`로 그대로). `slowWatch`가 메뉴 이동 때 1초 45장 아래를 두 번 이어 보면 `data-slow` → `easy()`면 `sky()`가 바로 놓는다.
- **#336 기억 받기**: `?pack=1`이면 Cellar 0.1.4가 `{ gz, len }`(gzip+base64)로 보내고 `memoryremote.js`가 푼다. HTTP gzip은 쓰지 않는다: 리스 서버 `/proxy2`가 풀어 버리고, 리스 본가는 옛 content-length를 넘겨 잘릴 수 있다. **`wiki.history`는 떼지 않는다**(리롤 되돌리기·주기 맞춤·인물 기록이 쓴다, #337).
- **다시 정리**: `parts/redolive.js` + `wikifeed.js` `redo`(plan·run·state·stop). 위키 실패(`care.due`)를 먼저, 그다음 지난 대화 분석. 직접 누른 것은 거절·중지된 기록도 다시(`autoretry.js` `GONE`).
- 시험: `run-moonopen.mjs`, `run-smooth.mjs`, `run-redo.mjs`(가짜 AI 응답).
- 못 해 본 것: 실제 폰·실제 리스·실제 AI, 파이어폭스 실측.
- [ ] 허브에서 #332~#337을 done으로 바꾸기(토큰으로는 안 됨)

## [v2.6.3] 신고 #333·#334·#335 (12-24, 브랜치 fix/report-329-331) · 장기기억 1.7.3 · 기억카드 0.2.1 · 스텔스 0.4.1
- **#335 새 화면 일기**: 본체가 `ctx.memory`를 열거되지 않는 getter로 붙이는데 `wikifeed.js`가 `{ ...ctx }`로 복사해 memory가 빠졌다 → `Object.create(ctx)`. `main.js` getter도 열거되게. **ctx는 펼쳐서 복사하지 않는다.** 시험 `tests/e2e/run-report-335.mjs`(고치기 전 코드에서 신고 문구 그대로 재현).
- **#334 스텔스**: 리스 2026.12.240부터 `.risu-chat-menu`가 입력줄 상자 안에 있다 → 버튼 규칙에서 빼고 입력줄 위에 띄움. 옆 목록 바탕은 `.sidebar-layout-slot .setting-area`도. 옛 리스 구조도 같이 확인.
- **#334 화면**: `{{user}}` 표시(`username.js` `watchUserName(host, ok)`, 달 화면은 `host.js` `NAMED` 화면에서만), 머리 버튼 묶음 `.oacts`, 빈 칸 알림 `askIn`(`parts/code.js`), 태블릿 카드, `textarea.rb-input`, 플러그인 버전 칸 `versionOfPlugin` 등.
  - 신고의 캐릭터 나이 확인 요청은 하지 않는다(사용자 결정 12-24: 프론트엔드가 맡는다).
  - 첫 안내가 늦게 뜬다는 것과 옛 답에 캐시 상자가 붙는다는 것은 재현하지 못했다(캐시 상자 짝은 v2.6.0에서 이미 고침).
- **#333 새 인물 문서 0개**: `writer-proposal.js`가 새 인물에 `current_state`를 요구했는데 Dusk 기록기는 그것을 쓰지 않는다 → `identity`만 있어도 받음. 루네가 `/cellar/` 요청을 모델 실패로 읽지 않게.
- `username.js`가 본체 공유 모듈이 되어 장기기억·기억카드 minCore 2.6.3.
- [ ] 허브에서 #332·#333·#334·#335를 done으로 바꾸기(토큰으로는 안 됨)
- 못 해 본 것: 실제 리스·실제 폰(스텔스는 새 리스 소스 구조를 본뜬 화면에서 확인).

## [v2.6.2] 디자인 고르기·비슷한 말로 찾기·신고 #332 (12-24, 브랜치 fix/report-329-331) · 장기기억 1.7.2 · 캐싱 0.3.2
- **홈 문구**: 구름바다는 큰 제목 아래 `<br>`을 숨겨 "여기에그 채팅이"로 붙었다 → `<br> `(뒤에 띄어쓰기). 시험이 지킨다.
- **디자인(달밤·구름바다) 고르기 자리**: 오른쪽 위 꾸미기 단추의 창과 설정 → 화면·앱 → 꾸미기(같은 창). 그림은 `parts/cloud.js` `NW.dz()` 하나를 작업실 → 꾸미기와 같이 쓴다. ‘더 꾸미기’는 작업실 → 꾸미기로 간다.
- **찾기**: `src/ui/moonui/finder.js`(순수)에 갈 수 있는 곳(PLACES), 설정별 다른 말(SETW), 뜻이 같은 말(SAME), 순위(rank·pick). 화면은 `parts/spot.js`와 설정 화면의 찾기(`parts/set.js`)가 같이 쓴다. 이름 → 다른 말 → 뜻이 같은 말 → 초성 → 긴 문장 일부 → 틀린 철자 차례.
  - **설정이나 화면을 새로 만들면 `finder.js`에 다른 말을 적는다.** 빠지면 `tests/moonfinder.test.js`가 알려 준다.
  - 화면 시험 `node tests/e2e/run-moonwords.mjs [사진 폴더]`: 찾기에 있는 곳을 하나씩 열어 본다.
- **#332 프로바이더에서 PDF를 켰는데 루네가 켜라고 함**: Dusk는 프로바이더(유미 등)의 PDF 설정을 볼 수 없는데 "프로바이더의 PDF 설정을 켜 주세요"라고 적었고, 루네가 그 말을 옮겼다. `data/gemtail.js` 문구, `engine/runecache.js` 사실, `engine/runedoctor.js` 규칙을 고침. 시험 `tests/report-332.test.js`.
- 두 애드온의 minCore는 2.6.1 그대로(새 공유 모듈을 쓰지 않음).
- [ ] 허브에서 #332를 done으로 바꾸기(토큰으로는 안 됨)
- 못 해 본 것: 실제 리스·실제 폰, 진짜 루네(AI) 답.

## [v2.6.2] 온보딩 칸 유실 (12-24, 브랜치 fix/report-329-331)
- 리스 봇의 `onboarding`(채팅 시작 화면, `extensions.risuai.onboarding`)을 카드 가져오기와 `.charx` 내보내기가 버리던 것. `formats/card.js` `normOnboarding`, `devfile.js`, 이름표 `character.js`. 시험 `tests/onboarding-card.test.js`.
- 카드에 온보딩이 없으면 이미 있는 것을 지우지 않음. 리스가 나중에 더하는 칸은 그대로 남김.
- 이미 빠진 채 들어온 봇은 저절로 안 돌아옴 → 같은 카드로 업데이트하면 "온보딩 추가"로 들어온다.
- 못 해 본 것: 실제 리스 화면. `run-smoke.mjs`의 실패 5개는 고치기 전 코드에서도 같음.

## [v2.6.1] 신고 #325~#331 (12-24 배포, 브랜치 fix/report-329-331, v2.6.0 = 0f35eb51에서 분기) · 장기기억 1.7.1 · 캐싱 0.3.1
- **#329 캐시 매 턴 0% + "Dusk · 새로 켜짐"**: 2.6.0에서도 그대로 깨지던 것.
  - 뿌리: 내 말 뒤에 매 턴 바뀌는 큰 assistant 상자(`<x>…</x>`, 3.5~4.6천 토큰)가 있고 앞뒤에 system·한쪽만 열린 태그가 섞이면 keepPost·keepWide가 모두 물러나, 봐주는 끝(약 2,050)을 넘는 순간부터 매 턴 깨짐. 진단 `left`에 `>a4349box`처럼 보인다.
  - 고침: `engine/appendledger.js` `boxUp` — 상자만 이번 내 말 바로 앞으로 올리고 역할·글자 그대로 기억. 설정은 ‘내 말 뒤 바뀌는 글 앞으로’(liftPost, 기본 켬)를 따름. 처음부터 늘 같은 상자·작은 상자는 안 옮김.
  - 모의(실제 API 아님): hubBoxMix4 깨진 턴 12 → 0, 나머지 316가지는 결과 같음. 대신 입력이 턴마다 상자 크기만큼 늘어난다(로어북 칸 한도에서 새로 시작).
  - 문구: 원인이 Dusk·플러그인이면 "새로 켜짐" 대신 "이번에 새 글을 넣음"(`breakcause.js` howText). 허브로 가는 이름(causeKey)은 그대로.
  - [ ] 제보자 실기기 확인. 23:54 → 00:00에 장부가 한 번 새로 시작한(n 25 → 1) 까닭은 기록만으로 모름
- **#331 리스 PC 설치판 2026.12.240 통신 고장(`missing client-config header`)**: 우리가 못 고침(리스 쪽). `engine/hosterr.js` — 다시 보내지 않고(3번 → 1번) 이유와 할 일을 알림. 제보에 리스 종류(PC 설치판·웹·서버)를 적음(하루 한 번 통계에는 안 넣음). 부품 버전 이야기는 제보자 말이고 직접 확인은 못 함.
- **#330 AI 창 보내기 단추를 홈바가 가림**: 2.6.0에서 이미 고쳐짐(#320-8). 440×796에서 2.5.6은 재현, 지금은 이전·새 화면 모두 눌림 확인. 실제 아이폰은 안 해 봄.
- **#325~#328**: 2.6.0에 이미 들어감 → 허브에서 done으로 바꾸면 됨.

## [2.5.0 준비] 브랜치 fix/report-294-313 (feat/ui-renewal 95879889에서 분기, 12-21) — 미배포·main 안 합침
- **나이 확인 제거(12-24, 사용자 결정)**: 인물 나이 판정, 프롬프트, 기록·주입·UI 차단을 제거했다. 프론트엔드가 담당한다. 아래에 남은 이전 나이 게이트 기록은 과거 상태다.
- **달 화면 인물위키 잇기(12-24, v2.5.7에 같이, 미배포)**: 기억·인물위키·이야기·인물 화면이 견본 값이 아니라 지금 채팅 기록을 읽고 씀.
  - `src/ui/screens/memory/wikifeed.js`(읽기·저장·되돌리기, 장기기억 애드온 svc `memoryui.wikiFeed`) ↔ `src/ui/moonui/host.js` H.wiki ↔ `src/ui/moonui/parts/live.js`(저장되는 칸 목록 `edOK`·`arOK`, 견본 값 비우기, 가짜 동작 덮어쓰기). 저장되지 않는 칸은 읽기만(`data-ro`).
  - 되돌리기는 저장 직전 폴더를 통째로 복원. 그 뒤 새 기록이 쌓였으면 되돌리지 않음.
  - **나머지 화면(12-24)**: 사용자 기준 "견본하고 동일하게 진행하되 가독성만 높이라고". 견본 코드(`parts/`)를 그대로 두고 뒤에 이어지는 `*live.js`가 가짜 동작을 덮는다. 자료는 `src/ui/moonui/*feed.js`, `src/ui/screens/{cards,memory}/moonfeed.js`, `src/ui/screens/memory/toolsfeed.js`(기억 도구).
  - **성인 탭(12-24)**: 견본의 다섯 칸을 진짜 기록에 이음. 나이 확인은 이후 사용자 결정으로 제거.
    읽기·저장 `src/ui/screens/memory/adultfeed.js`(칸 목록 SLOTS) ↔ `wikifeed.js`의 `adult` ↔ `parts/who5.js`·`who6.js`(그리기) ↔ `parts/adultlive.js`(탭 보이기, 저장되는 칸 `okA`, 설정 창). 인체 모형은 `lifecards.js` bodyCard의 것을 그대로 꺼내 씀.
    앱에 자료가 없어 뺀 견본 칸: 피임 4단계·방법 8가지(원래 4가지로), 키·흉터·알레르기, 취향의 확신도, 경쟁, 직전 장면 되돌리기, 직접 적은 글, 설정의 SFW/NSFW/NSFW+·프리셋.
    같이 고친 것: 비어 있던 ‘알고 있는 것·자주 하는 행동·개요·지금 상태’를 새 화면에서 처음 적으면 저장이 안 되던 것(wikifeed `secPut`의 provenance), 게이지 눈금이 끝값과 상관없이 100까지 적히던 것(`tkM`).
  - 이전 화면을 그대로 여는 곳: 프로바이더, 봇 편집의 옛 창 몇 개(그림 관리 im9, 로어북 lo8·lo9, 트리거 옛 편집, AI로 고치기).
  - 칸을 새로 만들면 `EDH`에 저장 함수를 등록해야 한다(없으면 읽기 전용). `[data-n]`은 숫자 세기 효과가 붙으니 이름을 넣지 말 것. 조각끼리 한 함수라 이름이 겹치면 묶기가 실패한다.
  - 못 해 본 것: 실제 리스·실제 폰, 진짜 AI 호출, 옛 화면 e2e(`run-onboard` 등은 새 화면에 맞춰 고쳐야 함).
  - 사본(이 커밋과 같은 내용)에서만 띄워 봄: 폰 390·PC 1180 크기, 19명·31명·빈 채팅, 라이트·다크. 실제 리스·실제 폰은 안 해 봄.
- **v2.6.0 묶음(12-24, 브랜치 feat/v2.6.0-cloud, 미배포)**: 구름바다 + 프롬프트의 `인물 프로필 생성` 단계(`people`) + 애드온 버전 올리기. 나이 확인(`ADULT-AGE-GATE.md`)은 그대로 살아 있음. 작업 폴더에 커밋 안 된 채 남은 ‘나이 확인 제거’ 수정은 이 브랜치에 넣지 않음.
- **구름바다 디자인(12-24, 미배포)**: 사용자 "UI 구름바다 컨셉으로 만들어서 딴거 건들지 말고 UI만 넣어줘. 플러그인 꾸미기에서 선택할 수 있게".
  - 그림·고르기 `src/ui/moonui/parts/cloud.js`, 모양 `css/cloud.css`(#dkm에 `cld`가 붙을 때만). 이을 자리는 `parts/src.js`의 `NW`와 `parts/looklive.js`. 저장은 `ui.moonLook.ds = "cloud"`(없으면 달밤, 기본은 달밤).
  - 작은 글자(10~13px)는 `tools/moonui.mjs`가 `--fu`를 끼워 구름바다에서만 1px 키운다. 끄면 원래 크기.
  - 확인: 달밤 8장면은 고치기 전과 점 단위로 같음. 구름바다는 폰 390·360, 태블릿 820, PC 1180, 밝게·어둡게. **실제 리스·실제 폰은 안 해 봄.** 채팅 위에 뜨는 것(캐시 상자, 떠 있는 버튼)은 그대로 둠.
- **떠 있는 달·찾기(12-24, v2.5.7에 같이, 미배포)**: 사용자 "플로팅 버튼같은 경우도 UI가 안나오거든", "맥 os를 그대로 가져왔더라. 우리 UI랑 어울리게".
  - 떠 있는 달: 리스가 innerHTML의 `x-dusk-*`를 지워 펼친 버튼을 못 찾음 → 자리로 찾음. 같은 뿌리로 옛 막대, 리스 + 메뉴의 업데이트 버튼, 채팅 꾸미기 예비 길, 스텔스 설정 창도 고침. 규칙은 QUALITY.md A.
  - 확인: 리스·리스바드의 실제 SafeElement·DOMPurify 코드를 묶은 시험대(크로미움)에서 누르기·켜고 끄기·끌기. 채팅 상자 10가지는 정화 전후 모양 같음. **실제 앱·실제 폰은 안 해 봄.**
  - 찾기: `moonui/parts/spot.js`·`css/spot.css`. 위는 밤하늘(적는 곳·갈래), 아래는 종이(결과). 폰은 화면 가득. 달이 차는 정도 = 찾은 정도(없음 0, 비슷 .7, 딱 맞음 1).
- **캐싱 강화(12-23, v2.5.7에 같이, 미배포)**: 사용자 목표 "서버 문제가 아닐 경우 어떤 상황에서도 95% 정도 이상", "이름 관계없이", "기존 규칙들을 무시하더라도".
  - 연속 깨짐: 1.6.0(68d5f586, #295 안전장치)의 roomy 어림 때문. 리스가 민 자리를 말 번호로 직접 확인(historytrim `slidFront`·memoryinject). 모의 212가지 깨진 턴 263 → 195, #295 모양 오탐 0.
  - 캐시 유지 핑: 추론 설정 안 바꿈(바꾸면 앞부분 캐시 무효), 객체 본문도 한도, 프로바이더 경로는 `withCap`(data/keepalive)이 리스 maxResponse를 부르는 순간만 16으로. 진짜 메시지가 나가면 먼저 되돌리고 기다림(cachekit apply `settle`), 앱이 도중에 꺼지면 켤 때 되돌림(dusk-keepalive). 한도를 넘기면 1번 만에 6시간 쉼.
  - 모델 이름: engine/cachemodel.js 한 곳. 옛 Gemini 1~3과 다른 회사 계열만 예외, 모르는 이름은 엄격한 방식. **새 모델 이름을 목록에 더하지 말 것.**
  - #293 이어붙이기 끄기 → 시험 끄기(TRIAL 3턴 안에 5%p 안 나아지면 다시 켬).
  - 프로바이더 경로 자동 맞춤: 12-17에 껐다고 했지만 afOn만 꺼지고 afStep은 계속 돌아 반쪽이었음. → 모든 프로바이더에서 켬(사용자 "항상 프로바이더까지 지원하게"). 숫자를 읽을 수 있을 때만 AF_BAD 3턴 연달아 안 이어지면 그 채팅 6시간 끔(afRest). 숫자를 못 읽는 프로바이더에서는 스스로 끄지 못함.
  - 측정: engine/cachescore.js `keepOf` = 캐시 ÷ (min(직전 입력, 이번 입력) − 2,050). 상자·진단에 표시, rec.prevIn·own·cut·lost. **기기에만 저장, 허브로 안 보냄**(보내려면 동의를 따로).
  - 모의(실제 API 아님, 316가지 중 기능을 켠 274가지): 이어진 비율 합계 97.8%, 상황 평균 99.3%, 95% 미만 12개. 앞서 적은 "95.5 → 98.7%"는 모의 도구가 '시스템으로 채팅 보내기'를 잘못 흉내 낸 값이라 버린다. 고치기 전(304가지) 97.3%·88.7%·54개.
  - 95% 아래로 남은 것: 리스 최대 컨텍스트가 작아 자주 자르는 채팅, 켜자마자의 첫 배우기, 서버 쪽 만료. 상자에서 창을 올리라고 안내한다(ctxLine). **어떤 상황에서도 95%는 보장 못 함.**
  - 자체 학습기: engine/cachelearn.js(외부 모델 없음). 장부 한도를 비용이 가장 적은 턴 수로 정한다. 큰 채팅은 이어진 비율이 조금 내려가는 대신 비용이 22~37% 준다(모의).
  - 빈 줄 제보("[공정한 전개]" 앞 [e] 하나 차이): gemtail `steadyBlanks` — 글자가 같고 빈 줄만 다르면 지난번에 보낸 글로.
  - Jevcache 0.7.10과 비교(라이선스 없음 → 코드 안 가져옴): 외부 모델은 '옮길지·어디까지 한 덩어리인지'만 고름. 캐시를 잇는 일은 일반 코드. 거기는 12턴 또는 쌓인 글 1.6만 토큰마다 새로 시작.
  - [ ] 실기기·실제 API(핑 출력·적중) [ ] 배포 때 허브 SHAPE_FIXED 올리기 [ ] 이어진 비율을 허브로 보낼지 사용자에게 묻기
- **위키: 아는 사이로 시작했는데 '처음 만남'(12-23, v2.5.7에 같이, 미배포)** — 사용자 제보 "오늘 처음 만난것으로 기록", "서로간의 관계도 잘 파악을 못하고".
  - 뿌리 다섯: ① romance `firsts.met`이 처음 같이 나온 장면을 무조건 '처음 만남'으로 ② 기록 AI가 첫 인사(리스는 대화 목록이 아니라 봇 칸에 둠)·봇 설명·페르소나·로어북 관계 설정을 못 받음 ③ 관계 줄은 "새로 드러난 것"만 적게 함 ④ stageLines가 근거 없이 답변 AI에게 "just met, 천천히 가까워지게" ⑤ 만남 기념일도 근거 없이.
  - 고침: engine/knownsetup.js(설정에서 관계 줄만 추림, 채팅당 한 번, 새 인물이 나오면 그 인물 것만. 보낸 줄은 지문만 `folder.setup`에) · engine/knownpair.js(이미 아는 사이인지·처음 만났다는 근거가 있는지). 기록기 `knew` 줄, `noTie`(관계가 빈 쌍). 근거 없으면 '처음 함께 나온 장면'(연표 종류는 met 그대로 두고 `unsure` 표시 — 화면이 숨긴 항목을 종류로 기억함).
  - 토큰(보조 모델): 채팅당 한 번 설정 글(최대 약 5천 자) + 지침 약 230, 매 턴 약 70. 메인 모델은 첫 몇 턴 한 줄 길이 차이뿐. 비밀이라고 적힌 줄은 안 보냄. 허브로 나가는 것 없음.
  - [ ] 실제 보조 모델로 확인(시험은 가짜 응답)
- **화면 훅(12-23, 신고 #327·#328)**: data/latebox.js — 늦으면 글 먼저, 상자는 나중에. 모의(저장소 700ms)에서 새로고침 뒤 모두 보이기 2,816 → 364ms. 늦은 첫 화면에는 이름 링크가 다음에 붙음. display 훅 하나는 로어북 규칙(lorerules) 때문에 남김. MutationObserver 5개는 Dusk 창만 봐서 채팅과 무관.
- **새 '달' 화면으로 옮길 때 챙길 것(12-24)**: 엔진(캐싱·화면 훅·위키 기록)은 같은 코드라 저절로 쓰인다. 화면은 아래를 확인.
  - [x] 홈 카드 마우스 끌기: 새 홈도 ui-kit CoverFlow를 써서 됨 [x] ⚡·로어북 상자: 새 상자(cachebox·lorebox)에 줄바꿈과 작은 창 안내 들어감
  - [ ] 인물 위키 관계: '이제 막 만났어요' 같은 문구는 pairView 단계가 `just met`일 때만(근거가 없으면 `new`라 빈 글). 연표 첫 줄은 eventText를 그대로 쓸 것(직접 '처음 만남'이라 쓰지 않기)
  - [ ] 시작 관계 칩은 knownpair의 START_LABEL(친함·아는 사이·알던 사이) [ ] 기념일은 lifeView의 ann을 그대로(quiet면 알림 없음) [ ] 캐시 이어진 비율(keepPct)과 채팅 전체 요약
- **감정 수치: 말투와 미움 나누기(12-23, v2.5.7에 같이, 미배포)**: 약한 모델이 츤데레의 까칠한 말투를 적대감으로 올리던 것(사용자 제보).
  - 원인: 줄 형식 `to|` 줄에 까칠한 말투를 고를 칸이 없고 `cold` 하나가 적대감 +1·호감 −1이었음. `affinityderive.js`가 적대감 1점마다 호감도를 15점 깎아 더 크게 보임.
  - 고침: `prickly`(변화 없음)·`scorn`(진심으로 미워함, 적대감 +1) 추가, `cold`는 호감 −1만. 적대감은 attack·scorn만 올림. JSON 지침(`memoryprompt.js`)·HUD 판정(`affprompts.js`)·첫인상(`firstTone`의 ‘싫지 않다’)도 같은 기준.
  - 한 번 더 거르기: 새 파일 `src/engine/tonefeel.js` `tameTone`(memoryapply에서 applyEmo 앞). 성격 글·성향이 까칠한 인물이거나 근거가 부끄러움·장난이면 약한 신호를 버림. 배신·위협 같은 큰 사건은 그대로. 이미 쌓인 값은 안 고침.
  - 줄 지침은 새 인물도 4000자 아래여야 함(`tests/recorder.test.js`). 실제 약한 모델로는 안 돌려 봄(유료 호출은 허락 뒤).
  - 빌드 주의: 사본 폴더에서 빌드할 때 `node_modules`를 심볼릭 링크로 두면 애드온에 본체 코드가 또 들어가 크기가 1.5배가 됨. 실제로 복사할 것.
- **신고 #318·#319·#320 + 유미 통계 + 화면 전체 다듬기(12-22, v2.5.7에 같이, 미배포 — 배포는 사용자가 정함)**
  - 화면 기준(사용자 12-22): "초보의 관점" → "사람들이 생각하기를 싫어한다" → "ios의 개발 철학처럼 하되 쉽게, 버튼을 진짜 줄이라는 말이 아니고" → "사용자 친화적으로". **버튼·기능은 빼지 않는다.**
    - 꽉 찬 강조색 버튼은 한 화면에 하나, 나머지는 연한 색(ui-kit Button `tinted`, 옛 화면 `rb-btn soft`). 뒤로 가기는 ui-kit `BackLink` / kit.js `backHead` 하나로(왼쪽 위 ‘‹ 이름’, 44px).
    - 화면 안에 큰 제목이 있으면 위 설명 줄을 비움(app.js OWN_HEAD, `ctx.headDesc`). 폰의 타일 목록은 한 묶음 줄(MemHome Tiles `@max-xl:`). 새 Tailwind 클래스는 미리보기에서 `node ui-kit/build-css.mjs`를 따로 돌려야 보임.
    - 작업실 개요도 새 UI(`src/ui2/screens/work/WorkHub.jsx`, 값은 sectionhome.js renderWorkHub + workhome.js readStatus·workOrder). 옛 drawWork는 `__duskOldUI`에서만. 화면을 붙이는 코드는 workhome.js에 넣지 말 것(단위 시험이 jsx를 못 읽음).
    - 찾기 판(crail.js): 화면 글과 다른 말도 찾음 — `engine/featurefind.js` FEATURES의 `k`(다른 말)·`findByWords`. 기능을 더하거나 옮기면 FEATURES도 고칠 것.
    - 뒤로 가기 부품은 `src/ui/backhead.js`(kit.js에 넣지 말 것: kit.js의 이름이 늘면 안 바뀐 애드온까지 새 본체를 요구함). 애드온이 새 본체를 요구하는지는 빌드된 파일의 이름 목록을 v2.5.6 것과 견줘 확인함.
    - 지운 뒤 되돌리기 알림(적어도 8초): 편집기 항목·판정 기록·봇별 페르소나 설명·위키 항목. 꺼진 ‘세계’는 누른 자리에서 켬.
    - 장기 기억이 잇달아 두 번 그려질 때 첫 화면으로 튕기던 것 → index.js가 그릴 때 `startSub`을 정해 넘김.
  - 유미: 훅이 꺼져 있어도 `pm_usage_stats`(모델별 하루 합계) 앞뒤 차이로 이번 답 토큰을 읽음(engine·data/pmstats.js). 같은 모델 요청이 끼면 모름. 유미 1.22.3·1.22.0 가짜 서버 7/7, 실기기·유료 API는 안 해 봄.
  - #318·#319: 보낸 글 조각이 봇·모듈 표시 정규식에 걸려 ⚡ 상자가 안 닫힘 → `engine/hardtext.js`.
  - #320(점검 보고문 25가지): 편집기 덮어쓰기(editguard), 분석 진행 단추(bfprogress), 고친 기록 표시(markedited), 창 겹침·떠 있는 버튼(fabdock 등), 훅마다 채팅 통째 읽기 묶기(hostreads·apiread·slimbot), ‘쓴 횟수’ 저장 미루기(memorystore3 touchFolder). 큰 채팅에서 빨라진 정도는 실기기에서 안 잼.
- **보조 모델 PDF + ‘지난 대화 분석’ 버튼(12-22, v2.5.7·장기기억 1.6.6, 미배포)**: 포켓리스·리스바드의 모델 프리셋은 프로필에 'vision'이 없고 imageInput(‘이미지 입력’)이 꺼져 있으면 첨부를 말없이 버림(openai-compatible·nanogpt·deepinfra 등 기본 꺼짐, google·openrouter·vertex는 켜짐). 리스 소스 코드로 확인, 실기기·실제 API는 안 해 봄.
  - 버려짐(DUSK_NO_PDF)은 원래 글로 다시 보냈고 이제 까닭을 알림. 서비스가 거절(400 등, `pdfRefused`)하면 기록이 실패하던 것도 글로 한 번 더. `globalThis.__duskNoPdf(칸, "dropped"|"refused")`는 memory.js. 장기기억 PDF를 끄면 30분 기억을 지움.
  - 12-18 결정(‘PDF 없음’이라는 말만으로는 글로 안 보냄)은 그대로 둠.
  - 빈칸 안내(종족·기후·관계 종류·옷차림): 새 채팅은 늘 비어 시작해 매번 떴음 → 홈에는 autoFill이 실패·꺼짐일 때만(`needsManualFill`). confirm="now"면 autoFill이 안 불리던 것도 `fillLater`로 고침. 돌보기 화면의 ‘지금 채우기’는 그대로.
  - 호출 한도 AUX_MAX 3→2(기록 1 + 정리 노트 또는 밀린 일 1, 성인 자리 없앰). 위키 기록이 실패하면 러너가 같은 응답을 따로 4번까지 부르던 것 → `once`(1번, 자리 있을 때만, 실패는 세지 않고 "later"). 가짜 모델 시험: 실패 턴 4번 → 2번 이하. 인물 위키를 끈 채팅은 예전대로 인물마다 물어서 2번을 넘을 수 있음(안 바꿈).
  - 끝난 분석이 다시 돌던 것: 러너가 커서만 봄 → doneHashes도 봄, fillGaps keepAhead, `plainOf`(삽화 표식 뺀 글)로도 대조, ‘마지막 응답만 분석’이 위키까지 같이(호출 1번).
  - **미해결 기록 재시도가 늘 죽던 버그**: auto-wiki가 records에 적던 turnTry·autoTry·refused를 wiki-schema가 거부('record 손상') → 모델 호출 전 실패. 저장 형식은 안 넓히고 횟수는 메모리(autoretry TRIES), 거절·중지는 errorCode "refused"·"stopped". prepareLatest(…, rp)가 글로 응답을 찾아 재시도 결과를 제 응답에 넣음.
  - 생성 중지: stopAll → `__duskStopAt` + auxSlots.halt()(다음 턴까지 뒷일 안 시작). 이미 나간 요청: 본가 리스가 12-20 #1677부터 runLLMModel `abortSignal`을 받음 → aistop 래퍼가 신호를 넘김(옛 틀이 DataCloneError를 던지면 신호 없이 다시). 포켓리스·리스바드는 12-22 최신도 안 받음(그쪽이 받아들이면 저절로 됨). 스트림 답은 다 읽을 때까지 세고 중지하면 끊음. 시험 tests/memoryredo.test.js, 공용 틀 tests/turn-harness.mjs.
  - 버튼: MemHome 첫 화면에 `rb-mem-analyze-all`을 늘 표시. 빈 위키의 죽은 settingsOpen 버튼 3개 → m.jump="tools".
- **유미 1.22.3 호환(12-22 "아직 못잡는다", v2.5.6·장기기억 1.6.5·캐싱 0.2.22, 12-22 배포)**: 진짜 유미를 원본 리스 화면에 띄워 재현. 훅만으로(요청 기록 막고) 3형식×스트리밍 켬/끔은 원래도 읽혔고, 못 읽는 경우가 넷이었음.
  - ① 유미가 10초 넘게 늦게 뜨면 등록 포기 → startPmHook이 뒤에서 4분쯤 더, 그 뒤엔 요청을 보낼 때마다 `__duskPmHook.again()`(20초에 한 번). ② 유미 1.22.0 머리말엔 dusk_atelier가 없어 리스가 메시지를 버림 → why "old". ③ 유미 훅은 기본 꺼짐(우리가 켤 수 없음) → 까닭마다 평생 한 번 알림(`dusk.ui.pmHint.*`). ④ 대화 말의 memo가 지워지면 본 답변도 kind "auxiliary", mode "v3"로 옴 → 답이 끝난 때에 맞는 것이 하나뿐일 때만 사용(pickUsage doneAt).
  - 유미 메타데이터 칸: usage {input, uncachedInput, cacheRead, cacheWrite, output, thinking}, turns(여러 요청일 때만), cost {usd, tier}. tier "reported"만 실제 값으로 씀.
  - 시험은 엔진 묶음(gemtail+cacheview+providerhook)+가짜 서버. 사용자·제보자 기기에서 어느 경우였는지는 모름 → 새 상자 문구로 가려질 것.
- **위키 ‘인물 합치기’ 버튼 + 리스 자르기 오판(12-22, v2.5.5에 같이, 캐싱 0.2.21, 12-22 배포)**: 인물 머리의 ‘일기’ 자리를 ‘인물 합치기’로(일기는 더 보기 안). people.js `mergePerson` — 보는 인물은 정해 두고 상대만 고름(관계도와 같은 창), 나를 보고 있으면 나(페르소나)와 합치기.
  - 허브 깨짐 143건의 ‘리스가 옛 대화를 자름’ 중 95건(43명)은 Dusk 자르기가 자리를 지키던 턴. risuCut이 리스 원본(raw)만 봐서, 보낸 글(out)은 그대로인데도 리스 탓으로 적음 → 보낸 글의 첫 대화 말이 빠졌을 때만. 95건 중 77건은 앞 10%를 넘겨 이어진 뒤 깨짐. **이름만 바로잡은 것이라 캐시율은 안 오름.** 진짜 원인은 0.2.21 기록이 쌓이면 볼 것.
- **일반+성인 기록 한 호출(12-22 사용자 "일반 성인 합치자. 보조모델 검열 덜한거 쓰라하면 되니까", v2.5.5·장기기억 1.6.4, 12-22 배포)**: 12-11에 나눈 것을 다시 합침. recorder.js `ADULT_JOIN`(1단계 줄 맨 뒤, PART 2 앞). 거절·빈 답이면 성인 줄을 빼고 한 번만 더, 그 밖의 형식 오류는 예전처럼 다음 턴.
  - auxslots의 성인 자리는 그대로 예약(거절 때 다시 묻는 몫) → 밀린 일 수는 안 늘고 호출만 1번 줄음. 출력 한도 8192·줄 안내 60줄(합쳐 물을 때만). 끊긴 JSON은 온전한 줄만 살림(plainLines).
  - 실제 모델로 기록 품질(성인 줄 누락 여부)·출력 길이는 안 재 봄. 정리 노트를 다음 턴용으로 미리 받는 방식은 제안만 함(안 만듦).
- **프로바이더 끝단 확인(12-22 "후킹 만들어봐", v2.5.4에 합침, 캐싱 0.2.20, 12-22 배포)**: 옵션 없는 프로바이더가 실제로 보낸 본문을 getFetchLogs에서 찾아 읽기만 함. `engine/reqprobe.js`(열쇠=내 마지막 말+맨 앞 지침, 기억 줄 수 세기) → `data/gemtail.js` probe() → `cacheview` 상자 ‘기억 전달’. 못 가려내면 '모름'(추측 안 함).
  - 순서: 협조 훅 값 → 요청 기록 → 모름. 표식([Dusk Memory)이 빠졌거나 앞 턴 기록이 잡히면 가려낸 이번 기록에서 토큰을 읽음. 저장은 줄 수·상태뿐, 글은 안 남김.
  - 진짜 유미 1.22.0 + 가짜 서버(옵션·훅 끔, 3형식×스트리밍 켬/끔 + 기억 뺀 턴): RisuBard 7/7 토큰·캐시·기억 전달, 원본 리스 웹 7/7 기억 전달(답은 "Streamed Fetch"라 토큰 모름). PocketRisu·폰·실제 유료 API는 안 해 봄. 빌드한 전체 플러그인이 아니라 엔진(gemtail+cacheview)만 묶어 시험.
  - Gemini 본문 끝 200자는 안전 설정이라 늘 같음 → 같은 기록인지는 본문 전체 지문으로. 컵케이크는 라이선스가 AI 분석을 막아 열지 말 것.
- **v2.5.4(12-22 배포, #312 "312부터 진행")**: 리스 PR #1309(12-20 합쳐짐, 정식판 v2026.10.295엔 없음)의 getDatabase(keys, {include}) 사용. `dbcache.js` dbRead(api, keys, include)·dbLite·isWhole.
  - 옛 리스는 둘째 인자를 무시하고 전부 줌(그대로 작동). 일부만 받은 값은 캐시 'characters#칸들'에 따로 담음 — 'characters'에 담으면 다른 화면이 채팅 없는 봇을 받는다. 보여 주기만 하는 곳만 바꿈, **받은 봇을 되쓰는 곳은 안 바꿈**.
  - 새로 dbLite를 쓸 땐 끝까지 따라가 볼 것: castlore modulesOf는 breakcause stageOf가 regex도 씀. dbcache는 애드온이 나눠 쓰는 코어 모듈이라 내보내는 이름이 늘면 minCore도 올려야 함(memory·cards·protlink·provider 2.5.4).
  - 화면 비교(봇 60·채팅 8×60·모듈 12, 리스 실제 필터 코드): 6화면 글자 같음, 관리 홈 7844→883KB, 모듈 6966→138KB, 개발 6832→5KB. 실제 새 리스·실기기는 안 재 봄.
  - 남음: patchDatabase(한 칸만 쓰기, runedoctor 등)는 정식판 뒤에. 캐릭터 목록(charSummary)·장기기억 봇 목록(loadBots)은 채팅 수가 필요해 그대로. themes.js는 #315 때 이미 고침.
- **v2.5.3 (12-22, 사용자 "버그 리폿 보고, 프로바이더 제외하고 배포")**: 아래 2D 버튼(폰에서 안 눌러 봤으면 `느리면 2D로 보기`로 8번 깜빡임, dk-nudge) + **#317**(설정의 옛 자리 줄이 기억 탭만 열어 마지막 화면이 뜸 → defs.js soon 4번째 칸 jump, index.js `lore`, 편집 칸을 창으로) + QuickSettings의 get 없는 open 줄에서 멈춤(#317 로그). 장기기억 1.6.2. 프로바이더 후킹은 안 넣음(결정 대기). #310(성폭력 장면 묘사 방향)·#312(부분 읽기 제안)·#316 플로팅 캐시 시간은 안 건드림.
- 12-22 홈 바로가기 위에 `2D로 보기`/`3D로 보기` 버튼(사용자 "폰 느린 사람들 위해서", v2.5.3): Home.jsx Shortcuts. 기본은 3D 카드 그대로, 2D는 기울기·밀기·그림자 없는 칸. prefs.ui.homeFlat에 저장. 실기기 속도는 안 잼.
- 12-22 처음 쓰는 사람 관점 검토(사용자 "아직도 기능에 접근 못하는 사람들이 있는 듯", v2.5.2 · 폴더 관리/쉬운 로어북 0.1.5):
  - 원인: 애드온을 안 받은 기능은 메뉴에서 숨겨졌고(관리 묶음은 단추까지) 시작 안내는 '다음'만 누르면 애드온 0개로 끝났음. → tabs.js tabMissing + ui/opentab.js: 메뉴·찾기·홈에 '받기'로 보이고, 누르면 묻고 받아서 바로 엶(app.go도 같은 길). 시작 안내 1단계는 받은 게 없으면 추천(장기기억·관리)을 미리 골라 '받고 다음'에서 받음, 나머지는 접음.
  - 홈 바로가기(sc): 하고 싶은 일 8칸으로 바꿨다가 사용자 지시로 3D 카드(CoverFlow) 원래대로. 바꾸지 말 것. 안 받은 기능이 있는 묶음 카드는 메뉴 판을 엶(act.openSection).
  - 메뉴 판: 칸마다 한 줄 설명(tabs.js short), 기억에 인물 위키·안 풀린 이야기·장기설정 추가. PC 아이콘 줄은 아이콘 아래 짧은 이름(12-20 '글자가 너무 많다' 때문에 설명은 안 넣음).
  - 더 줄임(사용자 "이정도도 어렵게 느껴"): 시작 안내 첫 화면 '바로 시작하기' 하나로 끝(추천만 받음, 쓰던 사람은 그대로 · 보조 모델 요금 안내 있음), 둘러보기 10장→5장(오른쪽 사이드바는 직접 열어 보여 줌), 홈에 '채팅하러 가기', 기억이 0이면 숫자 대신 '이렇게 쓰면 돼요' 세 줄.
  - e2e run-nav·run-home-grid는 v2.5.0 전 화면(.rb-nav, n3 위젯)을 찾아 원래 실패함 — 안 고침.
  - easylore 묶음이 새 코어 tabs.js(tabMissing)를 찾아서 0.1.5 · minCore 2.5.2로 올림.
- 12-22 사용자 구상(미착수): 리스 모델은 '더스크'로 두고 유미 같은 프로바이더 앞뒤에 끼기. 리스 소스(edcd687e) 확인 — addProvider로 '더스크'를 등록하고, 받은 요청을 고쳐 runLLMModel({staticModel:"pluginmodel:::이름", allowPlugins:true})로 원래 프로바이더를 부르면 됨. 걸림돌: runLLMModel에 중지 신호·max_tokens를 넘길 칸이 없음, 답에 사용량이 없음(유미 훅 계속 필요), 프로바이더가 실제로 보낸 HTTP 본문은 안 보임, 사용자가 원래 모델을 한 번 골라야 함. 12-14엔 IPC 모델 방식을 안 하기로 했었음. 실기기 미확인.
  - 12-22 추가 시험(가짜 프로바이더, 옵션 없는 nativeFetch·risuFetch): **RisuBard 0.9.101은 getFetchLogs로 최종 본문·답 전체·사용량이 모두 보임**(스트리밍 포함, logFetch:false여도). 원본 리스 웹은 nativeFetch 최종 본문만(답 칸은 "Streamed Fetch"), logFetch:false면 안 보임. PocketRisu는 코드가 비슷하나 미시험, 원본 리스 PC 앱은 코드로만 답이 남는 것을 확인. 기록은 보낸 뒤에 읽는 것이라 최종 본문 고치기는 불가(요청 훅에서 고침). RisuBard는 최근 20건·2MB까지, 그림은 빠짐.
  - 위 "중지 신호"는 절반만 맞음: 답이 흐르는 중의 중지는 전해지고, 답 시작 전 중지만 안 전해짐.
  - 안 함(쉬운 화면): 장기 기억 안쪽 화면·설정 묶음 정리.
- **v2.5.1 (12-22, 사용자 "일단 배포하고")**: 아래 12-22 메모의 미배포 항목(#315·#316·튕김·안 풀린 이야기·몸 상태·둘러보기 사이드바) 모두 포함. 장기기억 1.6.1 · 캐싱 0.2.19 · 관리 0.1.8 · 기억카드 0.1.23(minCore 2.5.1). 허브 신고 상태는 안 바꿈.
- 12-22 "장기기억 때문인지 튕긴다" (미배포): 위키·인물·기록 보기·카드 화면이 봇 하나를 찾으려고 loadBots로 **모든 봇+모든 채팅**을 읽고 state.mem.bots에 창을 닫은 뒤에도 계속 들고 있었음. → loadBot(지금 연 봇만 readChar, 없을 때만 전체), slimBot(채팅 본문 빼고 이름·키·개수만), app.close에서 mem.bots·oneBot·chatCache 비움. 봇 890개·약 100MB 시험 자료: 남는 메모리 112MB → 0MB(봇 목록을 봐도 5MB). tests/bot-load-memory. 봇별 기억·카드의 봇 바꾸기·다른 봇으로 옮기기는 여전히 전체를 한 번 읽음(끝나면 놓음). 실기기 튕김이 멎는지는 미확인(신고 perf의 heapMaxMB로 확인).
- 12-22 허브 신고(열린 14건) 확인, 고친 것(미배포): **#315** 최대 응답 토큰 하나를 알려고 1분마다 인자 없는 getDatabase()로 봇 전체를 받던 것(memoryinject respNow) → ["maxResponse"]만, 테마 저장도 필요한 칸만. tests/report-315가 인자 없는 호출을 막음(제보자 실기기 확인 대기). **#316** ‘인물 위키 · NSFW 설정’에 성인 항목이 두 번 → flowSections noAdult.
  - 안내로 끝: #300(설정 → 캐시·비용 → 옛 대화 자르기에 스위치 있음) #296(설정 → AI 모델의 위키 단계 모델) #288·#289(스스로 해결) #306(시험) #294(캐시 문의, 보낸 글을 못 읽는 프로바이더). 다시 확인: #280·#284(옛 버전) #299(사진 필요). 건의: #310 #312 #316-2(떠 있는 줄에 캐시 남은 시간) · #286=이슈 #24는 사용자 '나중에' 그대로.
- 12-22 제보 '확인할 것이 계속 쌓이는데 어디서 봐야 하나' + 사용자 '다른 오해할 부분도 다, 튜토리얼에 오른쪽 사이드바, 성인 몸 상태도 길다'(배포 뒤 수정, **미배포**, 버전·CHANGELOG·애드온 버전 안 올림 — 배포할 때 본체와 장기기억 애드온 버전을 같이 올릴 것):
  - 홈 '확인할 것'→'안 풀린 이야기'(빨강 없음, 숫자 네 칸은 눌러서 이동). '열린 항목' 화면 이름도 통일, '해결' 단추는 편집 없이도 보임.
  - 안 닫히던 원인: 분석에 최근 24개만 보여 줌 → openForPrompt가 24개 중 8칸을 오래된 항목에(응답과 말이 겹치는 것 먼저, 나머지는 턴마다 돌아가며). tests/openitems-rotate.
  - 잘못된 이동: 최근 기록 전체 보기·지난 대화 분석·세계·위키 설정 열기·찾기·기능 맛보기, 안쪽 화면이 첫 화면으로 튕김(m.homeSub는 onPage에서 비움). 없는 메뉴 이름이 남은 안내 글 정리. 인물 수 홈·장기 기억 같게(castCount).
  - 둘러보기 10장: 오른쪽 사이드바 손잡이 → ctx.homePanel로 실제로 열어 보여 줌. TOUR_VER 4 그대로(이미 본 사람에게는 다시 안 뜸).
  - 몸 상태 카드: 게이지·오늘·피로·마지막·경험만 먼저, 나머지는 요약이 붙은 접는 줄(펼침 유지).
- 12-22 아카 글 `docs/arca/v2.5.0.html`을 v2.2.0 때 틀(FEATURE 카드·테두리 제목·번호 접이식 항목)로 다시 씀. 사진은 지금 빌드로 새로 찍은 21쌍(`docs/arca/v2.5.0-shots/번호-이름-pc|phone.jpg`, 예시 이야기). 깃허브 주소로는 사용자 쪽에서 사진이 안 떠서, 사용자가 아카에 올린 42장의 `ac.arca.live` 주소로 바꿈(12-22, 원본과 픽셀 비교로 짝 맞춤). 이 주소는 만료되므로 글 등록이 늦어지면 다시 올려 받아야 한다.
- 12-22 사용자 '그럼 배포해' → npm run release: 테스트 통과, main ← c879ec65(Release v2.5.0) 올림, **v2.5.0 태그 푸시는 이 환경 프록시가 403으로 막음**(태그·GitHub 릴리스 없음). 애드온은 publish-addons로 addons 브랜치 f86417d1에 올림(장기기억 1.6.0 등 14개, minCore 2.5.0). 남은 것: 태그 v2.5.0(=origin/main c879ec65) 올리기 → release.yml이 릴리스 만듦. Actions의 deploy 워크플로(branch=fix/report-294-313)로 돌려도 됨(이미 합친 main이라 합치기는 그대로 지나감).
- 12-22 사용자 '배포해' → 바로 '배포 멈추고 튜토리얼좀 다듬자'(나간 것 없음: main·태그·addons 그대로). 이어서 '검색 기능이 UI·배치와 다른 게 없는지, 가이드 사이트까지 전부'. 고친 것: 첫 둘러보기 8장(새 레일·폰 아래 탭, TOUR_VER 4, 강조는 rb-tour-ring 덧그림 — 그림자 뿌리 안도 보임), 시작 안내를 '시작하기'로 끝내면 둘러보기가 이어서(나중에 하기는 둘 다 본 것으로), ? 안내 memory:home·memory:home:<settings|tools|story>(MemHome이 M.onPage로 알림)·memory:detail·pot·erosync·settings2, 찾기에 기억 탭 안쪽 8곳(crail MEM_PAGES → state.mem.jump → index.js/mhome detailJump), tabs.js 낡은 도움말. 안내서 docs/site 전부 2.5.0 기준(사진 assets/img/v250 27장). 확인 못 한 것: Jev 재정렬은 고급 모드 기록·기억 넣기 세부 안(mhome.js 89줄)으로 보임, 실기기 폰 확인은 아직.
- 12-22 아카 글 `docs/arca/v2.5.0.html`을 v2.2.0 때 틀(FEATURE 카드·테두리 제목·번호 접이식 항목)로 다시 씀. 사진은 지금 빌드로 새로 찍은 21쌍(`docs/arca/v2.5.0-shots/번호-이름-pc|phone.jpg`, 예시 이야기). 글의 사진 주소는 사진 커밋 번호로 고정한 raw.githubusercontent.com. [ ] 아카가 외부 이미지 주소를 받아 주는지 미확인 — 막히면 같은 번호 순서로 직접 올려 바꾼다.
- 사용자 '고칠거 다 고치고 버전 2.5.0으로 html 만들자'. 리뉴얼 위에 신고 수정을 얹고 버전 2.5.0·애드온 13개 버전(장기기억 1.6.0 등)·minCore 2.5.0·CHANGELOG·docs/arca/v2.5.0.html.
- #314(캐싱 로그): 인물 위키(RISUPOT_WIKI_REFERENCE/DIRECTOR_NOTE user 칸)가 프리셋 끝 system·프리필 뒤에 붙고 다음 턴엔 유저 메시지 바로 뒤로 다시 들어가 매 턴 약 3.4k 토큰이 접두 밖으로 밀림. appendledger.js wikiUp()로 이번 턴에도 위키를 마지막 유저 메시지 바로 뒤로 올림(마지막 비시스템 칸이 assistant가 되면 원래대로). tests/report-314.test.js. #315(크롬 계열에서 전체 getDatabase() 뒤 플러그인 iframe 종료, 2.4.73)는 읽기만 함, 미수정.
- 12-21 사용자 '새화면 전부 애드온으로 넘기고 59%(서버 쪽)를 제외한 것들 다' + '서버로 통계된 것도 진짜 서버 문제인지':
  - 기억 홈·위키(ui2/screens/memhome)는 장기기억 애드온이 직접 품는다(ctx.ui2.memoryHome/memoryWiki 없앰). 애드온이 React를 품으면 훅이 깨지므로 tools/build-addons.mjs가 react·react/jsx-runtime·ui-kit을 코어에서 나눠 받게 했다(SHARED_PKG, CJS는 module.exports 다리). 본체 4,275→3,995KB, 장기기억 애드온 약 +290KB. 코어에 남긴 새 화면: 메인 홈(home2)·설정(ui2/settings)·기억/관리 개요(memhub·ManHub, 여러 애드온 탭을 묶는 길잡이)·애드온 머리(memintro, 커스텀 애드온도 씀). 부품 견본(kitview·relstars demo)은 'uikit' 탭과 함께 배포본에서 뺌(파일은 도구용으로 남김). 안 쓰던 botlist.js·erosynctagsui.js 지움. 시험판 장기기억 1.5.5가 찾는 engine 4개는 LEGACY_LIB_FULL로 당분간 넘김.
  - '서버 쪽' 다시 가리기(허브 표본 11건: 8건 3분 넘게 쉼, 1건 Gemini 앞쪽 글 바뀜): verdict에 TTL_MS(3분) → time(원인 ttl, 새 이름), Gemini(4 말고) 앞부분 절반도 안 같은데 갈라지면 text. reqdiff는 글 칸의 다른 값(thoughtSignature 등)을 지문으로 비교. 캐시 통계 x.g(쉰 시간별)·e.nofield 추가, 허브 0.8.13(CAUSE에 ttl, C_GAP, C_SKIP nofield) — 허브는 사용자가 따로 올려야 보임. 캐시 유지 핑 기본 4→3분.
  - 리스 자르기: learnedLim을 dusk-trim-held에 l로 저장(새로 켜도 유지). 캐시 알림에 원인별 바꿀 것(TIP, breakcause.js). 응답에 캐시 숫자가 없는 턴(nf)은 깨짐에서 뺌.
- 고친 신고: #304·#303·#313(유미 ⚡상자: 늦게 온 숫자 기다림·uncachedInput·없으면 연결 안 기다림) #302·#308(생각 글 뒤 DUSK_NO_PDF, 슬롯 30분 PDF 끔) #307(다음 입력 기록이 본 답 첫 출력·스트림 끝까지 기다림, genstate replyWaitMs 90초) #305(호출 표시가 맨 뒤 훅 뒤로) #311(Cellar 같은 키 쓰기 묶기·크기만큼 기다림) #295(리스 컨텍스트 넉넉하면 작은 자르기 한도 안 배움) #298(OpenAI 형식 keepalive) #309(.rb-modal 안 창 max-height 100%) #282(연도 없는 날짜 2000년 숨김 storydate shownWhen) #297(위키 기록 실패해도 주기 날짜만 이야기 날짜로 advanceCycleDates, 성인 프로필 다시 만들기 doc null 막음).
- 안 고친 것: #280·#284(옛 버전, 다시 확인 필요) #299(정보 부족) · 건의 #286·#296·#310·#312는 안 건드림. #295 전용 시험 없음.
- 배포는 사용자가 말할 때: npm run release(이 브랜치에서) — main 합침·태그·애드온 배포까지 한 번에.

## [UI 리뉴얼] 브랜치 feat/ui-renewal (worktree Dusk-Atelier-ui) — 버그 수정은 다른 브랜치에서, 여기는 리뉴얼만
- 12-21 가볍게 1(장기기억, 커밋 85a504f8): 시험대(tests/memoryturn.test.js 앞부분 + 인물 80명·기록 200개·폴더 2.7MB, 10턴)에서 CPU 9.1→6.2초(약 32%↓), 저장 쓰기 29~42→24번, 끝 상태 같음.
  memorystore3 pendBody(모인 쓰기 JSON 한 번만)·peekWiki/updateWiki, potstorage peekItem, wiki-store 상태 JSON 캐시·정규화 WeakMap, memoryrunner/settlescope peekFolder, wiki-retrieval 이름 정규식 캐시, chattext hashText 앞부분만 정규화(3천 개 대조), storeguard 같은 목록이면 건너뜀.
  남은 후보: updateFolder/flush마다 폴더 JSON 해석·직렬화, loadReconciled 한 턴 3번, planBackfill structuredClone.
- 12-21 가볍게 2(사용자 '장기기억뿐 아니라 전체적으로 최대한 가볍게'): 실제 빌드(dusk_atelier.js)+addons/dist 전부를 가짜 리스 v3 api에 올려 켜기·턴·채팅 열기·쉬는 60초를 잼(리스 호출 수·호출 위치·CPU 프로필·타이머).
  찾은 것: 무게는 대부분 리스와 주고받는 호출. 본 요청 한 번에 기능 10여 개가 각자 '지금 봇·채팅 번호'를 15쌍, 같은 채팅을 통째 3번 읽었음.
  고침: src/data/hostreads.js(createReadShare) — ① 같은 읽기를 동시에 하면 한 번만(객체는 사본) ② 본 요청(type model) 요청 훅 동안+끝나고 300ms(sidecheck가 이미 쓰던 300ms를 api 전체로) ③ 입력·출력·표시 훅 한 바퀴 안. 쓰기·새 훅 바퀴에서 버림.
  main.js가 getChatFromIndex(사본)·getCharacterFromIndex(동시만)·getCurrentCharacterIndex·getCurrentChatIndex를 감쌈, replacerorder가 beforeRequest를 scopedReplacer로 감싸 달고(같은 fn=같은 감싼 함수, 알림은 원래 fn), hookbus onRun/onEnd.
  그 밖: turninfo estimateTokens·auxlog auxTok(for…of → 번호, 값 같음 2만 개 대조, 2.5배), fairplay turnKey(이어 붙이기 없이 섞기, 값 같음 5천 개 대조), lorelog detectInPrompt 줄 다듬기 한 번만.
  잰 값(6턴, 리스 왕복 4ms로 칠 때): 턴마다 리스 호출 44→28번, 채팅 통째 읽기 3.5→1.7번, 요청 훅 106→33ms. 켜기·쉬는 동안은 그대로(쉬는 동안 호출 대부분은 가짜 리스의 빈 요청 기록 때문).
  남은 후보: 메시지 하나 그릴 때마다 장기기억 게이지가 번호 2번(순서대로 그리면 100줄=200번, 채팅 바뀜을 알 방법이 없어 시간 캐시는 안 함), 켜기 때 설정 키 65개 따로 읽기, 본체 4MB·장기기억 애드온 2.9MB 해석.
  addonlib.gen.js에 hostreads.js가 늘었지만 애드온은 안 씀 → minCore 그대로.
- 12-21 가볍게 3(사용자 '남은 무게도 줄여 줘'): gauge.js onDisplay — 게이지 정의가 어느 봇에도 없으면 지금 채팅을 묻지 않음(5초 기억, setDefs·invalidate에서 버림, 결과 같음) → 채팅 열기 100줄 리스 호출 215→2.
  memoryswitches·sidecheck 번호 두 개를 Promise.all로(기다림 절반). main.js pluginStorage getItem 동시 같은 키 묶기(createGetShare, set/remove 때 잊음, 끝난 값은 기억 안 함) — 켜기 147→140번 남짓.
  6턴 합계 리스 호출 267→97번. 배포 때: memory·provider 애드온 코드가 바뀜(gauge·memoryswitches·sidecheck) → 두 애드온 버전 올리기.
  안 한 것: 본체 4MB 중 화면 코드 2.6MB(src/ui 1.4MB·ui2·react·motion·radix)를 창 열 때 싣기 — addonlib.gen.js가 코어 모듈 378개를 켤 때 다 넘겨 주는 구조라 애드온 공유 방식부터 바꿔야 함(사용자 결정 대기).
- 12-21 2차(사용자 '장기설정·고급 설정, 인물위키+nsfw 하나로'): 새 화면 장기 기억 설정 = 장기설정(큰 카드 ‘인물 위키 · NSFW 설정’ = potpage settings 한 장, 탭 없음: 인물 위키 basic + eroSettingsNodes(성인 기능 있으면 켜기·수위… / 없어도 성인 항목) + 장기 기억에만 있는 창) · 고급 설정(인물 위키 고급 = potTab adv, NSFW 고급 = erosync manage만, 기록·기억 넣기 세부, 자세한 설정). 들어갔다 돌아오면 m.homeSub로 설정 화면부터. 위젯 홈 2차 시안 D 옆 패널/E 인사 배너/F 폰 홈(짜임이 다름, tools/wh-drafts.mjs) — 고르면 옮김.
- 12-21 도구 화면(새 머리·흰 카드 두 묶음·한 색 아이콘 줄, tools.js neo + renewcss) · 인물 위키 설정/NSFW 설정은 새 화면에서 설정·고급만(개요·상태 카드 뺌, 지금 기록·캐릭터별 사용은 고급 autoTrackingBox lean) · 캐릭터 폰 목록형 기본(charViewM) · 위젯 홈 시안 A 밝은 홈/B 포근한 노트/C 밤하늘은 tools/wh-drafts.mjs 미리보기에만 — 사용자가 고르면 src/widgethome에 surface로 옮기고 카드별 색(인라인 변수) 처리 정할 것. 참고: 본체는 2.2.9부터 ctx.erosync를 잇지 않아 NSFW 설정 줄은 실제로는 안 보임(둘러보기는 시험용 가짜로 띄움).
- 12-20 애드온 리뉴얼(사용자: 애드온 화면도 전부 새로, 하나씩 시안 보고): 순서 장기기억 → 관리 → AI 제작 → 채팅 테마 → 쉬운 로어북 → 작은 화면(카드·ProtLink+·스텔스·모듈 호환) → 위젯 홈. 시험판: 개발자 설정 '애드온 시험판 받기'(ADDON_TEST_URL = 브랜치 addons/test.json, build-addons가 만듦; 시험판은 버전 같아도 sha 다르면 받음, 끄면 배포판으로). 장기 기억 홈 시안: src/ui2/screens/memhome(MemHome.jsx, ctx.ui2.memoryHome) — mhome.js가 model(데이터·동작)을 만들어 넘김, 옛 화면은 옛 코어용으로 남음. 미리보기: node tools/home2-preview.mjs <폴더> <이름> memory.
- 12-20 남은 옛 자리·애드온 설정·6단계: defs.js에 목표·전개 5·주사위 난이도·'하필 그때'·세부 장치 7·연애 범위 3·묘사 지침·섞인 마음·버릇 교정·성욕 가득·기록 한국어·프로필 묶음·지난 대화 분석 묶음/동시·대화에 넣기 3 추가, ctxdefs flowDefs(자동 기록 입력 예산·월경·임신, 인물 위키 설정 값). 새 '애드온' 묶음: 애드온이 ext data "settings.defs"로 칸을 내놓으면 설정과 그 애드온 화면(ctx.ui2.settingsPanel, only=addonOnly(id))이 같은 모양으로 그림 — 오토 스크롤·속마음·위젯 홈 옮김(새 코어면 옛 settings.cards 카드 안 냄), 남은 옛 카드는 '옛 모양 카드' 줄(창으로 열기). 장기 기억 애드온 '설정' 탭: 새 코어면 SettingsScreen(groups memory/devices/cache, embedded) + '장기 기억 화면에만 있는 것'(묘사 지침 조각·성인 항목 무작위·장르 로어·인물 위키·게이지 배수·고급). 6단계: 옛 설정 탭 retired(메뉴에서 숨김, go('settings')는 settings2로, 하위 화면 history·updset·cleanup·prompts·theme은 그대로), 옛 화면에만 있던 줄(Cellar·백업·복원·기록·정리·도움말·버그 신고·보낼 내용 보기·프롬프트)은 ctxdefs toolDefs. 묶음 folded 목록으로 긴 묶음 접기. 폰 아래 탭 z-index 65(판 위로, 찾기 단추가 안 잘림). e2e(run-mem-trim 등 옛 장기 기억 설정 DOM)는 새 판에 맞게 고쳐야 함.
- 12-20 애드온 설정 자리 규칙(사용자 '각 애드온 설정에 있어야 하는건 거기에 있지?'): 애드온 전용 칸은 애드온 화면에 늘 그대로 두고, 새 설정은 그 애드온이 켜져 있을 때만 같은 값을 함께 보여 준다(묶음 NEEDS_MEMORY). 코어 전체 칸(테마·메뉴 위치·부르는 곳마다 모델 등)만 새 설정 한 곳. 그래서 4단계에서 장기 기억 애드온 mhome.js에서 뺐던 캐시·캐시 유지·토큰·자르기 한도·줄거리·상태창 2칸·'빠른 설정' 3칸을 되돌림(바로가기 없앰). 5단계: 설정 줄마다 📌(SettingRow pin, PC는 올리거나 꽂혀 있을 때만 보임) → prefs.ui.pins, 홈 꺼내는 판 맨 앞 '즐겨찾기' 탭(src/ui2/settings/PinnedSettings.jsx, 같은 값을 바로 바꿈). 설정 칸 몸통은 src/ui2/settings/useSettings.jsx(새 설정 화면과 같이 씀), 창 열기는 settings/actions.js. 글자 줄이기: PC 아이콘 줄은 아이콘만(이름은 올리면 말풍선), 꺼내는 판 탭은 고른 것만 이름, 열기 단추·손잡이는 '빠른 판'/화살표만, 새 설정 PC 목차는 설명 줄 뺌(말풍선).
- 12-20 설정 3단계: 캐시·비용(defs inject.keepAlive·trimLimit·trimStory·trimOld·targetTokens·capTokens + ctxdefs cacheDefs=cachedata.js 10칸, subOrder), 이야기 장치 17칸(inject.world·ripple·routine·arc·offscreen·behindHint·dice·human·cool·beliefs·human2·status·outfit·race·contra.on/pace/adult), 장기 기억 +8칸(meDoc·personaLore·forkInherit·nameLinks·scenePanel·skipOoc·backfillExtras). 남은 옛 자리: 목표·전개 세부·기억할 것 7·'하필 그때'·세부 장치 7·연애 범위·마음·버릇 지침·성인 9·지난 대화 분석 속도·정규식·대화에 넣기·주입 로어·자동 기록 입력 예산. 4단계(중복 정리): 장기 기억 애드온 화면(mhome.js)의 캐시 줄·캐시 유지·토큰·자르기 한도·줄거리·상태창 2칸·'한눈에' 빠른 설정 3칸을 빼고 '설정에서 바꾸기 ›' 바로가기로(애드온 쪽이라 애드온을 내놓아야 보임, minCore 확인). 애드온 칸 테두리 빛도 BorderGlow(BorderBeam은 같은 모양 이름만). 숨긴 애드온 3개(Erosync·에셋 제작·애드온 시험)는 새 화면 목록에 원래 없음.
- 12-20 효과 손봄(사용자: 테두리 빛이 로딩 같다, 과하지 않게 이쁘게): BorderGlow = 위쪽이 숨 쉬는 포인트 빛 + 9초마다 한 번 스치는 빛(회전 없음, PC·폰 같이, BorderBeam은 홈에서 안 씀). 단추 = ui-kit/busymorph.js(약속을 돌려주는 onClick은 0.12초 넘으면 clip-path로 원 → 고리 회전 → 펴짐 톡/흔들림, 확인 창을 기다리는 동안은 안 돎). 메뉴 아이콘 뜨기·지금 자리 톡·판 칸 차례로 떠오름, 설정 묶음 제목 포인트 막대. 설정 화면: 6칸 넘는 작은 묶음·'부르는 곳'·'따로 못 고르는 곳'은 접고 요약 한 줄.
- 12-20 설정 'AI 모델'(사용자: 모델 부르는 모든 곳을 각각): src/data/modeluse.js(쓰임 20곳 USES·따로 못 고르는 곳 FIXED·저장 dusk.modeluse.v1) + runai.js setUseResolver(runAITask 작업 이름·pick.useKey·stage로 쓰임을 찾아 고른 값이면 모델을 바꿔 보냄) + ctxdefs modelDefs(맨 위 기본 모델·부르는 곳마다·위키 단계 4칸=모델 허브 cfg). 값이 비면 예전 그대로. 찾기: 한글 조합 중에도 적는 대로(dom.js 조합 보호에서 data-ime=live 칸 뺌: 메뉴 찾기·목록 검색·제자리 거르기 칸 12곳, 새 설정 찾기는 onCompositionUpdate). 화면을 통째로 다시 그리는 찾기 칸(인물 화면·위키 보기·로어북 로그)은 조합 끝날 때 반영 그대로.
- 12-20 메뉴 판 2차(사용자 '안 이쁘게 뜬다' 폰 스크린숏): 판을 아이콘 격자(포인트 색 옅은 아이콘 바탕, 지금 화면은 포인트 색으로 채움, 이름만)로, 찾기 칸은 찾기 판에만, 개발자 화면은 맨 아래 '개발자' 묶음, 판 높이는 내용만큼, 열 때 첫 칸에 포커스 안 줌. 홈 머리의 기능 찾기 칸(#rb-home-find)과 다른 화면 머리의 기능 찾기 칸을 뺌(사용자: 메뉴 찾기와 같은 일). 목록 화면 검색은 그대로. ✦ 단추·/ 키 = 찾기 판. e2e run-nav.mjs 73~86줄·run-home-grid.mjs 21~22줄은 옛 찾기 칸을 봐서 고쳐야 함(브라우저 없는 환경이라 못 돌림).
- 12-20 실기기: 3D 꺼도 홈 위젯이 있으면 스크롤 버벅임 → 폰(좁은 창)에서 꾸미기가 아닐 땐 WidgetGrid가 평범한 세로 흐름(plainRows: 온 칸 = 한 줄, 반 칸 = 왼·오 기둥에 따로 쌓기, flowLayout과 같은 규칙)으로 그린다. 절대 위치·transform·위젯별 높이 재기 없음. 꾸미기를 켜면 예전 끌기 격자로(위젯 내용이 한 번 다시 그려짐). content-visibility는 카드 그림자가 잘려 모양이 바뀌어 안 씀.
- 12-20 사이드바 C안(사용자 선택): src/ui/crail.js·crailcss.js. PC 메뉴 위치 '왼쪽' = 아이콘 줄(홈·기억·관리·작업실·찾기·설정), 묶음 아이콘을 누르면 가운데 세부 판. 폰은 늘 아래 탭 + 가운데 둥근 찾기(판이 아래에서 올라오고 찾기 칸은 아래). 찾기는 화면 + 새 설정 칸(고르면 settings2가 그 줄로, ctx.state.set2Pick). 옛 사이드바·탭바·칩 줄 DOM은 남기고 CSS로 숨김. 설정 단추 = settings2(이름 '설정'), 옛 settings는 '설정 (옛 화면)'으로 아직 안 옮긴 칸의 옛 자리. '/' 키 = 찾기 판.
- 12-20 실기기: 3D 끄기 단추로 평평하게 하면 위아래 스크롤이 나아짐(진짜 3D·2.5D 둘 다 같음). 폰 바로가기를 애니메이션 없는 2D 인라인 모양으로(CoverFlow lite: 미는 동안만 data-moving → will-change, 멈추면 내림). 스크롤 연동 view 타임라인·real3d 시험 단추 걷어 냄. 화면 속도 재기에 '카드 가볍게'(data-dk-try=lightcard) 비교 단추.
- 12-20 홈 21fps는 위아래 스크롤 중(사용자). 손가락 '누르면 빛'을 0.12초 늦추고 8px 넘게 움직이거나 스크롤로 바뀌면 켜지 않음(mount.jsx: 스크롤 시작마다 카드 한 장 다시 칠하던 것). 홈 스크롤 상자에 contain:strict. 사용자 재측정 대기.
- 12-20 홈 21fps(실기기 안드로이드): 폰 바로가기를 2.5D(평평한 카드 밀어 넣기·줄이기·skew, 스크롤 연동 CSS)로. 스크롤 상자의 perspective·preserve-3d가 합성 스크롤을 막는 것으로 의심. 겹침 순서는 가운데가 바뀔 때만 JS. 화면 속도 재기 표에 효과 끄기 단추(html[data-dk-off]: 3d·glow·ping·shadow·touch·motion·widgets)와 '진짜 3D로 비교'(data-dk-try=real3d), 긴 작업·화면 바뀜 세기 추가. 사용자 측정 결과 대기.
- **클라우드에서 이어갈 때 먼저: HandOff/ui-elements/CLOUD-RULES.md** (규칙·진행·금지), 레퍼런스 목록 REFERENCES.md.
- 계획서: HandOff/UI-RENEWAL-PLAN.md (React, Shadow DOM 격리, ui-kit 본체·Studio 공용, 디자인 완전 새로).
- 0단계 끝(12-17): `node tools/ui-snapshot.mjs` → HandOff/ui-baseline. 화면 32·칸 297, 소스 470칸 대조(source-fields.txt), 팝업 창은 4단계에서 찍음.
- 1단계 끝(12-17): `ui-kit/`(tokens.css → build-css.mjs → tokens.gen.js, 부품 14종, mountKit=Shadow DOM+팝업 자리+@property는 문서로), 부품 보기 = 작업실 '부품 보기'(uikit, 개발자 모드). 시험 `node tools/ui-kit-shots.mjs` 26/26(폰·PC, 밝음·어두움, 팝업이 Shadow 안, Esc 충돌 없음).
  - 주의: JSX 파일 맨 위 `/** @jsxRuntime automatic */` 필수(시험 빌드들이 설정 없이 묶음). 색은 `@theme inline`이어야 밝은 모드가 따라감. Esc는 e.duskKitEsc로 옛 창 닫기와 갈라 둠.
  - 번들 2873KB → 3342KB(+469KB, 예상 150KB보다 큼: react-dom·motion·radix). 안드로이드 실측 전. 줄이기 후보: motion 빼고 CSS 움직임만.
- 1단계 보강(12-17): 받은 도구 다 반영. 스킬은 ~/.claude/skills에 설치(impeccable, ui-ux-pro-max, taste-skill, emil-animate·review-animations·improve-animations·animation-performance·fix-layout-shift·break-ui).
  - Impeccable 실행기는 처음에 바이너리를 내려받아 실행 → 안 씀. 규칙 문서(reference/*.md)만 읽어 적용. Taste는 회사 홈페이지용이라 좌우 여백·은은한 hover만.
  - 움직임: Emil 값(--ease-out 0.23,1,0.32,1 / 팝업 180·창 240·시트 400ms / 누름 0.97·160ms CSS dk-press). Motion은 탭 바탕(스프링 0.35s·bounce 0.2)만. 움직임 줄이기는 끄지 않고 흐려지기만.
  - Impeccable 반영: 제목 위 작은 머리글 삭제, 흐린 글자 대비 4.5 이상(#8f88a0 / 밝음 #756d82, 밝음 강조 #c04d27), 선택·커서·스크롤바 색, 틀린 칸(aria-invalid+한 줄 안내), 폰 누름 면 40px+(스위치·(?)는 투명 면 확장), 화면 열 때 줄줄이 등장 삭제.
  - shadcn new-york-v4 원본 구조(data-slot, 포커스 고리, aria-invalid, Slot)로 다시 씀. Magic UI shine-border → Shine(드문 순간만). Floating UI는 Radix가 안에서 씀(직접 의존은 지움). 출처: ui-kit/THIRD_PARTY.md.
  - 고친 버그: 새 화면이 창 높이에서 잘려 스크롤 안 됨 → 새 화면 상자가 스스로 스크롤. 시험 30/30.
- 디자인 새로(12-17, 사용자 '이전과 비슷하고 심심'): 세계 '황혼 관측소' — 밤하늘 오로라(dk-sky)+별 점무늬+고운 잡음, 밤유리 패널(dk-glass), 노을 빛(dk-dusk 산호→자홍→보라), 둥근 알약 버튼, 제목 28px 800.
  - Magic UI 옮김: MagicCard(마우스 빛), BorderBeam(작업 중), ShimmerButton(화면당 하나), NumberTicker, AnimatedList. Dusk만의 Constellation(인물=별, 관계=선).
  - 실시간 서버: `node tools/ui-dev.mjs` → localhost:5182 (상위 .claude/launch.json 'dusk-ui-dev').
- 예시 화면(12-17): 부품 보기에 탭 — 관계 별자리 · 홈 · 설정 · 기억 기록 · 부품. 시험 36/36.
  - 관계 별자리(src/ui2/screens/relstars): 지금 관계도와 같은 데이터(buildRelMap 결과)·같은 자리 계산(layoutNodes)·findPath 그대로. 나=가운데 별, 호감도/끌림=거리(궤도), 중요도=별 크기, 소속=하늘 구역, 성별=별빛 색, 실종·정체불명·사망, 이번 턴 맥박, 선 따뜻/차가움·연인·짝사랑·최근 변화(흐르는 빛)·갈등, 시점 막대, 경로 찾기, 호감도↔이성적 감정. 예시 데이터 demo.js. 아직 진짜 폴더에 안 붙임(4단계).
- 2단계 시작(12-17): 설정 정의 표 src/ui2/settings/defs.js + 새 화면 src/ui2/screens/settings(개발자 탭 '새 설정'). 진짜 값(memory index.settings)에 옛 화면과 같은 방식(noteEdits·pushHist·0.25초 모아 저장·특수 저장)으로 씀. 시험 tests/settingsdefs.test.js + ui-kit-shots 44/44.
  - 옮긴 것: 장기 기억 '전체 설정' 칸 25개(모델·검열 대체·제한시간·묶어 묻기·가벼운·단계별 / 자동 기록·시점·로어북 인물만·시작 턴·N턴·짧은 응답·상한 / 넣기 시작 턴·언어·위치·요약 토큰·겹침 제외·위키 위치·역할 / 저장소·서버 분석·서버 모델) + 옛 창 열기(임베딩·HypaPlus·변경 이력).
  - 아직 안 옮긴 것: 정규식 전처리 칸(regexSection), 최근 기록 결과·마지막 요청 기억 보기·미리보기(정보 표시), 인물 위키 설정 바로가기·프리셋 공유, 봇별(제외 이름·초기화·상태·지난 대화 분석), 카드 설정, 다른 화면 설정(꾸미기·프로바이더·캐시·성인 등).
  - 옛 창(임베딩·HypaPlus·변경 이력)은 장기기억 애드온 svc memoryui로 빌림(코어에 기억 화면을 묶으면 +380KB). 애드온 버전은 아직 안 올림 — 배포 때 memory 버전 올리기.
  - tests/e2e/app.entry.js: 가짜 memoryui 자리가 erosync if의 else에 붙어 진짜 애드온을 덮던 것 고침. e2e 중 14개(run-hubs·relmap·memed 등)는 이 변경 전에도 실패(새 화면과 무관, 따로 볼 것).
- 12-18 화면 요소 전체 기록: HandOff/ui-elements(README·ELEMENTS.md·status.json). 화면 38 · 요소 1,113 · 팝업 함수 83. 옮김 25. 한 화면씩 README의 순서대로(뺄 것은 사용자에게 먼저).
- 12-18 홈(메인)부터(사용자). 분류표 HandOff/ui-elements/home.md, 6차로 나눔. 1차 끝: 개발자 탭 '새 홈'(home2) — 머리·장기 기억 상태·모든 채팅 스위치·바로가기 5·숫자 4·최근 기록·이어서 하기·발. 정보 함수는 src/ui/homedata.js로 떼어 옛 홈도 같이 씀. 시험: 옛 홈과 제목·상태 글·숫자·최근 기록 같음(ui-kit-shots 64/64). 다음 2차 빠른 설정.
- 12-18 디자인 방향 바꿈(사용자): 색 따로 안 칠함 — 무채색 바탕·글, 포인트(주요 버튼·켜진 스위치·고른 것·상태 점)에만 산호색 하나. 하늘·잡음·유리·노을 그라데이션은 뺌(이름만 호환용). 움직임은 그대로.
- 12-20 홈 5차 끝(위젯 격자 꾸미기·꺼내는 판·폰 버벅임·리스 CSS): HandOff/ui-elements/home.md '5차 끝'. 미리보기 도구 tools/home2-preview.mjs. 다음은 새 홈으로 옛 홈 대체.
- 12-20 설명 마무리: 화면에서 Erosync → ‘성인 기능’(원래 외부 플러그인 이름·로그 [Erosync]·영어 프롬프트·featurefind 키는 그대로), 묻지 않은 안심 문구(‘AI 호출은 늘지 않아요’·‘호출 추가 없음’) 삭제, 훅→연결/처리, {{user}} 표시→‘나’(편집기·정규식처럼 CBS를 쓰는 칸은 그대로). 시험 2개 기대값 바꿈(aistop·aux-saving).
- 12-20 꾸미기를 새 홈에 맞춤: 색은 **라이트·다크 두 판 + 포인트 색 하나**(theme.js simpleTheme·effectiveTheme·kitLook·POINTS 12). BASE 다크·라이트를 ui-kit --d-* 무채색으로. 글래스 화면·테마 묶음·그라데이션·모양·글꼴·내 테마·직접 색은 화면에서 뺌(코드는 남김, addonlib 공유 모듈 깨지지 않게).
  - 예전 저장값: 지우지 않음. 처음 꾸미기를 바꿀 때 예전 theme 객체를 통째로 `theme.legacy`에 넣고 v:3으로 저장. 바꾸기 전엔 저장값을 건드리지 않고 그릴 때만 simpleTheme으로 바꿔 그린다.
  - 색 옮기기(pointOf): 글래스 테마를 쓰던 사람은 그 테마 강조색(기본 Dusk 황혼이면 새 기본 노을 산호 #ff7a59), 내 강조색·옛 화면은 고른 강조 색/그라데이션 첫 색, 기본값이면 새 기본색. 밝기 auto·time은 그대로 두고 꾸미기에서 ‘지금은 RisuAI 밝기를 따라가요’ 안내, 라이트·다크를 누르면 고정.
  - 새 화면(ui-kit)은 mountKit의 vars로 --d-accent·ink·soft를 받는다(home2·settings2). 라이트 포인트 색은 흰 바탕 4.5:1, 다크는 카드 바탕 4.5:1로 자동 맞춤(pointFor).
  - 시험: tests/theme-simple.test.js 새로. e2e run-look·run-onboard·run-app 새 화면에 맞춰 고침(브라우저 없어 못 돌림), run-glass-theme.mjs는 기능이 빠져 지움.
- 12-20 창 틀을 새 UI에 맞춤: `src/ui/chromecss.js`(CSS2 맨 끝에 붙어 덮음). 머리줄 52px·창 바탕색·얇은 선, 사이드바·위쪽 메뉴·폰 아래 탭바에서 섹션 색·네온 빛·그라데이션을 빼고 지금 자리만 포인트 색. 자리·순서·항목은 안 바꿈. 사이드바 레일을 펼칠 때 바탕이 비치던 것(--rb-side 투명)도 창 바탕으로 막음. 브라우저가 없어 눈으로 확인 못 함 — 미리보기로 사용자 확인.
- 12-20 main(v2.4.73)을 이 브랜치로 합침(사용자 허락). 충돌: 설명 문구는 리뉴얼 쪽, 버전·minCore·새 코드는 main 쪽(addons.src.json은 칸별로), gemtail은 main의 stuckLearn 줄 + 새 로그 문구. 만든 파일(dist·addonlib·번들·source-map)은 다시 빌드. **build-addons가 '코어가 넘겨 줄 모듈이 바뀌었다'고 함 → 배포할 때 새 모듈을 쓰는 애드온 minCore 확인.**
- 12-20 새 홈 폰 버벅임 3차: 좁은 창(<640)이거나 손가락 화면(hover:none)이면 Home 틀에 data-lite. 커버 플로우는 flat(3D·깊이·어둡게·반사 없음, 밀 때 읽기만), 테두리 빛(BorderBeam) 안 그림, tokens.css [data-lite]로 번지는 그림자·dk-depth·빛자리 ::before/::after·맥박·위쪽 빛 끔. 앞선 글래스 화면(뒤 블러)은 꾸미기 개편으로 이미 꺼짐. 실기기 확인 필요.
  - 12-20 사용자: 부드러워졌지만 시그니처가 없다 → 가볍게 되살림. CoverFlow lite = 3D 그대로, 미는 동안 읽기만·멈추면(scrollend/120ms) 한 번 기울기 쓰고 transform·opacity CSS 전환(460ms). 테두리 빛은 BorderGlow(conic 원판을 rotate로만 돌림, 테두리는 멈춘 mask, 화면 밖·스크롤 중 멈춤). 맥박 점 되살림(scale·opacity). Home이 스크롤 중 data-scrolling을 잠깐 붙여 빛·맥박 멈춤. 평평한 모습은 OS '움직임 줄이기'일 때만.
  - 12-20 사용자(안드로이드): 버벅임은 3D였다 → 폰 3D를 스크롤 연동 애니메이션으로(animation-timeline: view(inline), tokens.css dk-cf-tilt·dk-cf-dim, 22%·78%에서 끝까지 기움). JS는 가운데 번호만 읽음. 지원 안 하면 '멈추면 한 번'. 폰 카드 안쪽 overflow-hidden(3D+둥근 자르기 = 가림판) 뺌, 바깥 perspective 한 겹 뺌. 실기기 확인 필요.
  - 12-20 화면 속도 재기(src/ui/fpsmeter.js, 작업실 → 설정 고급 '화면 속도 재기' 카드): 창 오른쪽 위에 fps·2초간 끊김(50ms 넘는 프레임)·가장 긴 멈춤. 저장 안 함. sd 모드 CoverFlow는 가운데 번호를 0.1초에 한 번만 읽음. 사용자에게 브랜치 빌드(raw dusk_atelier.js)로 리스에서 직접 재 보게 안내함.
  - 12-20 폰 테두리 라이트도 되살림: data-lite에서 shadow-card·dk-depth 광택은 그대로, shadow-pop·dk-depth는 위쪽 1px 빛줄 + 작은 그림자만(크게 번지는 바닥 그림자만 뺌). 빛자리(dk-spot) 테두리 빛은 손가락으로 누른 자리에서 켜졌다가 떼면 0.35초 뒤 꺼짐(mount.jsx pointerdown → data-lit, pointercancel=스크롤이면 바로 끔). 커버 카드는 빛자리 대신 위쪽 빛줄(3D 가림판 걱정).
- 12-20 설정 1단계(틀): defs.js GROUPS 7묶음(이야기 연출·채팅에 보이는 것·캐시·비용·AI 모델·장기 기억·이야기 장치·화면·앱), 예전 4묶음은 장기 기억 안 sub(작은 제목). 묶음마다 soon=[이름, 지금 자리, 열 탭] — '아직 옛 자리' 목록·찾기에 나오고 누르면 그 화면으로. 폰(화면 너비<640)은 묶음 목록→들어가기(뒤로), PC는 왼쪽 목차. 장기 기억이 꺼져도 AI 모델·장기 기억 묶음만 비고 나머지는 열림. 다음: 2단계(이야기 연출부터 진짜 칸 옮기기).
- 12-20 설정 2단계: src/ui2/settings/ctxdefs.js(ctx가 필요한 칸 — 옛 자리와 같은 함수·같은 저장: quickdata·lorerules·turninfo·chatMenu·memoryButton·watchDefaults·hub·prefs). 이야기 연출 7(전개·코코아·로어북 3), 채팅에 보이는 것 8+애드온 home.quick 줄, 화면·앱 10(화면·업데이트 4·개발자에게 보내기·고급+화면 속도 재기). '열기' 칸은 옛 창(출력량·플로팅 버튼·유저 편향 자세히·메뉴 순서). 남은 soon: 화면·앱의 스텔스·ProtLink·위젯 홈. 찾기는 적는 대로 칸 아래 목록(8개, 화살표·Enter·Esc), 고르면 그 묶음을 열고 줄로 스크롤 + data-flash. 옛 자리는 아직 그대로(4단계에서 바로가기로).
- [ ] 2단계 계속: 위 '아직 안 옮긴 것'을 표로 옮기기 → 옛 설정과 나란히 쓰다가 바꾸기.
- 사용자는 React 등 모름 → 쉽게 설명. 이름은 리뉴얼하면서 정하고, 자주 찾는 기능도 천천히.

## [v2.4.73 · 장기기억 1.5.5 · 캐싱 0.2.17 — 브랜치 fix/rune-vns-merge(PR #29, fix/append-stuck PR #28 합침), main v2.4.72 71f1c6b에서] 12-19 신고 #293·#287·#292·#290
- #293 data/gemtail.js stuckLearn: 이어붙이기 켜짐·Gemini 4 아님·5분 안 이어진 턴에서 캐시 토큰이 같고 입력만 느는 게 STUCK_RUN(3)턴 → appendStuck 6시간(APPEND_STUCK_TTL), 장부 비움, 채팅 저장에 appendStuckAt. 플러그인 경로는 fromHook 값으로도 판정.
- #287 askui.js 루네 모델 ['auto' 기억 모델 따라감 | 보조 | 메인 | Dusk 설정], auto면 dusk.rune.model 지움(removeItem 없으면 "auto" 저장 — 읽는 쪽은 목록 밖이라 안 고른 것).
- #292 namecard.js linkNames 보호 구간에 [..|..]·【..】 추가. #290-2 cardoverlay.js 켜질 때마다 hk 앞글자(INST), namelinks.js busy 중 재시도 안 셈. #290-3 legacy.js 메뉴 전체 합치기 결과에 '가져온 봇은 그대로' 안내, updsettings 설명.
- 시험 tests/report-293-stuck(4)·report-290-292(2). 전체 3301 통과. 남은 신고: #282(시간선 2000년=연도 모름 표시), #284(무한 로딩 화면 모름), #286(이슈 #24), #290-4(신고 글 잘림).
- 유미 추론문 질문({"thoughts":[...],"content":...}이 최신 요청에): Dusk 코드엔 그 모양 없음. keepsent·sendguard가 예전 보낸 글을 붙잡았을 가능성만 — 캐시 맞춤 끄고 한 턴 시험 요청함.

## [v2.4.72 · 장기기억 1.5.4 · 캐싱 0.2.16 — 브랜치 feat/cupcake-ipc, main v2.4.71 a2cc90c에서] 12-19 컵케이크 프로바이더 매니저(CPM) 사용량 알림 연결
- 사용자 요청: 다른 프로바이더 답 기다리는 동안 github.com/ruyari-cupcake/cupcake-provider-manager-ipc 연결. 그 저장소는 안내서+예제(cpm-ipc-client.js)뿐, CPM 소스 없음. CPM 쪽 허용 목록에 이미 dusk_atelier가 있음.
- CPM 규격: 이름 Cupcake_Provider_Manager. 조회 cpm:request-usage(최근 메인 20건, requestId·끝난 시각 없음 — 안 씀), 구독 cpm:metadata-subscribe(_reqId 필수) → cpm:metadata-subscribe-response {ok, enabled}, 알림 cpm:request-metadata {v:1, requestId, kind main|aux, selected, status, model{apiModelId…}, startedAt, durationMs, durationKind, usage{input(캐시 포함)·cacheRead·cacheWrite·output·reasoning}, cost{usd}|{unknown}, serviceTier}. 사용자가 CPM 글로벌 탭 '플러그인 요청 정보 공유'를 켜야 옴(기본 꺼짐). dusk-keepalive 같은 핑 알림 채널은 없음.
- engine/providerusage.js: CPM_NAME, IPC_PLUGINS에 추가(헤더 //@allowed-ipc), usageFromCpm(출력=output+reasoning, selected false·v≠1 버림, ttfb면 끝난 시각 없음). data/providerhook.js startCpmHook: 첫 답까지 3초마다(최대 20번), 답 오면 1분마다 재구독, onUnload에 구독 해제, sender로만 거름, globalThis.__duskCpmHook {ok, enabled}. main.js에서 시작. cacheview: 구독됐는데 enabled false·사용량 없음이면 UNREAD_WHY.cpmOff(켜는 곳 안내). keepalive 핑 알림도 CPM에 보냄(지금은 CPM이 무시).
- 문서: docs/interop/provider-usage.md CPM 절, 안내서 memory.html 캐시 상자 목록 한 줄.
- 시험 tests/cpmhook-1219.test.js, keepalive.test.js 보낸 곳 목록. 전체 3295 통과 0 실패, check·애드온 check 동일함. 버전·CHANGELOG 안 올림.
- 영향: 본체 + 애드온 dist 장기기억·캐싱 달라짐(providerusage·cacheview 품음) → 본체 2.4.72·장기기억 1.5.4·캐싱 0.2.16으로 올림(minCore 그대로). 사용자 "배포" 12-19 10:10 KST.
- [ ] 실기기: CPM 1.102.110 이상 + 알림 켜기 → 콘솔 '컵케이크 프로바이더 매니저에서 사용량을 받고 있어요', ⚡ 상자 값. Gemini 캐시 0일 때 CPM이 cacheRead를 0으로 주는지(빼면 상자 안 뜸).
- [ ] CPM 제작자에게 부탁할 것(사용자 몫): dusk-keepalive 받기, 캐시 0이면 cacheRead 0, output에 reasoning이 들어가는지 밝히기.

## [v2.4.71 · 장기기억 1.5.3 · 캐싱 0.2.15 · 쉬운 로어북 0.1.3 · AI 만들기 0.1.17 — 브랜치 fix/oom-wiki-lore, main v2.4.70에서] 12-19 OOM·멈춤(#291)·빈 인물 위키·다른 봇 정보(PDF)·로어북 이름 겹침 막기 문
- 사용자 요청: 신고 다 보고 OOM(장기기억 켤 때만), 열린 채팅 내보내기→불러오기 뒤 인물 위키 빔, 다른 봇 정보를 읽음(PDF 끄면 정상), 이름 겹침 막기 문구가 외부 도구·리스바드 부분 업데이트를 깸. 허브 처리 전 14건은 읽기만 함(상태 안 바꿈).
- OOM·멈춤: memoryinject beforeRequest·finalRequest 전체 상한(hookWait, 기본 max(composeWait×4, 30초)) 넘으면 받은 요청 그대로(#291: 1MB 폴더 _setPluginStorage 뒤 영구 정지, Dusk 끄면 즉시 전송). memorystore3 getItem·setItem 30초 상한(timed), raws 원문 TTL 뒤 놓기, parsed 2개. sigOf는 요청 통째 JSON 대신 칸별 지문(PDF 턴 15MB 문자열 보관 없앰). reqdiff txt: 4KB 넘는 비글 칸은 [blob 길이:지문](gemtail hist에 PDF 통째 남던 것). gemtail noteStages 채팅 3→2. dbcache put TTL 뒤 놓기. embed persist 조각별 Object.entries 반복 없앰(#20). turninfo 실패 확인 getFetchLogs 처음 세 번 뒤엔 60틱마다.
- 다른 봇 정보: 12-18 '늘 PDF'가 #131 막음(플러그인 프로바이더는 PDF를 버림 → 안내+마지막 말만 감)까지 꺼서 되살아남. pdfDecide: 마지막 응답이 플러그인 모델이거나 readRoute().plugin, 또는 새 채팅+provider면 늘 PDF여도 글로. 보조 PDF: 지시문에 'PDF 없으면 DUSK_NO_PDF만' 표시, runai·llm-client가 그 답이면 글로 한 번 더(검사 호출 없음). 사용자 12-18 결정 일부를 되돌림 — 12-19 사용자 확인함(되살리기).
- 빈 인물 위키: applyMemoryFile이 같은 자리 불러오기 때 wiki.scope를 안 맞춰 런타임이 '저장 키와 범위 다름'으로 잠김 → 늘 폴더 키에 맞춤. 불러온 뒤 기록 보기 선택을 열린 채팅으로, m.bots·chatCache 비움. 원인 하나로 확정 못 함(화면이 다른 채팅을 보던 가능성도 같이 막음).
- 로어북 문: lorerules unwrap이 짝 맞는 닫힘을 세고 문 밖 글은 본문으로·두 겹 문은 벗김(isWrapped 추가). easylore revertEntry는 본문이 같을 때만 원본, 아니면 지금 글에서 문만 벗김(옛 원본으로 덮어 새 업데이트를 지우던 것). convertEntry 원본은 문 벗긴 글. tideplan 합치기는 문 벗긴 본문끼리, 내 항목에 규칙 있으면 다시 감쌈. tide/characterUpdate.ts(loreBody 비교)는 안 건드림 — 감싼 항목은 여전히 '바뀜'으로 보임.
- 시험: report-1219-hang·pdf-plugin·wiki-import·lorewrap. 전체 3288 통과 0 실패, check·애드온 check 동일함. 버전·CHANGELOG 안 올림.
- [ ] 실기기: #291 신고자 환경에서 정지가 사라지는지(상한 뒤 '기억 넣기가 N초 넘게 걸려…' 기록), 유미+PDF 채팅이 글로 가는지.
- [x] 버전 올림(네 애드온 minCore 2.4.71 — 공유 코어 모듈 lorerules·pdf-reference에 새 이름). 사용자 "배포해" 12-19 08:57 KST.
- [ ] main HandOff/README.md 작업 브랜치 표에 이 브랜치 추가.
- 처리 전 허브 신고 중 안 한 것: #292(VN Studio 마커 안 이름 링크), #290(펼침 상태창 줄바꿈·x-dusk-hk 남음·메뉴 합치기 뒤 사본), #287(루네 모델 칸), #288·#289(페르소나 버튼 문의, 스스로 찾음), #279~#285(고치는 중 표시 — v2.4.68에서 고쳐짐, 허브 상태만 남음), #286=이슈 #24(사용자 '나중에').

## [v2.4.70 · 장기기억 1.5.2 · 캐싱 0.2.14 — 브랜치 feat/cache-keepalive, main v2.4.69 위] 12-19 캐시 유지 핑 추론 최소화
- 사용자 보고: 유미(프로바이더) 경로에서 핑마다 추론이 4천 가까이. 원인: 프로바이더가 dusk-keepalive 알림(maxTokens)을 안 따르면 평소 최대 출력·추론으로 나감. 기본 경로는 maxOutputTokens 10이 추론까지 묶음.
- engine/keepalive.js patchBody → leastThinking: thinkingConfig/thinking_config가 있으면 thinkingLevel "low"(Gemini 4는 minimal 오류), thinkingBudget ≤128(PING_BUDGET, 2.5 Pro 최솟값), includeThoughts false. 설정이 없으면 새로 안 넣음. 프로바이더 알림에 thinking: "least" 추가(docs/interop/provider-usage.md).
- 사용자 결정: 출력 제한이 안 걸린 핑(out > PING_OUT_MAX 200)은 쉬는 동안 COSTLY_PINGS 3번까지만 → stop("costly"). noteSent가 costlyRun을 0으로. stats.costly, last.costly, 상태 줄 '출력 과다'. 요청했다 취소하는 방식은 안 씀(추론이 첫 글자 전에 끝나고, 끊긴 요청의 캐시·과금이 문서에 없음).
- [ ] 실기기: 유미 경로에서 핑 세 번 뒤 '출력 제한이 안 걸려 세 번 보내고 멈춤' 표시, 기본 경로 핑 출력 10 이하.

## [미배포 — 브랜치 feat/regress-copy-vars, main v2.4.68에서] 12-18 회귀 변수 가져오기 + 캐시 유지 핑 두 가지
- 사용자 요청: 회귀 / 채팅 옮기기에 토글 — 켜면 원래 채팅 변수(chat.scriptstate, '$이름')를 새 채팅에 깊은 복사. 기본 꺼짐, 저장 안 함(창 열 때마다 꺼짐). data/regress.js createRegressChat opts.copyVars → chat.scriptstate, 결과 counts.vars(꺼지면 null). 원래 채팅을 못 찾으면 아무것도 쓰기 전에 오류. ui/screens/regress.js 스위치 줄(.rb-rg-opt)+안내 문구, varsNote를 토스트에(people.js·openRegressHere). 안내서 memory.html 회귀 절에 한 문단.
- 사용자 요청(캐시 유지 스레드에서 이리로): (1) 루네 점검(data/runedoctor.js collect)이 요청 기록을 dropPingLogs로 거름 → 핑이 '메인(기억 있음)'으로 안 세임. engine/keepalive isPingLog가 표시 글 '[Dusk keepalive '이 든 기록도 핑으로 봄(본문 못 바꾼 핑), dropPingLogs는 장부가 비어도 거름. (2) data/keepalive.js: 핑이 나가는 사이 noteSent(실제 메시지)가 오면(sent 카운터) 그 핑 결과는 세지 않고 멈추지 않고 schedule() — 전에는 noswap·stopped로 멈추며 drop()이 막 잡을 본 요청 본문까지 놓았다.
- 영향: 본체(runedoctor·keepalive 공유 모듈) + 애드온 dist 장기기억·캐싱 둘 다 달라짐(build-addons 반영해 커밋). 배포 때 본체 v2.4.69 + 장기기억·캐싱 버전 올림 필요(addonlib.gen.js는 그대로라 minCore는 안 올려도 됨). 12-19 배포 준비로 본체 2.4.69 · 장기기억 1.5.1 · 캐싱 0.2.13으로 올리고 CHANGELOG 적음(사용자가 3시 반 배포 지시).
- [ ] 실기기: 회귀 창 스위치 켜고 회귀/이어서 하기 → 새 채팅 변수 확인, 스위치 모양(유리 테마). 캐시 유지 켠 채 핑 도중 메시지 보내기 → 상태 줄이 멈춤 없이 다음 핑. e2e 스모크는 브라우저가 없어 못 돌림.

## [v2.4.68 · 장기기억 1.5.0 · 캐싱 0.2.12 — **배포 12-19 00:20 KST**(deploy.yml, main·태그·릴리스·addons)] 12-18 캐시 유지 핑 + fix/report-279-285(#279·#281·#283·#285) 합침 12-18 캐시 유지 핑 + fix/report-279-285(#279·#281·#283·#285) 합침
- 사용자 요청: 쉬는 동안 N분마다 같은 요청을 출력 10토큰으로 다시 보내 Gemini 4 자동 캐시(최소 5분)를 데운다. 사용자 결정: 리스 기본 경로(플러그인이 메인 모델 호출) + 프로바이더 플러그인 경로도. 더스크 프로바이더는 개발 중지라 안 씀.
- engine/keepalive.js(순수: 설정 every 1~55·idle 5~240 기본 4·30, nextAction, patchBody, usageFromMeta, judgePing, 핑 본문 길이 기록 dropPingLogs, keepAliveLine) · data/keepalive.js createKeepAlive(타이머·인터셉터·aiTask '캐시 유지').
- 기본 경로: onSent 때 body 인터셉터를 걸고 본 요청 본문(내 말 needle·MARKER, 없으면 15초 안 gemini_base_stream)을 한 장 잡음 → 핑은 runLLMModel(model, allowPlugins)로 표시 글만 보내고 인터셉터가 잡아 둔 본문(maxOutputTokens만 10)으로 바꿈 → meta_gemini 사용량으로 판정. 못 바꾸면 표시 글만 나가고 noswap으로 멈춤.
- 프로바이더 경로(gemtail viaPlugin): memoryinject keepFinal로 맨 뒤 훅 결과를 받아 그대로 다시 보냄. 출력 제한은 'dusk-keepalive' 채널 알림을 프로바이더가 따를 때만(docs/interop/provider-usage.md 부록). 판정은 pickUsage.
- OOM: 잡아 둔 본 요청 본문·최종 메시지는 켜져 있을 때만, 하나만 들고 멈추거나 끄면 바로 놓음(PDF 턴이면 본문이 몇 MB). 최종 메시지는 프로바이더 경로일 때만.
- 멈춤: idle·다른 채팅·첫 핑 캐시 안 맞음(입력 50% 미만)·실패·생성 중지. 생성 중이면 30초 뒤 다시. 다음 본 요청이 오면 다시 시작. engine/gemtail withDuskSent가 핑 요청 기록을 뺌(⚡ 상자에 안 섞이게).
- 붙인 곳: data/cachekit.js createGemTail 감싸기(KIT_API 1 그대로, 선택 멤버 keepAlive·setKeepAlive·noteFinal). 설정 idx.settings.inject.keepAlive {on,every,idle} — 저장 형식 새 키 하나(기본 꺼짐).
- UI: guidesui keepAliveRow(스위치 + 분 칸 2개 + 상태 줄) → 장기 기억 홈 기억 옵션, 홈 캐시·PDF 상자(cacherows).
- 사용자 요청(같은 브랜치): 옛 대화 자르는 한도(inject.trimLimit, 기존 값)를 홈 캐시·PDF 상자에서도 고르게 — guidesui trimLimitRow(8천~200만, 기본 12만). 장기 기억 옵션 맨 아래 '대화 기록 한도'와 같은 값. 리스 최대 컨텍스트가 작으면 여전히 그쪽에 맞춰 더 일찍 자름.
- [x] 캐싱 애드온 0.2.12·장기기억 1.5.0(사용자: 장기기억 중간 자리 올림), 둘 다 minCore 2.4.68(addonlib에 keepalive 모듈이 새로 들어감). 아카 글 docs/arca/cache-0.2.12.html(애드온 글).
- [ ] 실기기 확인: (1) 본문 바꾸기가 실제로 되는지(첫 핑 결과 줄) (2) generation_config만 바꿔도 Gemini 4 캐시가 이어지는지 (3) 생각 토큰이 10을 넘는지 (4) 유미 등 프로바이더 출력 제한. e2e 스모크는 이 환경에 브라우저가 없어 못 돌림.

## [v2.4.67 · 장기기억 1.4.44 · 캐싱 0.2.11] 12-18 #275 · PDF 강제
- 사용자 결정: 본 요청 PDF(gemtail pdfDecide)·장기기억 보조 PDF(runai pick.pdf, llm-client __duskRisuSubPdf)는 켜면 무조건 PDF. 모델·플러그인·Risu64·pdfArrives·pdfUnseen 막힘·MIN_TOK·‘PDF 못 받음’ 글 재시도 모두 건너뜀. 예전 판정은 globalThis.__duskPdfGate=true(시험 전용)일 때만.
- #275 memoryprompt validate → scrubIgnored: ignore 이름이 name/from/to/a/b/who 등에 든 기록 통째 제거, scene.who·facts에서도 제거(줄글 sum은 그대로). relmap buildRelMap({ignore}) — UI가 bots[chaId].ignore 넘김.

## [v2.4.66 · 장기기억 1.4.43 · 캐싱 0.2.10] 12-18 #273·#274
- #273 runecache cacheFacts: rec.cause는 객체({o,…})라 /^server\./ 검사가 늘 빗나갔다 → co(이름)로. chat이면 normal, server면 normal, 주소가 429|killer|rotat|balanc|pool이면 setting(키 돌려 쓰기).
- #274 relmap: rels·emo 이름은 인물 이름·별칭이면 그 인물로, 아니면 장면(who)에 나올 때만 이름만 남은 점(12-12 관계도 합치기용은 그대로). editor.js folder null 처리(기억 지운 뒤 null.undo).

## [v2.4.65 · 장기기억 1.4.42 · 캐싱 0.2.9] 12-18 #271·#272·#160
- #272 memoryapply normalizeKnownNames: canonName으로 못 찾은 새 이름은 soundAlike가 맞는 기존 인물이 딱 한 명이면 그 사람으로(사용자 결정 — #182 '따로 적힌 이름은 제안만'을 좁힘). soundname-1213 시험 고침.
- #160·#272 turninfo chipRun: 추론 중(firstAt 없음) 약 4초마다 failedOf — 내 말 든 요청 기록 중 마지막이 4xx·5xx이고 4초 지났으면 '실패(HTTP n)'로 멈춤. 권한 없으면 예전대로 5분.
- #271 runecache cacheFacts: append.reset 또는 af full·burst·chat-moved면 normal 사실 → 루네가 버그라 해도 신고 안 함.

## [v2.4.64 · 장기기억 1.4.41 · 캐싱 0.2.8] 12-18 OOM 읽기 사본·플렉스·#256·#257·#259·#261·#262·#264·#266·#267·#269 (브랜치 fix/report-256-270, feat/af-reapply 포함)
- OOM: data/apiread.js read·readCharNow가 다 읽은 값을 TTL 뒤에도 Map에 남겨(최대 8+4) 봇 통째 사본을 붙잡음 → TTL 뒤 drop. perfstat 행마다 heapMaxMB(performance.memory). 실기기 확인 없음 — 다음 신고 perf heapMaxMB로 단계 확인.
- 플렉스(#269): costcalc FLEX_RATE 0.5·isFlex, engine/gemtail tierOf(응답 trafficType·serviceTier, 본문 service_tier), providerusage usageFromPm이 pricing.serviceTier·serviceTier·pricingTier·usage.costUsd를 읽음(유미 메타데이터 칸 이름은 실물 미확인 — 1.21.0엔 메타 훅이 없음). 규격 문서 provider-usage.md에 serviceTier·costUsd(선택).
- #261 verdict route: 앞 요청과 info.host가 다르면. breakcause OWNER route, 허브 C_WHY·WHY·CAUSE에 route(서버 저장소 server/dusk-hub만 — 실행 중 허브(~/dusk-hub, 직접 띄운 node)는 안 바꿈·재시작 안 함).
- #257 engine/gemtail dropDupDusk: 1천 자 이상 같은 Dusk 칸(memo 없음) 두 번이면 뒤를 뺌, appendInfo.dup. 복제 원인은 재현 못 함.
- #264 runai createPacer(PACE_MAX 2, GAP 1.2s, globalThis.__duskAuxPacer): model 모드 말고 모두. 자동 기록 시점(다음 입력)은 설정 그대로(#145 결정).
- #267 modelhub runeDefaultPick: dusk.rune.model이 없으면 risuSlotSrc. memorybridge 기억 묻기는 pickForDusk.
- #262 namecard linkNames: 줄 맨 앞이면 U+200B를 앞에(마크다운 HTML 덩어리 방지). 처음엔 건너뛰기로 했다가 이름이 줄 맨 앞에만 있으면 링크가 사라져(report5-phase3) 바꿈.
- #256 applyEmo 자기 자신 쌍 버림. #259 advanced 추가 프롬프트 모두 지우기. #266 aistopbtn 시작 직후 rbm:ui:v1에서 aiStopFloat 먼저 읽음.
- 자동 맞춤(feat/af-reapply): 다시 켜짐은 앞에 줄이 다 있고 첫머리가 안 겹치면 첫머리만, label()은 태그 줄 건너뜀.
- 안 한 것: #258(Risu64 + 성인 프로필)은 하지 않음. #245·#268 건의(정보 필요), #235·#270은 서버 쪽·옛 버전, #242 관리 페이지 튕김은 OOM 수정 효과를 봐야 함.

## [v2.4.63 · 장기기억 1.4.40 · 캐싱 0.2.7] 12-17 #253·#255 OOC·{{char}}·빈 기록, #249·#254 플러그인 경로 자동 맞춤 끔
- engine/ooc.js dropOoc: 기억 읽는 사본(memoryrunner clean, recorder run)에서만. settings.skipOoc(기본 켬). 표시 없는 상담은 OOC_RULE 한 줄에만 기댐. 리수폿이 따로 읽는 경로는 안 걸림.
- canonName: {{char}}·char → "". recorder oneshot: isNoneReply면 none(전엔 single tries 1이라 실패).
- gemtail afOn: msgModelOf(chat).plugin이면 끔. 근거 허브 1.4.38+0.2.5 plugin 이어질 턴 29 중 22 깨짐 vs 1.4.38 7 중 0. 원인 추정 — 배포 뒤 허브 plugin 줄로 확인.
- [ ] #254 표시: Dusk 23%·$0.59 vs OpenRouter 실제 $0.293(가격표로 거꾸로 계산하면 캐시 약 11만). 입력이 유미 토큰세이버 전 숫자일 가능성 — 유미 쪽 값 확인 필요.

## [v2.4.62 · 장기기억 1.4.39 외] 12-17 #248·#251 리스바드 메모리 칸, #252 검열 대체 모델
- api.bardWiki 있으면 __duskNoMemorySlot: wikiRisuMode(memory→submodel), runai mode0도. 실기기 확인 없음.
- runAI: settings.censorFallback({mode,staticModel})이면 refusalText·blockedError 때 한 번 더(__duskCensorFallbackNote 30분 1회 알림). 리수폿 Writer(llm-client)·erosync에는 아직 없음.
- [ ] Gemma 4 위키 실측(OpenRouter 약 $1, 허락 후) [ ] #245 [ ] #246 남은 둘

## [v2.4.61 · 장기기억 1.4.38 · 캐싱 0.2.5 외 · 오토 스크롤 0.3.1] 12-17 OOM·#241~#244·#246·메모리 칸·깨짐 40%
- OOM: gauge.onDisplay가 current 있으면 firstView(지금 채팅 폴더)만. 전엔 ensureView가 게이지 봇 모든 채팅 폴더를 턴마다 다시 읽음. 메모리 수치 실측 없음 — 다음 신고 perf 'display:lorelog·게이지·일기'로 확인.
- #241 autoscroll 칩 label/k 뒤바뀜. #242 maincall unsure 두 번+coverOf≥0.8이면 main. #243/#244 boxplace WAIT_MS 300.
- 메모리 칸: DEFAULT model.mode=memory, DUSK_FOLLOW model.mode(old submodel, keepOther). runai/llm-client/erosync 키·인증 오류면 submodel로 한 번 더(__duskSlotFallback 알림 30분 1회). erosync는 __duskRisuSlotMode. 실기기 미확인.
- 깨짐: MISS_PCT 41, isMiss ≤40, fxTier 41~69=0, nextCombo 중간 구간 없음.
- #246 personv2 diff<0이면 D-n. 남음: [ ] 1년 넘는 날짜 점프 무시(리수폿 생성 파일) [ ] Writer 실패 시 날짜 안 움직임 [ ] #245 에셋 빈도 건의.

## [v2.4.60 · 장기기억 1.4.37 · 캐싱 0.2.4 · 프로바이더 0.2.16] 12-17 #240 리스 모델 칸
- flowsettings '리스 보조 모델' 아래 RISU_SLOTS 고르기 → settings.model(분석 모델과 같은 값). merge.js는 .ts를 끌어와 시험이 깨져서 import 안 함.
- modelhub pickForDusk·setRisuSlotSource(memory.js가 wikiRisuMode로 연결): 루네 'dusk' 모델이 리스 쓰기일 때 그 칸으로. 화면 미확인.

## [오토 스크롤 0.3.0] 12-17 떠 있는 버튼(#238)
- runner.js float/floatPos·setFloat: 켜 두면 body에 fixed ▼(x-dusk-as=float), 누르면 start(null)=채팅 목록 전체 기준(목록 position relative 잠깐), 도는 동안 숨김. SafeElement는 x- 속성만 → aria-label 안 씀.
- 저장 키 float·floatPos. 실기기 미확인.

## [v2.4.59 · 장기기억 1.4.36 · 캐싱 0.2.3 · aibuild 0.1.14] 12-17 신고 #228·#232~#237·#239
- #228/#239 homegridcss 애드온 위젯 overscroll-behavior:contain 제거(크로미움 휠로 재현·확인, 터치·Firefox 미확인).
- #232 boxplace END_LINE: 한 줄 꾸밈 정규식이면 글 끝(봇 실제 정규식 없음, 짐작 패턴).
- #233 cold 판정에 coldSame, #237 hook 요청은 plugin 판정(NOT_BREAK, 루네 설명).
- #234 providerusage attemptIndex=재시도 번호, 첫 시도 시각 기준.
- #236 personabuilder freshStart·새로 만들기 버튼(화면 미확인). #237 bodysnap okSnap.
- 남은 일: [ ] #237 캐시 96→3%(유미 쪽 값, 원인 불명) [ ] #238 오토스크롤 버튼 건의 [ ] '서버 쪽' 판정 50/146건 — 키 회전 구분 안 함(사용자: 무시)

## [v2.4.59 · 장기기억 1.4.35 · 캐싱 0.2.2] 12-17 이펙트 진짜 원인: 리스 전역 DOMPurify 훅이 class마다 x-risu- 앞붙임
- RisuAI src/ts/parser/parser.svelte.ts uponSanitizeAttribute → 플러그인 setInnerHTML에도 적용. cachefx risuCss()로 선택자를 :is(.a,.x-risu-a)로. 다른 Dusk setInnerHTML+class 코드도 같은 함정 주의.

## [v2.4.58 · 장기기억 1.4.34 · 캐싱 0.2.1] 12-17 이펙트가 글씨만 왼쪽 위에(사용자 Android 실기기)
- head에 따로 넣던 <style>이 실기기에서 안 먹었다(원인 미확정 — 데스크톱 크롬·DOMPurify 3.4.17에선 됨). 이제 묶음 div에 위치를 setStyleAttribute로 직접, CSS는 묶음 안 <i hidden></i> 뒤 <style>로(맨 앞 <style>은 DOMPurify가 지움). 안전 DOM+DOMPurify 모의로 확인. 실기기 재확인 필요.

## [v2.4.57 · 장기기억 1.4.33] 12-17 캐시 적중 이펙트 스위치를 홈 캐시·PDF 상자에도(사용자: 장기기억 화면과 둘 다)
- cacherows.js에 cacheFxRow 추가. 같은 값(cacheView.fxOn/setFx).

## [v2.4.56 · 장기기억 1.4.32 · 캐싱 0.2.0] 12-16 캐시 적중 이펙트(개그 기능, 사용자 요청 · 기본 꺼짐)
- src/ui/cachefx.js: 플러그인은 리스 화면에 캔버스를 못 그려서 HTML 조각 + CSS 애니메이션 한 번(x-dusk="cachefx", 3.2초 뒤 지움). 스타일은 x-dusk="cachefx-style" 한 번만.
- 판정은 cachePct만(모델 이름 안 봄). isWarm인 턴만, 60% 미만 무시. 단계(사용자 조정) 60~69 반짝·70~80 폭죽·81~90 금화 비·91~99 LEGENDARY·100 PERFECT, 짤랑 뺌, 금화는 70~90%만. 콤보: 60%↑ 연속, 30% 밑으로 깨지면(콤보 2↑) COMBO BREAKER.
- 연결: cacheview finish()에서 fx.play, 저장 키 dusk.ui.cacheFx(기본 off), 켤 때 mainDom 권한. 스위치·미리 보기는 장기기억 홈 ⚡ 상자 줄 아래(guidesui cacheFxRow, 캐싱 0.2.0 이상에서만 보임).
- 데모 아티팩트에서 모양 확정(사용자). GIF는 docs/arca/cachefx/(커밋 안 함), 글 docs/arca/cache-0.2.0.html(GIF 주소 자리 비어 있음). 시험 tests/cachefx-1216.test.js.
- **반전(숨김 기능, 글·CHANGELOG에 안 적음 — 사용자 결정)**: 91~99%에서 처음 20%(TWIST), 한 번 본 뒤로는 10%(TWIST_AFTER, 저장 키 dusk.ui.cacheFxTwist), 100%는 언제나(12-16 사용자 변경). 진짜 깨짐과 똑같이 시작 → 0.9·1.4초 점, 2.0초 '?'와 떨림 → 2.6초 같은 글씨가 무지개로 터짐 → 3.4초 '반전!! LEGENDARY · …인 줄 알았죠?'. 모든 지연은 fxHtml의 D로 민다. 화면에 남기는 시간 6.8초. 데모 아티팩트에서 사용자가 모양 확정.
- 남은 일: [ ] 실기기 확인(리스 DOMPurify가 style 속성·CSS 변수를 남기는지) [ ] 아카 글 GIF 주소

## [미배포] 12-15 브랜치 perf/overall (main v2.4.45에서) · 성능: 봇 통째 읽기 줄이기
- **근거(신고 40건 diag.perf)**: 표시 훅 평균 1.58초 중 display:lorelog 1.21초(76%), box:봇 읽기 평균 0.93초(최대 3.5초). 리스 getCharacterFromIndex는 $state.snapshot으로 채팅까지 통째 복사(리스 쪽에서 돌아 화면이 멈춤), 일부만 읽는 API 없음.
- **한 턴 공유 읽기**(apiread readCharNow, 시작 1.5초 창·cacheGen): lorelog gather·lorerules 3곳·cachelayout·storytime·castlore·persona·imgtagfix. 읽기만 하는 곳만(고쳐 저장하는 곳은 그대로).
- **currentChat**(memoryswitches, 23곳·일기 표시 3초마다): 같은 ci:ti면 5초 재사용(RAW_CUR_TTL).
- **boxplace** 봇 읽기 30초→5분(채팅 바꾸면 바로).
- **메뉴 정리**: 0.25초 폴링 → 리스 화면 클릭 때만(클릭 직후·0.15초 뒤).
- **잘게 재기**: display:lorelog·게이지·일기 / display:lorelog·상자 / display:lorelog·시작 대기.
- 남은 일: [ ] 배포 뒤 신고 성능 기록으로 전후 비교(실기기 효과는 안 잼) [ ] 번들 크기(mascot-data 192KB·re2js 153KB)는 미룸 [ ] memoryinject·memoryrunner·affhud·stealth-shell의 통째 읽기는 쓰기 섞여 그대로
## [장기기억 1.4.21 · 캐싱 0.1.18, 본체 v2.4.45 그대로] 12-15 자동 맞춤 되돌아감(A→B→A) 수정
- Jevcache 0.5.8을 보다 발견: 로어북 켬→끔→켬이면 'No longer applies'만 남고, 프리셋 A→B→A면 B가 남았다.
- autofit.js: S.gone(사라진 칸)·S.repl(지금 글→옛 글) 기록. 다시 나타난 칸은 '### Applies again', 원래 글로 돌아오면 되돌린 Updated. 둘이 남아 있으면 빠른 길을 건너뜀. JSON에 gone·repl 저장.
- 시험 tests/autofit-1215(되돌아감 2개 추가), 전체 3,169 통과, 모의 토글 켠 188가지 깨진 턴 66(변화 없음).
- Jev의 첫 메시지 고정·system 승격/강등은 검토 후 가져오지 않음: 인사말은 원래 안 자르고, 중계 서버(hoist) 남은 깨짐은 자르기·새 채팅·학습 턴이라 역할 바꾸기로 안 줄어듦. 원본 모양도 바뀜.

## [장기기억 1.4.20 · 캐싱 0.1.17, 본체 v2.4.45 그대로] 12-15 자동 맞춤 기본 켬 · 로어북 되돌리기 · #206 · 한도 되돌림 (사용자 결정)
- 자동 맞춤 기본 켬: engine/cachedefaults.js(autoFitDefault·liftPostDefault — 설정 화면과 동작이 같은 기준).
- staticRun 1 → 2: Lua가 내 말에 턴 자료를 쓰는 봇에서 2턴째 자료가 통째로 빠졌다(tests/luatemp-1213 run.lost). 모의 62 → 66.
- 장부 한도 되돌림(0.1.10 기억 글·0.1.12 로어북 칸을 요청 크기만큼 넓힌 것): 허브 통계 Gemini 4 0.1.12부터 평균 입력 +30%·안 캐시된 입력 +45~90%, 서버 쪽 0%가 약 30%라 쌓인 글도 제값. 모의 66 그대로.
- 로어북 되돌리기(engine/loreguard.js restoreCuts, memoryinject guardLore): 리스 순서 = editprocess 정규식 → … → beforeRequest라 막지 못하고 채운다. 원본 = 봇·채팅·모듈 로어북을 globalChatVariables(토글)·페르소나 이름으로 계산(pot cbs-visibility), 무작위·함수 든 글은 건너뜀. 같은 원본 안 닫힘/칸 끝까지/다른 로어북 닫는 태그까지(사이 로어북은 알 수 없음)/원본이 태그로 시작. 시험 tests/loreguard-1215.
- #206(wikiview renameDialog): 위키 제목만 바뀌어 기록마다 alignDocTitles가 되돌림 → 장기기억 인물 이름도 바꾸고 옛 이름은 별칭, relinkNames.
- #209: 늘 내 말 앞에 붙는 큰 system 칸(<canonical_fidelity> 약 2,600토큰) → 자동 맞춤으로 풀림(기본 켬으로 해결 대상).

## [v2.4.45 · ProtLink+ 0.1.8] 12-15 브랜치 feat/menu-realm (fix/cache-long-chat 32011e1d에서 분기, main v2.4.44 합침) · 본체 채팅 메뉴 정리 · 릴름 연결·찾아보기
- **ProtLink+ 릴름 연결**(data/realmlink.js): realm.risuai.net/character/{id}·?realm=id 주소를 Proton share 모양으로 감싼다. 정보 sv.risuai.xyz/hub/info/{id}, 받기 realm …/api/v1/download/dynamic/{id}(리스 본체와 같은 주소). 가상 파일 하나, uid에 바뀜 표시(date·img·name·desc·type 해시) → 바뀌면 changed. 옛 JSON 카드는 .json + risuRealmImportId. 확인은 기존대로 시작 6초 뒤 한 번.
- **릴름 봇 찾아보기**(ProtLink+ 화면 버튼, ui realmFinderDialog): 연결 안 된 봇마다 /realm 검색(이름, nsfw 포함)으로 후보 5개(같은 이름 2·비슷 1·제작자 같음 +1), 사용자가 골라 연결·지금 받기·주소 직접 넣기. charx로 받은 봇엔 릴름 번호가 안 남고(실제 파일 확인), 아이콘도 릴름은 JPEG로 바꿔 올려 해시가 안 맞음 → 이름 검색뿐. **자동**: 시작할 때 extentions.risuRealmImportId(옛 JSON 방식)만 묻지 않고 연결(최대 20, dusk.protlink.realmAuto.v1에 기록해 지워도 다시 안 붙임). 업데이트 적용은 언제나 업데이트 창에서 사용자가.
- **채팅 메뉴 정리(본체, 사용자 지시로 애드온에서 옮김)**(data/menuorder.js·engine/menuorder.js·ui/screens/menuorder.js, 설정 → 로어북 · 채팅 메뉴 → ‘채팅 메뉴 순서·숨기기’): 키 dusk.ui.menuOrder.v1. 그 창을 한 번 연 사람(used)만 작동 — 안 쓰는 사람에게 mainDom 허락 창을 안 띄우려고. 리스 ☰ 입력창 메뉴(.risu-chat-menu)가 열리면 항목 글로 알아보고 CSS order·display:none. 설정에 없는 새 항목은 맨 뒤. 설정이 있을 때만 적용 전 0.5초 투명. 250ms 폴링(한 번에 querySelector 1회).
- 남은 일: [ ] 실기기 확인(메뉴 깜빡임·모바일 fixedChatTextarea) [ ] /hub/info의 date가 업데이트 때 바뀌는지 실제 업데이트된 카드로 확인 못 함(설명·이미지 변화로도 잡음) [ ] HandOff/README.md 브랜치 표(main) 갱신·push 안 함
## [장기기억 1.4.18~1.4.19 · 캐싱 0.1.15~0.1.16] 12-15 보낸 글 유지 미루기 · 캐시 토글 정리(사용자 결정)
- 0.1.15: 자동 맞춤이면 sendguard batch = 무한(식은 턴까지 지난번 모양 유지, 허브 #344). COLD_RESET_MS 10분 시도는 되돌림(12-10 결정·15~30분 쉰 턴 캐시 28.7% 실측).
- 0.1.16: '바뀐 줄만(시험)' 토글 없앰(cellDiffOn 늘 false, engine/celldiff.js는 남음). 토글 연동(guidesui linkCache·data-ckey): 자동 맞춤 켬 → 캐시 맞춤·이어붙이기·학습식 유동 지침·내 말 뒤 바뀌는 글 앞으로 켬 / 그중 하나 끔 → 자동 맞춤 끔. 시험 tests/e2e/run-cache-toggles.mjs(PW_DIR·PW_EXE·ESB).
- 모의(토글 켠 188가지·3,551턴): 깨진 62(자르기 42·system 앞으로 모으는 연결 8·그 밖 12). 어쩔 수 없는 것 빼면 12턴(0.34%).

## [v2.4.44 · 장기기억 1.4.17 · 캐싱 0.1.14] 12-15 자동 맞춤 2차 · 자르기 20% · 식은 턴 미리 자르기 (사용자 결정, 기준은 Gemini 4)
- 자동 맞춤 2차(autofit.js): 줄 단위로도 '이미 있는 글' 판정(LP·LC·LT), 대신한 옛 글은 사라짐으로 다시 안 알림(w:), burst는 앞에 남는 옛 글(stale)로만, 바뀐 중간 크기 내 말 뒤 칸(4천~4만 자, 감싸개 아님)은 지난 것을 그 자리에(keepPostOf, carry), 쌓임 한도 = 요청 크기(AF_SHARE 1).
- appendLedger staticRun(자동 맞춤 켜면 1): 고정 지침을 첫 턴부터 앞으로. 모의(AF=1 LP=1, 토글 켠 188가지, tools/sim/count-on.py): 142 → 84 → 62. 남은 것: 자르기 42(원리상), system 앞으로 모으는 연결 8(실제는 자동 맞춤 꺼짐), 그 밖 12.
- historytrim CUT_KEEP 0.3 → 0.2, CUT_EARLY 0.7(7분 넘게 쉰 턴 = memoryinject lastReqAt·EARLY_CUT_MS). 기능 이름 '옛 대화 자르기'.
- 허브 실측: Gemini 4 캐시는 3~5분부터 줄고 7분 넘으면 0, 턴 간격 중간값 3.3분, 7분 넘게 쉰 턴 16%.
- 시도했다 되돌린 것: 지난 요청 전체(큰 고정 뒤 칸까지) 고정 → 매 턴 크게 쌓여 2턴마다 새로 시작 / 앞으로 옮겨 간 뒤 칸을 내 말 뒤로 되돌리기 → 매 턴 다른 맞춤과 싸움 / 자동 맞춤 때 fixedFront 끄기 → post161 매 턴 깨짐.
- 다음 후보: 자동 맞춤이 켜져 있으면 '보낸 글 유지' 20개 한꺼번에 내보내기(#344) 끄기 · 허브 append.af로 실사용 효과 확인 후 기본 켬.

## [장기기억 1.4.16 · 캐싱 0.1.13] 12-15 자동 맞춤(시험) — 사용자 결정: Jevcache는 참고만(따라 하지 말 것), 외부 모델 없이
- engine/autofit.js: 직전 요청의 지난 내 말까지 글자 그대로 고정, 칸 짝 맞추기(LCS) → 짝 없는 칸을 덩어리(태그·제목 아래·문단)로 비교 → 새·바뀐 덩어리는 이번 내 말 앞 '[Dusk · prompt updates' 칸(Updated/Added/No longer applies), 이미 보낸 것은 다시 안 보냄. 사용자 결정: 옛 글+새 글 모두 허용, 사라진 글은 '이제 적용 안 됨'(Dusk 칸은 알리지 않음).
- 새로 시작: 첫 턴·캐시 식음(COLD_RESET_MS)·맨 앞 대화 말 바뀜·한 번에 고정 영역의 절반 넘게 바뀜(burst)·쌓인 바뀐 글 > max(3만 자, 요청의 25%). 중간 대화를 고치거나 지우면 그 말 앞까지만 고정(partial, 보낸 업데이트 칸 유지).
- gemtail afStep(apply·track 마지막), 설정 inject.autoFit(기본 꺼짐, 캐시 설정 줄 autoFitRow), 진단 append.af, OpenRouter·Copilot(st.router·st.host)는 건너뜀. 새로고침 대비 원래와 다르게 보낼 때만 dusk-autofit-v1에 저장(최근 3채팅·50만 자).
- 모의(AF=1 node tools/sim/cache-pipeline.mjs): 195가지 깨진 턴 244 → 183, 나빠진 것 2(sys164h·somak162h — 시뮬은 연결 정보를 안 넘겨 hoist에서도 켜짐, 실제는 건너뜀). 시험 tests/autofit-1215.test.js.
- 남은 일: [ ] 허브 기록 append.af로 실기기 효과 확인 → 기본 켬 결정 [ ] 깨짐 원인 판정이 autofit 칸을 알게 [ ] #202 다시 그려짐 원인 [ ] #203 실기기 [ ] #344 보낸 글 유지 BATCH 규칙

## [장기기억 1.4.14 · 캐싱 0.1.11] 12-15 원인 없음 기록
- 허브 기록 원인 없음 14건 중 9ea472(8건): 앞 요청 단계 기록(stages P)이 없어 textCause가 null. 본 대화인지 애매한 요청(unsure)은 noteStages 전에 돌아가고, 앱 재시작 뒤에도 없다. 그 사용자는 대화 앞 칸들이 Gemini 본문에서 한 user 칸(8.7만~11만 자)으로 합쳐져 나가고 맨 위 프리셋 줄이 바뀐다(800→900 words).
- breakcause textCause: P가 없으면 빈 앞 단계로 보고(stageHit 한쪽 판정: 새 줄이 이번 리스 요청에 있으면 리스, 사라진 줄이 이번 리스 요청에 없으면 리스). 모의 '프리셋 글이 바뀜(앞 턴 단계 기록 없음)'(sim noStageAt): null → preset.edit.
- 안쨩: 사용자 판단으로 원인 아님(대부분 모니터링용).

## [v2.4.42 · 장기기억 1.4.13 · 캐싱 0.1.10] 12-15 허브 깨짐 기록 #101~#268 · 위키 입력 예산 · 신고 #191·#197·#198·#200
- **기록 분석**(#101~#268, 1.4.12+0.1.9): 안쨩 설치자 18명이 기록 35%·원인 없음 14건 중 11건. 장부 리셋 22건('쌓인 기억 글이 한도를 넘음' 11·'첫 대화가 바뀜' 11), 서버 쪽 0% 32건, first·ok 21건. 다음 검토는 #269부터.
- **장부 한도**(appendledger cap): 한도 = clamp(요청 원래 글자 수, maxChars, maxChars×3). 로어북·인물 설명을 '§2 prompt note moved here'로 옮겨 오는 채팅은 한 턴 새 글이 3~6만 자(기록 #117 한 블럭 58,144자)라 4턴째 리셋했다. 20턴 모의: 15만 자 요청 8번→4번, 30만 자 2번. 작은 요청은 그대로. 시험 appendledger '큰 요청은…'.
- **깨진 순간 정보**: cacheview noteBreak가 vd first·ok는 안 보냄.
- **#198**(memoryinject heldOnly): 기억 만들기 시간 초과 + 다시 쓸 블록 없음이면 예전엔 옛 대화 전부(기록 tr.skip=timeout) → 저장된 경계와 줄거리 블록이 있으면 경계 그대로 자름. 줄거리가 없으면 12-13 결정대로 전부 보냄. 시험 cachefix-1213 마지막.
- **b84102**(기록 9건): 장부 한도 리셋(#139, 8턴)과 30% 자르기 경계 이동(#141, 9턴)이 연달아 → 한도 수정으로 겹침이 줄 것. 남은 깨짐은 프리셋 칸 s466 이동 등.
- **위키 입력 예산**(engine/pot/ref-fit.js): 항목·수치 AI 작성, 구역별 다시 쓰기가 넘으면 멈추던 것 → 하이파 기억 → 로어 → 오래된 대화 → 최근 대화 앞부분 순으로 줄임. 인물 기록·현재 항목은 그대로, 검증도 줄인 같은 자료. 자동 기록(writer-batch)은 원래 줄임. JSON 복구·문서 하나가 예산보다 큰 경우는 그대로 실패. 시험 ref-fit-1215.
- **#197**(gemtail strayUsage): 데스크톱 앱이 스트리밍 응답을 0번 칸에 적어 메인 응답이 옆 보조 요청 칸으로 밀림 → 메인 칸이 Gemini 호출인데 토큰이 없으면 앞뒤 3칸 안 Gemini 아닌 요청 칸의 Gemini 모양 응답이 하나뿐일 때 그것. 시험 stray-usage-197.
- **#200**(main.js): pluginStorage.getItem 'storage index' 오류를 전역으로 두 번 더 읽음.
- **#191·#201**(user-identity fullNameAliases): 설명의 이름 칸·두 번 넘게 나온 '성 이름' 짝을 페르소나 별칭으로.
- **#201 페르소나와 합치기**(사용자 결정 '만들어보자'): engine/personamerge.js mergeIntoPersona/undoPersonaMerge. 기록 → {{user}}(없으면 그 인물을 {{user}}로), 이름 → folder.userAliases, 관계·감정 이름 → {{user}}, 위키 문서 삭제 + 다른 문서 targetRefs → actor:user(links는 뺌, NPC 감정 칸·이미 나를 향한 같은 칸은 뺌), 끝에 normalizeWikiScope로 검증. 되돌리기는 mergeBackups kind:'persona'. 버튼: 인물 메뉴·관계도. 위키 Writer는 globalThis.__duskUserAliases(memoryturn이 둠)로 '나의 다른 이름'을 user_actor 별칭에 더한다(user-identity withLearnedAliases). 성인 기록(life.p[문서id])은 옮기지 않음. 화면은 실기기 미확인.
- 안쨩: 사용자 판단 — 대부분 모니터링용으로 캐싱은 끄고 씀 → 안쨩이 원인이라는 근거 아님, 안내 안 함. 원인 없음 11건은 다시 볼 것(9ea472: 모든 칸이 dusk 표시, prevOut 없음, 매 턴 대화 1번째에서 깨짐).
- 남은 일: [ ] #194 페르소나 문서 설명 [ ] #190·#193 실기기 확인 [ ] #192·#199 원인 모름 [ ] #195·#196 유미 프록시는 리스 기록에 안 남음(답장만) [ ] 안쨩 감지 안내(요청 안 함)

## [v2.4.41 · 장기기억 1.4.12 · 캐싱 0.1.9] 12-14 신고 #193 · 위키 역할 user · 짧은 채팅 자르기 · 지우기 확인 창
- **#193**(appendledger keepWide): 아르곤 삽화 모듈이 마지막 내 말 끝에 긴 지침을 붙임 + 프리셋이 내 말 앞뒤에 assistant 칸을 둠 → 합쳐서 2,050토큰을 넘어 매 턴 0. 넘칠 때(WIDE_TOK 1,950)만 그 칸까지 기억한다. 고정 지침을 배우는 첫 몇 턴은 쌓지 않는다. 모의: 깨진 턴 23 → 3(24턴), 비용 약 -72%(캐시 10% 값). 실기기 미확인.
- **위키 역할 user**(gemtail userWiki): 감싸개가 있고 위키가 마지막 내 말 뒤일 때만 system 위키처럼 옮긴다. 모의 0 → 84~86%. 감싸개가 없으면 제자리(93%).
- **soloCut**: 말 10개(SOLO_MSGS) 이상 남기고, 1/3도 못 줄이면 손대지 않는다.
- cache-pipeline 195가지는 2.4.40과 깨짐·입력·비용이 모두 같음. 시험 tests/cachefix-193.test.js, tests/solocut.test.js.
- 남은 일: [ ] #193 제보자 실기기 확인(5번째 턴부터) [ ] 이 제보자는 새 채팅에 배운 지침이 적용되지 않았다 — 원인 모름 [ ] 허브 기록 31·32, 신고 192 원인 모름

## [v2.4.40 · 장기기억 1.4.11] 12-14 기억을 끈 채팅도 옛 대화를 한꺼번에 자르기 · 홈 안내
- **자르기**: 기억이 꺼지면 자르기도 안 돌아, 컨텍스트를 넘은 채팅은 리스가 매 턴 잘라 캐시가 깨졌다 → historytrim soloCut·memoryinject trimSolo(경계 키 `#off`). 조건은 MEMORY-DECISIONS 끝. 로도스 봇 모의: 12→81%, 21→90%(실기기 미확인). 시험 tests/solocut.test.js. 캐싱 엔진은 안 고침(캐싱 0.1.8 그대로).
- 로도스 봇 v2.5: 컨텍스트 안에서는 94~96%(모의). 퓨처 플랜·매 턴 바뀌는 인물은 쌓인 글 9만 자 한도로 가끔 새로 시작. 한도를 18만 자로 올려도 입력이 16~18% 늘어 이득이 거의 없음 → 안 올림.
- 남은 일: [ ] 허브 기록 31·32(중간 system 글), 43·44(지난 말 1개 못 찾음) 원인 모름 [ ] 신고 192 버튼 안 눌림·0% 표시 원인 모름 [ ] 허브 서버가 아직 0.8.9
- 사용자 결정: 캐싱을 장기기억에서 완전히 떼지 않는다. 대신 홈 '장기 기억' 스위치 아래에 안내 한 줄(home.js cacheHint, 켬/끔에 따라 글이 다름). 본체만 내면 됨. 시험 tests/e2e/run-home-memall.mjs.

## [v2.4.39 · 장기기억 1.4.10 · 캐싱 0.1.8 · 모듈 호환 0.1.12 · 허브 0.8.11] 12-14 깨진 기록 분석에서 나온 캐시 네 가지 · 등급이 B로 몰리던 것 · 허브 0.8.10(기록 지우기 버튼 — 허브만 main에 올림, 8597eedc)
- **① 옛 대화 자르기를 말 번호로**(historytrim·memoryinject oldInRequest): 요청 글이 원문과 다르면(정규식·번역) 리스가 자른 자리도 뺄 말도 못 찾아 매 턴 깨졌다 → memo = chatId로 먼저 찾고, 없거나 겹치거나 합쳐진 칸이면 예전처럼 글로. 말 하나만 빠진 건 자른 것으로 안 본다. 모의 40턴: 깨진 턴 39 → 1.
- **② 모듈 이미지 안내의 개수 제거**(modcompatprompt): 562 → 563처럼 바뀌며 깨지던 줄.
- **③ 첫 턴도 장부에**(appendledger firstTurn): 둘째 턴이 첫 턴을 못 잇던 것. 첫 턴도 다른 턴과 같은 블럭 모양으로 보낸다(TAIL_MARK 그대로 기억하면 실패 뒤 재요청 retry4가 깨짐). 다른 Dusk 칸은 블럭 뒤 cells로, 감싸개 안이면 안 함, 기억 못 하는 system 지침이 뒤에 크게 있으면 뒤 칸을 안 쌓음. cache-pipeline 195가지: 안 걸리는 입력 135가지 줄고 5가지 1~2% 늘어남, 깨진 턴이 는 것은 없음.
- **④ 원인 표시**(breakcause alone, gemtail onlyDusk): 켜진 플러그인이 Dusk뿐이면 '다른 플러그인' 대신 Dusk.
- **등급**: 줄 형식 중요도가 0~3이라 없음·D·C·A로만 갔다(S·EX 불가, B는 A가 넘칠 때만) → 0~6 = 없음·D·C·B·A·S·EX(engine/importance.js, build-addons PRIVATE). 위키 등급 매기기도 같은 한 숫자로(p·s·r은 2·2·2 = B로 몰림, 예전 답도 읽음). 단계별 분석을 끈 JSON 지침에는 '2·2·2를 기본값처럼 쓰지 말 것'.
- **등급 다시 매기기(AI)**(사용자 승인): 인물 위키 → ⋯(도구). engine/regrade.js(순수)·data/regrade.js(호출), Dusk 저장소만. 같은 글은 한 번만, 40개씩. user·pin·side·cycle·고아는 안 건드림, 0점도 D로 남김, 인물당 한도를 넘은 인물은 D·C로 안 내림(저장할 때 지워지므로). 매긴 표시 r.rg — 멈추면 남은 것만 이어서, folder.regrade로 한 번 되돌리기. 시험 tests/regrade-1214.test.js, tests/e2e/run-regrade.mjs.
- 남은 일: [ ] 실제 모델 등급 분포·LoCoMo는 안 잼(사용자가 시험은 빼기로 함) [ ] 실기기 확인 [ ] run-smoke '감정 카드(간단 모드)' 2건은 이 작업 전부터 실패

## [v2.4.38 · 장기기억 1.4.9 · 캐싱 0.1.7 · 허브 0.8.9] 12-14 신고 훑기: 화면 느림 · ⚡ 상자 버튼 · 허브 토큰으로 신고 정리
- **화면 느림**(#183·#185~188 성능 기록, display:lorelog 평균 0.7~4.2초): boxplace가 30초마다 봇을 통째로 다시 읽는 동안 모든 응답이 기다렸다 → 같은 채팅이면 읽어 둔 정규식으로 바로 그리고 뒤에서 읽는다. 모의(읽기 1.5초): 턴마다 1.5초 → 1~2ms. 채팅을 막 열었을 때 한 번은 그대로 기다린다. 성능 기록에 `box:봇 읽기`를 더함 — 실기기에서 이게 주원인이었는지는 다음 신고의 이 숫자로 가린다.
- **⚡ 버튼**(#188 추정): 곧 사라질 옛 버튼에 클릭을 달고 끝났다 → 단 버튼에 x-dusk-w 표시, 남은 차례마다 표시 없는 새 버튼을 다시 찾는다. 시험 tests/cachebox-redraw-1214.test.js.
- **딥시크(#181·#183)**: 캐싱은 이미 작동. 최근 통계는 버전마다 1명뿐, 원인은 주로 '리스가 옛 대화를 자름'. 엔진은 안 고침.
- **#189**: 리스 플러그인 API에는 대화 이미지(inlay) 읽기·만들기만 있고 목록·지우기가 없다. 리스 놀이터의 인레이 탐색기는 지울 수 있다.
- **허브 0.8.9**(사용자 "그냥 권한 올려서"): READ_TOKEN으로 신고의 status·reply만 PATCH 가능(머리글 X-Hub: 1 필요). 메모·지우기·기기·업데이트는 여전히 로그인만. 캐시 깨짐을 고친 배포가 아니라 SHAPE_FIXED는 그대로.
- **#186**: 사용자 확인 — 안짱의 캐싱 기능은 Dusk 캐싱과 충돌한다(둘 중 하나만 켜도록 안내).
- 남은 일: [ ] #184 Dusk Saga(사용자 "나중에") [ ] #180 다시 분석 버튼은 만들지 사용자 결정 [ ] 답장

## [v2.4.37 · 장기기억 1.4.8 · 캐싱 0.1.6 · 허브 0.8.8] 12-14 깨진 순간의 정보 받기 · 빈 줄 없이 붙은 지침 떼기 (사용자 "그냥 다 받아오게 하자")
- **받는 것**: engine/breakdetail.js(순수) 칸 모양(글 없음)·이름(모듈·플러그인·로어북 항목)·깨진 자리 글(약 4천 자). cacheview noteBreak가 메모리에만 최근 12번(채팅마다 3번) → globalThis.__duskCacheBreaks. 저장 안 함.
- **동의**: 통계와 따로 묻는다(글까지/글 빼고/안 보냄, ID도 따로). data/hub.js setBreaks·sendBreaks, 깨지고 15초 뒤, 하루 10번. 끄거나 글을 빼면 허브에 forget 요청. 통계를 끄면 같이 꺼짐.
- **허브 0.8.8**: POST /api/cache-breaks, GET /api/admin/breaks?days= (읽기 토큰 가능), breaks.json, 글 30일·나머지 90일. 관리 화면을 새로 짬: 폰은 아래 메뉴, 캐시 탭은 표 대신 막대 줄, 같은 내용이면 다시 안 그림(읽던 자리 유지), 신고 목록은 ?lite=1로 진단 없이 받고 열 때 reports/:no. 확인은 tests/e2e/run-cachestats.mjs.
- **#187**: lastsplit이 빈 줄이 없으면 줄바꿈으로도 지침을 뗀다. 모의 세 모양 0/9 → 9/9. #187은 기록이 매 턴 1개로 남는 이유가 따로 있어 아직 확정 아님(shape.lostMemo·raw의 m 표식으로 가린다).
- 남은 일: [ ] #187 실기기 확인 [x] display:lorelog 느림(위 항목)

## [v2.4.36] 12-14 본체 기능도 모듈 요청은 그대로 · 캐싱이 켠 장기기억은 기억 기능 끔 (사용자 "싹 배포해")
- data/sidecheck.js(판정 engine/maincall.js): storytime·fairplay·outlen·personafit·personabotdef·imgtagfix·lorelog는 건너뛰고, turninfo는 보조 호출로 센다. 훅마다 판정기를 따로 만든다(앞 훅이 글을 더해 머리가 달라짐).
- 두 파일은 tools/build-addons.mjs PRIVATE라 애드온과 나눠 쓰지 않는다(나누면 이미 낸 애드온이 새 본체를 요구).
- data/addons.js onPulled(딸려 켜짐)·onChosen(직접 켬) → data/quietmemory.js: 캐싱만 골랐으면 setMemoryEverywhere(false)+알림, 표시 dusk.mem.quietByCache. 장기기억을 직접 켜면 되돌림. 이미 쓰던 사람·둘 다 고른 사람·기억카드가 켠 경우는 그대로.
- 남은 일: [ ] 실기기 확인

## [배포함 · 장기기억 1.4.7 · 캐싱 0.1.5 · 속마음 0.1.11 · 모듈 호환 0.1.11 · 허브 0.8.7(main)] 12-14 모듈이 부른 메인 모델 요청 · 호감도 직접 수정 · 기억 끔 캐시 (사용자 제보)
- **본 대화 가리기**: engine/maincall.js(순수). 모듈 Lua의 LLM()은 리스가 본 대화와 같은 type "model"로 넘긴다(헌터넷 '메인' 모드 등). 이름 목록으로 막지 않고 말 표식(memo) → 지난 본 요청과 같은 머리 → 채팅 글 순으로 main/side/unsure. side는 memoryturn 맨 앞에서 그대로 돌려보냄(위키 기다림 최대 20초·기억·이어붙이기 기록·자르기 한도·⚡ 기록·직전 응답 확정 모두 건너뜀). unsure는 기억만 넣고 기록은 안 바꿈. 표식이 없을 때만 채팅을 새로 읽는다(3초 공유 캐시는 방금 온 응답을 모름). 속마음(innerthought)·모듈 호환(modcompat)도 같은 판정.
- 모의(실제 봇 기록 3개 + 헌터넷 메인): Gemini 4 적중률 20/16/12% → 94/93/95%(헌터넷 없을 때와 같음). 채팅 1,000개에서 헌터넷 요청 처리 약 200ms → 13ms.
- **유미 등 플러그인**: 요청 기록이 읽히든 아니든 보내는 글 모양은 (첫 전환 한 번 말고는) 안 바뀜을 모의로 확인. 다른 요청이 ⚡ 대기 기록과 이어붙이기 기록을 함께 덮는 것이 제보와 맞는 원인이지만 제보자 환경은 미확인. ⚡ ? 상자에 '못 읽었다는 뜻이지 깨졌다는 뜻이 아님' 추가(UNREAD_WHY 글자는 통계가 비교하므로 그대로).
- **호감도**: affinityderive userOffset. 직접 고친 값을 출발점으로 두고 이후 계산값이 움직인 만큼만 같이 움직임. 변화 기록 한 줄(ref 머리 dusk:calc:)의 scaledDelta=계산값, baseDelta=사용자가 준 차이. 저장 형식은 그대로.
- **기억 끔**: appendLedger가 이번 턴에 옮길 글이 없으면 지난 턴에 끼운 글까지 빼던 것. Gemini 4 합쳐 보내기 깨진 턴 7/23·10/37·13/37 → 1·1·1, 입력 +7~37%.
- 남은 일: [x] 배포(12-14) [x] 본체 훅·캐싱이 켠 장기기억(v2.4.36, 위 절) [ ] 한계: 내 말 직후·응답 전에 대화를 절반 넘게 복사해 보내는 표식 없는 요청은 본 대화로 봄 [ ] 실기기·실제 모델 미확인 · erosync 엔진은 애드온이 켜지 않으므로(2.2.9 중단) 고칠 것 없음

## [배포함 · 장기기억 1.4.6 · 캐싱 0.1.4 · 허브 0.8.6(main), 본체 그대로 v2.4.35] 12-14 성욕 세 단계 · 프로필 읊기 · 같은 사람 나뉨(#182)
- **성욕이 가득 찼을 때**(inject.lustMax = off | hint | event, 값 없으면 **hint** — 사용자 결정): nsfwlife lustMode/driveFor/sentView. event만 ensureHotGoals·hotActors·LUST_FORCE를 쓴다. hint·off로 바꾸면 성욕 때문에 잡은 계획(hot)만 지우고 기록기가 읽은 목표는 둔다. 성인 칸 열기(성욕 60↑)는 off만 막음.
- **프로필 읊기**: 둘째 턴부터 칸 제목의 지시가 '이미 보낸 줄'로 빠지던 것(appendledger SEC) + SHOW_NOTE. 약점·비밀·취향은 비치기만(LEDGER_SHORT·HUMAN/NSFW 제목), 성감대 이름표 '약점' → '특히 예민'.
- **#182**: engine/soundname.js(한글·로마자 소리 비교). 둘 다 적힌 이름만 자동으로 합치고 나머지는 기억 돌보기에서 사람이 확인.
- 배포 주의: 본체 태그가 이미 있으면 `npm run release`는 main 합치기를 건너뛴다 → 허브가 바뀌었으면 hub.cjs만 main에 따로 올린다. CHANGELOG 날짜만 바꿔도 애드온을 다시 빌드해야 한다.
- 캐시 모의실험: 195줄 모두 깨진 턴 수가 고치기 전과 같음, 봇 재생 입력 +1.4~2.9%.
- 남은 일: [ ] 실제 모델 답변에서 덜 읊는지 미측정 [ ] #182 제보자의 실제 인물 목록 미확인 [ ] #180 이성적 호감 재분석 버튼(미룸) [x] 배포(12-14)

## [배포함 12-14 · 장기기억 1.4.6 · 캐싱 0.1.4 · 허브 0.8.6] 12-13 동적 로어북 봇에서 캐시가 심하게 깨짐 (사용자 제보, 'Wizard of Kamarel')
- 원인(리스 소스 + 재현): aiModel이 gpt*·claude*·openrouter·reverse_proxy면 리스 pushPrompts가 이어진 system을 한 칸으로 합친다. 프리셋+설명+로어북이 한 덩어리라 volatile.js가 키워드 로어북을 못 알아봐, 하나 켜지거나 꺼질 때마다 대화 전체가 깨짐. 따로 보내는 연결은 원래 괜찮았다.
- 고침: engine/loresplit.js — gemtail shape 첫머리에서 대화 앞 system 칸 속 키워드 로어북을 줄 단위로 전부 맞을 때만 따로 된 system 칸으로 꺼냄(글은 그대로) → 기존 '바뀌는 글 옮기기'가 처리. 애매하면 손대지 않음. 캐시 맞춤 토글을 따름.
- 모의(tools/sim/dynlore.mjs <봇 로어 json>, 50턴×난수 3개, 합쳐 보냄): Gemini 4 깨진 턴 28~33/47 → 1~2/47, 매 턴 인물 바뀜 45~47/47 → 2/47. 입력은 약 15~20% 늘어남(지난 로어가 대화 사이에 남음). 기존 cache-pipeline·long-chat 결과 동일.
- 실제 Gemini 적중률·답변 영향은 미측정. 남은 깨짐: 쌓인 글 한도(30~50턴에 한 번).
- 다른 원인 다섯 가지도 고침(사용자: "다 고치고 싶은데 계획 세워서 조심히"). 재기 = tools/sim/other-causes.mjs(가짜 글, 원인 하나씩, RELOAD=15면 새로고침 포함, 빠진 줄·말 순서도 검사):
  - ①② 앞 덩어리·프리셋 첫 칸 속 바뀌는 값·문단, ③ 하이파 요약: engine/frontcells.js. 그대로인 줄만 제자리, 바뀌는 문단은 마지막 내 말 앞 §2 글로. 숫자만 바뀌면 바로, 그 밖은 4요청 안에 두 번 바뀌어야(토글 한 번은 제자리). 꺼낼 글이 1만 2천 자나 칸의 절반을 넘으면 안 옮김. 저장은 줄 지문만(dusk-cache-ledger의 front).
  - ④ 내 마지막 말에 붙은 큰 지침: engine/lastsplit.js. 원문이 글자 그대로 한 번 있고 빈 줄로 나뉠 때만 옆 칸으로. 매 턴 같은 지침이면 기존 고정 지침 옮기기(fixedFront)가 3턴 뒤 대화 앞으로 옮김 ⑤ 한 칸 대화: engine/unpack.js. 처리 동안만 말 단위로 나눴다 원래 글자로 다시 합침(Dusk 글 자리에서는 칸이 나뉨). ④⑤는 Gemini 4이거나 모델을 모를 때만(cellsFor).
  - 결과(Gemini 4 깨진 턴): 다섯 원인 모두 매 턴 → 0/19, 확률 로어 8 → 1/19. Kamarel 봇과 겹쳐도 2~3/37~47. 무작위 변형 5,600번 빠진 줄 0. cache-pipeline·long-chat 같음.
  - ④-2 Lua 봇(사용자 제보, Lua 150만 자): onStart의 setChat으로 이번 턴 자료(3~7천 자)를 내 말 '채팅 원문'에 쓰고 다음 턴에 지운다 → lastsplit.js splitTemp(주석 START/END 짝은 바로, 없으면 지워진 덩어리의 첫·끝 줄 지문을 한 번 배움 — dusk-cache-ledger의 temp). 리스와 같은 wasmoon으로 봇을 실제로 돌려 버튼을 무작위로 누른 기록 3개(dynlore run의 play): Gemini 4 깨진 턴 7/23·10/37·15/37 → 0·1·1, Gemini 3은 원래 90%. **대가**: 지난 턴 자료가 대화 사이에 남아 입력이 40턴에 3만 → 5만 4천~5만 8천 토큰(CELL_MAX에서 새로 시작). 봇이 일부러 지우던 옛 상태를 모델이 보게 되는 영향은 미측정.
- **따로 찾은 버그(배포판에 있음)**: 옮긴 글의 첫 줄이 '[상태] 호감도 9'처럼 [로 시작하면 appendledger freshText가 안내 머리줄로 보고 빼서 3턴째부터 새 값이 모델에 안 갔다 → 고침(tests/ledgervalue-1213.test.js, 고치기 전 4개 다 실패).
- **기억이 Lua 봇 자료를 내 말로 읽던 문제**(사용자 결정: 자료는 빼고, 캐싱에는 영향 없게): engine/saidonly.js. 실제 봇 기록에서 56턴 중 41턴이 분석(내 말 앞 3,000자)에서 내 말을 놓쳤고 검색어의 내 글은 0.8%였음 → 분석·의미 검색·재정렬·원문 회상·날씨·위키 읽기에서만 뺌. **일부러 안 바꾼 곳**: 원문 대조(memanchor·messageText), 옛 대화 자르기, 최근 글 이름 찾기(memoryinject tail — 대상 인물 이름이 자료에만 있을 수 있음). 캐시 시뮬 숫자는 고치기 전과 같음. 표시 없는 봇은 못 가림.
- 안 고친 것: Gemini 3에서 ⑤(82%, 매 턴 0은 아님), 원문과 글자가 다른 한 칸 대화, 빈 줄 없이 붙은 지침.
- 남은 일: [x] 배포(12-14) [ ] 실제 Gemini 적중률 [ ] 옛 자료가 남는 것이 답변에 주는 영향 [ ] 배포 뒤 causeSum의 lorebot/loremod 비율

## [배포함 · v2.4.35 · 장기기억 1.4.5 · 캐싱 0.1.3 · 허브 0.8.5] 12-13 캐시를 깬 원인 받아오기 (사용자 요청)
- engine/breakcause.js: 직전 요청과 처음 갈라진 줄이 어느 단계(raw 리스 → mid 장기기억 → src 다른 훅 → out 캐시 맞춤 → 실제 전송)에서 달라졌는지 보고, 리스 쪽이면 채팅 원문·로어북(봇/채팅/모듈)·editprocess 정규식(봇/모듈)·봇 설명과 맞춘다. 프리셋 글·프리셋 정규식은 리스가 플러그인에 안 열어 줘(allowedDbKeys에 없음) 나머지가 다 아닐 때의 추정.
- 단계별 글은 gemtail noteStages가 메모리에만(채팅 3개 × 3턴). 계산은 이어져야 할 턴이 깨졌을 때만(224만 자 요청 17ms).
- 밖으로 나가는 값은 "원인.바뀐 방식.연속.자리.기억 분석.자르기" 이름만. 이름(로어북 등)은 기기의 ⚡ 상자에만 — diffLines withText:false(루네 자동 신고 등)에서도 뺀다.
- 동의: dusk.hub.cacheWhy(따로 답). 허브 CAUSE 이름은 breakcause.js와 같아야 함(시험이 확인). API: causeSum·causes.
- 정확도: tools/sim/break-cause.mjs(원인 30가지를 일부러 넣음), 시험 tests/breakcause-1213.test.js. 같은 사례로 고쳐 가며 맞춘 것이라 실제 채팅 정확도는 미측정.
- 캐시 깨짐을 고친 게 아니라 SHAPE_FIXED는 그대로 1.4.4+0.1.2.
- 남은 일: [ ] 하루 이틀 뒤 causeSum 보기 [ ] '모름' 비율이 높으면 판정 보강

## [배포함 · 캐싱 0.1.3] 12-13 모델 이름이 'custom'뿐인 옛 방식 플러그인
- gemtail fromMsg: 플러그인인 줄 몰라 ⚡ 상자가 46초 뒤 '기록이 밀려났다'고 틀리게 알림 → st.nameless로 표시(상자의 기다림·이유·통계 연결 종류에만, 캐시 맞춤 판정은 그대로). 기록이 읽히는 채팅은 제외. 시험 tests/cachebox-missing.test.js.
- 남은 일: [ ] 다음 배포 때 장기기억·캐싱 버전과 CHANGELOG(캐시 깨짐 수정이 아니라 허브 SHAPE_FIXED는 안 올려도 됨) [ ] 통계의 '못 읽음 gone'이 줄었는지

## [배포함 · 허브 0.8.4] 12-13 이미 고친 캐시 모양은 새 패턴으로 안 알림 (사용자 요청)
- hub.cjs SHAPE_FIXED="1.4.4+0.1.2" 이상에서 온 모양만 shapes[k].fx에 따로 세고 디스코드로 알림. 옛 버전 것은 n만 늘고 관리 화면에서 접힘. 고친 뒤에도 나온 옛 모양은 '고치기 전에도 있던 모양'으로 알림.
- **캐시 깨짐을 고쳐 배포할 때마다 SHAPE_FIXED를 그 버전으로 올릴 것.** 모양별 '고침' 표시는 일부러 안 함(같은 모양, 다른 원인을 놓침). API: /api/admin/cache에 shapeFixed, shapes[].now 추가.

## [배포함 · v2.4.34] 12-13 신고 #178: iOS에서 .charx가 회색으로 막힘
- 원인(제보 사진으로 확인): 파일 창 accept에 iOS가 모르는 확장자가 있으면 그 파일을 못 고른다. 리스는 iOS에서 제한을 푼다. → ui/fileaccept.js(dom.js에서 export하지 않음 — 애드온이 옛 본체에서 안 켜지게 됨): iOS이고 모르는 확장자가 섞이면 제한 없음(pickFiles·h("input")·legacy.js 파일 고르기). .risum·.risup·.dka·.dtheme·.tar 창도 같이 풀림.
- 시험 tests/fileaccept.test.js. 실제 아이폰에서는 미확인.
- 남은 일: [x] v2.4.34 배포 [ ] #178·#179 답장 [ ] GitHub #20·#21은 예전 버전에 반영됨(열려 있기만 함)

## [배포함 · 장기기억 1.4.4 · 캐싱 0.1.2] 12-13 ⚡ 상자가 안 뜨던 경우 (사용자: "자주 있다던데")
- 실제 상자 코드를 상황별로 돌려 재현. 고침: ① 응답 뒤 2초 안에 다음 말을 보내면 앞 응답 확인 예약이 지워져 상자가 영영 없음 → 바로 확인 ② 출력 정규식이 긴 생각·상태창을 지우면 짝을 못 찾음(출력 훅은 정규식 전 글을 받음) → 글 곳곳 16조각(engine/boxmatch.js) 중 둘 이상 맞으면 짝 ③ 플러그인 프로바이더는 '못 읽음' 상자가 46초 뒤 → 7초 ④ 리스 화면 권한이 없으면 빈칸 → "채팅을 다시 열면 보여요".
- 시험 tests/cachebox-missing.test.js. 실제 리스 화면에서는 미확인.
- 남은 일: [ ] 화면 글을 통째로 바꾸는 번역은 짝을 못 찾음 [ ] 글자 4자 미만 응답은 상자 없음 [ ] 리스 기본 모델인데 기록이 밀려난 경우는 여전히 46초 [ ] #179 답장(아직 안 함)

## [배포함 · 장기기억 1.4.4 · 캐싱 0.1.2, 본체 그대로] 12-13 캐시 고침 네 가지 (fix/cache-long-chat, 사용자 승인)
- **기억이 늦은 턴**(memoryinject, 12초 초과): 예전엔 기억 없이 + 잘라 둔 옛 대화까지 통째로 나가 그 턴·다음 턴이 깨짐 → 직전에 보낸 기억 블록을 다시 써서 평소 길로(lastBlock, 메모리에만). 이어서 2턴까지. 지난 대화를 고쳤거나 블록이 없으면 예전대로 옛 대화 전부. **사용자 결정: AI가 기억도 옛 대화도 못 보는 턴은 만들지 말 것.**
- **매 턴 바뀌는 값이 지난 내 말에 붙는 프롬프트**(gemtail revive): 20개 한꺼번에 적용이 매 턴 되풀이됐음 → 적용 뒤 20턴 안에는 3턴째 그대로인 글이 20개일 때만 적용(STAY·since). 값은 최대 20턴쯤 옛것으로 남음(이번 말은 새 값).
- **새로고침**(sendguard guardToJSON/FromJSON): 보내기 직전 검사 기록을 dusk-cache-ledger의 guard에 원문과 다른 부분만 저장(채팅당 글 6만 자까지). 구간 원문이 바뀌었으면 안 씀. 저장 한도를 넘으면 이것부터 버림.
- **신고 #179**(gemtail fromMsg): 플러그인 모델 → 리스 기본 모델로 바꿔도 viaPlugin이 안 풀렸음. 바꾼 뒤 첫 턴은 아직 플러그인으로 봄(직전 응답의 모델로 판정). ⚡ 상자가 안 나온다는 신고의 원인인지는 미확인.
- 시뮬(고치기 전 → 뒤): 4턴마다 시간 초과 26 → 38/40 · 매 턴 바뀌는 값 100칸 0 → 29/30, 20칸 11 → 29/30 · 5턴마다 새로고침 24 → 30/30 · cache-pipeline 전체 출력 같음. 시험 tests/cachefix-1213.test.js. **실제 Gemini 적중·답변 영향 미측정.**
- 남은 일: [x] 배포(12-13) [ ] 분석이 멈췄거나 자르기가 꺼진 채 리스가 자르는 채팅(시뮬 5~17/40) 안내 [ ] 통계에 기억이 빠진 이유 넣을지(동의 다시 필요) [ ] 통계의 '첫 대화가 바뀜'이 실제로 무엇 때문인지

## [배포함] 12-13 캐시 통계 자세한 항목 6개 (v2.4.33 · 장기기억 1.4.3 · 캐싱 0.1.1 · 허브 0.8.3)
- rows[].x = { f: 캐싱 상태별 [이어져야 할 턴, 깨진 턴], b: 적중률 구간 4칸, y: 못 읽은 이유, p: [턴, 입력, 가능했던 캐시, 실제 캐시, 75% 같은데 깨짐], e: 평가 제외 이유, z: 엔진이 물러난 이유 }. 따로 동의(dusk.hub.cacheMore)한 사람의 그 뒤 기록에만 붙는다. 거절해도 예전 항목은 그대로.
- 배포 순서: 허브(main의 server/dusk-hub/hub.cjs, main과 diff 먼저) → 본체·애드온. 항목 6개는 사용자 확정(12-13). 비용·캐시 쓰기·기기 종류·모델 세부는 넣지 않기로.

## [배포함 · 모듈 호환 0.1.10] 12-13 신고 #176·#177 표정이 모두 normal (fix/cache-long-chat)
- 원인(재현함, 실제 봇 파일은 없음): 그리기 정규식이 에셋을 여러 번 부르면(`$1_normal` 먼저, `$1_$2` 나중) nameTemplate이 맨 앞 것만 이름으로 보고 inlineRender가 모든 자리를 그 이름으로 바꿈. 저장 글은 그대로라 Dusk를 끄면 정상(신고와 같음).
- 고침: nameTemplates(캡처 많은 순)·resolveTag·자리마다 자기 이름·selfShows(리스만으로 실제 에셋이 나오면 손 안 댐)·botFixes·far(모르는 표정은 저장 글에서 안 고침)·luaDisplay. 시험 tests/report176.test.js(고치기 전 6개 다 실패).
- 제보자 확인 부탁 필요. 계속되면 그 봇의 그리기 정규식을 받아야 함.

## [배포 · 본체 v2.4.32+허브 0.8.2] 12-13 캐시 통계: 동의하면 바로, 그다음 6시간마다 (fix/cache-long-chat, 사용자 요청)
- 예전엔 동의 시각부터 24시간 뒤 첫 전송이라 12-13 낮까지 허브 기록 0건. 이제 첫 전송은 안 기다림(CACHE_SENT, 모양은 CACHE_SHAPE+"Sent"). 허브 제한은 12시간 → 5시간(0.8.2). 6시간 주기는 새 문구에 동의한 사람만(dusk.hub.cacheFreq="6h"), 예전 동의는 하루 한 번. 허브를 먼저 올리고 배포함(0.8.0은 "장기기억+캐싱" 버전 줄을 버림).
- 처음 답하는 사람은 이미 모인 기록부터(문구에 적음), 거절했다 켠 사람·이미 켜 둔 사람은 켠 뒤의 기록만. 숫자만 켠 사람은 모양에 따로 동의하면 이미 모인 모양부터 바로.

## [배포 · 본체 v2.4.31+장기기억 1.4.2+캐싱 0.1.0+허브 0.8.1] 12-13 캐싱 애드온 분리 + 리스 화면 가운데 설치 창 (fix/cache-long-chat, 사용자 요청)
- 배포 상태: **본체 v2.4.30 · 장기기억 1.4.1은 12-13 공개함.** 아래는 v2.4.31로 배포(사용자 "배포해"). 아카 글: docs/arca/cache-0.1.0.html.
- **캐싱 애드온** addons/cache(id cache, requires memory): data/cachekit.js(엔진 묶음, KIT_API)를 장기기억의 자리 memory.cacheSlot(data/cacheslot.js)에 끼움. 장기기억에는 같은 엔진을 예비로 남김 — 설치 안 했거나, 끄거나, 요청을 다루다 오류가 나면 예비 엔진으로. 설정·기록 저장 칸은 같음.
- 갈아 끼울 때 보내기 직전 검사 기록을 넘겨줌(handOver/takeOver, 안 넘기면 한 번 깨졌음). 장기기억이 1.4.1 이하면 자리가 없어 기다렸다가 장기기억이 업데이트되면 켜짐.
- **같은 소스가 두 애드온에 들어간다** → 캐싱만 고칠 땐 cache 버전만 올려 배포하면 됨. 장기기억을 낼 땐 예비 엔진도 새것이 되니 cache도 같이 올릴 것(안 그러면 애드온이 더 낡은 엔진으로 덮음).
- **예비는 애드온이 켜져 있으면 아예 안 켠다**(사용자 요청): 시작할 때 저장 목록(dusk.addon.index)에 cache가 켜져 있으면 cacheSlot.start({expect})가 애드온을 5초까지 기다림(요청도 injector.gate로 기다림). 안 오거나 낡았거나 실패했을 때만 예비.
- **예비 엔진 점검(12-13, 사용자 요청)** tests/cacheslot.test.js 8개. 고친 빈틈 셋: ① 물러난 엔진이 0.8초 뒤 저장해 새 엔진 기록을 덮음 → 넘기기 전 flush, 뒤엔 retire(저장 안 함) ② 애드온 엔진이 안쪽에서 오류를 막아 예비로 안 돌아감 → onError ③ 낡은 애드온이 새 예비 엔진을 덮음 → 빌드 때 새긴 __CACHE_VERSION__보다 낮으면 안 씀, 버전을 안 올리면 publish-addons가 멈춤.
- **설치 창** data/cachepopup.js: 장기기억을 켜 뒀고 캐싱이 없는 사람에게 시작 5초 뒤 한 번. 답하면(dusk.ui.cachePopup.v1) 다시 안 뜸. 설치하기는 장기기억까지 먼저 업데이트.
- 통계 버전이 "장기기억+캐싱"(1.4.2+0.1.0)으로 감. 깨진 모양까지 동의한 사람만 캐싱 버전이 붙고, 숫자만 동의한 사람은 예전처럼 장기기억 버전만. 허브 0.8.1이 이 모양을 받음(옛 허브는 버림 → 허브 먼저/같이).
- 확인: tests/e2e/run-cacheaddon.mjs(실제 배포 파일, 24개), 전체 테스트 실패 0. 실제 리스·실제 Gemini 미확인. run-addons-ui.mjs의 '받기' 시간 초과는 이 변경 전부터 있던 것.

## [커밋만 · 본체] 12-13 신고 #170: 주사위 상자가 자주 빠짐 (fix/cache-long-chat)
- 턴 기록과 짝을 못 찾거나(100턴 밖으로 밀림), 다른 플러그인·편집이 본문을 바꾸면 상자를 통째로 안 그렸음 → 본문의 dusk-roll 주석이 지금 채팅의 응답에 있으면 그것만으로 그림. 이때는 당시 난이도 설정을 몰라 확률·계산 판정은 빼고 AI 판정만.
- 한계: 주석까지 지워진 글은 못 그림. 제보자 화면에서는 미확인. 시험 tests/report170.test.js(고치기 전 2개 실패 확인).

## [커밋만 · 본체+장기기억+허브 서버] 12-13 보내기 직전 검사(자가학습 1단계) + 깨진 모양 보내기 (fix/cache-long-chat, 사용자 요청)
- **보내기 직전 검사** data/sendguard.js: 캐시 맞춤을 다 거친 요청을 직전에 보낸 요청과 견줘, 채팅 원문은 그대로인데 달라진 지난 말을 되돌림(이어붙이기 켰을 때만, 메모리에만). keepsent·revive 기록과 일부러 따로 둠(#171은 그 기록이 잘못된 버그). 한 턴에 3개 이상 새로 바뀌면 일부러 바꾼 것으로 보고 통과, 20개 모이면 한꺼번에 적용. 30% 넘게 줄인 AI 응답도 되돌림(사용자 결정 12-13, 이 검사만 — keepsent·revive의 30% 기준은 그대로). 새로고침하면 이 기록은 비어, 모아 둔 글이 그 턴에 한꺼번에 적용됨(한 번 깨짐).
- 시뮬(`tools/sim/long-chat.mjs`, NOGUARD=1 → 켬, 40턴): 400개 버그를 일부러 되살렸을 때 11 → 39 · 이미 고쳐진 모양(trim·wrap·system)과 보통 채팅은 변화 없음(38~40) · 이름 바꾸기 39 → 39(바뀐 이름이 바로 반영됨). 큰 블록(글의 약 1/3 이상)을 떼는 정규식은 0 → 38, 입력 +5%. **실제 Gemini 적중·답변 영향 미측정.** #162·#164·#167 모양은 이 검사로 다시 돌려 보지 않음.
- **깨진 모양** data/breakshape.js: 이어져야 할 턴이 30% 미만일 때 정해진 이름 6개(자리·역할·바뀐 방식·글 종류·움직임·대화 크기)로 줄여 기록. 하루 한 번 캐시 통계에 shapes로 붙음. 동의는 dusk.hub.cacheShape에 따로 — 예전에 통계만 켠 사람은 홈에서 다시 묻고, 답하기 전엔 숫자만 나감.
- 허브 0.8.0: 정해진 이름만 받고, 처음 보는 모양이 2번 쌓이면 디스코드에 한 번 알림, 관리 화면 '캐시' 탭에 '깨진 모양' 표. **main에 올리면 한 시간 안에 서버가 스스로 바뀐다 → 배포 때 같이.**
- 확인: tests/sendguard.test.js, tests/e2e/run-cachestats.mjs, 전체 테스트 2952개 실패 0.
- 남은 일: [ ] 2·3단계(해결법 미리 대 보기·효과 확인) [ ] 본체도 바뀌었으니 배포 때 본체·장기기억 둘 다 버전 올리기

## [커밋만 · 장기기억만, 본체 그대로] 12-13 신고 #171·#173·#174·#175 캐시 안정화 (fix/cache-long-chat)
- **#171·#175(같은 사람, 대화 400개 넘는 채팅, OpenRouter gemini-4-neon): 원인 확정.** 보낸 글 기록(keepsent recordSent)이 최근 400개까지만이라, 400개를 넘으면 매 턴 가장 오래된 2개가 빠져 되살리던 글이 원래 글로 돌아가며 요청 앞쪽부터 깨짐(신고의 깨진 자리 20→22, 40→42번째 칸과 일치). 개수 한도를 없앰, 되살리기(revive HELD_MAX)도 같이.
  · 저장: 되살리는 글이 수백 개면 60만 자 한도를 넘어 저장이 조용히 빠질 수 있었음 → data/sentcuts.js가 지워진 조각만 저장(리스 글 지문이 같을 때만 복원). 그래도 넘으면 보낸 글을 빼고 장부만 저장.
- **#174(대화 일부를 system으로 보내는 프리셋):** 리스 '시스템으로 채팅 보내기'(systemizeChat)가 역할을 system, 글을 "user: …"로 바꾸고 memo를 지움 → 지난 턴 내 말을 못 찾아 장부가 매 턴 새로 시작. data/rolecells.js가 순서·역할·글로 짝을 맞춰 원래 말로 되돌림(요청 사본만, 이어붙이기 켰을 때만). 짝이 안 맞으면 안 건드림. 대화 전체가 system인 프리셋은 그대로. 장부가 지난 턴 글을 뺄 때 이유도 남김. 제보자의 요청 본문은 못 받았음 → 같은 설정인지 미확인.
  · 안 고친 것: 컨텍스트 한도로 리스가 오래된 대화를 빼는 턴, 지난 대화가 0개가 된 턴(원인 모름), 닫는 칸 쪼개기 상한.
- **#173(시간):** 토큰을 못 읽은 턴은 기록이 없어 실제 149분 간격을 332분이라 함 → 저장된 마지막 요청 시각으로 계산. 루네에게 가장 최근 간격을 먼저 줌. 이분의 캐시 0% 자체는 세 번째 기록에서 앞 요청과 약 6.7만 토큰이 같은데 0 → 프록시(키 돌려 쓰기 등) 쪽으로 보임, 미확인.
- 합쳐짐(packed) 오판정: 응답마다 되풀이되는 줄 때문에 433칸 채팅에도 'NoAss를 꺼 주세요'가 나왔음 → 자기 칸이 따로 있는 말은 안 셈.
- 시뮬(`tools/sim/long-chat.mjs`, 고치기 전 → 뒤): 400개 전후 30턴 11 → 30/30 · 일부 system 두 모양 각각 0 → 20/20 · 보통 채팅 30/30 그대로. **실제 Gemini 적중·답변 영향 미측정.** 전체 테스트 2946개 실패 0.
- 남은 일: [ ] 배포 때 장기기억 버전·CHANGELOG·빌드 [ ] 배포 뒤 #171·#174 제보자에게 확인 부탁 [ ] #170 주사위 상자(turninfo onDisplay: 턴 기록을 못 찾으면 본문에 dusk-roll 주석이 있어도 안 그림 — 코드로 확인, 안 고침) [ ] #172 건의(보조 모델 종류 고르기)

## [배포 · 인물 속마음 0.1.10] 12-12 속마음이 안 나오거나 깨짐 (사용자 전달, 신고 원문 없음 — 재현으로 찾음)
- 깨짐: 리스는 플러그인 화면 훅 → 봇 정규식 순서. 풍선 속성의 따옴표·이름·괄호를 정규식이 바꿈 → engine/innerthought `at()`: 속성은 따옴표 없이 문자 참조(&#32;)로. **이 파일의 화면 HTML에 따옴표 속성을 다시 쓰지 말 것.**
- 안 나옴: 글 끝에서 안 닫힌 태그를 숨김 → 보여 줌(스트리밍 중엔 접힌 아이콘이 먼저 뜸). 닫기 틀림·여는 따옴표 틀림도 읽고, 뒤 본문을 안 지움.
- 확인: markdown-it·DOMPurify로 전후 비교 10가지, tests/innerthought. 실제 앱 미확인. 기본 설정 '인물당 최소 0'이면 모델이 안 쓰는 턴이 있는 것은 정상.

## [배포 v2.4.29 + 장기기억 1.4.0] 12-12 사건이 사람을 바꾸고 세계가 굴러가는 기능 6개 (사용자 결정: 모두 기본 켜짐)
- 구조·저장 칸·캐시 규칙은 `addons/memory/FEATURES.md` 끝 절. 엔진 arc·grain·ripple·routine·chance·daygap.js, 주입은 data/memoryinject.js.
- 새 저장 칸: folder.arc·ripples·routine(bodysnap으로 리롤 되돌림)·grain. 옛 기록에는 없어도 되고, 옮기기 작업 없음.
- 기록 지침 순서: `routine` 줄은 좌절 안내보다 앞(뒤에 두면 '목숨 구걸'을 broken으로 적는 일이 늘었음).
- 측정(gemini-3-flash-preview, 고정 장면): 기록 장면별 8/8 이상, 호출 응답당 2.00(켬·끔 같음), 첫 장면 다양성 1.1 → 3.5/10. 캐시는 시뮬(`tools/sim/arc-cache.mjs`)만, 새로 깨진 턴 없음. 실제 Gemini 캐시·긴 채팅·다른 모델 미측정.
- 화면 시험 `tests/e2e/run-living.mjs`. `run-memextra.mjs`의 장면 상태창 8개 실패는 v2.4.28에도 있던 것(원인 미확인).
- 남은 일
  - [ ] 반응이 과해지는 장면(재상 2/10, 성기사 3/10) 후기 보고 다듬기
  - [ ] 다음 후보: 세력의 움직임 → 소문의 이동(사용자 후기 뒤 결정)
- 유료 모델 실험(OpenRouter)은 사용자가 허락할 때만(12-12 사용자 지시).

## [만듦 · v2.4.28 + 장기기억 1.3.28] 12-12 캐시 결과 모아 보기 (사용자 결정: 다음 버전에서 동의를 물음)
- 요약 규칙 engine/cachestats.js 하나를 신고 도구와 플러그인이 같이 씀. '이어져야 할 턴' = 세 번째 요청부터·앞 턴과 5분 안·5천 토큰 이상·안 잘림·PDF 아님, 그중 30% 미만이 '깨짐'.
- `node tools/cache-reports.mjs [--by-report]`: 허브의 버그 신고를 버전별로 모음(DUSK_HUB_TOKEN 필요, 값은 출력·저장 안 함). 문제 있는 사람만 모인 자료.
- 플러그인: 기본 꺼짐. 홈에서 한 번 묻고(cacheconsent.js, 장기기억이 켜진 사람만) 설정 '버그 찾기 돕기'에서 바꿈(간단 모드에도 보임). 동의 뒤 기록만 하루 한 번, 설치 ID와 다른 무작위 ID, 지문 없음. 실패하면 구간을 안 넘기고 6시간 뒤 다시.
- 서버 0.7.0: POST /api/cache-stats(정해진 이름·숫자만, 90일), GET /api/admin/cache?days=14, 관리 화면 '캐시' 탭. **허브는 한 시간마다 main의 hub.cjs로 스스로 바뀐다 → main에 올리는 것이 곧 서버 배포.**
- 장기기억 버전은 build-addons.mjs의 __ADDON_VERSION__으로 넣음. 확인: tests/cachestats.test.js, tests/e2e/run-cachestats.mjs.

## [만듦 · 장기기억 1.3.28] 12-12 되살리기를 '20개씩 모아서 적용'으로 (사용자 결정)
- 1.3.27은 프롬프트가 뺀 글을 전부 되살림 → 이제 빼거나 바꾸려는 글이 20개(engine/revive.js BATCH) 모이면 한꺼번에 프롬프트대로 적용. {{lastmessageid}}-N의 움직이는 경계를 묶음 경계로 바꾸는 효과. 캐시가 이미 식은 턴(60분)이면 개수와 관계없이 적용.
- 뺀 글 id는 revive.gone에 저장(새로고침 뒤 다시 안 살아남), 요청에 다시 나타나면 지움. 적용한 턴은 append.reviveDrop, ⚡ 상자에 이유 표시.
- 80턴 시뮬(고치기 전 → 1.3.27 → 새 코드): 169 0 → 75 → 74/79, 누렁이 0 → 76 → 73/79, 169 평균 입력 87.9k → 105.6k → 101.9k. 10개는 70/79, 30·40개는 비슷. 비용은 1.3.27과 같거나 조금 높음 — 이유는 절약이 아니라 프롬프트 의도를 살리는 것. 실제 Gemini 미측정.
- 확인: tests/revive.test.js 11개, 전체 실패 0, 기존 시뮬 4종 변화 없음. 배포 때 버전·빌드·CHANGELOG.

## [만듦 · v2.4.27 + 장기기억 1.3.27] 12-12 #169: 프롬프트가 빼거나 바꾸는 지난 글 자동 되살리기
- 원인: '사람인가?' 프롬프트 정규식 `User 제거`(마지막 10개보다 오래된 내 말 삭제, 받은 파일에선 꺼져 있음)와 `Add Index`(같은 경계에서 input 태그를 뗌). 둘 중 하나만 고치면 여전히 0~1/17. 날짜 태그(`Add Timestamp 1·2`)는 원인 아님. 모듈 정규식엔 원인 없음.
- 사용자 결정: 감지되면 알리고 자동으로 되살림, 같은 프롬프트를 쓰는 동안 계속(끄는 토글 없음 — 이어붙이기를 끄면 같이 멈춤).
- engine/revive.js + gemtail.js revive(): 채팅엔 그대로인데 요청에서 빠지거나 바뀐 내 말이 2턴 연속이면 시작, 마지막으로 보낸 글 그대로 원래 자리에. 직접 지움·고침·비활성화·앞에서 잘린 대화·보낸 기록 없는 말은 안 살림. 리롤은 안 셈. 채팅별 기록은 dusk-cache-ledger의 revive.
- 같은 프롬프트 판별: 리스가 프리셋 이름을 안 줘서 시스템 지침 줄 지문(dusk-cache-revive, 글 없음, 봇 설명·로어 제외). 60% 이상 같으면 새 채팅·다른 봇에서 처음부터, 30% 미만이 되면 멈춤. 지침이 8줄 미만이면 그 채팅에서만.
- ⚡ 상자 cacheNote와 신고 진단 append.revive에 개수 표시.
- 시뮬(배포판 → 새 코드): 169 0/17 → 15/17(입력 +21%, 새로 읽음 −82%) · User 제거만 끔 1 → 16/17 · 정상 채팅 동일 · 바드위키 '내 말 끔·친화 켬' 0/39 → 31/39. 친화 끔은 0/39 그대로. 실제 Gemini 적중·답변 영향 미측정. #168 시험판(anchor) 대신 이것으로 충분해 보임.
- **누렁이(사용자 결정으로 AI 응답까지 넓힘):** 정규식 `쉼표쭈거`(toggle_commajjugeo=1)가 최근 8개보다 오래된 글의 쉼표를 지움. 쉼표 9개 이상 응답이면 0/17 → 16/17(8개까지는 원래 keepSent가 막음). 요청에 있는데 글이 바뀐 응답만 되돌림. 빠진 응답은 안 살리고, 30% 넘게 줄어든 응답은 그대로(DROP_MAX). 되돌린 응답은 쉼표가 남으므로 토글 효과가 약해짐. 응답 글은 dusk-cache-ledger의 sent에(되살리는 채팅은 최근 24개+되돌린 것), revive.held엔 원문 지문만. 진단 append.reviveAi.
- 확인: tests/revive.test.js, 전체 2912개 중 실패 0(건너뜀 3), cache-pipeline·cache-turns 시뮬 변화 없음.

## [미뤄 둠 · 본 코드 안 바꿈] 12-12 #168 재조사: 바드위키 설정이 원인일 가능성
- **정정:** 아래 v2.4.26 항목의 '대화 합치기(NoAss)'는 틀린 추측. 제보자는 바드위키 사용(장기기억 주입 끔). 리스바드는 이어진 같은 역할 칸을 beforeRequest **뒤에** 합친다(google 어댑터, 또는 alternateRole) → packedChat은 이 경우 못 잡는다(시뮬 감지 0). 이분에겐 '합쳐져 나가고 있어요' 안내가 안 뜬다.
- **추정 원인(제보자 설정 미확인):** 바드위키 채팅 설정 '답변에 사용자 메시지 넣기' 끔(risuBardResponseExcludeUserMessages) → 지난 내 말이 요청에 없어 이어붙이기가 옛 칸을 다시 넣을 자리를 못 찾음(블럭 늘 1). '캐싱 친화적 구조'(risuBardCacheFriendlyContext, 리스 기본 꺼짐)는 켠 듯: 7·13번째 요청에서만 앞 대화가 줄어 6턴 간격과 맞음.
- 위키를 꺼도 대화 자르기(응답 12개)·내 말 빼기는 그대로 적용된다(index.svelte.ts의 selectNarrativeWorkingMessages는 조건 없이 돈다).
- 시뮬(40턴, 바드위키만, 캐시될 수 있는 턴 · 지금 → 시험판): 내 말 끔+친화 켬 0/39 → 32/39(입력 +5~13%, 새로 읽는 양 −74~77%) · 내 말 켬+친화 켬 32/39 → 32/39 · 친화 끔은 0/39 → 0/39(고칠 수 없음). 위키 끔+친화 켬: 바뀌는 글이 없으면 지금도 33/39, 내 말 끔+바뀌는 글 8천 자면 0/39 → 32/39. 실제 Gemini 4 적중·답변 영향은 미측정.
- **시험판:** 지난 내 말이 요청에 없으면 바로 앞 AI 응답을 기준으로 옛 블럭·칸을 다시 넣음(뺀 내 말은 안 넣음). `HandOff/reports/168-bardwiki-anchor.patch`, 시뮬 `tools/sim/bardwiki-cache.mjs`.
- 넣으려면 남은 일: L.anchor를 장부 저장·불러오기와 clear에 넣기(지금은 새로고침하면 사라짐), 리롤·메시지 삭제·새로고침 시험, 친화 꺼짐 안내, cache-pipeline 전체 비교. 사용자 승인 뒤 진행.
- 제보자에게는 사용자가 '바드위키를 꺼 보라'고 안내함 → 새 진단 대기. 되면 바뀌는 위키 글이 원인, 여전히 0%면 위 두 설정이나 로어북.

## [고침 · v2.4.27] 12-12 #166: 설정 왼쪽 목차 글자 넘침
- 고급 모드의 '버그 신고 · 기능 건의 · 사용 통계'가 200px 목차 밖으로 29px 나감(Chromium에서 재현, Firefox 실기기는 미확인). 원인은 `.rb-settoc-i`의 nowrap → PC는 낱말 단위 줄바꿈, 휴대폰 가로 목차는 한 줄 유지(managehubcss.js). 확인: tests/e2e/run-settoc.mjs. 본체만 바뀜, 빌드·버전 올림은 배포 때.

## [v2.4.26 + 장기기억 1.3.26] 12-12 #168: 루네 캐시 오진단 · 대화가 한 칸으로 합쳐진 요청 안내
- #168(유미, gemini-4-carbon): 메인 25번 중 24번 0~1%인데 루네가 97% 한 번만 보고 정상이라고 함. 요청이 늘 6칸이고 옛 대화 전체가 model 한 칸 → 이어붙이기 블럭이 늘 1개, 안 이어진 끝 2.7만~3만. 시뮬로 같은 모양 재현. 누가 합치는지(프리셋·플러그인)는 미확인.
- 루네: 메인 요청 캐시 집계 + 빠져 있던 판정 설명(gen4tail 등), older를 '정상'이라 하지 않음, 집계로 판단하라는 지시. 실제 루네 모델 응답은 미확인.
- engine/packedchat.js: 채팅의 이전 말 3개 이상이 요청 한 칸에 있으면 합쳐진 것 → append.packed, 판정 'packed'(Gemini 4만). 캐시를 고치는 게 아니라 알려 주기만 함.
- 이 배포의 값 되돌아옴·로어 인식 수정은 실제 모델 답변 영향 미측정(계산·시뮬만). 되돌릴 땐 volatile.keyedLoreKeys·memoryinject modLore·appendledger sentLines.

## [고침 · v2.4.26 + 장기기억 1.3.26] 12-12 이어붙이기에서 되돌아온 값이 빠지던 버그 (배포된 2.4.25에도 있음)
- 증상: 값이 10 → 8 → 10이면 마지막 10이 '앞 블럭에 있는 줄'이라 빠져(freshText) 모델에게 마지막으로 보이는 값이 8. Dusk 기억·위키·뒤로 옮긴 로어 모두 해당.
- 고침(engine/appendledger.js slotsOf·sentLines): 같은 자리(이름표, 또는 숫자 하나만 다른 줄)의 다른 값이 더 나중 블럭에 나갔고 지금 글에 없으면 다시 보냄. 그대로 꺼졌다 켜진 로어는 예전처럼 뺌. 숫자를 한꺼번에 가리면 '항목1·항목2'를 같은 자리로 봐 전체를 다시 보냄(첫 시도에서 5.6k→17k자) → 하나씩만.
- 측정: 값 어긋난 턴 8턴 중 3~4 → 0, 글은 5,636 → 5,766~5,799자. LoCoMo 830턴 새로 붙는 글 평균 280 → 292토큰, 한도로 새로 시작 4 → 5번. 시뮬은 hypaV3_3 한 칸(98→99)만 달라짐.
- 한계: 이름표도 숫자도 없는 문장이 통째로 바뀌었다 돌아오면 못 잡음. 이름표 없이 숫자 두 개 이상이 같이 바뀐 줄도. tests/append-return.test.js.

## [만듦 · v2.4.26 + 장기기억 1.3.26] 12-12 #167: 토글 조건문 든 봇 로어·모듈 로어를 못 알아봐 캐시가 깨지던 것
- 원인(engine/volatile.js keyedLoreKeys): ① 본문에 'toggle'이 있으면 통째로 제외 ② 겹친 {{#if {{? …}}}}를 못 지워 첫머리가 다름 ③ 모듈 로어북은 목록에 없음. 여기에 1,500자 이상 글은 3요청에 두 번 바뀌어야 뒤로 보내서, 큰 인물 로어가 켜질 때마다 대화 앞에서 깨짐.
- 고침: 안쪽부터 조건문 제거 + 첫머리가 다르면 줄 단위(절반 이상) 비교 + toggle 제외 없앰(항상 켜짐·빈 키는 그대로 제외), memoryinject modLore가 켜진 모듈(전체·캐릭터·채팅) 로어북을 넣음(1분 기억, 1.5초 넘으면 그 턴은 건너뜀).
- 실제 봇('무림 속으로', 사용자가 준 charx)의 키워드 로어 765개: 알아봄 304 → 753, toggle 든 449개 0 → 449, 항상 켜진 글 오인 0/122. 인물 6명이 켜지고 꺼지는 14턴: 깨짐 10번 → 0번. 시뮬 전체 중 바뀐 건 새 시나리오 modLore4·modLoreC(좋아짐)뿐.
- **답변 영향 미측정**: 더 많은 로어가 대화 앞 → 뒤(user, §표시)로 간다. 이미 하던 채팅은 첫 턴에 한 번 새로 시작.
- #167의 나머지: 응답 간격 8~20분, 옛 대화 밀림(리스·프리셋 쪽 추정, 사용자가 물어보는 중), 내 말 뒤 5.9k 한쪽 태그 칸(보류 — 1·2가 풀린 뒤에도 0%면).

## [만듦 · v2.4.26 + 장기기억 1.3.26] 12-12 시험: 프리셋·로어북 글도 바뀐 줄만 (inject.cellDiff, 기본 꺼짐)
- 제보: 캐시 맞춤 + 이어붙이기를 같이 켜면 매 턴 약 5.3k 블록이 통째로 쌓임(Gemini 4 Hydrogen, OpenRouter). 프리셋·로어북 칸(cells·post)은 글 전체가 턴마다 남는 게 재현됨(Dusk 글은 바뀐 줄만). 제보자의 5.3k가 어느 글인지는 미확인.
- engine/celldiff.js + appendLedger({cellDiff}): 지난번에 보낸 칸이 요청 안에 남아 있을 때만 바로 전 상태와 비교해 바뀐 줄·빠진 줄만. 1,500자·10줄 미만이거나 절반 넘게 남으면 통째로. 새로고침·새로 시작 뒤 첫 턴은 통째로(L.full은 저장 안 함).
- 스위치: 홈 캐시·PDF 상자에만(cellDiffRow). 캐시 맞춤을 끄면 이어붙이기·유동 지침·올리기·이 줄에 '작동하지 않아요' 표시(needFit).
- 측정(모델 호출 없음, 가짜 글 40턴, 65k·30% 자르기): 줄 2% 바뀜 턴당 5.4k → 1.5~1.7k, 자르기 5 → 1~2번, 입력 비용 -30~38%. 10% 바뀜 3.0k, -18~21%. 30% 이상은 효과 없음. 30% 자르기 때 쌓인 글은 원래도 0으로 정리됨.
- 시험: tests/celldiff.test.js(무작위 400판). **답변 품질은 미측정** — 실제 RP로 본 뒤 기본값 결정.

## [만듦 · v2.4.26 + 장기기억 1.3.26] 12-12 관계도에서 인물 합치기 (fix/memory-block-cap)
- 사용자 요청: 관계도에 같은 사람이 둘로 보일 때 바로 합치기, 둘 중 남길 쪽 고르기.
- 화면(ui/screens/relmap.js): 인물 패널 '다른 인물과 합치기', 두 사람 선 패널 '같은 사람이면 합치기', 합친 직후 '합치기 되돌리기'. 나({{user}})·옛 페르소나는 빠짐, 지난 시점을 볼 땐 숨김. 창은 mergeui.openMerge(pair)로 기존 미리보기·백업을 그대로 씀.
- 관계·감정 기록에만 이름이 남은 점(인물·문서 없음)도 합칠 수 있음: peoplemerge.entryForNode(ghost). 합칠 쪽으로만, 이름은 별칭으로 남김.
- 같이 고친 버그: 합치기 되돌리기가 인물·문서만 복원하고 관계·감정·장면 이름은 합친 채로 남던 것 → engine/mergeundo.js(바뀐 자리만 백업 links에 저장). '같은 이름 한 번에 합치기'도 같은 방식. 예전 백업은 links가 없어 예전처럼만 복원.
- 아직: 되돌려도 합칠 때 같이 고쳐진 다른 위키 문서의 링크·후보 목록은 안 돌아옴(예전부터).
- 시험: tests/relmap-merge.test.js(5), e2e run-relmap(42, 실제 클릭).
- **배포할 때**: 장기기억(과 바뀌면 본체) 다시 빌드·버전·CHANGELOG. addons/dist는 아직 옛것. 안내서 사이트(docs/site/guide)의 관계도 설명도 같이.

## [작성함 · 커밋 안 함] 12-12 v2.4.25 아카 글 `docs/arca/v2.4.25.html`
- 주제는 '학습식 유동 지침'(기능 자체는 v2.4.24·장기기억 1.3.24부터). 본체(아틀리에) 시리즈 26편으로 넣음. 사용자 지시로 애드온 시리즈 아님·장기기억 글은 목록에 안 넣음. 나이 판정 제거는 글에 안 적음.
- 휴대폰 폭 360px 가로 넘침 없음, 아카 금지 태그 없음 확인.
- 남은 일(사용자 확인)
  - [ ] 편수 26이 맞는지(v2.2.0 뒤에 올린 본체 글이 더 있으면 바꿈)
  - [ ] v2.2.0 링크(189174897, 다른 글에 '최신 v2.2.0'으로 걸려 있던 주소) 맞는지
  - [ ] v2.1.0 글 주소(모름, 지금은 글자만)

## [배포함 v2.4.25 + 장기기억 1.3.25] 12-12 성인 칸 나이 판정 제거 (fix/memory-block-cap, 986780d6)
- 9ccd704e에서 되살려 연결했던 나이 확인을 같은 날 다시 뺌(사용자 결정: 프론트엔드와 중복). 저장된 프로필은 그대로.
- **(12-24에 되살림. 아래는 그때 기록)** 당시 상태: 플러그인은 인물 나이를 확인하지 않는다. 미성년·나이 모름 인물도 성인 프로필 생성·기록에서 걸러지지 않는다. 프론트엔드 쪽 차단이 실제로 되는지는 이 기록을 쓴 세션에서 확인하지 않음.
- `HandOff/ADULT-AGE-GATE.md`의 '막는 자리' 표는 9ccd704e 기준이라 지금 코드와 다르다(문서 수정분은 커밋 안 됨).
- 안 풀린 것: '성인 프로필이 아예 안 생긴다'의 원인 미확인. 장기기억 기록의 '성인 프로필 만들기' 줄(건너뜀/검열/문제)로 가를 것.

## [배포함 v2.4.24 + 장기기억 1.3.24] 12-12 신고 #165 ⚡ 상자 '복사'·'루네에게 이유 묻기'가 안 눌림 (fix/memory-block-cap)
- 맥 Safari, 본체 2.4.23 + 장기기억 1.3.23. 기록에 '리스 화면 권한이 없어…' 3번, 응답 처리 평균 1.1초.
- 원인(코드·기록으로 판단, 실기기 재현 없음): 권한이 없으면 wire()가 조용히 끝나는데 버튼은 보임. 권한이 있어도 0.4초 뒤 한 번만 찾아 늦게 그려지면 놓침.
- 고침: 권한이 없으면 버튼 대신 안내(NO_CLICK, 상세 정보는 남음), 있으면 0·0.6·1.5·3·6초 간격으로 다시 찾음. 시험 tests/cachebox-click-165.test.js.

## [배포함 v2.4.24 + 장기기억 1.3.24 · 사용자 환경 적중 확인, 제보자 확인 전] 12-12 신고 #164 Gemini 4 캐시 매 턴 0% (fix/memory-block-cap)
- 신고: OpenRouter gemini-4-carbon, 본체 2.4.23 + 장기기억 1.3.23, 맞춤·이어붙이기 켬, 6턴 모두 0%. #159도 같은 모양(대화 뒤 system 칸 약 15개, 간격 79~146초인데 0%).
- 1) 장부 한도: 첫 블럭이 약 6.3만 자라 9만 자 한도를 두 번째 턴마다 넘어 새로 시작(reset, 이유 빈칸) → 첫 블럭은 빼고 늘어난 글만 센다(appendledger). 새로 시작한 이유도 기록.
- 2) 대화 뒤 고정 system 지침 약 8천 토큰이 남음(left) → 3턴 연속 같으면 역할·순서 그대로 대화 앞으로(사용자 결정 12-12 "고정 시스템 옮겨도 되지 않을까" — MEMORY-DECISIONS '고정 지침은 옮기지 않는다'의 예외, 이어붙이기(cells)에서만). 합 1,500토큰 이상일 때만, 맨 앞 시스템 글·Dusk 글·바뀌는 글·한쪽 태그 칸·캐시 지점 칸은 제자리.
- 3) 진단: 같은 응답을 두 번 읽으면 자기 자신과 비교해 '100% 같은데 0토큰 → 서버 쪽'으로 잘못 판정 → 이번 요청은 빼고 비교(data/gemtail read). 보낸 순서로 2,050토큰 넘게 남으면 새 판정 gen4sys.
- 시뮬(실측 아님): sys164(모으지 않는 연결) 39~68% 매 턴 놓침 → 5턴부터 98~100%. 옮기는 4턴째 한 번은 크게 깨짐. 기존 시나리오 중 바뀐 건 post161·plug161·somak162 계열뿐이고 모두 좋아짐(84~92 → 97~100%).
- 4) 고정 지침 지문 저장(사용자 제안 12-12): pluginStorage `dusk-cache-fixed` = {봇: {지문: 바뀐 횟수}}(글은 저장 안 함, 봇당 80개·봇 60개). 새 채팅의 첫 장부 턴에만 써서 3턴 배우기를 건너뜀. 옮긴 뒤 두 번 사라지면 뺌. 진행 중인 채팅엔 안 끼어듦.
  · 시뮬(new164·newReload·newSomak·newSomakH·newPost161, 7턴에 새 채팅): 새 채팅 3·4번째 요청이 6~39% → 98~100%. 두 번째 요청은 그대로 낮음(5~22%, 첫 요청엔 지난 대화가 없어 장부가 안 돎).
- 5) 설정 `inject.fixedFront`(사용자 12-12, 기본 켬) '학습식 유동 지침' = 2)+4)를 함께 켜고 끔. 홈 캐시·PDF 상자에만 둠(사용자 지시)·기능 찾기·루네. 끄면 system 지침은 제자리(user 지침 옮기기는 예전부터 이어붙이기에 딸린 것이라 그대로). 껐다 켠 건 '지침이 바뀜'으로 세지 않음.
  · 배포할 때: 본체(기능 찾기·루네 항목·진단 판정)와 장기기억 둘 다.
- **실사용(사용자가 알려 준 값 12-12, 로그는 안 봄)**: 20턴 중 2~20번째 19턴 연속 약 98%(캐시가 가능한 범위 기준). 유미·컵케이크 프로바이더에서 작동 확인, 프롬프트는 비망록이 되는 것으로 봄.
  · 아직 모름: 다른 장기기억 플러그인과 같이 쓸 때, 다른 프리셋(표본 적음), #164 제보자 환경. '어떤 상황이든 된다'고 쓰지 않는다.
- 추정: OpenRouter가 system을 앞으로 모은다면 2)는 캐시에 영향 없음. #159·#164가 이어진 턴에도 0%인 건 '안 모은다' 쪽 정황이지만 확인 못 함. 응답 간격 4~6분이라 캐시가 식었을 가능성도 남음. 답변 영향 미측정.

## [배포함 v2.4.23 + 장기기억 1.3.23 + 기억카드 0.1.19] 12-12 프로바이더가 덧붙인 글·PDF 전달·생각 글 (fix/memory-block-cap)
- 1) engine/cleantext `stripProviderTraces`: 유미 중간 생각·검색 상자·tool_call·pm 표식, 컵케이크 Sources·차단/끊김/출력 소진 안내, 안 닫힌 <Thoughts>를 뺌. 흔적이 없으면 원문 그대로. 쓰는 곳: memoryrunner clean, 위키 storyText(기록·최근 대화·라우터/디렉터 최근 글·인물 가져오기), 일기, 새 기능 채우기, 회상 조각·질의·재정렬 최근 글.
  **cleanForMemory·messageText·contentHash는 안 바꿈**(위키의 '이미 기록한 응답' 판단과 기억 대조값). 회상 조각은 흔적 있던 응답만 달라져 그 벡터만 다시 만든다.
- 2) engine/pdfprobe `pdfArrives`: 리스가 보조 모델 이름을 안 줘서(allowedDbKeys에 subModel 없음) 암호 든 작은 PDF를 한 번 보내 읽히는지 확인. 읽히면 6시간, 못 읽으면 30분, 오류면 5분 기억(세션 메모리). 못 읽으면 글로. 보조 PDF를 켠 사람만 확인 호출 1번. 실제 모델로는 안 해 봄.
- 3) **Dusk 버그(12-06 5941b71b~2.4.22)**: 새 기능 채우기 PDF에 메시지 배열이 그대로 들어가 본문이 '[object Object]'였음. 보조 PDF 켠 사람 모두 해당(유미 무관). 글로 바꿔 넣고 시험은 PDF 글자 층을 꺼내 확인. Risu64 켜짐이면 이 호출도 글로.
- 4) `dropThinking`: 생각 글 속에 적다 만 상태줄이 '지금 날짜'로 잡히고, 카드 발췌·호감도 최근 글·기억 블록 인물 찾기에 생각 글이 들어가던 것. 생각을 보여 주는 모델이면 모두 해당(유미·컵케이크 무관).
- 캐시 확인(시뮬, 실측 아님): cache-pipeline 177개 전후 출력 완전히 같음(cache-turns 3종은 4) 넣기 전에만 비교, 같음). 답에 유미 흔적을 넣은 177개는 176개 같고 alt3cut 한 턴만 97→96%.
- npm test 2863 중 실패 0.
- 남은 것(안 고침): memoryplus.sourceLines(핵심 순간 원문)는 r.h를 옛 hashText와 비교해 새 기록(h='mid:…'/'body:…')엔 안 나오는 것으로 보임(코드상, 확인 필요). 유미 생각 복원 제한 10·컵케이크 검색 미리 넣기는 프로바이더 안에서 바뀌므로 Dusk가 못 고침 → 안내만. 컵케이크 '시스템 프롬프트 주입'은 고정 글이라 캐시는 괜찮음(코드상).

## [조사 끝 · 1·2번 고침(위)] 12-12 유미(provider-manager 1.22.0)·컵케이크(CPM 1.102.30)와 같이 쓸 때 문제
- 사용자 요청으로 두 파일을 읽음(컵케이크는 사용자가 제작자 허락을 받음). 분석만, 코드는 안 가져옴. Dusk 코드는 안 바꿈. 실기기 확인 없음(원본 함수 일부를 꺼내 실행 + 코드 대조).
- **12-12 다시 봄: 한쪽만 쓸 때 캐시·장기기억에 닿는 길**(사용자: 보통 둘 중 하나만 씀 → 위 3번은 갈아탄 사람만 해당). 시뮬은 가짜 대화 30턴·글자 수 비율이고 실측 아님.
  · [캐시·유미] 'Thinking Signature 복원'(모델별, 기본 끔) + '추론 서명 복원 제한' 기본 10: 최근 10개 응답에만 생각 기록을 붙이므로 11번째 응답부터 매 턴 하나씩 떨어져 중간이 바뀜. 시뮬(이어붙이기 켬): 10턴까지 정상, 15턴 약 40%대·30턴 약 70%. 제한 0(무제한)이면 안 깨짐. Dusk는 프로바이더 안에서 바뀌는 것이라 진단에 안 잡힘. 저장은 100개까지(보조 호출 것도 같이 셈). #161과의 관계는 모름(그 신고의 깨진 자리는 Dusk가 보낸 요청에서 이미 대화 끝이었음) → 유미 제보자에게 이 토글 켬 여부를 물을 것.
  · [캐시·유미] 키 그룹 '순차'(기본은 수동)면 요청마다 키가 바뀜 → 캐시가 키·프로젝트별이면 못 읽음. Dusk 보조 호출도 같은 그룹이면 순번을 돌림(코드상).
  · [캐시·컵케이크] 검색 미리 넣기(PREFETCH_SEARCH, 기본 끔): 마지막 내 말로 검색한 결과를 첫 system 칸에 붙임 → 대화 전체 캐시가 매 턴 깨짐. 트리거 낱말이 비면 매 말 검색. 보조 호출도 안 빼므로 Dusk 기억 분석 글이 검색어로 나가고 결과가 분석에 섞일 수 있음.
  · [캐시·컵케이크] 키 여러 개는 기본 '직전 키 먼저'라 괜찮음('끄기'면 무작위).
  · [기억·유미] 중간 생각·검색 결과 상자는 기록·회상 둘 다, 서명 표식은 기록에만 남음('본문' 저장이면 수천 자). 도구 쓰는 보조 모델이면 중간 생각이 JSON 앞에 붙어 parseJson 실패할 수 있음(재현).
  · [기억·컵케이크] 웹 검색을 켜면 답 끝 '### Sources' 목록이 기록·회상에 남음. 끊겨서 안 닫힌 <Thoughts>와 안전 차단 안내 글도 남음(재현).
- **1 보조 PDF + 유미**: 유미는 image/·video/ 아닌 첨부를 말없이 버림(1.22.0도 같음, IE()). 보조 모델 PDF 토글이 켜져 있으면 data/featurefill(runai.js 87)은 "PDF를 따르라"만 가고 자료가 빠짐, 되돌리기 없음. data/pot/llm-client(위키)는 NO_PDF_RE로 '첨부 없다'고 답할 때만 글로 다시. 메인 채팅 PDF는 이미 막혀 있음. 컵케이크는 Gemini 형식이면 PDF가 실리고, Claude·OpenAI 형식이면 이미지 칸에 PDF가 들어가 거절될 모양.
- **2 유미 중간 생각·도구 글이 기억으로**: 첫 생각만 <Thoughts>, 그다음(도구 쓴 응답 등)은 <details data-pm-thinking="v1">…, 도구는 <tool_call>…</tool_call>, 표식은 <!-- pm:think|tool:v1:… -->. cleanForMemory는 details 태그만 벗겨 생각 글이 본문으로 남음(재현함). cleanForRecall도 생각·tool_call은 남음. 유미 설정 '중간 생각 표시'가 켜져 있을 때(기본 켬). 고칠 때 cleanForMemory는 건드리지 말 것(기억 대조값) → noRoll처럼 읽는 사본에서 먼저 뺀다.
- **3 유미 → 컵케이크·리스 직결로 바꾸면** 위 표식·중간 생각이 옛 대화에 남아 그대로 모델에 감(유미만 자기 것을 뺌). 유미 저장 방식 '본문'이면 표식이 길다.
- **4 컵케이크 슬롯 오판**: 고른 모델이 CPM 슬롯(번역·감정·기억)에도 지정돼 있으면 앞 3,000자의 낱말로 슬롯을 정하고 그 슬롯의 최대 출력·온도로 덮음. 기억 분석 프롬프트는 감정·기억 둘 다 걸림, 짧은 프리셋(330자) 메인 채팅은 Dusk 기억 블럭의 'Memory' 때문에 기억 슬롯으로 걸림(3,960자 프리셋은 안 걸림).
- **5 컵케이크 캐시 재배치 '끝에만 붙이기'**(기본 끔, Gemini·Gemma만): 대화 안에 memo 없는 user 칸이 있으면 건너뜀 → Dusk 기억이 든 턴은 2턴째부터 늘 건너뜀. 해는 없고 Dusk 쪽만 작동. '자동으로 뒤로'는 앞 system을 옮기므로 겹쳐 쓰지 않는 게 나음(미측정).
- **6 컵케이크 서브 플러그인 '데이터도 함께 삭제'**: 이름 조각이 든 공유 키를 다 지움(#154 항목에 적은 것) — 이번에 새로 확인한 것 아님.
- **7 유미 라우터**: 글자 수·포함 낱말 조건이 Dusk가 넣은 글까지 셈 → 다른 모델로 갈 수 있음. 응답에는 라우터 이름만 남아 Dusk는 실제 모델을 모름.
- **8 프로바이더 PDF(유미·컵케이크) + 이어붙이기**: Dusk는 프로바이더가 PDF로 묶는지 몰라 지난 턴 기억 블럭이 PDF에도 쌓임(코드상, 미측정).
- **9 컵케이크 화면 번역**: 번역에서 빼는 목록에 Dusk 상자(x-dusk)가 없음 → 상자 글까지 번역 요청에 들어갈 수 있음(미확인).
- 문제 없는 것: 유미 Claude '고르게' 캐시는 이어붙이기 켬이 더 나음(같은 가짜 대화 12턴: 켬 92~95%, 끔 93→69~81%). 이름 앞머리·저장 키·훅에서 유미와 컵케이크가 서로 부딪히는 곳은 못 찾음. [PM Batch]도 리스가 pluginmodel:::를 붙여 알아봄. engine/gemtail parseGenModel 주석의 유미 이름 예시는 틀림(괄호는 플랫폼이 아니라 사용자가 지은 그룹 이름).

## [조사 중 · 진단만 커밋] 12-12 'Gemini 4 캐시가 30% 자르기 업데이트부터 안 됨' (fix/memory-block-cap)
- 사용자 전달(여러 제보): 마지막으로 잘 된 게 2.4.9, 2.4.10부터 이상 → 정정: '장기기억 30% 날리는 업뎃(장기기억 1.3.6, 본체 v2.4.9와 같이 배포)부터'. 대상은 Gemini 4 계열.
- 지금: 사용자가 제보자에게 '옛 대화 30% 자르기'(settings.inject.trimOld) 끄고 시험해 보라고 요청함 → 결과 기다리는 중. 결과 받으면 여기부터 이어서.
- 확인한 것
  · 2.4.9→2.4.10 코어에서 요청 글을 바꾼 건 출력량 다짐(engine/outlen.js, 마지막 내 말 앞에 매 턴 바뀌는 칸)뿐. 기본 꺼짐·별도 addRisuReplacer라 Dusk 맞춤보다 늦게 붙을 수 있음. 시뮬(늦게 붙여도) Gemini 4 기준 미달 없음(94~99%) → 후순위.
  · 30% 자르기 경로(data/memoryinject.js 300~310 heldUntil·learnedLim·firstInRequest): 자르는 턴은 원래 캐시 처음부터. 1.3.10에서 '리스가 자른다'고 잘못 배워 한도 수천 토큰 → 2~3턴마다 자르던 버그 고침. 리스 최대 컨텍스트가 작으면 그걸 한도로 배워(#158: 43,254) 자주 자름 — 설계상 남은 문제.
  · 시뮬 tools/sim/cache-pipeline.mjs에는 이미 Gemini 4 기준(g4miss: 갈라진 뒤 >2050토큰)이 있음. v2.4.9 코드(워크트리)와 지금 비교: 큰 차이 없음(preSysVar4만 99→88, 대신 2.4.9는 끝이 model로 400). 시뮬의 기억 블록·프리셋이 실제보다 작고 작은 한도(4만) 시나리오 없음.
  · 신고 #156·#158은 같은 설치(a8e66791), 캐시 기록 전부 캐시 맞춤 꺼짐(off). #158: 어긋난 뒤 약 1만 토큰(gen4tail), 23:47 30% 자르기 턴 0%. 신고자는 '켜고 끄고 관계없이'라 함 → 켠 게 적용 안 되는 버그 가능성 미확인(cacheview FIT_KEY 'dusk-cache-fit', 시작 때 한 번 읽음).
  · 신고 진단에 출력량 사용 여부·자른 턴·배운 한도·리스 최대 컨텍스트가 안 남음.
- 12-12 이어서 한 것(커밋만, 배포 안 함 — 장기기억 애드온만 바뀜, 코어 그대로)
  · 2번 완료: data/memoryinject.js가 턴마다 자르기 상태를 globalThis.__duskTrimDiag(최근 8개)에 남김 — on·lim(쓴 한도)·set(설정 한도)·learned(배운 한도)·risuCut(리스가 이미 자름)·held/until(경계)·moved(이번 턴 자름)·why·keep·afterTok·msgs·covered·risuMax(마지막 응답 generationInfo.maxContext)·dropped·saved·ol(출력량 다짐 켬, 저장소 30초 기억·요청 안 기다림, 첫 턴 null). 블록이 없는 턴은 skip=이유. 글은 안 남김.
    cacheview __duskCacheDiag가 각 캐시 기록에 보낸 때 앞 15초 안 기록을 tr로 붙임(trimFor) → 본체 신고 진단 cache[].tr. 시험 tests/trimdiag-1212(2). npm test 2850 중 실패 0(cellarupdate 취소 3은 HEAD에서도 따로 돌리면 나는 타이밍 문제).
  · 3번 시뮬: tools/sim/cache-pipeline.mjs에 risuMaxTok(리스 최대 컨텍스트 토큰으로 옛 대화 자르기 흉내)·presetRep·trimOff 옵션, 30% 자르기 이벤트 출력. 시나리오 small40k4·small40k4off·small40k3·small40k4fitOff(한도 43,254·프리셋 약 1.5만·70턴).
    결과(시뮬, 실측 아님 · 기억 블록은 약 320토큰으로 실제보다 작음): 30% 켬 = 31·51턴(약 20턴마다)만 깨지고 나머지 100%. 30% 끔 = 31턴부터 리스가 매 턴 밀어 자르며 매 턴 35%(Gemini 4는 0). 캐시 맞춤 끔 = 92~96%(끝 갈라짐 2천 토큰 안), 자른 턴만 깨짐.
    → 시뮬로는 30% 자르기가 Gemini 4 캐시를 나쁘게 하지 않음(오히려 작은 한도에선 필요). 회귀는 재현 안 됨 — 시뮬에 없는 것(실제 프리셋 모양·큰 기억 블록·리스 토큰 셈 차이·출력량 순서·실제 캐시 맞춤 적용 여부) 쪽일 가능성.
- 12-12 제보 결과(사용자 전달): 30% 꺼도 38% 언저리. 캐시 맞춤 + 'Gemini 4: 내 말 뒤 바뀌는 글 앞으로'까지 끄면 0%. → 30% 자르기는 주원인 아님.
- 신고 #161(설치 df3a51a7, #156·#158과 다른 사람, 본체 2.4.21·장기기억 1.3.21, Copilot api.individual.githubcopilot.com · gemini-4-carbon, 새 채팅 'Chat 1', '설정 다 끄고 해본 결과'). 허브 읽기: GET https://duskhub.duckdns.org/api/admin/reports (Bearer $DUSK_HUB_TOKEN, 목록 전체가 옴 → no로 고름)
  · 캐시 맞춤 켬 턴(n3·n4): 38·37%, cached 6,351 고정, **append.on=false**(이어붙이기 안 돎). 끔 턴(n1~4): 0%, gen4tail(갈라진 뒤 13~14k).
  · 깨진 자리: 매 턴 '대화 끝 바로 뒤'(대화가 2칸 늘면 같이 2칸 뒤로), 그 뒤 약 30칸(user 글 + system 몇 개, 약 1.3만 토큰)이 대화 뒤에 붙는 프리셋. 첫 줄 종류 text(태그 아님). keep 13~15%.
  · 시뮬 재현(post161p: gemini-4-carbon, 대화 뒤 글 지침 30칸): 이어붙이기 켬 → 3턴 뒤부터 89~92%(남은 system 칸 때문에 Gemini 4 기준은 아직 넘음). 끔 → 8~27%(#161과 같은 모양). 태그(<지침 k>…</지침 k>, 한글 태그)로 감싼 칸이면 켜도 15~38% — selfWrapped가 영문 태그 이름만 봄(실제 프리셋 모양 확인 전이라 안 고침).
  · 이어붙이기가 왜 꺼졌는지 모름: 설정(appendCache) 꺼짐이거나 st.model이 Gemini 4로 안 읽힘(첫 턴은 모델 미확인으로 늘 꺼짐 '모델 ?'). 진단에 이유 추가: gemtail appendInfo.why = '설정 꺼짐' / '모델 X(플러그인)·PDF' → cache[].append.why. 시험 trimdiag-1212(3). 커밋만.
  · 제보자에게 물을 것: 홈 '캐시·PDF' 상자의 'Gemini 4 이어붙이기' 켬 여부, Copilot을 어떻게 연결했는지(리스 커스텀 OpenAI / 플러그인).
- 12-12 제보자 답: 최대 컨텍스트·출력량·캐시 맞춤·이어붙이기 '다 켜도 안 됨' → 2.4.9로 되돌린다고 함(값은 안 줌).
  · 2.4.9(태그 v2.4.9, 워크트리 scratchpad/v249 — 세션 끝나면 `git worktree prune`) 비교: 이어붙이기 켜짐 조건(isGen4·appendModel·appendCache 기본 켬) 같음. 같은 시뮬(post161p·post161pNoApp·post161)을 2.4.9 코드로 돌려도 지금과 거의 같음(켬 89~91%, 끔 8~27%) → 시뮬로는 2.4.9가 낫다는 게 안 나옴. 가짜 프리셋이라 실제 차이를 못 봄.
  · 다운로드의 '😈소악마 프롬프트 v17-5b [Gem4]' 풀어 봄(src/dev/aibuild/preset-format.js decodePreset): <Past conversations>·<Others Info>·<Current Input> 감싸개 + 대화 뒤 칸 25개(user·bot 섞임, 57k자 칸 포함). #161 꼬리(assistant 1개 뒤 user·system만)와 모양이 달라 #161 프리셋인지 불명.
- 12-12 밤(사용자 지시 '방법 더 찾아봐') — 제보자 없이:
  · 리스 본체엔 Copilot 연결이 없음 → #161은 플러그인 프로바이더(컵케이크 등)로 Copilot을 씀이 거의 확실. 그런 채팅은 응답 generationInfo의 플러그인 이름(사용자가 지은 '🧁 [그룹] 이름')으로 모델을 판정하고(viaPlugin), 요청 기록 판정은 덮지 않는다.
    이름에 gemini·carbon 등이 없으면 isGen4 거짓 → **캐시 맞춤은 돌고(12-10 #147부터 토글만 보면 됨) 이어붙이기는 꺼짐** = #161 모양(append.on=false, 38% 고정). 2.4.9는 맞춤 자체가 geminiFor(Gemini 판정)일 때만이었음.
  · 고침(커밋만): engine/gemtail readLogs가 marked(기억 표식 든 메인 요청인지) 반환. data/gemtail: 플러그인 채팅이면 표식 든 메인 요청 기록의 모델이 Gemini일 때 st.logModel로 기억, modelOf(st) = 이름이 Gemini 아니면 logModel → appendModel·cells·geminiFor·꺼진 이유에 씀. 표식 기록의 모델이 Gemini가 아니면 logModel 지움.
    시뮬 plug161L(이름 '🧁 [GPT] 메인', 기록 gemini-4-carbon, 대화 뒤 글 지침 30칸): 8~27% → 90~92%, system 모음(plug161Lh) 19~36% → 100%. 시뮬 전 시나리오 고치기 전(94f869dd)과 비교: 바뀐 건 이 둘뿐.
  · 진단 추가: cache[].hoist.tok(업체가 system을 앞으로 모은다면 같은 토큰) — #161 맞춤 켬 턴의 '보낸 순서로 2.3k만 같은데 6,351 캐시(older)'가 모음 때문인지 다음 신고에서 가림. 맞춤 끔 0%는 맨 뒤 기억 블록(system, 매 턴 바뀜)이 앞으로 모인 탓일 가능성(미확인).
  · 시뮬 도구: sc.g4(이름과 무관하게 Gemini 4 기준), sc.logModel(요청 기록 모델), postCells/postPlain, hoist 조합 시나리오 post161*·plug161*. 2.4.9 코드에 같은 시뮬을 돌려도 2.4.9가 낫게 나오지 않음(가짜 프리셋 한계) — 2.4.9가 잘 된 이유는 시뮬로 설명 못 함.
  · npm test 2853 통과(실패·취소 0). 배포 안 함(장기기억 애드온 + 코어 engine/gemtail — 다음 배포 때 같이).
- 12-12 밤 2(사용자 '더 알아봐'):
  · 바깥 자료: cc-switch #9613(Copilot /chat/completions + gemini-4-carbon, 캐시가 시스템 프롬프트 크기 언저리에서 멈추고 요청마다 +32토큰, 적중 27% — 'Copilot이 role:system을 대화 중간 것까지 모두 systemInstruction으로 모은다'는 작성자 추정, 맨 앞 system만 두고 나머지는 제자리 user로 바꿔 고침), LiteLLM PR #53635(같은 원리, Vertex). Gemini 문서: system instruction이 바뀌면 그 뒤 대화 기록 캐시 무효, Gemini 4는 끝 약 2,050토큰은 늘 새로 처리.
  · #161 설명(추정, 실측 아님): Copilot이 system을 앞으로 모으고 Gemini 4는 시스템 부분을 따로 캐시 → 맞춤 끔 0% = 매 턴 바뀌는 기억 블록(system, 맨 뒤)이 지시문으로 들어감 / 켬 6,351 고정 = 지시문만 캐시, 대화 뒤 user 지침 칸 때문에 대화부터 깨짐(이어붙이기 꺼짐 — 플러그인 이름 판정) / 고친 판 = 이어붙이기로 지침을 대화 앞으로.
  · 고침(커밋 0b97cd49): 캐시 판정·Gemini 4 남은 끝 계산에서 GitHub Copilot도 OpenRouter처럼 'system 모음' 기준(engine/cacheview HOIST_HOST). #161 같은 기록이 'older(더 전 요청 캐시)'로 잘못 나오지 않음. 시험 trimdiag-1212(6). npm test 2854 실패 0.
  · Dusk 맞춤은 모으는 곳 여부와 상관없이 바뀌는 system을 옮김(st.router는 변환에 안 씀) → 시뮬 hoist 조합에서도 이어붙이기만 켜지면 100%. 대화 중간 '고정' system을 user로 바꾸는 cc-switch식 변환은 안 함(캐시엔 불필요, 남의 지시 역할 바꿈 — 금지 목록 취지).
  · 2.4.9가 됐던 이유: 2.4.9 본체는 애드온 minCore를 설치 때만 검사하고 저장된 애드온은 그냥 켬 → 본체만 2.4.9로 돌려도 장기기억 1.3.21이 돌 수 있음(실제로 도는지·API가 맞는지 미확인). 본체 쪽 요청 변경은 2.4.9 이후 출력량 다짐(끝 다짐 user 칸, 2.4.10 '13% 고정' 신고로 이미 user로 바꿈)·위키 꼬리 상한뿐. → 여전히 설명 못 함. #147(판정 없이 토글만, 2.4.17)은 시점이 안 맞음.
- 12-12 밤 3(사용자 '2.4.9 설명될 때까지'):
  · **애드온 공유 모듈**: 애드온은 코어 번들에 있는 모듈을 코어에서 받는다(globalThis.__duskLib, 켤 때 이름 확인 → 없으면 '본체가 오래됐어요'로 시작 안 함). 장기기억 1.3.21은 77개 코어 모듈을 쓰고, 2.4.9 코어엔 engine/gauge.js revertGauge(2.4.10 추가)·engine/memoryreconcile.js aliveIn이 없음 → **지금 본체만 2.4.9로 돌리면 장기기억이 아예 안 켜질 가능성이 큼**(저장된 애드온은 minCore를 설치 때만 검사). 그러면 기억 블록·캐시 맞춤이 통째로 빠진 순수 리스 요청 → Copilot이 모으는 system에 매 턴 바뀌는 Dusk 글이 없어 지시문 캐시는 매 턴 걸림(지금 '맞춤 끔 0%'보다 나음). 실기기 확인 안 함.
  · **engine/gemtail.js는 코어 모듈** → 12-12 고침(readLogs marked)은 코어도 배포해야 효과. 옛 코어에선 marked가 없어 조용히 예전 동작.
  · 허브 신고 전체(160건)에서 Copilot 기록: #161·#147(같은 설치 df3a51a7, gemini-4-carbon) — #147(2.4.16·1.3.13)은 moved=false(Gemini 판정 실패로 맞춤 안 함, 위키 system 칸에서 깨짐) → **이 사람 플러그인 이름이 Gemini로 안 읽힌다는 실측**. #153(다른 사람, gemini-4-argon)은 이어붙이기 켜짐 → 70~78%, 지시문 7,213 캐시가 채팅 사이에도 같음.
  · 이 제보자는 2.4.2 때도 캐시 신고(#111). 2.4.9~2.4.16 판정 규칙이 같아 2.4.9(1.3.6) 때도 맞춤은 안 돌았을 것 — 당시 됐다면 그땐 Dusk 글이 매 턴 덜 바뀌었기 때문으로 추정(당시 기록 없음, 확인 불가).
  · 결론: '지금 2.4.9로 돌리면 낫다'는 장기기억이 꺼지는 것으로 설명됨(추정). 당시 2.4.9(1.3.6)가 됐던 이유는 데이터가 없어 설명 못 함 → 여기서 멈춤.
- 12-12 #163(같은 제보자, '2.4.9버전 잘 되는 동작', 본체 2.4.9·장기기억 1.3.4로 되돌림):
  · 로그에 'memory v1.3.21 시작 실패 … memoryreconcile.js aliveIn' → 위 추정 실측 확인. 제보자는 장기기억 1.3.4를 따로 깔아 기억 블록은 들어감(위치 end, system).
  · 메인 요청 캐시(2.4.9엔 상세 진단 없음, 사건만): 새 채팅 두 번, 응답 위치 1·3·5 순 → 0·0·32·0 / 0·0·33·**85**%. 2.4.21 맞춤 켬(37~38%)과 거의 같고, 85% 한 번만 튐.
  · 32~33% ≈ 지시문+대화 끝까지(대화 뒤 지침 칸 앞에서 끊김) — 지금과 같은 모양. 85%(20,625 중 17,483)는 기억 블록이 1,426→1,664자로 바뀌었는데도 걸림 → 'Copilot이 모든 system을 맨 앞으로 모은다' 가설과 안 맞음(맨 끝 기억 블록이 Gemini 4 끝 여유 안이라 설명은 됨). 대화 뒤 지침까지 걸린 이유는 설명 못 함.
  · 장기기억이 돌았나: 2.4.9 addons.js boot는 시작 실패 시 저장된 전 버전(PREV 코드)으로 자동 되돌림(rollback, 로그 '대신 v…로 되돌렸어요'는 실패·오류 낱말이 없어 신고 logs에 안 실림). 신고 addons에 memory 1.3.4 켜짐, page uptime 3분(시작 ≈01:26:5x = 실패 로그 시각) 뒤 01:28 '기억 넣기'·'장기 기억 기록' 사건 → 1.3.21 실패 후 1.3.4로 돌았음. 왜 전 버전이 1.3.4인지는 모름.
  · 1.3.4 ↔ 1.3.21 요청 비교: 실제 실행 조합을 재현(작업 트리 v2.4.9 + 코어에 없는 src 파일 507개를 2ef06b08(1.3.4)로 덮음 / v2.4.21 / 지금)해 같은 입력(컵케이크 이름 '🧁 [GPT] 메인'·Gemini 4 규칙·대화 뒤 지침 30칸·10턴)으로 cache-pipeline 시뮬(스크립트 scratchpad cmp.mjs). 맞춤 끔: 세 판 **완전히 같음**(5 8× 11× … 24×). 맞춤 켬: 1.3.4는 판정 실패로 맞춤이 안 돌아 끔과 같고, 1.3.21도 이어붙이기가 꺼져 거의 같음(system 모음 가정에서만 1.3.21이 조금 나음 33 vs 14). 코드상 차이: 1.3.21 runFit에 하이파 분리(splitOnly)·endKeep·endSafe(system 역할 바꾸기=assistant일 때만)·30% 자르기 방식 — 이 설정에선 요청 모양을 안 바꿈.
  · 그래서 실측 차이(1.3.4 맞춤 없이 0·0·32·0/0·0·33·85, 1.3.21 맞춤 끔 0×4)는 Dusk 요청 모양으론 설명 안 됨 → 표본이 작고(턴 4~8개) Gemini 자동 캐시는 보장이 아님(같은 앞부분이어도 안 걸릴 때가 있음)으로 봄. 실측 32~38%·6,351처럼 '부분 캐시'가 나는 걸 보면 Copilot 경유 Gemini 4는 시뮬의 '전부 아니면 0' 규칙과 다르게 동작하는 듯(미확인).
  · 버전별(사용자 요청): 장기기억 1.3.4~1.3.21 배포 커밋 14개(2ef06b08 eb409a6a 495a4fb5 20ffe2db 22d7f60f 488d5736 0357b147 2ffae6d7 caf3331e 5b5b1840 9e8f3329 7a2665b4 be3aaa81 554eb530)를 같은 입력으로 시뮬(scratchpad cmp2.mjs, 본체·애드온 같은 커밋). 플러그인 이름(제보자 상황) 맞춤 켬·끔: **모든 버전 같음**(5 8× … 24×, 9e8f3329(#147 토글만) 뒤로 맞춤 켬이 1%p 차이뿐) → 어느 업데이트도 이 사람 요청을 나쁘게 바꾸지 않음. 같은 조건에 모델 이름만 gemini-4-carbon이면 모든 버전 89~91%(1.3.10부터 첫 두 턴 한 번 더 깨짐, 그 뒤 같음). 30% 자르기는 새 채팅·입력 15~20k라 이 시뮬에선 안 걸림(제보자도 꺼도 같았음).
  · 결론: 2.4.9가 꾸준히 나은 건 아님(85% 한 번을 '잘 된다'로 본 듯). 사용자 지시('영 아니면 그만')로 여기서 멈춤.
- 다음 할 일 후보(사용자 승인 전)
  -3. 제보자에게 확인: 2.4.9로 돌린 뒤 장기기억이 켜져 있는지('본체가 오래됐어요' 알림·기억 블록 유무).
  -2. 이 고침을 배포하면 #161 제보자에게 최신판에서 다시 시험 + 신고(append.why·hoist.tok 확인) 부탁.
  -1. 제보자에게: 2.4.9에서 응답 아래 캐시 상자의 '복사'(2.4.9에도 있음)로 3~4턴 기록 받기 + 쓰는 프리셋 이름. 2.4.9 실측 %·깨진 자리와 #161을 비교해야 회귀 지점이 나옴.
  0. 이어붙이기 켠 상태로 다시 신고 받기. 켜져 있었는데도 꺼짐이면 모델 판정(fromMsg·viaPlugin) 쪽 고치기. 대화 뒤 system 칸·한글 태그 지침도 옮길지 검토(실제 프리셋 보고).
  1. 제보 결과: 30% 끄니 되면 → 시뮬과 반대라 실제 요청 비교가 필요(이번 진단 tr이 들어간 판으로 신고 받기). 안 되면 → 캐시 맞춤 적용 여부·출력량 순서 쪽. 끄면 리스 최대 컨텍스트가 작은 채팅은 매 턴 캐시가 깨질 수 있다는 점을 제보자에게 알려 둘 것.
  2. 진단 tr을 실기기에서 받으려면 장기기억 애드온 배포 필요(사용자가 말할 때만).
  3. 시뮬에 큰 기억 블록(3.5k)·리스식 토큰 셈 넣어 다시 보기.
- 미배포: f79f3e30 safeGet CSP(다음 배포 때 본체 2.4.22 + 장기기억 1.3.22).

## [배포] 12-12 v2.4.22 + 장기기억 1.3.22 (fix/memory-block-cap)
- 사용자 결정(12-12): 캐시 관련은 모델 이름과 관계없이 토글만 → data/gemtail appendModel = noPdf || isGen4 || !isGem3(Gemini 3 PDF가 실제로 붙을 때만 뺌). 로어북 칸 다시 넣기(cells)는 Gemini 4·이름 모름에서만(cellsFor, Claude·GPT 등 이름이 보이면 안 함). 캐시 PDF는 모델 판정 유지(못 읽는 모델에 보내면 요청이 망가짐).
- #162(#156·#158 같은 사람 a8e66791, OpenRouter gemini-4-hydrogen, 맞춤·이어붙이기 켬): 매 턴 끝 약 9천 토큰 어긋남. 프리셋이 '내 말 → 59자 assistant 프리필 → 큰 user 지침'으로 끝나 다음 턴 프리필 자리에 답이 옴 → engine/appendledger prefillSeq·keepPost: 내 말 뒤에 assistant+user가 있으면 그 칸들을 역할·글자 그대로(pre:true) 기억해 다음 턴 그 말 뒤에 다시 넣음. 매 턴 같으면 안 함(고정 지침은 대화 앞으로 옮기는 예전 방식), 옮긴 지침과 겹치면 묶음째 뺌. 시뮬 30턴: 바뀌는 지침 캐시 1→28턴·비용 -68%, 고정 지침 비용 그대로. tests/prefill-post-1212. sim 옵션 afterPrefillRole·rows.sentArr.
- 12-12 #162 후속 제보('기억 블록이 커서·매 턴 바뀌어서 Gemini 4 캐시가 깨진다', 안쨩 로그 근거. 제보자 판은 #162 때 2.4.21, 이번 글의 판은 모름) — **배포함 12-12: v2.4.23 + 장기기억 1.3.23 + 기억카드 0.1.19(유미·컵케익 흔적·PDF 확인 고침 e0289a7d 포함)**:
  · 2.4.22의 #162 고침은 감싸개 없는 프리셋에만 통했다. 소악마처럼 감싸개(<Past conversations>…) + 프리필이면 plainTail=false라 건너뛰어 매 턴 0.
  · 원인 셋(engine/appendledger): ① 고정 지침이 앞으로 옮겨진 뒤 끝이 프리필이 되면 지침 전체를 끝에 또 붙임(tailCopy, 매 턴 지침 두 번) ② liftPost를 켜도 같은 이유로 취소 ③ '--- <x>…</x>'처럼 앞에 글이 있고 닫는 태그로 끝나는 칸을 감싸개로 봐 안 옮김(소악마 태그 작가 칸 모양. 제보 기록에서 매 턴 똑같이 남던 약 9.7천 자가 이 칸들로 보임 — 추정).
  · 고침: ①② 끝에 짧은 한 줄(END_LINE) ③ balanced(칸 안 태그 짝이 다 맞으면 옮김, 한글·띄어쓰기 이름 포함) ④ liftPost가 '</Current Input> + 글' 칸도 태그만 남기고 옮김 ⑤ keepPost의 postSigNow 대입이 주석에 먹혀 있던 것. 진단 append.left = 다음 턴에 밀릴 칸(<앞/>뒤·역할·토큰·태그 모양, 글 없음).
  · 시뮬(가짜 글, 칸 순서만 소악마): system 모음(OpenRouter 가정) somak162hs·hv 5턴부터 53~72%× → 98~99%. 모으지 않는 연결은 고정 system 로어북이 남아 81~88%×(안 고침 — 남의 system 칸은 안 옮김). 기존 177개 중 바뀐 건 post161·post161lift(15~38 → 89~92%)뿐. 실제 모델 미확인, 답변 영향 미측정.
  · 제보 주장 검토: '기억 블록 4~5k가 매 턴 바뀌어 한도 초과'는 이어붙이기를 껐을 때만 맞음. '깊이 위치라 2칸씩 밀림'은 기억 위치 end·beforeLastUser에선 재현 안 됨, afterSystem만 깨짐(설정 화면에 이미 안내). 안정/변화 분리 제안은 이어붙이기가 이미 하는 일(본 줄은 빼고 새 줄만).
  · 안쨩 보정과 같이 켠 조합은 안 돌려 봄.
- 12-12 꼬리 증가량 측정(사용자 승인, 동작 안 바꿈): tools/sim/tail-growth.mjs — LoCoMo 기록 4개 대화 830턴을 되감아 실제 compose + appendLedger(기록 2개 밀림, 어림 토큰).
  · 블록 평균 2,414토큰 중 매 턴 새로 붙는 건 평균 283(중앙 191, p90 693). 칸별: 인물 줄 50% · Recorded through 줄 13% · Story so far 11% · 현재 장면 6% · 관계 변화 6%. 감정 게이지는 1%(예상과 다름).
  · 인물 칸은 인물당 한 줄이라 순간 하나만 바뀌어도 줄 전체(요약 + 순간 5개)가 다시 붙는다. 만약: 인물 줄을 순간별로 쪼개면 146, Recorded 줄까지 빼면 97(-66%), 장부 한도(9만 자)로 새로 시작하는 일 5번 → 0번.
  · 고친다면 블록 모양은 두고 장부(freshText)에서만: 둘째 블록부터 인물 줄은 새 순간만, Recorded 줄은 '마지막 N개 미반영'처럼 매 턴 같은 문장으로. 첫 블록·이어붙이기 끈 사람은 그대로. 정확도 확인 필요. — 미착수
  · 한계: LoCoMo는 짧은 일상 대화라 RP보다 변화가 적고, 성인·사람다움 등 부가 칸(신고 기준 약 600~700토큰)은 거의 안 잡힘. 요약(digest)은 마지막 값으로 고정. 실제 신고 48건 블록 중앙 약 4,800토큰, 90%가 2,050 초과.
- 전체 시뮬 전후: 바뀐 18개 시나리오 모두 좋아짐(Gemini 2.5·Claude·GPT 캐시 평균 75→91~100%, 비용 -20~25%). plug161(이름 모름 플러그인)은 엄격 Gemini 4 규칙에서 끝 3.3k(대화 뒤 system 칸) 남음, system을 앞으로 모으는 연결이면 100%.
- #161·#163 제보자는 유미 프로바이더(사용자 12-12) — 유미는 '[PM] 모델 (플랫폼)' 이름이라 Gemini 4로 읽혔을 수 있음 → #161 이어붙이기 꺼짐은 '설정 다 끔'일 가능성도. 이제 토글만 따르니 어느 쪽이든 켜짐. 다음 신고의 append.why로 확인.

## [커밋만 · 배포 필요] 12-11 콘솔 CSP 오류 (fix/memory-block-cap)
- 증상: F12에 "Fetch API cannot load raw.githubusercontent.com/…/addons.json?t=… violates the document's Content Security Policy"가 계속 뜸(목록은 허브로 받아져 기능은 정상). 원인: safeGet이 브라우저 fetch로 먼저 직접 받는데 리스 플러그인 창 CSP가 막음 — 브라우저가 찍는 오류라 catch로 못 숨김.
- 고침 data/safeget.js: 페이지 meta CSP(connect-src·default-src)를 읽어 막힌 주소면 직접 받기 건너뜀(cspAllows). 못 읽으면 TypeError로 막힌 사이트를 이번 실행 동안 기억(늦은 응답은 안 셈) → 최악 한 번만 찍힘. 시험 tests/safeget-csp-1211(3).
- 장기기억 애드온 번들에도 safeget이 들어 있어 dist가 바뀜(1.3.21 그대로) → 다음 배포 때 버전 올릴 것.

## [v2.4.21 + 장기기억 1.3.21 배포함 12-11] 홈 '캐시·PDF' 상자 (fix/memory-block-cap)
- 사용자 지시: 캐시·PDF 설정을 빠른 설정처럼 따로 상자로. 홈 위젯 cache(homegrid WIDGET_SIZES·DEFAULT_LAYOUT, 빠른 설정 아래 2×3). 장기기억 애드온이 slot "home.cache"로 채움(src/ui/screens/memory/cacherows.js).
- 줄: 캐시 맞춤 · Gemini 4 이어붙이기 · 내 말 뒤 글 앞으로 · ⚡ 상자 · Gemini 3 PDF · 장기기억 PDF. PDF 두 줄은 빠른 설정 맨 위(home.quick.top)에서 옮김. 값은 장기기억 설정과 같음(설정 화면 줄도 그대로).
- 캐시 맞춤이 꺼져 있으면 맨 위 경고(신고 #156: 시험용으로 끈 채 캐시가 안 된다고 신고). 예전 배치 저장한 사람은 prefs.ui.homeCacheBox로 한 번 빠른 설정 아래에 넣음(상자가 있을 때만).
- 빠른 설정 '아래에 더 있어요' 버튼은 quickset.qsFade로 꺼내 같이 씀.
- #156 결론: 장기기억 블록은 약 2.6k, 캐시 기록 5건 모두 캐시 맞춤 꺼짐(off). 블록 나누기(앞 고정)를 만들어 봤으나 Gemini 캐시 맞춤(appendledger freshText)이 이미 같은 일을 해서 되돌림.
- 확인: npm test 2840 통과, e2e home-grid·home-quickfab 통과. run-smoke(감정 카드 2)·run-home-dice(10)·run-addons-ui(chattheme 받기)는 HEAD에서도 같은 실패(원래 있던 것).

## [v2.4.20 배포함 12-11] 성능 진단 + 표시 훅 부담 줄이기 (fix/memory-block-cap) — 장기기억 dist는 훅 이름표만 바뀜(다음 애드온 배포 때 같이)
- 진단: engine/perfstat.js·data/perf.js(globalThis.__duskPerf). 훅 버스가 처리기별(fn.duskTag) 시간·횟수, 종류별 '전체'를 센다. 80ms 넘으면 콘솔 "[Dusk 성능] 느림"(이름마다 15초 1번). 신고 진단에 diag.perf(이름·횟수·ms만).
- 고침 1: 상자 자리(engine/boxplace boxSpot) — 글이 같으면 자리를 기억(300개, 정규식 바뀌면 비움). 봇·채팅 번호는 1초에 한 번만. 게이지·로어북·캐시·호출 표시가 배치기 하나를 같이 씀(30초마다 봇·모듈 4번 읽던 것 → 1번).
- 고침 3: turninfo inChat — 이 채팅에 없는 기록은 15초 기억(그릴 때마다 채팅 통째 2번 읽던 것).
- 시험 tests/perf-1211.test.js(5). npm test 2840 통과. 장기기억 애드온 번들엔 해당 코드 없음 → 코어만.
- 남은 일: [ ] 실기기에서 diag.perf로 어느 훅이 무거운지 확인 [ ] 스트리밍 중 cacheview pending 자리 계산(글이 매번 달라 기억이 안 먹힘) [ ] 자동 스크롤 1초 폴링(숨김 탭에서도) [ ] 페르소나 동기화가 표시마다 도는 것

## [커밋만 · 애드온 배포 필요] 12-11 기억 블록 상한을 블록 전체에 (fix/memory-block-cap, main 7858d772에서)
- 12-11 추가(같은 브랜치): **비상 사본**(core: engine/storeguard·data/storeguard·main.js) — 장기기억 목록+최근 채팅 12개는 기기 저장소(dusk.guard.v1), 애드온 목록은 리스 공유 저장소(dusk.guard.addons.v1)에 20분마다 사본, 비면 🛟 알림으로 되돌리기(무시 3번이면 안 물음). addons.setIndex는 읽기 실패 시 안 씀. → **본체 릴리스 필요**.
- #152(리스바드) 위키 흐름이 '보조 모델'을 otherAx로 보내 키 없음 실패 → engine/wikimode.js로 submodel. #145 '다음 입력 때 기록'이면 맨 끝 응답을 미분석으로 안 셈(planBackfill holdLast). #153 루네 요약에 인물 위키 켜짐·자동 기록 상태 추가(원인 미확정: 위키 기록 이벤트가 한 번도 없음 → 인물 위키 꺼짐/자동 기록 꺼짐 추정).
- #155 `한 줄 코드` 안 이름에 상태창 링크를 달아 HTML이 글자로 보임 → namecard.linkNames 보호 구간에 추가. 위키 자동 기록이 "변화 없음·이미 반영된 RP"인데 '인물 문서 없음' 실패로 기록·알림 → retrytoast.judgeAutoResult에서 뺌. (같은 신고의 Writer 실패·성인 프로필 검열은 Gemini 거절 — 모델 쪽)
- **v2.4.18 + 장기기억 1.3.19 배포함(12-11).** Cellar 엔진은 v2.2.41 이후 재빌드 안 됨(이번에도 안 함 — 차이가 커서 따로 확인 필요).
- 장기기억 1.3.20(사용자 지시 "비성인칸 성인칸 호출 나누기 · 매턴 3번 이내"): profileseed.ensureProfiles = 기본 성격(runCharacters nsfw:false, maxCalls:1 → 넘친 인물 waiting) + 일반 칸(runAxes에 general — GENERAL_SHAPE: nsfw.axes 8축 + human) + 성인 칸(runNsfw part:'adult' — NSFW_ADULT_SHAPE). 저장은 folder.nsfw[id] 한 객체에 mergeNsfwPart로 합침, '성인 프로필 있음' 판정은 hasAdultNsfw(missingNsfw·adultseed ready·nsfwCard·궁합). 성인 프로필 줄 주입은 sceneHeated(성적 낱말 또는 장면 인물 달아오름 60↑)일 때만, 성적 욕망·이상성향 글은 늘(nsfwSection full:false). 한 호출 인원 = 설정 profileBatch(기본 5, mhome 기록 칸 '인물 프로필 묶음', featurefind 항목 추가 → 이 항목만 본체에 있어 다음 본체 릴리스 때 반영). 매 턴 호출은 addons/memory/index.js onTurn → ensureProfiles(지난 대화 분석 뒤 max:8 고정도 설정으로). 교실 예시 뺌. people-import.js(pot)는 직접 고침(pot-split --check는 이미 어긋나 있음).
- #155 관계 Writer 매 턴 1초 실패(미해결 #133, 늘 1/3): 추정 원인 = activeByMessage가 가리키는 이전 기록이 없거나 완료가 아님 → rollback-missing(모델 호출 전, pending 전이라 turnTry 저장 안 됨). auto-wiki.js: 낡은 표시는 지우고 계속, pending 전 실패도 이전 실패 기록에 turnTry 올림, 기본 분류(model-call)에 내부 단계 이름. 실제 데이터로는 확인 못 함(신고자 진단에 단계 이름이 없었음).
- 사용자 목표(12-11): 한 턴 보조 호출 전체 3번 이하(PDF를 써도 호출이 많아 부담). 남은 일.
- 사용자가 고르지 않은 것(제안만): 인물 나이 확인으로 미성년·나이 미상 인물은 성인 프로필 건너뛰기, 거절이 반복되는 인물은 멈추기.
- 남은 것: #144 aibuild 0.1.14(fix/report-144-aibuild-json) main 미머지·미배포. #138·#140 정보 부족.
- 사용자 제보(아카, 안쨩+유미+소악마): Dusk를 켜면 요청 끝에 6k 토큰 넘는 칸이 붙고, '기억 넣기 토큰'을 200·500으로 낮춰도 안 줄어듦. 원인: 목표·상한은 buildBlock 기억 줄에만 걸리고, 뒤에 붙는 부가 칸(성인 프로필·기본 성격·사람다움·몸·마음 상태·상태/옷차림·마음 충돌·새 기능·임신·버릇·묘사 지침·장르·날씨·달력·종족·장면 계획)은 상한 밖이었다(인물이 6명쯤이면 9~11k자). 진단 '넣음 (약 N 토큰)'도 기억 줄만 셌다.
- 고침: engine/blockcap.js(애드온 전용) capBlock — 상한(capTokens)을 기억 줄+부가 칸 전체에. 넘치면 PART_ORDER 뒤쪽(종족·달력·날씨·장르·지침…)부터 뺌, 남긴 칸은 원래 순서. data/memoryinject compose가 칸마다 id를 달아 모았다가 마지막에 붙임. manifest.tokens = 전체, memTokens·extraTokens·capDropped. 기록 '요청에 기억 블록을 넣었어요'에 토큰·부가칸토큰·상한으로뺀칸. 고급 진단 목록에 부가 칸·상한으로 뺀 칸. 홈 '기억 넣기 토큰' 설명·안내서 memory.html.
- 주의: 기본 상한 8000이라 대부분 그대로지만, 기억 줄이 상한 가까이 차는 큰 채팅은 부가 칸이 빠질 수 있음(예전엔 8000+부가 칸).
- 시험 tests/blockcap.test.js(2). npm test 2808 통과. 코어 dusk_atelier.js 그대로 → 장기기억 애드온 배포만 필요(버전 1.3.18 그대로, 배포 때 1.3.19로).
- 신고 #154(기억 증발 + 애드온 받은 것도 안 받은 걸로, 누렁이+에셋메이드+컵케이크+더스크): 신고에 addons가 빈 목록·설정이 기본값 → 장기기억 키(dusk.mem.v3.*)와 애드온 목록이 같이 사라짐 = 리스 공용 pluginStorage(pluginCustomStorage)가 통째로 비었을 가능성이 큼. Dusk 코드엔 저장소를 비우는 경로 없음(resetAll은 기억 키만). 원인 미확인. 컵케이크 프로바이더(CPM v1.102.30)는 사용자가 제작자 허락을 받아와 확인함:
  · CPM이 공용 pluginStorage에서 남의 키를 지우는 길은 하나 — 서브 플러그인 '데이터도 함께 삭제'(removeWithData → _purgePluginData → _discoverPluginKeys). pluginStorage 쪽은 접두사 검사 없이 **키 이름에 서브 플러그인 이름 조각(U_: 'cpm provider -' 뗀 이름 공백 제거·3자 이상, 이어 붙인 낱말, 7자 이상 끝 낱말)이 들어 있으면** 지운다(CPM 핵심 키만 보호). 이름 조각이 'dusk'면 dusk.mem.v3.*·dusk.addon.* 등 Dusk 키 전부(기억+애드온 목록, #154 증상과 같음). 'memory'면 dusk-memory-*·dusk.episodic-memory.v1.
  · 전체 삭제(cpm_·cpm- 접두사만)·잔류 데이터 검색(cpm_ 접두사만)·설정 자동 복원(CPM 키만)은 Dusk 키를 안 건드림. setDatabase는 modules·enabledModules만 씀.
  · 사용자 조작(삭제 버튼 + 확인) 없이는 안 일어남 → 신고자가 CPM 서브 플러그인을 '데이터도 함께' 지웠는지 확인 필요. CPM 쪽에 알릴 것: pluginStorage도 cpm_ 접두사 키만 지우게.
  · 컵케이크 실제 토큰: CPM은 사용량을 다른 플러그인에 내보내지 않음(IPC는 Cupcake LTM·Mind만 허용). 사용량 기록 cpm_perf_data·cpm_perf_manifest·cpm_perf_chunk_*는 공용 저장소에 있지만 기본 보관 'session'(저장 안 함), 7d/15d/30d/영구로 바꾼 사람만 남음. 토큰 표시 토스트(cpm_show_token_usage)는 화면에만. 후보 대책(미결정): 기기 저장소(getLocalPluginStorage)에 인덱스·최근 폴더 비상 사본 + 인덱스가 사라졌으면 복구 묻기.
- 남은 일: [ ] 장기기억 애드온 배포 [ ] #154 대책 결정 [ ] 실기기에서 상한 낮추면 꼬리 칸 줄어드는지

## [장기기억 1.3.18] 12-11 배치 검사 (fix/drift-guard)
- driftstatic: 표식(chatId) 없는 옛 대화 말을 깊이 블록으로 오인해 옮기지 않게 — data/gemtail chatHeadsOf(chat) → moveDrift chatHeads(첫머리 60자 비교).
- 시뮬 배치 검사(rows.orderBad·rows.lost): 대화 memo 순서가 원래와 같고 원래 글 줄이 요청 어딘가에 남는지. 159개 시나리오 통과(PDF는 순서 검사 제외). tests/cache-pipeline-sim에 19개 시나리오로 회귀. npm test 2804 통과.

## [장기기억 1.3.17] 12-11 깊이 블록 캐시 (fix/depth-static)
- 사용자 제보: 'Depth 고정 주입 블록 [#Additional Information/Rule for]이 #21→#23으로 밀리며 뒤쪽 캐시가 끊김'(프리픽스 14%·캐시 40% 고정).
- data/driftstatic.js(애드온 전용, engine에 export 안 넣음): 대화 사이(마지막 대화 말 앞)의 대화 아닌 칸 — 글이 지난 턴과 같은데 앞 대화 말(anchor)이 바뀌면 moved → 첫 대화 말 앞으로. user·assistant 역할이 첫머리(headKey) 같고 글이 바뀌면 vary → 내 말 앞 tagged('sys'). 깜빡임 DRIFT_FLAP=2. 채팅별 저장(dusk-cache-ledger의 drift). data/gemtail shape에서 shiftVolatile 앞에.
- 시뮬 depthS*/depthV*/depthOn3_4/depthS1_*: 알아본 뒤 G4 100·G3 97~99. 기존 141개 결과 변화 없음. npm test 2802 통과.

## [v2.4.17 + 장기기억 1.3.16] 12-10 루네 점검 캐시 근거 · 전체 점검 (fix/rune-doctor-cache)
- 루네: cacheDiagOf에 verdict(engine/cacheview verdict) 추가 → runedoctorextra가 기록마다 '판정 …'과 업체 쪽(model) 2번 이상이면 한 줄 안내. engine/runedoctor 지침: 판정 model·provider·cold면 actions 금지, 요약에 없는 일반 지식은 sure high 금지. data/runedoctor apply·undo → logEvent('루네 점검'), hub 진단에 rune(되돌리기 목록 최근 6).
- 전체 점검: 캐시 시뮬 141개 — 2턴째부터 아침과 같음(새 깨짐 없음). 새 시나리오 claudeCP*·gptCP(리스 cachePoint 유지 확인, 맞춤 켬/끔 비교: 단순 경우 77 vs 82%(§ 머리말 길이), 앞쪽 바뀌는 글 있으면 켬이 훨씬 좋음). sim 옵션 fitOff. npm test 2787 통과.
- #149(⚡ 박스 끄기 토글)은 1.3.14에 이미 있어 done.

## [장기기억 1.3.15] 12-10 신고 #147 — 캐시 맞춤은 판정 없이 토글만 (fix/report-147-fit)
- 사용자 결정: 모델 판정 코드로 켜고 끄지 않는다. 토글('Gemini 캐시 맞춤', dusk-cache-fit)이 켜져 있으면 모든 모델·모든 채팅에서 첫 요청부터 맞춤. data/gemtail fitNow = fit, 요청 기록 기능 없는 호스트도 맞춤(usable 검사는 권한 묻기·판정에만). memoryinject 하이파 분리도 토글만.
- 원인(#147): Copilot 경유 gemini-4-carbon 채팅에서 6번 모두 moved=false(판정 실패 추정) → 대화 중간 위키 칸(11번째)이 바뀔 때마다 0%. 5·6번째는 앞부분 100% 같은데 0% → Copilot 쪽.
- 모델 판정(st.gemini·st.model)은 이어붙이기(Gemini 4/3)·PDF 선택에만 남음. 기억 주입 시험들은 setFit(false)로 원래 자리를 봄.
- 남은 일(사용자 미결정): 루네 점검이 캐시 기록 판정 근거로만 말하기·적용 기록 남기기. #144 aibuild 0.1.14 미배포.

## [장기기억 1.3.14] 12-10 신고 #146·#148 (fix/report-146-148, 애드온만 · 본체 v2.4.16 그대로)
- #146 건의: 응답 아래 ⚡ 캐시·비용 상자 끄기 — 장기기억 홈 기억 옵션 '응답 아래 ⚡ 캐시·비용 상자'(guidesui cacheBoxRow, 저장값 dusk.ui.cacheBox, 기본 켬). 끄면 data/cacheview onDisplay·fill이 상자를 안 붙이고 깨짐 알림도 안 띄움, 기록(전체 기록·신고 진단)은 남김. '응답 받을 때 에셋 다시 불러옴·마지막 채팅으로 안 내려감'은 재현 정보 없음(답만).
- #148 Vertex 400 'Requests ending with a model turn'(1.3.13부터): 1.3.13이 플러그인 프로바이더 모델 이름(🧁·[PM] 등)도 Gemini로 알아보면서 캐시 맞춤이 새로 켜짐 → 마지막 응답(프리필·이어쓰기) 뒤에 붙은 system 칸을 내 말 앞으로 옮겨 요청이 assistant로 끝남. Dusk 없이는 그 system 칸이 user로 들어가 통과.
  · 고침: data/memoryinject runFit 끝에 endKeep — Gemini 본문 기준(endsModel: 맨 앞 system 빠짐·뒤 system은 user·빈 글 빠짐) 원래 요청은 model로 안 끝났는데 결과가 끝나면 원래 마지막 응답 뒤 글을 user로 끝에 한 번 더(그 턴만 두 번).
  · 시뮬: tools/sim/cache-pipeline.mjs가 턴마다 끝 역할을 검사(rows.endModel), 새 시나리오 cont*(이어쓰기)·preSys*(프리필 뒤 지침). 고치기 전 preSysVar4 매 턴 400 → 0. 시험 tests/cache-pipeline-sim.test.js.
- #147(Copilot api.individual.githubcopilot.com 경유 gemini-4-carbon): 진단상 5·6번째 요청은 앞부분 100% 같은데 캐시 0 → 업체 쪽. 2~4번째는 대화 11번째 system(위키)에서 깨짐(같은 칸 안에서 위키가 늘어남). 안 고침, 기록만. 같은 신고의 '호감도 계산 실패 — Wiki 쓰기가 잠겨 있습니다'(wiki-controller requireStore, 채팅 전환·로딩 중)는 기록만 남는 실패라 그대로.
- 남은 것: #144 aibuild 0.1.14(fix/report-144-aibuild-json, 미배포). npm test 2786 통과.

## [배포함 v2.4.16 + 장기기억 1.3.13] 12-10 루네 점검 + 캐시 맞춤 토글 (fix/report-143-diag, v2.4.16 + 장기기억 1.3.13)
- 사용자 결정: 고치는 범위 = 설정·켜고 끄기(글 내용 X), 입구 = ⚡ 캐시 상자·장기기억 홈·실패 기록·신고 창(분석/제보 선택), 볼 수 있는 최대 범위.
- engine/runedoctor.js(순수: buildSnapshot 번호표 L/R/M·키 가림·예산 26k자 / doctorMessages / parseDoctor·checkAction 허용 동작만 / loreToggle(enabled:false + 키 비우고 extentions.dusk_off에 원래 값) · regexToggle(type 앞 'dusk_off:') / describeAction),
  data/runedoctor.js(본체: 모으기 — getDatabase 허용 키·캐릭터·채팅·요청 기록 칸 구조·generationInfo, 장기기억 통로 globalThis.__duskDoctorExtra / 적용: 새로 읽고 지문 확인 후 씀 / 되돌리기 dusk.rune.doctorUndo 30개),
  data/runedoctorextra.js(장기기억: 기억 상태·캐시 기록 요약·설정 고치기 — 본체 모듈 import 안 함, 허용 목록은 시험으로 본체와 맞춤), ui/screens/runedoctor.js(창), ctx.openRuneDoctor.
- 입구: 신고 창 '루네가 먼저 분석'(정리를 신고 글에 붙임) · 장기기억 홈 도구 '루네 점검' · 실패 기록 카드 '루네에게 묻기'(오류 알림 '이유 보기'가 이 카드로) · ⚡ 상자 이유 답 아래 '루네에게 고쳐 달라기'(data/cacheview openDoctor).
- 캐시 맞춤 토글: 장기기억 홈 기억 옵션 'Gemini 캐시 맞춤'(guidesui cacheFitRow, 저장값 dusk-cache-fit — 고급 도구 스위치와 같음). 루네도 cache.fit로 켜고 끔.
- 시험: tests/runedoctor.test.js 6. 화면 연기 시험은 이 서버에 브라우저가 없어 못 돌림 — 맥에서 확인 필요. 안내서 memory.html '루네 점검'·캐시 맞춤 스위치.

## [커밋만] 12-10 플러그인이 못 읽는 리스 설정 (fix/report-143-diag)
- 리스 getDatabase는 허용 키만 준다(allowedDbKeys: characters·modules·enabledModules·personas·plugins·pluginCustomStorage·temperature·maxContext·maxResponse·penalties·seperateModels·customCSS·guiHTML·selectedPersona 등). aiModel·botPresets(프리셋)·systemRoleReplacement·presetRegex·API 설정은 못 읽음.
- 그래서 2.4.15의 #141 출력량 prefillOk(aiModel)·#132~ endSafe(systemRoleReplacement)는 실제로 동작 안 함 → prefillOk는 채팅 마지막 응답 generationInfo.model(/claude/)로 고침(본체 data/outlen). endSafe는 못 읽어 그대로(캐시 맞춤이 켜지면 Dusk 글이 user라 400은 그쪽에서 막힘).

## [배포함 v2.4.16 + 장기기억 1.3.13] 12-10 '2.4.9 이후 캐시 안 됨' 원인 + #143 · 캐시 신고 진단 (fix/report-143-diag, v2.4.16 + 장기기억 1.3.13로 버전 올려 둠)
- ★ 원인: 2.4.9 fromMsg(응답 generationInfo.model로 Gemini 판정)가 커스텀 API의 'custom-gemini-…'(리스 getGenerationModelString: reverse_proxy → 'custom-'+모델)를 /(^|\/)gemini/로 못 알아보고 gemini=false로 확정 → 캐시 맞춤 꺼짐(요청 기록 권한 없으면 영영, 있으면 새로고침마다 첫 두 턴). 시뮬 custom3h·4h(기록 없음): 고치기 전 41%→10%, 고친 뒤 94~100%. 판정을 이름 어디든(밑줄 vertex_gemini_3_pro·gemma 제외)으로: data/gemtail isGeminiName·GEN4_RE, appendledger isGen4, gempdf isGem3, engine/gemtail readLogs(본체).
- 참고: 타사 '캐시 감시관 안쨩'(BBsouS) 분석 — 캐시 보정(기본 꺼짐)을 켜면 Dusk와 맨 뒤 훅 자리다툼·이중 재배치. 끈 상태는 요청·글을 안 바꿈. 배울 점: generationInfo.maxContext·inputTokens로 리스 최대 컨텍스트 미리 알기(우리는 사후 감지), 조금 바뀌는 큰 글 동결+차이만 꼬리, 깨진 줄 → 로어북 이름.
- #143 원문 회상 임베딩: splitText가 글자 수로 잘라 이모지 반쪽(UTF-16)이 갈라짐 → Voyage 400 반복. 반쪽 사이 피함(rawrecall) + 보내기 전 정리(engine/embed buildRequest wellFormed, data/embed 옛 본체 대비).
- '2.4.9 이후 캐시 안 됨' 신고: 진단 기록을 모아 보니 2.3.x부터 대부분 0%, 가끔 74~89%(#64·#124는 번갈아 0% — OpenRouter 제공자 바뀜 의심). 신고에 깨진 자리가 없어 원인 불명 → 신고 진단에 최근 캐시 기록 6개 구조 요약(data/cacheview cacheDiagOf → globalThis.__duskCacheDiag → 본체 hub diagnostics의 cache): 모델·입력·캐시·간격·이어붙이기·PDF·깨진 칸(구간 이름·줄·종류 dusk/wiki/tag/system:/text·숫자만 바뀜)·바뀐 칸 목록·연결(host·provider·session_id). 대화 글 없음.
- 리스 확인: 플러그인 beforeRequest는 요청 재시도 때 바뀐 요청을 다시 받는다(request.ts), 메시지에 memo=chatId.
- 다음: 새 캐시 신고가 오면 diag.cache를 먼저 볼 것.

## [배포함 v2.4.15 + 장기기억 1.3.12] 12-10 안 고친 신고 정리 (fix/bughunt-1210)
- #141(2.4.14 회귀 추정)·#132·#134·#135 Gemini 400 '마지막이 assistant/model turn':
  · 출력량 다짐: 2.4.14에서 내 말 앞으로 옮기자 프리필 토글 프리셋+Gemini가 assistant로 끝남(예전엔 다짐이 끝에 붙어 우연히 통과) → 메인 모델이 프리필 못 받으면(리스 prefillsupported 기준: aiModel이 claude로 시작 안 함) 예전처럼 끝에(data/outlen prefillOk).
  · 리스 '시스템 역할 바꾸기'(systemRoleReplacement)=assistant면 내 말 뒤 기억 블록(system)이 assistant로 바뀌어 요청이 assistant로 끝남 → 그 설정이면 내 말 뒤 system 칸을 user로(memoryinject endSafe, 맨 뒤 훅·캐시 맞춤 결과에). 원인 확정은 못 함(신고자 설정 모름).
  · Dusk 프로바이더 Gemini 본문(engine/provider/build.js)은 끝이 model이어도 그대로 보냄 — 안 고침.
- #133 장기기억 PDF를 보조 모델이 버리면('No PDF … attached' 답) 기록 실패 → 그런 답이면 PDF 없이 한 번 더(data/pot/llm-client NO_PDF_RE).
- #136 '가춘운 어머니' 같은 관계 이름을 토큰 하나 같다고 그 사람과 합침(유저 기억이 어머니 칸에) → 관계 낱말이면 안 합침(memorylines canonName RELATION). 성격 만들기 오류는 429 할당량(사용자 키)·출력 계약(2.4.10에서 고침).
- 남김: #118(2.4.5 캐시 — 이후 고친 것으로 해결됐을 가능성), #131(PDF·유미, 신고자 확인 대기), #137·#139 건의, #138(위젯 끌기·관계도 점 클릭 — 캐릭터 스크립트 백그라운드 임베딩을 건드린 뒤, 재현 정보 부족), #140(상태창이 본문에 안 보임 — 화면 맨 위 방식으로 뜨고 있음, 설정·환경 확인 필요).
- npm test 2770 통과.

## [배포함 v2.4.15 + 1.3.12] 12-10 버그 찾기 (fix/bughunt-1210)
- ★ 1.3.11에서 낸 버그: 기록 고치기 addEl 줄에 넣은 줄 주석이 식 뒷부분을 삼켜 다음 줄 function catPage가 식이 됨 → '칸별로 보기'에서 catPage is not defined(화면 멈춤). 고침. 장기기억 1.3.12로 바로 배포 필요.
- 호감도 HUD 'AI로 디자인 바꾸기 → 적용'이 아무 일도 안 함(designBox에서 affCard 안의 tryDo를 부름, ReferenceError) → designBox에 tryDo(본체 ui/screens/devaff.js → 본체 2.4.15).
- memoryturn personaOf의 없는 이름 wiki → rt?.wiki(부르는 곳 없어 영향 없음).
- 재발 방지: tests/undeclared.test.js(acorn+eslint-scope로 src·addons의 선언 안 된 이름 찾기, 줄 주석이 식을 삼키는 실수도 잡힘).
- 기록만: 하이파 V3 연관·랜덤 분리가 첫 턴(모델 판정 전) 분리 없이 나가 요약 블록 통째를 '바뀌는 글'로 배워 메모 칸으로 옮김(캐시는 100%, 중요·최근 요약도 시스템 자리를 떠남). 성인 프로필·게이지 기록기는 기록 고치기 잠금을 안 봄.
- 시뮬에 하이파 V3 시나리오 추가. npm test 2766 통과.

## [배포함 v2.4.14 + 장기기억 1.3.11] 12-10 다른 버그 — 기록 고치기가 인물 위키를 깨뜨림 (fix/cache-recheck, 미배포 · 장기기억만)
- 2.4.12(장기기억 1.3.9)부터: 기록 고치기(editall)가 인물 위키 문서·프로필(wiki.*)을 고치거나 잠그면 lock·edited_ms를 붙였는데, 리수폿 위키 규칙(normalizeWikiDocument)은 모르는 항목을 거부 → 그 채팅 위키 전체를 읽지 못함(potstorage → wiki-store readScope 실패, 자동 위키 수정 실패, 회귀 때 위키 빠짐).
- 고침: wiki.*는 잠금·시각을 붙이지 않고, 고친 뒤 normalizeWikiScope로 검사해 틀리면 저장 안 함, 시스템 칸(id·type·createdAt·updatedAt·version·provenance) 읽기 전용, 새 줄·잠금 버튼 숨김. 복구: potstorage가 위키를 읽을 때·회귀가 위키를 옮길 때 lock·edited_ms를 뗌.
- 보고만(안 고침): 기록 고치기의 '잠그면 자동 기록이 안 덮음'을 성인 프로필(nsfw)·게이지 기록기는 확인하지 않음 → 같은 값이 이야기에서 다시 나오면 덮임.
- 화면 연기 시험(e2e)은 이 서버에 Playwright·Chromium이 없어 못 돌림(/opt/npm-tools 고정 경로).
- npm test 2765 통과.

## [배포함 v2.4.14 + 1.3.11] 12-10 캐시 7차 (fix/cache-recheck, 미배포 · 본체+장기기억)
- 사용자 결정 변경: 감싸개 프리셋 '내 말 뒤 바뀌는 글 앞으로'(inject.liftPost)는 설정, 기본 꺼짐. 꺼진 채 그 경우면 알림: ⚡ 캐시 상자 문구(engine/cacheview cacheNote) + 기록 한 번(채팅별, 'Gemini 캐시'). appendLedger가 postStuck(토큰 어림)을 돌려줌.
- 테스트에 없던 경우 찾음: 이미 보낸 응답에서 사용자가 문장을 지우면 '보낸 글 유지'(keepSent)가 '지우기만 한 모양'으로 보고 지난번 글로 되돌려 지운 문장이 계속 모델에 갔다(12-01부터, Gemini 캐시 맞춤 채팅) → 채팅 원문(data)이 바뀐 메시지는 보낸 글 기록에서 빼고 되돌리지 않음(data/gemtail rawSig). 봇 정규식은 보낼 때만 바꾸므로 그대로 유지.
- 새로 돌린 경우(문제 없음/설계상): 그룹 채팅(처음 한 번), 하이파 요약(처음 늘 때 한 번), Gemini↔Claude 전환, 스와이프, 자른 뒤 옛 메시지 지우기.
- 남은 생각만: 두 기기에서 같은 채팅을 번갈아 쓰면 기기마다 장부·경계가 달라 바꿀 때 한 번 깨질 수 있음(시뮬 못 함).
- npm test 2762 통과, 시나리오 121개. 배포 시 본체 v2.4.14 + 장기기억 1.3.11.

## [배포함 v2.4.14 + 1.3.11] 12-10 캐시 6차 — 감싸개 프리셋 내 말 뒤 바뀌는 글 올리기(기본 켬) (fix/cache-recheck, 미배포 · 본체+장기기억)
- 사용자 결정: 기본 켬. Gemini 4 + 감싸개 프리셋 + 내 말 뒤 매 턴 바뀌는 큰 user 칸(토큰 어림 1,500↑) → 그 칸을 Dusk 블럭 바로 뒤(내 말 앞)로 올림(appendLedger liftPost). 설정 inject.liftPost(장기기억 홈 옵션 'Gemini 4: 내 말 뒤 바뀌는 글 앞으로'). 시뮬 wrapBigVar4 매 턴 0% → 99~100%, 약 29턴마다 한 번 새로 시작(CELL_MAX).
- 같이 찾음: ① 본체 출력량 다짐이 끝의 프리필(assistant) 뒤에 붙었다(프리필이 마지막이 아님·캐시 맞춤 막힘) → 진짜 내 말(memo 있는 user) 바로 앞에(engine/outlen.js, 본체) ② 이어쓰기처럼 고정 지침을 옮기면 끝이 assistant가 되는 턴에 옮기기를 통째로 취소해 두 번 깨짐(예전부터, 출력량 버그가 가림) → 옮긴 건 두고 assistant 뒤 지침만 끝에 한 번 더.
- npm test 2754 통과, 시나리오 110개. 배포 시 본체 v2.4.14 + 장기기억 1.3.11(4~6차).

## [배포함 v2.4.14 + 1.3.11] 12-10 캐시 재검증 5차 (fix/cache-recheck, 미배포 · 장기기억만, 4차와 같은 브랜치)
- 시뮬에 Gemini 4 규칙(직전 요청 갈라진 뒤가 약 2,050토큰 넘으면 캐시 0)과 감싸개 프리셋(<Past conversations>…<Current Input>) 추가, 시나리오 80여 개.
- 찾아 고침: 내 말 뒤에 매 턴 바뀌는 큰 user 칸(깊이 0 상태 로어북 등)이 있으면 Gemini 4가 매 턴 0% → 그 칸을 다음 턴 그 말 바로 뒤에 보낸 그대로 다시 넣음(appendledger keepPost, L.post·postSig 저장, keepCells와 같은 20만 자 한도 → 약 28턴마다 한 번 새로 시작). 토큰 어림 1,500 미만·매 턴 같음·감싸개 프리셋(내 말이 다음 턴에 기록 안으로 옮겨짐)에선 안 함(복사본만 쌓여서).
- 확인만: 업데이트 직후 예전 '보낸 글 유지'가 정리 전 글을 다시 쓰지만 매 턴 같아 캐시엔 이득.
- 남은 한계(사용자 판단): 감싸개 프리셋 + 내 말 뒤 매 턴 바뀌는 큰 글 → Gemini 4 매 턴 0%. 고치려면 그 글을 내 말 앞으로 옮겨야 함(지시 순서 바뀜).
- npm test 2748 통과. 실기기 미확인. 배포 시 장기기억 1.3.11(4차+5차).

## [배포함 v2.4.14 + 1.3.11] 12-10 캐시 재검증 4차 (fix/cache-recheck, 미배포 · 장기기억만)
- 시뮬 시나리오 64개로 늘림(재시도·프리필·두 채팅·대화를 system으로·memo 없음·위키 빠진 턴·기억 끔/켬·창 밀기+새로고침·많이 지우기·잘못 저장된 바뀌는 글).
- 찾아 고침: ① 위키 훅이 건너뛰는 턴(리수폿 중지·설정 변경 감지 등 12곳)엔 글 trim을 안 해 글 끝 공백이 턴마다 달라 대화 전체가 깨지고, 1,500자 미만 프리셋 칸은 '바뀌는 글'로 저장돼 영영 끝으로 옮겨짐 → 장기기억 훅 입구에서 늘 trim(`trimAll`) + 작은 글도 20요청 안 바뀌면 식은 턴에 제자리(volatile relax, 키 로어북은 제외) ② 실패 뒤 다시 불린 요청: 첫 이어붙이기 블럭(LEDGER_HEAD)을 못 알아봐 두 번 들어감(isBlock 머리말) · 줄거리 블록이 두 번/안 들어감(지난 것 빼고, 옛 대화가 이미 빠졌으면 넣음) ③ 60분 쉬고 장부를 새로 만들 때 옮긴 지침 기록까지 버려 3턴 뒤 한 번 더 깨짐 → 이어받음.
- npm test 2738 통과. 실기기 미확인. 배포 시 장기기억 1.3.11.

## [배포함 v2.4.13 + 장기기억 1.3.10] 12-10 캐시 재검증 3차 — 파이프라인 시뮬 (fix/cut-learned-limit, 미배포 · 장기기억만)
- `tools/sim/cache-pipeline.mjs`: 장기기억 훅 전체(위키·기억 블록·30% 자르기·줄거리·캐시 맞춤·맨 뒤 훅·요청 기록)를 실제 코드로 여러 턴. 시나리오 50여 개(새로고침·쉼·리롤·같은 말·지우기·고치기·로어북 앞/깊이/깊이0·프리셋 뒤 지침·토글·시각 매크로·선택지 지우는 정규식·모델 전환·플러그인 이름·리스 최대 컨텍스트·조합). `tests/cache-pipeline-sim.test.js`가 14개를 회귀 시험으로 돌림(뮤테이션으로 옛 버그 3개 잡는 것 확인).
- 찾아 고침: ① 이어붙이기 '고정 지침 대화 앞으로'가 가끔 바뀌는 지침에서 바뀔 때마다 두 번 통째로 깸 → 3턴 연속 같을 때만 옮기고 옮긴 지침이 2번 바뀌면 그 채팅은 더 안 옮김(appendledger STATIC_RUN·STATIC_FLAP, 예전 장부는 옮긴 것으로 이어받음) ② 1차에 넣은 배울 한도 최소 8천이 작은 최대 컨텍스트(리스가 매 턴 밀어 자름)에서 캐시를 매 턴 죽임 → 2천으로 되돌림(오탐은 표본 확인이 막음) ③ 장부 새로 시작(COLD_RESET_MS) 10분 → 60분(relax·위키 제자리도 같은 기준).
- 남은 깨짐(설계상): 30% 자르기가 경계를 옮기는 턴, 고정 지침을 처음 옮기는 턴(채팅당 한 번, 저장됨), 사용자가 바꾼 것(토글·출력량 끔·옛 메시지 고침/지움). PDF 모드는 통째 PDF라 원래 캐시를 포기(사용자 결정, 소스 주석).
- npm test 2728 통과. 실기기 미확인. 배포 시 장기기억 1.3.10.

## [커밋만] 12-10 '[System · Dusk]가 캐시를 깬다' 추가 조사 (fix/cut-learned-limit, 미배포 · 장기기억만)
- 시뮬 `tools/sim/cache-turns.mjs`(실제 data/gemtail로 여러 턴, system 모으는 연결 흉내 hoist)로 찾음:
  1) Gemini 2.5 등 이어붙이기 아닌 모드 + system 모으는 연결: 위키가 5턴 같으면 제자리(system 칸)로 돌아가 시스템 프롬프트에 붙고, 위키가 바뀌는 턴에 다시 빠져 대화 전체가 깨짐(23%). → 위키 제자리는 위키가 대화보다 앞일 때만(data/gemtail `wikiBeforeChat`).
  2) 줄거리 블록(30% 자르기)은 시스템 프롬프트 바로 뒤 system 칸이라 글이 바뀌면 통째로 깨짐. 세션 안에선 고정이지만 새로고침 뒤 장면 요약(기록 고치기·정리)이 바뀌었으면 달라졌다 → 경계와 함께 줄거리 글도 저장(`dusk-trim-held`의 s, 최근 채팅부터 20만 자).
  3) 기억 본문이 빈 턴엔 블록이 "[Sexual profile…"·"[Scene plan…"으로 시작해 Dusk 글로 못 알아봄(user 칸으로 안 옮김·요청 기록에서 메인 요청 못 찾음) → 머리줄 `[Dusk Memory — scene notes]`. (바뀌는 글 학습이 한 턴 뒤 잡아 줘서 영향은 작았음)
- 정상 동작인데 오해되는 것: 이어붙이기가 아닌 모드에선 [System · Dusk] 칸(위키 §1·옮긴 로어 §2·주사위·이야기 시간·기억 §3)이 매 턴 마지막 말 앞뒤에 새로 들어가고 다음 턴엔 빠진다 → 캐시 상자 '여기서 깨짐'이 늘 그 칸을 가리킨다(캐시 끝선). 비율이 낮지 않으면 정상. 그 칸들은 매 턴 정가.
- 남은 판단(사용자): 이어붙이기(지난 턴 Dusk 글을 그 자리에 얼림)를 Gemini 2.5에도 켤지 — 시뮬 14턴째 80% → 93%. 10분 쉬면 장부를 새로 시작하는 것(COLD_RESET_MS)도 캐시가 아직 살아 있으면 통째로 깸(시뮬 36%).
- npm test 2710 통과. 실기기 미확인.

## [커밋만] 12-10 '캐시가 아예 안 됨' 신고 — 30% 자르기 한도 오탐 외 (fix/cut-learned-limit, 미배포 · 장기기억만, 코어 그대로)
- 원인(#138 진단 '한도 3,184'): 리스 최대 컨텍스트 잘림 감지(historytrim.firstInRequest)가 요청에서 응답 앞부분이 바뀌는 프리셋(요청 정규식으로 상태창 제거 등)에서 '있음/없음'이 섞여 이분 탐색이 엉뚱한 자리를 골랐다 → 리스는 안 잘랐는데 그만큼을 한도로 배워 2~3턴마다 잘라 매번 캐시가 처음부터, 대화도 몇 턴만 남음. 경계 뒤 첫 글이 응답이면 매 턴 다시 배워 한도가 계속 줄었다.
- 고침: 앞·가운데·끝 조각(채팅 안에서 유일한 것만)으로 있음 판정 + 고른 자리 표본 확인(뒤 85%↑ 있음, 앞 10%↓) · 8천 토큰보다 작은 한도는 배우지 않음(LEARN_MIN) · 자른 경계를 채팅별로 저장(`dusk-trim-held`, 새로고침·포켓리스 재시작 뒤 경계가 옮겨져 깨지던 것; 배운 한도는 저장 안 함) · 줄거리 블록 자리도 가운데·끝 조각으로 찾음(못 찾으면 매 턴 끝으로 옮겨 다녔다) · trimCovered 본문 글 빼기가 걸러 낸 번호로 끝쪽 지킴을 봐서 지켜야 할 응답을 빈 글로 보내던 문제 · [Dusk.memory]가 대화보다 앞이면 기록에 한 번 알림(매 턴 캐시 0).
- 시험: cutuntil·story-index·historytrim·memoryinject(새로고침 경계) 추가, npm test 2709 통과. 실기기 미확인. 배포하려면 장기기억 1.3.10으로 버전 올림 필요.
- 안 고친 위험(보고만): 기록 실패로 정리 위치가 멈추면 30% 자르기가 못 움직여 리스 최대 컨텍스트 잘림이 매 턴 앞을 바꿈 · Gemini 외 모델은 캐시 맞춤이 꺼져 끝의 기억 블록이 system 칸 그대로(system을 맨 앞으로 모으는 연결이면 매 턴 깨짐) · 이어붙이기 장부 9만 자마다 새로 시작 · 옛 메시지를 지우면 경계(번호)가 한 번 옮겨짐.

## [배포함] 12-10 v2.4.11 + 장기기억 1.3.8 + 기억카드 0.1.18 릴리스 (fix/cache-stability)
- 캐시 깨짐(사용자 신고: 2.4.10부터 프리픽스 13% 고정): 출력량 끝 다짐을 system 칸으로 넣어, system 글을 맨 앞 systemInstruction으로 모으는 Gemini 연결에서 매 턴 바뀌는 글자 수 피드백이 시스템 프롬프트 끝에 붙었다 → user 칸으로 바꿈(outlen.js isRealUser·isOurs). 30% 자르기와는 무관. 실기기 캐시 회복은 미확인.
- 기록 속도(5e73448a): 인물별 호출 3개씩 동시, 게이지 호출을 분석과 동시. 비용 그대로.
- e2e run-recorder-ui는 2.4.10에서도 같은 자리(‘에서 더 보기’ 안 보임)에서 실패 — 옛 시험, 고칠 것.

## [배포함] 12-10 v2.4.10 + 장기기억 1.3.7 릴리스 (fix/cache-stability)
- 출력량 강화, 대화 지우기 되돌리기(게이지·몸·위키), 인물 프로필 출력 계약 오류. main HandOff 표 갱신.

## [커밋만] 12-10 출력량 강화 · 인물 프로필 '출력 계약' 오류 (fix/cache-stability, v2.4.10에 배포)
- 출력량(src/engine/outlen.js): 맨 앞 지침(그대로, 캐시 안전)에 문단 수 어림·'다른 길이 지시보다 우선' 추가. 마지막 내 말 바로 앞에 `[Dusk · output length]` 다짐 칸(§3 자리) + 직전 응답 본문 글자 수가 범위를 10% 넘게 벗어나면 실제 글자 수 피드백. 설정 창에 리스 응답 최대 토큰이 글자 수보다 작으면 경고.
- 인물 프로필(src/data/pot/people-import.js `peopleImportNormalizeProfile`): 검사 전에 모양을 고친다 — person 감싸개 다른 이름/없음, schema_version·request_ref, 빠진 칸(빈 값·성적 칸은 미확인·축은 50), 남는 칸 버림, 목록 중복·초과 정리, 제공 안 한 근거 뺌. 그래도 실패하면 이유를 오류에 붙임.
- 테스트: outlen 4, people-profile-normalize 2. npm test 2695 통과. 실기기 미확인. 배포 필요(본체 + 장기기억).

## [커밋만] 12-09 대화를 지우면 게이지·몸 상태·위키도 되돌리기 (fix/cache-stability, v2.4.10에 배포)
- 직접 만든 게이지: `gauge.revertGauge` — reconcile에서 사라진 응답의 auto 묶음을 최근 것부터 되돌림(지금 값 = 그 변화 결과일 때만).
- 몸과 마음 엔진: `engine/bodysnap.js` — applyNsfwTurn 직전 folder.life·nsfw·drive를 응답(cursor) 표시와 함께 저장(최근 8개, `bodySnaps`). 끝쪽 응답이 지워졌거나 리롤이면 가장 먼저 사라진 응답 직전으로. 중간만 지운 경우는 그대로.
- 인물 위키: `auto-wiki.wikiRollbackTargets` — 같은 자리만이 아니라 이 자리부터 뒤의 사라진 응답 기록을 뒤에서부터 모두 되돌림(홀수 개 삭제로 자리 엇갈림 포함).
- 아직 안 됨: 월경 시작·유산 같은 주기 사건(cyclesync, 위키에 직접 씀)은 지운 응답에서 생겨도 그대로. 장기기억 1.3.7·본체 끝자리로 배포 필요.
- tests/delete-revert.test.js(4). 실기기 미확인.

## [배포함] 12-09 v2.4.9 + 장기기억 1.3.6 릴리스 (fix/cache-stability)
- 담긴 것: 캐시 깨진 줄 표시·직전 턴 비교, 프리셋 토글 relax, 같은 말·리롤·지운 대화 장부 수정, Gemini 3 이어붙이기(PDF 턴 제외, cells=false), wikiStay 식은 턴에만, 옛 대화 30% 자르기(아래).
- 배포 전 e2e 63/73 확인: v2.4.8과 실패 개수 같음(run-popup은 v2.4.8에서도 같은 시간 초과). 안내서 memory.html·memory-start.html 고침.
- 남은 일: [ ] 실기기에서 ⚡ '✂ 여기서 깨졌어요'·토글·한도 도달 확인 [ ] 아카 글(요청 시)

## [커밋만] 12-09 옛 대화 빼기 → '옛 대화 30% 자르기' (사용자 결정, fix/cache-stability, 미배포)
- 없앤 것: 남길 최근 턴(trimKeep)·캐시가 식었을 때만 빼기(trimCold·trimColdMin·trimCap)·묶음 빼기·riseUntil·stickyUntil·process 단계 기계(이미 꺼져 있던 것). 설정 화면 줄·기능 찾기 항목도.
- 새 규칙(`engine/historytrim.cutUntil`): 대화 기록 토큰이 한도(`inject.trimLimit`, 기본 12만, 최소 8천)를 넘으면 최근 30%(CUT_KEEP) 안쪽 내 말 앞에서 자르고, 다시 넘을 때까지 경계(heldUntil, 메모리) 유지. 장기기억이 정리한 곳(coveredAt)까지만, 정리가 늦어 한도의 35%(MIN_GAIN)만큼 못 자르면 기다림. 최근 2턴은 늘 남김.
- 리스가 최대 컨텍스트로 먼저 자르면(`firstInRequest`: 남긴 첫 대화가 요청에 없음) 리스가 보낸 대화 기록×0.95를 그 채팅 한도로(learnedLim).
- 유지: 스위치 `inject.trimOld`(이름 '옛 대화 30% 자르기', 기본 켜짐) · 자른 자리 줄거리(`trimStory`, 이름 '자른 자리에 줄거리 남기기') · 요청 맞추기 trimCovered.
- 근거 시뮬(Gemini 3, 한도 12만·15만·25만, 170~340턴): 리스처럼 매 턴 조금씩 자를 때 대비 비용 90%→26~21 · 70%→19~15 · 30%→15~12 · 10%→13~10. 실제 코드 시뮬(80턴, 한도 2만): 경계 3번만 이동, 그 사이 83→94%.
- tests: cutuntil(새), memoryinject(30% 자르기), trimcold·cache-sim에서 stickyUntil 시험 뺌, rise-until 삭제. e2e run-mem-trim 새 화면으로, run-featurefind 통과.
- e2e 전체(73개): 실패 20개 파일 모두 v2.4.8에서도 같은 개수로 실패(새 실패 없음) — 이번 변경 전에 돌린 것. run-mem-trim·run-featurefind는 변경 뒤 다시 통과.
- 남은 일: [ ] 실기기에서 한도 도달·자르기 확인 [ ] 아카 글·패치 노트에 설정 바뀜 안내(남길 턴 설정이 사라짐)

## [커밋만] 12-09 캐시 전체 점검 2 (fix/cache-stability, 미배포·버전 그대로)
- 시뮬레이션(실제 훅 + createGemTail, 프리셋 8천·응답 1.2천·기억 20줄 중 1줄 바뀜): 턴별 앞부분 %로 확인.
- ① Gemini 4 이어붙이기: 같은 말 두 번("계속")이면 글 내용 키(byText alias)가 있는 옛 말 기록을 새 말로 옮겨 16턴부터 매 턴 20% → 이번 요청에 없는 옛 키만, 기록 없는 말로만.
- ② 이어붙이기 리롤: 방금 보낸 요청과 비교해 매 턴 바뀌는 로어북 칸이 '고정 지침'으로 대화 앞에 옮겨짐(그 턴·다음 턴 30%) → statics·after 비교는 턴 시작 때 찍은 `L.turn` 기준(저장도 함).
- ③ Gemini 3 wikiStay: 5턴 같으면 제자리로 되돌리는 턴에 통째로 깨짐(25%) → 캐시가 식은 턴(cold)에만 되돌리고 그 뒤 계속 제자리.
- ④ Gemini 3 프리셋 토글: volatile이 한 번 바뀐 system 글을 영구 기억 → 토글 한 번에 매 턴 프리셋 통째를 끝으로(봇별 저장이라 되돌려도 계속, 51~68%) → 대화 앞 1,500자↑ 글은 3요청 안 두 번 바뀌어야 기억, 8요청 안 바뀐 큰 글은 cold 턴에 relax로 잊음(저장분에서도 뺌). **실사용자 저장소에 이미 잘못 기억된 프리셋이 있을 수 있음 — 10분 쉰 뒤 첫 턴에 풀림.**
- ⑤ 사용자 결정: **Gemini 3도 이어붙이기**(appendModel = isGen4 || isGem3). PDF 모드로 보낼 턴(pdf 켬·pdfBlocked 아님·플러그인 아님)은 뺌 → PDF 쪽 수 그대로. PDF가 막혀 글로 보내는 채팅은 이어붙이기.
- 결과(시뮬): G3·G4 모두 75→96%, 리롤 100%, 로어북 토글 무영향, 프리셋 토글은 그 턴만 15% → 다음 턴 93%.
- tests: appendledger(같은 말·리롤), cache-sim(G3 깨짐 0·G3 이어붙이기/PDF), gemtail(wikiStay move), volatile(프리셋 토글·relax).
- 남은 일: [ ] 실제 모델로 G3 이어붙이기 캐시 확인 [ ] PDF 고정 묶음(프리셋·옛 대화 10턴 묶음을 같은 PDF로) 캐시 실험 — Gemini가 PDF 첨부를 캐시하는지 실측 필요.

## [커밋만] 12-09 캐시 깨진 줄 바로 보기 · 직전 턴 비교 · plugin:// 기록 (fix/cache-stability, 미배포)
- WIP(gen4tail 판정·프로바이더 안내) 시험 통과 확인.
- `engine/cachebreak.js`: breakMap(직전·이번 parseRequest) → 칸별 상태(같음·여기서 깨짐·바뀜·새로·빠짐·같음(캐시 밖)), 깨진 칸 안의 같은 앞부분까지 '이어지는 선'에 셈, 깨진 줄(줄 번호·글자 자리·앞 2줄·뒤 2줄, 이전/이번 바뀐 글자 표시). breakHtml(인라인 스타일) — ⚡ 상자 '상세 정보' 맨 위와 고급 → 캐시 진단 각 줄에. gemtail read가 out.brk로 넘김(기억에만, 저장 안 함). 목업 확인: docs/mockups/cache-break.html.
- `engine/gemtail.normLog`: 리스바드 `plugin://<이름>` 기록(requestBody·inputTokens·cachedTokens)을 일반 기록 모양으로. 원본 리스·포켓리스는 아직 확인 못 함.
- tests/cachebreak(3). 전체 npm test 통과.

## [진행 · 맥으로 옮김] 12-09 fix/cache-stability 이어서 할 일
- 마지막 커밋(WIP)의 ⚡ 상자 Gemini 4 남은 끝부분 판정(engine/cacheview gen4Rest·GEN4_SLACK, reqdiff restRatio)·프로바이더 안내(UNREAD_WHY.plugin, gemtail viaPlugin)는 **시험·빌드 아직 안 돌림** → 먼저 `npm test`, 관련: tests/cacheview.test.js 끝.
- 다음 할 일: RisuBard는 플러그인 프로바이더 요청을 `plugin://<이름>` 요청 기록으로 남김(inputTokens·cachedTokens·requestBody 칸, 유미·컵케이크가 usage.cachedTokens를 돌려줌) → readLogs가 이 칸을 읽게. 원본 리스·포켓리스는 남는지 확인 필요.
- 새 신고: #132 #134 #135 400 '마지막이 assistant/model turn'(#134·#135는 보야지 임베딩 켤 때, 포켓리스·소악마 프롬) · #133 장기기억 PDF인데 보조 모델이 PDF를 버림('No PDF file … attached' 응답 → 글로 다시) · #136 유저 어머니 칸에 유저 기억 · #137 기억 대화 건의.
- 배포 전 버전: 본체 v2.4.9 · 장기기억 1.3.6.

## [커밋만] 12-09 캐시 불안정 점검 (fix/cache-stability ← main v2.4.8, 미배포·버전 그대로)
- ① 캐시 맞춤이 요청 기록으로 Gemini를 확인해야만 켜짐 → 플러그인 프로바이더(유미·컵케이크)는 영영 원래 순서, 새 채팅·새로고침 직후 턴도 원래 순서 → data/gemtail `fromMsg`: 응답 메시지 generationInfo.model로 바로 판정(매 턴 다시, 프로바이더 안 모델 바꿈도 따라감). 플러그인 채팅(viaPlugin)은 요청 기록(보조 호출) 판정이 덮지 않음.
- ② 캐시 3턴 연속 5% 미만 → 15턴 원래 순서로 되돌렸다 다시 옮김(전환마다 통째로 깨짐, 12-01 사용자 결정이었음) → 되돌리지 않고 기록만(lowRuns). 사용자 확인 필요.
- ③ turninfo의 moveVolatileAfterUser·하이파 분리(cachelayout)와 장기기억 캐시 맞춤의 앞뒤가 정해지지 않음(lasthook·turninfo 둘 다 맨 뒤로 다시 붙음) + 모델 이름을 아는지에 따라 켜졌다 꺼짐 → 장기기억이 있으면(globalThis.__duskFitOwner) turninfo는 순서를 안 바꾸고, 하이파 분리는 memoryinject runFit에서 캐시 맞춤 바로 앞에(geminiFor).
- ④ Gemini 4 이어붙이기(#118·#120): 대화 감싸개(</Past conversations>) 뒤의 칸을 keepCells가 감싸개 태그에서 멈춰 못 담고, 스스로 닫힌 큰 블록(<Rules>…</Rules>)은 parts가 무조건 제외 → 직전 요청의 갈라진 뒤 부분이 수천~만 토큰(Gemini 4가 봐주는 끝 ~2,050토큰 초과). 고침(engine/appendledger): selfWrapped 블록도 고정 지침 후보, 지난 턴과 달라진 대화 뒤 user 칸(L.after 비교, 첫 턴 제외)은 Dusk 블럭 바로 뒤로 올려 keepCells가 담음, 다시 넣을 때 이번 턴 앞으로 옮긴 글(movedTexts)은 뺌. 시험: appendledger 끝(옛 코드 1,522자 남음 → 200자 미만), cache-sim 통과.
- ⑤ cachelayout을 runFit 안에서 부를 땐 splitOnly(하이파 분리만, 예전 append는 캐시 맞춤과 겹쳐 끔).
- 사용자 확인: ② 되돌리기 없애기 OK(12-09).
- 그대로 둔 것(설계상 한 번씩 깨짐): 옛 대화 빼기 경계 이동(10턴 묶음), wikiStay 전환(5턴 같으면 제자리), Gemini 3 PDF 모드(캐시 낮은 게 정상), Gemini 4 이어붙이기의 대화 감싸개 닫는 칸(#118·#120), 공정 지침·출력 길이·시간 안내는 설정을 바꿀 때만.

## [완료] 12-08 신고 #124·#130·#131 + 캐시 깨짐 (v2.4.8 · 장기기억 1.3.5, fix/report-124-memscope ← feat/persona-fit)
- 레이아웃 안내 캐시 깨짐: `[Dusk · layout]`가 맨 앞 system 묶음 뒤 칸이라 판정 전 턴(없음)→판정 뒤(생김)·새로고침(everMoved 메모리뿐)에서 앞부분이 바뀜 → engine/gemtail `addLayout`이 옮긴 Dusk 글(isTail) 첫 칸 끝에 붙임, 예전 맨 앞 칸은 지움, untail이 떼어 냄. tests/cache-break-1207 끝.
- PDF 다른 봇 대화 끼어듦(#131, 4명+, PDF 켠 사람만, [PM] 유미 Vertex): 리스가 aiModel을 안 줘 routeOf().plugin이 늘 거짓 → 플러그인 프로바이더에도 통째 PDF, 그 요청은 요청 기록에 없어 안 실림 판정도 안 돎. 유미가 예전 PDF를 재사용하는지는 추정(코드 못 봄). 고침(data/gemtail): pdfDecide가 모델 모르면 글(예전 '모르면 기본 PDF' 사용자 결정 뒤집음 — 보고함), `pdfUnseen`: 다음 턴에 pdfPool 기록에서 지난 PDF 턴(pdfNeedle)을 못 찾으면 그 채팅 6시간 막음 + noLogAt(새 채팅도 확인 전엔 없음) + last 비움. tests/gempdf 끝.
- #130 장면 상태창이 봇 배경에 고정: 표시 훅이 배경 HTML에도 불림(배경에 날짜·시간·장소 위젯) → engine/scenepanel `textInMessages`(태그·기호 뺀 글자 12자 조각 3개 중 2개가 메시지 원문에 있어야), data/namelinks `inChat`(못 찾으면 한 번 fresh, 못 읽으면 막지 않음). tests/scene-bg-1208.
- #124 모델 이름: engine/gemtail `respModel`(응답 modelVersion·model)·`logModel`·`pluginModel`(getDatabase plugins의 provider·유미 이름 플러그인 realArg에서 모델 모양 값, 엇갈리면 "") → turninfo·cacheview. 유미 실제 설정 모양 미확인.
- 기록기 범위 고정: memoryturn이 AI 답 뒤 '지금 열린 채팅'을 읽고 써 다른 봇으로 옮기면 앞 봇 기록(나의 월경·후보·성별·월경 맞춤)이 새 봇에 들어감 → writer-batch가 llmCall에 wikiScope 넘김, ownOf/sameOwn/ownWiki/userSpot(own), cycleSync는 같은 범위일 때만.
- 12-09 유미 1.21.0·컵케이크 1.102.30 원본 받음(사용자 업로드): 유미 YC()는 image/·video/ 첨부만 받아 Dusk PDF(application/pdf)를 버림 → 대화가 통째로 빠지고 GUIDE+마지막 말만 감(맥락 없는 엉뚱한 이어쓰기). 유미 cachedContents는 scopeKey+prefixHash 일치일 때만 재사용 — 다른 봇 글을 끌어오는 길은 두 코드에서 못 찾음. 둘 다 모델마다 리스 모델을 등록(유미 "[PM] 모델 (플랫폼)", 컵케이크 "🧁 [그룹] 모델") → 리스가 응답 메시지 generationInfo.model에 적음 → engine/gemtail `msgModelOf`·`parseGenModel`. pdfDecide: 마지막 응답이 플러그인(pluginmodel:::·[PM]·🧁)이면 PDF 없음, 리스 직결 이름이면 그걸로 Gemini 3 판정, 응답 없는 새 채팅에 provider-manager/cupcake 플러그인이 켜져 있으면 기록 확인 전엔 PDF 없음. turninfo·cacheview 모델 이름도 이것 먼저(#124).
- 남은 일: [ ] 유미+PDF 실기기 확인(신고자) [ ] 다른 봇 섞임이 PDF 끈 뒤에도 남는지 [ ] #118 #120 캐시 재확인

## [완료] 12-07 메인 모델 PDF가 자주 빠짐 (장기기억 1.3.2 · 속마음 0.1.9 배포)
- 원인: ① 일시 오류(429·5xx) 한 번에 채팅별 pdfBlocked 영구 ② 원본 리스 기록엔 시각이 없어 PDF 턴 read/check가 내 마지막 말이 든 가장 새 기록(응답 뒤 보조 호출)을 골라 "안 실림"으로 끄고 모델도 보조 모델로 오판 → `pdfPool`(conversation PDF 글이 든 기록만) ③ 판정이 요청 기록·다른 채팅 기록뿐 → 리스 설정 `routeOf`/`pdfVerdict` 먼저 ④ planWhole이 첫 그림 칸에서 멈춤 → 그림 칸 글은 [image N], 그림은 PDF 뒤 첨부.
- 막힘: 400/413/415/422만 바로, 안 실림·입력 안 줄어듦은 2번 연속, 6시간 만료, 토글 껐다 켜면 풀림. 안 붙은 이유는 `pdfOffOf` → ⚡ 상자 `pdfOff`.

## [완료] 12-07 속마음 풍선 찌그러짐·<img="…"> 글자 (innerthought 0.1.9, 커밋만)
- 원인: 플러그인 display 훅이 봇 정규식보다 먼저 돎 → 풍선 style="…" 따옴표 때문에 봇의 따옴표 꾸미기 정규식 짝이 어긋나 <img="x">가 “x”로 바뀌고 봇 img 정규식이 못 잡음. 고침: 풍선 안 이미지는 늘 {{img::실제 이름}}(리스가 editdisplay 뒤 parseAdditionalAssets를 다시 돌림, 모듈 에셋 포함). 확장자 떼기(appendExt)는 필요 없어 뺌.

- 찌그러짐: details를 inline-flex로 두고 풍선에 flex:1 1 min(260px)을 줬지만 details 안은 ::details-content로 감싸져 flex가 안 먹어 좁게 눌림 → details inline-block, 풍선 width:min(480px,calc(100vw - 64px)) 고정, 글자 줄은 flex:1·keep-all.
## [완료] 12-07 캐시 끊김 점검 · ⚡ 상자 '루네에게 이유 묻기' (feat/persona-fit에 합침, v2.4.5 · 장기기억 1.3.1 배포. 루네는 설명만 — 사용자 결정)
- 고침(data/gemtail): ① 응답에 캐시 칸이 아예 없으면(usageIn이 0을 줌) '효과 없음' 판정에서 뺌 — 15턴마다 순서가 뒤집혀 캐시가 깨졌다. Gemini 원래 응답은 0이면 칸을 빼서 `info.geminiUsage`(promptTokenCount)로 예외 ② track에서 유저 말이 없어도 맞춘 모양 그대로 ③ 새로고침 뒤 첫 track은 restore를 기다림(track이 Promise를 줄 수 있음 — runFit은 await) ④ persist 예약을 채팅별로(같이 쓰던 타이머 때문에 다른 채팅 저장이 빠짐) ⑤ misses를 채팅별로. tests/cache-break-1207(옛 코드 실패 확인).
- 루네: ⚡ 상자에 '🔍 루네에게 이유 묻기'(engine/cacheview runeBtn·runeOutHtml) → data/runecache(루네 모델 설정 dusk.rune.model과 같은 모델, runAITask '캐시 이유 묻기'). engine/runecache: cacheFacts(normal·setting·unknown·bug) + 보고서 → 판정 [정상|설정|모름|버그]. 코드가 setting/normal을 찾으면 모델이 버그라 해도 신고 안 함. '버그'면 허브 sendReport 자동(12시간 1번·같은 응답 1번, 대화 글 없는 reportBody, dusk.rune.cacheReport). tests/runecache.
- 남은 일: [ ] 실기기에서 버튼·답 칸 확인(RisuBard x-risu- 클래스 쪽 선택자는 data 속성이라 괜찮을 것) [ ] 장기기억 애드온 재빌드·배포는 지시 때

## [진행] 12-06 Gemini 3 PDF 모드 — 유미처럼 통째로 글자 층 PDF (feat/persona-fit, 커밋만 · 사용자 지시)
- 목적: 가격. 구글 문서(document-processing): PDF native text 토큰은 청구 안 함 + 쪽마다 고정(Gemini 3 기본 560). 흐름: 이미지 PDF(95487c6) → 고정 묶음 글자 층(aca0f72, 캐시 유지) → **통째로**(사용자 결정: 10만 중 5만이 바뀌는 로어북이면 캐시 유지형 ≈ 8천~5만5천 정가 토큰 vs 통째로 ≈ 3천. 지시 약화는 감안). 유미 Provider Manager 1.21.0 '텍스트 변환' 방식, 코드는 새로 짬.
- 홈 빠른 설정 **맨 위** 'Gemini 3 PDF 모드'(코어 새 slot `home.quick.top` ← 장기기억 `quickTopRows`, `settings.inject.geminiPdf`, **기본 꺼짐**) → memoryinject `pdfOn` → gemtail apply/track `pdf`. 맨 위 slot은 코어 변경이라 애드온과 함께 새 코어 필요.
- 조건: 요청 기록 모델 Gemini 3(`isGem3`, 2.5·4 제외 — 사용자: Gemini 4는 PDF 너프) + 원래 Gemini 요청 모양(`readLogs().native`) + 캐시 맞춤 켜짐. 판정 전 채팅은 최근 12시간 안에 확인한 모델(`dusk-cache-lastmodel`)로 미리 봐 첫 요청부터(8900f82).
- 방식(`engine/gempdf.js` 순수): 캐시 맞춤까지 끝난 사본에서 맨 앞부터 마지막 진짜 유저 말 앞까지(그림·도구 칸을 만나면 거기까지)를 `<system>/<user>/<char>`로 적어 A4 1pt 글자 층 PDF 한 장(글꼴 없음, ToUnicode). 보내는 모양 = [system: 읽는 법(GUIDE, 매 턴 같음) · user: PDF 첨부 · 마지막 유저 말과 그 뒤(프리필 등)]. 약 1,200토큰 미만이면 안 바꿈, base64 15MB 넘으면 안 바꿈. 첨부는 `multimodals:[{type:"image", base64:"data:application/pdf;base64,…"}]`(리스·RisuBard는 data URL mime을 그대로 inlineData로).
- 보낸 글 기록(keepSent)은 PDF 전 글로. PDF 붙인 턴 실제 본문에 application/pdf가 없으면 그 채팅은 끔. PDF 턴은 캐시 '효과 없음' 판정·캐시 낮음 알림에서 뺌.
- ⚡ 상자: `📄 PDF N쪽` + 칸 수·쪽 토큰(DOCUMENT/IMAGE, 없으면 쪽×560)·글이었다면 약 N토큰·아낀 값(추정) · 메모 'PDF 모드는 캐시가 낮은 게 정상'.
- 시험: tests/gempdf. pdftotext로 1pt PDF 글자 추출이 원문과 같음 확인. 줄바꿈이 많으면 줄 수(쪽당 약 820줄)가 쪽 수를 정한다(12만 자 · 짧은 줄 많음 → 4쪽).
- 시험판: test-addons/dusk_atelier-test-pdf2.js + memory-test-pdf2.dka(build-addons 뒤 addons/·addonlib.gen.js는 되돌림 — 배포 때 다시 빌드).
- 12-06 경로별(사용자 결정): 리스 직결 AI Studio·Vertex(native)는 PDF. 리스 기본 OpenRouter(`readLogs().router`)는 시험 — 리스 OpenAI 경로는 첨부를 image_url로만 싣고 OpenRouter·버셀·코파일럿 문서는 `file` 칸만 적음. 플러그인 프로바이더(aiModel `custom`/`pluginmodel:::`, 유미 등)는 Dusk PDF 안 실음 — 유미 YC()가 image/video 아닌 첨부를 버림 → 유미 자체 PDF 사용. PDF 턴이 4xx이거나 입력 ≥ 글 토큰×0.8이면 그 채팅 pdfBlocked(dusk-cache-ledger에 저장, 모델 바뀌면 해제).
- 12-06 사용자 결정 2: 토글 켜면 모델 판정 전에도 기본 PDF(경로 무관), 모델을 알면 Gemini 3만 계속(4·2.5·타사 확인 시 안 실음). 실기기 확인(사용자): 리스 기본 OpenRouter google/gemini-3.8-flash에서 58칸→3쪽, 입력 43,115→1,810토큰(쪽 1,680 + 마지막 말), 답이 지시를 잘 따름 — image_url PDF를 OpenRouter가 받음.
- 12-06 장기기억 PDF(보조 모델, `settings.inject.wikiPdf`, 빠른 설정 맨 위 둘째 줄, 기본 꺼짐): pot llm-client callRisuSubmodel 패치(tools/pot-patches.json 끝 2개) — `globalThis.__duskRisuSubPdf`(data/wikipdf.js)가 참이면 pdf-reference 'reference' 모드로 참고자료만 PDF 첨부(multimodals), 지침은 글. 모델 판정 없음(사용자: Gemini 3일 때만 켜라고 안내). 주의: `node tools/pot-split.mjs --check`가 지금 90개 다름으로 나옴(이번 변경 전부터) — 재생성하지 말고 원인 먼저 확인.
- 12-06 ⚡ 상자 안 뜸(사용자: 1·3턴): read()가 권한 확인 중(allowed null)이면 바로 null이던 것 → 기다림. 기록을 응답 끝에 미리 한 번 + 0·1.5·3.5·7·12·20초. 끝내 못 찾으면 이유 적은 작은 상자(unread, list·보고서 제외). 빈 자리가 아직 없으면 0.6·1.5·3초 다시 찾고 못 찾으면 전체 기록에 한 줄.
- 12-06 장기기억 PDF 2: recorderText DATA를 참고자료 표시로(기록기·연출도 PDF, 끄면 표시만 떼고 글) · wikiPdf 켬 + 묶어 묻기면 recordTurn `wide` — 인물 전원(최대 6, 중요 인물 포함) 한 번에. 실기기: 보조 호출 대부분 약 1천 토큰(사용자).
- 12-06 ⚡ PDF 턴 기록 못 찾음(사용자 실기기 "⚡ ?"): 기억 블록이 앞쪽이면 PDF 안에 들어가 표식([Dusk Memory])이 본문에 없음 → PDF 턴은 onSent에 needle(마지막 내 말).
- 12-06 종족 첫 생성 누락(사용자): RACE_STAGE1을 'noRace 이름·처음 나온 인물은 꼭(인간도), 그 뒤엔 바뀔 때만'으로, 1단계 데이터 noRace(folder.extra.race에 없는 known, memextra nk로 비교).
- 12-06 한 번에(사용자: 합칠 수 있는 건 다): wide면 1단계 + 글에 이름이 나온 기존 인물(최대 6) 블록을 한 호출로(`ONESHOT_BRIDGE` + linesStage2Group, 출력 한도 6144). 못 읽으면 예전 길, 새 인물·남은 인물만 묶음으로 따로. 라우터(리수폿)·연출은 시점이 달라 못 합침.
- 12-06 장기기억 PDF 3: 실기기(리스 보조 모델 Gemini 3.6 Flash) 9,500·3,500·9,500·9,500토큰 — 참고자료만 PDF라 기록기 지침이 그대로 → llm-client 패치를 'full'(요청 통째로 PDF)로. 스위치는 stageCall마다 설정대로(compose 전 호출도).
- 남은 일: [ ] **실기기 Gemini 3**: 첫 요청부터 입력 감소, promptTokenCount에 native text가 들어가는지(들어가면 상자 응답 값이 실제 청구보다 높게 보임), 답 품질·형식 지시 [ ] 줄이 많아 쪽이 늘면 줄바꿈 표시(\n 글자)로 줄을 채우는 옵션 검토 [ ] 플러그인 프로바이더(유미 등) 경로는 기록에 안 남아 판정 안 됨

## [진행] 12-06 신고 #107~#110 (feat/persona-fit, 커밋만)
- #107 옛 대화 빼기가 안 됨: 소악마 모듈 '쉼표' editprocess 정규식 `(?<=,.*),(?=\s*[가-힣])`(줄마다 둘째 쉼표부터 지움)으로 요청 글이 채팅 글과 달라져 글 전체·줄 60% 대조 모두 실패 → 아무것도 안 빠짐. historytrim의 비교 글(norm)을 공백·쉼표(,，、) 빼고 둥근따옴표를 곧은 것으로 접은 꼴로(fold도 같은 규칙, 지울 자리는 원래 글). riseUntil·storyIndex도 같은 norm. tests/historytrim(옛 코드 실패 확인).
- #110 다가오는 날 HTML이 글자로 보임: `<span title="">`의 빈 속성 — 큰따옴표→둥근따옴표 표시 정규식(`"(.+?)"` 꼴)이 빈 짝을 건너뛰어 뒤 따옴표 짝이 어긋남. scenepanel·gaugeview는 값이 없으면 title을 안 씀. 기념일 끄기는 사용자 지시로 안 넣음. 같은 신고 로그 `{"lines":[]}` 형식 오류: 1단계가 '해당 없음'만 내면 3번 묻고 기록 실패 → 두 번째도 비면 '기록할 것 없음'(recorder parse1 none1). tests/recorder-empty-user.
- #108 글자 크게(폰)·키보드 열림: 신고 창 세로 flex에서 textarea만 0으로 줄음 → 코어 `.rb-dialog>*{flex-shrink:0}` + `.rb-modal>.rb-dialog{max-height:100%;overflow-y:auto}`, 신고 칸 min-height 8em.
- #109 유미 프로바이더 '모델 알 수 없음': 본문에 model이 없고 주소에 /models/가 없는 요청(추정: Bedrock `/model/<id>/invoke…`) → gemtail `urlModel`(Bedrock·Azure deployments도)·본문 modelId, costcalc 이름 맞추기에 Bedrock(us.anthropic.…-v1:0)·Vertex(@날짜) 모양. **추정 수정** — 유미 요청 기록 모양을 직접 못 봄, 신고자 확인 필요.

## [진행] 12-06 위키 기록 미해결 → 다음 턴에 함께 · 재시도 과호출 없앰 (feat/persona-fit, 커밋만)
- 원인(신고 #83·#89 '보조 호출 6회+'): Writer 실패 하나에 재시도가 세 겹 — ① 형식/대상 오류면 2.5초 뒤 auto.retry 2번 ② memoryturn retryTick 1·5·20분 3번(manualRetry라 ①이 또 2번씩 붙음) ③ 기록기 ask 안의 1단계 3번·인물 2번. 최악 응답 하나에 Writer 실행 12번. retryNow는 auto.retry()를 10번 불러 가장 최근 실패 하나만 되풀이.
- 고침: ①② 없앰. 실패한 응답은 미해결(record status failed)로 두고 다음 응답 확정 때(confirmPrevious, '응답 직후' 모드면 출력 훅) `catchUp`이 미해결을 오래된 것부터 schedule(catchUp:true) → 그다음 이번 응답. 채팅별 대기열이라 차례대로. 응답마다 다음 턴 재시도 `TURN_RETRY_MAX`=3(record.turnTry), 다 쓰면 그때 알림(그 전엔 조용히 · '미해결로 두고 다음 턴에 함께 다시 정리해요 (n/3)'). 검열·거절(record.refused)·리롤/삭제된 응답(messageId 다름)·이미 완료된 같은 내용은 건너뜀. 15분 넘은 pending(끊긴 저장)도 대상. retryNow(관리 '다시 하기')는 횟수 무시하고 미해결을 하나씩.
- `engine/autoretry.js` catchUpRecords·refusedText(순수, tests/autoretry), `data/pot/auto-wiki.js` process 문지기·실패 처리, `data/memoryturn.js` catchUp, `data/retrytoast.js` 조용히.
- 남은 일: [ ] 실기기에서 실패 → 다음 턴 복구 확인(가짜 모델 시험 없음 — auto-wiki 시험 파일이 없다) [ ] 3-2 ①~⑨(요청 전 호출 줄이기)는 그대로 보류.

## [진행] 12-05 봇 맞춤 페르소나 (코어, 브랜치 feat/persona-fit — v2.4.2 main 위, 배포 안 함)
- 떠 있는 막대 맨 위 '페르소나' 칸(order 5, 빠른 설정 › 플로팅 버튼 설정에서 켜고 끔·`dusk.ui.fabPersona`, 리스 화면 권한 없으면 채팅 메뉴 버튼) → `ui/screens/personafit.js` 창(리스 화면 위, dialogAnywhere).
- 창: 지금 들어가는 페르소나(연결됨 > 이 봇 할당 > 리스에서 고른 것) · 페르소나 고르기 · 이 봇에 할당/해제 · 이 봇용 설명(AI에게 물어보기=견본 3개 중 고르기, AI에게 시키기=지시대로 하나, 직접 고치기, 켜기/끄기, 원래 설명 보기, 지우기, 원래 설명이 바뀌면 경고).
- 할당은 페르소나 공방 '이 봇 기본 페르소나'와 같은 저장값(`dusk.personaBotDefaults`, 애드온 있으면 그쪽 set). 맞춤 설명은 `dusk.personaFit.v1` {bots:{봇id:{페르소나id:{text,on,base,how}}}}.
- 넣는 법(`data/personafit.js` beforeRequest, 메인 모델 요청만): 리스가 넣은 페르소나 글(parseRisuChat 결과·{{user}}/{{char}} 푼 글)을 요청 사본에서 찾아 그 부분만 바꿈, 못 찾으면 채팅 앞 블록. 저장된 리스 페르소나는 안 바꿈 — 리스 플러그인은 db.personaPrompt·username을 쓸 수 없음(allowedDbKeys). 이 훅이 걸려 있으면 personabotdef 훅은 물러남(aibuild 애드온 재빌드 필요).
- 시험: tests/personafit(10). 남은 일: 실제 리스에서 요청 확인(프롬프트 양식 '페르소나' 칸 innerFormat·다른 CBS 든 설명), aibuild 애드온 재빌드.

## 2026-12-05 v2.4.2 · 장기기억 1.2.0 · 모듈 호환 0.1.9 · 스텔스 0.3.60 · 기억카드 0.1.17 배포
- 배포 직전 추가: 🤰 임신 상태 직접 바꾸기(`engine/pregedit.js` 순수 · `data/cyclesync.editCycleDoc` · `ui/screens/memory/pregeditui.js`, 인물 위키 성인 탭 월경·임신 칸과 나의 주기 둘 다, 이야기 날짜 기준 주차) · 완료 칩(`data/turninfo.chipDone`)에 요청 기록의 실제 캐시 %·토큰(rec.real, 없으면 앞부분 같음만). tests/pregedit, turninfo 12-05.
- 성격별 연애 지침 직접 고치기는 만들었다가 사용자 요청으로 뺌(코드 없음).
- 코어 공유 모듈에 stealth-*·axesdef·axismeta·romancerec·romancestyle이 새로 들어가 장기기억·기억카드·스텔스 minCore 2.4.2. 기억카드는 빌드물이 바뀌어 0.1.16 → 0.1.17.
- 아카 글 `docs/arca/memory-1.2.0.html` + 사진 `docs/arca/img/memory-1.2.0/01~04`(아카에 올려 주소로 바꿀 것).
- e2e run-smoke 원래 실패 2개(감정 카드·감정 값) 그대로. 남은 일: [ ] 허브 신고 상태(done·메모) 바꾸기 [ ] 임신 바꾸기 {{user}} 쪽 화면 시험(코드는 같음).

## 2026-12-05 채팅별 끄기 호출 · 신고 #96~#99 · #80 일부 (커밋만, 버전·배포 없음)
- 제보: 장기기억 탭에서 '이 채팅에서 사용'을 꺼도 호출이 나감 → `potState(idx, chaId, chatId)`가 채팅별 끔을 안 봤다(인물 위키 고르기·정리 노트·자동 기록·실패 복구가 계속). chatId를 받게 하고 memoryturn `botPotOff`(현재 채팅 키로)·자동 복구(retryTick·retryNow)·memoryswitches.state에 넘김. 봇별 '기억 끔'은 일부러 위키를 막지 않음(위키만 켜기 조합 유지). tests/memoryswitch.
- #99 ① 하단 바 모델: '기준 2초 전부터 가장 늦은 요청' → 보조 호출 이름·토큰이 찍힘. 이번 사용자 말(needleOf)이 든 가장 이른 요청만(gemtail.readLogs), 못 찾으면 추측 안 함. readLogs는 시각 없는 기록(원본 RisuAI)도 받음. ② ⚡ '못 찾았어요'는 화면 안내 대신 로그(권한 꺼짐 안내는 유지). ③ 끌 때 막대: fabHub.killNow(들고 있는 요소를 바로 지우고 closing으로 다시 그리기 막음)를 onUnload 맨 앞에, unloadclean 실패는 console.warn. Cellar 1.5초 폴링은 서버 분석 중에만이라 그대로.
- #80: 리스 자체 Gemini 재배치(moveVolatileAfterUser)·레이아웃이 모델 이름(DB aiModel, 플러그인이 못 읽음)에 걸려 한 번도 안 켜졌다 → 요청 기록으로 알아낸 지난 메인 모델(mainModel/저장된 turn 기록)로 다음 턴부터. 첫 턴은 여전히 모름(#87 첫 턴 캐시 표시 없음과 같은 이유). 요청 기록 권한 필요.
- #96: 휴대폰에서 검색 없는 탭의 기능 찾기 칸 입력 폭이 4px — 폭 0에 가까운 input은 글자가 앞에 끼어 '장기'→'기장'·'ㅇㅈㅏ'. styles.js: 누르거나 글이 있으면 머리줄 한 줄로 펼침(:has). placeSearch 커서 복원은 0으로 읽히면 끝에. e2e run-search-ime에 '설정 탭에서 천천히' 추가(원래 '안녕' 모바일도 실패하던 것까지 통과).
- #97: 초상 고르기 lazy 기준을 실제 스크롤 상자로, 이름 안 맞으면 첫 묶음만 펼침, 어떤 방법으로 닫아도 io 끊고 이 창 썸네일 forget(고른 것·현재·자동 제외), 3:4 틀 고정(휴대폰 길쭉함). assets: 썸네일 개수 상한(400/1200, 오래된 것부터 revoke), 휴대폰 원본 보관 32MB·동시 4.
- #98: 기록기 ask가 빈 답(empty-model-response)을 검열보다 먼저 봐서 안전 필터 빈 답이 '형식 오류'로 끝났다 → 검열 먼저, 빈 답 상세를 오류에. 1단계가 빈 답으로 끝나면 userInput을 빼고 한 번 더(내 입력이 필터에 걸리는 경우). tests/recorder-empty-user.
- **주의(이번에 발견)**: e2e 실행기들은 실패를 `✘`로 찍는다(✖ 아님). 앞선 세션들의 'e2e fail 0' 보고는 ✘를 안 세서 틀렸을 수 있음 — 오늘 작업 전(5bec870f)과 비교: 새 실패 없음. 원래 있던 실패 — run-smoke 2(감정 카드·감정 값), run-memextra 2(유저 입력엔 장면 상태창 없음 PC·모바일), run-memed 4(편집기 감정 탭·두려움 게이지 PC·모바일). run-search-ime는 원래 '안녕' 모바일 실패 → 이번에 통과. run-mem-trim·run-wiki-recorder·run-potpage·run-featurefind는 0.
- 남은 신고: #77(Lua 오류, 리스 쪽으로 보임 — 답장) · #78(커스텀 애드온은 기기별 저장 — 답장) · #86·#90(건의) · #89(보조 호출 6회+, 원인 미확인 — 채팅별 끔 수정과 관련 있을 수 있음, 진단 필요) · #87(첫 턴은 모델을 몰라 캐시 표시 없음 — 둘째 턴부터).

## 2026-12-04 제보: 실제로 들어간 로어북이 Dusk 로어북 진단(📖 로어북 N개)에서 빠짐 (커밋만)
- 원인: `engine/lorelog.detectInPrompt`가 CBS 조건문을 계산하지 않고(cbsLite는 태그만 지움) 모든 분기를 섞은 줄 중 가장 긴 3줄만 프롬프트에서 찾았다. 그 줄이 이번에 꺼진 분기에 있으면 '안 들어감'. 채팅 변수가 달라 켜진 분기가 달라지니 기존 채팅·새 채팅 결과가 달랐다. 글자 그대로만 비교해 정규식·띄어쓰기 차이에도 약했다.
- 고침: `branchLines`로 조건 밖 줄(늘 나옴) / 조건 안 줄을 나눔. 이 항목만의 줄: 조건 밖 긴 줄 6개 중 하나 또는 조건 안 줄 20개 중 하나가 있으면 들어간 것. 겹치는 줄뿐이면 조건 밖 줄은 모두 있어야(SFW/NSFW 구분 유지), 조건 안 줄뿐이면 하나라도. 10자 이상 줄은 공백·기호를 뺀 모양으로도 대조. tests/lorelog-detect 2개 추가(옛 코드에서 실패 확인).
- 실제 주입은 원래 정상(진단 표시만의 문제). 신고자는 v2.3.1 — 업데이트 안내.

## 2026-12-04 모순 엔진 작업 2~6: 호감 10단계·모순 기록·단계 판정·화면·설정 (커밋만, 버전·배포 없음)
- **메인 지침**(`romancecue` + 새 `romancestyle`): 쌍마다 `stage n/10` × 둘 사이 상태(짝사랑·상대가 더·엇갈림·서로·연인 설렘/익숙/안정/권태) × 성격(유형 문구 18×3, 없으면 뚜렷한 축 문구 10×2×3). 관계 보정 `towardAxes`(너한테만·친밀도·농담 → 경계심↓·감정 표현↑·장난기↑·다정함↑). 쌍 바로 아래 세부 줄(모순+단계 방향 · 너한테만 n · 눈치챈 사람 · 착각 · 몸의 신호 · 삼킨 말 · 처음들 · 기억해 둔 것 · 농담 · 다음 날 어색함 · 장면의 긴장 · 하필 그때). 연애·모순 켜짐이면 `{{user}} →` 줄은 안 넣음(유저 마음·행동을 정하지 않음). 끄면(`inject.contra.on=false`) 예전 글 그대로. 예산 romanceTokens 기본 200 → 520(켜짐).
- **캐시**: 모든 글은 고정 표에서 골라 같은 상태 = 같은 글. 거절 뒤 어색함 줄의 '남은 턴 수'를 뺐다(예전엔 턴마다 글이 바뀌었음). '하필 그때'만 (첫 장면 id, 메시지 수) 시드로 그 턴에만 붙음. 모두 [Dusk Memory] 블록(요청 끝) 안.
- **기록기 줄**(memorylines, 2단계 지침 글은 늘 같음): firstact·tell(가벼운 지침에도) / except·contra·guess·unsaid·noted·joke(깊은 칸). except·firstact는 본문 인용 필수. 지침 +60토큰 정도(4000자 검사 안).
- **저장**(`romancerec`): `folder.romance.pairs["a>b"]`(except[]·exceptN·unsaid[]·firsts[]·noted[]·jokes[]·guess·cs·awk·big) · `folder.romance.people[k]`(contra.look/want · tells[]). 목록 8개, 되돌리기 이전 값 1단계만. 리롤·삭제는 `revertRom`(memoryreconcile), 인물 합치기·{{user}} 합치기는 `relinkRom`(memoryuser.relinkWith), 관계 지우기는 relremove가 쌍 기록도 지움.
- **판정**(`stepRom`, memoryapply에서 저장 뒤): 모순 단계 숨김→새어 나옴(너한테만 2·끌림 6·몸의 신호)→남이 눈치챔(장면에 눈치 65↑ 인물, 또는 너한테만 4)→들킴(고백·너한테만 5·상대 눈치↑)→받아들임/무너짐(연인/거절). 단계 사이 최소 응답 수: 느리게 6·보통 3·빠르게 1. 다음 날 어색함: 처음 한 일 뒤 장면이 바뀌면 시드 50%로 그 장면 동안. '하필 그때' 자동 확률 6~25%(무르익었을 때만).
- **화면**: 관계 탭(B4) 상대 고른 뒤 `romanceui.romanceCards`(호감 사다리+이번 응답 지침 · 그 사람 앞 성격 · 착각 · 모순 단계 · 너한테만 · 상황과의 모순 · 처음들 · 삼킨 말/기억/농담 · 몸의 신호, ✕로 지우기, 빈 칸은 한 줄). 기본 탭 레이더에 '○○ 앞 겹쳐 보기'(towardAxes). 설정 › 관계·감정 › 💘 연애·모순(켜기·속도·하필 그때·성인 장면·세부 장치 7개 = `inject.contra.off`). 기능 찾기 항목 추가.
- **번들**: `engine/axesdef.js`(의존성 없는 축 정의)로 분리 — axismeta가 people-profile을 import하면 information-continuity → people-field → people-import(67KB)까지 코어 번들에 딸려 왔다(+200KB). 성향 추정 저장은 `importer.estimateAxes`로(profileseed는 코어라 위키 엔진을 직접 import하지 않음).
- 그 밖에 점검 중 고침: 새 인물 profile 줄이 아직 6개 숫자를 묻던 것(AXES_NEW 10개) · Director 카탈로그도 빈 칸 축은 빼고(peopleSetAxes) · Writer 가이드 observe 'six-axis' 문구.
- tests: romancerec(새 9개), gauge-lover(새 지침 + 꺼짐이면 예전 글). e2e run-smoke·run-memextra·run-memed·run-mem-trim·run-wiki-recorder·run-potpage 통과. 시험 앱에 시로코 연애·모순 예시 데이터.
- 남은 일: [ ] 관계 탭 B4 말고 다른 시안(A·B1~3·C)에는 연애·모순 상자 없음(지금 기본은 B4) [ ] 애드온 dist는 배포 때 빌드 [ ] 실제 모델로 새 기록기 줄이 얼마나 나오는지 확인(가짜 모델 시험만 함).

## 2026-12-04 모순 엔진 작업 1: 성향 10축 (커밋만, 버전·배포 없음) — 설계 `HandOff/ROMANCE-CONTRA.md`
- 축: 리수폿 6축 + selfAssurance(자신감)·perceptiveness(눈치)·playfulness(장난기)·warmth(다정함). `people-profile` LEGACY_AXES/NEW_AXES/PERSONALITY_AXES·밴드 문구·`validAxesInput`(옛 6축 필수·새 4축 선택 / 부분은 1개 이상).
- **빈 축 = `profile.axesEmpty`**(값은 50으로 보여도 '아직 모름'). 옛 저장은 axes에 없는 축을 빈 칸으로 계산해 저장. 정해지면(baseline·후보 승인·직접 고침에서 바뀐 축) 빠짐. **추정 = `axesEst`**(기질 낱말 어림). 카탈로그(기록기·Writer)엔 `peopleSetAxes` = 빈 칸·추정 뺀 축만 → 기록기가 빠진 축이 있으면 axes 줄을 계속 묻는다(세션당 3번).
- baseline: 빈 칸·추정 축·(옛 6축이 다 50이면 그 6축)만 채움, 고정핀 제외. init·import·refresh·Writer 제안은 6개짜리도 받음(빠진 4축은 빈 칸).
- 기록기: axes 줄·profile 넷째 칸 10개(옛 6개도 받음), trait 줄 confident/perceptive/playful/caring. 2단계 지침 글은 늘 같음(캐시).
- 채우기 3단계: ① 기록기 axes 줄 ② `profileseed.fillAxes` — ensureProfiles 안에서, 빈 축인 채 3턴 지나면 `importer.runAxes` 묶음(4명/호출, baseline으로 빈 칸만) ③ 2번 실패하면 `axisguess.guessAxes`(낱말 표, AI 없음) → `estimatePersonAxes`(추정 표시).
- 성격 한 줄: `engine/axismeta.js` personaLine — 손으로 쓴 유형 18개(뚜렷한 축 2개 조합) + 남는 뚜렷한 축 한 문장, 맞는 게 없으면 축 낱말로 조립. 사용자가 고치거나 고정하면 `profile.typeLine`(setPersonTypeLine). 메인 지침에도 같은 표를 쓸 것(작업 2 romancecue).
- 화면: `ui/screens/memory/axesbox.js`(성격 유형 이름+낱말 형광펜 · 레이더(폭 전체, 범례 아래) · 설명 한 줄 · 칩 두 줄 · '막대로 보기' · 빈 칸이면 '지금 채우기'), infotab 성향 상자에서 씀. 편집 창은 10축. coresection 10축 낱말.
- tests: axes10(새), people-axes-seed(10축으로), pot-port(writerOutputGuide 차이 목록). e2e run-smoke·run-memextra·run-memed 통과. 시험 앱 시로코에 10축 값(눈치 빈 칸).
- 남은 일: [ ] 작업 2 호감 10단계·둘 사이 상태·성격 문구 표(romancecue) [ ] 작업 3 기록기 줄(except·contra·guess·unsaid·firstact·noted·joke·tell)+저장 [ ] 작업 4 모순 단계·세계 확률 [ ] 작업 5 관계 칸 연애·모순 묶음·설정 화면(목업 ②③) [ ] 관계 보정 겹쳐 보기(작업 2 값이 생기면 레이더에) [ ] 애드온 dist는 배포 때 빌드.

## 2026-12-04 v2.4.1 · 장기기억 1.1.1 · 허브 0.6.2
- GET 금지: 리스 웹 nativeFetch/risuFetch GET은 /proxy2 한 주소로 캐시돼 다른 플러그인을 5분 막는다 → `src/data/safeget.js`(브라우저 fetch → 허브 POST `/api/get`, 허용 주소만). 새 GET 코드는 safeGet만 쓸 것. 남은 GET: Cellar(로컬)·프로바이더 웹 읽기 도구.
- 실제 캐시 %: turninfo가 요청 기록에서 usage를 읽어 rec.real. ‘앞부분 같음’은 어림.
- 저장 모으기: memorystore3 `deferMs`(memory.js 400). 밖에서 저장소를 직접 만지면 `store.serial`(flush 먼저) 안에서.
- 남은 일: `HandOff/TODO-83.md`(AI 호출 줄이기 전부 보류 중).
- 12-04 기록 누락: ① 성적 욕망·이상성향이 꺼진 기본 설정이면 기록기 profile init에 꺼진 칸이 들어가 검증이 통째로 거절 → 기본 성격·6축이 안 생겼음(recorder sexualOn/kinkOn). ② 6축은 늘 50 시작·근거 4개·장면 3곳이라 사실상 안 움직임 → profile 줄 넷째 칸·`axes|` 줄로 출발값, 이미 있는 프로필이 6축 다 50이면 people_ops `baseline`(writer-proposal·people-profile, 적용 때도 다 50·고정핀 없을 때만). ③ 첫인상·기본 성격·6축 빈 칸 줄은 가벼운 지침에서도 묻는다(memorylines fillLines). 이 줄들은 2단계 지침에 늘 같은 글로 두고 누구에게 무엇이 비었는지는 사용자 데이터 `missing`으로(지침 글이 인물·턴마다 달라지면 보조 모델 캐시가 깨짐 — 지침에 이름·조건부 줄 넣지 말 것). 6축은 모델이 안 주면 세션당 3번까지만. tests/people-axes-seed.
- 12-04 성인 항목 무작위: 항목(칩)마다 나올 확률(by.m/f.rate, 100은 저장 안 함, 이름+항목 시드). 모두 100이면 예전과 같은 결과. tests/adultseed-rate.

## [설계 보관] 12-02 2.4.0 장기기억 화면 개편 + 새 기능 (목업만, 코드 미착수) — 브랜치 feat/2.4.0-newUI
- 사용자와 목업으로 확정 → **`HandOff/NEWUI-2.4.0.md`** 가 기준(결정·항목 매핑·새 기능·작업 순서). 목업: `docs/mockups/_app/memory-new.html`(실제 앱 위에 장기기억 본문만 교체, `node tools/mockup-app.mjs`로 app.js 생성 후 site 서버 5181).
- 확정: 배경만 단색(차콜, 글래스 유지) · 장기기억 머리 카드+한눈에/인물/설정 · 인물 B안(기본 이미지·퍼스널 컬러·오른쪽 이동 막대·원본 항목 전부) · 관계 칸(모든 관계 줄·친밀도 고리·인간적/이성적 마주 보기·방향별 감정) · 설정 묶음 9개 · 탄성 애니메이션.
- 새 기능 설계: 이야기 뒤에서(엿보기·복선) · 인물 목표(유저 상대 행동은 주사위·다음 입력 위임 둘 다 금지 → 관계·페르소나로 판단) · 모순 성격대로 풀기(memorytrust 재사용).
- 홈 개편은 보류. 버전·배포 없음.
- [x] 작업 1 단색 배경(12-02): 설정 › 플러그인 꾸미기 › 모양 › 글래스 배경(차콜 기본·잉크·그래파이트·포레스트·에스프레소·빛 번짐), 어두운 모드 글래스에서만, 창 투명도 따름. 다음: 작업 2 장기기억 머리 카드.
- [x] 작업 2 완료(12-02): mhome.js 머리 카드(.rb-mh: 제목·사용 스위치·숫자 4·막대·할 일 줄[꺼짐/멈춤/빈칸/미처리/다 됨]+분석 버튼·임베딩 안내 띠 안으로)·칸 한눈에/인물/설정·도구 6개(기록 로그=실패+전체 메뉴)·인물 카드(buildRelMap)·빠른 설정 3개, CSS mhomecss.js. 빠른 설정 '불투명도'. e2e 원래부터 실패: run-smoke 4(감정 카드·게이지), run-memextra 4, run-username 1, run-erosync-ui — 이번 변경과 무관(옛 화면에서도 같음). 🎯·🎭는 작업 7. 다음: 작업 3 설정 칸 묶음.
- [x] 작업 3 + 위키 연결(12-02): 설정 칸 9묶음(mhomeset.js: 제목·id로 줄을 상자에 옮김, 바로가기 줄, .rb-mem-options 감싸기 유지) · 메인 '인물' 칸 → '위키'(큰 인물 위키 단추 + 세계·상황·시간선·관계도·나) · 위키 연결 engine/wikilinks.js(인물·장소·물건·세력·목표·소문·장면·관계 색인, tests/wikilinks) + ui wikilinkui.js(🔗 연결 칩, 누르면 그 항목으로) → 인물 위키 맨 위, 세계 문서마다 '🔗 연결'(다른 곳에서 오면 펼침·강조), 목표 머리·소문 이름 → 인물 위키, 관계도 인물 패널. 화면 전용(요청·캐시 영향 없음). 기능 찾기 경로 '기억 옵션' → 새 묶음 이름. e2e run-mem-trim·run-potpage·run-memextra 위치 확인을 새 배치로 고침.
- [x] 12-02 신고·버그·작업 4:
  - 신고 #64(Gemini 400 마지막 칸 assistant): engine/appendledger 고정 지침 옮긴 뒤 끝이 assistant면 옮기지 않음. tests/appendledger.
  - 신고 #63(건의, 약점이 한 장면에 생김): humanitems 성감대 단계 한 번에 +1, 새 부위 최대 2 + 기록기 규칙 문구. tests 3곳 기대값 갱신.
  - 가칭 인물: engine/tempname.js(가칭 판별·[T#] 코드·이름 밝혀지면 옮기기/합치기·분석 결과 맨 가칭 → 코드 이름) + temprule.js(기록기 규칙, 가칭 있을 때만). memoryapply·recorder·memoryprompt, 애드온 턴 뒤 autoMergeSame에서 settle→assign. tests/tempname.
  - '관련 없음' 과다: memoryusage 속성 기록(side) 제외, 요청 전엔 나누지 않음, 이름 '이번 장면엔 안 씀'.
  - 작업 4 인물 위키 B안: personv2 heroB(위 전체 폭 캐릭터 카드·charimg.charPortrait 240×320 초상·소속·소개·태그·수치 4) · 🎯 목표 탭 · 이동 막대 아이콘+이름(personbcss.js). 퍼스널 컬러는 작업 6.
- [x] 12-03 신고 #73(#72는 기능 건의 — 수치 파일 내보내기, 사용자 판단으로 보류): Gemini 4 이어붙이기가 매 요청 '새로 시작' → 지난 턴 Dusk 메모 자리가 사라져 캐시 53%에서 끊김. 지난 턴 말을 memo로 못 찾으면 리셋하던 것 → 글 내용 키(textKey)로도 찾고 memo만 바뀐 경우 기록을 새 키로 옮김(engine/appendledger, 저장 형식에 firstT·byText 추가 — 옛 저장은 그대로 읽힘). 리셋 이유(첫 대화가 바뀜/지난 턴 말을 못 찾음)를 진단에 표시. 원인 확정은 못 함(신고자 진단에 이유가 보이면 확인).
- [x] 12-03 신고 #71·#61 + 메인 전달 점검:
  - #71: 신고자 '월경·임신 기록' 꺼짐(전체 기록에 남아 있었음). 찾기 어려워서 장기기억 › 설정 › 성인에 스위치(인물 위키 설정 features.openness.cycle + sexualDesireEnabled를 그대로 바꿈), 성인 탭 월경 상자에 '켜기', 꺼짐 안내 문구에 '임신도 안 굴림·켜는 곳'.
  - #61 다시: 고치기 전에 상의·하의에 '속옷'만 저장된 값이 남아 겹침 → memextra.cleanOutfit(읽을 때 속옷 칸으로 옮김/지움).
  - 메인 전달: 기본 성격(요약·기질·가치·성향 6축)이 정리 노트(Director)에만 넘어가 빠지는 턴이 있었음 → engine/coresection.js [Character core] 장면 인물만(뚜렷한 성향만 영어 낱말로). 성인 프로필의 성적 욕망·이상성향 글 140→260자.
- [x] 12-03 신고 #65·#67·#68·#69·#70 (커밋만, 배포 안 함):
  - #70 ② 신고 사진: shotpack이 창 요소(div)를 window로 써 createObjectURL 오류 → winOf + FileReader 대체. tests/shotpack.
  - #70 ①·#67: Gemini 4 내부 이름(carbon·argon·neon·hydrogen) 요청도 Gemini로 판정(engine/gemtail readLogs) → 캐시 맞춤이 켜짐. tests/cacheview.
  - #67·#68: 응답 사이 5분 넘게 떨어지면(앱이 다시 켜져 비교 기록 없음 포함) 판정 'cold' — 0%가 정상이라고 안내. 저장된 마지막 기록 시각으로 간격 계산(data/cacheview).
  - #69: 요청 기록에서 응답을 3번 연속 못 찾거나 권한이 꺼져 있으면 ⚡ 상자가 안 뜨는 이유를 화면 알림으로 한 번.
  - #65: lines 없는 JSON 답({"status":…})은 failureKind 'json' → {"lines":[…]} 형식으로 다시 묻기. 어제 넣은 OUTPUT_RULE이 JSON 출력 지시와 부딪혀(NONE·코드 블록) 길이 규칙만 남김. 신고자는 v2.3.1 — 업데이트 안내.
- [x] 12-02 숨은 영어 이름 engine/altnames.js: 로어북에서 그 인물 이름이 든 항목의 영어 키 + 에셋·로어북 영어 단어 중 한글 읽기(hangulReadings)가 같은 것. 저장하지 않고 그때마다 계산(화면·요청에 안 씀). 초상 자동 선택·고르기 창 '이 인물'·상태창 사진(namelinks)에 씀. tests/altnames.
- [x] 12-02 초상 고르기: 초상을 누르면 portraitpick.js(에셋 관리 groupAssetsByChar 그대로 — 캐릭터별 → 복장별, 그 인물 묶음 먼저 펼침, 이름이 안 맞으면 전부 펼침) → folder.extra.portrait[이름]={p,n}. 자동 규칙 charimg.autoPortrait: 그 인물 이름이 든 에셋 중 'default' 포함·이름 가장 짧은 것 → 봇 대표 이미지(봇 본인) → 예전 규칙. tests/portrait. 한계: 한글 위키 이름 ↔ 영어 에셋 이름이면 자동이 못 찾음(별칭에 영어 이름이 있으면 찾음).
- [x] 12-02 인물 위키 목업 구조로 다시(B4): 왼쪽 열 없앰(관계 한눈에 → 관계 탭 '모든 관계' 카드 줄, 수치 한눈에 → 기본 탭 '수치' 상자) · 캐릭터 카드(큰 초상·머리줄·태그·버튼 밖으로·수치 막대 4) · 큰 탭(아이콘·이름·설명) · subtabs splitItems(상자 하나 = 이동 막대 칸, 상자 밖 글은 다음 상자에) · 신상 상자 · 성향 상자(양끝 이름·3열) · 수치 카드 격자 · 상자 설명 · 관계 탭 접는 묶음 → 상자 나열 · 연결 상자는 목표 탭으로.
  바꾸기 전/후 화면 목록 비교: 빠진 상자 없음(예전 왼쪽 열 2개만 탭 안으로). e2e 기대값 갱신: run-memextra 탭 이름, run-erosync-ui 탭 이름.
- [x] 12-02 작업 4 나머지 ~ 7 (설계 문서 작업 순서 끝):
  - 4: 위키 상자 맞춤 모양(personv2 decorateBoxes·infotab 성격 카드·믿음≠실제·갈등 단계, personbcss.js).
  - 5: 관계 칸 B4 — 모든 관계 카드 줄·relMeter 마주 보기·방향별 feelCard 2개(personv2 layoutB).
  - 6: 퍼스널 컬러 engine/pcolor.js(보정 tonesOf·setColor) · 기록기 color 줄(memextra COLOR_STAGE1, 색 없는 인물만 noColor) · 위키 색 줄·바꾸기·페이지 강조색 · 메인 인물 카드.
  - 7: engine/storyplus.js — 1단계 줄 behind·nextstep·vs·revealed·daymood·inner·promise·brood·likes·value(+목표 줄 kind·why) → folder.extra.plus · storySection(요청: 다음 행동·복선·비밀 무게·모순·사람다움·주사위 맨 끝, 턴 고정 난수) · contradictionsOf/setConflict.
    화면 plusui.js: 기록 보기 🎭 뒤에서 칸(흐림·엿보기·복선·들킴·지우기) · 목표 탭(다음 행동·주사위 기록·이력·잠금·모순 카드 방식 고르기) · 마음 탭 '오늘의 마음' · 메인 한눈에 🎯·🎭(세션 기준 새로 n개).
    설정(목표·전개 묶음): 이야기 뒤에서(끔/가끔/자주, 기본 가끔) · 복선으로 넣기 · 목표대로 행동하기(기본 보통) · 목표 주사위 · 난이도 · 모순 풀기(기본 성격대로) · 사람다움 더하기(기본 켬).
    D: fairplay '유저 행동·말을 쓰지 말 것' 줄 삭제(전용 스위치 없음).
    상세 칸 '관계'는 뺌(인물 위키 › 관계로), DETAIL_TABS 이모지.
  - 일부만/안 함: E-4 상한은 기본값만(화면 없음, settings.inject.plusCaps), E-6 관계 타임라인은 기존 '관계 온도' 카드로 대신, F-1 잊음은 기존 '흐릿한 기억' 표시, F-9 둘만의 것은 기존 추억, F-10 그리움은 '다시 나옴' 줄에 한 마디, F-11 소문 왜곡은 told 줄 안내만. 관계도 노드 색은 성별 색 유지(퍼스널 컬러 미적용).
  - 캐시 영향: 기록기(보조 모델) 1단계 지침이 켠 기능만큼 길어짐(약 200~400토큰). 본 요청 기억 블록에 [Dusk Story] 단락 추가 — 장면 인물·새 항목이 바뀔 때만 바뀌고 주사위 줄만 매 턴 바뀜(단락 맨 끝).
  - 열린 이슈(미처리): #21 Jev 타임아웃 UI·[Dusk.wiki] 자리표시자(건의), #20 긴 채팅 임베딩 모바일 멈춤.
  - 남은 것: 안내서 docs/site/guide의 '기억 옵션' 28곳(릴리스 때 같이), 요청에 연결 정보 넣기(캐시 영향 검토 필요)는 안 함.

## [배포] 12-01 장기기억 1.0.6 (애드온만) — 신고 #54 재확인
- Gemini 판정이 요청 안의 '[Dusk Memory' 표식에 기대서, 기억 블록 없는 요청(기억 끔·새 채팅·채팅 끔)은 판정 못 함 → 캐시 맞춤 안 켜짐(위키 afterSystem이면 매 턴 깨짐). 앞서 '기억 스위치 꺼도 캐시 맞춤 됨'이라 안내했던 것은 이 고침 전엔 틀렸음.
- 고침: engine/gemtail readLogs(needUsage 인자: 판정만 할 땐 응답 토큰 불필요, 가장 이른 요청), data/gemtail check()는 표식 없으면 st.needle(직전 요청의 내 말)로, track도 sentAt·needle 남기고 판정 호출(기다리지 않음). tests/gemtail 2개.

## [릴리스] 12-01 v2.3.1 + 장기기억 1.0.5 — 신고 #54
- 끌 때 정리: 2.3.0 main.js onUnload 코드가 legacy 분기에만 들어가 있었음(일반 경로 미등록) → 되돌리고 일반 경로에 data/unloadclean.js(미리 받은 문서·querySelectorAll 한 번·동시 remove, RisuAI 1초 제한) + fabhub.docNow. tests/unloadclean.
- 모델 호출 표시: 모델 이름 getDatabase(aiModel) 못 읽음 → settle 때 getFetchLogs로 engine/turndone modelFromLogs(표시만; Gemini 전용 프롬프트 처리 142·145행은 캐시 원칙상 그대로 둠). 완료: quietMs 기본 null → quietWait(최대 청크 간격×3, 4~15초), 완료 뒤 출력 오면 재개, afterRequest(비스트림)면 300ms. tests/turndone·turninfo.
- 위키 위치: settings.js에 'afterSystem'일 때 캐시 안내(기본값 그대로).

## [배포] 12-01 장기기억 1.0.4 (애드온만) — 신고 #52·#53
- #52: 상태창 '20XX년' → cycle-tracking 기본 연도 2000(연도 모름) → scenepanel dateLabel이 2000년이면 월·일만(요일도 뺌). tests/memextra.
- #53: 간단 설정 '내 API'는 주소 빈 값 저장 → potModels가 기본 주소 안 채움 → People metric 등 'Endpoint와 Model' 오류. engine/potmodelsfill.js(potModels + withDefaultBaseUrl, 본체 v2.3.0 export) → memoryturn syncPot. tests/potmodelsfill.
- #54(본체 쪽, 미처리): ①인물 위키 위치 기본값 '시스템 프롬프트 뒤' 캐시 ②모델 호출 표시 모델 이름 '알 수 없음' ③응답 중 '완료' 먼저(조용한 시간 판정) ④플러그인 끄면 떠 있는 버튼 남음 — RisuAI unloadV3Plugin은 콜백을 1초만 기다림, main.js onUnload가 fabHub.hide 대기 + 여러 번 왕복. 사용자 결정 대기.

## [배포] 12-01 장기기억 1.0.3 (애드온만) — 긴 창 스크롤 보강
- 사용자 재제보(임베딩 창 '고급'까지만 보이고 안 움직임). 받는 기기가 1.0.0이었을 가능성 큼(6시간 주기 → 홈 → 애드온 → 업데이트 확인으로 바로 받음).
- 보강: memaddoncss `.rb-modal{overflow-y:auto;align-items:safe center;padding-bottom:max(20px,env(safe-area-inset-bottom))}` + 창 `touch-action:pan-y`. e2e run-embed-banner에 '아주 낮은 화면'(360×420)·창 끝까지 굴려 닫기 버튼 닿는지 추가.
- 못 막는 경우: 호스트가 플러그인 창(iframe)을 보이는 화면보다 크게 잡으면(모바일 100vh) iframe 안에선 알 수 없음 — 실기기 확인 필요.

## [배포] 12-01 장기기억 1.0.2 (애드온만) — 기록은 한국어로
- engine/recordlang.js: RECORD_KO(한국어로, 이름·인용은 원문), recordKoOn(inject.recordKo 기본 켬), withRecordLang(Writer 단계만), customWithLang. memoryturn stageCall에서 Writer(기억 기록기·위키 Writer)만 끝에 붙임(Director 영어 메모 규칙 유지), 예전 경로 memoryrunner input.custom·recordKo → memoryprompt 1·2단계. 설정 guidesui recordKoRow, featurefind, 안내서 #record-ko.
- 1.0.1(긴 창 스크롤)은 사용자가 끊기 직전 이미 addons 브랜치에 올라감.

## [배포] 12-01 장기기억 1.0.1 (애드온만)
- 신고: 임베딩 켜기 창이 낮은 화면에서 잘려 갇힘. 원인: .rb-dialog에 높이 제한·스크롤 없고 .rb-modal은 가운데 정렬만. 고침: memaddoncss `.rb-modal>.rb-dialog{max-height:100%;overflow-y:auto}`(코어 안 고침), embedmodal·renderMemory에서 ensureMemAddonCss. e2e run-embed-banner에 '낮은 화면'(390×560)·창이 화면 안 확인 추가(고치기 전 모바일에서 실패 재현).
- 코어 다른 화면의 긴 창도 같은 문제일 수 있음 — 장기기억 화면을 한 번 열면 이 스타일이 붙어 함께 나아짐. 코어 styles.js 근본 수정은 다음 본체 릴리스 때 검토.

## [릴리스] 12-01 v2.3.0 + 장기기억 1.0.0 · 프로바이더 0.2.12 · 기억카드 0.1.13
- 사용자 지시로 배포. CHANGELOG 맨 위 v2.3.0 / 장기기억 1.0.0 / 프로바이더 0.2.12(Gemini 캐시) / 기억카드 0.1.13(공용 코드만). 아카 글 docs/arca/memory-1.0.0.html(+img/memory-1.0.0).
- 실기기 확인은 못 함(시험판 test-25·비용 상자·provider-manager 실사용). 남은 일은 아래 각 절 그대로.

## [다음 세션 시작점] 12-01 응답 비용·아낀 값
- engine/costcalc.js: usageExtra(출력·생각·캐시 쓰기·OpenRouter usage.cost, outHasThink), compactPrices(OpenRouter /api/v1/models → id:[prompt,completion,cacheRead,cacheWrite]), priceFor(이름 맞추기: models/·제공자/·날짜·점/줄표), costOf(입력·출력·합계·아낌, reported면 OR 값), money.
- data/prices.js: createPrices(nativeFetch GET, pluginStorage dusk.prices.v1, 24시간, 실패 시 옛것). gemtail.readLogs가 usageExtra를 함께 돌려줌. data/cacheview: rec에 out·think·cacheWrite·cost·price, wire()로 data-dusk-copy 클릭(그려질 때마다 다시, 옛 연결 뗌), say·copy·prices 옵션(addons/memory/index.js에서 넘김).
- 상자: summary=캐시%·이번·아낌 / 열면 costLines + 복사 버튼 / 안쪽 details '상세 정보'에 진단 + 전체 선택 pre(복사 막힐 때).
- provider-manager(Yumi 1.21.0): addProvider + nativeFetch. Risu beforeRequest 리플레이서는 형식 분기 전(request.ts:239)이라 캐시 맞춤 적용, 세 호스트 모두 플러그인 nativeFetch도 요청 기록에 남음. 원본 RisuAI는 스트리밍 응답을 'Streamed Fetch'로만 기록 → 토큰 못 읽음(Pocket·Bard는 됨).
- 캐시 영향 없음(표시·가격표 GET만).

## [다음 세션 시작점] 12-01 성인 무작위: 남·여 창
- engine/adultseed: normalizeSeedOpt.by = {m,f}: {on, desire%, kink%, off[]} (기본 켬·100·예전 off 복사), sideOf(opt,g)(모름=둘 다 켜짐·낮은 확률·off 합침), poolOf/pickable(g), rollAdult(name,r,opt,gender) — 확률은 별도 난수 dusk-adult-rate:이름(100%면 예전과 같은 항목). seedWikiCandidates genderOf, reroll gender. data/adultseed·adultreroll이 genderOf(f,doc) 넘김.
- 설정 창 adultseedmodal: 여자·남자 segmented, 창마다 사용·확률 칸·항목 칩. 창 폭: .rb-dialog max-width 440px가 막고 있었음 → .rb-seed-dlg max-width:none, 860px·flex-shrink:0(줄 겹침).
- e2e run-adultseed: 남·여 창 확인으로 고침. Jev 공급자 항목 2개 실패는 변경 전부터(별도).
- 캐시 영향 없음(기록 내용만, 새 인물 등장 때).

## [다음 세션 시작점] 12-01 연애 범위(신고: 남캐인데 모든 남캐·동물이 호감)
- engine/romancescope.js: normScope(기본 hetero·gl 켬, bl 끔), genderByName(위키 Character 문서 genderOf·actor:user·orient), pairAllowed(성별 모르면 허용), scopeRule(꺼진 조합만 고정 문장 + 동물 반함 금지).
- 기록: memoryapply attrAllow → applyEmo에서 막힌 쌍 attraction 증가 버림(runner가 inject.romance 전달). 넣기: buildBlock scopeAllow → emoLines(끌림 값 제거)·romanceLines(끌림·짝사랑·어색함·질투·연적·전 애인·비밀 연애 줄 거름). data/memoryinject에 scopeRule 한 줄(heart 다음).
- 설정 inject.romance {hetero,gl,bl} — guidesui romanceRow·mhome, featurefind '연애 범위', tests/romancescope.test.js.
- 한계: 성별 모르는 인물(예: 까마귀)은 끌림 제한 없음 — 규칙 줄의 '동물은 반하지 않게'로만 막음. 이미 쌓인 끌림 값은 안 지움(보내지만 않음). 섞인 마음(heartInject)은 손대지 않음.

## [다음 세션 시작점] 12-01 OpenRouter 안내
- OpenRouter 문서: sticky routing 자동(세션 없으면 첫 system·첫 대화 해시, 옛 대화 빼기로 바뀜), session_id 있으면 첫 요청부터, provider.order는 sticky 끔. 계정 단위라 같은 값 공유 가능.
- 호스트: Pocket·Bard 모델 프리셋 additionalParamsText·커스텀 모델 params에 붙음, 내장 OpenRouter 모델엔 안 붙음(RisuAI만 applyAdditionalParamsToAll). 플러그인은 allowedDbKeys에 없어 대신 못 씀 → 사용자 안내만(cacheview.js 설정 안내, sid 없을 때만).
- 남은 선택지: Dusk 프로바이더(OpenRouter)면 session_id 자동 붙이기(build.js) — 사용자 결정 전.
- 원본 RisuAI 소스: ~/dev/RisuAI(얕은 복제).

## [다음 세션 시작점] 12-01 신고 #46~#50 처리(커밋)
- B1 historytrim: fold 한 번 + 지울 줄 표시 후 한 번에(keepOf), budgetMs 1500·timedOut → memoryinject 기록. 캐시: 시간 제한에 걸리면 checked(확인 개수)를 채팅별 trimMemo에 {until, limit}로 기억 → 같은 경계 동안 limit로 고정(매 턴 같은 결과), 경계 옮기면 다시 잼. tests/historytrim-speed.test.js
- B2 embed: onBatch 묶음별 반영, 256조각(<fid>.xx)+목록(<fid>.m), 예전 키는 옮겨 쓴 뒤 삭제, persist는 진행 중 임베딩 끝난 뒤, jobKey에서 need.length 제거, 묶음마다 abort 경쟁, bytes(). careui 크기 조각 합산. tests/embed-shards.test.js
- B4 memlog explain 검열 규칙: 글 어디든 + 거절 문장. B3 main.js onUnload: fabHub.hide + body 직속 x-dusk·fab·stealth 요소 지움(주기 작업 정지는 안 함).
- 채팅별 기억: memoryState(idx,chaId,chatId) chat-off, setMemoryForChat, switches.state/setMemory(chatId), mhome·runner gate·memoryinject compose. 인물 위키(potState)는 채팅별 끔 미반영.
- #49 mhome 최근 기록 '수정'(recentOf에 key·id).
- [다음에] 옛 대화 처리 단계 빼기(신고 #50 건의 2, 사용자 결정 12-01: 다음에): 지금 방식(요청 직전 trimCovered, B1 고침)을 기본으로 두고, 처리 단계 빼기는 기본 꺼짐 시험 옵션으로.
  1) addRisuScriptHandler("process")에서 요약으로 덮인 메시지면 "" 반환(조건문 안 씀 → 응답 속 }} 문제 없음). 판정은 메시지 ID·해시 표(번호 안 씀 → 긴 채팅 자르기 문제 없음). 처리된 글(CBS·정규식 적용 뒤)과 해시가 안 맞을 수 있음 → 처리 글 기준 해시 따로 기억 등 확인.
  2) 경계는 지금처럼 묶음(step=keepTurns) 단위로만 옮김(캐시 깨짐 횟수 같게). 켜져 있으면 요청 직전 빼기는 남은 것만.
  3) 1만 턴 시험 채팅으로 비교 측정: 요청 나가기까지 시간·캐시 적중률(Gemini 4 이어붙이기 포함)·빠진 턴 수. 좋으면 신고자에게 커스텀 애드온 시험판.
  예전 2.2.11~2.2.29 process 방식(gateProcess)을 뺀 이유는 memoryinject.js 223~231행 주석.
- 남은 것: #49 설정 통합(말투 3곳) 설계, #40 Firefox 재현. e2e run-memed 4개·run-mem-trim은 변경 전에도 실패(별도).

## [다음 세션 시작점] 12-01 허브 신고 확인
- #48 고침(aitools toolsFor: 위키 흐름 꺼져 있으면 setPotAll(true) 후 apply, 안내 문구 변경) + tests/aitools-flowoff.test.js.
- #43(Writer 300초 제한 초과)·#39(v2.2.66, 애드온 업데이트 실패) = 안내 대상. 성인 항목은 1단계 기록 호출에 함께 실려 그 호출이 실패하면 같이 멈춤.
- #40(속마음 켜면 3글자마다 줄바꿈, Firefox 161) 미재현: Chromium에선 정상. Playwright Firefox 설치 필요(사용자 허락 대기). 의심: thoughtIcon의 <details style="display:inline-flex">.
- #46·#47·#50은 Proton Drive 링크뿐이라 안 열어 봄.

## [다음 세션 시작점] 12-01 버릇 교정 3단계 도구 완료(실측 전)
- tools/quirk-probe.mjs: 버릇 박힌 장면 3개(scholar 안경·데이터 / pup 꼬리·팡팡·밈 / echo 메아리) × 이어 쓰기 4턴, 끔/켬, 코드 판정(버릇 수·메아리·순서 같음). --dry(지시 블럭만) · --mock(가짜 응답, 흐름 시험) 확인함. 실측은 OPENROUTER_API_KEY 필요 → 아직 안 함.
- 감지 보강: 꼬리 패턴 사이 말 허용, 메아리에 4글자 조각 비율(ECHO_COVER 0.3, 입력 15자 이상) 추가 — 말 바꿔 되풀이도 걸림.
- 다음: 실측(node tools/quirk-probe.mjs --n 3) 결과 보고 지시 문구·기준 조정. 그 뒤 사용자 사전 UI·입력 전처리.

## [다음 세션 시작점] 12-01 버릇 교정 2단계 완료
- quirks.js quirkInject(채팅 key별 메모리 쉬는 턴, 리롤은 다시 넣음) → data/memoryinject.js 마음 줄 다음(기억 블록 안 = §3). 이번 내 입력 빼고 직전 응답·그 앞 입력 비교, 로어 20000자로 현대 배경 판단.
- 설정 inject.quirks(기본 켬) guidesui quirkRow·mhome, featurefind '버릇 교정', CHANGELOG·안내서 memory-guides#quirks.
- 다음: 3단계 고정 장면 시험 도구(heart-probe 방식, 켬/끔 비교). 그 뒤 사용자 사전 편집 UI·입력 전처리(설계 3·4).

## [다음 세션 시작점] 12-01 버릇 교정 1단계 완료
- src/engine/quirks.js(순수 감지기: 낱말 사전·메아리·순서 고정·밈+현대 배경 예외, REST_TURNS·최대 3줄) + tests/quirks.test.js 6개. 아직 어디에도 연결 안 됨.
- 다음: 2단계 [Dusk · style check] 주입(§3 뒤쪽, heartinject 방식 참고, rested 상태 저장), 3단계 고정 장면 시험 도구.

## [다음 세션 시작점] 12-01 버릇 교정 시작 전
- 커밋 7f0b4ddb까지. 시험판 test-addons/memory-test-25.dka + dusk_atelier-test-25.js(순서 보강·일반 연결·위키 제자리·효과 없으면 원래 순서) — 실기기 확인 대기.
- 다음: 장기기억 '버릇 교정'(설계 addons/memory/FEATURES.md 끝). 1단계 engine/quirks.js 감지기+시험, 2단계 [Dusk · style check] 주입, 3단계 고정 장면 시험 도구. 코어 안 고침, 코코아 탭 그대로.

## [다음 세션 시작점] 12-01 순서 보강·일반 연결 (커밋 전)
- 일반 연결도 캐시 맞춤(data/gemtail usable = getFetchLogs만). 사용자 결정.
- 순서 보강: engine/gemtail LABEL(§1 ref 위키·모듈 / §2 sys 앞에서 옮긴 volatile / §3 note Dusk 글), tagged(), LAYOUT 목차 system(맨 앞 system 묶음 뒤, 매 턴 넣음 — 생겼다 없어지면 캐시 깨짐), untail이 둘 다 되돌림. appendledger는 §줄을 첫 블럭에만, LEDGER_SHORT에 'not the user's words'.
- ① 안 바뀌는 위키 제자리: wikiStay(STABLE_RUN 5턴 같으면 keepWiki). 자리 바꾸는 턴마다 캐시 1번 깨짐 — 실측으로 득실 확인 필요.
- ③ 효과 없으면 원래 순서: data/gemtail MISS_RATIO 0.05·MISS_RUN 3·FALLBACK_TURNS 15, read()에서 옮긴 턴 판정, 캐시 진단 '효과가 없어 원래 순서로 보냄'.
- 비교 시험 결과(12-01, LoCoMo 대화0 152문항, gemini-3-flash flex, 임베딩, 최근 8K, 각 1회): 원래 90.8 · 보강 없는 변환 90.1 · 보강 변환 88.8%. 서로 한쪽만 맞힌 문항이 양방향 5~8개씩이라 차이는 잡음 범위(1회 측정). 변환이 답을 나쁘게 한다는 증거 없음, 보강(§3+목차)이 낫다는 증거도 없음. 메인 비용 0.77 / 0.34 / 0.28달러(원인 미확인). runs/c0-cmp-*. LoCoMo는 위키·로어북이 없어 ①③·§1·§2는 못 잼.

## [버전 계획] 12-01 사용자 결정
- 0.4.0 작업은 **본체 v2.3.0 + 장기기억 1.0.0**으로 낸다(지금 package.json 2.2.44·memory 0.4.0은 임시).
- 시험에 쓴 코어가 v2.2.44 기준이라 최신 릴리스 v2.2.73(origin/main·origin/0.4.0)보다 174커밋 뒤처짐(src 118파일). 이 브랜치(dev-0.4.0)는 미커밋 변경 다수 + 커밋 20개. 최신 코어를 합친 뒤 시험판을 다시 만들어 실측할 것. 겹치는 미커밋 파일: data/memoryinject.js·engine/featurefind.js·ui/screens/memory/mhome.js.
- 지원 범위 메모: 캐시 맞춤은 getFetchLogs + (RisuBard 또는 chat.useModelPreset)일 때만. PocketRisu(소스 ../PocketRisu, 12-01 분석): getFetchLogs 있음(권한 fetchLogs, 서버 요청 기록 최근 20개·본문 포함, 설정 requestLogEnabled 끄면 빈 기록), URL은 origin+경로만 남겨 /models/gemini… 판정 가능, chat.useModelPreset 있음, beforeRequest 리플레이서가 모델 프리셋 분기 전에 돌아 Dusk 훅 적용, Gemini 어댑터가 system을 systemInstruction으로 모음(RisuBard와 같은 문제→맞춤 필요). 자체 명시적 캐시(cachedContents, TTL 600초, 앞부분 3번 연속 바뀌면 그 채팅 끔)도 있어 앞부분 고정이 그쪽에도 도움. 응답 본문의 사용량 기록 여부는 미확인 → 실기기 확인. Copilot은 모델명 gemini…면 맞춤은 들어가나 캐시 이어짐·캐시 토큰 보고 미확인.

## [다음 세션 시작점] 12-01 Gemini 4 캐시 — 시험판 24로 5·6턴 연속 84% 확인(gemini-4-hydrogen, OpenRouter vertex 고정)
- 동작 구조(모두 장기기억 애드온, Gemini 확인 요청 사본만): keepsent(보낸 글 유지) → volatile 이동 → fitGemini → appendledger(Gen4만: Dusk 블럭 그 턴 자리 고정 + 고정 지침·감싸개 태그 뒤 지침 글 앞으로).
- ① 토큰 줄이기 일부 끝(12-01): 줄 중복은 원래 빠짐 + 앞 블럭에서 본 머리줄은 짧은 이름만([Dusk Memory — …] → [Dusk Memory]), 두 번째 블럭부터 머리말 LEDGER_SHORT(tests/appendledger 13번째). 블럭 합계 한도는 기존 90K자 유지(낮추면 새로 시작이 잦아 캐시 손해) — 실측 후 판단. 시험판 미제작.
- ② 새로고침 대비 끝(12-01): data/gemtail restore/persist — pluginStorage 'dusk-cache-ledger' {v:1,chats:{key:{at,gemini,model,ledger,sent,kept}}}, 최근 5채팅·60만 자 넘으면 오래된 채팅부터 버림, 0.8초 모아 저장. sent는 되살린 메시지+최근 8개만(engine/keepsent sentToJSON, keepSent가 keys 반환), ledger는 ledgerToJSON/FromJSON. 저장된 gemini·model로 새로고침 뒤 첫 요청부터 맞춤(모델을 바꾼 직후 한 번은 옛 판정으로 맞출 수 있음, 다음 확인에서 바로잡힘). 실기기 미확인.
- ③ 끝(12-01, 사용자 지시): choicelift.js·tests/choicelift.test.js 삭제, engine/gemtail untail의 선택지 복원(CHOICE_TAG) 제거.
- 다음 할 일: ④ 응답 아래 버튼(캐시·로어북)이 가끔 안 생김 — 드물면 보류.

## [실사용 시험 중] 12-01 (시험판 test-addons/memory-test-13.dka + dusk_atelier-test-13.js, 체크리스트 HandOff/REAL-TEST-0.4.0.md)
- Gemini 4: 코드 지원(gemplan geminiCacheKind implicit·min 4096, 판정 버전 무관). 문서: Gemini 4는 implicit만(명시적 X), 95% 할인, 새 턴 2,050토큰 미만이면 직전 끝 2,050토큰 정가.
- 실측 1건(OpenRouter·vertex 고정·gemini-4-hydrogen·3번째 요청): 캐시 0%. 보낸 순서 첫 차이 18번째는 정상(</Past conversations>는 프리셋 추가 지침, 대화가 붙은 자리). 원인: 모은 기준 system 33→19칸(인물 로어 대거 꺼짐) → volatile '절반 넘게 바뀌면 초기화'에 걸림 → 고침: 사라진 글은 세지 않고 지금 글 중 새것이 절반 넘을 때만 초기화(tests/volatile 8번). 재측정 필요.
- 실측 2(시험판 12, gemini-4-hydrogen, 5·6번째 요청): 캐시 12%/11%, 같은 앞부분 26.8K/39.6K인데 캐시는 둘 다 7,980(≈system). 첫 차이 = 직전 응답 끝 <AOS> 선택지(봇 정규식이 최근 응답에만 남김). 고침: engine/choicelift.js(liftChoices: 최근 응답 선택지 → 마지막 내 말 앞 [Dusk · choices…] user, 예전 응답에 선택지 남아 있으면 안 함 / restoreSent: 다음 턴 봇이 지운 글이 공백·태그만 다르면 지난번 보낸 글로) + untail이 그 응답 끝으로 되돌림, data/gemtail shape에서 Gemini 확인된 요청만. tests/choicelift 5개. 시험판 14.
- 실측 3(시험판 14, 3번째 요청): 첫 차이가 새 대화 붙은 자리로 이동(선택지 수정 효과), 같은 앞부분 27K인데 캐시 0 → Gemini 4는 직전 요청 전체 단위(끝 2,050만 허용)로 확정적 정황.
- 12-01 이어붙이기(Gemini 4 전용, 기본 켬 inject.appendCache): engine/appendledger.js(TAIL 글을 대화 끝 = 마지막 대화 메시지 뒤·감싸개 앞에 블럭으로, 지난 턴 블럭은 그 턴 유저 메시지 앞에 글자 그대로, 앞 블럭에 있는 줄은 뺌, 첫 대화 키가 바뀌거나 지난 키가 없어지거나 90K자 넘으면 새로 시작, 리롤은 이번 블럭만 교체). 모델은 readLogs.model → st.model, isGen4. 기록은 기기 메모리(새로고침하면 한 번 새로 시작). 패널에 '이어붙이기 블럭 N개'. tests/appendledger 8개. 시험판 15. 실측·답변 영향 미확인. 남은 것: 기록 저장(새로고침 대비)·옛 대화 빼기와 함께 쓸 때 매번 새로 시작되는지.
- 실측 4(시험판 16, 3번째 요청): 갈라진 뒤 남은 글 11칸 약 3,365토큰 = 프리셋 고정 지침(Feedback 1,294·Warning 299·Note 114·Tags 100·미표시 3칸 ~1.5K)+감싸개+내 말, Dusk 글 0. 캐시 7,980 고정. 가설: 끝 2,050 허용(TokenSaver도 대화 뒤 글을 끝에 둠) → 고정 지침 옮기기(appendledger statics: 대화 뒤 user 칸 중 400자↑이고 직전 요청에도 글자까지 같던 것만 대화 감싸개 여는 칸 앞으로, 둘째로 볼 때부터). 시험판 17. 이걸로도 7,980이면 '엄격 일치' 쪽 → 1/12 명시적 캐시까지 이어붙이기 끄기 권장.
- 실측 5(시험판 17, 4번째): 고정 지침은 옮겨짐(남은 글 목록에 없음). 그런데 첫 차이가 다시 직전 응답 <AOS> → choicelift가 "예전 응답 하나라도 선택지 있으면 건너뜀"에 첫 인사말이 걸림 → 바로 앞 응답 기준으로 좁힘(첫 응답은 인사말로 보고 무시). 감싸개 태그 붙은 칸은 안 옮김(18). 시험판 19.
- 실측 6(시험판 20): 45%는 gemini-3.8-flash(블록 캐시, 예상대로) — Gemini 4 미확인. 선택지 옮기기 이유 "최근 응답에 선택지 없음" → 프리셋 대화 뒤 assistant 칸을 최근 응답으로 잡음(추정) → 채팅 표식(memo) 있는 응답만 보게 고침. 시험판 21.
- **실측 7(시험판 21, gemini-4-hydrogen, 5번째): 캐시 39,046/39,122 성공. 남은 글 1,988토큰 → "끝 2,050 허용" 확정.** 6번째는 직전 응답 <tip>(봇이 최근만 남김) 때문에 놓침 → choicelift BLOCK에 tips 추가. 여유 확보: 감싸개 태그로 시작하는 큰 칸(</Current Input> Warning·</Others Info> Note)은 태그만 제자리, 지침 글만 앞으로(appendledger parts). 남은 글 고정분: 프리셋 끝 assistant 칸 <termination…>(1,442)+No harms(71)은 미리 채우기라 안 옮김. 시험판 22.
- 12-01 유저 결정: 태그 목록식 선택지 옮기기(choicelift, <tip> 추가 뒤에도 21의 5턴이 <tip>으로 깨짐) → 태그 무관 "보낸 글 유지"(engine/keepsent.js: 최근 6개 채팅 메시지, 지난번 보낸 글에서 최대 8군데·30% 이하 지워지기만 했으면 보낸 글 그대로, recordSent는 apply·track이 실제 보낸 요청으로 12개). gemtail에서 liftChoices·restoreSent 연결 해제(choicelift.js 파일·untail의 choices 복원은 남김 — 파일 삭제는 사용자 지시 필요). 패널 "보낸 글 유지 N개". 시험판 23.
- 실측 8(시험판 23, gemini-4-hydrogen): 4번째 83%(44,058/44,554, 보낸 글 유지 1개, 남은 글 1,599). 5번째 13% = 4번째에 되살린 응답(대화 23)이 keepSent 최근 6개 범위 밖으로 밀려 봇이 지운 모양으로 돌아감 → 범위 제한 없앰(기록 있는 메시지는 계속), recordSent는 지금 대화에 없는 기록을 지우고 400개까지. 패널이 원문 조각(<AOS>)을 그대로 출력해 봇 화면 정규식이 선택지 상자로 바꿔 깨짐 → diffLines 출력 < > → ‹ ›. 시험판 24.
- 추정(미확인): Gemini 4는 직전 요청 전체 단위로 캐시하고 끝 2,050토큰만 봐줌 → Dusk가 마지막 내 말 앞에 넣는 글(기억 ~5K)이 2,050을 넘으면 선택지를 고쳐도 system만 걸릴 수 있음. 확인 실험: 장기기억 끄고 3턴. 맞으면 Gemini 4용 뒤쪽 글 배치 설계 필요(뒤로 보내면 입력 건너뛰던 부작용 있었음).

## [이어서] 마음 충돌 엔진 4단계까지 (2026-12-01, dev-0.4.0, 미배포·주입 없음)
- 설계: addons/memory/FEATURES.md '마음 충돌 엔진 설계'. 1단계 끝: src/engine/mixedheart.js(findClash 5종·maskOf 5종·heartOf 관성·pickHeartLine 시드/쉼·heartLine) + tests/mixedheart.test.js 15개. 아직 어디서도 import 안 함.
- 2단계 끝: src/data/heartlines.js HEART_LINES(5×5, 칸당 3, 영어 행동 문장) + 시험 1개.
- 3단계 스크립트: tools/heart-probe.mjs(고정 장면 4개, 줄 없음/있음 N번, 판정 mixed·named·over, [Affection: N] 태그 유지, 입력·출력 토큰 비교, 저장소 안 건드림, --dry). 
- 3단계 결과(12-01, gemini-3-flash flex, 중립 카드+같은 기억, 4장면×5): 없음→있음 mixed 3.4→3.95 · natural 4.05→4.85 · follow 2/20→18/20 · 감정 이름 6→0 · 과장 0 · 태그 40/40 · 입력 +39.5·출력 +10.6토큰 · $0.053. 약점 party(follow 3/5): '둘만 있을 때·나중에' 문장은 그 장면에서 못 보임 → 그런 문장 5개 교체(재실험 안 함). 키: ~/.config/dusk-locomo.env를 set -a로 읽어 실행.
- 4단계 끝(기본 켬, 사용자 결정 12-01): src/engine/heartinject.js(heartSignals: pairView 감정·intimacyOf·rifts·beliefs·exp, wiki.people.profiles[id].axes 표현 직접성−(경계−50)/2, nsfw[id].human.trigger 낱말이 최근 글에 있으면 회피, life.p.fat≥70 피곤, 장면 3명↑ 남 앞 / heartInject: 인물별 가장 센 충돌, 상위 2명, 관성·쉼은 채팅 key 메모리 — 폴더에 쓰지 않음). memoryinject humanSection 바로 뒤(기억 블록 글 안 → 캐시 경로 같음), 설정 inject.heart(guidesui heartRow, mhome 기억 옵션), featurefind '섞인 마음 (겉과 속)'. 시험 tests/heartinject 8개. e2e featurefind·memextra 통과. 실제 리스·실제 캐시 표시로는 미확인.
- 사용자 결정(12-01): 성인 장면에도 넣음(막는 조건 없음, 시험으로 고정) · 유저→인물은 inject.meDoc 켜졌을 때만(heartInject user 옵션, 유저는 성격 축·민감 주제 없이 감정·관계만).
- 남은 것: 5 마음 탭 '지금 마음' 카드 · 바꾼 문장 5개 재실험 · 유저 줄이 유저 행동을 대신 쓰게 만드는지 실제 확인.
- (옛 계획) 4 folder→입력 어댑터(pairView·rifts·beliefs·humanitems trigger·lifeView)+memoryinject humanSection 뒤 주입(inject.heart 기본 꺼짐) → 5 마음 탭 카드·featurefind.
- 캐싱 답변 영향 측정은 사용자 판단으로 보류. tools/locomo/run.mjs에 --fit 옵션만 남김.

## [먼저 읽기] 캐싱 작업 요약 (2026-12-01, dev-0.4.0, 커밋·미배포·푸시 안 함)
- **결정·실측·한계는 `HandOff/MEMORY-DECISIONS.md` 끝 ‘캐싱 작업 결과’.** 아래 ‘Gemini 캐시’ 절은 시간순 작업 기록이라 앞쪽 항목의 추측은 뒤에서 뒤집힌 것이 있다.
- 구조: memoryinject.beforeRequest → data/lasthook.js(맨 뒤 훅) → data/gemtail.js(apply 기억 있음 / track 없음) → engine/gemtail.js fitGemini(빈 칸 빼기 → 위키·모듈 안내를 마지막 내 말 앞 → [Dusk…] user로) + engine/volatile.js(바뀌는 system). 표시는 data·engine/cacheview.js, 비교는 engine/reqdiff.js, A/B 스위치 dusk-cache-fit.
- 배포하려면 **본체와 장기기억 애드온을 함께**(lorelog·turninfo·main·addons·gemplan이 코어), 프로바이더 애드온은 gemcache 글 빠짐 때문에 함께.
- **배포 전 필수**: 답변 영향 측정(켬/끔 비교, LoCoMo) · 호감도가 다시 바뀌는 턴·토글을 끄는 턴·10턴 넘는 지점 실측 · 공식 장기기억과 시험판이 같이 켜졌는지(위키가 두 번 들어간 흔적, 원인 미확인).
- 다음 후보: Dusk 프로바이더 OpenRouter에 채팅별 session_id·Claude cache_control(build.js, 승인 필요) · Claude 표시 위치(이야기 시간 켜면 입력비 113.8→21.1% 시뮬레이션) · OpenAI 5.6 prompt_cache_options · e2e run-mem-trim·sdstudio·addons-top·addons-ui는 이 작업 전부터 실패 · cellarupdate 시험 3개는 간헐 취소(전부터).

## Gemini 캐시 (2026-11-30, dev-0.4.0, 미배포)
- 고침: gemcache `tailOf`(캐시 밖 앞쪽 system → user, 예전엔 build.js가 systemInstruction으로 올린 뒤 지워 글이 빠짐: 이야기 시간·주사위·하이파·beforeLastUser 기억·수동 마커) · `GEMINI_DEFAULTS.grow` 14000(저장된 4500은 옛 기본값으로 보고 올림) · 최근 3턴 간격 가운뎃값(`gap`)으로 slow면 안 만들고 연장은 max(180초, 간격×1.5) · 설정의 afterSystem 안내. 테스트 tests/gemcache-tail.
- gemplan.js는 코어 공유 모듈 → grow·slow·연장은 **코어 릴리스가 있어야** 적용, tailOf는 프로바이더 애드온만으로 적용.
- 시뮬레이션 입력비(생성·보관 포함, Flash 3.8/Pro 3.1): 2분 68/74→47/51, 5분 71/83→49/60, 8분 74/93→52/68, 15·40분 120/145→100/101%. 실제 API 미측정.
- **RisuBard 모델 프리셋 Gemini 맞춤(유저 결정: 전원에게 fetchLogs 권한 물음)**: engine/gemtail.js(tailToUser·untail·readLogs)·data/gemtail.js(애드온 전용) → memoryinject.beforeRequest 끝. 프리셋 어댑터가 모든 system을 앞으로 모아 앞부분 12.4% → 대화 뒤 system을 user로 보내 80.4%(시뮬레이션, 답변 영향 미측정). 플러그인은 모델을 못 봄(allowedDbKeys에 aiModel 없음, 본문 훅은 프리셋 경로에 안 불림) → 기억이 든 요청의 기록 주소로 판정. 채팅별·메모리에만, 첫 요청은 그대로, 3분마다 다시 확인, 최대 1.5초(늦으면 그 뒤 안 기다림). 켜는 조건: bardWiki 또는 chat.useModelPreset. 장기기억 애드온만 배포하면 됨. 한계: 메모리 훅보다 뒤에 붙은 훅의 system은 안 바뀜, 기억이 안 들어간 요청은 안 바꿈, 전역 lock으로 프리셋인 PocketRisu는 못 알아봄. 테스트 tests/gemtail. 실기기 미확인.
- **응답 아래 캐시 상자**: engine/cacheview.js·data/cacheview.js(장기기억 애드온 전용, dusk-cache-log 200개). gemTail.setOnSent → output 조용해진 2초 뒤 gemTail.read(0·3·8·20초 재시도) → 실제 토큰(Gemini·Anthropic·OpenAI 호환) → 로어북 상자 아래 holder div를 채움(리스바드는 x-dusk 속성을 지우고 클래스에 x-risu-를 붙임). 캐시 진단도 실제 값. 코어 turninfo는 RisuBard에서 여전히 어림을 안 함.
- 11-30 시험 피드백: 변환(tailToUser)은 **Dusk 글([Dusk …])만**(남의 형식 지시까지 user로 옮기면 상태창 태그가 깨질 수 있음 — 유저가 새 채팅에서 [Affection Tag Line]·[Status Tag Line] 깨짐 제보, 그 채팅은 기억이 없어 변환 전이었을 것으로 추정, 원인 미확인). 기억이 없는 요청도 gemTail.track + needle(유저 말)로 캐시 상자를 보임.
- **[진행 중] 실기기 12-01: 시험판 5에서 세 턴 캐시 94·0·0%** — 첫 턴(변환 전)만 높고 변환 뒤 0. 변환이 원인인지 미확인. engine/reqdiff.js로 실제 보낸 두 본문을 비교해 캐시 상자에 ‘처음 달라진 곳’을 보임(시험판 6). 결과 보기 전에는 변환 효과를 실측으로 말하지 말 것.
- **94·0·0 원인 확정(시험판 6 진단)**: 유저 프리셋은 OpenAI 호환 형식(URL에 모델 없음) → Gemini로 못 알아봐 변환이 한 번도 적용 안 됨. 프리셋 앞쪽에 user 칸이 있어 인물 위키가 60칸 중 5번째에 들어가 같은 앞부분 1,681토큰(<4,096). 고침(시험판 7): 본문 model로 판정, 모듈 호환 안내([Dusk · module images])도 위키처럼 마지막 유저 말 앞으로. 실측 대기.
- **시험판 7 실측(12-01, google/gemini-3.8-flash, OpenAI 호환)**: 같은 앞부분 1,681 → 16,848(2턴) → 19,574(3턴), 처음 달라진 곳은 대화 끝인데 2·3·4턴 캐시 0(4턴 비교값은 못 받음). 프리셋이 대화 뒤에 약 40칸·2.3만 토큰을 둬 상한 약 46%. 남은 의심: OpenRouter 제공자 바뀜(추측) → 시험판 8이 주소·제공자·session_id를 보임. 기억 없는 턴도 fitGemini(모양 통일).
- **실측(12-01)**: OpenRouter 크레딧·Vertex 고정·flex. 첫 턴(같은 요청을 여러 번 다시 보낸 것)에서 32,714토큰 캐시 확인 → 경로는 동작. 이어지는 턴은 0. 의심: OpenRouter가 system을 앞으로 모음 → 시험판 10 diffHoisted로 확인. Vertex 3.8 Flash 자동 캐시 최소 6,144.
- **실측 정리(12-01, 시험판 10, OpenRouter→Vertex 고정·session_id·flex, 같은 설정)**: 새 턴 6번째 60%+(바뀐 system 없음), 7번째 0(호감도 system 0→5), 8번째 12%=8,179(인물 로어북 교체), 9번째 0(로어북 교체). 실제 캐시가 ‘system을 모은 기준’(44,585/15,989/12,200/12,250)을 넘은 적 없음 → OpenRouter가 system을 앞으로 모은다는 강한 정황. 5번째는 최대 출력을 바꿔 제외. 리스바드 OpenRouter 프리셋: Provider Preferences 칸 = provider 안쪽 JSON, 추가 파라미터 칸 = 한 줄에 key=value(형식이 틀리면 조용히 무시).
- **시험판 11(유저 승인)**: engine/volatile.js — 지난 요청과 비교해 바뀐·새로 생긴·사라진 system 글을 지문(숫자 뺀 첫머리 120자)으로 기억(봇별 dusk-cache-volatile)하고, 대화 뒤면 제자리 user, 앞·사이면 마지막 내 말 앞 user. 키로 켜지는 로어북은 첫 요청부터. 첫 system 칸·[Dusk…]·절반 넘게 바뀐 요청은 제외. 남은 것: 실측, 답변 영향 측정, 커밋(미커밋).
- **시험판 9(12-01)**: 8b 실측에서 5번째 칸이 0자 system → replaceWikiMarker를 두 번 거치면 앞서 넣은 위키가 빈 칸으로 남는 것을 재현 → fitGemini가 빈 system 칸을 뺌. OpenRouter·제공자 Google·세션 고정 없음 확인. 누가 두 번 부르는지는 미확인.
- **시험판 6(12-01)**: engine/reqdiff.js(지난 4개 요청과 비교·요청 모양)·cacheview verdict(글/모델/시간/설정/명시적 판정)·캐시 진단 칸의 A/B 스위치(dusk-cache-fit)·진단 복사(글 빼고/조각까지). 실제 토큰은 가장 이른 기록에서(뒤의 보조 호출과 안 섞이게). **순서 버그 고침**: data/lasthook.js 맨 뒤 훅에서 변환(Symbol dusk.lastHook, 코어 ctx.watchReplacers). 남은 것: 모듈 호환 안내(대화 앞, 매 턴 바뀜)·[Dusk.memory] 자리표시자 앞쪽·리스바드 12개 자르기/옛 원문(호스트 설정, 플러그인이 못 바꿈).
- **인물 위키(유저 지시: 켜도 캐시가 돼야 함)**: gemtail.moveWiki가 RISUPOT 위키·정리 노트 system을 요청 사본에서 마지막 유저 말 바로 앞 user로 옮김(Gemini로 확인된 요청만, pot 파일은 안 고침, 기억이 없는 요청도 track에서). 시뮬레이션 11.8 → 76.5%. 답변 영향 미측정. 실기기 첫 값(11-30): 2턴째 입력 40,121·캐시 0(위키를 켠 것으로 보임, 옮기기 전 판).
- **토글 로어북**: engine/lorelog.js isToggleLore(본문이 통째로 토글 조건 안) → w "토글", 로어북 상자·로그 화면에서 따로 세고 청록색. 코어라 본체 릴리스 필요. 예전 기록은 그대로.
- 커스텀 애드온 2MB 제한 없앰(data/addons.js).
- Claude 표시 위치(이야기 시간 켜면 입력비 113.8→21.1%)·OpenRouter Claude cache_control 안 들어감·OpenAI 5.6은 안 고침(Gemini 먼저, 유저 지시).

## 장기기억 개선 이식 (2026-11-30, memory-followup → dev-0.4.0)
- **결정·근거·측정법은 `HandOff/MEMORY-DECISIONS.md`.** LoCoMo 네 대화 547문항 다수결: 옛 기준 84.8 → 87.2%(풀컨텍스트 86.8, 입력 약 1/4).
- 들어온 것: 원문 조각·요약 기록 날짜 고침(rawrecall `sceneDates`, memoryinject `toldOf`), 새 순위(글자 무게 0.3·k20·이웃 상위 2·최대 60·2,200토큰), 이름 통일(`rawUserName`, 조각 `find`·`h0`), **토큰 절약 모드 제거**, 실제 날짜 붙이기(`absDates`, 때를 물을 때만·기본 켜짐), Jev 섞기 옵션(`rawRerankMix`, 기본 꺼짐), LoCoMo 시험 도구(동시 질문 버그 고침).
- 라이선스: 분석·AI에 넣기·학습도 허락 필요(LICENSE·README·start.html·build.mjs).
- 뺀 것: 충분성 검사(followup). 끝난 것: 속성 칸 버그, 다시 생성 때 앞 상태 복귀, 임베딩 알림 띠, 날짜 붙이기. **남은 것: 실제 리스(RisuAI·RisuBard·PocketRisu) 화면 확인, 푸시·main 머지·릴리스(유저 지시 대기), 속성을 블록에 넣을지(기록 프롬프트부터), 최종판 9번 정답률 재측정(약 $0.31), 긴 롤플레이 대 풀컨텍스트 측정(미측정, MEMORY-DECISIONS 끝). 브랜치는 푸시 안 됨(이 맥에만). npm test가 한 번 2,121로 적게 나옴(실패 0, 이후 6번 2,124, 원인 모름).**
- **캐싱 작업을 시작하면 먼저 `HandOff/MEMORY-DECISIONS.md`의 ‘캐싱 작업 전에 읽을 것’(건드리면 안 되는 부분)을 읽는다.**
- 원문 회상 전용 정리(`cleanForRecall`: 안 고른 선택지·HTML 주석·팁 + 사용자 정규식). 테스트 tests/recall-clean.test.js. 조각 크기 360→작게는 LoCoMo 재확인에서 기준 미달이라 안 넣음(MEMORY-DECISIONS).

## dev-0.4.0 (2026-11-29, memory-followup 7450a618에서 분기) — 장기기억 0.4.0 (미배포)
- **원문 근거(Librarian System 참고, 우리 방식)**: 꾸밈(HTML 태그·생각 글·상태창·줄 배치)만 고친 응답은 같은 근거로 → 기억이 고아로 지워지지 않고 다시 분석하지 않음. 본문이 바뀌면(수정·리롤) 지금처럼 고아.
  - 파일: src/engine/memanchor.js(애드온 전용: contentHash = cleanForMemory 후 공백 뺀 해시, rescueAnchors(folder, messages, index) = c 있는 앵커로 옛 h→새 h 짝을 찾아 h·hash·완료 목록을 바꿈) · memoryrunner anchor에 c, reconcile 앞 rescue(206·320) · memoryload(이어받기·loadReconciled) · people.js 고아 정리. 코어 memoryreconcile·chattext는 그대로(본체 번들 변화 없음 → 장기기억 배포만 필요).
  - 한계: c는 0.4.0 이후 기록부터(옛 기록은 예전처럼). id 없는 옛 메시지는 같은 자리일 때만. 기록 없이 완료 목록만 있는 응답은 꾸밈 수정 시 다시 분석됨. 정규식 전처리(regexui)로 지운 부분은 c에 포함됨(사용자 정규식은 해시에 안 넣음).
  - 테스트 tests/memoryanchor-content.test.js. 실기기 미확인.
- **성적 취향 장르 로어**: src/engine/genrelore.js(BUILTIN_GENRES = adultseed 분류 11개와 1:1, matchGenres(항목 문장 ×3 + 키워드 2자 이상), desireTexts(프로필 sexualDesire·paraphilia + 뺀/되돌린 것 말고 후보), genreSection(장면 인물·maxPer 2·토큰 400), genrePrompt/parseGenre) · src/data/genrelore.js(pluginStorage dusk.genreLore 3초 캐시, writeGenreWithAI runAITask mode model|submodel) · memoryinject humanSection 뒤에 넣음 · src/ui/screens/memory/genremodal.js(기억 옵션 줄 #rb-genre-row) · featurefind 항목(본체 파일 — 다음 본체 릴리스 때 검색에 보임). 테스트 tests/genrelore, e2e run-genrelore(14). 기본 켜짐(맞는 장르 있을 때만 들어감). 실제 모델로 AI로 쓰기·장면 효과 미확인.
- 참고: e2e run-adultseed는 이번 작업 전부터 6개 실패(이상성향 끄기·저장·Jev 줄).
- 함께 들어감: memory-followup 브랜치의 충분성 검사(memoryinject followup, 기본 꺼짐) 커밋 안 된 작업.
- 남은 아이디어(Librarian 참고): 재생성 갈래별 리비전 태그, 예산 부족 시 덜어 내는 순서.

## 2026-11-30 · 0.4.0 (미배포, 버전 안 올림)
- 신고 #44: 기록기 past 줄을 '본문·입력·로어북에 명시됐을 때만'으로(성격·나이로 짐작 금지). nsfwlife: L.pastIgnore·b.userSet이면 past 보고 무시, lifeView도 숨김, 횟수 0인 상대는 목록에서 뺌. lifecards 몸·마음 고치기: 성인 프로필 past 상대도 보이고 '지우기'(pastIgnore).
- 신고 #45: memlog explain — 'API 키가 비어 있음'(리스 보조 모델이면 보조 모델 설정 안내).

## 2026-11-29 · feat/rune-overlay (v2.2.73 + memory 0.3.76)
- app.js ctx.dialogAnywhere(fn(host)): Dusk 창 숨긴 채 root만 보이고 showContainer — 루네 창을 리스 화면 위에 바로(예전 본체면 Dusk 창 열고 띄움). mainDom 직접 그리기는 입력칸 값을 읽을 길이 없어 안 씀.
- askui: 묻는 모델 dusk.rune.model = submodel(기본)|model|dusk(정리 노트). runeask RUNE_LORE 성격·말버릇·금지어·예시 대화 4개, [표정:…] → splitMood로 얼굴.

## 2026-11-29 · feat/memory-0.3.75 (v2.2.72 + memory 0.3.75)
- engine/memcare.js: NPC 후보함(folder.extra.npc, droppedInfo·noteCandidates, 5번째 제안), findSplits/mergeSplits(emo·talk·faces·extra.ties, {{user}}/유저 이름), healthOf. memoryturn: dropCreates 지점에서 후보 저장, care(실패 기록 1·5·20분 자동 다시, retryNow, pending).
- ui/screens/memory/careui.js(기억 돌보기, 기억 홈 바로가기), askui.js(루네에게 묻기, 막대 'ask' 칸 order 25·기억 홈), engine/runeask.js(RUNE_LORE·searchMemory·askMessages).
- 응답 언어 inject.lang=en → 기억 블록 끝 LANG_NOTE_EN.
- 연동: duskbridge addMethod(+globalThis.__duskBridge, dusk.addons), data/memorybridge.js memory.* 22개, docs/interop/dusk-api.md.
- [ ] 실기기: 막대 세 번째 칸이 Dusk 창을 연 뒤 루네 창을 띄우는지, 외부 플러그인에서 memory.search·ask 호출

## 2026-11-29 · feat/report-shots (v2.2.71 + 허브 0.6.0)
- 신고 사진: ui/shotpack.js packShot(긴 변 1600, 세로 2.5배↑는 폭 1080, WebP 0.8→0.7→0.6 / JPEG, 1MB 넘으면 0.75배씩), bugreport.js 첨부·붙여넣기·썸네일, hub.js sendShot(신고 키). 허브 POST /api/report-shot(키 확인·1시간 안·1MB·3장·매직 바이트), GET /api/admin/shots/:no/:i(로그인), 상세 화면 사진, done 30일 뒤 삭제(6시간마다), 신고 삭제 시 파일도, 디스코드엔 장수만.

## 2026-11-29 · fix/v2.2.70 (v2.2.70 + memory 0.3.74)
- GitHub #21: jevmodal 기다리는 시간 칸(timeoutMs). wiki-retrieval WIKI_PLACEHOLDER [Dusk.wiki]·stripWikiPlaceholder, replaceWikiMarker(…, role), inject.wikiRole(설정 화면), memoryturn에서 위키 안 넣은 턴에도 자리표시자 지움.
- featurefill: autoFill(confirmPrevious에서, 채팅당 20분 1회, inject.autoFill=false면 끔), botContext(설명+인물 이름 나오는 로어북), race는 모든 인물(인간 포함), filled.raceNames로 새 인물만 다시. 예전 filled.race만 있는 채팅은 그대로.
- castfilter loreCast: 로어북 영문 이름 hangulReadings를 키로.
- [ ] 로어북에 없는 지어낸 NPC는 loreOnly(기본 켜짐) 때문에 여전히 문서 안 생김 — 기본값 결정 필요
- [ ] 매 턴 기록기의 race 줄은 여전히 최근 대화만 봄(덮어쓰기로 틀리는지 확인)
- [ ] #40 파이어폭스 줄바꿈 재현 못 함 · #43 Writer 300초 초과(모델 속도)

## 2026-11-29 · fix/report-35-41 (v2.2.69 + memory 0.3.73 · cards 0.1.12 · innerthought 0.1.6)
- #41: innerthought words() — 해시 조각(숫자 있는 hex)이 섞인 이름이면 숫자 없는 hex 조각(bfab)도 버림(cleanEmo·emotionWords·assetEmotions).
- #38: gaugeIdea에 who, 이름·설명은 일반적으로. design()에 scope(all|이름들) → all이면 특정 인물 언급 금지. 상세 정보 탭 제안 카드에 '이 인물만'.
- #35: setTalk/setFace가 같은 쌍의 별칭 키 기록을 지움(dropAliases), setTies(…, K)도 같은 쌍 정리, tiesWith는 잠긴 me 기록 우선. writer-apply: manualEdited 섹션은 자동 기록이 덮어쓰지 않음(수정 창 문구도 바꿈).
- #42: pairView feelOf — 같은 쌍 emo 기록이 여럿이면 log 최신순으로 고름. 저장 키가 {{user}}/유저 이름으로 갈라지는 근본 원인은 남음.
- GitHub #20: embed.js — 버킷별 unpack 캐시(vecOf), 벡터 저장 1.5초 모아 폴더당 하나씩(persist).
- [ ] #40 파이어폭스 속마음 켜면 3글자마다 줄바꿈 — 재현 못 함(details inline-flex 의심)
- [ ] #42 근본: emo 저장 키 별칭 합치기 + 기존 데이터 정리
- [ ] GitHub #20 나머지: inject.raw UI 토글, current()·main-wiki-hook 타임아웃

## 2026-11-27 · fix/report-29-31 (v2.2.68 + memory 0.3.72 · aibuild 0.1.12 · easylore 0.1.1, 미배포)
- PocketRisu 1.18.0 dbWrite 임시 대응: `src/data/dbwrite.js`(main.js에서 모든 쓰기 감쌈) — 메뉴 등록 뒤·첫 쓰기 전 requestPluginPermission("dbWrite") 한 번(반환값 무시), 묻는 동안 읽기 대기, 같은 대상 쓰기 직렬화, 오류에 dbWrite 있으면 한 번 재시도(채팅은 메시지가 늘었으면 안 함), 최종 실패는 한국어 안내. 포켓리스가 규칙을 고치면 지워도 됨.
- 호감도 HUD: 봇 쓰기 성공 뒤 설정 저장. 에셋 폴더 삭제/이동/삭제·모듈 '이 채팅에서 해제' 오류 처리.
- 신고 #29: memoryfile planRemap/listLocalChats — 다른 기기 파일을 봇·채팅 이름·채팅 ID로 맞춤, 여러 채팅 파일도 열린 채팅에 넣을 기억 고르기.
- 신고 #30: 로어북 '여러 개 고르기' 버튼 노출, '규칙 한 번에 바꾸기'(ui/screens/lorebulk.js, engine bulkRule), 규칙 scanTag(태그 안만, JS·Lua 동일). enableRule/disableRule은 engine/lorerules.js로 옮기고 editor.js에서 다시 내보냄.
- 버그 신고 → '버그 신고 · 기능 건의'(건의는 글 앞에 [기능 건의] 붙여 허브 형식 그대로).
- 사용자 요청(업데이트 로어 합치기): engine/textmerge.js mergeKeepMine(줄, 줄이 3개 이하면 문장 단위 LCS; 내 글만 있는 덩어리=유지, 새 글만=넣기, 둘 다 바뀐 자리=내 것). tideplan canMerge/mergedLore/applyMerges, legacy 비교 화면 choice "merge"·미리보기·'고친 로어북 모두 합치기'. 기준은 지문뿐이라 진짜 3-way는 아님(기준 글 저장은 남은 일).
- 신고 #32: castfilter inCast 키는 이름 앞(startsWith)만, 인물 삭제가 people 기록도 지움(기록만 있는 인물도), 호칭 여러 개·상황별(callForms/callPhrase, setTalk 120자).
- 신고 #31(Proton 문서, ~/.cache/ms-playwright 헤드리스 크롬 + /tmp/r5s playwright-core로 읽음): data/domlisten.js listen/runOffs — 상태창(cardoverlay: 이름 span 고유 ID·sweep, 스트리밍 중 안 닮, 열기 seq, 닫을 때 card-ov 모두 지움), aistopbtn·retrytoast·hostupdate·floatbtn·watch(캐릭터 추가 창) 리스너 떼기. duskbridge·애드온 업데이트 확인은 숨김 중 쉼. charimg 썸네일 80개 LRU, turninfo Set 정리.
- [ ] 실기기 확인: PocketRisu 1.18.0 권한 창, 순정 RisuAI 3일 재확인 타이머 갱신 여부

## fix/report-20-21 · 11-25 신고 #20·#21 → v2.2.62 + 장기기억 0.3.69 + 인물 속마음 0.1.4
- #20: innerthought assetEmotions(에셋 → 감정 낱말만)·cleanEmo(화면 이름표만, 저장 글은 그대로). #21: inject.wikiPosition → replaceWikiMarker 세 번째 인자(기본 afterSystem). 신고 창에 아카 #번호 안내. 테스트 tests/report20-21.test.js.

## fix/report-19 · 11-25 신고 #19 → 장기기억 0.3.68
- scenenow.js: 이어지는 장면(changed=false)의 sc.when을 버려 시간이 멈췄다 → scene.nowWhen(when은 시작 시각 그대로). sceneOf·previousScene.when이 nowWhen 먼저, 뒤로는 안 감(자정 넘김만). 손으로 고치면 nowWhen 지움. 리롤·삭제해도 nowWhen은 안 되돌림. 테스트 tests/report19.test.js.

## fix/report-18 · 11-25 장면 상태창 이름 → 장기기억 0.3.67(미배포)
- linkHtml chip/pid: 알약은 summary에만, 펼침 summary에도 data-pid·dusk-pid → cardoverlay가 화면 위 창으로 띄우고 펼침 칸(dusk-pcb-)은 감춤. namelinks checkSpans 5·10·20초, 이름을 찾으면 화면 위로 복귀, 내용 없음(null)은 실패로 안 봄. ::before 고정 막은 리스 메시지 층에 갇혀 쓰지 않음.

## fix/report-18 · 11-25 신고 #18 → 인물 속마음 0.1.3(미배포)
- innerthought.js fix(): 값 안의 <img="…">·'>'·굽은 따옴표·&lt;·dusk_thought·안 닫힌 태그를 바로잡아 읽음. 신고자의 실제 응답은 못 봄. 체내 정액량은 다시 보내 준다고 해서 안 고침(위키 문서 없는 인물은 기록 안 됨 — 확인 거리). 테스트 tests/report18.test.js.

## fix/erosync-retire · 11-25 → v2.2.61
- addons.js RETIRED: boot에서 erosync 코드·인덱스 삭제(저장 값 erosync_*·dusk.erosync.* 유지, 커스텀 애드온은 안 건드림). publish-addons: 버전이 그대로인 애드온은 직전 공개본 유지(heldAddons).

## chore/addons-keep3 · 11-25 jsDelivr 50MB 초과
- addons 브랜치가 220MB라 jsDelivr가 새 파일을 403으로 거부. tools/addons-prune.mjs: 애드온마다 .mjs 최근 3개(addons/history.json 순서), 45MB 넘으면 배포 중단. 손으로 addons 브랜치에 올릴 때도 pruneModules를 쓸 것.

## fix/report-13 · 11-25 신고 #13·#14 → v2.2.60 + 장기기억 0.3.66
- #13: chat-scope scopeIsCopy(분기 표식 → 목록 위쪽이 사본), 갈라진 범위 키 = chat.id(겹치면 새 id), memoryrunner splitCopy(위키 꺼진 봇도 기록 전에 가름), adoptFolder가 위키 scope.chatKey도 바꿈. 이미 섞이거나 빠진 기록은 자동으로 되돌리지 않음.
- #14: turninfo 표시 훅이 배경 HTML에도 불려 claimDice가 주사위를 줌 → 지금 채팅의 글인지 확인(inChat). 저장된 잘못된 기록도 안 보임.
- #15~17: 신고자가 안 고쳐도 된다고 함(페르소나 없는 장면의 AI 오판) — 안 고침. 테스트 tests/report13-14.test.js.

## fix/report-22-24 · 11-26 신고 #22·#23·#24 → v2.2.63 + 장기기억 0.3.70
- #22: 모든 페르소나 이름을 나로 묶던 것 → engine/pastpersona.js liveUserNames(username·고른 페르소나만), data/liveusernames.js. 코어 usernames.js userNameList는 그대로. 이미 합쳐진 기록은 안 되돌림.
- #23: 코드 버그 아님 — 보조 모델이 미성년 관련 성적 내용 거절. recorder ask()가 거절 문장·안전 필터 오류를 `검열:`로 알리고 재시도 안 함. 나이 판정 코드(people-metric-ai)는 사용자 결정대로 그대로 둠.
- #24: nsfwcard 편집창(flex column)에서 textarea가 0px로 줄던 것 → styles.js #rb-nsfw-editor>*{flex-shrink:0}.

## fix/report-11-p2 · 11-24 신고 #11 남은 P2 → 장기기억 0.3.65(애드온만)
- peekIndex(읽기 전용 — 고치면 안 됨) · scenes bySit · affhud 캐릭터 공유(3초) · cardoverlay 키 해제 · settings 숫자 조용히 저장 · personv2 acc 지연 부착 · relmap glow. 테스트 tests/report11-p2.test.js.
- 보류: 요청 직전 위키 가드(다른 채팅 기록 위험, 호스트 범위 조회 API 확인 전), watch·위치 메타(호스트 API 필요), 훅 순서·Cellar·bridge(이득 미측정), mdetail 직렬, subtabs·icons 지연, 글꼴, scenes 점진 생성·레거시 해시. Android Firefox 두 번째 글자 재현 못 함.

## fix/report-12 · 11-24 신고 #12 → 장기기억 0.3.64(애드온만)
- useralias.js: 이름 표·로마자 읽기, foldUserNames(기록기 줄의 이름 칸 → {{user}}), 나 화면 ‘나의 다른 이름’(folder.userAliases). 이미 갈라진 위키 문서는 자동으로 합치지 않음(인물 합치기).

## remove/report-chat · 11-24 채팅 기능 제거 → v2.2.59 + 허브 0.5.0
- 커뮤니티 규정 때문에 사용자가 제거 결정. 다시 만들지 말 것. /api/chat은 410. 옛 대화(reports.json의 chat)는 지우지 않고 어디에도 보여 주지 않는다.

## fix/report-11 · 11-24 신고 #11(성능 2차) → v2.2.58 + 장기기억 0.3.63
- baseApi 등록표(addonscope) · 게이지 첫 표시(gauge firstView) · prefs.noteUi/flushUi · 기록·기능 찾기 입력 칸 유지 · 관계도 유휴 정지(canvas activity/wake) · 설정 병렬 읽기 · relmap 선표시 · 시작 상태 무변경 저장 생략 · hub 본문 제한 · 일기 시각. 테스트 tests/fix-report11.test.js.
- 같은 릴리스: cyclegender.js(TS 월경), useradult.js(나의 욕망·이상성향 f.userAdult), DOM append null 3곳. 테스트 tests/adult-ts.test.js.
- 남음(P2): affhud 캐릭터 공유, main-wiki-hook 가드, peekIndex, cardoverlay keydown·속성, mdetail 직렬, 훅 순서·테마 DOM·Cellar, watch 요약, personv2 지연 생성, scenes 묶기, settings redraw·글꼴·bridge, 메타 조회, 관계도 gradient. Android Firefox 2번째 글자 증상은 재현 못 함.

## fix/report-10 · 11-24 신고 #10 → 장기기억 0.3.62
- recorder.js plainLines: 1단계 답이 JSON {"lines":[…]}이면 nsfwFrom·humanFrom·extraFrom·driveFrom·women 선언이 0줄이던 것(parseLines·cycleFrom만 풀어 읽었음). nsfwturn applyLifeTurn: cursor가 없으면 life.turn·0으로 반영. 테스트 tests/fix-report10.test.js.

## feat/report-chat · 11-24 신고별 채팅 → v2.2.57 + 허브 0.4.0
- 롱폴링(/api/chat), reportchat.js, 나가기·다시 채팅. 모바일 종이 안 보이는 원인은 못 찾음.

## fix/report-7 · 11-24 신고 #7 → v2.2.56
- 상태 칩(turninfo.js): setInnerHTML이 x-dusk를 지워 빈 칩이 쌓이던 문제. 요소를 직접 만들고 차례로 그린다.

## fix/report-6 · 11-24 신고 #6 → v2.2.55
- 업데이트 비교 화면: safeDiff 상한, 표시 20만 자, 사본 업데이트 다시 그릴 때 봇 재사용. OOM은 재현 못 함(신고자 확인 대기).

## fix/report-5-p3 · 11-24 신고 #5 2·3차 → v2.2.54 + 장기기억 0.3.61
- settlescope.js: settle 뒤 주기·호감도 동기화는 위키 런타임 범위로 폴더 1번만 읽음(캐릭터·채팅 통째 읽기 4번 제거, 쓰기 전 same() 확인) · namelinks/charimg: 썸네일은 화면 위 방식이면 상태창 열 때(0.7초 상한), 펼침 방식은 그대로 · cardoverlay: 통합 사전 검색 + 2.5→5초 간격.
- 테스트 tests/report5-phase3.test.js · memoryturn.test.js settle 4건(옛 코드는 채팅을 바꾸면 다른 채팅 감정이 섞였음). 위키 가드·인덱스 파싱은 안 바꿈.

## fix/report-5 · 11-24 신고 #5 성능 2차(미배포 · 1차는 v2.2.53 + 장기기억 0.3.60)
- lorerules prepareReroll: getCurrentLorebookEntries가 있으면 규칙부터 보고 없으면 채팅을 읽지 않음, 표시 때 위치 묻기는 합침 · apiread: baseApi로 원본·애드온 api가 읽기를 공유 · startgate.js + addons.boot({onIndex,onSettled}): 장기기억이 켜질 때까지 표시를 통틀어 최대 3초 기다림(넘기면 원문, 다시 그리기는 없음).
- 테스트 tests/report5-phase2.test.js. 배포할 때 버전·CHANGELOG를 올릴 것.

## fix/report-4 · 11-24 신고 #5 성능 1차(미배포)
- memoryrunner recentCheck: next면 채팅 읽기 전 종료 · memorystore3 raw 캐시: TTL은 완료부터, 읽는 중 공유(60초 상한) · addons/memory watchPersona·autoMergeSame: peekFolder로 먼저 보고 바뀔 때만 updateFolder(personas.js personaNeedsNote) · affhud tick: 켠 HUD가 없으면 통째 읽기 생략(settle은 호감도·주기 동기화 때문에 유지) · floatbtn(코어): 이동 리스너는 누르는 동안만, hide에서 모두 해제.
- 테스트 tests/report5-perf.test.js. 배포: 코어 2.2.53(floatbtn·종) + 장기기억. 운영 허브는 0.3.0으로 교체함(AUTO_UPDATE=0 — main에 0.3.0이 들어간 뒤 다시 켤 것, 안 그러면 0.2.0으로 되돌아감).

## fix/report-4 · 11-24 허브 신고 상태 알림(미배포 · 허브 0.3.0)
- 허브 server/dusk-hub/hub.cjs: onReport가 확인 키(r.key, 12바이트 base64url)·changedAt·reply 저장 → {no,key,changedAt}. `POST /api/report-status {keys}` → [{key,no,status,reply,changedAt}](내용 없음, safeEq 비교, IP당 30/시간). 관리 PATCH reply(한 줄 300자)·상태 바뀔 때 changedAt. 관리 목록·PATCH 응답에서 key 빼고 hasKey만. 관리 화면 신고 상세에 ‘답장’ 칸. VERSION 0.3.0(0.2.0부터만 자동 업데이트 — 운영 허브가 0.1.0이면 한 번 직접 교체).
- 플러그인 src/data/hub.js: REPORT_STATUS·hasUnseen(순수), sendReport가 기기 저장소 dusk.hub.mine에 {no,key,at,title} 30개까지, checkReports({force})(하루 1회 dusk.hub.mineChecked, 신고 없으면 안 보냄)·myReports·markSeen·onReports. src/ui/screens/reportbell.js: 헤더 종(app.js rb-spacer 뒤) — 신고 없으면 숨김, 시작 30초 뒤 확인, 새 소식 점, 누르면 강제 확인 후 목록·답장 → markSeen. 아이콘 bell(icons.js), CSS styles.js .rb-bell*.
- 검토 수정: 종은 reportBell(() => ctx)로 만들고 main.js가 ctx.reportBell.attach(hub)(ctx 선언 전 접근으로 앱이 안 켜지던 문제). markSeen(보여 준 목록)은 서버 changedAt으로 기록, 확인 실패는 하루를 쓰지 않고 1시간 뒤 재시도·화면 안내, 신고와 확인이 겹쳐도 덮지 않음.
- 테스트 tests/hub.test.js 5건·reportbell.test.js 1건. 안내서 faq.html 질문 1개. CHANGELOG는 버전 섹션이 없어 안 씀(배포 때 함께).
- 미확인: 실제 허브 서버·리스 화면에서 종 모양(e2e smoke 4건 실패는 이전부터). 옛 신고(키 없음)는 종에 안 나옴.

## lore-lua (2026-11-23, regress-rename e1c7c040에서 분기) — 로어북 규칙 Lua 엔진 · **v2.2.44 릴리스**(아카 글 docs/arca/lorelua-2.2.44.html + img/lorelua-2.2.44/, e2e run-lorelua)
- **11-24 버그리포트 → v2.2.45 + 장기기억 0.3.56 배포(minCore 2.2.45)** · HOT_RE 2차 좁힘 뒤 허리를 흔들·하나가 되어·되었다+침대는 다시 잡음.: ① memorybutton.js 재수출만 하던 MEMORY_BUTTON_KEY·loadMemoryButtonOn을 import 후 export(부팅마다 ReferenceError) ② namelinks userish: fresh currentChat·getChatFromIndex 대신 캐시된 cur + readChat(공유), 첫 표시는 charOf에서 읽은 캐릭터의 열린 채팅으로 유저 글 목록 ③ apiread read(…fresh): fresh도 읽는 중인 같은 요청에 합류, memoryswitches fresh도 readChar 경유 ④ lorerules onDisplay: 출력 훅이 있으면 새 출력·입력·채팅 위치 변경 때만 리롤 준비 ⑤ gauge ensureView 진행 중 promise 공유 + memorystore3.peekFolder(같은 원문 파싱 재사용, 읽기 전용) ⑥ addons.adopt 기능별 표시 dusk.addon.adopted.v2.<id>(옛 전체 표시는 LEGACY_ADOPTED 6개만 끝난 것으로) ⑦ 성인 기록: memoryturn nsfw를 rawSnapshot도 보도록(봇별 공통 설정 commonByBot이 꺼져 있으면 화면에선 켜져도 기록 0) · act 줄 times(횟수, actTimes 1~20) → tickLife가 times만큼 셈 · NSFW_LITE_STAGE1에 act 줄 · HOT_RE 완곡 표현·“N번 했다” 추가. 테스트 tests/fix-1124.test.js·addons·nsfwlife. 애드온 dist는 다시 빌드 안 함(배포 때 build-addons + 장기기억 버전 올리기). 실기기 미확인.
- **목표**: Dusk 로어북 규칙(da_rule)을 봇·모듈 트리거(Lua)로 같이 넣어 플러그인 없이 동작 + Dusk로 열면 그대로 편집. 원본은 da_rule, Lua는 결과물.
- **실행 시점(확인)**: Lua onInput·listenEdit('editInput')은 로어북 조립 전, onStart는 후. RisuBard 소스(index.svelte.ts loadLoreBookV3Prompt 2194 < start 2986, DefaultChatScreen 810 input) + PocketRisu 실기기 시험(LORE in=1 st=0). editInput은 이번 입력 글을 받고 setChatVar 권한 있음. RisuAI 원본은 미확인.
- 파일: src/engine/lorelua.js(loreLuaData·buildLoreLua·syncLoreTrigger·luaCoveredRids·unsupportedRules, LUA_ENGINE = lorerules evaluate·applySets·evalExpr + data/lorerules decide·prepare 이식) · editor.js(로어북 탭 ‘플러그인 없이 동작’ 버튼, commit 때 syncLoreLua) · data/lorerules.js(Lua가 맡은 rid는 JS가 건너뜀 luaCovered 15초 캐시, da_state f·t는 맡은 rid만 바꾸는 mergeHist) · tests/lorelua.test.js(wasmoon으로 JS와 상태 비교: 5 시드·리롤·이름 경계 3종, ../RisuBard/node_modules/wasmoon·public/lua/json.lua 필요, 없으면 skip)
- **PocketRisu 실기기 통과(11-23)**: 시험 모듈(마리·카페 set +1·호감 var≥2·비밀 once)이 단계마다 맞게 켜짐, 마지막 턴 비밀=0(한 번만 지킴), dl_aff=4(카페가 scan 4 범위의 이전 메시지·응답에 남아 2~5턴 모두 켜짐 — JS와 같은 정상 동작).
- 다시 생성도 PocketRisu에서 dl_aff 그대로(4) 확인.
- RisuAI 원본: 사용자 확인으로 포켓리스와 같은 동작(트리거·로어북 순서) — 따로 시험 안 함.
- **기본 켜짐(11-23)**: 끈 봇·모듈만 pluginStorage `dusk-lore-lua-off`(`chaId:…`/`id:…`)에 기억. 편집기 commit·열 때(낡았으면)·내보내기(modules.js exportRisum, dev.js exportFull·exportCharx → data/lorerules.withFreshLoreLua)에서 fixRegexKeys(loredusk keyOnlyPlan 중 regexOff만, 규칙 켠 항목만) → syncLoreTrigger. 그룹 채팅(ch.type group)은 luaCovered가 빈 집합 → Dusk가 계산. 괄호 묶은 정규식(/(a|b)/)은 keyFixes가 못 바꿔 경고만.
- 남은 일: 그룹 채팅(Dusk 없을 때) 직전 결정 유지 · 바꾸지 못한 정규식 · 두 엔진이 섞이면 p/b(리롤 대비)가 겹칠 수 있음 · 리스 안에서 키를 고치면 Dusk로 열거나 내보낼 때까지 Lua가 낡음

## regress-rename (2026-11-20, addon-rebuild 79a777a에서 분기) — **v2.2.22 + 장기기억 0.3.23(11-21, 버그리포트)** · v2.2.21 + 0.3.22(11-21)
- **[이어서 할 일] 인물 속마음 보기 애드온 0.1.0 (미배포, 11-23 기준)**
  - 파일: addons/innerthought/index.js(훅·설정 창·ext svc innerthought) · src/engine/innerthought.js(순수 함수) · tests/innerthought.test.js · tests/e2e/run-innerthought.mjs(22개) · 안내서 docs/site/guide/innerthought.html
  - 동작: beforeRequest로 메인 모델에 안내(인물당 최소~최대 0~5, 행동·대사 바로 뒤에 `<dusk-thought name emo img>`) + 인물별 실제 이미지 목록(assetList: 봇+켜진 모듈, 인물당 40·전체 2400자). 지난 응답 태그는 요청 사본에서 뺌. display에서 태그 자리에 💭 아이콘(details inline) → 누르면 반투명 생각 풍선 + 이미지(img= → imgtagfix.resolveTag, 없으면 pickImage 짐작, 출력 방식 detectStyle 기본 `<img="">`, 감정 이미지는 `{{emotion::}}`). 스트리밍 중 안 닫힌 태그는 숨김.
  - 장기기억 연동(0.3.55에 배포됨): 캐릭터 상태창 ‘속마음’ 탭 = svc.tabFor(이름들), 채팅 메시지에서 모음(저장 안 함, 리롤 안전), namelinks 키에 svc.rev()
  - 배포 상태: addons.src.json 목록에서 빼 둠(배포 때 다시 넣기: `{ "id": "innerthought", "name": "인물 속마음 보기", "category": "memory", "version": "0.1.0", "minCore": "2.2.42", "hooks": true, "desc": … }`). addons 브랜치엔 dist/innerthought.js 파일만 있고 목록엔 없음. 시험판: 잠깐 목록에 넣고 build-addons → `node tools/custom-addon.mjs innerthought` → test-addons/innerthought-test.dka → 목록 원복 후 build-addons
  - 미확인·남은 일: 실제 리스·실제 모델에서 확인 안 함(모델이 img=·위치를 지키는지, `<img="">`/`{{emotion::}}`가 details 안에서 그려지는지, 사파리 summary 삼각형). 사용자 시험 결과 받아 고친 뒤 배포. featurefind엔 안 넣음(애드온 빠른 설정 줄)
- **11-23 속마음 보기(미배포) 2차**: 아이콘을 태그 자리(그 행동·대사 줄 끝)에 하나씩(renderThoughts/thoughtIcon, details inline) · 이미지: 안내에 인물별 실제 이미지 목록(assetList, 봇+켜진 모듈) → 모델이 img= 고름 → imgtagfix.resolveTag로 실제 이름, 없으면 pickImage 짐작 · 출력 방식 기본 <img="">(detectStyle). 실제 리스·모델로는 미확인
- **11-23 장기기억 0.3.55·쉬운 로어북 0.1.0 배포**. 속마음 보기는 본문 끝 💭 아이콘 → <details> 펼침(renderThoughts/thoughtsBox)으로 바꿈, **미배포라 addons.src.json에서 빼 둠**(배포할 때 항목 다시 넣기: id innerthought 0.1.0 category memory minCore 2.2.42 hooks true). 시험판 tools/custom-addon.mjs innerthought(dist 필요하면 잠깐 목록에 넣고 build-addons)
- **11-23 속마음 보기 애드온 0.1.0(미배포)·빠른 설정 스크롤·이름 클릭**: addons/innerthought(beforeRequest 안내+지난 태그 빼기, display <dusk-thought>→풍선+이미지 detectStyle, ext svc innerthought.tabFor/rev) · engine/innerthought.js · namecard statusCardHtml thoughts 탭(data-tab=t) · namelinks createNameLinks(…, {thoughts}) 키에 rev · 이름 클릭: namecard.pidKey(영문 밖 글자 코드화)·cardoverlay click+pointerup(실제 리스에서 원인 확인 못 함) · 빠른 설정: homegridcss .rb-hw[data-w=qs] overflow hidden, quickset .rb-qs-wrap + .rb-qs-hint. e2e run-innerthought·run-namecard-ov·run-home-quickfab. featurefind는 애드온 빠른 설정 줄이라 안 넣음(오토 스크롤과 같게)
- **11-23 장기기억 수정(미배포)**: 세계 탭 늘 보임(mdetail worldOn=true, worldtab 꺼짐 안내 .rb-world-off, inject.world는 기록만) · profileseed.personaInfo(api, chat) bindedPersona 우선, medoc.syncMeDoc가 getChatFromIndex로 채팅 넘김. 테스트 medoc.test·run-memextra
- **11-23 쉬운 로어북 관리 탭(코어 변경, 미릴리스)**: src/ui/tabs.js에 easylore 탭(plugins와 protlink 사이, addon easylore) · 애드온은 tabs.js(코어 공유)에 자리가 있으면 ext svc easylore + tab, 없으면 addPage(옛 본체 호환, minCore 그대로 2.2.41). featurefind 4항목 + run-featurefind에 easylore 부팅, uimode.test 탭 목록. 안내서 docs/site/guide/easylore.html + addons.html·site.js 메뉴. 아카 글 docs/arca/easylore-0.1.0.html + img/easylore-0.1.0/(shelf·drag·auto·hover·book·book-on·mobile-*). 탭이 보이려면 본체 릴리스 필요
- **11-23 쉬운 로어북 인물 판별·자주 켜짐(미배포)**: easylore.personScore/personOf(프로필 신호·장소/물건 신호·폴더 이름·da_place/aff·장기기억 이름 +5, 칩 override > 점수 ≥2/≤-2 > AI), scan에 person·ek, applyAll persons='p'(인물만). easyshelf 요약 todo(인물)·maybe(애매)·other(아님)·osig(판별 옵션 서명), CACHE_VERSION 2. store: kinds 저장소(o 칩·a AI), memoryApi(ext svc) 인물 이름(지금 채팅 봇만), aiJudge(dusk.ai.run JSON), busyEntries(최근 채팅 40개 중 절반·4번 이상, 펼칠 때 계산)·calmEntry(whole+scan 1, da_easy.calm)·calmBot. 책 쪽: 인물/아님 칩·애매 표시·AI 판별 버튼·인물 아님 접기·너무 자주 켜지는 항목. 캐릭터 탭 버튼(app.state.charSel + go)·찾기 아래 일괄 토글·책 크게·꺼냈다 도는 두 단계 마우스 올림. AI 판별은 e2e 미확인(보조 모델 필요)
- **11-23 장기기억 0.3.52(배포)**: 설정 inject.personaLore(기억 옵션 ‘바꾼 페르소나를 로어북에’, 기본 꺼짐) → 애드온 watchPersona가 바뀌면 personaToLore: db.personas에서 옛 이름 설명 → engine/personalore.personaLoreEntry({{user}}·{{persona}}를 옛 이름으로) → wikilore.upsertWikiLore(표식 da_wiki="persona:이름") → setCharacterToIndex(응답 중이면 건너뜀). featurefind 항목 추가(본체 파일 — 다음 본체 릴리스 때 검색에 보임). 테스트 tests/personalore.
- **11-23 v2.2.42 + 장기기억 0.3.51 + 기억카드 0.1.10 + 프로바이더 0.2.10(장기기억 코어 분리)**: src/ui/memstate.js(mem·fail만 코어, common.js가 재수출) · src/data/memorybuttonkey.js(설정 읽기만 코어, memorybutton.js는 애드온) · RELMAP_CSS는 styles.js에서 빼고 memaddoncss.ensureMemAddonCss가 넣음(relmap.js 맨 앞에서 호출) · build-addons LEGACY_LIB_FULL(common·username·chatload·memorystore·memorybutton — 0.3.50 이하 장기기억이 새 코어에서 켜지게) · 코어에 남은 장기기억: memory/setup·hypamodal(온보딩), memory/skills·skillchat(코코아). **연동 창구** src/data/memoryapi.js: ext svc "memoryApi"(version 1 · currentChat·folder·update·onTurn·people·personas·relations·adult·views) — 연동 애드온은 장기기억 내부 import 대신 이것만. 테스트 tests/memoryapi. e2e memed 28/32는 이전부터(감정 탭 게이지 2건×2).
- **11-23 장기기억 0.3.50(배포 11-23)**: ① nsfwFrom 줄 상한 12→40, memoryturn nsfwQueue 종류별 40/60 자르기 → 한 번에 넣고 NSFW_QUEUE_MAX 400(정액 cum·흔적 mark·act 버려지던 원인) ② buildEnvelope: act sex/climax 있고 lewd 줄 없으면 음란도 +1(recorder.hotQuote 인용) ③ memoryuser.relinkWith가 extra.ties(합침 시 kinds 병합)·extra.marks·extra.outfit도 옮김, peoplemerge.moveDocData(life.p·nsfw 문서 id 이동·sex.n/cum 합산) ④ peopledupe duplicateGroups({exact})·mergeExactDuplicates, 애드온 onTurn에서 autoMergeSame. 테스트 tests/nsfw-lines-limit·merge-relations. ⑤ 페르소나 변경(engine/personas.js notePersona·detachPersona: {{user}} 인물·relinkNames·나 위키 문서 {{user}} 별칭 떼기·actor:user nsfw/life/gender → 옛 문서 id·folder.personas/persona, 돌아오면 재합침) · engine/pastpersona.js(애드온 전용 setPastPersonas·withoutPast — 코어 usernames.js는 그대로, memoryrunner·profileseed·relmap이 이름 목록을 거름) · 애드온 onTurn watchPersona · relmap 노드 persona:true(늘 포함) · canvas 옛 페르소나 고리 제외·가운데 공전·링 중심 원점. 테스트 tests/personas. 코어 번들 변화 없음(relmap·canvas는 원래 애드온 번들) → 장기기억 배포만 필요. 코어에 남은 장기기억 조각: memory/common·username·chatload·setup·hypamodal·skills·skillchat, memorystore, memorybutton, relmap/css(온보딩·홈·코코아·설정·styles가 import). **남은 것**: 성인 장면→쉬운 로어북·책 UI(보류, 사용자 지시)
- **11-23 폴더 관리/쉬운 로어북 애드온 0.1.0(미배포, id easylore)**: addons/easylore/index.js + src/engine/easylore.js(순수: scan 위험 키(다른 이름 안·한글 1~2자·COMMON_NAMES), confirmWords(그 항목에만 있는 낱말), applyAll/convertEntry(da_rule whole·common, @@depth/@@role→규칙 배치, 원본 da_easy.orig), revertAll). 판정은 코어 lorerules 엔진 그대로 → 코어 변경 없음(minCore 2.2.41). 시험 tests/easylore.test.js, 시험판 test-addons/easylore-test.dka. 봇 고르기(폴더별 optgroup, 폴더 전체 적용)·봇 폴더 정리 탭: src/engine/easyfolder.js(classify 종류·장르 정규식, suggest, applyPlan 같은 이름 폴더 재사용, groups) + charorder.js로 characterOrder 저장, 자동 정리 전 배치는 애드온 저장소 orderBackup. tests/easyfolder.test.js, e2e run-easylore(app.entry opts.easylore). 리스바드 고정 캐릭터(characterVault.quickAccess)는 RisuBard allowedDbKeys에 없어 미지원 — RisuBard plugins.svelte.ts:504에 'characterVault' 추가 필요. **11-23 책장 개편**: addons/easylore/index.js(연결만) + store.js(캐시 'shelf': 순서 맞추기→새 봇 있으면 loadCharacters 전체, 아니면 10분마다 아는 ci만 확인, chaId 다르면 전체; applyBot/revertBot은 readBot으로 새로 읽고 chaId 확인) + shelf.js(책상=폴더 밖, 책장=폴더, 포인터 끌기 스프링·가장자리 자동 스크롤·터치 240ms 길게 눌러 끌기, 책 펼치기 오버레이는 el에 붙임(root 다시 그리기에 안 지워지게), Esc는 capture로 Dusk 창 닫기 막음). src/engine/easyshelf.js(sigOf: 채팅 안 봄, absorb·reconcile) + tests/easyshelf.test.js. e2e run-easylore 책장판(PC·모바일). 다른 세션이 이 애드온에 기능을 더하는 중 — index.js는 연결만이라 합치기 쉬움. **남은 일**: 내보내기 때 ‘순정으로 되돌려 내보내기’ 선택지(코어 내보내기에 자리 필요), 애칭 꼬리(쨩·땅) 이름 경계(코어 lorerules PARTICLE → 코어 릴리스), 놓침 기록, 봇 업데이트 뒤 다시 적용, 실기기 미확인
- **11-23 장기기억 0.3.49 버그리포트(애드온만, 본체 v2.2.41 그대로)**: historytrim 본문 대화 빼기가 옛 글 전체를 정규식으로 만들어 긴 글에서 스택 넘침(모바일 Firefox) → cutEmbedded(공백 접은 글 indexOf + 원래 위치 맵, 줄 통째·"이름:" 허용). memoryinject 빼기를 따로 try(실패해도 기억 넣음·logFailure), 주입 실패도 logFailure·last.reason, madv 진단에 이유 표시. 미리보기 목록 x.name ?? x.kind. 실기기 미확인
- **11-22 v2.2.41 + 장기기억 0.3.48 버그리포트 2건**: ① CYCLE_STAGE1 women 줄에 “never {{user}} … women|none” · memoryturn cycleMiss(3번 잇따라 빠질 때만 logFailure, 그 전엔 skip) ② 포켓리스 위키 안 됨: memoryturn start의 hooks.ensure 실패 시 rt null → 도구 없음. hookState 기록·logEvent, aitools.toolsFor·wikiview.commit이 누를 때 flow.apply 재시도, hookWhy(denied/unsupported/failed) 안내. 실기기 원인(어느 state인지) 미확인 — 다음 제보에 기록의 ‘기억 기록 연결’ 줄 확인
- **11-22 v2.2.40 + 장기기억 0.3.47 장면 상태창 버그리포트**: kvstatus.imhStatus(<imh-now> cal·date·time·place, kvStatus가 먼저 봄) · scenepanel.peopleIn 태그 지우고 찾기 + 봇 이름 한글 읽기(useralias.hangulReadings)로 주인공 문서 중복 막기 · scenepanel.streamMemo(앞 200자 같고 2.5초 안에 글이 늘면 직전 HTML) → namelinks.scene. 응답 끝 다시 그리기가 안 오면 마지막 칩이 조금 옛것일 수 있음(실기기 미확인)
- **11-22 v2.2.39 + 장기기억 0.3.46 나 위키 채우기**: 설정 inject.meDoc 켜면 engine/medoc.ensureMeWikiDoc이 리수폿 위키에 Character 문서(페르소나 이름 + {{user}} 별칭)를 만듦(data/medoc.syncMeDoc, 위키 없으면 다음 턴). USER_ACTOR_CONTROL에 “{{user}} 별칭 문서는 actor:user 문서: 근거 있는 사실만, 행동·말 지어내지 않기” 추가. usernsfw.characterDocs는 유저 문서를 빼고 actor:user 칸 하나로(성인·몸 데이터 그대로, npcDocs에서 제외). personv2 성인 탭은 유저 문서여도 actor:user 칸. 실제 리스에서 Writer가 채우는지는 미확인
- **11-22 v2.2.38 + 장기기억 0.3.45**: 성감대 남/여 — lifecards repaint가 gender를 안 읽음 + 직접 고를 때 성감대 안 채움 → nsfwturn.fillSexZones(이야기·직접 공용). e2e run-memextra에 남/여 전환. 유저 위키 정보 미생성은 설계(USER_ACTOR_CONTROL: 유저 Character 문서 안 만듦, 나 문서는 보기 전용) — 방향 사용자 확인 대기
- **11-22 v2.2.37 + 장기기억 0.3.44 버그리포트**: 과거 경험(past)·체내 사정(cum) 줄이 HOT_RE 걸린 응답에서만 물어져(2.2.30 보조 토큰 절약) 안 쌓였음 → NSFW_LITE_STAGE1에 past + memextra CUM_STAGE1(MARK_STAGE1에서 분리) 추가. 저장·주입 경로는 시뮬레이션으로 정상 확인
- **11-22 v2.2.36 + 장기기억 0.3.43**: 옛 대화 빼기 줄인 양 기록(historytrim.trimSaved, memoryinject logEvent·last.saved). 리스 generationInfo.inputTokens는 빼기 전 숫자(beforeRequest 단계라 덮어쓰지 않음). 남길 최근 턴 안내·안내서 memory.html 50줄
- **11-22 v2.2.35 홈 빠른 설정**: quickset.js ‘떠 있는 버튼 없애기’(ctx.memoryButton.set, 애드온 없으면 dusk.ui.memoryButton만 저장)·.rb-qs-scroll(최대 높이·스크롤, 넘치면 .rb-qs-more 마스크로 아래 흐림). featurefind 항목, e2e run-home-quickfab. home-dice 10·smoke 4 실패는 이전부터(기존 문제)
- **11-22 v2.2.34 + 장기기억 0.3.42 버그리포트**: ① historytrim.trimCovered — 앞 48자 키 → 글 전체 키 + 줄 60% 겹침 매칭(처리 정규식으로 바뀐 글), 턴 하나짜리 system 메시지("이름: 글") 통째로 뺌. Risu64 난독화가 먼저 돌면 여전히 못 맞춤(미해결, 번호 기반 필요) ② people-field preparePeopleField가 cleanJsonReply를 거치게(<Thoughts> 추론 블록 오류), jsonreply에 Thoughts 추가. 테스트 historytrim·jsonreply.
- **11-22 v2.2.33 + 장기기억 0.3.41 나 위키 문서**: 설정 inject.meDoc(기본 꺼짐) → engine/medoc.js(ensureMeDoc·meVisible, folder.meDoc{name,desc}, people[{{user}}] 보장), data/medoc.js syncMeDoc(personaInfo, 바뀔 때만 저장) — onTurn·설정 켤 때(memory.meDoc.sync). people.js·wikiview.js 목록에 기록 없어도 나 표시, personv2 기본 탭 ‘나’ 세부 칸(meCard). 리수폿 위키 문서·요청에는 안 넣음. featurefind·안내서(memory-start·memory-tabs), e2e memextra 3항목.
- **11-22 v2.2.32 + 장기기억 0.3.40 버그리포트**: ① historytrim.trimCovered — tailFrom이 대화 메시지 4개 미만이면 0이라 전부 지켰음 → 있는 것만 지킴 + system 글 안 "역할: 옛 대화" 덩어리 정규식으로 뺌, 못 빼면 memoryinject가 logEvent. ② engine/kvstatus.js(긴 key=value 상태 줄·wordTime) → scenepanel이 parseStatus(코어 공유, 80자 제한)보다 먼저, fromWhen 낱말 시간, storydate.mergeWhen 날짜 꼴로 판정. ③ scenepanel: 날짜 있는 가장 최근 장면(dated)·시각 있는 장면(timed)로 예보(최근 장면에 날짜 없으면 날씨 줄이 빠졌음). ④ engine/useralias.js(hangulReadings 영문→한글 후보, userAliasesFor, addUserAlias) → pot normalizeUserActor 별칭, memoryapply normalizeUserNames, peoplemerge.duskMerge 유저 남김+별칭 학습(folder.userAliases). ⑤ pot llm-client.callWriterModel 직접 API 경로에 r64Prompt. ⑥ engine/actowner.othersAct → memoryapply가 남의 행동 기록 거름(리수폿 위키 Writer 쪽은 손대지 않음). 아카 글 docs/arca/memory-0.3.39.html + img/memory-0.3.39/ 7장. Cellar 엔진 v2.2.31 재빌드 올림(ac5e565).
- **11-21 탭 재편(미배포)**: personv2 TABS = sum·base·mind·rel·mem·nsfw(라벨 성인), OLD_TAB{info→base, log→mem}로 예전에 열어 둔 탭 이어감, tabBody(k) 하나로 분기(B4·기본·C·B3 모두). **기능 이동 기록**: 상태이상·옷차림·종족 관계→기본 / 성격·수치 상세→기본 / 감정·사람다움 상세→마음 / 기록 묶음 상세→기억 / 기록 탭→기억(일기 하위 탭 포함) / NSFW 탭 이름→성인. featurefind 경로 글·안내서 memory.html·e2e(memextra·wiki-recorder·erosync-ui·shot-wiki) 맞춤. run-erosync-ui ‘관계 온도 그래프’·‘더보기 메뉴’ 2건은 이 변경 전부터 실패(stash로 확인).
- **11-21 버그리포트(미배포)**: ① auto-wiki가 같은 identity의 failed 기록이 있으면 입력마다 phase 'failed'(‘이 RP의 Writer가 실패한 상태…’)를 다시 내 실패 제보가 반복 → engine/autoretry.js(failedAutoRecord·autoRetryDue: 60초 뒤 자동 1번, record.autoTry) + 그 외엔 phase 'waiting'(memoryturn 구독이 무시). 첫 실패 원인은 제보에 없음. ② 장면 상태창이 유저 입력에도 붙음(표시 훅은 글만 받음) → engine/msgrole.js(userTexts·isUserText), namelinks.userish: 모르는 글이면 getChatFromIndex 직접 읽기(1.5초 제한, 유저 아님 판정 캐시). ③ 날씨(사용자 결정 11-21: 엔진 먼저, 입력이 바꿈) → scenepanel.keptWeather는 user 값만(src:'input'은 그날만, 위키 고침은 계속) > 예보 > AI 글 > 기록. inputWeather(엄격한 날씨 말) — data/memoryinject가 마지막 유저 메시지에서 읽어 extra.weather에 저장, applyExtra weather 보고는 user 값을 덮지 않음. 시험 tests/autoretry·scenefix, e2e 유저 입력 상태창.
- **11-21 인간다움 2단계-3(미배포)**: guidesui.js(설정 줄 guidesRow + 조각 창: off·custom{id,area,topic,keys,line}, 키 정규식 검사) · personv2 관계 연표 tlCard(f.tlUser 직접 전환점 ✎✕, 기록 사건은 f.tlHide 서명으로 숨김), 기대 차이 editExp/지우기(잠그지 않음) · worldtab climateBox(기후 editForm·날씨 prompt), 세계 문서 이름 고치기·지우면 무시 · extracards diaryCard(기록 탭 ‘일기’ 하위 탭, editForm type:area), 액세서리 ✎. featurefind ‘묘사 지침’ + 테스트. **계산값이라 직접 고치지 않는 칸**: 마음 흐름(감정 이력 계산), 짝사랑(끌림 수치), 기억에 남은 순간(기록 항목), 장면 계획(성인 엔진 매 턴 계산) — 원인 칸(감정·수치·항목 관리)에서 고침. 2단계 끝 → 다음은 탭 재편(FEATURES.md 확정안).
- **11-21 인간다움 2단계-2(미배포)**: memedit 무시 키에 bond·rift·belief(쌍 정렬)·bday·couple·plan·day·hol, filterHuman(분석 결과 h.bond/rift/belief를 memoryapply에서 applyHuman 전에 거름 — memoryhuman은 코어 공유라 안 고침). applyExtra는 reports 자체를 걸러 달력 보고도 막음. 세계 탭 ‘캘린더’ 구역(worldtab cal(): 생일·연인 맵, 약속·특별한 날 배열, 날짜는 m/d로 맞춤), 설정 문구·featurefind ‘세계 탭 (…·캘린더)’. personv2: HF/addHuman/editHuman/ignoreHuman, 갈등·오해 고치기, 카드 + 추가, 기본 배치 addRow(빈 갈등·오해). 임신 이력 ✕. e2e run-memextra 캘린더 3·관계 2. **남은 칸**: 마음 흐름, 관계 연표, 짝사랑, 기대 차이, 기억에 남은 순간, 장면 계획, 날씨·기후, 묘사 지침, 액세서리 고치기, 장소 이름, 일기 → 그다음 탭 재편.
- **11-21 인간다움 2단계 공통 편집 부품(미배포)**: 순수 src/engine/memedit.js(ignoreKeyOf 종류별 키·addIgnore{ttl}·dropIgnore·isIgnored·filterIgnored·editAt/addTo/removeAt·findSame) — memextra.applyExtra가 filterIgnored로 지운 항목 보고를 거름(f.ignore, 최대 300). 화면 src/ui/screens/memory/editrows.js(editForm 한 창 입력, editRows: 행 ✎/✕ + 추가 + ↶ 되돌리기 1단계, mem.erUndo[id]). 적용: 몸 흔적(ttl 14)·상태이상(ttl 10)(extracards), 세계 목표·소문(worldtab, ttl 계속). 시험 tests/memedit.test.js, e2e run-memextra 소문 편집 5항목. **다음**: 나머지 편집 불가 칸(FEATURES.md 인간다움 '편집 불가 칸')에 editRows 적용 → 탭 재편(확정안 FEATURES.md) → 고치면 잠기는 칸(호칭·태도·위키 글) 정리.
- **11-21 v2.2.30 + 장기기억 0.3.38 + 기억카드 0.1.9 배포** (아래 미배포 항목 전부 포함)
- **11-21 호감도 계산**: src/engine/affinityderive.js(firstTone 낱말 판정, deriveAffinity: (0.45호감+0.2끌림+0.15신뢰+0.2친밀)×30 + 첫인상±30×(1-친밀/10) − 적대×15 − 두려움×5, -100~300; syncAffinity: 감정 기록 있는 인물·핀 없는 affinity.score만 manuallySetMetric). memoryturn settle 끝에 syncAffinityNow(정책은 sourceLibrary.base.policies). memorylines stage2에서 like 줄 제거(기록기는 like를 받으면 여전히 처리).
- **11-21 NSFW 칸·기본 성격 축**: lifecards .rb-ltile overflow:hidden 제거(말풍선 잘림, 색 띠는 inset 그림자). people-field profile:personality가 axes(6축 0~100)도 요청·검증·반영(없으면 유지, 핀은 updatePersonProfile이 보존), resolvePeopleField/preparePeopleField export(시험용). 남은 결정: 호감도(affinity.score)와 감정·첫인상 연결 또는 친밀도로 대체.
- **11-21 보조 토큰 절약**: recorder isHotText/NSFW_LITE_STAGE1(비성적 장면은 gauge·sleep만, 성인 줄은 extra 맨 뒤), RECENT_MAX 2000(tail), retrycache.castKey로 memoryturn 고르기 재사용(연속 3회). 실측(가짜 모델, 응답 ~2500자, 인물 1명, 더 정확하게): 장면 6.9K→5.6K, 인물 3.1K, 고르기 3.3K(인물 같으면 생략), 방향 1.9K. 빠른 모드는 고르기·방향 없음. 모든 보조 호출 앞에 기본 프롬프트(성인 창작 틀, 약 360토큰)가 붙음 — 거절 방지용이라 유지.
- **11-21 리수폿 기록 방식 삭제**: 설정 select·potFallback 문구 제거, memorystore 기본 recorder 키 제거, memoryturn은 recorder 값 무시(늘 기록기·Dusk 방향 호출), 가벼운 조립 늘 켬(rt 있을 때). tests/memoryturn: 기본 기록기 답(SCRIPT 기반) 추가, 리수폿 전용 시험 4개(Dusk 구획 합치기 등) 삭제. 보조 토큰 실측(가짜 모델, 응답 ~2500자, 인물 1명): 고르기 ~3.3K·방향 ~1.9K(본편 요청마다), 기록기 1단계 ~4.8~6.9K·인물 ~3.1K(기록마다), 출력 별도.
- **11-21 가벼운 Writer 조립**: writer-prompt setLeanWriter/isLeanWriter/LEAN_MARK — 켜지면 prompt=월경 표식(켜졌을 때)+Reference DATA+Control Manifest만(전체 ~38K→~8K 토큰). memoryturn이 setLeanWriter(() => rt && recorderMode !== 'pot'), recorderMode는 apply·recordWithDusk에서 index.settings.recorder로 갱신. 가벼운 프롬프트를 기록기가 못 읽으면 모델로 보내지 않고 실패 처리(recorderMode='pot'로 다음엔 전체). 예산 48K 유지: 낮추면 묶음이 더 쪼개져 기록기 호출만 늘어남(기록기는 rp 8000자·recent 4000자 등 자체 상한).
- **11-21 관계 확장**: TIE_KINDS 53종+TIE_GROUPS(8묶음), TIE_STAGE1은 영어 한 단어(tieKind가 정규식으로 맞춤). memoryhuman.intimacyOf/setIntimacy/INTIM_WORDS(folder.intim 수동값), stageLines에 intimacy. personv2 relMeter(친밀도 고리+마주 보기 막대)·fancy 3고리·C행/miniBars 친밀도. relmap: extra.ties로 선 이름·선 추가, uLabel=관계 종류/친밀도. 기본 성격 버그: profile 줄을 isNew에만 물음 → recorder noProfile(missingProfiles)로 기존 인물에도 묻기(정정: ensureProfiles는 addons/memory/index.js가 턴 6초 뒤 부름 — 그때 위키 기록이 busy면 바로 0 반환해 거의 안 돌았음 → wait 120초 옵션). 메인 주입: 관계 종류는 stageLines가 아니라 'ties' 묶음(유저 포함, tieTokens 160), stageTokens 120.
- **11-21 관계 종류**: src/engine/ties.js(TIE_KINDS 18종·tieReport·applyTie·tiesBetween·tieFloor·tieLines·setTies). 기록기 1단계에 TIE_STAGE1(`tie|A|B|kind|Upper`, 유저 포함, ended로 끝). extra.ties[키]={a,b,kinds:{id:{up,at}},lock}. stageOf 바닥에 tieFloor(가족류 close). stageLines 뒤에 tieLines 주입. 위키 personv2: 진도 막대/단계 → 관계 배지 + ‘고치기’ 대화상자(setTies, 잠금). 나 화면 stageLabel=관계 종류. featurefill에 tie. 코어 변경: featurefind 키워드뿐(dusk_atelier.js 다시 빌드됨 → 배포 시 코어 릴리스 필요). e2e run-me·run-wiki-recorder 실패는 기존(HEAD에서도 실패).
- **11-21 미배포(0.3.38 예정)**: mountNodes가 data-*·class를 x-*(class→x-class)로도 붙이고, 전역 CSS는 xifyCss로 x- 선택자 짝 추가. 탭 details는 div로 그리고 wireTabs가 클릭 시 style로 전환(open/name 속성 불가). 안내 글(data-dusk=tabhint)은 화면 위 창에서 뺌. 테스트 tests/cardoverlay-xattr.test.js.
- **11-21 장기기억 0.3.37**: 진짜 원인 — 리스 setAttribute는 x- 속성만 허락(그 외 예외). cardoverlay box data-dusk·role·aria-label이 던져 show 실패. attr() 헬퍼로 무시, 훅 표시는 x-dusk-hk. floatbtn도. 남은 일: mountNodes에서 data-·class 속성이 빠지므로 상태창 탭·클래스 CSS가 안 먹을 수 있음 → x- 속성 CSS 병기 검토.
- **11-21 장기기억 0.3.36**: 클릭은 달리는데(소리 남) 창이 안 뜸 → cardoverlay inset 대신 top/left/right/bottom(구형 웹뷰), mountNodes 실패 시 글자 대체, cardOf 비동기(cache가 비면 ready), show 실패 시 onFail로 spanMode=false.
- **11-21 장기기억 0.3.35(애드온만)**: 장면 상태창 조건을 다시 ‘상태 줄 또는 (등장인물 + 300자)’로(리스바드가 응답 아닌 글에도 표시 훅을 거쳐 채팅 위쪽 전체 너비에 붙음), 바깥 wrapper max-width 760px. namelinks.checkSpans: 이름 span을 넣고 5초 뒤 overlay.total()이 0이면 spanMode=false(펼침)·기록. 리스바드 v0.9.103 업데이트 실패는 재시도로 해결됨(원인 미확인, 캐시 추정).
- **11-21 v2.2.29 + 0.3.34**: memoryinject.startTrim 비활성(process 훅 gateProcess 안 씀 — A3→B1 제보 원인 후보), historytrim.trimCovered 요청 끝 4개 보호, beforeRequest compose 12초 제한. tickLife evKey(info.key = fullKey) 중복 판단(evKeys 30). memoryturn: 성인 기록 켜짐이면 act sex/climax·cum inside 없으면 임신 굴림 막음. cardoverlay.hook은 pids()마다 선택자([data-pid]·.dusk-pid-·.x-risu-dusk-pid-)로, 실패 기록. floatbtn: pointer/touch/mouse 모두, touches 좌표, 0.6초 길게 누르면 이동(손 뗀 이벤트 없어도), click 대체, FAB_CSS(:active). 남은 것: 중지 후 다시 시작하면 보조 모델이 다시 정리하는 증상은 미조사.
- **11-21 v2.2.28 + 0.3.33**: writer-input-budget 기본 48000. writer-batch.trimWriterInput(over → seed(최소 900자) → recentContext(최소 1200) → rpText(최소 6000) → seed 통째 빼기) + planWriterBatchesFit(최대 6번) + 실행 중 단일 묶음 초과도 줄여 재시도; writerBudgetError.over. cardoverlay: × 버튼·Esc·2.5초마다 hook. namelinks.decided()가 방식 정하기 전 ensureDoc를 최대 1.2초 기다림. 장면 상태창은 상태 줄 없어도 300자 이상이면, scenePanelHtml force(날짜 미정).
- **11-21 v2.2.27 + 0.3.32**: NEGATIVE_TAGS=[hostility, fear] → negUp·negDown(없으면 up·down 따라감), scaleDelta 그룹 rom/neg. 설정 카드 네 묶음(.rb-gauge-grp.neg 파랑).
- **11-21 v2.2.26 + 0.3.31**: 게이지 배수 분리 — engine/gaugemult ROMANCE_TAGS=[attraction], normalizeGauge에 romUp·romDown(없으면 up·down 따라감), scaleDelta(d,g,{tag}) → memoryemo·romance.bump·emoseed(식기) 태그 넘김. gaugemultui 세 묶음(.rb-gauge-grp, 이성적은 .rom). 위키 호감도·Erosync·성격 막대는 태그 없이 up·down. 처음에 사용자 말을 잘못 알아듣고 감정 카드 화면을 나눴다가 되돌림(커밋 안 됨).
- **11-21 v2.2.25 + 0.3.30**: data/floatbtn.js — 관계도 버튼을 리스 화면에 직접(div[x-dusk=fab], 52px 원, 반투명 .86, --risu-theme-selected 색, z 2147482000). pointerdown(좌표 있으면 끌기)·문서 pointermove·pointerup(끌었으면 저장 / 0.55초 이상이면 presetSpots 다음 자리 / 아니면 open), 위치 pluginStorage dusk.ui.fabPos. memorybutton이 ensureDoc(names.ensureDoc) 있으면 fab 먼저, 실패하면 registerButton. 실제 리스 이벤트에 clientX가 오는지는 미확인(없으면 길게 누르기로만 이동).
- **11-21 v2.2.24 + 0.3.29**: data/featurefill.js(FILL_FEATURES race·climate·outfit — 새 기능 생기면 한 줄 추가, featureGaps(엔진), fillFeatures(AI 1번, 최근 40메시지·봇 설정, extraFrom→applyExtra, extra.filled 표시)) → mhome 노란 버튼 .rb-mem-fill(빈칸 있으면 ‘지난 대화 분석 · 새 기능 …’, 누르면 채우고 미처리 있으면 analyze). featurefind ‘새 기능 채우기’. 상태창: names.prepare()를 애드온 켤 때(1.5초 뒤) 불러 권한·방식을 미리 정하고 기록(memlog ‘캐릭터 상태창’); 권한 없을 때 응답 안 상태창은 position:fixed 대신 이름 아래 펼침, 고정 막 CSS 없앰.
- **11-21 장기기억 0.3.28(애드온만)**: 상태창을 응답 안(메시지 겹침 층에 갇힘·data: 사진 막힘)이 아니라 리스 화면 맨 위에: data/cardoverlay.js(mountNodes — DOMParser로 읽어 createElement·setAttribute·setStyleAttribute, img는 배경 span; createCardOverlay show/close/hook/soon — 응답 안 <span data-dusk=nm data-pid>에 클릭, 응답 그린 뒤 0.3·1.2·3.5초에 찾음). namelinks.createCssMount → {ensureDoc, ready}(mainDom 권한 한 번, CSS도 이때). 권한 있으면 linkNames(overlay)·장면 띠가 nameSpan만, 없으면 예전 details. e2e는 리스 문서 래퍼 흉내로 확인.
- **11-21 장기기억 0.3.27(애드온만)**: 실제 리스에서 ‘CSS ERROR: :1:43: property missing :’ + 이름 두 번 → 응답 안 <style>을 리스가 바꿔 해석하다 깨짐(같은 CSS를 reworkcss로 직접 파싱하면 통과). 응답에서 <style> 완전히 뺌: namecard.NAMECARD_CSS + scenepanel.SCENE_CSS = namelinks.STATUS_CSS를 createCssMount가 mainDom 권한으로 리스 화면 head에 style[x-dusk=dusk-status-css] 한 번 넣음(거절 시 애니메이션·바깥 닫기 없음). ::before 대신 열렸을 때만 보이는 이름 사본 <span data-nm>. e2e는 nameLinks.css()를 문서에 직접 넣어 확인. 주의: affhud(호감도 HUD)는 아직 응답 안 <style>을 씀.
- **11-21 장기기억 0.3.26(애드온만)**: 실제 리스에서 바깥 누르기가 안 됨 → 리스 소독기가 x-* 속성을 지워 [x-dusk…] CSS가 안 맞은 것으로 판단. 채팅 HTML에 data-dusk·data-tab·data-name·data-tabbox·data-face를 같이 달고 CSS는 data-*로만 건다(x-dusk는 원문 검사용으로 남김). e2e는 x-* 지운 HTML로 탭·바깥 닫기 확인. 남은 의문: 리스가 채팅 <style> 자체를 지우는 판이면 여전히 안 됨(그때는 mainDom 권한으로 전역 CSS 넣기 — 권한 창이 떠서 보류).
- **11-21 장기기억 0.3.25(애드온만)**: settings.saveQuiet가 store별로 0.25초 모아 updateIndex 한 번(실패 시 모두 되돌림), mhome 미처리 개수는 [data-num=todo]·#rb-mem-analyze 글자만 바꿈(없으면 redraw). 보고서 남은 것: 기록 목록 보이는 부분만 그리기, 상태창 사진 이미지 주소, 큰 채팅 상태창 기본 끄기, 설정 한곳 모으기.
- **11-21 v2.2.23 + 0.3.24**: 상태창 바깥 누르면 닫힘(PC_OPEN_CSS — 열리면 summary가 fixed inset:0 막, details::before가 x-name으로 이름 자리 유지, 막 z59·창 z60; 스타일 지워지면 예전처럼 이름으로만 닫힘). data/apiread.js readChar(ci, tag=ti)·readChat — 진행 중 합치기+끝난 뒤 3초 재사용, cacheGen 바뀌면 버림 → switches(currentChat, fresh면 직접)·namelinks·mhome·editor·chatload. 남은 성능: 설정 저장 묶기·index 공유, mhome 개수만 바꾸기.
- **11-21 v2.2.22 버그리포트**: chatmenu 모든 작업 serial·addLink(배열) 꼬리만 다시 붙임(애드온은 한 번에 4개 — minCore 2.2.22, 원인 재현은 못 함) · nsfwlife fresh = turn !== evAt(앞선 evAt면 버리던 것), life.turn 앞서면 리셋, ensureHotGoals가 hot 계획을 달아오름 60 미만이면 지움 · applyLifeTurn에 date 전달 · nsfwcard 체위 줄 늘 보임+‘+ 추가’, 고치기 저장은 기존 값과 병합(fert 등 보존) · linkNames 인물마다 첫 등장만, 남의 HTML(속성 있는 상자·a·button·table 등) 안은 안 닮, 기존 링크 이름은 done · 상태창 모바일 media(60vh, x-tabbox 36vh, x-face 48px) · scenepanel 바깥 wrapper + 카드 contain:paint, 등장인물 띠는 카드 밖 · namelinks 캐시 키 = chaId|chatId|폴더 updatedAt|설정, 시각은 다 읽은 뒤, 캐릭터는 chaId 바뀔 때만(이름·설명·이미지 목록만) · peekCurrent 10초 안엔 뒤 확인 안 함 · duskbridge 확인 간격 1→5초(숨김 15초), 겹침 없음 · settings/mhome 스위치 saveQuiet(전체 다시 그리기 X, 세계 탭만 full) · fullTextHash 2만 개 캐시 · wikiview 기록 목록 onLog에서 지연 생성. 남은 성능: mhome 미처리 개수 계산 뒤 전체 redraw, 설정 검색/한곳 모으기(기능 찾기로 대신) · Cellar 엔진 재빌드(Cellar main 4a46b58)
- 릴리스 전 e2e 66개: 실패한 sdstudio·addons-top·adultseed·erosync-ui·home-dice·lorexport·mem-trim·memed·persona-sop·persona·username은 v2.2.20에서도 같은 개수로 실패(기존 실패, 이번 변경과 무관). 나머지 통과.
- 이름: 회귀 → ‘회귀 / 채팅 옮기기’(addons/memory/index.js 링크, data/chatmenu.js(코어), ui/screens/regress.js 제목, people.js 메뉴, engine/discover.js, 안내서).
- `addons/memory/FEATURES.md`: 장기기억 애드온 기능 전체 목록 + 새 기능 후보(사용자 요청 문서). 새 기능을 만들면 같이 고칠 것.
- **engine/memextra.js(애드온 전용)**: 기록기 1단계 줄 EXTRA_STAGE1(told·goal·place·item·faction, 항상) + MARK_STAGE1(mark, 성인 항목일 때) → extraFrom. folder.extra {rumors, goals, world{place,item,faction}, marks, diary}. applyExtra(턴·이야기 날짜), activeMarks(날짜 dayGap, 없으면 TURNS_PER_DAY 6턴=1일), extraSection 주입(돌아온 인물 근황 AWAY_AT 20 — 최근 글에 이름이 나온 인물만, 목표, 들은 말, 흔적, 세계 문서, @인물), mentionsOf, compatOf, personPack/insertPack.
- 연결: recorder.js(1단계 extra 덧붙임·ckey |extra, got.extra) → memoryturn.js nsfwQueue → nsfwturn.js applyNsfwTurn(EXTRA_KINDS 분리 → applyExtra, seedZones). data/memoryinject.js compose: @인물 → buildBlock focus, extraSection add. 지침 길이: 1단계 6000자 시험(recorder-cycle) 안 — 줄 364+112자.
- **성감대**: engine/zonegen.js(ZONE_BANK 부위별 특징·정확한 자리[dx,dy], seededRand, randomZones 3~5곳·약점 정확히 1곳, spotXY). humanitems normZones가 spot·src 유지, applyHumanReports note·spot 갱신, zone 줄 6번째 칸=정확한 자리(3일 때만), extLine 약점 자리·특징. BODY_PARTS 귀·겨드랑이·허리 좌표를 새 모형에 맞춤. nsfwturn.seedZones: 성인 프로필 있고 zones 비고 zonesSeeded 아닌 장면 인물에 무작위.
- 화면: lifecards bodyCard0 새 모형(silPath 반신+거울, 여성·남성 HALF, DETAIL 윤곽선, EARS, NAVEL, 성별은 folder.orient), 약점 핀·이름표=정확한 자리, 특징 줄·‘+ 한 줄 특징’·◎ 자리 고치기, 무작위로 채우기/다시 뽑기(src random). ui/screens/memory/extracards.js(marksCard·compatCard·openDiary/diaryFromWiki/openDiaryHere·openMovePerson, EXTRA_CSS) → personv2 NSFW 몸 탭 + ‘궁합’ 하위 탭, wikiview 머리 ‘📔 일기’·‘↗ 다른 봇으로’. worldtab.js(세계 구역: 문서·목표·소문, WORLD_CSS; people.js는 무거워서 import 안 함 — memaddoncss가 부르므로) → mdetail DETAIL_TABS 두 번째.
- **인물 일기**: data/diary.js(diaryPrompt·writeDiary = runAITask "인물 일기 · 이름"(생성 중지에 잡힘)·pickForStage writer, snipOf 매칭, createDiaryDisplay 3초 캐시). 애드온이 memory.gauge.onDisplay를 감싸 일기 상자를 붙임(코어 로어북 로그 above → 게이지 자리 = 로어북·주사위 버튼 위). 채팅 메뉴 링크 ‘인물 일기’.
- 기능 찾기: 세계·인물 일기·다른 봇으로·궁합/몸 흔적/성감대 4항목(featurefind는 코어 — 코어 릴리스 때 보임).
- 확인: npm test 1879 통과, build·check 동일함, build-addons 뒤 addonlib.gen.js 그대로. e2e run-memextra 30/30(새), run-featurefind 77 통과, run-smoke·run-wiki-strangers 통과. run-memed 28/32·run-wiki-recorder 타임아웃·run-regress 클릭 실패는 바꾸기 전 HEAD에서도 같음(별개).
- 후속(같은 날): 세계 탭 기본 꺼짐 — 설정 idx.settings.inject.world(mhome 기억 옵션 ‘세계 탭’, aicost world=line). 꺼지면 mdetail 탭 숨김, recordTurn world 옵션으로 EXTRA_STAGE1 안 붙임(extraFrom world:false면 told·goal·place·item·faction 버림), extraSection world:false면 목표·소문·세계 문서 줄 뺌(근황·@인물·흔적은 그대로). featurefind 세계 항목은 설정 줄로(find). 모형: 모든 부위 이름표(labelRows로 같은 쪽 겹침 방지, LAB_L/LAB_R, viewBox -44 0 188 202), 성감대 아닌 곳은 흐리게, 약점은 이름 아래 ‘◎ 자리’. BODY_PARTS anus 이름 ‘뒤’→‘항문’. e2e run-memextra 34/34(기본 꺼짐·이름표 겹침 검사 추가).
- 후속2(같은 날): **상태이상** memextra STATUS_STAGE1(status·cure) → e.status, activeStatus(days 0=나을 때까지, STATUS_LONG 30일 정리), extraSection ‘Conditions’, 설정 inject.status(기본 켜짐) → recorder status 옵션·memoryturn·memoryinject. extracards.statusCard → personv2 관계 하위 ‘상태이상’. **이름 상태창** engine/namecard.js(statusCardHtml 요약·스탯·NSFW, linkNames — 태그·코드·{{}}·x-dusk details 보호, 영어 낱말 경계, LINK_MAX 16, details inline-block — inline이면 Chrome에서 줄이 바뀜) + data/namelinks.js(3초 캐시, 설정 inject.nameLinks 기본 켜짐). 애드온 gauge.onDisplay 감싸기: 게이지·일기는 원래 글로 매칭, 이름 링크는 본문에만. 모형 HALF 다듬음(팔꿈치·종아리·손끝)+shade/rim 그라데이션+DETAIL 해부 선. 설정 모바일: #rb-mem-bfspeed·#rb-mem-tokens·#rb-mem-wbudget 640px 이하 위아래로(memaddoncss). **버그 수정** insertPack: 기록 at·mid·src 떼고 carried(안 떼면 대상 채팅 대조에서 고아), 빈 채팅은 createEmptyWikiScope. 시험 memextra-flow(기록기→반영→주입·옮기기 대조), e2e run-memextra 50/50.
- 후속3: 상태창 새 디자인(namecard — details 없이 한 판: 머리·tile 핵심 수치·지금 상태·요약·나에게·NSFW, POP_CSS <style> 한 번(지워져도 무방)), 이름 링크 수수하게(글자색 그대로·옅은 밑줄). BODY_PARTS 여성 부위 womb·clit·vagina(sex:"f", 여성 모형에만, hit r 3), groin 좌표 44.6,103·정규식에서 질·클리 뺌, partOf가 sex 부위 먼저(‘질 입구’의 ‘입’=입술 방지). zonegen ZONE_BANK 세 부위, randomZones female:false면 sex 부위 제외, seedZones는 orient g=m이면 남성. 전체 e2e 66개 바꾸기 전(79a777a)과 비교: 새 회귀 없음(실패 16개는 원래부터 같음 — run-adultseed는 실패 문구 속 시각만 다름).
- 후속4: **engine/fertility.js** — CONTRA 효과표·contraOf·addCum/cumNow(반감 0.5일, 정자 1.5일)·saturation(BODY 110/150/190ml)·fertilityFactor(양 0.5~1, 출산 42일 ×0.05·180일 ×0.2, 유산 90일 ×0.5, 유산 2번+ ×0.8)·preventOf(forced=1)·gateReports(관계마다 비보호로 남길 확률=배수×(1−피임), 코어 cycle-tracking nextCycleState가 비보호만 배란일 확률로 굴림 → 코어 안 고침)·fertilitySection 주입. 기록기 cum 줄(MARK_STAGE1, 성인 항목), memextra cum/hist 반영(life.p.cum·hist), memoryturn 월경 보고에 gateReports + 출산/유산을 hist로. extracards.fertilityCard(NSFW 상태 맨 위: 강제 피임 버튼·정액량·포화도·가능성·체형/피임 선택·이력). 불감: zone 0=numb(recorder·applyHumanReports·normZones·extLine·randomZones 35%·모형 회색 X·누름 순환 3→불감→없음·상태창). 채팅 메뉴 ‘Dusk 열기’(애드온 addLink). 창 투명도: theme winAlpha 0~70(코어 theme.js·lookparts sliderField·app.js applyTheme에서 --rb-win·--rb-backdrop color-mix). RisuBard 주사위: turninfo bard()면 beforeRequest는 pending만, claimDice(출력 훅 안 불리면 최근 주사위를 처음 뜨는 새 응답에), quickset 주사위 줄 보임(호출 표시 줄은 숨김 유지). 모바일 가로 밀림: .rb-ibub 닫히면 display:none, .rb-wk-auto 줄바꿈. **코어 변경(theme·app·lookparts·turninfo·quickset·featurefind)은 본체 릴리스 필요.**
- **후속5(2026-11-20, 진행 중 — 다음 세션이 이어서)**: 사용자 요청 ① ‘상태창’ → **캐릭터 상태창**, 홈에서 토글 ② 얼굴 동그라미 → 그 캐릭터 기본 사진(없으면 동그라미) ③ 부위별 옷차림·액세서리(간단=사람용 + 상세=삽화용, 상태창 안 ›로 상세) ④ 응답 아래 로어북 위에 **장면 상태창**(날짜·시간 크게·장소·날씨, 날씨에 맞게 움직이는 배경, 맨 아래 등장인물 띠, 문서 있는 이름 → 캐릭터 상태창) — 별도 토글 ⑤ 캐릭터 상태창 디자인 세련되게.
  - 만든 것(커밋 안 된 상태로 남기지 않고 아래 WIP 커밋에 포함): memextra OUTFIT_PARTS·OUTFIT_STAGE1(wear·strip)·WEATHER_STAGE1·weatherOf·partKey, e.outfit{이름:{parts:{part:{s,d,at}},acc[]}}·e.weather, extraSection ‘is wearing’. recorder outfit·weather 옵션(memoryturn: inject.outfit 기본 켜짐, inject.scenePanel 켜졌을 때 weather 줄). data/charimg.js(imagePathFor 봇 대표 이미지·이름 든 에셋·기본 표정 우선, thumbOf OffscreenCanvas 72px JPEG, charThumb 캐시). namecard 새 디자인(사진·CHARACTER 머리띠·핵심 수치 2열·지금 상태·옷차림(삽화용 상세 › details)·요약·나에게·NSFW). engine/scenepanel.js(WX 날씨 10종 배경·SCENE_CSS 키프레임(쫀득 곡선, <style> 지워지면 그라데이션만)·sceneOf(상태 줄 parseStatus → 없으면 마지막 장면, 날씨는 본문 → 저장값)·peopleIn·scenePanelHtml). data/namelinks.js link()+scene() (설정 inject.nameLinks·scenePanel 기본 켜짐), 애드온이 gauge.onDisplay 끝에 scene 붙임. 홈 토글: 코어 quickset.js에 `ctx.ext.render("slot","home.quick")` 한 줄(코어 변경) + ui/screens/memory/quickrows.js(애드온 slot). extracards.outfitCard → personv2 관계 하위 ‘옷차림’. mhome 기억 옵션: 옷차림·캐릭터 상태창·장면 상태창 줄, aicost outfit·scenepanel. featurefind 3항목. 시험 memextra.test(장면·사진 경로·옷차림) 통과.
  - e2e run-memextra: 72/74 — 실패 2개는 설정 줄 이름을 ‘캐릭터 상태창 (본문 이름 링크)’로 바꿨는데 시험이 옛 이름을 찾던 것(시험 문구 고침, 다시 돌려 확인 필요). 장면 상태창·홈 토글·옷차림 카드·캐릭터 상태창 옷차림 확인은 통과.
  - **11-20 마무리**: run-memextra 74/74(장면 상태창·새 캐릭터 상태창 스크린샷 확인), npm test 1897 통과·build·check 동일함, build-addons 뒤 src/addonlib.gen.js는 v2.2.20과 같음, CHANGELOG·안내서 memory.html(#status)·FEATURES.md 반영, source-map 재생성.
  - **11-20 다듬기**: scenepanel fxLayers·dayPart(날씨별 겹 레이어: rain 두 겹 기울임·snow sway·sun conic 회전·moon/stars·clouds blur 흐름·fog·thunder 번쩍+번개 svg·wind 나뭇잎·lamp 깜빡임, 저녁·새벽·밤 하늘, 등장 sheen·dkUp 순차). namecard 성인 프로필 있으면 일반/NSFW 탭(details x-dusk=tab name 같은 묶음, 판 높이 min(50vh,400px) 고정·안쪽 스크롤, name 미지원이면 NSFW 판이 위에 겹침), 몸 흔적·성욕·성적 관심은 NSFW 탭, TAB_CSS(POP_CSS·SCENE_CSS에 포함). linkNames 보호 구간이 중첩 details 끝(‘Dusk 캐릭터 상태창’)까지. e2e run-memextra 76/76(탭 전환).
  - **11-20 날씨·주기**: engine/weather.js(ZONES 10종 계절 기준점 4개 cos 보간, guessClimate 지명표, CLIMATE_STAGE1/climateFrom(WEATHER_STAGE1에 붙음), 달력 dayIndex/addDays/yearPos/weekday(mdays 0=그레고리력), halfDist(낮밤·기온으로 비↔눈), stepDist(NEAR 이어받기 KEEP .5), actualAt(기준점 60일 안이면 거기서, 아니면 12칸 정렬 지점에서 굴림, 씨앗 seed|wx|slot), forecast(실제 굴린 앞날 + q=0.9^칸 불확실), anchorOf(e.weather.when), weatherLine 주입). memextra climate·cohabit 보고(EXTRA_KINDS, extraOf 필드 보존), COHABIT_STAGE1은 cycle일 때 recorder. scenepanel sceneOf(seed·hint → forecast·climate, 본문 날씨가 지금 날씨), 날씨 상자 details x-dusk=wx(summary 오른쪽 위 absolute, 예보 판은 카드 맨 아래). namelinks seed=chaId|chatId, hint=봇 이름+설명. memoryinject weatherLine(장면 상태창 켜졌을 때). cyclesync.syncCycles(한 주기마다 시작일 차이 1/4(1~4일)·길이 1일, 건너뛰면 최대 6번, e.cycleSync 마지막 날짜) → memoryturn settle. 시험 tests/weather.test.js, e2e run-memextra 78/78.
  - **11-20 종족**: engine/races.js(RACES 약 90, 성격 특성 금지 — 시험이 금지어 검사, raceIdOf 가장 긴 매치, RACE_STAGE1/raceReport(틀 FRAMES), raceFor(e.race, manual이면 기록기가 안 바꿈), heatOf(heat 계절 months·every/len·moon 삭 2000-01-06), raceLustK → nsfwlife tickLife lustK, raceFert(will 기본 켬→막힘, none) → fertility gateReports·fertilitySection, raceZones → nsfwturn.seedZones(raceSeeded), raceWeather·raceSection 주입(memoryinject, inject.race)). humanitems BODY_PARTS tail·wings·horns(race 필드). ui racebody.js(EARS·HORNS·TAILS·WINGS·LOWER 경로, mir는 숫자쌍만 뒤집음 — A 명령 쓰지 말 것), lifecards 모형 viewBox -44 -14 188 216·하반신 clip·귀 점 이동·핀 오프셋, 어두운 반투명 색. extracards.raceCard(관계 › 종족, select·직접 이름·기록기에 맡기기), namecard 배지·일반 ‘종족’·NSFW ‘종족 체질’. mhome 옵션·aicost race·featurefind ‘종족’. 시험 tests/races.test.js, e2e run-memextra 82(종족 모형), run-featurefind 통과. 이후 다듬기: 종족 특징 어두운 반투명(--rf), 켄타우로스 정면(앞다리+뒷다리 옅게)·아라크네 작은 배+아치 다리, 긴 꼬리(고양이·사자·호랑이·여우·늑대·악마 끝 모양), 여성 모형 윤곽(허리·골반·어깨)·가슴 음영. 주의: TAILS와 LOWER 둘 다 horse 키가 있음. 하반신 경계는 mask(rbLegClip, y 96→114 페이드)+하반신 그라데이션(rbLowG). 아카 글 docs/arca/memory-0.3.22.html(이미지 자리는 docs/arca/img/memory-0.3.22/1~8.png 올려서 바꿀 것, 시리즈 머리의 v0.3.10 링크는 href="#" — 글 주소 넣기).
  - 종족 프로필 문서: `node tools/race-profiles.mjs > addons/memory/RACE-PROFILES.md`(races.js에서 생성). 아카 글 이미지 docs/arca/img/memory-0.3.22/01~10(글 순서). [ ] 종족 월경 길이(cycle.len, 엘프 60~75일 등)는 표에만 있고 월경 추적(cycle-tracking 21~45일 제한)엔 미반영.
  - **남은 일**: [ ] 실제 리스에서 기록기가 climate·cohabit 줄을 내는지 [ ] 실제 리스에서 details name(탭 하나만 열림)·backdrop-filter 확인 [ ] 사진: 실제 리스에서 readImage·OffscreenCanvas 되는지·이름 링크 HTML 크기(썸네일 약 3KB) 확인 [ ] RisuBard·PocketRisu 실기기 확인 [ ] 배포는 사용자 지시 시(본체 v2.2.21 + 장기기억 0.3.22, minCore 2.2.21 — 코어 변경: 창 투명도·RisuBard 주사위·featurefind·quickset 슬롯)
- 남은 일: [ ] 실제 RisuAI에서 기록기가 새 줄(told·goal·place·mark·zone 자리)을 잘 내는지 확인 [ ] 일기 상자가 실제 리스 응답 아래(로어북 버튼 위)에 뜨는지 확인 [ ] 배포(장기기억 0.3.22, 사용자 지시 시) [ ] run-regress·run-memed 기존 실패 정리

### 11-21 인간다움 계획 (설계만, 코드 없음)
- 목표: 최대한 인간을 모방. 계획 H1~H13 + 원칙·시험·탭 재편·모든 항목 사용자 편집 = addons/memory/FEATURES.md 맨 아래. 다음: 편집 불가 칸 목록 + 탭 재편 설계부터.
- 묘사 정확도 지침 1차 구현(미배포·미커밋): data/guidelib.js(조각) + engine/guides.js(고르기) → data/memoryinject.js 주입. 남은 일: 지침 화면(보기·끄기·추가), 실제 RisuAI 주입 확인, 묘사 실험.

### 11-21 유저 NSFW 칸 (미릴리스)
- `src/engine/usernsfw.js`: 위키에 유저 문서가 없으면 가짜 문서 `actor:user`를 `characterDocs()`로 더함. nsfwlife(docsOf)·nsfwturn이 사용, 주입·hotActors는 `npcDocs()`(유저 제외).
- recorder `nsfwFrom`이 {{user}} 줄을 받음 + NSFW_STAGE1에 유저 허용 한 줄. profileseed `userNsfwNeed`(페르소나 설명으로 runNsfw). personv2: 문서 없는 유저 줄에 NSFW 세부 탭, 관계 목록 유저 맨 위. 테스트 tests/usernsfw.test.js.
- 성별: `src/engine/gender.js`(folder.gender[id] = {g, by:user|story|persona}; genderOf = 저장값→orient→null, 화면·무작위는 null이면 예전처럼 "f"). 기록기 `sex|Name|m/f|quote` → applyNsfwQueue에서 즉시 setGender + `sexZones`. 남성 부위 glans/penis/testicles/prostate(humanitems·zonegen). lifecards 성감대에 성별 고르기(.rb-bsex). 월경 주기는 성별로 막지 않음(기록기 women 판단에 맡김).
- 이야기 달력(이머헬퍼 V2 모듈 참고): `src/engine/storycal.js` — 기록기 bday/couple/plan/day/country/hol(WEATHER_STAGE1에 붙음, scenePanel 설정과 같이), extra.cal 저장(applyExtra), `upcoming()`→scenepanel ‘다가오는 날’ 칩, `calSection()`→memoryinject(7일 안). KR 음력 명절 표 2024~2027만. 모듈의 ‘캐릭터의 일상’(★ 로그)은 extraSection ‘back after N messages’가 비슷해 안 가져옴.
- 버전 안 올림. 실기기 확인 안 함.

## addon-rebuild (2026-11-17, main 4144a3f에서 분기) — 애드온 재구성
- **11-20 v2.2.20 + 장기기억 0.3.21(minCore 2.2.20) 버그리포트 4건**: ① 성욕 게이지 자연 상승 제거 — nsfwlife tickLife는 lustK(성향·주기·끌림 배수, LUST_BASE 1.5로 정규화)만 계산해 AI gauge(+) 델타에 곱함(0.2~2.5, 욕망·이상성향 triggerHit면 ×1.3), recorder NSFW_STAGE1 gauge 줄을 'AI가 판단' 규칙으로. ② memoryrunner.resumeServer: cellaranalysis.pendingResume으로 이어받을 작업 있을 때만 aiTask("지난 대화 분석")로 감싸 신호를 server.resume·relayCall에 넘김. follow는 중지 시 cancel 후 즉시 끝(state cancelled). 멈춘 작업은 localStorage dusk.cellar.stoppedJobs(id 또는 chaId|chatId|startedAt/total)로 기억해 자동 이어받기 안 함, run()으로 같은 채팅 새로 시작하면 해제. ③ ui/screens/memory/bfprogress.js — 지난 대화 분석 진행을 모듈 Map에 두고 mhome·settings가 다시 그릴 때 bfAttach. ④ engine/memoryinject insertBlock "end"에서 블록이 유저 입력 뒤면 USER_FIRST(최신 입력 우선) 줄 덧붙임.
- **11-19 v2.2.19 + 장기기억 0.3.20 갈래 보기**: engine/branchtree.js(parentIdOf: 폴더 adoptedFrom → 위키 scope.forkedFrom(저장 키 끝 맞춤), forkPointOf: 부모와 같은 기록 마지막 at, buildBranchTree: 갈래마다 buildRelMap 호감, 고리 끊기, flattenTree, compareBranches) + ui/screens/branches.js(탭 "branches", 자체 CSS rb-branch-css, 채팅 40개까지) — 애드온 memory index에 탭 등록, mhome 인물 묶음에 #rb-mem-go-branches, featurefind ‘갈래 보기’. 코어 tabs.js엔 안 넣음(애드온 전용 → 위쪽 경로 표시는 기본값). 2차: 리롤·되감기 갈래(메시지 갈림 기록 필요), 이어받기 없는 옛 분기 추정. 테스트 branchtree. 실기기·RisuBard·PocketRisu 미확인.
- **11-19 v2.2.18 + 장기기억 0.3.19**: nsfwlife PHASE_MOOD(단계별 label·line) → lifeView.phaseMood, lifeLine 주입(320자), lifecards ‘주기’ 줄. 아래 버그리포트 4건 포함.
- **11-19 버그리포트 4건**: ① pot/auto-wiki 롤백 실패 시 이전 기록 status 'superseded'로 두고 새 응답 계속 기록(예전엔 manual rollback-conflict로 멈춤), retryableAutoRecords에 manual rollback-conflict 포함·완료 시 같은 messageIndex 충돌 숨김, conflictui ‘새 응답 반영’(auto.retry) ② people-import compileEach(인물별 실패 failedPeople, 전원 실패만 오류)·retryFailed, aitools 실패 목록+버튼 ③ cycle-tracking 연도 1~4자리+년, cycleUtc(setUTCFullYear, 0~99년), ISO 연도 4자리 패딩, nsfwlife dayN 동일 ④ featurefind ‘장기 기억 옮기기’(memoryfileui 이미 있음). 테스트 bugreport-1119. auto-wiki 컨트롤러 경로는 단위 테스트 없음·실기기 미확인. 
- **11-19 v2.2.17 + 장기기억 0.3.18 + AI 만들기 0.1.10**: API key — 기본 분석 모델 mode "memory"(리스 메모리 모델)→submodel(memorystore 기본·runai mode0·followHubPick, 직접 고른 memory는 explicit), hubPickOf(writer 단계 먼저). 편집 중 갱신 — personedit normItem(정규화된 위키에서 expected) editSectionText·editMetricValue·editRecord·removeRecord·infotab 삭제. 페르소나 번역 — translateItemsPrompt·readTranslatedItems(칸 번호), 못 맞추면 오류. flowsettings edit(fn,id) swapCard·openIds, settingstab advData 재사용(reuse)·details·스크롤 복원. 테스트 edit-expected·pbtranslate·backfillstop.
- **11-19 v2.2.16 + 장기기억 0.3.17 + Cellar 0.1.3**: null.id — personv2 마음 흐름은 doc 있을 때만, lifecards 카드 wrapper·nsfwStatusCard·nsfwTempCard doc 없으면 null. infoBtn 열 때 화면 밖이면 translate로 밀어 넣음(max-width min(240px,100vw-32px)). managehubcss 모바일 .rb-set2 grid-auto-rows:max-content(탭 행이 14px로 줄어 제목과 겹침)+탭 오른쪽 흐림. Cellar(main 644a312~): 엔진 재빌드·health engine·busy 정규식·시험 이름 — **Atelier 릴리스 때마다 node tools/build-cellar-engine.mjs로 Cellar 엔진도 다시 빌드·푸시**.
- **11-19 장기기억 0.3.16 배포**: nsfwlife ensureHotGoals — 달아오름 90↑면 folder.drive.goals에 sex 목표 저장(hot:true, 있으면 desire만 올림), hotActors 대상 없으면 {{user}}. nsfwturn applyLifeTurn에서 호출. 테스트 nsfwlife.
- **11-19 v2.2.15 릴리스 + 장기기억 0.3.15**: memoryhuman keyOf(folder)·setUserNames·displayOf — 위키 제목·별칭·성 변형(sameKoreanPerson)·{{user}}/페르소나 이름을 한 열쇠로(counterparts·pairView·stageOf). personv2가 setUserNames(userLabel·userIdentity). recorder isUserNameLike(괄호·님/씨/군/양·성 변형) → 새 인물 안 만듦·actor:user로. 테스트 relations-dedupe.
- **11-19 v2.2.14 릴리스 + 장기기억 0.3.14 배포**: null.store — people-import applySelection이 await store.flush() 뒤 this.pendingSave를 다시 읽다가(그새 begin()이 null로) 터짐 → 지역 saved로 들고 감, 새 작업 상태는 안 건드림(tests/peopleparse 재현). memory 화면 저장은 memstore.js memStore(ctx)로(ctx.memory 비면 안내 오류) — people.js editFolder·lifecards saveN/saveLife·nsfwcard save.
- **11-19 장기기억 0.3.13 배포**: nsfw.boost 기본 켜짐(desire/para `!== false`) — nsfwturn profOf·lifecards 스위치·nsfwprofile normalize. 테스트 nsfwlife.
- **11-19 v2.2.13 릴리스**: homegridcss 최근 기록 — .rb-hrecent align-items:stretch(목록이 2/3 폭만 쓰던 것)·.rb-hrec-list 칸 안 스크롤(8개, 아래 흐림).
- **11-19 v2.2.12 릴리스 + 애드온 10개 배포(움직임)**: dom.js EASE(.22,1.12,.36,1 살짝 넘침)·EASE_OUT·EASE_IN, motion 기본 220ms, fadeUp 10px+scale. app.js 창 열기 340ms·닫기 EASE_IN, 화면 fadeUp 260ms. styles.js 토큰 --rb-ease/-out/-in(:root,.rb-root), 키프레임 rb-in/pop/expand/bs-up 키움, 등장 animation→var(--rb-ease), transition 시간만 있던 곳→var(--rb-ease-out,기본값) 21개 CSS 파일, 누름 scale(.965) 후 스프링 복귀, 대화상자 rb-pop .3s. 기본값 붙인 var라 호스트(스텔스·위젯)에서도 유효. run-addons-ui e2e는 이전부터 chattheme 받기 단계에서 실패(이번 변경과 무관, stash로 확인).
- **11-19 안내서 정리**: guide/memory.html — 맨 위 ‘최근 바뀐 점’(0.3.11·0.3.10·v2.2.11), 새 절 #body(성욕·오늘·마음 흐름·사람다움·성감대·왜/i/직접 고치기), #ai-cost·#prune(기록 방식 아래), Erosync 절에 사용 중단 경고. manage.html Risu64 줄, addons.html Erosync 목록 정리.
- **11-18 장기기억 0.3.11 배포**: ui/screens/memory/aicost.js(AI_COST 기능별 호출 종류·설명, aiTag 배지+i, aiLegend) → mhome 기억 옵션·임베딩·Jev, flowsettings 성인 항목(withTag). ensureMemAddonCss를 두 화면에서 부름(i CSS).
- **11-18 v2.2.11 릴리스 + 장기기억 0.3.10 배포**: 아래 미배포 항목 전부 포함(사람다움·성욕 게이지·몸과 마음 엔진·구역 이동·위키 정리·People JSON 복구·토큰 절약/옛 대화 빼기 기본 켜짐). 아카 글 docs/arca/memory-0.3.10.html(+img/memory-0.3.10/). addonlib 변화 없음 → memory minCore 2.2.4 그대로.
- **11-18 기본값(미배포)**: inject.saver·inject.trimOld 기본 켜짐(`!== false`, 끈 사람만 false) — memoryinject effectiveInject·trim·computeTrimFrom, mhome 스위치, 테스트 jev-saver 고침, 안내서 memory.html.
- **11-18 정리(미배포)**: engine/wikiprune.js(PRUNE_LIMITS 지식 30·비밀 15, importance·similar, deletePersonItem로 지움, 고정·manual 남김) → nsfwturn 매 턴 + infotab ‘지금 정리’. people-import peopleImportParseJson: stripModelNoise·끝 쉼표·salvageJson(jsonparse export) + 잘린 마지막 인물 버림(tests/peopleparse). memoryinject: 기억 블록 비어도 nsfw·human·life·drive 넣음. lifecards: live()/repaint 카드만 다시 그림, subtabs 모바일 휠 bottom = -(스크롤 영역 padding-bottom)으로 아래 막대에 붙임, openLifeEditor, 성감대 메모·지우기, infoBtn 바깥 클릭·Esc 닫기. NSFW 상태 구역 맨 위 지금 상태. 토큰(대략): 매 턴 기록기 지침 +사람다움 107·성인 348(장면 314·월경 285 기존), 프로필 생성 1회 모양+규칙 ~1056, 주입 꽉 찬 인물 1명 ~311(성인 149·사람다움 99·몸마음 63).
- **11-18 추가 12종(미배포)**: nsfwlife traitAdj(즉흥성·주도성 0.85~1.15)·dayFactor(장면 when·술)·satFactor·mood(MOOD_KEYS, 턴당 -5)·habits(bond)·developZones(zone.dev, DEV_LEVELS 30/60/85)·trace(TRACE_MAX 14)·temp.trust·annAlerts(100턴/주년)·PREG_CHANCE·todayLine(lifeLine 한 줄로 압축). 기록기 HUMAN_STAGE1 mood·bond, NSFW_STAGE1 touch·sat. 화면 lifecards 오늘·기분·임신·만족·변화 기록·compareCard·신뢰·버릇·알림·개발도. 테스트 nsfwlife.
- **11-18 토큰·버그 점검(미배포)**: 새 기능은 AI 호출을 늘리지 않음(기록기 줄·프로필 칸만). 지침 줄임 NSFW_STAGE1 1645→1213자, HUMAN_STAGE1 351→228, NSFW_SHAPE 1089→887, NSFW_RULES 3449→3063. 주입 humanLine 목록 2개·220자, extLine 200자. 버그: 리롤 같은 턴 행위·게이지 이중 반영(f.life.evAt), 한 턴 같은 게이지 보고 중복, 짐작한 이전 경험이 매 턴 바뀜, 상대 {{user}} 표기, 상세 정보 3번 그리던 것(personv2 infoCache). 달아오름 90↑ 강제 계획은 사용자 결정대로 계속 — {{user}}가 reply no(분명히 밀어냄)면 applyDrive가 그 인물 REST_TURNS 쉬게 해서만 끊김.
- **11-18 이어서(미배포)**: 달아오름 → 장면 계획(scenedrive pickPlans lustOf·hot, LUST_FORCE 90, memoryinject lustOfName·hotActors), lustMult(0.5~2, NSFW_SHAPE·rules, 카드는 보기만) + 전체 달아오름 배수 gaugemult lust(설정 게이지 배수 카드), boost 스위치(nsfw.boost desire/para → triggerHit 글 맞대기), 기록기 gauge·past 줄 → tickLife events, 프로필 past(est) → lifeView prior, 배경 효과(personv2 rb-heat·heatFx), i 버튼(lifecards infoBtn·LIFE_INFO, nsfwcard GAUGE_INFO), 관계 온도 그래프(smoothPath), 성감대 실루엣·라벨(humanitems 좌표 바뀜), NSFW 구역 순서 상태·취향·몸·장면.
- **11-18 장기기억 사람다움·성욕 게이지(미배포·버전 안 올림)**: 엔진 `engine/nsfwlife.js`(folder.life — tickLife: 성욕·피로·경험·사용 횟수·만남·기념일·온도, lifeView/lifeSection 주입, usesToPrefs, jealousyOf·missOf 계산만) + `engine/humanitems.js`(nsfw.human/ext/zones, BODY_PARTS, applyHumanReports, HUMAN_SHAPE·RULES는 NSFW_SHAPE에 합침). 기록기 `recorder.js` NSFW_STAGE1에 act·sleep·zone·trait(ext), HUMAN_STAGE1(trait 일반, 항상) + humanFrom → memoryturn nsfwQueue. `data/nsfwturn.js` applyLifeTurn(턴마다, 애드온 onTurn info.people·api로 게이지 배수). 주입 memoryinject humanSection·lifeSection. 화면 `ui/screens/memory/subtabs.js`(PC·모바일 모두 한 장 + 이동 장치: PC 독, 모바일 휠 — 스프링·관성 flingTarget·끝 고무줄 rubber·스크롤 따라 도는 progressOf, 칸마다 vibrate), `lifecards.js`(lustCard·moodCard·bodyCard·humanCard), personv2 관계/상세/NSFW/기록 세부 탭. 테스트 tests/nsfwlife.test.js. 실기기·RisuBard·PocketRisu 미확인, 애드온 dist 미빌드.
- 11-18 옛 대화 빼기 강화(장기기억 애드온): `engine/historytrim.js` trimUntil·gateProcess + `data/memoryinject.js` process 훅(startTrim/stopTrim, 경계 2초 캐시, 훅 있으면 beforeRequest의 글 맞추기 생략) + `memory.js` 시작/정지 연결. 기본 남길 턴 20→10(TRIM_KEEP). 둘 다 애드온 번들(addonlib 공유 아님). 시험판 test-addons/memory-test.dka. 미확인: 실제 리스에서 chat_index CBS로 빠지는지·토큰 수.
- 11-18 DA Interop 역방향: `src/data/duskbridge.js`(call/reply 키, 메서드 표, 허용 `dusk.bridge.perms.v1`, 쓰기 매번 확인) + 스니펫 `createDuskClient`(interopSnippet.js) + main.js 연결(허용은 호스트 토스트 클릭). 문서 `docs/interop/dusk-client.md`, 테스트 `tests/duskbridge.test.js`. 허용 관리: 플러그인 탭 연동 설정의 `#rb-bridge-perms` 카드(plugins.js permsCard, sub "interop"으로 바로 감) + featurefind 항목. 남은 일: 스니펫 원본 저장소(Pyser08/dusk-atelier-interop) 갱신, 실기기 확인.
- 11-18 Risu64 연동: `src/data/risu64link.js`(DA Interop `risu64/obfuscate` 동작으로 메시지 난독화, 한 줄 대기·10초 제한·실패 시 원문·시간 초과 60초 쉼) — `main.js` runLLMModel 래퍼와 `engine/runai.js` 직접 경로(Dusk 프로바이더·내 API)에 연결. 테스트 `tests/risu64link.test.js`. Risu64 쪽 패치 안내 `docs/interop/risu64-obfuscate.md`(상대가 적용해야 동작). 미포함: pot/llm-client 직접 프로바이더, 실제 기기 확인.
- **11-18 버그리포트 3건(미배포·버전 안 올림)**: ① aistop aiTask(label, fn(signal)) — stopAll이 작업 신호도 끊음. memoryrunner backfill = aiTask("지난 대화 분석") → backfillRun(신호 합침 anySignal), 중지된 묶음 failed·bump fails 안 셈(r.stopped), 서버 분석이면 follow가 cancel ② 설정 backfillBatch(1~10, 기본 3, planBackfill size)·backfillParallel(1~3, 기본 1, 429면 limit--), 동시 처리 땐 applyAnalysis keepAhead(커서 안 되돌림). UI: mhome 기억 옵션 ‘지난 대화 분석 속도’(#rb-mem-bfspeed), featurefind 항목 추가 ③ 기기 비용: backfill이 indexMessages·aiIndexes를 한 번 만들어 shared로 → reconcile(folder, messages, index)·loadReconciled(…, index). 위키(리수폿 backfillPot) 깊은 복사는 손대지 않음(남은 일) ④ jsonparse parseJson이 <Thoughts>/<think> 먼저 지움(digest 실패) ⑤ 엔진 버전: node-entry ENGINE_VERSION(build-cellar-engine define __VERSION__), probeCellar가 health.engine 읽음, cellaranalysis engineNotice → prepare notice(세션 1번) → backfill notify. Cellar 쪽은 fix/engine-thoughts(23e3d6f, main에서 분기, 미푸시)에 엔진 재빌드·health engine·busy 재적용 수정. 시험 tests/backfillstop.test.js. 실기기 미확인.
- **11-18 장기기억 0.3.9 배포 — 성인 주입 수정**: nsfwSection·pickPlans/driveSection에 present(이름 없어도 장면 인물) — memoryinject가 manifest person + character.name 전달. nsfwInjectLine에 pref(성적 지향)·axes·humor, folder.nsfw 없어도 위키 sexualDesire/paraphilia 줄. 테스트 nsfwprofile·scenedrive 3건. 실기기 미확인.
- **v2.2.10 (11-18)**: 애드온 패치노트 — build-addons가 CHANGELOG에서 `## <애드온 이름 앞부분> … x.y.z` 절을 최근 4개 addons.json notes로(engine/addons.js addonNotesFrom·notesBetween), data/addons.js install()이 버전 올라가면 NOTES_KEY에 쌓고 takeNotes, whatsnew maybeShowAddonNotes(app.js 열 때). runai 보조 모델 키 오류 안내. Erosync 목록에서 뺌(dist 파일 유지).
- **11-18 장기기억 0.3.8 배포**: memoryrunner followHubPick — 분석 모델이 기본(memory/submodel)이면 위키 모델 허브 ‘내 API’(pickFor(cfg))를 따라감(버텍스 사용자 키 없음 오류 제보). 본체 runai.js 보조 모델 키 오류 안내 문구는 커밋만, **본체 릴리스 필요(미릴리스)**.
- **11-18 애드온 배포: 장기기억 0.3.7 · Erosync 0.1.13**(본체 v2.2.9 그대로): ① cyclesync.js applyCycleEvents가 문서별 마지막 이력 after도 맞춤(이력 없이 고쳐 리롤·수정 때 rollback-conflict ‘수동 확인 필요’ 매 턴 뜨던 제보) ② Jev 공급자 custom(직접 주소, jevmodal 고급 주소칸) ③ 게이지 targets: 편집창 ‘적용 인물’·제안 ‘이 인물만’ ④ 시간선·상황 ‘날짜 고치기’(ledger editSceneWhen, s.whenBy='user'). 남은 것: 첫 응답 전 위키 미연결이면 인물 가져오기(카드·로어북 전체)가 막힘(aitools toolsFor) · 실기기·e2e 미확인 · 제보의 ‘기록’ 문서 충돌이 다른 경로인지 미확인.
- (11-17 화면) ui/screens/memory/adultcands.js adultCandCard(후보 두 묶음, 잠금 f.adultLocks[id], 삭제, 검토 대기는 반영, 우상단 다시 뽑기(adultreroll.rerollAdult)·직접 추가(adultseed.addManualAdult → 성인 프로필 다시 만들기 묻기)). rerollWikiCandidates에 locks. personv2 NSFW 탭에서 옛 후보 패널·다시 뽑기 카드·직접 쓰기 카드 뺌. nsfwcard 게이지 .rb-ng(성적 수치/성향 묶음), 체위 .rb-ns-pos 격자, 유혹·농담 .rb-ns-box. CSS는 memaddoncss.
- (11-17) prompts.json(성적 욕망 지시문 2곳)도 adult 표현 뺌 → pot-port ‘프롬프트 라이브러리가 원본과 같음’ 시험 retired. **유지한 adult**: 미성년 차단·나이 근거 조건(person-refresh·person-thorough-refresh의 adult evidence, prompts.json “Never make a minor…”, 개방성 성인 여성 근거, actual adult sexual scene/clear adult sexual proposition, 나이 판정 코드), 바람 의심 기능의 성인 연인 정의.
- (11-17) 사용자 결정: 지시문에서 "adult" 표현 빼기(성인 지침은 사용자가 외부 프롬프트로 넣음 — 없으면 작동 안 하게 해 둠). 뺀 곳: nsfwprofile NSFW_RULES, recorder NSFW_STAGE1, people-import(묶음 끝 문장·runNsfw·peopleSexualPromptRules 3곳·성적 필드 생성). displayko는 사용자가 이미 뺌. 남은 곳: pot 나이 판정 코드(people-metric-ai·person-refresh, 미성년 차단 로직이라 유지), person-thorough-refresh·director-runtime 지시문 몇 줄.
- (11-17 추가6) 이미 아는 사이: recorder run.user(control source:user)·payload userInput·startLine 추가 줄, startFromContext(유저 입력·최근 맥락 인용) → emoseed.seedFromStart(START_SEED close 6/6, friendly 4/4, 올리기만·쌍당 한 번, {{user}} 감정 제외)를 memoryapply applyHuman 뒤. romance.timeline: folder.start 있으면 met → known(“이미 아는 사이로 시작”). 성인 항목 설정: flowsettings part basic에도 adultHost(featurefind 경로 POT로 — 코어 파일), 욕구 기록 = 이상성향 기록(profileseed가 옛 설정 맞춤). 체위: NSFW_RULES 8~12/4~6, kind position|place|play(posKind 짐작), POS_MAX 30, recorder taste 줄에 갈래, nsfwcard 갈래별 칩·편집. adultseed: desires=kinks 함께, rollAdult 이상성향 늘 1개. adultreroll → nsfwcard.regenerate({keep sexual}) 저장본 위키로. nsfwDesireCard(updatePeopleSexualField를 저장본+작동 위키 둘 다). nsfwSection에 위키 sexualDesire/paraphilia 140자.
- (11-17 재구성2) **장면 판단 = engine/scenedrive.js**(folder.drive {turn, goals{actor>target:{kind,want,move,desire,rung,streak,last,fulfilled}}, rest, log}). DRIVE_STAGE1(aim/reply/done)을 recorder 1단계에 nsfw일 때 NSFW_STAGE1과 함께, driveFrom → memoryturn driveQueue/takeDrive → nsfwturn.applyDriveQueue(applyDrive: reply yes면 stepWidth(성적 즉흥성, 욕구), no면 -1, done reached면 rung 5·욕구 절반, STREAK_MAX 3 연속이면 REST_TURNS 2). 주입: memoryinject driveSection(pickPlans: 행위자·대상 장면에 있음, 쉬는 중 제외, 욕구 확률, seeded(drive.turn|메시지 수)로 리롤 같은 계획, limits 태그). 규칙 글은 Erosync director.rules·sexualProposal·sexualTargets·decision·knowledge·inject.head에서 줄여 옴. nsfw.tags {likes,limits}(normTags), nsfwInjectLine에 금기. UI nsfwcard.js: openNsfwEditor(전 항목), nsfwTagsCard, export/importNsfw(dusk-nsfw v1), nsfwStatusCard(driveOf), nsfwTempCard(emoTemp: folder.emo log 되짚기 0~10→0~100). 시험 scenedrive.test.js·recorder-cycle 추가 1개·e2e run-erosync-ui NSFW 단계 갱신(더보기 메뉴 시간 초과는 예전부터).
- (11-17 재구성) **성인 프로필 = 채팅별 장기기억 folder.nsfw[문서 id]** (Erosync 프로필 안 씀, 사용자 결정: 완전 대체·기본 성격과 함께·기존 값 안 가져옴). engine/nsfwprofile.js(normalizeNsfw·NSFW_SHAPE/RULES·applyNsfwReports·nsfwSection·withRolledSexual). 생성: people-import peopleImportBatchPrompt options.nsfw(사람마다 nsfw, 검사 전에 떼어 냄)·runCharacters({nsfw})→{nsfw}, 한 명 묶음도 묶음 지시문(single은 한도 초과만), runNsfw(성격 있는데 nsfw 없는 인물 4명/호출). profileseed.ensureProfiles가 둘 다 하고 folder.nsfw 저장(by user면 안 덮음, 무작위 성적 수치 옵션 적용). 갱신: recorder NSFW_STAGE1(taste·sexval, sexualDesireEnabled일 때)·nsfwFrom → memoryturn nsfwQueue/takeNsfw → data/nsfwturn.applyNsfwTurn(애드온 onTurn). 화면: ui/screens/memory/nsfwcard.js(personv2 NSFW 탭, Erosync 요약·온도·태그 카드 뺌), adultreroll 성적 수치 → folder.nsfw. 주입: memoryinject compose 끝에 nsfwSection(최근 4메시지에 이름 나온 인물, 최대 4). memory index: seedErosyncNow·backfillErosync 끊음, mhome ‘지난 대화 분석에 Erosync도’ 뺌(featurefind 수정 — 코어 파일). Erosync 애드온 자체는 그대로(끄면 됨). 남은 Erosync 표시: 위키 요약·관계 탭의 Erosync 목표·경쟁(Erosync 켜져 있을 때만).
- (11-17 월경 진단) CYCLE_STAGE1에 필수 women|이름들/none 줄, cycleFrom이 women| 이름으로 여성 표시, recorder got.cycleDeclared. memoryturn: 보고 0명 + declared → 건너뜀(여성 없음), 미선언 → logFailure "월경 줄을 빠뜨렸어요 — 문제".
- (11-17 검열 구분) engine/refusal.js(refusalText 거절 문장, blockedError 안전 필터, 검열:/문제: 접두사). erosync runJsonTask: 차단·거절이면 검열 오류(거절엔 repair 재호출 안 함), 빈 답은 문제. seedMany 사유 문제:/검열:. people-import runCharacters 동일(거절이면 한 사람씩 재호출 안 함). erosyncturn failNote·profileseed → logFailure(실패 기록, 전체 기록에도 자동). memlog explain 첫 규칙 검열.
- (11-17 진단) pure-profile positionPreferenceValue: preference 한국어·동의어 허용(예전엔 enum 아니면 버림), prompts 스키마에 항목 모양+enum은 영어 유지. seedMany 결과에 positions·note·구체 reason, erosyncturn why1로 전체 기록 제목에 사람별 결과. memoryturn: 월경 꺼짐 사유(욕구 기록/월경·임신 기록 스위치, 바뀔 때만)·켜짐이면 턴마다 보고 요약(cycleNote). 위키 월경은 sexualDesireEnabled && features.openness.cycle 둘 다 필요.
- (11-17 캐시) 묶음 성격 지시문: request_ref를 맨 끝 줄로, 자료는 ref 순 → 지시문+자료 앞부분이 묶음끼리 같음. 기억 블록 기본 위치 end라 안전, 기록기·Erosync 지시문은 고정 글. 한 사람 runCharacter 지시문은 요청 번호가 앞에 있음(원래 코드, 안 고침).
- (11-17 점검2) seedMany 기준 비교를 seedUserMark(userOverrides·locked)로 — 예전 JSON 전체 비교라 분석 중 duskTurnUpdate가 값을 바꾸면 결과 폐기. seedHasPositions는 variants도 봄. duskTurnUpdate evidence도 duskMemoryLines, memory 1800. erosyncturn: fillMissing 진행 중 이름(filling) 중복 방지, busy는 fill·fails 시도에서 제외. 월경 맞춤은 link.settle(memoryrunner·affhud가 부름) 때 반영.
- (11-17 추가5) 체위 3명 문제: autoStart는 unmatched 새 이름만(2턴·턴당 3명) → 기존 Erosync 인물은 체위가 비어도 안 채움. erosyncturn fillMissing: 새 출발값을 안 만든 턴에 detail.likes/dislikes 빈 인물 4명(이번 턴 인물 먼저, overridden·sfw·nonPerson 제외, 인물당 FILL_RETRY 2, AUTO_KEY scope.fill) seedMany. SEED_PER_TURN 3→4. 비용: 빈 인물이 남아 있는 동안 턴마다 seedMany 1번(≈6~7호출).
- (11-17 추가4) 체위 미생성 원인: duskEnsureProfile이 새 mob 프로필을 analysisStatus 기본값 ready로 만들어 seedMany가 건너뜀 → provisional로, evidence는 duskMemoryLines(12줄×400). seedMany 건너뛰기 조건: ready+positionPreferences 있음(또는 locked). erosyncturn: 분석 안 된(임시값) 이름도 SEED_RETRY까지 재시도. 월경: recorder CYCLE_STAGE1에 period·loss·outside·암시 관계, cycleFrom(random 주입) outside→20% none; data/cyclesync.js applyCycleEvents를 link.settle 뒤 위키 구획에 반영(cycle-tracking.js는 코어 공유라 안 고침).
- (11-17 점검) runCharacters: 모델 호출 실패는 한 사람씩 재호출 안 함, 위키가 그사이 바뀌면 미룸(deferred, 실패 횟수 안 셈), 치명 오류는 전원 실패로 끝. ensureProfiles는 응답 자동 기록(rt.auto) 중이면 건너뜀. (Erosync 체위 추론의 미성년 문구는 사용자 요청으로 뺌 — 기본 프롬프트에 이미 있음) runCharacters 자체는 모의 시험 없음(모델·자료 수집 의존).
- (11-17 추가3) 기본 성격 묶음 호출: data/pot/people-import.js 끝에 peopleImportBatchPrompt(한 사람 지시문 규칙 재사용, people 배열)·planPeopleBatches(겹치는 자료 1번, chunkChars 한도, 최대 4명)·PeopleImportController.prototype.runCharacters(검사 실패·누락·혼자 한도 초과는 runCharacter로). profileseed.ensureProfiles가 runCharacters 사용. 실제 모델 응답으로 묶음 검사 통과하는지는 미확인.
- (11-17 추가2) 무작위 성적 욕망·이상성향 즉시 반영(engine/adultseed.js applySeedCandidate·unapply·reject/deleteAdultCandidate, 줄 단위). 후보 3명 문제 원인: 위키 people.profile이 있는 인물에만 후보를 넣는데 프로필은 writer가 그 턴에 다룬 인물만 init → data/profileseed.js ensureProfiles(importer.runCharacter, 턴당 4·backfill 8, 실패 3회 제한)를 seedWikiNow 앞에. Erosync 출발값 memory에 위키 성격·성적 욕망·이상성향(memoryturn personaOf), prompts.js positionPreferences 기본 4~6/2~4 추론. 미확인: 실기기, {{user}} 문서도 프로필을 만드는지.
- (11-17 추가) Erosync NSFW 카드: 성적 항목+8축 한 게이지 묶음(#rb-ero-axes, 같은 이름은 성적 항목 우선), 좋아/싫어 체위·장소 빈칸도 표시. 전체 기록: memlog.js createEventLog/logEvent(dusk.memlog.all.v1, 300개, 실패 add()도 자동 기록) → memory.eventLog, faillog.js openEventLog, mhome 실패 기록 보기 아래 #rb-mem-allbtn. 기록 지점: memoryrunner 성공·memoryturn 위키 단계·memoryinject 넣기·erosyncturn 출발값. 시험 tests/eventlog.test.js.
- 방향(사용자 합의): Erosync·리수폿을 우리 방식으로 재구성. 인물 목록은 장기기억 기록기만 정함, Erosync 전체 인물 찾기는 수동 버튼에만. 기존 기능은 모두 그대로 동작해야 함.
- 1단계(완료): Erosync 자동 출발값 → 인물별 seed. 엔진 연결부 `duskProfileSeed`(없으면 이 채팅 소속 persistent_mob 프로필+registry 엔티티 생성 → 자료에 이름 있으면 startSingleProfileReanalysis 'full', 없으면 임시값), `duskFullEstimate`(자료·글자·찾기 묶음 수), profiles.seed/estimate → data/erosync.js op "seed"/"estimate". `data/erosyncturn.js` autoStart 재작성: AUTO_KEY(dusk.erosync.auto, scope별 counts·done 저장)·AUTO_LOG_KEY(why·names·results), NEW_MIN_TURNS 2, 빈 채팅은 이번 턴 인물 최대 3, source "backfill" 제외, 전체 분석 호출 없음. `memoryturn.js` backfillPot~Wait 사이 tellTurn에 source "backfill". runJsonTask 429: 5·10·20·30초+duskRateUntil 공유 대기. UI: 전체 버튼 confirmDialog(fullEstimateText), 자동 토글 문구.
- 확인: npm test 1726 통과·build·check 동일함, e2e run-erosync 통과. run-erosync-ui는 위키 ‘내보내기’ 메뉴 단계에서 타임아웃(수정 전 main 상태에서도 같음 — 별개). 실제 RisuAI에서 seed 1인 분석은 미확인.
- 2단계(완료, 리폿 2): `engine/memoryinject.js` EMO_TITLE(방향별 0~10)·STAGE_TITLE(양방향+장면), wikiAware(text, messages) — 요청에 RISUPOT_DIRECTOR_NOTE가 있으면 Feelings 제목을 EMO_TITLE_WIKI(참고용·호감도는 정리 노트 −100~300)로, data/memoryinject.js insertBlock 직전 적용. 기록 시점 줄(cursor.at+1 < messageCount−1이면 'Recorded through message N of M', 예산 밖). `engine/rawrecall.js` stripStatus로 [Status:…] 제거. 시험 memory-scale.test.js. 미처리: NPC 감정 초기값(카드·위키 '절친' 같은 비구조 관계는 AI 판정 필요), convertAffinity 재동기화(정리 노트 기준으로 대신 해결), 리수폿 노트 쪽 척도 표기(생성 파일이라 ② 뒤에).
- 3단계(완료): 리수폿 생성 단계 끊음 — src/*/pot 96개 머리말 '직접 고침'으로, `tools/pot-split.mjs`는 --check 외엔 --force 필요, pot-port 시험 중 '함수 본문 같음'·'분리 도구 결과 같음' 2개 끔(retired, 동작 비교 시험은 유지). TASK-MAP 갱신. 첫 직접 수정: `data/pot/director-runtime.js` directorScaleLine — 정리 노트에 나온 수치의 범위(호감도 −100~300·의심도 0~100·음란도 0~300, prompts.json base.policies 확인) 한 줄 덧붙임.
- 기록 품질 피드백(11-17, 관계 안 적힘·기본 성격 안 적힘·성적 욕망 1명·가만히 있는 사람 임신): 기록 경로에서 이 브랜치가 바꾼 건 이름 맞추기(namekr)와 0.3.2 월경 줄뿐 — 관계·성격 쓰는 부분은 그대로. 가장 유력한 원인: 가벼운 지침(light) — recorder cap 3명, stage2Rules light면 npc|·view·habit·깊은 칸(deepMenu: 기본 성격·성적 욕망 등) 안 물음; 전체 지침 실패 2번 연속이면 auto.hold로 10턴 가볍게(지난 대화 분석·리수폿 검증 실패 뒤도 light). 고친 것: hold 10→3, settings.js 최근 기록 결과 요약 줄에 ⚠ 가벼운 기록. 임신: cycle-tracking은 sex| 보고가 있어야만 굴림 → `src/engine/cyclescene.js` cycleOnlyInScene(1단계 people·scene.who·이번 턴 기록 인물에 없는 여성의 sex 보고 제거, 로그) memoryturn 189행 적용. 확인 필요(사용자 자료): 해당 턴 '최근 기록 결과'·Writer Dusk 응답.
- 관계도 연동(11-17): removePairMemory가 lovers(직접 지정 애인)·bonds·rifts도 두 사람 것만 지움. relmap.js 노드 표시 이름 shownName — 장기기억 이름이 위키 문서 대표 이름/별칭과 한 명만 맞으면 위키 대표 이름(id·계산·Erosync 층 연결은 원래 이름 그대로). run-relmap 32 통과.
- 시험판 피드백 4(11-17): ⓐ 인물 띠 두 개 — wikiview 인물 전환(189행)이 새 배치(lay)에서도 replace(main, top(...))로 띠를 또 그려 칩(DOM 하나)이 아래로 옮겨 감 → lay면 null. 클릭 시나리오로 고치기 전 2개·후 1개 확인. ⓑ 상세 정보 'Erosync 성향' 카드 제거, NSFW Erosync 카드에 '성향 (8가지)'(#rb-ero-axes) — run-erosync-ui 기대 바꿈. ⓒ 수동 고치기: `src/engine/relremove.js`(removePairMemory: emo·rels·ties 두 사람 사이, removePairWiki: 서로를 targetRefs로 한 절·수치·links, promoteAlias) · wikiview '⋯ 인물 관리'에 '이름·별칭 고치기'(#rb-wk-rename, 별칭→대표 이름 칩, 장기기억 인물 aliases에도 추가) · personv2 관계 탭 모든 배치에 '○○와의 관계 지우기'(#rb-wk2-reldel, parts.removeRelation). featurefind.js는 코어 공유라 항목 추가 못 함. e2e run-erosync-ui의 '더보기 메뉴 파일 내보내기' 단계는 예전부터 실패(이번엔 타임아웃 대신 ✘).
- 시험판 피드백 3(11-17): ⓐ 성적 욕망 후보가 한 명만 — potstorage setItem이 f.wiki를 통째로 바꿔서 seedWikiNow가 그 사이 넣은 후보가 덮임(지난 대화 분석 중 연속 저장). seedWikiCandidates가 seeded인데 candidate_seed_<doc>_ 후보가 하나도 없으면 다시 넣음(검토는 status만 바뀌어 남음), 옵션 전 인물은 'skip:<doc>'로 따로 표시(예전 기록은 before 검사로 보호). ⓑ 지하연/하연 별개 문서 — memorylines.canonName(코어 공유)은 성 2글자 이상만 맞춤 → 애드온 전용 `src/engine/namekr.js`(sameKoreanPerson·canonNameKo: 흔한 한국 성 한 글자 + 이름, 한 명일 때만)로 감싸 recorder.js·memoryapply.js가 사용, Erosync matchProfile도 같은 규칙. 이미 생긴 중복은 사용자가 합치기. ⓒ 상세 정보↔NSFW 성향 불일치 — 화면이 어느 것인지 확인 중(상세 정보 'Erosync 성향' 카드는 하나, NSFW에는 '직접 고치기' 창의 AI 값/고친 값). ⓓ 체위·유혹 방식이 한 명만 — 자료(장기기억 요약)에 그런 장면이 없으면 AI가 비워 둠(지어내지 않는 규칙). e2e run-recorder-ui는 '…에서 더 보기' 버튼 안 보임 타임아웃(변경 전에도 같음, 별개).
- 호출 묶기(사용자 요청): 엔진 duskProfileSeedMany(people) — duskEnsureProfile로 프로필 확보 → singleReanalysisTarget/Source로 자료 → SEED_GROUP(4)명 묶음마다 축 axisCallChunks(2명)·scoreSexualAxesForGroup·프로필 1번·axisKoreanForBatch → 1인 분석과 같은 저장(baseline 다르면 안 덮음, 임시 인물 evidence 유지) → duskKoFillMany(전체 1번). data op 'seedMany', erosyncturn seedBatch(없으면 seed 한 명씩), erosyncseedall 4명씩. 4명 ≈ 6~7번(예전 16~20). 실제 모델로 호출 수 미확인.
- 6명 중 3명 Erosync 값 없음(시험판 피드백): 빈 채팅 경로 EMPTY_MAX 3 → 나머지는 그 턴에 세지도 않아 두 턴 더 필요했음 → EMPTY_MAX 8, seedPeople을 seedQueue로 줄 세움(분석 중 준비된 이름 버리던 `if (seeding) return false` 제거). 빠진 인물 수동 보충: `src/data/erosyncseedall.js`(chatPeopleToSeed·seedAllChatPeople·chatPeopleList) + 출발값 만들기 카드 '대화 속 인물로 만들기'(rb-erosync-analyze-chat, 확인 창·진행 표시). featurefind.js는 코어 공유 모듈이라 그대로 둠(기존 ‘출발값 만들기’ 항목이 같은 카드로 감), run-featurefind 통과. 안내서 memory.html.
- 코어 안 고치기(11-17 사용자 지시): 애드온은 src/addonlib.gen.js 목록 모듈을 코어 것으로 쓰므로, 공유 모듈 engine/memoryinject.js 변경을 main으로 되돌리고 애드온 전용 `src/engine/memoryscale.js`(scaleBlock: 제목 바꾸기·기록 시점 줄, wikiAware)로 옮겨 data/memoryinject.js에서 적용. 코어 번들 리수폿 파일 9개 머리말도 main으로. 확인: 브랜치 코어 빌드 = main 소스 코어 빌드(CHANGELOG만 main으로 두고 cmp 동일), build-addons 뒤 addonlib.gen.js 그대로. 시험판은 애드온 .dka만(코어 시험판 없음). 화면 글 한국어: 매 턴 계산 때 duskKoAhead로 미리(세션당 인물 1번, 줄 세움, 같은 인물 동시 실행 막음), 탭에서 아직이면 '옮기는 중' 안내.
- 시험판 피드백(11-17) 대응: ⓐ 카드·로어북에 없는 인물은 seed해도 자료가 없어 미분석·위키 '다시 분석'도 '근거 없음'으로 실패 → 엔진 duskMemorySource(임시 인물 evidence=장기기억 기록을 자료로), singleReanalysisSource 폴백, seed 때·매 턴 계산 때 evidence 갱신 ⓑ seed 분석 실패가 ok로 와서 완료 처리 → ok:false, 같은 이름 3번(SEED_RETRY)까지 재시도 ⓒ 무작위 월경: 처음 볼 때 성별 미상(u)이면 건너뛰고 끝 → dusk.adultSeed.eroCycle에 미뤄 두고 성별 정해지면 여성만 cycle on. '성적 항목이 영어'(스크린샷: NSFW 탭 선호·체위·유혹/농담 칩) → `src/erosync/displayko.js`(koStrings·koParse·koApply·koMerge·KO_SYSTEM) + 엔진 duskKoFill(profiles.korean, root.duskKo 저장 — normalizeProfileStore 화이트리스트에 duskKo 추가) · 스냅숏 detail에 koApply · 1인 분석(full) 끝에 채움 · NSFW 탭이 영어 보이면 세션당 인물 1번 부탁 후 redraw(erosyncwiki koLater). 원인은 예전(0.3.0 전) 분석값 또는 모델이 규칙 무시로 추정. 칩 글자색을 var(--rb-text) 섞기로·싫어함 취소선 제거(memaddoncss). 화면 눈 확인은 못 함. 성적 욕망·이상성향: 이상성향은 설계상 약 45%는 없음, 옵션 켜기 전 인물은 제외.
- 4단계 진행 중(Erosync 엔진 모듈화, 조각별): ①조각 완료 — 축 정의(AXIS_KEYS·AXIS_SCALAR_KEYS·AXIS_DEFINITIONS·AXIS_OVERLAP_RULES·SEX_*·axisValueOf)를 `src/erosync/axes.js`로(글자 그대로 옮김, erosync.js 3행 import). 검증: 미정의 식별자 비교(eslint-scope, 전후 새로 생긴 것 없음)·npm test·e2e run-erosync·build-addons(erosync 번들 정상, dist는 되돌림). ②조각 완료 — 지시문 등록부 자료(PROMPT_TEXT_LIMIT·PROMPT_BRANCHES·PROMPT_PAGES·PROMPT_SECTION_INDEX·PROMPT_PAGE_INDEX·PROMPT_TEXT·PROMPT_DIRECTOR_IDS)를 `src/erosync/prompts.js`로(조립·덮어쓰기 함수 promptAssemble 등은 설정 상태를 써서 엔진에 남김). 같은 검증 통과. ③조각 완료 — 엔진 상태(api·저장소·실행 상태·가변 Map/배열)를 안 쓰는 상수·함수 486개를 `src/erosync/pure.js`로 자동 이동(원본 순서·글자·바로 위 주석 그대로, erosync.js 24k→16.5k줄). 판정: eslint-scope로 자유 식별자가 전역·axes·prompts·다른 이동 항목뿐이고, 재할당 없고, 초기값이 불변(리터럴·Object.freeze·함수)인 것만, 고정점 반복. 도구는 커밋 안 함(필요하면 같은 규칙으로 다시 작성). 시험 erosync-vendor의 글 꺼내기 시험 3개를 pure import + engineFns(with(pure))로 바꿈. 검증: 미정의 비교·npm test·e2e run-erosync·run-erosync-ui(49까지 이전과 같음)·build-addons. ④조각 완료 — pure.js를 층 순서(util→cbs→cycle→provider→source→backup→config→koco→profile→pure)로 나눔: pure-util·pure-cbs·pure-cycle·pure-provider·pure-source·pure-backup·pure-config·pure-koco·pure-profile.js + 나머지 pure.js(232개, `export *`로 전부 다시 내보냄 → 엔진·시험 import 그대로). 아래 층은 위 층을 안 불러 순환 없음(확인). 486개 내보내기 수 동일·미정의 없음. 주의: 옮긴 상수는 페이지당 한 번 만들어지고 Object.freeze는 얕음 — DEFAULT_CONFIG 등 중첩 객체에 직접 쓰는 곳 없음 확인(normalizeConfig가 새로 만듦). 함께 고친 것(재점검): ⓐ backfill 표시가 취소 때 안 풀려 실시간 턴도 계속 backfill로 빠지던 문제 → backfillUntil(마지막 예약+10분, 끝나면 0) ⓑ seed 실패(채팅 상태 없음 등)한 이름이 완료로 남아 다시 안 만들던 문제 → 실패는 done 해제 ⓒ 빈 채팅 경로에서도 {{user}} 제외. 남은 검토: 429 공유 대기는 장면 판단(메인 요청 마감 있음)도 쉬는 동안엔 바로 건너뜀(의도: 용량 부족 때 더 두드리지 않기). ⑤조각 완료 — 나머지 pure.js를 한 층 더(session→relation→analysis→director→lore→pure): pure-session(세션·저널·저장 목록)·pure-relation(관계·장부·이름)·pure-analysis(실행 기록·성격 변화·감사)·pure-director(장면 판단 입력·미리 판단·대기)·pure-lore(선택 로어·명단), pure.js에는 79개+다시 내보내기 14줄. 순환 없음·486개 그대로·미정의 없음, 같은 검증 통과. 다음 조각 후보: 엔진(erosync.js 16.5k) 안 상태 쓰는 부분 — 저장소 읽기/쓰기 큐(enqueue*·mutateProfileRegistry·commitStateTransaction*)를 상태 객체로 묶어 storage 모듈로, 그다음 분석 실행(compileProfilesFromInventory·startSingleProfileReanalysis), 장면 판단(beforeRequest·director), Dusk 연결부(dusk*) 순 → 남은 엔진 상태 쓰는 부분은 상태 객체로 묶어 나누기. 예전 후보: 축 채점판 함수(axisGuideForAnalysis 등) → normalizeEroticProfile·normalizeProfileRecord(값 정리) → runJsonTask(제공자 호출·재시도) → Dusk 연결부(duskProfileSeed 등)를 src/erosync/dusk.js로. 각 조각마다 같은 검증.
- 다음: ① (끝남) 기억 블록 척도 정리(리폿 2: 정리 노트 호감도 −100~300 vs Feelings 0~10 기준 하나로·척도 표기, 기록 시점 표시, rawrecall Status 줄 제거, NPC 감정 초기값에 카드·위키 관계) ② (끝남) 리수폿 생성 단계 ③ Erosync 엔진에서 쓰는 경로(축 채점·성적 축·프로필·턴·주기·태그·가드)를 모듈로 분리, 원본은 비교용.

## cache-trim (2026-11-16, main 1beb6a2에서 분기)
- v2.2.7 릴리스(11-16): 이미지 태그 확장자 모듈별 수정. main 머지·태그·GitHub 릴리스 확인.
- 월경 기록 됐다 안됐다(장기기억 애드온, 미배포·버전 그대로): `engine/recorder.js` recordTurn 1단계 ask의 minimal(LINES_STAGE1_MIN) 재시도에 CYCLE_STAGE1이 빠져 그 턴 cycle 목록이 비었음 → cycle이면 덧붙임. 시험 recorder-cycle 3번째. 배포하려면 memory 애드온 버전 올리고 publish 필요.
- 이미지 태그 확장자(코어, 미릴리스): 모듈마다 같은 이름이 확장자만 다르면 buildAssetIndex의 seen 중복 제거로 첫 묶음 이름만 남아 교정 결과 확장자가 그쪽으로 고정됐음. `engine/imgtagfix.js` variants(뗀 이름→실제 이름들)+withExt(AI가 쓴 확장자, 없으면 확장자 없음과 같은 변형 선택) — fixImgTags·resolveTag에 적용. 시험 imgtagfix-ext 7번째.
- **v2.2.6 릴리스(11-16)**: main에 머지(d9f4ab7)·v2.2.6 태그·GitHub 릴리스(dusk_atelier.js 첨부) 확인. 본체 대기 항목(이야기 시간·캐시 진단 기록·리스 자체 Gemini 순서·캐시 배치 연결·.dka) 모두 반영됨.
- 애드온 배포(11-16): 장기기억 0.3.1·프로바이더 0.2.8·Erosync 0.1.10(Erosync는 공유 모듈만 바뀜). 본체는 v2.2.5 그대로(이야기 시간·캐시 진단 기록·리스 자체 Gemini 순서·캐시 배치 연결은 본체 릴리스 필요).
- 커스텀 애드온 확장자 `.dka`: engine/addons.js ADDON_EXT·ADDON_ACCEPT(.dka,.js,.mjs…), customFileName → `<id>-<버전>.dka`, 빈 틀 my-addon.dka, tools/custom-addon·build-autoscroll-custom 출력 .dka(기존 .dusk-addon.js 파일은 그대로 두고 e2e는 둘 다 찾음). 본체 기능 — 본체 릴리스 필요.
- 프로바이더는 다시 실험 애드온(본체 통합 bf3a126 되돌림, 사용자 지시 11-16): 실험 게이트·ADOPT·BUILTIN 원래대로. 캐시 배치(data/cachelayout.js)는 애드온이 `ext svc cachelayout`로 달고, 코어 turninfo는 `layout: () => ext.get('svc','cachelayout')`로 찾아 씀(애드온 없으면 배치 안 함, 리스 자체 Gemini 순서 바꾸기는 코어 그대로). 홈 `#rb-home-prov`는 ctx.provider && 실험 기능일 때만. 간단 모드 simplePanel·quickstart는 애드온 화면에 그대로.
- Gemini 캐시 개편: `engine/provider/gemplan.js`(geminiCacheKind·minCacheTokens·cacheBoundary(cachePoint 우선)·planGemini·moveVolatileAfterUser), `data/provider/gemcache.js` 재작성(범위=봇|용도, 재사용·grow 4500 재생성+옛 캐시 DELETE·PATCH 연장·displayName `Dusk|키|앞부분해시|n|토큰`으로 재시작 복구·Gemini 4는 순서만). profile cache gv:2 — 옛 프로필은 auto로 이전(manual 유지), ttl 600. transport GET/DELETE 본문 없음 처리. 리스 자체 Gemini: `data/turninfo.js` beforeRequest가 모델명 gemini(≠dusk)면 moveVolatileAfterUser(훅 등록 조건: 캐시 알림·호출 표시 중 하나 켜짐).
- 3차: Vertex 명시적 캐시(gemcache isVertex — vertexBase·Bearer·projects/…/publishers/google/models/…·캐시 이름 전체로 DELETE/PATCH, build.js vertexBase export). 하이파 분리·이어붙이기: `engine/cachelayout.js`(dynamicHypa·splitHypa·appendLayout, <Past Events Summary> 1개일 때만, 멱등) + `data/cachelayout.js`(dusk.cachelayout {hypaSplit:true, append:false}, 채팅 hypaV3Data·비상시 로어북) → turninfo beforeRequest가 메인 요청·모델명 gemini|dusk일 때 적용(turninfo는 layout 있으면 늘 훅). UI: provider.js layoutCard(간단·한눈에). 보관 비용: cost.js storagePrice(cstore, 없으면 Pro 4.5/그 밖 1.0)·storageCost, addRecord store·summarize total.store(via cache-store는 호출 수 제외), gemcache takeStorage(만들기 ttl·연장분·일찍 지운 옛 캐시 음수), runner가 cache-store 기록, 사용량 탭 ‘캐시 보관 비용’·‘아낀 돈 − 보관’.
- 남은 일: 실제 Gemini(Studio·Vertex) 키로 미확인 · 이어붙이기의 로어북 찾기는 본문이 그대로 들어간 항목만(CBS로 바뀐 글은 못 찾음).
- 옛 대화 빼기 묶음화: `engine/historytrim.js` trimCovered에 `step`(경계를 step턴마다만 이동, 분석 미달이면 이전 묶음으로), `data/memoryinject.js`가 step=trimKeep 전달 → 남길 턴 2배 쌓이면 한 번에 줄임, 사이 턴은 캐시 적중. 시험 historytrim +2. 설정 문구(mhome.js)·안내서 memory.html·CHANGELOG 갱신. 미배포(애드온/본체 버전 그대로).
- 캐시 2차: ① `engine/storytime.js` insertTime — 규칙 블록(고정)만 맨 위, `nowBlock`(지금 값)은 마지막 user 앞. ② `engine/turninfo.js` cacheCause(dusk·dropped·prompt·edited + 앞뒤 조각), `data/turninfo.js` cacheLog(최근 12개, `ctx.turnInfo.cacheLog()`)·캐시 알림에 원인 줄. ③ `ui/screens/memory/advanced.js` cacheDiag 섹션(고급 모드). featurefind 항목 추가. 응답 아래 상자(callHtml): 요약 줄 캐시 %, ‘캐시(어림)’ 칸에 rec.cache.cause(원인·이전/이번 조각). Dusk가 끼우는 다른 블록 점검 결과: 공정한 전개(고정)·주사위(마지막 user 앞)·이미지 태그 알림·Erosync(마지막 user 앞)·페르소나(고정)·기억(기본 맨 뒤) — 문제는 이야기 시간뿐이었음. 시험 cachediag(새 5)·storytime 수정. 본체 변경(turninfo·storytime)은 본체 릴리스 필요.

# 현재 상태 — 2.2.0 브랜치 (main fd5fd34, v2.1.9 머지 뒤 분기 · 2026-11-13)

## 목표: 글래스 UI 개편 — 배치 갈아엎기 → 새 테마
- 기준 문서: `HandOff/UI-GLASS.md` (배치가 UI-STYLE.md와 부딪히면 UI-GLASS 우선). 견본 html(dusk-home-glass*.html)은 저장소에 없음 — 필요하면 사용자에게 받기.
- 기존 테마는 유지하고 글래스 테마 6종(dusk·night·sakura·aurora·sunset·mono)을 추가.
- **탭 하나 = 세션 하나.** 사용자가 탭별 변경안을 주면 그 세션에서: 목업(PC 1280·모바일 390) → 사용자 확인 → 구현 → e2e.
- 버전(package.json·CHANGELOG 새 섹션)은 지시 있을 때만.

## ▶ 다음 세션에서 이어갈 것 (11-15 기준)

- **인물 위키 B4 개편 (11-16, 브랜치 claude/cool-ride-t4bbw2, 미커밋·미배포)**
  - 배치: `memaddoncss.js` wkLayoutOf(m) 기본 "B4"(m.wkLayout ""면 예전 화면). mdetail 구역 탭 가로 줄(.rb-mem3), wikiview 한 줄 인물 막대(top3: 인물 수·찾기·칩·추가·⋯ 도구 — ‘빈 인물 추가’·‘로어북에 없는 인물 지우기’는 도구 메뉴), 위키 상태는 접힌 줄(.rb-wk4-status). 유저 칩 맨 왼쪽(.me), 성별 색 g-f/g-m(folder.orient 또는 Erosync gender).
  - personv2: infoBox(왼쪽 hero+summary("side")=수치·관계 한눈에(좁은 화면 matchMedia 760은 hero만), 오른쪽 탭 관계(기본)·상세·NSFW·기록). 요약 탭은 없앰 — 달라진 점·기억에 남은 순간은 log() 맨 위 summary("log"), 노리는 목표는 NSFW 지금 상태. 적대감 3+ 호감 고리·막대 cracked, 6+ broken(feelCard fancy·infotab .rb-emo2-big). 관계는 layoutB(B4: PC는 상대 칩 숨기고 관계 한눈에가 고르기), feelCard fancy(고리·막대·칸·하트), cycleViz(parseCycleBody, D-day·주기 띠), 요약 탭 .rb-sum-tab. 시안 A·B1~B3·C 코드는 남아 있음(미리보기 tools/preview.mjs ?wiki=1&lay= 로 비교) — 정리해도 됨.
  - infotab: 기록 카드 cls "rb-wk3-rec rg-<묶음>"(색·아이콘 CSS), 항목 본문 먼저·제목은 묶음 이름과 다를 때만·대상 칩, 월경 칸 제외, 감정 상대별 카드(.rb-emo2), 축 --v·수치 data-slot. erosyncwiki: 지금 상태 아이콘 줄, 끌리는 상대 비율 막대(.rb-ero-pref), 좋아함/싫어함 k-like/k-hate, 상대별 끌림 .rb-wk2-toward.
  - CSS 전부 memaddoncss.js(코어 styles.js·common.js 안 건드림). 미리보기: `.claude/launch.json` wiki-mock(5179) → `/?wiki=1&adv=1&light=1` 꽉 찬 시험 데이터(주인공 미오·선생님·NSFW·Erosync 가짜 스냅샷, 사진용으로 단추 없음, 시안은 `&lay=B1` 등 주소로).
  - Erosync: 프로필 지시문 descriptive value를 한국어로(erosync.js profile 언어 규칙). erosyncturn: 처음 보는 이름은 2턴 이상 나온 것만 모아 전체 분석 1번, 그 뒤 20턴 쉼(tests/erosync-turn 새 시험).
  - 시험: npm test 1699 pass, e2e wiki-strangers 12(도구 메뉴로 바꿈)·wiki-recorder 60·smoke(감정 카드 기대값 .rb-emo2로)·featurefind 통과, erosync-ui는 예전부터 실패하던 더보기 메뉴 1건.
  - **11-16 커밋·main 머지(태그 없음) · 애드온 배포함**: 장기기억 0.3.0(사용자 지정), Erosync 0.1.9, 기억카드 0.1.7(공유 화면이 바뀌어 끝자리 올림). 본체는 v2.2.5 그대로. 아카 글 `docs/arca/memory-0.3.0.html`(한 글에 감정·연애·NSFW·위키 UI 4부분) — 이미지 자리·MEMORY_0216_POST_ID·ASSET/STEALTH_POST_ID 자리표시자 남음.
  - 시험판: test-addons/memory-test.js(0.2.22)·erosync-test.js(0.1.8). 공유 코어 모듈(memory 47·erosync 6)은 모두 v2.2.5와 같음 → v2.2.5 코어에 애드온만 올려도 됨.
  - 남은 일: [ ] 다크 테마 눈 확인 [ ] 실기기 [ ] Erosync 턴 계산을 장면 판단 호출과 합치는 건 미착수(턴 갱신은 이미 1번 호출)

- **호감 분리·애인·게이지 배수·관계도 이전 턴·Erosync 정리 (11-16, 브랜치 claude/cool-ride-t4bbw2, 미커밋·미배포)**
  - 호감 분리: `engine/memoryemo.js` EMO_TAGS에 attraction(이성적 호감)·possess(소유욕)·exclusive(독점욕) 추가, affection 라벨 ‘인간적 호감’. LOVER_TAGS·tagsFor(lover). 줄 기록 deed에 flirt·jealous, confess/touch는 attraction(memorylines DEED). JSON 지침(memoryprompt 27줄)·식기(memoryhuman COOL_HALF) 갱신.
  - 애인: `engine/lover.js`(새) — liveTies의 kind가 연인·배우자류(isLoverKind, 전·짝사랑·썸·가짜 제외)면 애인. 사용자 설정 folder.lovers[pairKey]=({on,a,b}|false). applyEmo가 isLover 아닐 때 possess·exclusive 버림. 기록기 입력에 `lovers` 목록(memoryrunner). 위키 관계 탭(personv2) 애인 칸·분홍 표시(styles.js .lover/.rb-wk2-lovercard), 관계도 선 💗(relmap.js e.lover).
  - 게이지 배수: `engine/gaugemult.js`(scaleDelta·scaleTarget)·`data/gaugemult.js`(pluginStorage `dusk.gauge.mult` {up,down}). 적용: applyEmo(gauge), recorder 위키 호감도 delta·성격 trait 세기(run.gauge, memoryturn), Erosync parseTurnReply(gauge; erosync.js duskTurnUpdate·data/erosyncturn.js가 넘김). 화면 `memory/gaugemultui.js`(+gaugemultcss.js) — mhome 오른쪽 열 NSFW 설정 줄과 설정 박스 사이.
  - 관계도 이전 턴: `engine/relmap.js` relmapTurns·folderAt(그 시점 뒤 기록·관계·tie·감정 log 되감기), `ui/screens/relmap.js` 아래 시점 막대(#rb-rm-turn·#rb-rm-turnlbl·#rb-rm-now, .rb-rm-turnbar), 지난 턴 보는 중엔 백그라운드 갱신 무시.
  - 이성적 감정 관계도: buildRelMap(folder, {mode:"romance"}) → romanceOf(거리=attraction×10, 선=인물끼리 attraction·애인 tie, ringLabel 끌림). ? 아래 단추 .rb-rm-modes(#rb-rm-mode-affinity·romance, ctx.state.relmap.mode 기억). 전환 애니메이션: canvas setData(map,{animate}) 스프링(넘침)·새 인물 솟기(pop·easeBack)·가운데 물결 2겹·yaw 킥 + CSS rbRmSwap. css는 relmap/css.js. e2e run-relmap 32.
  - Erosync: erosync.js detail의 선호가 글자로 저장된 JSON이면 풀어서 {label,preference,confidence,reason}. erosyncwiki prefItem·좋아하는 것/싫어하는 것/성향 그룹·확신도·상대별 끌림(eroNsfwCard 5번째 인자 snap). 출발값 자동 만들기: erosyncturn settings.autoStart(기본 true) — 출발값 없으면 profile start full 한 번(채팅·세션당), 처음 보는 인물(unmatched, {{user}} 제외)도 한 번.
  - 시험: tests/gauge-lover.test.js(8), erosync-turn 기대값 갱신, featurefind(+1). npm test 1672 pass. e2e relmap 22·smoke·wiki-strangers 12·featurefind 통과, erosync-ui는 예전부터 실패하던 더보기 메뉴 2건만.
  - (2차) 턴 이동은 setData(map,{animate:"soft"}) 부드럽게만, 이성→호감 전환은 파란 물결 안쪽으로(wave.inward). 인물끼리 끌림·{{user}} 특별 취급 금지 지침(memoryprompt·memorylines stage2). 유저 편향 없애기(loadFairOn&&loadDiceOn) 켜면 applyEmo userGuard: {{user}} 향 attraction 상승 절반·약신호 2번·진도 상한. 썸 행동 지침 `engine/romancecue.js` romanceLines → memoryinject "romance" 칸(romanceTokens 200, 단계 5개 × 위키 성격 6축 styleOf). 처음 등장 성인 항목 무작위 `engine/adultseed.js`(이름 시드 rollAdult·seedWikiCandidates) + `data/adultseed.js`(pluginStorage dusk.adultSeed {on,since}, 위키 후보는 memory 애드온 flow.onTurn 6초 뒤, Erosync는 erosyncturn onTurn에서 seedErosyncNow → profile edit). 옵션 줄 #rb-adult-seed(mhome 기억 옵션).
  - (3차) 무작위 설정 창 `memory/adultseedmodal.js`(기억 옵션 줄 #rb-adult-seed-row → .rb-seed-dlg): 사용·월경·성적 수치·성적 욕망·이상성향 토글, 분류별 칩 켜고 끄기(off), 직접 넣기(custom {kind,cat,text}). 엔진 adultseed.js DESIRE_CATS·KINK_CATS·normalizeSeedOpt·poolOf·pickable, rollAdult(name, r, opt)는 꺼진 칸이 다른 칸 결과를 흔들지 않게 늘 같은 순서로 뽑음. 월경 = Erosync profile edit {cycle:"on"}(gender f). Jev 공급자: data/jev.js JEV_PROVIDERS(openrouter·vercel https://ai-gateway.vercel.sh/typesafe/v1/systemone, 모델 typesafe-ai/jev — Vercel 문서 기준, 실제 키로 미확인), 키는 keys[provider](옛 key → openrouter). e2e run-adultseed 22.
  - (4차) 이성적 호감 상한 memoryhuman.attractionCap(ATTR_CEILING 3/5/8/10, big(+3)=한 단계 위, affection+3, hostility≥6→4, lover 10) → applyEmo attrCap. stageOf warmth에서 attraction 뺌(되먹임 방지). 관계로 처음 감정 `engine/emoseed.js` seedFromTies(applyAnalysis에서 applyTies 뒤, 빈 태그만, pair.tieSeed로 한 번, {{user}} 쪽 감정은 안 정함).
  - (5차, 음수 대신 적대감과 엮기) emoseed.sourAttraction: hostility≥3 && >affection면 attraction 3턴마다 −1(gauge down, 0 바닥, pr.sour 카운터). lover.strayRisk(애인에게 attraction≤2 또는 hostility≥6 또는 hostility>affection) → romanceLines에 ‘spark faded/soured’ 줄 + 다른 상대 줄에 ‘while still with’, applyAnalysis attrCap에서 바람 가능성이면 다른 상대 상한 한 단계 위(big).
  - (6차, 연애 흐름) `engine/romance.js` applyRomance(applyAnalysis 끝): 고백(deed confess, memorylines가 연애 deed만 emo에 남김)·거절(refuse가 3턴 안 → reject + awkward 8턴 + 고백한 쪽 affection −1)·accept/breakup(loverPairs 전후 비교)·재회(애인 15턴 공백, attraction +1)·질투(B↔C 상승 시 B의 애인/짝사랑 A, 애인이면 possess·exclusive +1)·연적(triangles)·미련(헤어진 쌍 possess/exclusive 2턴마다 −1). firsts.met/fight, events(80), secret, awkward, jealous. 성적 지향 orientCap(folder.orient — memory 애드온 onTurn에서 syncOrientNow가 Erosync gender·pref 옮김) → attractionCap orient. romancecue에 짝사랑·어색함·질투·연적·미련·비밀 연애 줄. relmap romanceOf에 짝사랑/연적/💔/🤫/흔들리는 연인 라벨·연표 items. 위키 관계 탭 ‘관계 연표’·‘짝사랑’ 카드, 애인 칸 ‘비밀 연애로’. 참고: npm test 전체에서 cellarupdate 3개가 가끔 cancelledByParent(단독 실행은 통과, 이번 변경 무관).
  - (7차) 지난 대화 분석: analyzeAt→applyAnalysis라 연애 계산은 원래 같이 돎. runner.backfill 앞뒤에 link.beforeBackfill(syncOrientNow)·afterBackfill(seedWikiNow·seedErosyncNow{fresh:true}, 성향 분석 끝날 때까지 최대 1분 기다림) — memory 애드온 index.js. 이미지 태그 확장자(코어): imgtagfix EXT를 흔한 그림 확장자 전부·두 겹으로, buildAssetIndex에 exact(실제 이름 전부) — 같은 이름 다른 확장자도 그대로 둠. 시험 tests/imgtagfix-ext.test.js(6). imghint 문구에 avif.
  - (8차) recorder: openness.score·affinity.taste_band를 줄이 없어도 처음이면 init(기본 0, run.seed = readSeedOpt — 무작위 설정 lewd·first 켜면 seedLewd·seedFirst 이름 시드). 첫인상 글(affinity.appraisal)이 없는 기존 인물에게 first 줄을 extraLines로 다시 물음. 위키 NSFW ‘무작위 다시 뽑기’ `memory/adultreroll.js`(rerollWikiCandidates·editMetricValue·Erosync edit, 이름#n). 지난 대화 분석 afterBackfill({turns}) — 3턴 이상이면 위키 후보 안 넣고 Erosync는 onlyMissing.
  - (9차) romancecue NO_SUDDEN_LUST(끌림·애인 ≠ 성적 행동, 입력이나 분명한 흐름일 때만) — romance 칸 맨 앞 규칙 다음. Erosync 장면 디렉터 쪽은 손대지 않음(원본, NSFW 설정 켤 때만).
  - 코어 없이 애드온만으로: 새 CSS(애인 분홍·감정 색·게이지 배수·관계도 막대/단추)는 `ui/screens/memory/memaddoncss.js` ensureMemAddonCss가 화면 그릴 때 <style id=rb-memaddon-css>로 붙임(styles.js·relmap/css.js에서 뺌). memory 애드온이 쓰는 코어 공유 모듈 46개·erosync 3개 모두 v2.2.5 이후 안 바뀜 → v2.2.5 코어에서 애드온만 올려도 동작. 코어에 남은 건 기능 찾기 항목(featurefind)뿐.
  - 남은 일: [ ] 새 화면(게이지 배수 카드·관계도 턴 버튼·애인 칸) e2e 없음·실기기 미확인 [ ] mepage·editor 감정 고치기 폼은 애인이 아니어도 소유욕·독점욕 칸이 보임 [ ] 위키 호감도(affinity.score)는 아직 하나(인간적/이성적 분리는 장기 기억 감정 쪽만)

- **오토 스크롤 애드온 0.2.0 + 애드온 자리 자동 넣기 (11-16, 브랜치 claude/happy-dijkstra-wi2dza, 미배포)**
  - 동작: 켜면 리스 채팅의 마지막 AI 응답 맨 위에 ‘▼ 오토 스크롤’ 버튼(생성이 끝난 뒤 옮겨 감) → 누르면 정한 속도(px/초 10~400, 기본 60)로 내려감. 돌 때 화면 위 −/속도/+/■ 막대. 멈춤: ■·버튼 다시·채팅 누르기(pointerdown)·끝 도착.
  - 움직임(0.2.0, 버벅임 수정): 리스는 scrollTop을 안 줌(SafeElement에 scrollIntoView뿐). 예전엔 30ms마다 표식을 옮겨 scrollIntoView → 다리 지연 때문에 프레임의 64%가 멈췄다 뛰었음. 지금은 채팅 목록(.chat-message-container의 부모)에 `transform` linear 전환 하나를 걸어 브라우저가 그리게 하고, 멈추거나 구간이 끝나면 보이는 자리를 표식+scrollIntoView로 진짜 스크롤로 바꿈(commit). Chromium 흉내 화면에서 매 프레임 1px(60px/초) 고르게, 멈출 때 튐 없음. 주의: transform 동안 메시지 안 position:fixed 요소는 목록 기준이 됨.
  - 좌우 스크롤 막기(선택, 저장 noX): 켜 둔 동안 리스 head에 `<style x-dusk-as="nox">` — `.default-chat-screen` overflow-x hidden·touch-action pan-y, 메시지 overflow-x clip.
  - 화면: 홈 빠른 설정 맨 아래 줄은 **유저 편향 없애기 줄 모양**(상태 글자 + ›, 누르면 상세 창: 사용하기·속도·좌우 스크롤 막기). 설정 탭 카드·애드온 ‘열기’ 화면도 같은 조각(`addons/autoscroll/settingsui.js`).
  - **애드온 자리 자동 넣기(코어)**: `src/ui/placer.js` createPlacer — 이름(PLACES: home.quickset·home.top·home.foot·settings.top·settings.end) 또는 CSS 선택자 + position(end·start·before·after)으로 Dusk 창에 부품을 넣고, MutationObserver로 화면이 다시 그려지면 다시 넣고, 되돌리면 뗌. app.js ctx.placer. SDK 2(`src/data/addonsdk.js`): `place`·`addQuickSetting`(스위치 줄 / settings 주면 상세 창 줄)·`addSettingsCard`·`ui.modal`·`ui.dialog`·`places`. 문서 SKILL.md·addonguide.js 갱신. 앞으로 애드온이 빠른 설정·설정 탭에 들어갈 때 코어 수정 불필요(코어 화면이 바뀌면 PLACES 선택자만 고침). 예전에 넣었던 quickset.js slot은 되돌림.
  - 파일: `src/engine/autoscroll.js`(순수), `addons/autoscroll/runner.js`·`settingsui.js`·`custom.js`(공식 index.js는 custom.js의 activate를 그대로 씀) → `node tools/build-autoscroll-custom.mjs` → `addons/autoscroll/auto-scroll-0.2.0.dusk-addon.js`(커스텀 한 파일, id auto-scroll; SDK 1 코어면 빠른 설정 카드에 직접 붙이고 창도 직접 만듦). addons.src.json autoscroll 0.2.0(minCore 2.2.4).
  - 시험: tests/autoscroll.test.js(9)·placer.test.js(4), e2e `tests/e2e/run-addon-autoscroll.mjs`(커스텀 파일 불러오기 → 줄 모양·상세 창·저장·설정 카드·지우기, PC·모바일; 2.2.4 원본 코어에서도 통과). npm test 1651 pass / 0 fail(node_modules 설치 시).
  - **v2.2.5로 릴리스(11-16)**: 오토 스크롤 카테고리 manage, CHANGELOG `## v2.2.5`, 안내서 addons.html #autoscroll, 아카 글 `docs/arca/autoscroll-0.2.0.html`(이미지·MEMORY_POST_ID 등 자리표시자 남음).
  - 남은 일: [ ] 실기기(RisuAI·Bard·Pocket) 확인 — mainDom 권한 창 한 번

- **v2.2.4 (11-15)**: 기억 엔진을 코어에서 빼 애드온에 넣음 — 코어 화면이 쓰던 작은 도우미만 `engine/tokens.js`(estimateTokens·injectReasonText·DEFAULT_EMBED)·`jsonparse.js`(parseJson)·`openitems.js`·`memsrc.js`(srcOf)로 분리, 기억 화면 정리는 `ctx.memory.reconcile`(data/memory.js가 넘김). 이미 깔린 옛 애드온을 위해 `tools/build-addons.mjs` LEGACY_LIB로 옛 기억 모듈을 코어가 계속 넘겨 줌(새 애드온은 안 씀 — 몇 버전 뒤 지워도 됨). memory·cards minCore 2.2.4. 그 밖: 유저가 고친 값=출발점(잠금 없음), 진도↔감정 조화(memoryhuman STAGE_CEILING·stageOf), 성격 6축 trait 줄→observe·review 자동 승인, tie 줄(오래가는 관계), 에로 위키 세부, 알약 뒤 상자 제거, 기능 찾기 보강(초성·끝 음절 받침 무시·애드온 목록), 목록 탭 검색은 입력 멈춘 뒤 다시 그리기(380ms), 모바일 애드온 칸 한 줄.
- **v2.2.3 (11-15, main 병합·애드온 배포·태그·GitHub 릴리스 끝(태그 v2.2.3 → 6c6b9ab, 릴리스에 dusk_atelier.js))**: 장기기억 정확도(LoCoMo 한국어 233문항 기억 블록만 답하기 32.6%→82.8% 엄격·87.6% 4o-mini 채점). 원문 회상(`engine/rawrecall.js`, data/memoryinject.js rawRecall, 임베딩 켰을 때, rawPicks 12·rawTokens 1500·rawQueryMin 0), 사용자 말 함께 기록(memoryrunner gather), 일어난 때 칸(who 줄 5번째 칸 → record.when), 이야기 요약 예산을 최근 흐름+관련 옛 장면으로(recentEventTokens 700), 관련 있는 지난 순간 칸(recallTokens 700·recallMax 16), 낱말 가중치 0.04, 의미 검색 질의는 내 마지막 말(semQueryMin 40). 시험에서 이득 없어 지운 것: 재정렬기·검색어 나누기·날짜 붙이기·맥락 임베딩·인물 프로필(위키 쪽으로 옮길 예정). 인물 합치기 버그(남길 인물에 문서 없을 때 문서 이름 바꾸기, `peoplemerge.renameDoc`·`alignDocTitles`, 위키 점검 ‘문서 이름 맞추기’), 이름·호감 통일(`engine/identity.js`: 위키 인물 화면 호감=장기 기억 값, 관계도 Erosync 짝짓기에 장기 기억 별칭, 분석 뒤 문서 이름 자동 맞춤), 한글 조합 입력(`dom.installImeGuard`, app.js root), 오픈라우터 추론 끔=reasoning.enabled false, 설정 정리(디바운스·potFallback·forgetAfter 화면 제거, 중복 새 인물 자동 추적 스위치). 평가 도구 `tools/locomo/run.mjs`·`rejudge.mjs`(README는 파일 머리말). 안내서 memory·provider·faq 갱신. 아카 글 `docs/arca/memory-0.2.16.html`(이미지·링크 자리표시자 남음).
- **11-15 제보 3건 수정(2.1.9/memory 0.2.12 제보)**: ① `cyclereport.js` applyCycleReport(Object)에 opts `{done, label}` — 한 인물은 한 Writer 묶음에서만 합성(같은 label 재시도는 다시), memoryturn.js `cycleScope(label)`이 batch 1에서 비움. ② `memoryusage.js` usageOf — excluded는 reason budget(또는 reason 없는 옛 기록)만 예산 제한, never·not-relevant는 관련 없음, `memoryinject.js` manifest.trimmedIds(예산에 맞추려고 뺀 기록 id)는 예산 제한. ③ `data/lorelog.js` gather가 primaryUserName(db, chat)으로 {{user}} 치환 + `engine/lorelog.js` riskyLines — {{user}} 줄은 대조에서 뒤로. 시험: cyclereport(+4)·memoryusage(+3)·memoryinject(+2)·lorelog-detect(+2)·lorelog-persona(새). memory 애드온은 0.2.13(미배포)에 포함.
- **v2.2.0 배포 준비 끝(11-15)**: package.json 2.2.0, CHANGELOG `## v2.2.0`, 바뀐 애드온 9개 끝자리 올림 + minCore 2.2.0(manage 0.1.3·provider 0.2.4·chattheme 0.1.2·aibuild 0.1.5·memory 0.2.13·cards 0.1.2·erosync 0.1.5·protlink 0.1.3·stealth 0.3.55). widgets·modcompat은 배포본과 같아 그대로.
- **배포는 `npm run release` 한 번**(tools/release.mjs): 시험·빌드 확인 → 브랜치 푸시 → main에 합침(worktree, README 충돌은 main 쪽) → main·태그 v2.2.0 푸시(release.yml이 릴리스) → 애드온 배포. `npm run release -- --dry`로 미리 보기. 태그가 이미 있으면 애드온만.
- 원래 실패 정리: npm test 0 실패(pot-port: 패치로 바꾼 이름은 대조 제외·월경 문구 패치 등록 / watch-light: test 명령에 --experimental-strip-types / cellarlatest: 전역 fetch 막음). e2e editor-ai·lorereq(aibuild 애드온 자리 tests/e2e/aibuild-ext.js), info(접힘 기억을 누를 때 바로 저장), look(모서리 20px). run-app은 옛 탭 구성이라 건너뜀(RUN_LEGACY_APP=1).
- 6번: 테마 대비는 tests/glassthemes.test.js(전 테마 × 밝은·어두운 4.5:1)로 확인. 실기기 확인은 아직.
- **4번 관리·5번 설정 끝(11-15)**: 목업 `glass-4-5-manage-settings.html`에서 고른 안 — 개요 C검색+A타일, 캐릭터 B(갤러리·게이지 `prefs.ui.charCard`·목록 전환 `charView`), 모듈 A(CSS 카운터 번호·`.rb-modexp` 펼침, PC 비개발 모드만), 플러그인 A(`.rb-plcat` 색띠 카드), ProtLink A + 오른쪽 타임라인(`.rb-pl-tl`, summary에 addedAt 추가·이 창 받기 기록 `state.plLog`), 설정 A(`.rb-settoc` 목차 → 카드로 스크롤). CSS `src/ui/screens/managehubcss.js`. 통합 검색 결과는 `state.searchNext`로 검색어를 들고 탭 이동(app.js go). 갤러리 끌기는 sortable.js grid 축(좌우). e2e 새 `run-manage-glass` 22.
- **편집 화면 B안 끝(11-15)**: 목업 `glass-4-editor.html` B. editor.js — 목록 `itemTone()` 색띠 + `toneLegend()` 색 설명(로어북·정규식·트리거), 폴더 줄 `.k-folder`, 탭 개수(0은 흐리게)·탭별 경고 `!N`(검증 결과 tab별), 바뀐 곳·검증 버튼은 `.rb-statusbar` 오른쪽, foldCard에 `f-<key>` 색 점, 모듈은 `cfg.headExtra`(켜짐 스위치·연결 설정 #rb-edit-links). 레일이 편집 창 위로 올라오던 것 `.rb-win:has(.rb-full) .rb-nav{z-index:24}`. CSS는 managehubcss.js 끝.
- 애드온 dist(manage·protlink) 내용이 바뀌었지만 애드온 버전은 안 올림(지시 대기).
- **3번 작업실 끝**(커밋 전). 다음은 **4번 관리**(manage-home·characters·modules·plugins·protlink) — 목업(탭마다 맞춤 4안, 통일 금지) → 확인 → 구현. 3번 구현은 아래 ‘3번 기록’.
- **2번 기억 진행 중**: 개요·장기 기억 끝(아래). 다음은 관계도 → 코코아 → 카드. 목업 초안은 `docs/mockups/glass-2-memory.html`, 디자인은 6번(색띠+약한 네온, 선 아이콘)으로 맞춰 다시 목업 → 확인 → 구현.
- **1번 홈까지 끝**(커밋 ac0907e 이후 문서 정리 커밋). 다음은 **2번 기억**: memory-home·memory·relmap·cocoa·cards — 목업(PC 1280·모바일 390) → 확인 → 구현 → e2e.
- 쓸 수 있는 것: 유리 카드 `.rb-gcard`/`.rb-gcell`, 섹션 색 `--sec-k`·`.sec-memory`(분홍보라), 팝업 `--rb-pop-bg`, 테마 22종(밝은·어두운 판). 지침 차이는 `UI-GLASS.md` 맨 위 ‘구현 현황’.
- CHANGELOG에 `## 2.2.0 (작업 중 · 미릴리스)` 섹션을 넣어 둠(사용자 요청으로 문서 반영). 버전(package.json)은 그대로 2.1.9 — 올리기·릴리스는 지시 대기.
- 실기기(RisuBard·PocketRisu·RisuAI) 확인 아직: 위젯 끌기, 테마 색감·블러 성능, 탭 빠른 이동, 태블릿 레일.
- 스크롤 깜빡임 수정(11-14): 스크롤 안 카드(.rb-card·.rb-gcard·홈 위젯) backdrop-filter 제거, 시험 tests/glassscroll.test.js. 3번부터 새 카드도 블러 쓰지 말 것.
- 원래 있던 실패(홈 작업과 무관): npm test 3(pot-port·watch-light·GitHub 태그), e2e look 2·hubs 1·run-info 2·run-app 중간 멈춤, run-memed 불안정.

## 버그 제보 3건 (11-15, tests/report-1115.test.js)
- 위키 반쯤 통합: identityRedirects의 원본 문서가 documents에 남으면 normalizeIdentityRedirects가 던져 위키 로드 실패→writeBlocked. pot 패치(tools/pot-patches.json 마지막)로 그 연결만 건너뜀. 위키 점검에서 따로 알리는 것·분기 채팅 위키 이어받기 안내는 아직.
- 응답 아래 표시: lorelog.js midKey(30% 지점 32자)를 turninfo·lorelog 기록에 추가, matchRecord가 mid로도 찾음. 이매진 동시 생성 요청이 pending을 바꾸는 경우(주사위 붙는 시점)는 실기기 미확인.
- .webp: imgtagfix readTags의 raw를 실제 에셋 이름 태그로, imghint에 확장자 금지 문장.

## Erosync 매 턴 계산 (11-15 구현)
- 설계: HandOff/EROSYNC-TURN.md. 구현: 엔진 연결부 erosync.js duskTurnUpdate(profiles.turn, 원본 AXIS/SEX_AXIS 정의로 기준 글) + 순수 로직 src/erosync/turnupdate.js, 턴 갱신기 src/data/erosyncturn.js(설정 dusk.erosync.turn, 기록 dusk.erosync.turnlog), 기록기 알림 memoryturn.js tellTurn/onTurn, 애드온 연결 addons/erosync/index.js(ctx.erosyncTurn), 카드 src/ui/screens/memory/erosyncturnui.js. 테스트 tests/erosync-turn.test.js.
- 남은 것: 실제 채팅에서 동작 확인 안 함. 목표·경쟁은 매 턴 계산 대상 아님(장면 디렉터가 매 턴 다룸). 출발값 없는 인물은 건너뜀(카드에 이름 표시). 리수폿 기록(예전) 모드에선 알림 없음. 새 카드 e2e 없음.
- 기존 e2e run-erosync-ui ‘더보기 메뉴’ 2건은 이전부터 실패.

## Erosync 자동 재분석 (11-15)
- src/erosync/autorefresh.js(새): risu+Dusk runAI면 취소 가능 판정, 고쳐진 자료 이어 붙이기. erosync.js 자동 재분석은 knownPeopleOnly로 아는 인물만(인물 찾기 필요 시 EROSYNC_AUTO_NEEDS_FULL → manual_pending needs_full). 테스트 tests/erosync-autorefresh.test.js.
- 장기기억 자동 기록은 원인 미확정: 사용자에게 자동 기록 상태 문구 받아서 이어 볼 것(auto-wiki.js 113·114줄 건너뜀 조건 후보).

## 세션 순서와 범위 (TASK-MAP: 메뉴·탭 = src/ui/tabs.js, src/ui/app.js)
| # | 세션 | 대상(tabs.js id) | 상태 |
|---|---|---|---|
| 0 | 공통 기반 | styles.js 글래스 토큰(기존 --rb-* 이름 유지), 배경(stage)·유리 카드 공통 클래스, 탭 틀(app.js) | [x] 11-13 (아래 기록) |
| 1 | 홈 | home | [x] 11-14 끝(F안·사이드바·위쪽 메뉴·모바일 탭바·테마 22종). 실기기 미확인 |
| 2 | 기억 | memory-home, memory, relmap, cocoa, cards | [x] 11-14 끝(개요·장기 기억·인물 위키·NSFW 설정·관계도·코코아·카드). 실기기 미확인 |
| 3 | 작업실 | work-home, provider, look, stealth, aibot, personabuilder, tools, dev | [x] 11-14 끝(목업 glass-3-work-final 조합). 실기기 미확인 |
| 4 | 관리 | manage-home, characters, modules, plugins, protlink | [x] 11-15 끝. 편집 화면 목업 대기, 실기기 미확인 |
| 5 | 설정 | settings (+ 테마 선택 UI, '가벼운 화면' 저사양 모드) | [x] 11-15 왼쪽 목차. 테마 선택·가벼운 화면은 꾸미기 탭에 있음 |
| 6 | 마무리 | 6테마 대비 확인, 전 화면 PC·모바일 e2e, CHANGELOG·안내서 | [x] 11-15 간단히(대비 시험·전체 e2e). 실기기 미확인 |

- 0번은 1번 세션 안에서 같이 해도 됨(홈 변경안을 받을 때 결정).
- 테마 토큰·테마 선택 UI는 배치가 끝난 뒤(UI-GLASS §9의 4번). 배치 세션 동안은 기본 더스크 값만.

## 세션마다 지킬 것
- 기능을 빼지 않기: 옮긴 기능은 이 표 아래 '기능 이동 기록'에 "어디 → 어디"로 남기기.
- **기능 찾기도 같이 고치기(사용자 지시 11-14)**: 탭·기능이 새로 생기거나 이름·자리가 바뀌면 `src/engine/featurefind.js` FEATURES(path·tab·sub·mem·find)를 고치고 `node tests/e2e/run-featurefind.mjs`(모든 항목이 실제 자리·제목으로 가는지)를 돌린다.
- `?` 도움말·바로가기·'처음 둘러보기' 유지. 카드 안쪽 여백 18px 20px / 모바일 16px(QUALITY 박스 여백 규칙).
- 애드온 화면(addon 붙은 탭)은 애드온 쪽 코드도 함께 확인.
- 마칠 때: npm test → build → check("동일함") → 관련 e2e, 이 표 상태 갱신.

## 0·1번 기록 (11-13)
- 목업: `docs/mockups/glass-1-home.html`(A~E안), `docs/mockups/glass-1-home-f.html`(**채택 F안**: 사이드 레일 + 포커스 머리 + 스냅 위젯 격자).
- 0번: `src/ui/glasscss.js` GLASS_CSS. `.rb-win.rb-skin-glass`일 때만(app.js applyTheme: theme.skin==="glass" && 보통 대비 && 어두운 scheme). **기존 `--rb-glass`는 블러 값이라 카드 바탕 토큰은 `--rb-glass-bg`**(UI-GLASS 표의 `--rb-glass`와 이름 다름). 배경 바탕 `--rb-gbg = var(--rb-win)`(고른 테마 바탕색 유지, run-look 테마 묶음 시험 때문), 빛 번짐은 `--rb-acc-a/b`에서 만듦 → 테마 6종 토큰은 아직(§9-4). 공통 클래스 `.rb-gcard`·`.rb-gcell`. 레일은 기존 왼쪽 메뉴(.rb-nav)를 유리 카드로, 모바일은 기존 아래 탭바.
- 저사양: `.rb-lite` = theme.lite 또는 UA에 pocket|bard, + `prefers-reduced-transparency`. theme.js에 `skin`("glass"|"classic", 기본 glass)·`lite` 추가, 꾸미기 → 모양 더 고르기에 ‘글래스 화면’·‘가벼운 화면’ 스위치(lookparts.js). 5번 설정 세션에서 설정 탭으로 옮길지 결정.
- 1번: `src/ui/homegrid.js`(배치 계산: 크기 범위 WIDGET_SIZES·DEFAULT_LAYOUT 6/2칸·settle·snap, 시험 `tests/homegrid.test.js` 7) + `screens/homegridui.js`(그리기·포인터 끌기·모서리 크기·키보드) + `screens/homegridcss.js` + `screens/home.js` 전면. 저장 `prefs.ui.homeGrid[6|2]`, 못 보이는 위젯(채팅 없음→숫자, 추천 없음, 관리 숨김)의 자리는 저장값에 남김. 꾸미기 중에만 끌기(touch-action:none).
- 시험: npm test 1507 pass / 3 fail(pot-port·watch-light·GitHub 릴리스 태그 — 변경 전에도 같음). build·check 동일함(v2.1.9). e2e 새 `run-home-grid` 31 통과, smoke·home-memall·home-turn·home-fair·home-dice·onboard·discover 통과, hubs 1 실패·look 2 실패는 변경 전에도 같은 실패. run-hubs 홈 숫자 기대값을 모바일 3→4, `.rb-hdo-sm`→`.rb-hgrid2`로 고침.
- 미확인: 실기기(RisuBard·PocketRisu·RisuAI) 터치 끌기·성능, 밝은 모드(글래스 안 붙음 — 예전 모양).
- CHANGELOG: 2.2.0(작업 중) 섹션에 반영함.
- 안내서: start.html(홈 꾸미기), look.html(글래스·가벼운 화면) 수정.

## 사이드바 개편 (11-13, 0번 이어서)
- 목업 `docs/mockups/glass-0-sidebar.html`(지금·1~5안·추천). 사용자 선택: **1(섹션 접기)+2(섹션 색)+3(아래 정리)+4(레일)**.
- app.js 사이드바: `.rb-nav-lab` 대신 섹션 제목 버튼 `.rb-nav-sec.sec-<section>`(aria-expanded) + `.rb-nav-group`(접힘=max-height 0, 링크는 DOM에 남음). 펼친 섹션 저장 `prefs.ui.navOpen`, 지금 섹션은 늘 펼침(paintSecs, render마다). 보일 탭 없는 섹션은 제목 숨김.
- 아래 칸: `.rb-nav-mini`(끌어다 놓기 · 버전) + ⋯ `.rb-nav-menu`(메뉴 위치 layoutSeg · `#rb-nav-pin` 늘 펼침 · 변경 기록 · 끌어다 놓기 안내). 밖 클릭·Esc로 닫힘(Esc는 창 닫기로 안 번지게 stopPropagation).
- 레일: `.rb-navwrap` 안에 nav. 761px 이상·`.rb-nav-pinned` 아닐 때 68px, 올리거나 포커스하면 216px로 본문 위에 덮어 펼침. 늘 펼침 = `prefs.ui.navPinned`. CSS `src/ui/navcss.js`. 글래스 여백은 `--nav-pl/--nav-pb`.
- 머리 로고 아래 ‘for RisuBard’ 없앰.
- **위쪽 메뉴(.rb-lay-top)도 맞춤**: 홈 + 섹션 알약 3개(`.rb-topsec.sec-*`, topLinks `section:*`, 누르면 섹션 개요) · 탭별 링크는 DOM에 남기고 CSS로 숨김 · 섹션 메뉴는 안쪽 화면에서 칩 줄(moreNav, 데스크톱 위쪽 메뉴일 때만 보임, 개요에선 숨김) · 메뉴 위치 분할 버튼은 오른쪽 ⋯(`.rb-top-more`/`.rb-top-menu`) 안 → 글래스에서 글자와 겹치던 것 없앰. run-nav에 위쪽 시험 6개 추가(24 통과).
- **모바일 맞춤**: 아래 탭바 = 섹션 색 동그라미 아이콘(`.rb-tabbar .sec-*`, 지금 탭은 색 그라데이션+빛), 글래스에선 떠 있는 유리 바. 지금 섹션 색 변수 `--sec-k`(render에서 `win.dataset.sec`) → 칩 줄 지금 칩 테두리·빛. 홈 머리: 모바일은 제목 왼쪽 정렬, ‘홈 꾸미기’는 같은 줄 오른쪽(homegridcss 미디어 쿼리 — NAV_CSS가 HOMEGRID_CSS보다 앞이라 홈 규칙은 homegridcss에 둘 것). e2e run-nav 25·run-home-grid 32.
- run-home-grid가 한 번 1개 실패 후 다시 두 번 모두 통과 — 타이밍 흔들림 의심, 다시 보이면 확인.
- 시험: e2e 새 `run-nav` 18 통과. run-app ‘묶음 라벨’ 기대값을 새 구조로 바꿈(run-app은 원래 다른 곳 TypeError로 중간에 멈춤 — 변경 전과 같음). cards·manage·onboard·work·memed·addon-aibuild·home-grid·smoke·home-memall·discover 통과, hubs 1·look 2 실패는 원래 실패. npm test 1507/3(원래 실패), check 동일함.
- 미확인: 터치 태블릿(761px 이상, 올리기 없음)에서 레일 — 아이콘 탭으로 이동은 되지만 이름은 포커스 때만 보임. 실기기 확인 필요.

## 글래스 테마 6종 + 밝은 판 (11-14)
- `src/ui/glassthemes.js`: GLASS_THEMES(dusk·night·sakura·aurora·sunset·mono, 어두운 판=UI-GLASS 표, 밝은 판=새로 정함) · `glassThemeInput`(themeVars에 a·b·cBg를 그 테마 값으로 → 기존 --rb-* 토큰을 그대로 계산) · `glassExtraVars`(--rb-gb1~4 빛 번짐, --rb-gtint, --rb-gglow; 'mine'이면 비움 → CSS가 강조색에서 만듦).
- theme.js `gtheme`(기본 dusk, 'mine' 허용). app.js applyTheme: 글래스면 밝은·어두운 모드 모두 적용, 밝으면 `.rb-glass-light`, `win.dataset.gtheme`. 고대비면 글래스 끔.
- glasscss.js: 어두운 카드 = `color-mix(바탕 88%+흰색) 50%`(진한 빛 번짐 위 대비 확보), 안쪽 칸 흰 .08, 보조 글자 .84. 밝은 판 토큰 블록(.rb-glass-light: 하얀 .58 카드·#1f1a33 글자). 홈 제목·숫자 그라데이션은 밝은 판에서 글자색→강조 글자색.
- 대비 시험 `tests/glassthemes.test.js`(14): 6종×2판 × 바탕·빛 번짐 4개 위 카드·안쪽 칸에서 본문·보조 4.5:1 이상.
- 꾸미기 탭 맨 위 ‘글래스 테마’ 카드(lookparts `parts.glass`, `.rb-gpick` 7개). 테마 묶음·강조 색·그라데이션·직접 색을 바꾸면 gtheme='mine'(lookparts set 래퍼).
- 정리: 홈 화면 둘러보기 단계 고침(.rb-hdo → 기능 찾기·바로가기 위젯·홈 꾸미기 단계, 대상은 :has 없이), 안 쓰는 예전 홈 CSS(rb-home2·rb-home3·rb-hbody·rb-hmain·rb-hrec-head·rb-home-tourrow) 지움. 애드온 위젯은 애드온 상자 자체 제목·여백 사용.
- 시험: npm test 1521/3(원래 실패), check 동일함. e2e 새 run-glass-theme 19, run-nav 25, run-home-grid 34(둘러보기 대상 시험 추가), smoke·onboard·manage·work·cards·memed·home-*·discover·addon-aibuild·addon-chattheme 통과. look 2·hubs 1 원래 실패. **addons-ui: ‘스크롤 그대로’ PC chattheme 1개 새로 실패**(hello는 원래 PC·모바일 실패) — 위젯 배치는 안 바뀜, 애드온 위젯이 높이 고정이라 안쪽 스크롤 때문으로 보임. 애드온 위젯 높이를 내용에 맞추는 안을 검토할 것.
- CHANGELOG 초안 추가: 글래스 테마 22종(기본 ‘Dusk 황혼’, 밝은·어두운 판), 밝은 모드에서도 글래스, 색을 직접 고르면 ‘내 강조색’.

## 글래스 테마 22종 (11-14 이어서)
- 기본 `dusk` = **‘Dusk 황혼’**으로 다시 정함(보랏빛 하늘 + 지평선 주황·분홍: acc #ff9a76, acc2 #b07cff, 바탕 #171028 / 밝은 판 #fbf3f4). 노을(sunset)은 붉은 쪽으로 구분.
- 추가 16종(glassthemes.js 표에서 생성: 강조·강조2·셋째 빛·어두운/밝은 바탕 → 빛 번짐·tint 자동): 라벤더·깊은 바다·숲·로즈 골드·코랄·체리·은하·네온·모카·얼음·와인·복숭아·레몬·말차·한밤·보랏빛 새벽. theme.js gtheme 허용 목록은 GLASS_IDS에서.
- 대비 시험 46개(22종×2판 + 정리) 모두 통과.
- 고침: 꾸미기 미리보기가 글래스 테마 색을 따르게(settings.js tvars), 접힌 레일에서 메뉴 아이콘이 줄어 안 보이던 것(`.rb-nav a>svg{flex:none}`), 강조 색 버튼을 다시 눌러도 ‘내 강조색’으로.
- 시험: npm test 1553/3(원래 실패), check 동일함, run-glass-theme 23(새 테마·미리보기 추가). 나머지는 위와 같음(look 2·hubs 1·addons-ui PC 스크롤 2).

## 애드온 위젯 높이 (11-14)
- 애드온 위젯은 `autoH`: 내용 높이에 맞춰 줄 수를 자동 조절(homegridui fitAuto, ResizeObserver, 최대 60줄, 저장 안 함). 꾸미기에서 높이를 바꿔도 내용에 다시 맞춰짐(폭만 의미 있음).
- addons-ui: chattheme·모바일 hello 스크롤 시험 통과, **PC hello 1개만 실패**(변경 전에도 PC·모바일 hello 실패). 홈 작업 끝 — 남은 건 실기기 확인.

## 홈 마무리 (11-14)
- 홈으로 오면 사이드바에 펼쳐 둔 섹션을 모두 닫음(render에서 navOpen 비우고 저장).
- 팝업 글래스: `.rb-dialog`·`.rb-wn`(변경 기록)·`.rb-menu`·`.rb-bsheet`·`.rb-tour-card`·⋯ 메뉴·가져오기 창(`#rbu-overlay .win`)을 `--rb-pop-bg`(어두운 판 84% 덮기 / 밝은 판 흰 .84) + 블러 28px, 뒤 막(.rb-modal 등)은 `--rb-pop-back` + 블러 6px. 가벼운 화면은 블러 끔·불투명.
- 기능 찾기: 모든 탭 오른쪽 위(? 옆). 목록 검색이 없는 탭은 그 칸이 ‘기능 찾기’(적으면 홈의 기능 찾기 목록으로, `state.findMode`), 목록 검색이 있는 탭(캐릭터·모듈·플러그인·기록)은 그 검색 + `#rb-find-btn`(✦) 단추. 홈도 머리 줄을 보이고(위치 글자만 숨김), 홈 가운데 찾기 칸(#rb-home-find)은 없앰 — 둘러보기 대상은 `.rb-ph-tools .rb-search`.
- 모바일 애드온 잘림: 애드온 위젯 최대 높이 12→60줄(내용 1785px 잘리던 것).
- 시험: run-nav 35(홈 섹션 닫힘·기능 찾기 5개 탭·모듈 단추·대화상자 유리 추가), run-home-grid 34(끌기 시험을 스크롤과 무관하게), run-addons-ui에 ‘애드온 위젯이 내용을 다 담음’ 추가(47 통과, 모바일 hello 스크롤 1개 실패 — 원래 실패 항목). run-info 2 실패는 2.2.0 시작(70e64ec)에서도 같은 실패.
- (사용자 정정) 기능 찾기: **홈은 가운데(포커스 머리 안 `#rb-home-find`), 다른 탭만 오른쪽 위 ? 옆.** 검색 칸 하나(`searchLabel`)를 옮겨 붙임: 홈 render가 `ctx.mountSearch(slot)`, 다른 탭 render가 `placeSearch(phTools, findBtn)`. 다시 그리기로 칸이 빠졌다 붙어도 1.5초 안에 적고 있었으면 포커스·커서 유지(`lastTyped`). 찾기 결과 화면 위에도 같은 칸. 홈 머리 줄(.rb-pagehead)은 다시 숨김.
- 사이드바 레일: **마우스를 올린 동안만** 펼침(:focus-within 제거 — 눌러도 떼면 접힘), 떼면 ⋯ 메뉴도 닫힘. 키보드(Tab)로 들어오면 `.rb-nav-kbd`로 펼침.
- 팝업 더 비치게: 어두운 판 `--rb-pop-bg` 84%→66%, 밝은 판 흰 .84→.68, 뒤 막 옅게.
- 시험: run-nav 37(홈 가운데 칸·찾기 결과 위 칸 포커스·누른 뒤 떼면 접힘), run-addons-ui 48 모두 통과(스크롤 시험도 이번엔 통과).
- 사이드바 고침(11-14 늦게): ① 애드온이 늦게 켜지면 메뉴 링크만 보이고 섹션 제목(관리 등)은 숨은 채라 창을 다시 열어야 했음 → `refreshTabs()` 끝에서 `paintSecs()`(위쪽 메뉴 섹션 알약도 refreshTabs에서). e2e run-nav ‘애드온이 늦게 켜지면…’(coreOnly로 시작 후 svc 추가, 고치기 전 실패 확인). ② 탭이 바뀌면 손으로 펼친 섹션을 닫고 그 탭의 섹션만 펼침(`navTabSeen`, 홈이면 모두 닫힘). run-nav 39 통과.
- **탭 이동 중 얼어붙음 고침(11-14)**: 원인 = 탭 A(캐릭터 등)를 불러오는 중 B로 가면, 늦게 끝난 A가 `replace(ctx.main)` → `dom.js clear()`의 `while (firstChild) removeChild` 를 도는데 낡은 화면 보호(staleguard)가 removeChild를 무시해 무한 반복(CDP로 멈춘 스택 확인: drawCharacters→replace→clear). 고침 = 지운 자식이 그대로면 멈춤. 같은 꼴의 반복문은 저장소에 이것 하나뿐(검색 확인). 함께: 늦게 끝난 홈이 검색 칸을 화면에 없는 자리로 가져가지 않게 `placeSearch`에서 `parent.isConnected` 확인.
- 시험: unit `tests/staleguard.test.js` ‘낡은 화면의 replace()는 얼지 않고…’(고치기 전 시간 초과 확인), e2e 새 `run-tab-race`(느린 API로 6가지 탭 이동 + 홈→다른 탭 검색 칸 + 이동 뒤 클릭, 고치기 전 ‘페이지 응답 없음’ 확인) 9 통과. npm test 1554/3(원래 실패).
- 참고: **run-memed는 원래 불안정**(같은 코드로 32/32/21/5개 — 고치기 전에도 같음, ‘사실확실성’ select 시간 초과). 따로 볼 것.
- **홈(1번) 끝.** 다음은 2번 기억.

## 3번 기록 (11-14)
- 목업: `docs/mockups/glass-3-work.html`(탭마다 맞춤 4안), `glass-3-work-final.html`(채택 조합: 개요 C보강+D(검색 뺌) · 프로바이더 B+D · 꾸미기 B+C · 스텔스 A · 봇 A · 페르소나=페르소나 공방 구성 Dusk식 · 도구 A · 개발=지금 UI 보충).
- 개요 `screens/workhome.js`(묶음 WORK_GROUPS, 최근 `prefs.ui.recentTabs`(app.js noteVisit에서 작업실 탭만) · 고정 `prefs.ui.workPins`, 줄은 `.rb-hubrow[data-tab]` 유지), CSS `screens/workhubcss.js`(작업실 전체 CSS 모음: 개요·꾸미기 갤러리·접는 목록·스텔스·도구 타일·개발 카드).
- 프로바이더 `screens/provider/glance.js` ‘한눈에’ 탭(기본 탭, 연결이 없으면 ‘연결’로). 용도 표는 `effectiveProfile`(지정→보조→메인), 14일 막대는 기존 사용량 기록 `summarize(by:"d")` → 새 저장 없음.
- 꾸미기 `screens/settings.js`: 갤러리 `#rb-look-gallery`(8개 + 더 보기 `.all`), 접는 줄 `.rb-lacc`(#rb-look-light 기본 열림 · #rb-look-color · #rb-look-shape · #rb-look-mine). PC 미리보기는 오른쪽 sticky(styles.js 격자 자리 고정).
- 스텔스 `stealth.js`: 큰 미리보기(프리셋 light/dark 색으로 그림) + ‹ › + 모양 칩(`[data-preset]` 유지, 켜져 있으면 바로 반영). 적용 버튼 없이 토글 유지(run-stealth-ui 규칙).
- AI로 봇 만들기 `screens/aibot.js`(+순수 `aibotsteps.js`): 새 화면. app.js의 go("aibot") 즉시 만들기 가로채기 삭제 → 화면에서 고른 뒤 createBotAndEdit/openCharEditor/startWorkshop.
- 페르소나 `personabuilder.js`: 로직 그대로, 오른쪽 순서 시트 미리보기 → 레버 → 현재 채팅, 카드 라이트바(기능 색별).
- 도구 `tools.js`: 줄 → 타일(`.rb-toolrow.rb-tooltile`, id 유지). 개발 `dev.js`: `.rb-devcard` 라이트바, 목록 줄 ‘기준 날짜/기준 없음’ 배지, 배포 기준 카드에 바뀐 곳 앞 4곳(`.rb-dev-diff`).
- 아이콘 `pin` 추가. 애드온 dist(aibuild·provider·stealth·memory) 다시 빌드 — addonlib.gen.js 바뀜 → 배포 때 해당 애드온 minCore 확인 필요(버전 지시 대기).
- 시험: npm test 1562 pass / 3 fail(원래 그 3개). 새 `tests/workhome.test.js` 6. e2e smoke·hubs·home-grid·provider·glass-theme·stealth-ui·addon-aibuild·work·dev-slot·addons-ui·addon-chattheme·discover·onboard 통과, look 2 · persona 4 · persona-sop 2 실패는 원래 파일로도 같음. 고친 e2e: run-provider·run-look·run-glass-theme·run-addon-aibuild·run-hubs(새 구조에 맞춤).
- 미확인: 실기기 3종, 개발 ‘바뀐 곳 미리보기’ 실제 화면(기준+변경 데이터로는 안 봄), tabperf(출력 없음).
- 작업 중 다른 곳에서 바뀐 파일(이 세션이 안 건드림): src/data/memorystore.js · src/engine/memoryinject.js · screens/memory/settings*.js · tests/memory*.test.js.

## 검색창 한글·취소 수정 (11-14)
- 원인: app.js 검색 input 처리기가 IME 조합 중에도 홈 이동(go)·값 다시 넣기·다시 그리기(placeSearch가 칸을 옮김)를 해서 조합이 깨짐(‘ㅇ아안안ㄴ녀녕녕’). 다른 탭→기능 찾기→홈 뒤 원래 탭을 기억하지 않았음.
- 고침: `composing`(compositionstart/end) 동안은 state.search만 갱신, 확정(compositionend) 뒤 `runSearch`. 기능 찾기로 홈에 올 때 `state.findFrom` 기억 → 칸을 비우면 그 탭으로, 다른 곳으로 가면(go 홈 외) 잊음.
- 시험: 새 e2e `tests/e2e/run-search-ime.mjs`(CDP imeSetComposition으로 실제 조합, PC·모바일 16) — 고치기 전 4 실패 확인. 실제 맥 한글 입력기에서는 마지막 음절이 확정될 때(다음 글자·띄어쓰기·포커스 이동) 결과가 바뀜(조합 중엔 한 음절 늦음). 실기기 미확인.

## 가독성·기능 찾기 점검 (11-14)
- 글래스 카드 덮는 정도: 어두운 `--rb-glass-bg` 50→62%, 안쪽 칸 .08→.1, 보조 글자 .84→.88·.6→.66 / 밝은 카드 .58→.72, 보조 .74→.8·.6→.64(glasscss.js). tests/glassthemes.test.js 모델 값도 같이(22종 대비 통과).
- 기능 찾기 18개가 옛 자리였음 → featurefind.js 고침(POTA=인물 위키 고급, MSET=장기 기억 설정 탭 memTab:"opt", NSFW 설정 eroTab scene/manage, 성인 항목은 NSFW 설정 → 장면·수위). 새 e2e `tests/e2e/run-featurefind.mjs`(58 항목, 홈 애드온은 addons 부팅에서) 모두 통과.

## 기능 이동 기록
- 인물 위키 설정 → 고급 ‘자동 기록 세부’ → 장기 기억 설정 카드 ‘임베딩(의미 검색)’ 아래 줄 `#rb-mem-writer-row` → 창 `#rb-mem-writer`(mhome.js openWriterDetails, 내용은 advanced.js `writerDetails`). ‘자동 기록 입력 예산’만 기억 옵션 ‘기억 넣기 토큰’(#rb-mem-tokens) 바로 밑 `#rb-mem-wbudget`(writerInputBudgetTokens, 인물 위키 설정을 읽을 수 있을 때만). e2e run-potpage에 위치·창·저장 확인. 참고: tests/cellarupdate.test.js 188~190 가끔 실패(타이밍, 무관), erosync-ui ‘더보기 메뉴 파일 내보내기’ 2 실패는 원래부터.
- 작업실 개요: 큰 카드 2 + 더 보기 목록 → 하는 일별 묶음 4 + 최근·고정.
- AI로 봇 만들기: 메뉴 누르면 바로 만들기 → 세 단계 화면에서 고른 뒤 시작.
- 꾸미기 ‘기본값으로’(고급 안) → 접는 목록 맨 아래 ‘처음 값으로 되돌리기’(확인 창). 내 테마 카드(오른쪽) → 접는 목록 ‘내 테마’.
- 스텔스 모양 카드 6장 → 큰 미리보기 + 모양 칩.
- 프로바이더: 첫 탭 ‘연결’ → ‘한눈에’(연결 없으면 ‘연결’).
- 기능 찾기: 홈은 가운데 칸 그대로, 다른 탭은 오른쪽 위 ? 옆(목록 검색 탭은 ✦ 단추).
- 사이드바 맨 아래 ‘메뉴 위치(왼쪽/위쪽)’ 분할 버튼·‘v… · 변경 기록’·끌어다 놓기 안내 → 아래 한 줄 + ⋯ 메뉴 안(위쪽 바의 분할 버튼은 그대로).
- 홈 ‘장기 기억’ 상태 카드의 숫자 4칸 → 숫자 위젯 4개(n1~n4). 모바일에서도 ‘확인할 것’ 보임(숨기기 가능).
- 홈 바로가기 4칸·최근 기록·빠른 설정·이어서 하기·추천(기능 맛보기)·애드온 상자 → 각각 위젯.
- 홈 ‘설정’ 바닥 버튼(예전 코드에서도 화면에 안 붙어 있었음)은 없앰 — 설정은 머리 줄 톱니·레일에 그대로.

---

# 현재 상태 — perf/startup 브랜치 (main 9acdc8c, v2.1.7에서 분기 · 2026-11-12)

## 목표: 데이터가 많은 순정 호스트에서 빠릿빠릿하게 (봇·모듈 삭제 없이, 호스트 패치 없이)
사용자 RisuBard(Mac Chrome) 측정, **Dusk 켠 상태** 기준값(2026-11-12 21:52):
- 새로고침 → 리스 들어가기 48초, 플러그인 다 뜨기 23.2초, Dusk 열고 애드온까지 13.8초, 리스 설정 열기 약 10초
- **플러그인 전부 끈 상태도 리스 진입 48초로 같음**(22:01). 그중 `/api/read`(database.bin) 40초, 그 안의 Content Download 36초 → 시작 지연은 플러그인이 아니라 전송 크기·회선 문제
- 사용자 판단(22:16): 순정 상태에서 Dusk를 켜든 끄든 쓰는 동안의 체감 성능에 유의미한 차이 없음 → **이 브랜치의 우선순위 낮음**. 남은 Dusk 몫은 'Dusk 열기 13.8초'(첫 화면 전체 읽기)뿐

진단 플러그인(dusk_diag 0.1.0, 별도 파일·저장소 밖) 결과:
- 캐릭터 138개, 채팅 뺀 본문 57.8MB / 모듈 104개(켜짐 6) 36.8MB / pluginCustomStorage 15.7MB / 플러그인 8개(Dusk 2.2MB)
- `getDatabase(["characters"])` 한 번 = **10.8초**, `["modules"]` = 1.8초 (리스의 $state.snapshot + iframe 복사)
- RisuBard는 원본의 콜드 스토리지 복원(changeChar)을 뺐고, Pocket의 캐릭터 비활성화도 없음 → 호스트 쪽 덜어내기 수단 없음

원인 후보(코드 확인):
- `src/ui/watch.js` 새 봇 감시: 시작 300ms 뒤·탭이 다시 보일 때 `check(true)` = 캐릭터 전체 읽기(10.8초). 모듈 전체 읽기 2분마다, + 메뉴 클릭 뒤 3분간 3초마다(MOD_EVERY 12e4, MOD_BURST 3e3).
- `src/main.js` 시작 시 start() 10여 개 동시(storyTime·fairPlay·imgFix·watcher·loreRuntime·loreLog·turnInfo·chatMenu …) — 각자 읽는 것 측정 필요.
- 화면들의 `getDatabase(["characters"])` 10곳(dev·devtools·modlinks·chareditor·newbot·workshoplink·provider/more·patchui·memory/makebot, widgethome/service.cjs) + `dbRead(["characters", …])`. Dusk 첫 화면이 무엇을 읽는지 확인 필요.

## 쓰는 동안 버벅임의 원인 (2026-11-12 22:45, 사용자 성능 기록 Trace-20261112T224101 분석)
- 상호작용 지연 대부분이 '입력 지연'(130~800ms) = 메인 스레드가 배경 작업 중. 처리 자체는 짧음. 봇 바꾸기만 처리 600ms+.
- 배경 작업 1위: RisuBard `src/ts/storage/risuSave.ts` `RisuSavePatcher.set()` — 저장할 때마다(트래킹된 저장 뒤 약 2초 후의 'untracked sweep' 포함, `globalApi.svelte.ts` 1594~1618줄) **모든 캐릭터를 `JSON.stringify(withStubs(curChar))`로 문자열화해 비교**(1131~1140줄 부근). 반응형 프록시 위에서 57.8MB를 훑어 1회 약 0.5초, 99초 기록 중 8번 이상. 데이터 양에 비례, 플러그인과 무관.
- 그 밖: Svelte 반응 갱신(flush) 합계 약 5.5초, 정체 미확인 장기 작업 `kde`(stores.svelte 1862줄)·`zge`/`Fge`(2641~2643줄)·`ase`(1108줄) 각 약 1~3초. V8 DeoptimizeCode 9만 회.
- 결론: Dusk로 고칠 수 없는 호스트 쪽 원인. RisuBard 개발자에게 근거와 함께 전달할 것.
- (23:06) 사용자 RisuBard에 '버벅임 패치'(별도 배포물 RisuBard-perf-patch.zip — set()의 봇·설정 비교 반복문을 8ms마다 scheduler.yield로 나눔, 결과 동일 시험 통과) 적용 → **확실히 효과 있음**. 플러그인을 켜면 다시 조금 버벅임 → Dusk 몫 확인됨.
- 다음 챗: ① 사용자가 'Dusk만 켠' 성능 기록을 줌 → Dusk 함수별 시간 분석 ② `watch.js`부터 수정. 이 세션은 npm 레지스트리 차단으로 esbuild를 못 받아 build/check 불가 — 패키지 설치가 되는 환경에서 진행.

- (11-12 23시 반) **watch.js 가볍게**(시험 tests/watch-light.test.js 4개, 고치기 전 4개 실패 확인): 캐릭터 전체 읽기는 처음 설치·inspect(새 봇)만. 평소엔 순서 목록 + getCharacterFromIndex(봇 수) 끝자리 훑기, 봇 수는 rbm:watch:v1의 `n`에 저장. 순서에서 빠진 봇도 known에 남김(늦게 들어오는 봇 오탐 방지). 순서에서 봇이 빠지면 끝자리를 아래로 맞춤. 탭 복귀 force 제거, force가 모듈 읽기를 부르지 않음. 모듈 MOD_EVERY 2분→5분, 시작 뒤 1분 쉼, burst 3초→20초(누른 뒤 10초부터). npm test는 돌렸고 **build·check·e2e는 패키지 설치 차단으로 못 함** — 다음 세션에서 npm run build → check 필수(dist 미갱신).

## 할 일
- [x] watch.js 전체 읽기 없애기 — (11-12 23시 반) build·check 동일함(v2.1.7), e2e run-smoke 통과, dist 갱신. 실기기 체감 미확인
- [ ] 시작 단계별 시간 기록(Dusk 내부 타이밍 로그) → 23.2초 중 Dusk 몫 측정
- [ ] 캐릭터 요약 캐시(chaId·이름·이미지·바뀐 시각)를 pluginStorage에 두고 바뀐 것만 갱신 → 화면들이 전체 대신 요약 사용
- [ ] 시작 시 무거운 start()는 미루기(첫 채팅·첫 열기 때)
- [ ] pluginCustomStorage 15.7MB 주인 확인(키 접두사별 크기)

---

# 현재 상태 — SD-Studio 브랜치 (2.1.0 끝 e194dd9에서 분기)

## 최근 세션 (2026-11-12 10시 반 — 에셋 제작 다음 작업 명세 1~4, 미커밋·미푸시: 세션에 push 권한 없음)
- 1 캐릭터 폴더 영어 이름: 폴더 `en`(project.js normalize·addFolder·updateFolder), `folderFileName`·`charFolderOf`·`zipDir`. 폴더 대화상자에 영어 이름 칸(#sds-fen). 에셋 이름(charFolderName)·zip 경로(`폴더영어/캐릭터영어/…`)에 영어 이름, 로어북 연동은 표기 이름.
- 2 씬 세트: `proj.sets = { active, list:[{id,name,tpl}], store:{세트id:{chars, members}} }`(기본 SFW·NSFW). 폴더는 공유, 캐릭터 카드·폴더 소속은 세트마다(지금 세트는 chars·members, 나머지는 store). switchSet(copy = 빈 세트에 캐릭터 이름·외형·소속만 새 id로)·addSet·updateSet·removeSet(지금 세트는 못 지움). 세트의 씬 프리셋 = 기존 ‘씬 템플릿’(dusk.sdstudio.templates, 리스 전체) 이름 재사용. 도구 줄 아래 `.sds-setbar`에 [SFW][NSFW][+], 우클릭 메뉴(이름·프리셋·모두에 적용·지우기). 새 캐릭터는 폴더 기본 템플릿 → 없으면 세트 프리셋. 예약·큐는 지금 세트만 돎.
- 3 로어북 연동 양방향: loresync `pullLore` — 연결 안 된 Dusk 폴더·[소속]을 폴더로(소속→group, da_parent 구조 유지, lore id 연결, 고리는 맨 위). 이미 연결된 것의 이름·위치는 에셋 제작 기준. 지운 폴더의 lore id는 `proj.loreSkip`에 남겨 다시 안 가져옴. syncLoreNow: 열 때(loreSync 켰으면)·폴더 바뀔 때 pull → push. **버그 고침**: 봇 쪽 push가 syncLore를 두 번 불러 기록한 lore id와 실제 로어북 id가 어긋났음 → 한 번만 계산.
- 4 튜토리얼 `dlg.tutorial`(4단계: 로어북 연동 끔/켬 · SDStudio 백업 가져오기 · 씬 템플릿 가져오기/세트 프리셋 고르기 · 저장·백업), 첫 실행(prefs.tutorialDone 없을 때)과 도움말 ‘튜토리얼 다시 보기’. 도움말에 씬 세트·로어북 연동 절.
- 시험: unit `tests/sdstudio-sets.test.js`(4) → npm test 1474 pass / 1 fail(pot-port, 원래 실패). build·check 동일함, build-addons --check 동일. e2e run-addon-sdstudio 117 통과(튜토리얼은 e2e에서 tutorialDone으로 건너뜀 — 세트·튜토리얼 e2e는 아직 없음).
- (11시) 캐릭터 카드·폴더는 한 번 누르면 테두리만, 여는 건 더블클릭(selectable·폴더 타일·sds-fopen). 생성 다시 시도: 진행 줄에 마지막 오류 표시(q.lastErr), 429 말고 4xx(NovelAI 오류 400 등)는 다시 해도 같아 멈추고 알림. e2e openCard = dblclick, 117 통과.
- (11시 반) 멈추기 고침: ① 다시 시도 대기(최대 1분)가 abort를 안 들어 그동안 안 멈췄음 → 대기도 q.ctl.signal로 끝남 ② 그림 올 때마다 paintTop이 버튼을 새로 그려 click이 끊길 수 있음 → pointerdown에서 멈춤 ③ 멈추는 동안 ‘멈추는 중…’(q.stopping), 그동안 생성 다시 못 누름. e2e 120(재시도 중 멈추기·오류 문구·400 즉시 멈춤 추가).
- (11시 반) 오류 가독성: 다시 시도 오류는 위 줄 아래 빨간 띠 `#sds-qerr`(줄바꿈, 300자). 프롬프트 만들기 오류(없는 조각 모음 등)는 e.fatal로 요청 없이 바로 멈추고 알림(15초, ‘그 씬 열기’). 제보 원인 = 상위 프롬프트의 없는 조각 모음 참조.
- (11시 40분) 원본 가져오기 모음: 도구 줄 ‘템플릿’ 무리의 `#sds-import-menu`(백업·씬 템플릿·조각 .json/.txt·캐릭터 프리셋 .json→캐릭터 카드·PNG 메타 → 프롬프트). 엔진 `engine/sdstudio/imports.js`(조각 한 모음·옛 형식·전역 백업·세션 library, 같은 이름은 _2 / 와일드카드는 wildcards 모음 / NAI Comment·SDStudio v1 구획). 조각 모음 창에 ‘파일에서 가져오기’·모음 ‘내보내기’(SDStudio 형식). 시험 tests/sdstudio-imports.test.js(4). 안 넣은 원본 가져오기: 작가 라이브러리 이미지·글로벌 프리셋 tar·캐릭터 프리셋의 바이브/레퍼런스 그림·구글 드라이브.
- (11시 40분) 조각 모음 이름 바꾸기(조각 모음 창 #sds-lib-rename) — P.renamePieceLib가 프롬프트 곳곳의 <옛이름.…>(다른 세트 포함)도 고침.
- (11시 50분) 조각 이름 띄어쓰기: 가져오기·이름 바꾸기·조각 창이 띄어쓰기를 지우던 것 → 남김(연속 공백은 하나). findPiece는 정확히 → 없으면 공백·대소문자 무시로 찾음(예전에 띄어쓰기가 빠진 채 가져온 모음도 원래 참조로 읽힘).
- (12시) ‘저장하지 못했어요’ 잦음: 원인 = 생성 중 3초 자동 저장·0.5초 저장이 겹쳐 앞 저장의 다시 읽기 확인이 뒤 저장 내용을 보고 ‘달라요’로 던짐 → data/sdstudio.js saveProject를 한 줄로(대기 중엔 마지막 것만), 실패 시 3번 재시도, 알림은 30초에 한 번. 시험 tests/sdstudio-save.test.js.
- (12시) 원본 가져오기 보강: 전체 백업 __settings__/global_pieces·global_presets·global_character_presets, 글로벌 프리셋 백업(global_presets.json), 프로젝트 템플릿 백업(project_templates.json → 씬 템플릿+프리셋)을 importBackup이 물어보고 가져옴(importSettingsFrom). 글로벌 프리셋 .json 메뉴. presetFromSD: frontPrompt·backPrompt·uc·steps·promptGuidance·cfgRescale·sampling·noiseSchedule·characterPrompts·varietyPlus·useCoords. e2e ‘원본 전체 백업 설정’ 추가. 여전히 못 가져옴: 작가 라이브러리(이미지)·바이브/레퍼런스 그림·이지 모드/I2I/인페인트 워크플로 프리셋·즐겨찾기/북마크/휴지통 등 앱 설정.
- (12시 반) 도구 줄 개편(사용자 승인): 무리 12개·아이콘 25개 → 한 줄 [되돌리기][새로 만들기▾][예약▾][대표 고르기][(씬: 그림▾)][가져오기·내보내기▾] … [검색][봇에 넣기][···]. 항목은 .sds-ddp 안 진짜 버튼(id 그대로), 바깥 누르면 닫힘, fitPanel로 화면 안에. 카드를 고르면 같은 줄이 ‘N개 고름 · 예약·복제·폴더·지우기 · ✕’. 도움말은 위 줄 것만. 모바일(≤600)은 아이콘만. 빠졌던 아이콘(shield·download·upload·edit — ?로 보이던 것) 추가. e2e는 page.click이 숨은 메뉴 항목이면 메뉴를 먼저 엶.
- (13시 반) 도구 줄이 실기기에서 회색 기본 버튼으로 보임: ensureStyle이 같은 id style이 있으면 건너뛰어, 애드온을 새로 고침 없이 바꾸면 예전 CSS가 남았음 → 내용이 다르면 바꿔 넣음.
- (13시 50분) 고른 캐릭터만 예약(고르기 줄 ‘N장씩 예약·예약 비우기’, 테두리 켠 캐릭터·폴더는 예약▾ 첫 항목 #sds-rsv-focus). 강화·약화 칠하기 진하게(빨강·파랑 30% + 밑줄, 음수는 취소선). 즐겨찾기 있는 씬은 예약 버튼 아래 노란 ★N(.favmark). 위 줄 도움말 오른쪽 X(#sds-close) = 에셋 제작만 닫음. **로어북 연동은 로어북 → 에셋 제작 한쪽만**(사용자 결정): 에셋 제작 → 로어북 쓰기 없앰(syncLore·newFolderEntry 안 씀), 열 때 새 폴더가 있으면 물어봄(설정 loreSync = 묻지 않고 자동), 튜토리얼 1단계 물어보기/자동 + 지금 가져오기.
- (14시) 큰 ‘봇에 넣기’(#sds-put-fav) = 즐겨찾기 확인하고 넣기, 미리 보기 기본 체크는 ‘새로’(안 넣었고 이름 안 겹침)만. 고른 그림 바로 넣기는 ··· 메뉴 첫 줄(id sds-put-all/picked/sel 그대로)·⌘B. ⌘A 등 단축키: 포커스가 body로 빠져도 듣게 document keydown(docKey) 추가.
- 남은 일: [ ] 제보 ‘다시 시도 5번 해도 안 됨’ 원인(진행 줄 오류 문구 받아 확인) [ ] 사용자 제보 ‘씬 예약 버튼이 제대로 안 나옴’ — e2e 사진에선 정상, 실기기 화면 확인 필요 [ ] 세트·튜토리얼 e2e [ ] 애드온 배포(minCore 2.1.4) 지시 대기

## 최근 세션 (2026-11-11 22시 — v2.1.4 계속: 보조 호출 내역 + 장기기억 보조 토큰 줄이기, 장기기억 애드온 0.2.8)
- 제보 확정: 숫자는 **보조 모델**(메인 버텍스 아르곤, 보조 버텍스 제미나이 3 플래시, 둘 다 추론 low), 턴당 입력 약 12만·출력 약 3만. 켠 애드온: 장기기억·관계도·기억카드·Erosync. (1.9.2 때 보조 약 7만 = 리수폿 Writer 지침 약 3만 + Director 약 2만 + 데이터)
- **보조 호출 장부** `engine/auxlog.js`(globalThis.__duskAux — 애드온은 import 없이 `globalThis.__duskAux?.note?.()`): 적는 곳 ① `aistop.trackedRunLLM`(api.runLLMModel — 이름 = 열린 aiTask, otherAx = ‘Erosync·애드온’, mode model = ‘플러그인의 메인 모델 호출’, 글자 수 어림) ② `runai` 내 API·Dusk 프로바이더 길(어림) ③ `memoryturn.stageCall`이 onUsage를 받은 경우(직접 연결 = 공급자 실제 토큰, 리스 길은 ①이 적음). turninfo가 메인 요청부터 다음 메인 요청 전까지의 호출을 rec.side(작업별 n·in·out·est)로 묶고 callHtml ‘보조 호출’ 줄 + 접힌 줄 ‘보조 N회’. Erosync 자체 직접 제공자(리스 안 거침)는 아직 안 잡힘.
- **묶어 묻기** `memorylines.linesStage2Group`·`splitGroupReply`(@|이름 묶음), `recorder.recordTurn({group})` — 3명씩 한 호출, 못 읽으면 그 묶음만 한 명씩, 묶음에 빠진 인물 = 변화 없음(실패 아님), 취소는 던짐. 기본값은 recordTurn 인자로는 꺼짐(시험 호환), memoryturn이 `settings.groupPeople !== false`로 켬. **Dusk 단독 분석(memoryprompt.analyzeLines)은 아직 한 명씩**.
- **캐시**: linesStage2가 인물 이름을 지침에 넣지 않음(데이터 focus로만) → 인물마다 지침 글이 같음. 시험 2곳(memorylines·memoryturn) 이름 읽는 곳을 focus로 고침.
- **실패 낭비**: memoryturn writerCall — 기록기 실패 시 기본은 `dusk-recorder-failed`로 던져 ‘다시 시도’(예전 리수폿 Writer 대신 안 함), 설정 `potFallback`(기억 설정 스위치) 켜면 예전처럼. 리수폿 검증 탈락(potNext) 뒤에도 기본은 가벼운 지침으로 새로 기록. 출력 한도 넓히기는 `cutByLimit`(finish_reason length/MAX_TOKENS·stop_reason max_tokens)일 때만, 1.5배·최대 16384(사용자 지시: 토큰 때문이 아니면 올리지 말 것).
- 기억 설정에 스위치 2개(묶어 묻기 기본 켬·실패 시 대신 기본 끔) + 안내서 memory.html·story.html, CHANGELOG.
- 장기기억 애드온 0.2.8 **minCore 2.1.4**(코어 memorylines 새 export 때문) → 코어 2.1.4 전 기기는 held(예전 애드온 유지).
- 시험: `tests/aux-saving.test.js`(12) + memoryturn ‘2.1.4 실패 시 대신 안 함/설정 켜면 대신’ → npm test 1451 pass / 1 fail(pot-port, 원래 실패). build·check 동일함, build-addons --check 동일. e2e recorder-ui 14(스위치 확인 추가)·wiki-recorder·home-turn·smoke 통과.
- (22시 반) **월경·임신 기록도 기록기로**(장기기억 애드온 0.2.9): recordWithDusk가 CYCLE_BLOCK_MARK 있어도 리수폿 Writer로 안 넘김. `recorder.CYCLE_STAGE1`을 1단계 지침에 덧붙여 woman/sex/pregnant/birth 줄을 받고 `cycleFrom` → cycle_report → `applyCycleReportObject`로 리수폿 표식(CYCLE:/SEX:/PREGNANCY KNOWN/BIRTH). 주기 계산은 리수폿 그대로. cyclePending(출산 등 큰 사건)은 기록기 길 전에 잡도록 앞으로 옮김. 시험 `tests/recorder-cycle.test.js`(실제 리수폿 검증 통과·표식 저장).
- 배포: addons 브랜치에 **장기기억 0.2.9만**(minCore 2.1.4) 올림(f8b8a67). publish-addons가 dist 전체를 올려 aibuild·cards·chattheme·erosync·provider(버전 그대로인데 코드가 바뀜)와 sdstudio.js(목록에 없는 남은 파일)까지 올라갔던 것을 되돌림 — 이 애드온들은 버전을 안 올린 채 바뀐 상태라, 다음에 배포할 땐 버전·minCore를 정하고 올릴 것.
- (11-12 0시) 사용자 제보: “다음 응답이 끊겨 다시 생성하면 이미 정리된 이전 대화를 다시 정리”. 조사: 장기기억·리수폿은 재현 안 됨 — 시험 6개 추가(memoryturn ‘끊긴 생성 뒤 다시 생성’ fast/accurate × 출력 없음/잘린 응답 지워짐/플러그인 다시 시작: 추가 호출 0). 이미 영속 중복 방지가 있음(리수폿 identity=메시지ID+본문 → ‘이미 반영된 RP’, Dusk 커서 h·at). Erosync는 잘린 응답이 출력 훅으로 커밋됐다가 지워지면 chat resync(rollback, AI 호출 없음)·그 요청은 계획 없이 통과. 남은 의심: Erosync 계획 캐시(decisionCache: lifecycleEpoch·baseCommit 일치 필요)가 다시 생성 때 안 맞아 긴급 재계획(runEmergencyReplan) — 미확인. 채팅에 태그 넣는 안은 안 함(본편 토큰·모델이 흉내·편집 시 깨짐). 사용자가 2.1.4 ‘보조 호출’ 줄로 다시 생성 때 무엇이 도는지 보고 오면 그쪽을 고칠 것.
- (0시 반) 추가 제보: 검열(‘모델 생산자가 생성을 중지’)·사용자가 직접 중지한 뒤 다시 누르면 보조 모델이 돎, 모바일에서 생성 중지 버튼이 안 보임. 유력 원인: Erosync가 커밋된 출력마다 다음 턴 계획(queueNextTurnLookahead, erosync.js 19532)을 바로 돌림 → 끊긴/중지된 응답에도 한 번, 다시 생성 뒤 새 응답에 또 한 번. 미확인(기기 확인 필요). 생성 중지 버튼은 bottom 16→76px(리스 모바일 입력창·보내기 버튼 자리, 재시도 알림과 같은 높이) — 원인 확정 아님.
- (0시 반) **v2.1.4 코어 릴리스**(main 병합·v2.1.4 태그) + addons 브랜치에 Erosync 0.1.3만 배포(cbe1deb). 장기기억 0.2.9는 앞서 배포. sdstudio는 배포 안 함(사용자 지시).
- 남은 일: [ ] 다시 생성 때 도는 작업 확인(보조 호출 줄) [x] Erosync 0.1.3: 확정 뒤 계획 미리 짜기·인물 재분석·비하인드를 20초 미룸(`src/erosync/lookaheaddelay.js`, erosync.js 확정 직후 lookaheadDelay.delay) — 되돌림(resync, 다시 생성)이면 cancel, 새 입력이면 flush 후 긴급 판단 대기 시간까지만 기다림(리스 제공자·0이면 안 기다림). 시험 tests/erosync-lookahead-delay.test.js(5). 실제 기기 미확인 [ ] 제보자 재측정(보조 호출 줄로 어느 작업이 큰지) [ ] analyzeLines 묶어 묻기 [ ] Erosync 직접 제공자 호출도 장부에 [ ] 정리 노트 factSheet가 위키 참조와 겹치는 칸 [ ] v2.1.4 main 병합·태그(사용자 지시 대기)

## 최근 세션 (2026-11-11 21시 — v2.1.4: 모델 호출 표시 ‘입력 내역’)
- 제보: “장기기억 쓰면 2.0.0 전보다 입력이 7만→13만(응답 아래 모델 호출 칸 기준)”. 조사: 그 숫자는 Dusk turninfo의 메인 요청 어림값. 장기기억이 본편에 넣는 몫은 코드상 상한이 위키 참조 16,000자(관계 전용이면 실제 2~4천 자)+정리 노트 11,900자라 약 7천 토큰이 최대 → 6만 증가는 장기기억만으로 설명 안 됨. 원인 확정 못 함 — 사용자(제보자)가 장기 기억 끄고 다시 생성해 비교하기로.
- 그래서 **입력 내역** 추가: `engine/turninfo.js` promptParts(messages) — 리수폿 위키/정리 노트는 HTML 주석 표식으로 잘라 세고, 메시지 머리 표식([Dusk Memory·[Dusk · module images]·봇 기본 페르소나·공정한 전개·주사위·이야기 시간·이미지 태그·내 프롬프트), 나머지는 system=‘시스템·봇 설정·로어북’, 그 밖=‘채팅 기록’. 큰 것부터 최대 8개를 rec.parts로 저장, callHtml에 ‘입력 내역’ 줄.
- 훅 순서: 애드온(장기 기억 등)이 5초 뒤에 붙으면 호출 표시가 최종 프롬프트를 못 봤음 → `data/replacerorder.js` createReplacerWatch(raw) (main.js가 api.addRisuReplacer를 감쌈) + turninfo `watchReplacers`: 다른 beforeRequest가 붙을 때마다 0.3초 뒤 remove→add로 맨 뒤.
- 시험: unit `turninfo-parts.test.js`(5) 포함 npm test 1438 pass / **1 fail = tests/pot-port.test.js**(customPromptPlain is not defined — 내 변경 전 origin/SD-Studio에서도 같은 실패, 손대지 않음). build·check 동일함(v2.1.4). e2e run-home-turn·run-smoke 통과.
- 남은 일: [ ] 제보자 ‘입력 내역’ 결과 받아 13만의 원인 확인 [ ] 정리 노트(factSheet)가 위키 참조와 겹치는 칸 빼기·기록기 실패 시 리수폿 Writer(약 3만 토큰) 대신 길 줄이기(보조 토큰) — 사용자 결정 대기 [ ] pot-port.test 실패 원인 [ ] v2.1.4 main 병합·태그(사용자 지시 대기)

## 최근 세션 (2026-11-11 11시 40분 — 생성 중지: 작업 이름 표시 + 대기 작업까지 멈춤)
- 사용자: “생성 중지 버튼에 무슨 작업 중인지도 떠야. 버튼이 작동 안 함 — 누르면 뒤에 대기 중인 작업까지 그만두게, 플러그인에서 부른 것만.”
- 원인: ① 버튼은 호출 개수만 보여 줌(대부분 호출에 이름 없음). ② stopAll은 지금 도는 호출만 끊음 → 로어북 정리·기억 기록처럼 여러 번 부르는 작업은 2초 뒤 다음 호출로 그대로 이어짐. ③ 기억 기록이 내 API(provider 직접 fetch)로 돌면 trackAi에 아예 안 잡혀 중지 불가.
- `engine/aistop.js`: `aiTask(label, fn)`(작업 묶음) · `activeTasks()`(최근 먼저, 겹치면 하나, 이름 없으면 ‘AI 작업’) · `describeAi(raw)`(writer→기억 기록, sdstudio→NAI 이미지 생성, erosync-*→Erosync, model:*·모르는 영문 id→"", 한국어 그대로). stopAll이 열린 작업을 ‘중지됨’으로 표시 → 그 작업이 끝날 때까지 새 trackAi는 시작하자마자 abort, runAI·trackedRunLLM은 바로 중지 오류. 막힌 시도마다 유예(3초)를 다시 재서 곧바로 재시도하는 루프도 끊김.
- `engine/runai.js`: `runAITask(label, …)`, runAI는 `pick.label ?? pick.stage`로 이름.
- 이름 붙인 곳: 장기기억 자동 기록(memoryrunner)·장기기억 단계(memoryturn — trackAi로 감싸 내 API도 중지됨)·인물 게이지·호감도 HUD·인물 카드·되감기 첫 메시지·기억 중요도(bardwiki)·페르소나·로어북 정리·테마·스킬 대화·봇 세계관 맞추기/로어 충돌 정리(legacy)·에셋 태그 고치기·봇빌더(aibuild). 애드온은 stage 이름(‘애드온 …’, Erosync, NAI) 그대로.
- `ui/aistopbtn.js`: ‘생성 중지 · 작업 이름 외 N’(긴 이름은 말줄임), title에 전체 목록. 리스 화면 버튼도 같은 글자.
- 시험: unit aistop 10(이름표·작업 묶음·실패해도 정리·pick.label·대기 호출 5개 모두 중지·trackAi 즉시 abort) → npm test 1421 pass / 9 skip. e2e persona-sop(‘생성 중지 · 페르소나 만들기’ 확인 추가)·addon-sdstudio 76·smoke 53·addons-ui 46 통과.
- 남은 일: [ ] 리수폿이 hook에서 직접 도는 기록(main-wiki-hook 등, pot 자동 생성 코드라 못 고침)은 이름 없이 ‘AI 작업’으로 보이고, 3초보다 긴 간격의 pot 자체 재시도는 막지 못함 — 실기기에서 확인 필요.

## 최근 세션 (2026-11-11 11시 반 — 맥 단축키, 고른 그림만 보내기)
- 사용자: “단축키는 맥용도 지원, 각 카드에서 봇으로 이미지를 보낼 때는 선택한 이미지만 내보낼 수 있게.”
- **맥 단축키**(keys.js 다시 씀): 키 이름에 `Mod`(맥 ⌘, 그 밖 Ctrl)를 쓰고 맥의 `Ctrl`(⌃)·`Alt`(⌥)는 따로. 글자·숫자는 e.code(KeyZ·Digit1)로 읽어 ⌥ 조합(¬ 등)·한글 자판도 같은 이름. 보이는 이름 keyLabel(맥 ⌘⇧Z·⌘↩, 그 밖 Ctrl+Shift+Z). isMacLike = userAgentData.platform → platform → userAgent. 저장은 prefs.keys2(예전 prefs.keys는 v1으로 읽어 Ctrl→Mod). 도구 설명·도움말·왼쪽 도움말이 실제 키 이름을 보여 줌.
- **되돌리기 묶음 고침**: 예전엔 0.7초 안의 모든 바꿈을 하나로 묶어 ‘캐릭터 추가 + 감정 세트’가 한 번에 되돌아갔음 → 이제 input 이벤트(글자 입력) 중 잇단 바꿈만 묶고 버튼 동작은 하나씩(history.push(prev, { typing })).
- **고른 그림만 보내기**: 그림 체크(또는 Ctrl/⌘+클릭) = 그림에 `pick` 저장(씬을 옮기거나 다시 열어도 남음, 되돌리기 기록 안 함). 씬·캐릭터 카드 캡션에 `✓N`. 씬 화면 ‘고른 그림 N장 바로 넣기’, 캐릭터 화면 ‘고른 그림 N장 바로 넣기’(모든 씬에서 고른 것, 씬 순서, 이름 = 씬 이름) + ‘넣는 방법 고르고 넣기…’ + ‘고르기 모두 풀기’. 단축키 ‘고른 그림 봇에 바로 넣기’도 고른 것만. **예전 ‘씬 대표 그림 넣기’(자동으로 대표를 골라 보내던 것)는 없앰.** 보낸 그림은 고르기가 풀림. 크게 보기에 ‘보낼 그림으로 고르기’ 토글과 ‘이 그림만 봇에 넣기’. 넣는 방법 창은 이름(비우면 씬 이름)·자리·같은 이름 규칙 → quickPut과 같은 길(변환·되돌리기 알림 그대로).
- 엔진 project.js: setPicks·clearPicks·pickCount·pickedImages, normImage에 pick.
- 시험: unit 1416 pass(keys 3·history·pick 1 추가/수정). e2e run-addon-sdstudio 76(카드마다 고르기·✓표시·Ctrl+B 고른 것만·보낸 뒤 풀림, 맥 흉내 블록: ⌘B 표시·⌘Z/⌘⇧Z·⌃Z는 따로·단축키 창 기호·⌃U로 바꾸기). 관련 e2e 6묶음 통과.

## 최근 세션 (2026-11-11 11시 — 바로 넣기·WebP/AVIF·부스트·템플릿·되돌리기·단축키, ‘프로젝트’ 없앰)
- 사용자: “프로젝트는 없애도 됨(봇당 이미지). 선택해서 봇으로 직접 넣기(최대한 빠르게), 넣을 때 webp·avif로 용량 줄이기. 부스트 모드·템플릿 관리·단축키 설정·실행 취소, SDStudio 씬 템플릿 가져오기. 최상위에서 템플릿 가져오면 모든 폴더·캐릭터에 적용, 씬이 이미 있으면 합칠지 바꿀지.”
- ‘프로젝트’ 없앰 = 화면에서만: 왼쪽 위 ‘프로젝트’ 무리(작업 묶음 파일 내보내기·가져오기) 지움 → ‘도구’(조각 모음·문제 확인)+‘프리셋’, 레일 글자 ‘프롬프트’. 봇·모듈별 저장(pluginStorage dusk.sdstudio.p./m.)은 그대로.
- **바로 넣기**(studio.js quickPut): 대화상자 없이 설정의 자리(봇 기본 감정 이미지/모듈 에셋)·형식·같은 이름 규칙대로, 변환은 3장씩 동시에, 봇 쓰기는 한 번, 알림에 용량(원본→변환)과 ‘되돌리기’(그 자리 목록을 넣기 전으로). 입구: 씬 화면 ‘고른 그림 바로 넣기’, 그림 카드 ‘넣기’, 캐릭터 화면 ‘씬 대표 바로 넣기’(고른 씬 또는 전부, 이름 = 씬 이름), 크게 보기 ‘봇에 바로 넣기’, Ctrl+B. 예전 대화상자는 ‘넣는 방법 고르고 넣기…’(sliders 아이콘)로 남김.
- **변환**(data/sdstudio.js convertImage): createImageBitmap → (Offscreen)Canvas → image/webp·image/avif(quality). AVIF를 못 만들면 WebP, 더 커지면 원본. 변환본은 새로 saveAsset(생성 때 저장한 PNG 원본도 저장소에 남음). 설정: prefs(로컬 dusk.sdstudio.prefs) putSlot·putFormat(기본 webp)·putQuality(0.85)·dup(number|replace).
- **부스트 모드**: 설정에서 끔/켬(켤 때 NovelAI 제재 경고 확인 — SDStudio 원본 안내와 같음), 토큰 여러 개(로컬 dusk.sdstudio.tokens, 첫 칸 = 기본 토큰). 켜고 토큰 2개 이상이면 runQueue가 토큰마다 한 줄씩(최대 4) 동시에 그림(sd.call token 넘김). 생성 버튼에 ‘부스트’ 표시.
- **템플릿**(engine/sdstudio/template.js): 캐릭터 씬 → 템플릿(이름·슬롯·크기, 조각 모음 포함, 그림·예약 제외), 저장 pluginStorage dusk.sdstudio.templates. 가져오기: Dusk 파일(format dusk-sdstudio-template)·SDStudio 씬 템플릿(type sdstudio-scene-template, session.scenes·library, resolution 키 그대로, custom은 WxH)·SDStudio 세션 JSON. 적용 범위: 맨 위 = 모든 캐릭터, 폴더 안 = 그 폴더(안의 폴더 포함) 캐릭터, 캐릭터 안 = 그 캐릭터. 처음 상태(빈 default 하나) 캐릭터는 그냥 바꿈, 씬 있는 캐릭터가 있으면 합치기(없는 씬만 뒤에)/바꾸기(템플릿 목록으로 — 같은 이름 씬은 id·그림·예약 지키고 슬롯·크기만, 템플릿에 없는 씬은 빠짐) 고름. 조각 모음은 없는 모음·조각만 더함. 가져오기 = 저장 + 바로 적용. 템플릿 관리 창(적용·이름·내보내기·지우기). 도구 줄 ‘템플릿’ 무리.
- **되돌리기**(history.js): S.set이 직전 상태를 쌓음(0.7초 안 잇단 바꿈은 하나로, 60개). 그리기 결과·예약 줄이기·바이브 캐시·변형 결과는 {undo:false}. 도구 줄 ‘되돌리기’ 무리, Ctrl+Z / Ctrl+Shift+Z(글 쓰는 칸 안에서는 칸 자체 되돌리기). 봇에 넣은 것은 알림의 되돌리기로.
- **단축키**(keys.js): 16개 동작(생성·에디터·되돌리기/다시·바로 넣기·모두 고르기·검색·새로 만들기·월드컵·예약·모드1~5·도움말), ⌘=Ctrl, 설정 → 단축키 설정(줄 누르고 키, Backspace로 지움, 겹치면 상대 비움, 기본값), 로컬 prefs.keys.
- 시험: unit `sdstudio-tools.test.js`(6) → npm test 1413 pass. e2e `run-addon-sdstudio` 65(바로 넣기·WebP 확인·되돌리기 알림·넣기 방법·Ctrl+B·템플릿 저장/적용/SD 파일 가져오기(filechooser)/바꾸기/폴더 범위·되돌리기 버튼·Ctrl+Z·단축키 바꾸기·부스트 두 토큰 동시). 가짜 리스가 봇 쓰기를 기억하게 고침. dev-slot 8·chattheme 14·widgets 10·addons-ui 46·scrollkeep 12·smoke 53 통과.
- 남은 일(추가): [ ] 실기기에서 WebP/AVIF 변환(플러그인 칸에서 createImageBitmap·OffscreenCanvas 되는지) [ ] 부스트는 실제 계정 2개로 확인 못 함

## 최근 세션 (2026-11-11 10시 — SDStudio 사진처럼 전체 이식 + 에셋 버튼을 편집 화면으로)
- 사용자: “사진(SDStudio 씬 갤러리)과 최대한 비슷하게, 우리 디자인으로. 이 플러그인만 완전 풀스크린 OK. 에셋·에셋 제작 버튼은 봇/모듈 편집 ‘적용’ 아래로, 밖의 버튼 2개는 지움. SDStudio 기능은 가능한 한 모두. 우리 독자 기능은 폴더뿐.” 질문으로 정함: **캐릭터 안에 씬**(카드=캐릭터, 열면 사진 같은 씬 갤러리, 씬 이름 = 감정 이미지 이름), **에셋 제작은 봇·모듈 둘 다**(모듈은 모듈 에셋).
- **코어**: `editor.js` 머리 아래 `#rb-edit-sub`(오른쪽 정렬) = ‘에셋’(cfg.openAssets) + 애드온 자리 **`slot "editor.actions"`**(부품 (ctx, cfg.target), target = {kind:"module", id} | {kind:"character", id, index}, 봇 초안이면 target 없음 → 줄 안 그림). 모듈 openEditor·chareditor가 target/openAssets 넘김. `dev.js` 상세의 ‘에셋’ 버튼과 `dev.actions` 자리는 없앰(미릴리스라 영향 없음). CHANGELOG ‘다음 버전’·안내서 manage.html(에셋 관리자 ‘여는 곳’) 갱신.
- **애드온 `addons/sdstudio`**(아직 addons.src.json 미등록): editor.actions에 ‘에셋 제작’ → `ui/screens/sdstudio/studio.js` openAssetStudio(ctx, target, sd). 연 동안 `ctx.root` padding 0 + `ctx.win` 크기 제한·모서리 없앰(닫으면 원래 style 되돌림) = 플러그인만 화면 가득. 루트 `.rb-full.sds`(앱 Esc가 창을 닫지 않게 rb-full 붙임, overflow:hidden — 없으면 포커스 때 창이 옆으로 밀림).
  - 화면(사진 대응): 왼쪽 레일 ‘F1 프로젝트’(프롬프트 에디터 접기) · 왼쪽 ‘프롬프트 에디터’(프로젝트[작업 묶음 파일·조각 모음·문제 확인]/프리셋[저장·불러오기], 상위·(캐릭터 연 동안)외형·하위·네거티브 — 문법 색칠, 시드(값·잠금·완전 랜덤/고정/장마다 이어서), 이미지 사이즈(각 씬대로·SDStudio 크기 11종·직접), 캐릭터 프롬프트(NAI 다인, 위치), 샘플링/모델, 바이브, 레퍼런스(0/2)) · 위 줄(제목·조합 N개·예약된 씬 a/b 알약·모드 탭[씬/캐릭터·갤러리·검색·비교·동시편집]·생성/멈추기·도움말) · 도구 줄(무리 이름 작게: 예약·씬 도구·이미지·관리·도움말·설정 … 검색·보기[이름 표시·카드 크기 41%]) · 카드 2:3 + 아래 이름·장 수, 예약 배지 +N, 마우스 올리면 +1/−1, 체크·Ctrl로 여러 개.
  - 단계: 캐릭터 갤러리(폴더 줄=한 줄에 카드 여러 장, 안에 폴더·여러 폴더) → 씬 갤러리 → 씬(조합 슬롯 편집·미리보기·크기·예약·‘지금 1장’ + 그림). 감정 세트(20개) 더하기.
  - 그림: 라이트박스(← → Esc F Delete, 즐겨찾기·씬/캐릭터 대표·봇에 넣기·변형(img2img)·인페인트(붓 마스크)·업스케일(Anlas 안내)·디렉터 도구 6종·비교에 넣기·이 시드로 고정·내려받기·목록에서 빼기), 이미지 월드컵(순위, 1위=씬 대표), zip(고른 것/씬 대표/전부), 봇·모듈에 넣기(고른 그림 / 씬 대표를 씬 이름으로 — 같은 이름 ‘번호 붙여 더하기/그림 바꾸기’).
  - 큐: 예약 1장 = 그 씬 조합 전부(SDStudio 규칙), MAX_JOBS 500, 다 그린 묶음마다 예약 −1, 생성 중지 버튼(trackAi)·멈추기. 바이브는 V4.x에서 encode-vibe 결과를 설정에 캐시(모델·정보량 같을 때), 레퍼런스는 1024×1536/1536×1024/1472×1472에 가운데 맞춤.
- **엔진**: `engine/sdstudio/nai.js` 전면(모델 7종 V5 Full/Medium/Curated·V4.5·V4, 샘플러·노이즈·크기, 품질·UC 프리셋 원문 그대로, V5 tag_hint·Medium 고정값·cfg_rescale 생략, 캐릭터 프롬프트·바이브 정규화·디렉터 레퍼런스·Variety+·img2img·infill, augment·upscale(비용)·encode-vibe 본문, zip 첫/마지막 항목·pngSize, 가중치 띄어쓰기) · 새 `prompt.js`(##주석##·줄바꿈·{a|b}·<모음.조각>(여러 줄 무작위·순환 오류)·상위 | 끼움·조합 개수/i번째·문법 칠하기) · `project.js` v2(settings·pieces·chars→scenes·folders, v1 마이그레이션(그림→default 씬), 씬 CRUD·정렬·복제, 이미지 순위/즐겨찾기/대표, 예약·planJobs·reserveSummary, seedFor(xorshift)·sizeFor, 월드컵). `data/sdstudio.js`: call/image/augment/upscale/encodeVibe, toB64/fromB64, 저장 키 봇 `dusk.sdstudio.p.<chaId>`·모듈 `dusk.sdstudio.m.<id>`, 프리셋 `dusk.sdstudio.presets`(기기 전체).
- 시험: unit `sdstudio.test.js`(12)·`sdstudio-project.test.js`(8) → npm test 1407 pass / 0 fail. e2e `run-addon-sdstudio` 45(1600×1000 + 390, 캔버스 PNG·zip 가짜 NAI, `SHOTS=dir`로 사진 7장), `run-dev-slot`(편집 화면 자리로 바뀜) 8, chattheme 14·widgets 10·addons-ui 46·scrollkeep 12·smoke 53 통과. **`run-app`·`run-editor-ai`는 원래 2.1.0 끝(e194dd9)에서도 같은 오류로 실패**(내 변경과 무관, 그대로 둠).
- 남은 일:
  - [ ] addons.src.json 등록(category "make"?) + minCore = editor.actions 든 코어 버전 → 코어 릴리스 후 publish(사용자 지시 대기). 그때 안내서에 에셋 제작 쪽 추가.
  - [ ] 실기기(RisuBard)에서: 창 풀스크린 되돌림, ctx.assets(readImage)로 다시 연 그림이 보이는지(0단계 시험에서 readImage 응답 없음), 바이브·레퍼런스·인페인트 실제 NAI 응답.
  - [ ] SDStudio 중 아직 없는 것: 태그 자동완성(DB 22만 줄이라 제외), 부스트 모드(제재 위험), 로컬 배경 제거·포토샵 연동·구글 드라이브(데스크톱 전용), 씬 템플릿 관리, 단축키 설정, 실행 취소.

## 최근 세션 (2026-11-11 9시 — SD-Studio 브랜치 시작: SDStudio 이식 0단계 시험 + 개발 탭 애드온 자리)
- 목표(사용자): 개발 탭에서 봇/모듈을 만들 때 **‘에셋’ 버튼 옆 버튼**으로 그 봇에 원하는 에셋(NAI 이미지)을 자동으로 넣기. 원본은 SDStudio(Electron, sunho, MIT) — 통째 이식은 안 하고 NAI 생성·씬/프리셋·월드컵만 애드온 `sdstudio`로 새로 짓는 계획.
- **0단계 시험(커스텀 애드온 sdtest 0.1.2, 저장소에 넣지 않음) — RisuBard(PocketRisu 기반) 결과:**
  - `api.nativeFetch` → `image.novelai.net/ai/generate-image` POST: status 200, body=ReadableStream, 1.3MB zip을 약 2초에 받음. 웹리스의 ‘직전 응답 재사용’ 문제는 안 보임.
  - NAI zip은 **flags=8(데이터 기술자)** → 로컬 머리 크기 0. 크기는 EOCD→중앙 디렉터리에서 읽어야 함. 압축 해제는 `new Response(stream)`이 호스트에서 “Failed to fetch”로 깨짐 → DecompressionStream writer/reader 직접. (본 구현은 `src/vendor/fflate.js` unzipSync를 쓰면 됨.)
  - **IndexedDB 금지**(“access to the Indexed Database API is denied in this context”) → 이미지 보관은 `api.saveAsset`(630ms, `assets/<sha>.png`) + 경로만 저장, 후보 이미지는 메모리만. Cellar 있으면 Cellar 저장 검토.
  - `additionalAssets`에 `[name, path, "png"]` 추가 → `setCharacterToIndex` → 다시 읽어 보임, 실제 봇에 들어간 것 사용자 확인. `readImage(path)`는 응답 없이 멈춤(결과 줄 안 나옴) → 본 구현은 시간 제한 + 메모리 바이트로 미리보기.
  - `getRuntimeInfo()`가 `{}` — 호스트 구분 신호로 못 씀. `/user/data`의 tier 필드 경로는 틀림(본 구현은 `/user/subscription`).
  - 남은 확인: RisuAI 웹·PocketRisu 단독에서 같은 시험.
- **코어: 개발 탭 애드온 자리 `slot "dev.actions"`** — `ui/screens/dev.js` actions()의 ‘에셋’ 바로 뒤. 부품은 `(ctx, info)`, info = 모듈 `{ kind: "module", id }` / 봇 `{ kind: "character", id, index }`. `ui/ext.js` `render(kind, key, ctx, info)` 넷째 인자 추가(더하기만, 기존 슬롯 영향 없음). e2e `tests/e2e/run-dev-slot.mjs`(7). 애드온이 이 자리를 쓰려면 이 코어가 릴리스돼야 함(minCore 올리기) — 릴리스는 지시 대기.
- **(9시 반) 자리를 버튼 줄 아래로 옮김 + 애드온 `addons/sdstudio` ‘에셋 제작’ 첫 판** — 사용자: “불러오기·내보내기 밑에 길쭉한 에셋 제작 버튼”.
  - `dev.js` actions(): 슬롯 부품이 있으면 `#rb-dev-actions`(세로) = 버튼 줄 + 그 아래 부품들(폭 가득). 없으면 예전 줄 그대로.
  - 새 파일(애드온 전용, 코어 import 없음): `engine/sdstudio/nai.js`(buildGenerateBody v4.5·SIZES 세로/가로/정사각 Opus 무료 범위·readZipFirst(데이터 기술자 zip, fflate inflateSync)·assetSlotsOf·withAsset·uniqueAssetName) · `data/sdstudio.js`(토큰 `dusk.sdstudio.token`은 getLocalPluginStorage만·없으면 메모리, nativeFetch(signal 안 넘김)→fetch, 바디 어느 꼴이든, trackAi로 생성 중지, 401/402/429 문구, saveAsset 3번 시도) · `ui/screens/sdstudio.js`(창: 토큰(저장됨/바꾸기)·프롬프트·크기·1/2/4장·만들기·그림 고르기·봇은 추가 에셋/감정 이미지·이름·넣기 → 덧붙이기만, 봇 생성 중이면 막음, 모듈은 svc.run update assets). 창 상태는 `ctx.state.sdstudio["kind:id"]`.
  - 시험: `tests/sdstudio.test.js`(5), e2e `run-addon-sdstudio.mjs`(21, PC+390, 중지·틀린 토큰·Esc 포함, `SHOTS=dir`로 사진), `run-dev-slot` 위치 검사 갱신.
  - **아직 `addons/addons.src.json`에 안 넣음**(배포 목록) — minCore를 이 슬롯이 든 코어 버전으로 정해야 해서. 코어 릴리스·애드온 배포·버전은 사용자 지시 대기.
- **(9시 40분) 에셋 제작을 전체 화면으로(SDStudio 씬 갤러리 모양) — 봇만** — 사용자: “다른 창들처럼 플러그인 내 풀스크린, 사진(SDStudio)처럼. 가운데는 그 봇에 들어갈 캐릭터. 폴더는 한 줄에 여러 명, 복장 베리에이션·소속 정리, 겹칠 수 있게, 안에 캐릭터 카드와 생성 이미지.”
  - ‘겹친다’는 두 뜻 모두 지원: **폴더 안에 폴더**(parent) + **한 캐릭터를 여러 폴더에**(members는 참조). 폴더 지우면 하위 폴더도 지우고 캐릭터·그림은 남음.
  - 새 `engine/sdstudio/project.js`(emptyProject·normalizeProject(고리·유령 정리)·add/update/removeChar·add/update/move/removeFolder·setMember·foldersOf·view(맨 위=폴더 없는 캐릭터)·rowChars(하위 폴더까지)·pathOf·addImage(새 것 앞, 200장 상한)·removeImage·coverOf·composePrompt). 테스트 `tests/sdstudio-project.test.js`(6).
  - `data/sdstudio.js` loadProject/saveProject — pluginStorage `dusk.sdstudio.p.<chaId>`(서버형 호스트에서도 이어짐). 만든 그림은 **바로 saveAsset**으로 저장, 경로만 기록(다시 열면 ctx.assets(readImage)로 읽음). 봇에 넣을 땐 경로만 덧붙임(다시 저장 안 함). 목록에서 빼도 호스트 에셋 파일은 남음.
  - `ui/screens/sdstudio.js` openAssetStudio: `.rb-full`(에셋 관리와 같은 틀) — 머리(닫기·폴더·캐릭터 추가, 좁으면 아이콘만) / 왼쪽 `.side`(공통 프롬프트·고른 캐릭터 이름·프롬프트·폴더 칩(여러 개 켜기)·네거티브·크기·장 수·토큰·만들기) / 오른쪽(경로 칩 ‘전체 › …’ + 폴더 메뉴, 폴더 줄 = 카드 가로 한 줄, 캐릭터 카드 2:3 + 이름·장 수, 고른 캐릭터의 이미지, 고르면 아래 넣기 줄: 추가 에셋/감정 이미지·이름(비우면 캐릭터 이름)·대표 그림·목록에서 빼기). Esc = 고르기 풀기 → 닫기. 상태 `ctx.state.sdstudio[chaId]`(보던 폴더·캐릭터·장 수·자리).
  - 애드온: 모듈엔 버튼 안 그림(봇만). 예전 창(openAssetMaker) 대체.
  - e2e `run-addon-sdstudio.mjs` 29(PC 1280 + 390, 캔버스로 만든 진짜 PNG, 폴더 한 줄·안에 폴더·두 폴더·넣기·다시 열기·중지·Esc). `SHOTS=dir`로 화면 사진.
- 남은 일:
  - [ ] 애드온 목록 등록(addons.src.json, category "make"?) + minCore 결정 → 코어 릴리스 후 publish
  - [ ] 실기기(RisuBard)에서 확인 — 방금 만든 그림(blob URL)·다시 연 그림(readImage — 0단계 시험에서 응답이 늦거나 멈춤)이 보이는지
  - [ ] 다음 후보: 시드 고정·캐릭터 프롬프트(NAI char_captions)·감정별 한 번에 만들기·그림 크게 보기·이미지 월드컵·폴더로 캐릭터 끌어 넣기
  - [ ] 나머지 두 호스트 시험 결과 받기
  - [ ] 애드온 `addons/sdstudio` 1단계: 엔진 이식(`src/engine/sdstudio/` — nai 요청 본문·모델 목록·품질/UC 프리셋·시드, SDStudio jest 테스트 옮김), 전송 `data/sdstudio/`(nativeFetch→risuFetch, fflate unzip, 토큰은 getLocalPluginStorage)
  - [ ] 다음: 봇/모듈 정보로 프롬프트 초안(ai.run)·감정별 한 번에 만들기·SDStudio 프리셋/월드컵·i2i
  - [ ] CHANGELOG·안내서는 사용자에게 보이는 기능이 생길 때(슬롯만으로는 보이는 변화 없음)

## 최근 세션 (2026-11-11 20시 — v2.1.2 릴리스(main에 2.1.0 머지, 사용자 지시) / 이전 제목: 20시 — 태그 교정: 확장자 붙은 에셋 이름, 코어 수정·미릴리스)
- 제보: 정혜(에셋 이름이 `X.webp`) + 향하율 모듈에서 태그 교정 켜면 경자 이미지 안 나옴. 원인: buildAssetIndex가 이름의 확장자를 떼고 색인해 교정 결과에서 `.webp`가 빠짐. 고침: 뗀 이름으로 읽되 entry.name·byName은 실제 이름(src/engine/imgtagfix.js buildAssetIndex/indexOf). 테스트 tests/imgtagfix.test.js 끝.
- 참고: 그 전 “이미지 작게 나옴”(얼터네이트 헌터즈 V2 (2))은 사용자가 켠 다른 모듈 배경 CSS의 max-width:80px 탓으로 판명, Dusk 무관. modcompat 0.1.4 배포 완료.

## 최근 세션 (2026-11-11 18시 — modcompat 0.1.3: 감싼 태그 앞뒤 공백)
- 실기기 화면: 편집으로 넣은 테스트 태그가 작게 나옴 → 원인은 편집이라 봇 editoutput ‘에셋 커맨드 개행’(`\s*(<img=…>)\s*`→`\n\n$1\n\n`)이 안 돌아 태그들이 한 문단에 붙은 것(봇 이미지도 같이 작음, 패널이 없던 건 첫 메시지의 ※※ 표식을 지워서). 같은 일이 실제 생성에서도 감싼(soft/hard) 모듈 태그에 일어남 → `botPadding`: 같은 모양의 봇 에셋 태그를 봇 editoutput 사슬에 넣어(앞뒤 표식 \uE0F0/\uE0F1) 바뀐 앞뒤 공백을 감싼 태그에 그대로 붙임.

## 최근 세션 (2026-11-11 저녁 — 얼터네이트 헌터즈 V2 모드팩 지원, modcompat 0.1.2)
- 모드팩(.risum, 로어 792·정규식 15·에셋 4618·Lua 74KB) 분석: 자체 그리기 정규식(이름 목록 in, `{{raw::$1}}`)·화이트리스트·글노덮(@@position pt_GlobalNote) 있음 → 이미지는 기존 로직으로 keep/selfRender. 문제는 Lua에 `function onOutput`이 3번 정의돼 마지막(MD)만 살아, 앞의 700명 characterMap(나오면 "0")·MMH("1")가 안 돌아 NPC List [절약](`equal::{{getvar::이름}}::1`) 변수가 비어 있음.
- `engine/modcompatvars.js`: `luaSegments`(맨 바깥 `function X(`/`X = async(function(` 단위, 같은 이름은 마지막만 live) → 봇·모듈 Lua 제외 판단은 live 코드만 / `foundHints`(죽은 정의 포함, 그 정의의 `isFound and "X"` → 인물별 found) / `luaKeywords`(`{ id=…, keywords={…} }`) → managed 항목에 found·키워드. varUpdates는 항목 found가 있으면 그것 우선. 실제 모드팩+더 많은 헌터들: 관리 503명(모드팩 443명 found 0, 4명 found 1).

## 최근 세션 (2026-11-11 1시 — 모듈 탭 전환·채팅 없이 설정·그룹 지원, manage 0.1.2·modcompat 0.1.1 배포)
- 사용자: 모듈 탭 위에 크게 ‘모듈 / 모듈 병합’ 선택(애드온 둘만 수정) + 채팅 안 들어가도 설정 + 그룹 채팅도 되게.
- manage `addons/manage/index.js` `renderModulesTab`: 위에 segmented(📦 모듈 / 🧩 모듈 병합, `ctx.state.modView`), 아래 칸(`.rb-modsw-body`)에 모듈 목록은 `Object.create(ctx)`로 main만 바꿔 core `renderModules` 그대로 / 모듈 병합은 `ext.get("svc","modcompat").render(el)`, 없으면 받기 안내. 코어 변경 없음.
- modcompat: svc "modcompat" 등록(onCleanup으로 해제). `data/modcompat.js` `listBots`(core `loadCharacters`, 1분 캐시) · `diagnose({ci})`(채팅 없이 고른 봇, chi -1이면 채팅 모듈 없이) · 그룹 `groupSide`(멤버 카드의 에셋·customscript·globalLore·defaultVariables 합침, 그룹은 봇 Lua 없음) — 훅에서는 봇 목록을 기다리지 않고(wait:false) 뒤에서 읽은 뒤 ctx.at=-Infinity로 다시 만들게. 화면: ‘설정할 봇’ select(지금 연 채팅 표시, 마지막 고른 봇 `lastBot` 저장), 그룹·채팅 없이 보는 중 안내.
- 시험 39(그룹·채팅 없이 3개 추가), e2e run-modcompat(전환·그룹·애드온 없을 때 포함).

## 최근 세션 (2026-11-11 0시 — v2.1.0 릴리스 + 애드온 배포, 사용자 지시)
- 모드 매니저(risu-mod-manager, 노예였던것님, GPL-3.0) 스페셜 땡스: 도구 탭 THANKS(15개, run-work e2e 15로), README Special thanks, 안내서 addons.html 모듈 호환 절. 코드는 가져오지 않아 about PARTS·NOTICE에는 넣지 않음.
- CHANGELOG ‘다음 버전’을 v2.1.0(2026-11-11)으로 합침, main HandOff/README 작업 브랜치 표를 2.1.0으로(참고: 이 두 파일과 dusk_atelier.js는 00:18에 이 작업 폴더에서 이미 같은 내용으로 바뀌어 있었음 — 다른 세션으로 보임, 그대로 씀).
- main을 2.1.0으로 빨리감기 병합, `v2.1.0` 태그 → release.yml이 릴리스. 이어서 publish-addons(modcompat 0.1.0 새로 포함).

## 최근 세션 (2026-11-10 밤 3 — 모듈 호환 애드온 modcompat 0.1.0, 미배포)
- 사용자 목표: 폐쇄형 봇(이름 화이트리스트·{{assetlist}} 확인·이미지 정규식 없음 등)에 확장 모듈을 켜도 **모듈 에셋이 원본 봇 이미지처럼 나오고 완벽히 적용**. Lua는 어쩔 수 없음. 모드 매니저 zip은 참고만(파일 사전 병합이라 방식이 다름).
- 리스 소스 확인(업스트림 RisuAI): 플러그인 훅은 CBS·정규식보다 먼저(scripts.ts processScriptFull) / `{{raw::}}`·`{{img::}}`·`<img src="이름">`은 모듈 에셋도 찾음(parser.svelte.ts·ChatBody.svelte) / `{{assetlist}}`는 봇 에셋만(cbs.ts) / Lua 트리거는 모드별 엔진 하나에 코드가 다르면 새로 만들어 각자 실행 → 이름 충돌 없음, 대신 느려짐(scriptings.ts). RisuBard 저장소는 이 세션 접근 목록에 없어 업스트림으로 확인.
- 구조(봇을 가정하지 않음): `engine/modcompat.js` — 그리기 정규식(editdisplay·out에 에셋 CBS·$참조)의 in을 이 봇의 태그 모양으로 학습 + 기본 모양 → output 훅이 모듈 에셋 태그만 봇 editoutput 사슬을 흉내 내 지워지면 감쌈(WJ 한 글자 → 그래도 지워지면 b64 표식) → process 훅이 되돌림(봇 요청 정규식이 자기 태그처럼 처리) → display 훅이 되돌린 뒤 planRender: keep(봇 정규식이 그대로 그림) / inline(봇 out이 {{assetlist}}를 보거나 이름 규칙(.png 붙이기 등)이 안 맞으면 같은 out을 모듈 이름으로 대신 적용, `<img x-dusk-mc`로 재매치 막음) / 봇과 다른 모양이면 봇 모양으로 바꿔 다시 판단 / 최후 `{{img::이름}}`. 이름 오타는 같은 인물의 가까운 표정(default 우선)으로.
- `engine/modcompatprompt.js` — 요청 글에서 봇의 실제 태그 예시를 찾아 `{name}` 틀(없으면 정규식에서 합성), 인물·표정 묶기(groupSubjects: 여러 인물에 반복되는 꼬리=표정), 스스로 그리는 모듈은 제외, 최근 나온 인물 먼저, 3500자 상한. beforeRequest(model만)로 `[Dusk · module images]` 블록 하나.
- `data/modcompat.js` — 문맥 캐시(0.8초 안엔 호스트에 안 물음, 봇 카드 60초), 봇별 설정(on·guard·display·prompt·promptOff) `dusk.addon.data.modcompat.settings`, 진단(모듈별 처리·겹치는 정규식/로어북/Lua), ‘이 채팅의 지킴 표식 풀기’. 화면 `ui/screens/modcompat.js`(SDK addPage). 애드온 `addons/modcompat`(manage, hooks, minCore 2.1.0 — SDK addPage가 2.1.0부터). 코어 변경 없음(dusk_atelier.js 동일함, 공유 코어 모듈 0개).
- 시험: `tests/modcompat.test.js`(27, 고정 데이터 `tests/fixtures/modcompat.js` = 헌터물 화이트리스트형·대학 assetlist형·정규식 없는 봇 + 확장 모듈·자체 렌더 모듈 구조만 줄임), e2e `tests/e2e/run-modcompat.mjs`(24, PC·모바일, 훅 포함; app.entry에 opts.modcompat). 실제 업로드한 세 봇·두 모듈로도 스크래치 확인(한 응답 처리 1~3ms). 참고: 올려 준 헌터물 정규식의 화이트리스트(에셋 찐빠 수정6)는 JS에서 잘못된 정규식이라 원래 꺼져 있음.
- 확인: npm test 1375 pass / 1 fail(pot-port, 원래부터), build·check 동일함, build-addons --check 동일함, run-modcompat 24/24, run-smoke·run-addons-ui(46) 통과. 실기기·실제 모델 미확인.
- 이어서(11-11 0시, 사용자 "버그 싹 체크하며 끝까지", 감지 변수 기본=자동·못 읽으면 헌터 방식, 겹침은 진단만):
  - 인물 감지 변수 `engine/modcompatvars.js`: 모듈 로어북의 `{{getvar::이름}}` 중 모듈 인물(로어북 키·이름표·이미지 주제)이고 봇·모듈 Lua·봇 기본 변수·봇 로어북이 다루지 않는 것만(`managedNames`). 값 규칙은 채팅 scriptstate의 봇 인물 0/1과 최근 대화를 맞춰 읽음(`inferFoundValue`, 3개 이상·2배 차이일 때만), 못 읽으면 "0". **입력(onInput) 끝에만** `{{setvar::이름::값}}`(바뀐 것만) → runVar 패스 1이 프롬프트 빌드 전에 실행·소거. 응답 훅에 붙이지 않는 이유: 리스가 스트리밍 조각마다 editoutput 훅을 부르고 그 글을 그대로 그려 setvar가 글자로 보임(index.svelte.ts 1657). 막 보낸 입력이 runVar 전에 그려질 때를 위해 display 훅이 우리 setvar만 지움. 빈 입력엔 안 붙임. 설정 vars auto/found0/found1/off, varWindow 9.
  - 고친 버그: ① planRender가 태그를 남겨 두는 표시 정규식(감싸기 등)을 '지우는 것'으로 보고 대신 적용하던 것 → 지나침 ② inline 결과를 아무 표시 정규식이나 다시 잡으면 기본 그리기로 떨어지던 것 → 그리기 정규식만 검사 ③ 요청마다 문맥을 다시 만들던 것 → 3초 ④ 오래된 문맥 때 output/display 훅이 봇·모듈을 다시 읽느라 기다리던 것 → 같은 채팅이면 지금 것 쓰고 뒤에서 새로 읽음 ⑤ 태그 예시를 다른 모듈 글에서 먼저 집던 것 → 봇 에셋 예시 → 봇 그리기 모양 → 모듈 모양 순(청원대처럼 봇 그리기 정규식이 봇에 딸린 모듈 안에 있어도) ⑥ 합성 틀이 특정 이름만 받는 모듈 모양을 고르던 것 ⑦ 소스에 눈에 안 보이는 글자가 그대로 들어가 있던 것 → \u 이스케이프.
  - 확인한 리스 사실: `{{#each}}`는 JSON 배열·공백 있는 이름 가능(parser parseArray·lastIndexOf(' ')), afterRequest는 스트리밍이면 안 불림(request.ts 285), v3 addRisuScriptHandler는 'edit'+mode로 연결.
  - 시험 36개(감지 변수·스트리밍 표시·비동기 새로 읽기 포함), e2e run-modcompat 28.
- 남은 일: [ ] 세 호스트 실기기에서 input/output/display/process 훅 순서·성능(긴 채팅 열기) 확인 [ ] 코어 이미지 태그 자동 교정(imgtagfix)과 함께 켰을 때 실기기 확인(코드상 충돌 없음: 감싼 태그는 교정 대상이 아님) [ ] 감지 변수: 이어 쓰기·리롤(입력 없음) 땐 갱신 안 됨 — 필요하면 다음 단계 [ ] 모듈끼리 같은 정규식·로어북은 진단만(사용자 결정) [ ] 배포(publish-addons)는 사용자 지시 대기, 2.1.0 코어 릴리스 필요.

## 최근 세션 (2026-11-10 밤 2 — 애드온 상자 홈 이동·카테고리·커스텀 애드온)
- 홈 `ui/screens/addonsui.js` `addonBox`(hmain, 바로가기 아래). 설정 탭 `addonCard`는 '홈에서 보기' 안내만. 카테고리 `engine/addons.js` ADDON_CATS·categoryOf(목록 category → 없으면 id 표)·groupByCategory, addons.src.json에 category(코드 dist는 그대로).
- 커스텀 애드온: `data/addons.js` inspectCustom·importCustom·setCustomOn·removeCustom·exportCustom·bootCustom(공식 다음), 키 `dusk.addon.custom.index`/`dusk.addon.custom.code.<id>`, 실행 표 "custom:<id>".
- SDK `data/addonsdk.js`: 모든 애드온 ctx.dusk(ui·storage·ai.run(=runAI, 생성 중지)·addPage·toast·lib·ext), 끌 때 cleanup. 페이지 탭 키 `addon-<id>`/`addon-c-<id>`. **더하기만**(바꾸면 docs/addons/SKILL.md·engine/addonguide.js 함께).
- 만들기 창 `ui/screens/addonmaker.js`(요청 복사·여기서 만들기·안내서/빈 틀·붙여 넣기 불러오기, 위험 안내 확인). 기능 찾기 2항목, 홈 검색에서 홈 안으로 갈 때 검색 비움(app.go).
- 확인: npm test 1348 pass, build·check 동일함, build-addons --check 동일함, e2e run-addons-ui 46/46(PC·모바일), smoke·onboard 통과. 실기기·실제 모델로 '여기서 만들기' 미확인.
- 남은 일: [ ] 실기기에서 파일 불러오기(pickFiles)·blob import 확인(세 호스트) [ ] 코어 릴리스 필요(애드온만으로는 안 나감).

## 최근 세션 (2026-11-10 밤 — 로어북에 있는 인물만 위키에 새로, memory 0.2.6 애드온만 배포)
- 사용자: "로어북에 명시된 캐릭터가 아니면 위키에 안 떠야" → 기본 켜짐 + 애드온만 배포.
- 새 파일(애드온 전용, 코어 import 없음): `engine/castfilter.js`(loreCast·inCast·dropCreates, 순수) · `data/castlore.js`(createCastReader: 캐릭터 globalLore + 채팅 localLore + 켜진 모듈(전역·봇·채팅) lorebook + 봇 이름·desc·personality, ci:ti 60초 캐시, 기록 중 위키 봇(chaId)과 열린 봇이 다르면 null).
- 맞춤: 정규화(소문자·공백 제거·{{…}} 제거) 후 이름/별칭이 로어북 글(key·secondkey·comment·content)에 들어 있거나, 키워드(2자+)가 이름 안에 있으면 통과. 로어북 항목 0개 → 막지 않음.
- 적용: `recorder.recordTurn({cast})` — 새 인물만 거름(묻지도 않음, `rec.skipped`·summarize.skipped). `memoryturn.writerCall` — 예전 리수폿 Writer 응답(JSON)도 `dropCreates`로 새 인물 create와 그 ref를 가리키는 entries·metric/people ops·issues 제거(`lastSkipped`). 설정 `settings.loreOnly`(기본 undefined=켜짐), 캐시 열쇠에 포함. UI: 고급 → 분석 스위치 + 최근 기록 결과에 ‘로어북에 없어 새로 만들지 않음’.
- 안 막는 길: Dusk 자체 ‘지난 대화 분석’(코어 memoryprompt) — 다음 코어 때 검토. 기능 찾기 목록(코어 featurefind)에 항목 미추가.
- 이어서(20시): **‘로어북에 없는 인물 지우기’**(memory 0.2.7, 사용자 "올려" 후 publish 완료). `castfilter.strangers(docs, cast, isUser)` · `castlore.castOfCard/modulesOf`(createCastReader도 이걸 씀). UI `ui/screens/memory/wikiview.js` 인물 문서 머리 줄 버튼(위키 있음·편집 가능일 때) → 누를 때 getCharacterFromIndex(env.bot.index)+env.chatItem 채팅으로 판단 → 체크 목록(기본 전부 체크) → `removePerson`(고정핀 있으면 건너뜀·안내) + 같은 인물 `folder.people[k]`(keyOfDoc) 삭제. 로어북 빈 봇은 토스트로 안내. e2e `tests/e2e/run-wiki-strangers.mjs`(12, PC·모바일; app.entry에 `window.__testLib` 추가). npm test 1335, run-wiki-recorder 60/60.
- 확인: npm test 1334 pass/0 fail, build·check 동일함(v2.1.0, 코어 변경 없음), build-addons --check 동일함, 공유 모듈 56개 export가 2.0.7(79a0578)에 모두 있음, e2e run-recorder-ui 12/12. 실기기 미확인.

## 최근 세션 (2026-11-10 저녁 — 2.1.0: 페르소나 빌더 SOP 3단계 + 페르소나 공방 기능)
- 사용자 요청: AI로 페르소나 만들기를 사용자 SOP 시트(첨부 txt) 기준으로 바꾸고, 지침을 초안(시트 머리글)·검토 보고서(OOC 감사)·최종(OOC 다시 쓰기) 3개로. 페르소나 공방(canister2668/Risu-persona-forge 1.0.0)에만 있는 기능은 가져오기.
- **새 파일 `src/data/personasop.js`(애드온 전용, 코어가 import하지 않음 → 코어 2.0.7에서도 aibuild 켜짐, 공유 export 12개 모듈 main 대조 확인)**: SOP_TEMPLATE(75칸, [한글] 이름), SOP_DRAFT/REVIEW/FINAL(사용자 문구 그대로), `stepPrompt`(프리셋 `sopDraft/sopReview/sopFinal`, 비면 기본), `ensureSop`(sop 양식 추가, 처음 한 번 `pb.sopV1` — 쓰던 값 없으면 sop 선택), `readSheet`(들여 쓴 하위 목록을 ` | `로 접어 코어 readValues), `buildStepPrompt`(draft·fill·edit 모두 1단계 지침 기준), `buildReviewPrompt`/`buildFinalPrompt`(사용자 OOC 흐름 그대로: 요청→시트(assistant)→검토 OOC→보고서(assistant)→최종 OOC+고른 항목+메모), `parseReport`(## 분류·**분류:**·줄 안 분류·번호·하위 목록), NAI 태그(`naiTagPrompt`/`cleanTags`), `estimateTokens`, `lineDiff`, 공유 코드 `DPA2`(단계 지침 포함, DPA1·DPB1은 코어 readCode).
- 화면 `ui/screens/personabuilder.js`: 단계 버튼 ‘1 초안 쓰기 › 2 검토 보고서 › 3 최종 다듬기’, 검토 패널(분류별 체크·모두 적용/해제·원문/번역 접기·메모·‘고른 항목으로 최종 다듬기’, 시트 바뀌면 경고), 최종 적용 = 켜진 섹션 칸 전부 교체(30% 미만으로 줄면 확인), ‘바뀐 점 보기’(diff 모달), 미리보기 토큰 추정, NAI 캐릭터 태그 접기, 백업 ‘지금 내용과 비교’, ··· 안 ‘빈 칸만 채우기’·‘전부 비우기’, AI 프리셋 편집 ‘단계별 지침’(기본값으로). sop 양식 ‘처음 상태로’ 처리. draft에 `review`·`naiTags` 저장.
- 가져오지 않은 공방 기능: 기본 이미지 템플릿 80장(남의 그림·저장소 호스팅), 보관함 판 관리·파일 백업, 봇 기본 페르소나·설명 주입 자동 갱신(페르소나 연결과 겹침 — 사용자 확인 필요), 업데이트 서버.
- aibuild 애드온 0.1.1 → 0.1.2(build-addons). 저녁에 권한을 받아 push·publish-addons 함.
- 확인: npm test 1318 pass / 1 fail(pot-port, 원래부터), build·check 동일함(코어 변경 없음), build-addons --check 동일함, e2e `run-persona-sop.mjs` 36(PC 1280·모바일 390), `run-addon-aibuild.mjs`·`run-smoke.mjs` 통과. 실제 모델·실기기 미확인.
- 이어서(같은 날 18시~): 사용자가 권한을 주고 **공방 UI를 우리 식으로 쓰라**고 함 + 크레딧 = 페르소나 공방·SOP Lite. 화면 재구성: `.rb-pb-cols`(PC 2단, 오른쪽 `.rb-pb-sidec` sticky) — 기본 정보 카드(`.rb-pb-idc`, 이름·편집할 페르소나·양식·상태 배지·백업 보기) → ‘설명으로 AI 전체 생성’ 접는 카드(`.rb-pb-fcard`, 안은 예전 AI 상자) → ‘페르소나 만들기’ 머리 → 섹션 번호 탭(`.rb-pb-tabs`, ✓=채움, 마지막 미리보기·＋폴더, 모바일 가로 스크롤) → 한 섹션 카드 + 요청 막대(`.rb-pb-gen`: 요청대로 고치기=edit+요청, 이 섹션 새로 쓰기) + 이전/다음 → 아래 sticky 저장 막대(`.rb-pb-foot`, AI 대화 버튼을 떠 있는 버튼 대신 여기로). 오른쪽 시트 미리보기 카드(`.rb-pb-sheetc`)는 미리보기 탭에서 숨김. 지금 탭은 `pb.uiStep`. 공방의 칩 템플릿·생성 길이·보관함·원본·채팅 적용·이미지는 우리에게 없는 기능이라 뺌.
- 크레딧: 도구 탭 THANKS(14개, run-work e2e 14로), about PARTS, README Special thanks, 빌더 화면 아래 줄.
- 이어서(19시~): 공방의 **봇 기본 페르소나**·**파일 백업** 추가(aibuild 0.1.3, `hooks: true`). `src/data/personabotdef.js`(저장 키 `dusk.personaBotDefaults` = {chaId:{pid,bot}}; `createBotDefaults(api)` — 정해 둔 봇이 있을 때만 beforeRequest 훅, type model만, chat.bindedPersona 있으면 안 넣음, pid가 전역 선택 페르소나면 안 넣음, 설명은 요청마다 getDatabase personas에서 읽음=자동 갱신, 봇 정보는 ci 바뀔 때만 getCharacterFromIndex; MARK 블록을 첫 memo 메시지 앞에). 애드온 index.js가 만들어 svc.botDefaults로 노출, deactivate에서 훅 제거. `src/data/personafile.js`(형식 `dusk.personabuilder.backup` v1: personas·images(b64)·templates·ais·backups·botDefaults; `planImport` 같으면 건너뜀/같은 id 다른 내용은 '(가져옴)' 사본·봇 기본 pid도 사본 id로; builtin 양식 충돌은 사본; draft는 안 건드림). 화면: 오른쪽 ‘현재 채팅’ 카드(`.rb-pb-cs`), 기본 정보 카드 ‘백업 ▾’ 메뉴(덮어쓰기 전 백업 보기·파일로 백업·파일에서 가져오기). 공방의 ‘채팅별 설명 주입’은 넣지 않음(요청 없음).
- 이어서(19시 40분~): 사용자가 SOP 원문 txt를 다시 주며 "기본 규칙은 이거, 맞춰 정리, 버튼도 이 내용 중심". → `SOP_RAW`(원문 글자 그대로, tests/fixtures/sop-sheet.txt와 같음)에서 `SOP_DRAFT`(Instruction~첫 ###)·`SOP_TEMPLATE`(### 섹션 [SOP_KO]·* 항목 [SOP_KO]: 원문 힌트)를 만든다. 섹션 이름 원문대로 'Optional: Key Relationship'·'Optional Module: Sexuality'. `ensureSop` sopV2: 내장 SOP 양식이 예전 글(해시 75873812)이면 새 글로, 이름 'SOP 기본 규칙', 맨 앞, 예전 default는 '예전 기본 양식', draft values·off·ko의 섹션 이름 옮김. `SOP_RULES`(fill·mechanize·scene·omit = 1단계 지침 문단 그대로) + `dropPlaceholders`. 화면: 섹션 요청 막대·AI 카드에 규칙 칩(`.rb-pb-rules`), '규칙 원문' 창, ··· 의 '빈 칸만 채우기'는 '빠짐없이 채우기' 칩으로 대체. aibuild 0.1.4.
- 이어서(20시~): **AI 생성 중지 버튼(코어)** — `engine/aistop.js`(활성 호출 세기·`stopAll`·`trackedRunLLM`·중지 뒤 2초 재호출 막기), `engine/runai.js`가 모든 호출을 `trackAi`로 감쌈, `main.js`가 `wrapped.runLLMModel`을 감쌈(리수폿·Erosync·봇빌더 직접 호출도 잡힘), `ui/aistopbtn.js`(0.4초 뒤 표시, Dusk 창 열림=창 안 fixed 오른쪽 아래 `.rb-ai-stop`, 닫힘=리스 화면 mainDom 버튼 `x-dusk-ai-stop`, 1.5초마다 자리 확인). 상시 규칙은 HandOff/README 6절. **코어 변경이라 2.1.0 코어 릴리스 때 사용자에게 감.** 테스트 tests/aistop.test.js, e2e run-persona-sop 끝.
- 남은 일: [ ] 실제 모델로 초안·보고서 형식(분류 머리글) 확인 [ ] 봇 기본 페르소나·생성 중지(리스 화면 쪽) 세 호스트 실기기 확인 [ ] 중지 뒤 각 기능의 실패 알림이 과하지 않은지(isStopError로 거르기) 기능별 점검

## 최근 세션 (2026-11-10 오후 — 3.0.8: 기능 접근성·채팅 속도·Erosync 인물 고르기·자동 기록 잠김)
- 사용자 제보: "켠 것처럼 보이는데 안 돈다"(월경·임신 기록은 고급 모드 안 ‘관계만 기록할 때 인지·정체 인식’이 ‘켬’이어야 동작) + 기능이 어디 있는지 못 찾음 + 채팅 느려짐 + Erosync 인물 선택 분석 + 장기기억 꼬이면 번호를 손으로 고쳐야 갱신됨.
- **설정 선행 조건 자동 맞춤**: `engine/settingdeps.js`(DEPS 표: cycle→sexualDesireEnabled, cycle+relOnly→relationshipPerceptionMode "on"; `healDeps`·`depState`·`lockedBy`). 쓰는 곳: `ui/screens/memory/flowsettings.js`(모든 저장에 healDeps + 토스트 ‘필요한 설정을 함께 켰어요’, 성인 항목 아래 `cycleNote` 동작 중/아직 동작하지 않아요+‘함께 켜기’), `advanced.js`(인지·정체 segmented 잠김 안내 `#rb-mem-perc-lock`), `data/memoryturn.js` apply에서 healDeps(화면 안 거친 예전 설정도 시작 때 맞춤). 새 선행 조건은 DEPS에 한 줄.
- **서사관계 전용 모드 강제 1회만**: memoryturn이 시작마다 `forceRelationshipOnlyMode()` 하던 것을 `idx.pot.relOnlyDefaultV1`로 처음 한 번만(고급에서 끈 값이 새로고침마다 되돌아가던 문제).
- **기능 찾기**(코어): `engine/featurefind.js`(FEATURES 표: 이름·다른 말·위치·tab/sub/mem/find/adv/addon, `findFeatures`) + `ui/screens/featurefind.js`(홈 검색창 `SEARCH.home`, 결과 목록 → `openFeature`: ctx.state.mem 세팅 후 go, 제목 글 찾아 스크롤·`.rb-found` 강조, 고급 전용이면 안내) · `home.js`가 검색어 있으면 대신 그림. 화면 제목이 바뀌면 FEATURES의 find·path도 고칠 것(tests/featurefind.test.js).
- **Erosync 인물 골라서 분석**: 본체 `src/erosync/erosync.js`에 `duskLoreList`/`duskLoreSelect`(원본 ‘인물 로어북 분석’ selectedLore 흐름 재사용, profiles.lore·start("lore", ids)) → `data/erosync.js` op "lore"(예전 본체면 이유 반환) → `ui/screens/memory/erosyncpick.js`(체크 목록 창, 검색·모두/해제·‘분석됨’) → `erosyncpage.js` 버튼. 메모리 애드온(화면)과 Erosync 애드온(본체) 양쪽 배포 필요.
- **리수폿 자동 기록 ‘정리된 범위’ 영구 잠김**(= "번호 손으로 고쳐야" 제보로 판단): 채팅이 짧아져(삭제·되감기) 새 턴 messageIndex ≤ `automation.prunedThrough`면 모든 새 턴이 '이전 자동 기록이 정리된 범위'. `tools/pot-patches.json` 패치 3개: wiki-retention `automaticRecordExpired`에 `latestAssistantIndex` 옵션(꼬리=지금 채팅 마지막 AI 응답이면 막지 않음) + `latestAssistantIndex(chat)` export, auto-wiki 호출부에 전달. 시험 `tests/wiki-retention-tail.test.js`. 재생성: `git fetch --depth 1 origin ref/risupot` 후 `node tools/pot-split.mjs`.
- **채팅 속도**: `engine/lorelog.js` `squashedOf`(글→눌린 열쇠 8개 메모, export 안 함 — 애드온이 코어 export 이름을 검사해 2.0.7에서 안 켜질까 봐), headKey/tailKey/matchRecord가 공유 → 조각마다 4~5번·메시지마다 3번 걷던 것 1번. `data/memoryrunner.js` schedule이 조각마다 `store.getIndex()`(인덱스 전체 파싱) 하던 것 3초 캐시. 실기기 체감은 미측정. 큰 지연(응답 시작 전 Router·Director 호출)은 설계상 ‘빠르게’ 모드로만 줄어듦 — 안 바꿈.
- 배포: memory 0.2.5·erosync 0.1.2 build → `publish-addons`(아래 결과 참고). 코어(기능 찾기·lorelog 메모)는 릴리스 안 함(사용자 지시 대기). 공유 모듈 56개가 2.0.7에 모두 있고 새 export 요구 없음(스크립트로 확인).
- 확인: npm test 1304 pass / 1 fail(`tests/pot-port.test.js` — ref/risupot 받으면 원래부터 실패, customPromptPlain 원본 없음) / 9 skip, build·check 동일함, build-addons --check 동일함, run-smoke 통과. 안내서 memory.html(설정 자동 맞춤·정리된 범위·인물 골라서 분석)·start.html(기능 찾기) 수정. 실기기(RisuAI·RisuBard·PocketRisu) 미확인.
- 남은 일: [ ] 실기기에서 ‘함께 켜기’·기능 찾기·인물 골라서 분석 확인. [ ] 느려짐 원인을 실제 측정(어느 훅이 얼마나 걸리는지) — 필요하면 `tests/e2e`에 측정 스크립트. [ ] 다른 "켰는데 안 도는" 조합이 더 있으면 DEPS에 추가(제보 수집).

## 최근 세션 (2026-11-10 — 3.0.8: 리수폿/장기기억 자동 기록 실패율 급증)
- 증상(사용자): 2.0.0 이후 실패가 30회 중 2~4 → 3회 중 1~2. 추론 20k~30k 토큰을 쓰고도 기억이 안 생김(검열 아님).
- 원인: `data/pot/llm-client.js` callWriterModel은 모든 호출(Claude·OpenAI호환·리스 보조모델)에 시스템 "Return one JSON object only"를 붙이고, DeepSeek 생각 끔이면 response_format json_object까지 강제. 2.0.0 기록기(`engine/recorder.js`)는 'LINES ONLY'를 요구 → ① 지시 충돌로 추론 과다·빈 응답 ② JSON으로 낸 '변화 없음'(`{"lines":[]}`)을 형식 오류로 보고 인물마다 3번씩 재질문 ③ 빈 응답은 반환이 아니라 예외(empty-model-response)라 ask()의 재시도를 건너뛰고 1단계 한 번 빈 답에 기록 전체 실패 → 리수폿이 실패 처리, 대신 길 없음.
- 수정: `recorder.js` `recorderText`(맨 끝에 `RECORDER_OUTPUT` — 출력은 JSON {"lines":[…]}, 없으면 {"lines":[]})를 기록기·정리 노트 방향 호출에 사용(`memoryturn.js`). `ask()`가 empty-model-response를 빈 답으로 받아 다시 묻고, 인물 단계는 최대 2번(`tries`). `memorylines.isNoneReply`가 `{"lines":[]}`·`["none"]`·`[]`도 '변화 없음'으로. `attemptDuskRecord`: 기록기가 끝내 실패하면 null → 예전 리수폿 Writer 한 번 호출로 대신(취소 model-aborted는 그대로 던짐), `lastRecord.fallback="risupot"`. "Director Dusk" 응답은 cleanJsonReply 거치지 않음.
- 시험: `tests/recorder-json-transport.test.js`(12). npm test 1287 pass/9 skip/0 fail, build·check 동일함, build-addons --check 동일함.
- 2차(같은 날, 사용자 "약한 모델~강한 모델 전체 검토"): 장기기억·리수폿·Erosync 호출 구조 전수 검토 후 추가 수정.
  - 같은 실패 반복: auto-wiki 자동 재시도(json-contract·target-ref 2회)와 토스트 '다시 시도'가 `recDone` 캐시의 같은 envelope을 다시 받아 결정적으로 재실패 → `memoryturn.js` auto.subscribe에서 failed면 그 열쇠를 `potNext`에 넣어 다음 시도는 예전 리수폿 Writer로, 토스트 재시도는 recDone·recCache 비움.
  - '수치 상태가 비어 있는 인물' 토스트 반복: `buildEnvelope`이 like 줄이 있을 때만 affinity.score init → like 없어도 init(0). `judgeAutoResult({names})`는 이번에 기록한 인물만 봄(`summarize().names`).
  - 내 API 경로(`modelcfg.toPrompt`): 'LINES ONLY' 프롬프트(분석 1·2단계, 게이지)에 `LINES_AS_JSON` 덧붙임. `memoryprompt.askLines`도 empty-model-response를 빈 답으로 받아 다시 물음. 기록기는 빈 응답 뒤 maxTokens를 넓혀(2배, 16k~32k) 보냄.
  - 검토만 하고 안 고친 것: ① 대신 길인 리수폿 Writer는 여전히 11만 자 지침(약한 모델은 여기서도 실패 가능) ② 2단계 지침은 전체 기능 켜면 줄 종류 20여 개·3.4천 자 — 약한 모델은 '가벼운 모델' 토글(light, 1.6천 자) 권장, 자동 판별 없음 ③ 응답당 호출 수 = 1 + 인물 수(최대 6) + 방향 1 + 고르기 1 — 추론 모델은 기록 단계 추론 강도를 낮추길 권장 ④ Erosync는 격리 이식(수정 금지): 자체 JSON 복구 1회 있음, 재시도 횟수 기본 0 ⑤ 인물 도구(수치 AI·직접 지시·새로고침)는 리수폿 JSON 프롬프트 그대로 + cleanJsonReply.
- 3차(가벼운 지침 자동 전환, 사용자 승인): `recorder.recordTurn`·`memoryprompt.analyzeLines` — 2단계가 형식 오류(code recorder-format / e.raw)로 끝나면 그 인물을 light 지침으로 다시 묻고 그 응답의 남은 인물도 light. 기록기는 `auto`(memoryturn의 `autoLight`, 메모리 상태·저장 안 함): 연속 2응답 전환 → 다음 10응답 처음부터 light → 끝나면 전체 지침 재시험(streak 1). 연결 오류·취소는 전환하지 않음. `summarize().lightAuto` → 설정 '최근 기록 결과'에 표시(settings.js recordBox). 시험 3개 추가. 안내서 guide는 미수정.
- 배포(11-10, 사용자 "코어는 배포하지 말고 애드온만"): **memory 애드온 0.2.4만 publish**(minCore 2.0.0, 코어 2.0.7 그대로·태그 없음·main 안 건드림). 애드온은 코어 공유 모듈의 export 이름을 전부 검사해 없으면 안 켜지므로 modelcfg `LINES_AS_JSON`은 export하지 않음(recorder.js에 같은 글 `RECORDER_OUTPUT`, JSON 꼴 '변화 없음'은 recorder.js 자체 `isNoneReply`). 확인: 애드온이 쓰는 공유 모듈 56개의 export가 2.0.7(79a0578)에 모두 있음.
  - 애드온으로 나간 것: 리수폿 기록기 경로 전부(JSON 형식 맞춤·빈 답 다시 묻기·호출 상한·리수폿 대신 길·실패 캐시 재사용 막기·호감도 init·알림 판단·가벼운 지침 자동 전환·설정 표시).
  - **코어에만 있어 아직 안 나간 것**(다음 코어 릴리스 때): `memorylines.isNoneReply` JSON 꼴, `memoryprompt.askLines` 빈 답 다시 묻기·Dusk 분석 가벼운 지침 전환, `modelcfg.toPrompt` 줄 지침 JSON 맞춤(내 API로 돌리는 Dusk 자체 분석·게이지). CHANGELOG '다음 버전'에 적어 둠.
- 남은 일: [ ] 실기기(실제 추론 모델)로 실패율 확인 — 개선 단정 금지. [ ] UI freeze(‘리수폿 설정 열기’ 빠른 조작) 미진행. [ ] main HandOff/README.md 작업 브랜치 표를 3.0.8로 고칠지 사용자 확인.

## 최근 세션 (2026-11-09 — v2.0.7 버전 정리)
- v2.0.7: `package.json` 버전 및 CHANGELOG 정식 항목으로 정리. 포함 버그 수정은 장기기억/관계도 게이지 fallback(원문 유지) 1건.
- 버그 2번의 미검증 초안은 main에 포함하지 않음. 계속 `feat/2.0.7`에서 별도 분석.
- 빌드 결과물 `dusk_atelier.js` 재생성 및 `npm test`/`npm run build`/`npm run check` 검증은 로컬 저장소 필요.

## 최근 세션 (2026-11-09 — feat/2.0.7 시작: 장기기억/관계도 버그 3건 조사·수정)
- 완료(1): `src/main.js` 로어북 로그의 `above` fallback을 `?? ""`에서 `?? t`로 수정. 장기기억 게이지/서비스가 없거나 결과를 반환하지 않을 때 원문 메시지를 유지해요. CHANGELOG에 기록.
- 미진행(2): 리수폿/장기기억 기록 방식 변경 후 자동 기록 실패율 상승(기존 30회 중 2~4회 → 최근 3회 중 1~2회). 실패 분류·로그/호출 흐름과 재시도/중복 방지 확인, 기존 기록 방식 비교.
- 미진행(3): 장기기억 → 기억 방식 → 고급 → 세부 설정 → ‘리수폿 설정 열기’에서 빠른 조작 시 UI freeze. 탭 전환·렌더 경쟁/동시 호스트 호출 확인. 수정 전 재현 테스트 작성.
- 작업 원칙: 실패율은 실제 모델·호스트별 실기기 결과가 없으면 개선 확인으로 단정하지 않는다. RisuAI·RisuBard·PocketRisu 호환 확인.

## 최근 세션 (2026-11-07 — 새 챗은 여기부터, 아래 로드맵도 함께)
- (11-08) 웹리스: nativeFetch/risuFetch가 주소와 무관하게 같은 응답(직전 것)을 줌(시험 플러그인 dusk_fetch_test.js로 확인). 해결: publish-addons가 dist/<id>.<sha12>.mjs(export default 문자열)와 addons.json.mjs를 jsDelivr용으로 함께 올리고, src/data/addons.js가 확인값 불일치/목록 이상 시 import()로 받아 같은 sha256 확인(moduleUrls·importModuleText). 지난 .mjs는 남겨 둠. 실기기 확인 전. 애드온 브랜치는 '배포해' 때 새 형식으로 다시 올려야 함.
- (11-08) 애드온 '파일 확인값이 목록과 달라요': 발행된 addons 브랜치는 sha 전부 일치 확인 → 원인은 raw 캐시가 목록/파일을 서로 다른 시점으로 줌. src/data/addons.js install()이 확인값 오류면 loadManifest(true)(커밋 고정)로 한 번 재시도. 본체 수정이라 릴리스 필요(미실시, 지시 대기).
- **v2.0.0 릴리스(11-08 20시, 사용자 지시)**: 안내서에 guide/addons.html·guide/stealth.html 새로, 메뉴(site.js NAV·widgets.js PAGES)에 애드온·스텔스·프로바이더·위젯 홈, 장기 기억 ‘기록 방식’ 절, 위젯 홈 자동 열기·프로바이더 한계 갱신, FAQ 2개. 모든 애드온 minCore 2.0.0. CHANGELOG ‘다음 버전’을 v2.0.0(2026-11-08)으로 합침. main은 11-06 롤백(0b410b7)을 되돌린 뒤 feat/2.0.0 병합, `v2.0.0` 태그. 아카 글 docs/arca/v2.0.0.html.
- 작업 브랜치 `feat/2.0.0`(예전 `feat/stealth`를 빨리감기로 합침, stealth 브랜치는 남아 있음). main은 v1.9.2 그대로. 작업 전 `HandOff/QUALITY.md`(검토 지침·박스 여백·호스트 제약) 필독.
- **장기기억 프롬프트·기록 개편(11-08, 사용자 요청 "모델 상관없이 잘 정리")**: 원인 ① 리수폿 Writer 지침이 빈 위키에서도 ~11.7만 자(규칙 20여 묶음 같은 무게)+복잡한 JSON → 누락·우선순위 흐림 ② 기본 프롬프트 '뒤'(장면 작성 점검표)가 memory·router·director·writer 단계 맨 끝에 붙음 ③ 사망 등 상태가 일반 기록과 섞여 주입에 우선순위 없음 ④ 합친 기록 경로에선 게이지를 아예 안 물음(gx=null).
  - `engine/recorder.js`(새): `parseWriterRun`(리수폿 프롬프트의 REFERENCE DATA·Text Control Manifest JSON만 꺼냄) → `recordTurn`(1단계 LINES_STAGE1 + 인물별 linesStage2(wiki:true), 같은 응답 1단계는 캐시) → `buildEnvelope`(리수폿 envelope: relationship·current_appraisal·appraisal·identity·speech·behavior·knowledge·perception.secret·npc_emotion, affinity.score init/delta(인용은 `exactQuote`로 원문 구간), 새 인물 people_ops init) + `buildDusk`(Dusk 분석 객체 → stash). 실제 executeWriterBatches 검증 통과(tests/recorder.test.js). register·suspicion·rhythm·taste_band 등은 기록기가 안 씀(기존 값 유지).
  - 연결: `data/memoryturn.js` writerCall에서 label "Writer batch"면 `recordWithDusk`(settings.recorder!=="pot", 월경 표식 있으면·해석 실패면 예전 길). 사용자 writer front/back 프롬프트는 앞뒤로. `flow.lastRecord()`.
  - `memorylines.js` 지침 전면 개편(목적→줄 종류 우선순위→짧은 규칙, `state|`·`close|`·`new|` 추가, JSON만 내는 모델용 `{"lines":[…]}` 받기, 성+이름 부분 일치). 상태 줄은 본문 인용 필수 → 인물 기록 attr status.
  - 주입(`memoryinject.js`): `stateLines`/'Current facts' 섹션(관련도 무관, 사라진 상태 먼저), 이름 옆 [상태], 제목 줄 토큰도 상한에 셈. `memorytrust.currentState/isGoneState`, knownPeople에 state.
  - 게이지: `memoryrunner` 분석 뒤 게이지 차례면 `gaugeMessages`/`parseGaugeLines` 따로 호출(합친 경로 포함). analyzeStaged는 게이지 때문에 JSON으로 바꾸지 않음.
  - 기본 프롬프트 '뒤': 새로 추가 안 함 + 손대지 않은 기존 것 끔(`idx.pot.defaultBackOffV2`).
  - 리수폿 단계 응답 `engine/jsonreply.js cleanJsonReply`(stageCall에서, 기록기 줄 응답 제외) — 인물 도구 "완성된 JSON을 읽지 못했습니다" 줄이기(사용자 제보, Erosync 자체 파서는 이미 관대함).
  - UI: 기억 설정 → 고급 → 분석 '기록 방식'(dusk/pot)·'최근 기록 결과'. e2e `run-recorder-ui.mjs`(12). memory 애드온 0.2.0. 코어 모듈(memorylines·memoryprompt·memoryinject·memorytrust·memorystore)도 바뀌어 **dusk_atelier.js도 새로 받아야 함**.
  - 2차(11-08 저녁, 사용자 "남은 부분도 다, 모든 값 안정적으로"): 기록기 `DEEP_SLOTS`/`deepMenu`(affinity.intent·stance·bind·private·approach·surface_actual, register.*, openness.context → `deep|열쇠|글`, `suspect|`·`react|`·`clue|`·`taste|`·`lewd|` → suspicion.case/response/clue·suspicion.score·taste_band derive·openness.score). 모든 기능 켠 상태로 실제 검증 통과(tests/recorder.test.js).
  - 정리 노트: `engine/director.js`(parseDirectorRun → `factSheet` 저장값 그대로 + `directionMessages` 짧은 방향 1번 → `directorEnvelope`). memoryturn `main.llmCall` 래퍼(label "Director pass*", recorder!=="pot"). pass 1에서 바로 final(검색 단계 없음). directorRole facts면 방향 호출 없음.
  - 다시 요청 재사용: `engine/retrycache.js` routerKey(플레이어 말+최근 대화+문서 이름)·swapRequestRef, 방향 캐시 directionKey, 기록 결과 recDone. hooks.chatListener에서 리수폿 director 캐시 비우기 제거. `flow.retryHits()`.
  - UI 버그: people.js personDetail에서 m.grades/search 없으면 오류(관계도·나에 대한 기억에서 들어올 때) → 기본값. wikiview가 personKey를 무시하던 것 → 그 인물 선택 후 비움. 위키 탭 nowrap+가로 스크롤. e2e `run-wiki-recorder.mjs`(고급·간단 × PC·모바일 60, 고정 데이터 tests/e2e/fixtures-recorder-wiki.json = /home 스크립트로 기록기 생성).
  - 남은 것: 실제 모델(아르곤·딥시크 등)로 품질 확인 못 함, 기존 tests/pot-port.test.js 실패는 원래부터(customPromptPlain 원본 없음).
- **코어: 훅 애드온 즉시 적용(11-08 19시, 사용자 요청)**: `src/data/addonscope.js` — 로더가 애드온마다 api 사본(scopeApi)을 넘겨 add/removeRisuReplacer·ScriptHandler·ChatListener를 기록, stop 때 남은 것 모두 제거. addProvider는 `createProviderRelay`로 이름당 호스트 1회 등록 후 처리기만 교체(꺼지면 "꺼져 있어요" 오류). install은 `applyNow ?? true`(pendingRestart 경로는 applyNow:false일 때만), 업데이트한 애드온을 requires로 쓰는 켜진 애드온도 stop→start. api를 열쇠로 쓰는 WeakMap(store.js 잠금·modelhub)은 `Symbol.for("dusk.baseApi")`로 원본 기준. 단위 tests/addons.test.js. 코어 변경이라 dusk_atelier.js 새로 받아야 함. 실기기 미확인(특히 장기기억 훅 갈아 끼우기 중 요청).
- **스텔스 0.3.46(11-08 19시)**: 사용자 "시작부터 위젯 홈 안 뜸·사이드바 크기 맞춤 안 나옴" → 원인: stealth-shell widgetHomeOn이 저장값 "on"(widgethome.js 형식)을 못 읽어 항상 꺼짐 → 홈에서도 셸·표식을 그려 위젯 홈 자동 감지를 가림. `isWidgetHomeOnValue`로 고침(시험 추가). 실기기 미확인. 주의: ‘홈 화면도 바꾸기’를 켜면 홈 CSS가 바뀌어 위젯 홈과 부딪힐 수 있음.
- **스텔스 0.3.45(11-08 저녁)**: 화면 개편 — 켜기 토글(toggleRow, 끄면 확인 없이 disable), 켜진 상태에서 카드 누르면 바로 enableStealth, 적용 버튼 없음, 문구 칸 change 시 켜진 모양이면 refresh. ‘원래 테마로 되돌리기’(확인창)는 밝기 segmented 위(켜졌을 때만). `details[data-fold=detail]`(이미지 접기·아바타·사이드바 숨김·아이콘·문구), `[data-fold=diag]`(최소 모드·진단·복사, 진단 누르면 자동 열림), 열림 상태는 모듈 변수 openFolds. 새 설정 `changeHome`(기본 false=offHome 적용, true면 홈도 바꿈). hello 애드온은 addons.src.json에서 뺌(폴더·dist는 e2e용으로 남김, `tests/e2e/hello-fixture.mjs`가 목록에 붙임). 땡스에 claudestealth·yumi. e2e `run-stealth-ui.mjs`(PC·모바일 20, app.entry `opts.stealth`). 실기기 미확인.
- **더스크 스텔스 애드온**(`addons/stealth`, 최신 0.3.14): 클로드·클로드 코드·GPT·코덱스·제미나이·딥시크 프리셋. 파일 `src/data/stealth.js`(CSS·채팅 HTML 생성), `stealth-apply.js`(켜기·끄기·진단·`reapplyIfUpdated`), `stealth-shell.js`(사이드바·상단 줄 껍데기), `src/ui/screens/stealth.js`(화면), `stealth-fold.js`(예전 훅 방식, 지금은 안 씀).
  - 호스트 제약: 루트 문서 `setAttribute`는 `x-`만, `setInnerHTML`은 class를 지움 → 안쪽 요소는 `x-c`로 표시하고 CSS `[x-c~=…]`. 클릭 대행 불가(SafeElement에 click 없음).
  - 이미지 접기(0.3.12~ 최종): 스텔스가 화면에서 이미지·배경 그림마다 `[x-st-fw]` 상자로 감싸고 위에 `[x-st-fl]` '›_ 명령어 N개 실행함 ›' 줄(누르면 x-open 토글, `stealth-shell.js` wrapMedia, 1.5초마다). 접힌 이미지는 1px 투명(배경 그림 미리 받기). 48px 미만 아이콘은 그대로. 감싸기 실패는 숨기고 '명령어 N개 실패함'(눌러 펼침). 포켓리스는 채팅 HTML의 `<details>`를 지워서 메시지 단위 방식(0.3.6~0.3.11)은 폐기, display 훅(0.3.0)도 폐기(느림·정규식 이미지 못 잡음).
  - 사용자 확인: 이미지 접기 동작함(11:35). 휴대폰 펼침 속도는 0.3.14에서 개선 — 확인 대기.
  - 애드온 업데이트 시 켜 둔 모양을 리스 설정에 자동 재적용(`reapplyIfUpdated`, `appliedVer`).
  - 껍데기: 기본 접힘(^로 펴기), 채팅 화면에서만(x-vis), Dusk 창 열림은 iframe 크기 + showContainer 감싸기로 감지, 모바일은 상단 줄(≡·봇/채팅·✎·⋮) — 줄은 터치를 통과시켜 ≡ 자리의 순정 사이드바 버튼이 눌리게.
  - 0.3.15(11-07 15시): 사용자 제보(클로드, PC) "사이드바 접은 상태인데 스텔스 사이드바(^ 버튼)가 안 보이고, 채팅이 왼쪽 절반에 쏠림(입력창은 가운데)". 코드로는 원인 못 정함 → 화면 진단에 **배치 추적**(글→body 상자별 왼쪽·폭, `layoutTrace`)과 **사이드바 판단 근거**(채팅 화면 찾음·Dusk 창 열림 판단·크기·호출·접힘 → 보임/숨김, `shellInfo.flags`)·'결과 복사' 추가. 의심: ① Dusk 창 '열림'으로 잘못 판단(iframe 크기>0)해 x-vis=0 ② 메시지 상위 상자 하나가 절반 폭. → **0.3.16(23시)**: 진단 결과(포켓리스, PC 1800px)로 원인 확정 — ① `.st-msg` 바로 위 상자(div.svelte-…)가 글 폭(313px)으로 줄어 가운데 맞춤이 안 먹음 → `:has(> .st-msg){width:100%;flex:1 1 100%}`(자식만 보는 싼 :has라 :has 개수 제한 시험에서 뺌, 브라우저 재현·확인). ② 포켓리스는 창을 닫아도 iframe 크기가 남고 hideContainer가 안 잡혀 '열림'에 갇힘 → `duskIsOpen(size, call, shown)`에 Dusk 본체 `.rb-root.hidden` 추가(1초 확인으로 풀림). 진단의 사이드바 판단 근거는 이제 진단 순간 값(`shellFlags`). → 사용자: "여전히 안 나옴, 보통 바깥을 눌러 닫음". **0.3.17**: 바깥 클릭으로 닫으면 .rb-root도 그대로라 신호가 없음 → 리스 화면 body에 pointerdown을 한 번 달아 누르면 닫힘으로 본다(`noteHostClick`, 다시 열면 showContainer 감싸기로 숨김). 진단 결과를 화면 밖 변수에 둬 다시 열어도 남고(`redraw`), 복사는 clipboard 막히면 textarea+execCommand. → 진단(23:24): 채팅 가운데 정상, 사이드바 '보임·접힘'인데 사용자 눈엔 회색 점 → 접힌 버튼이 다크에서 배경=--st-side·옅은 테두리라 안 보였음 → **0.3.18** 버튼 36px·대비 테두리·그림자. 미해결: 사용자 "‘명령어 N개 실행함’ 줄이 아예 안 보임"(상자 26개는 감싸짐) — 진단에 접힘 줄·펼친 상자 개수 추가, 채팅 화면 스크린샷 요청함. → **0.3.19**(사용자 요청): 기본 펼침(고른 적 없을 때만, 화면 폭 >760일 때; 휴대폰은 접힘), 순정 사이드바(.rs-sidebar·.risu-sidebar 크기>0)가 열려 있으면 스텔스 껍데기 숨김·자리 비움 해제(`nativeSidebarOpen`, 4초 주기 + 리스 화면 클릭 350ms 뒤 재확인). 예전 '스텔스 펼치면 순정 사이드바 display:none' 규칙은 없앰. → 실기기(23:50 포켓리스 PC): 사이드바 위치는 맞는데 **모양 없음(글자만)** = 리스 화면에 만든 <style>이 안 먹음(포켓리스가 막는 듯; 리스 본가는 style 허용) → **0.3.20**: SHELL_CSS를 `stealth-shellcss.js`로 빼서 buildStealth가 커스텀 CSS에도 넣음(최소 모드 제외). 이미지 접힘 줄 안 보임도 같은 원인 가능성(접힘 줄 상자 26/줄 26/펼침 0인데 화면엔 이미지가 그대로) — 진단에 `foldTrace`(크기 있는 줄 수·접혔는데 보이는 이미지 수·부모 크기) 추가, 결과 대기. → 실기기(11-08 00:19): 0.3.20도 사이드바 글자만. **진짜 원인**: 호스트 setInnerHTML이 DOMPurify 기본 설정이라 `x-c`·`x-st-chat` 같은 x-* 속성을 지움(리스 본가는 통과, 포켓리스는 지움) → CSS도 버튼 연결도 안 됨. **0.3.21**: 사이드바·상단 줄·설정 팝업 HTML을 `class`·`data-st-*`로(토큰 on/serif/act → st-on/st-serif/st-act), CSS도 class 선택자. 시험: shellHtml에 DOMPurify가 지우는 속성 없음. 접힘은 정상 동작 확인(줄 26/26 보임, 새는 이미지 0) — 다만 감싼 것이 봇 위젯 아이콘(x-risu-status-widget…)·캐릭터 이미지(x-risu-character-img-container 190px)이고, 본문 큰 일러스트는 안 접힘(인라인 style이 아닌 클래스 배경 그림이거나 래퍼 밖일 가능성) — 사용자 선택: **큰 일러스트만 접기** → **0.3.22**: 재기 전 숨김을 1px→visibility(자리 유지)로 바꿔 실제 크기를 잰 뒤 짧은 변 ≥220px(`FOLD_MIN`)만 접음, 작으면 x-st-m="s", 크기 0(안 받음)은 표시 안 하고 다음 차례에 다시. 대상 선택자 `[style*="background-image"]`→`[style*="url("]`(background 줄임 꼴 포함 — 큰 일러스트가 이것일 가능성). 진단에 '작아서 그대로 둔 그림'. → 사용자 확인(00:33): **이미지 접기 정상.** 사이드바는 0.3.21·22에도 글자만 → 포켓리스 소독기가 class도 지우는 것으로 판단. **0.3.23**: ROOT·TOP·NOTE는 `mountHtml`(iframe의 DOMParser로 우리 HTML을 읽어 createElement+setAttribute("x-c"/"x-st-*")+setInnerText로 하나씩 붙임, svg만 setInnerHTML, style은 setStyleAttribute) — 이미지 접힘 상자와 같은 길이라 어느 판에서나 남음. CSS는 다시 [x-c~=…], 설정 팝업(체크·값 필요)만 setInnerHTML + class 선택자 사본. 브라우저에서 class·x-*·data-* 전부 지우는 소독기 흉내로 확인(모양 정상). 실기기 미확인. → **0.3.24**(사용자 요청): 접기(^) 버튼·저장(rbm:stealth:fold)·toggleFold 없앰. 접힘은 화면 폭으로만(>760 펼침, 휴대폰 접힘=숨김). 접힌 작은 버튼 CSS도 지움. 실기기 미확인.
  - **0.3.25**: 사이드바 최근 항목 정렬 — 날짜 없을 때 번호 내림차순이라 오래된 것부터·30개 자를 때 최신이 빠짐 → 번호 오름차순(리스는 새 채팅을 0번에 넣음). 실기기 미확인.
  - **0.3.26**: 따옴표 부분 회색 — 리스가 이미 `<mark risu-mark="quote1|quote2">`로 감싸므로 CSS 한 줄(`--st-dim`). 리스 설정 '따옴표 서식 끄기(unformatQuotes)'를 켜면 mark가 없어 안 먹음.
  - **0.3.27**: 클로드 사이드바 머리에 패널 아이콘 + 오른쪽 말풍선|</> 묶음(장식, `SHELL_KINDS.claude.headSeg`).
  - **0.3.28**: 접힘 줄 글 '파일 N개 읽음, 명령어 N개 실행함'(wrapMedia, 두 수 따로 1~9).
  - **docs/STEALTH.md**(11-08): 스텔스 모양 만드는 법(호스트 제약·사이드바 규칙·순서·확인). 다음: 사용자가 클로드 코드·GPT·코덱스·제미나이·딥시크 실물 사진을 하나씩 보내면 7절에 형태를 정리한 뒤 만든다 — **사진 전에 먼저 만들지 말 것**(사용자 지시). → GPT 사진 받음 → **0.3.29** GPT 사이드바(`sidebar:"gpt"`, SHELL_KINDS.gpt), 위 줄 chat 모드, 처리 시간 줄(`markThinking`→x-st-th, `gptExtraCss`), 따옴표 ・ 줄. 남은 사진: 클로드 코드·코덱스·제미나이·딥시크. **0.3.30**: 따옴표 ・ 줄을 `quoteDot` 프리셋 키로 빼 클로드에도. **0.3.31** 코덱스: 사진대로 터미널 모양 폐기(`terminal` 키, 지금 쓰는 모양 없음), 레일+사이드바(`rail`, x-rail="1"), Codex ⌄·종/검색, 시작하기 발, 사이드바 폭 넓힘. **0.3.32** 클로드 코드(7-3: 사이드바 클로드식·</> 선택·New 배지·점 목록, 사용자 글 파란 상자 `codeExtraCss`)·제미나이(7-4: `top:"none"`, quoteDot ◦)·딥시크(7-5: 파란 글자, 새로운 채팅 버튼, ··· 설정, 위 줄 이름+공유). **여섯 모양 모두 사이드바, 모두 실기기 미확인.** **0.3.33** 머리 아이콘 그림: 사용자 선택(`state.icons`, 64px PNG data)이 먼저, 기본값 `SHELL_KINDS[kind].icon`은 모두 빈 칸. 실제 회사 로고(고래·무지개 별)를 기본값/자동 다운로드로 넣는 건 하지 않기로 함(사용자와 논의 11-08) — 기본값은 저장소 관리자가 로고가 아닌 그림으로 채우기로. **0.3.36** 휴대폰 접기 기준 = min(220, 화면 폭/2). 다음: 사용자 요청 '모바일 전부 검토' — 모양별 휴대폰 스크린샷·진단 받아 항목별 점검. **0.3.34** 코덱스 시작하기 상자 뺌(foot "noav"). 사용자 요청: 사용자가 올린 개인 파일(그림 등)은 열어 보지 말 것.
  - 장기기억 0.1.11(11-08 오후): 사용자 제보 "모든 채팅 끔인데 인물위키가 돎" → `potState`가 inject.on=false면 끔(memory-all-off), memoryturn 훅(`botPotOff`)이 봇별만 보던 것을 potState 전체 판단으로. 모바일 접기: 좁은 창 진단(11-08 14:08) 19개 모두 '작음' → 그림을 받기 전 자리만 작게 잡힌 순간에 재서 영구 's'. **0.3.37**: s는 `SMALL_SEL`로 차례마다 다시 재고(최대 60개) 20초(`RECHECK_MS`) 지나면 "S"로 굳힘, 좁은 화면 기준 화면 폭 40%. 진단에 '작게 본 크기'(x-st-sz). → 좁은 창 사진: 안 접힌 건 가로 띠 그림(416×95, 캐릭터 컷) → **0.3.39** 폭 ≥320·높이 ≥60도 접음(`WIDE_W/H`). 74px 아이콘 18개는 기준대로 그대로. **0.3.40** 휴대폰 위 줄(GPT·제미나이·딥시크 사진): `SHELL_KINDS[kind].mtop`, topHtml이 넓은 화면 쪽(st-top-do)·휴대폰 쪽(st-top-mo)을 함께 그리고 CSS가 고름. **0.3.41** 클로드·코드: [패널] 프로젝트(캐릭터) / 채팅 ⌄ … [문서] [공유+글자], 코덱스=GPT와 같음. **0.3.42** 홈(채팅 밖)에선 화면 전체 규칙(색 변수·글꼴·배경·순정 사이드바) 끔: 셸이 body에 `x-dusk-chat` 표식, CSS는 `offHome()`이 `:root:not(:has(> body[x-dusk-chat="0"]))`로 좁힘(위젯 홈 충돌 의심).
  - 코어(11-08 오후): '업데이트 확인' 버튼 = `check({ force, fresh })` → api.github.com `git/ref/heads/<브랜치>`로 커밋을 받아 raw 주소를 커밋 고정(`pinFresh`), 목록·애드온 파일 둘 다. 실패하면 예전 ?t= 길. 자동 확인(1시간·창 열 때)은 그대로(API 횟수 제한 60/시간 아끼려고).
  - 코어(11-08): 사용자 "애드온 올린 걸 코어가 바로 인식 못 함" → 원인: 목록 주소엔 이미 ?t= 캐시 깨기가 있음, 창 열 때 확인이 마지막 확인 10분 뒤에만 돌았음(`SOON_EVERY`) → 1분. 코어 변경이라 dusk_atelier.js가 바뀌어야 반영(애드온 배포만으론 안 됨). 진단 주의 "reading chatPage"(호스트 오류, 사이드바엔 영향 없음) 미조사. → **0.3.17(23:10)**: 0.3.16 뒤 "채팅 로딩 또 느림" 제보. 맨 `:has(> .st-msg)`(대상이 모든 요소)가 의심 원인 → `.risu-chat .grow > div:has(> .st-msg)`로 범위 축소, 성능 시험도 이 형태만 예외. 같은 로그의 `RisuBard narrative inquiry timed out 10000ms`(BardWiki 호환)는 리스바드 자체 코드라 Dusk와 무관(별도 확인 필요), `message handler 782ms`는 출처 미확정.
  - 미확인(실기기 필요): 포켓리스 모바일 입력창 배치, ≡가 순정 버튼과 겹치는지, 채팅 로드 속도, 상단 줄 숨김.
  - 남은 요청: 클로드 기준 틀 확정 뒤 다른 프리셋(GPT 등) 전용 CSS, 플러그인 전체 로드 속도 측정·개선(어느 화면이 느린지 사용자 정보 필요).
- 코어(2.0.0 릴리스 때 반영): Cellar 끄기/켜기(`loadCellarEnabled`, 끄면 요청 0회)·실패 시 백오프, 작업실 ‘더스크 스텔스’ 탭(tabs.js), 애드온 화면 스크롤 상자, 애드온 동시 받기(목록 저장 직렬화·줄 단위 병합 `setIndex(idx, ids)`)·‘모두 받기·업데이트’·자동 업데이트 동시, host-gate.
- Cellar(`Pyser08/Dusk-Cellar` main 0.1.2): 안정성 점검 끝(태그 없음).

### 다음 큰 작업: 전체 기능 점검(사용자 요청 2026-11-07, `HandOff/QUALITY.md` A절 8항목 기준)
1. ~~기능별 '사용자 약속' 목록~~ **1차 끝(11-07 오후)**: `docs/PROMISES.md`(M·F·T·C·A·S·E·P, 상태 ✅/◐/✘/📱). e2e `app.entry.js opts.host` = 리스 훅 흉내(`__host.request/output/display`) + main.js와 같은 fairPlay·turnInfo. 저장값만 보던 run-home-memall·fair·dice·turn을 '모델에 가는 글·응답 아래 블록' 기준으로 고침. 단위 `tests/promises-memory.test.js`·`promises-fairplay.test.js`.
   - **버그 발견·수정**: 홈 '장기 기억(모든 채팅)' 끔·저장 위치 '끔'이 러너에 안 먹어 응답마다 보조 모델을 불렀음 → `memoryrunner.js gate`가 `memoryState` 하나로 판단(M-2).
   - 남은 ◐/✘: M-5(복사 채팅 실제 주입)·M-6(페르소나 이름 기능별)·M-9·S-2·A-4 → 2·3번 작업 때 채운다.
2. 실데이터 모양 픽스처 `tests/fixtures/`(오래된·필드 빠진·복사/분기/가져온 채팅, 채팅별 페르소나, 긴 채팅, 머리말 같은 응답) — 제보마다 하나씩 추가.
3. 한 곳 계산: 현재 페르소나 이름·채팅 범위 키(chat.id vs risupotWikiScopeId)·기능 켜짐 여부 → 함수 하나로, 원본 필드 직접 읽기를 막는 grep 검사 테스트.
4. 호스트 동작 하네스(reroll·edit·delete·copyChat·switchChat·switchPersona·stop·reload)와 시드 고정 무작위 순서 + 불변식.
5. 모델 응답 녹화 픽스처 `tests/fixtures/llm/`(깨진 형식 포함)로 Writer 등 재생.
6. 버그는 실패 테스트 먼저(이미 규칙).
7. 출시: release.yml에 `npm test` 단계(main 수정 — 사용자 지시 필요), `cellarlatest.test.js` 네트워크 목 확인, 베타 링크 검토.
8. '이번 턴 보조 호출 N회 — 기능·설정' 진단 화면.
+ ~~작업실 프로바이더 화면: 버튼 글·배치 정리~~ **끝(11-07)**: 원인은 `.rb-pcard`가 인물 화면 카드와 이름이 겹쳐(align-items:flex-start·cursor:pointer) 카드 안이 늘어나지 않던 것 → 프로바이더 카드는 `.rb-pvcard`. 연결 카드: ‘API 키’ 칸 제목, 모델 칸(모델 불러오기/다시 불러오기 → 검색 → 칩 → ‘빈 프로필 추가’), ‘연결 지우기’는 맨 아래 줄 오른쪽(구분선). 프로필 카드: 아래 줄 ‘연결 시험·복제 … 프로필 지우기’. 이름 통일: 추가=목록에 새 항목, 지우기(삭제 X), ‘프로필 직접 만들기/만들기’ → ‘빈 프로필 추가’·‘프로필 추가’. e2e run-provider에 배치 검사(P-4). 애드온 버전 provider 0.2.2·memory 0.1.10(러너 수정) — **11-07 13:15 publish-addons로 addons 브랜치에 배포함**(사용자 지시). 실기기 미확인.

## 로드맵 (2026-11-06 정리, 11-07 갱신)
### 끝난 것
- 애드온 구조: 로더(blob import)·requires(받기·시작 순서·끄기 연쇄)·동시 시작·1시간/창 열 때 업데이트 확인·캐시 우회·훅 애드온 새로고침 알림·첫 실행 자동 받기(adopt)·코어 모듈 전부 공유(애드온만 고쳐도 됨).
- 애드온(배포: `addons` 브랜치, `node tools/publish-addons.mjs`): memory(장기기억·관계도·회귀·HUD) · cards · erosync · manage(캐릭터·모듈·플러그인) · protlink · provider(실험) · widgets · aibuild · chattheme. 코어만으로 홈·가져오기·편집기·코코아·꾸미기·도구·설정 동작.
- 장기기억 → 리수폿 화면(Erosync 짜임, 채팅 없이도 켜기·설정), 기능 맛보기(engine/discover.js 표), 시작 안내 v2(애드온 고르기), 화면별 ? 안내 보강.
- 버그: 폴더 키 통일+예전 기억 이전, 기억 파일 v3, 합치기 관계, 페르소나 중앙, 리수폿 일괄, 월경 cycle_report, 모바일 스크롤, 새로고침 직후 먹통.
### 남은 것 (순서대로 — 맨 위 '전체 기능 점검'이 우선)
0. **전체 기능 점검**(위 8항목) + 프로바이더 화면 버튼 글·배치 정리.
1. **실기기 확인**(RisuAI·RisuBard·PocketRisu, PC·모바일): 애드온 받기·자동 받기·동시 시작 속도·기억 훅 순서·예전 기억 이전·리수폿 개요·새로고침 알림·월경 cycle_report 실제 응답. 문제 나오면 DEBUG.md 순서로(실패 시험 먼저).
2. **2.0.0 출시 준비**(사용자가 시킬 때만, 스텔스 minCore도 2.0.0 검토 — 작업실 탭·애드온 동시 받기 등 코어 변경 포함): package 버전 2.0.0 → 모든 애드온 minCore 2.0.0·버전 정리 → build·check → publish-addons → main 머지 → `v2.0.0` 태그. 아카 글(docs/arca)은 요청 시.
3. **넘어오는 유저용 패치**(사용자 결정 대기): 원본 플러그인(리수폿·Erosync·HypaPlus 등) 느낌 살리기 — 어떤 기능을 맞출지 사용자가 정함.
4. **프로바이더 보완**(docs/PLAN-provider-pm.md, Provider Manager v1.19.3 — 원작자 허락, 참고·일부 코드 가져오기 가능, 가져오면 파일 머리에 출처 + NOTICE.md. 원본 파일은 사용자에게 다시 받아야 함): 1~11단계(…·확장·다른 플러그인 창구, 프로바이더 애드온 0.2.1, 스킬은 뺌) 끝(남은 것: 실제 리스에서 다른 플러그인끼리 pluginStorage 칸이 보이는지 확인). 11단계: engine/provider/mailbox.js(키·요청 읽기·결과 정리·설정) + data/provider/mailbox.js(감시기: 동시 처리 수·허용 묻기·결과 쓰기, 요청 칸은 안 건드림, 처리한 id는 결과 칸 보고 기억) + 확장 탭 카드, 규칙 docs/IPC-provider.md. 10단계: engine/provider/{mcp,hooks}.js + data/provider/mcpclient.js + ui/screens/provider/ext.js, MCP는 streamable-http만(레거시 SSE 없음), 토큰은 vault, 실제 MCP 서버로는 확인 못 함(가짜 전송으로만). 9단계: engine/provider/router.js, 우선순위 = 예산 전환 > 요청 지정 > 라우터 > 용도·봇별. 8단계: Anthropic만(engine/provider/batch.js, 진행 중 배치 저장 dusk.prov.batch.v1), OpenAI 배치(파일 업로드)·Cellar 대기는 안 함. 7단계: Claude만(격자 cache.grid, 학습 cache.learn=직전 요청 턴 해시 메모리 보관). Gemini 캐시 학습은 기존 gemcache(observe/auto). 6단계: 토큰은 어림값(engine/provider/tokens.js), 추론 요약/생략=Claude만, 해상도=Gemini generationConfig.mediaResolution. 5단계 한계: Bedrock IAM(SigV4)·네이티브 invoke는 안 함, OpenCode Zen·Gemini Express 주소는 실제 호출로 확인 못 함. 로그는 engine/provider/errlog.js + 저장 dusk.prov.log.v1. 진행 창 카드→로그 바로 열기는 창이 리스 쪽 DOM이라 못 함(로그 탭에서 보기).
5. 정리 후보: cards·memory가 비코어 공유 모듈을 각자 들고 있음(크기 중복), 원래부터 실패하는 e2e 6개(run-app·run-hubs·run-tabs·run-editor-ai·run-lorereq·run-popup) 고치기, 기능 맛보기 숫자 조정(사용자 피드백).
### 애드온만 고칠 때
소스 수정 → `addons/addons.src.json` 버전 올림 → `node tools/build-addons.mjs` → (빌드가 "코어가 넘겨 줄 모듈이 바뀌었어요"라고 하면 코어도 내고 해당 애드온 minCore 올림) → `node tools/publish-addons.mjs`. 훅 애드온(memory·erosync·provider)은 새로고침해야 적용.

---
# ▼ 이하 지난 기록(참고용 — 현재 상태는 위 세 칸이 기준)

## 기록: 기능 애드온 분리 (2026-11-06)
- 묶음·크기·의존: 프로젝트 문서 claude/addon-plan.md. 장기기억·관계도 / 기억카드(+cardassets, 장기기억 필요) / 에로싱크(장기기억 필요) / AI로 봇·페르소나 만들기 / 위젯 / 채팅테마 만들기. **코코아·ProtLink+는 코어에 남김.**
- 규칙: 애드온이 없으면 쓸 수 없는 것(탭·하위 화면·버튼·채팅 메뉴·위젯 칸·설정 행·안내/투어 항목·홈 바로가기)은 전부 그 애드온 쪽으로 옮겨서, 없을 땐 코어에 흔적이 안 남게(숨김). 데이터·설정 키는 그대로(애드온을 다시 받으면 이어서 쓰게).
- 순서: ① 로더 확장 — manifest `requires`(필요 애드온 같이 받기), 코어가 애드온에 넘기는 `ctx.lib`(dom·kit·icons 등, esbuild로 애드온 빌드 때 external→ctx.lib 매핑), 애드온이 탭·화면·메뉴를 코어에 등록하는 자리(registerTab 등) ② 채팅테마로 첫 분리 ③ AI 제작·위젯 ④ 장기기억·관계도 → 기억카드·에로싱크 ⑤ 2.0.0 첫 실행 때 쓰던 기능 애드온 자동 받기.
- 진행: ① 로더 확장(일부) — `src/ui/ext.js` `ctx.ext`(screen·row·slot 자리, add()는 되돌리기 반환), 코어 모듈 공유(`tools/build-addons.mjs`가 코어에 있는 모듈은 애드온에 넣지 않고 `globalThis.__duskLib`로 받게 빌드, 넘겨 줄 목록 `src/addonlib.gen.js` 자동 생성 — 바뀌면 코어 재빌드+minCore 올림). `requires`·첫 실행 자동 받기는 아직.
  ② 채팅테마 분리 끝 — `addons/chattheme/index.js`(v1.0.0, minCore 1.9.2 — 지금 코어 버전이 1.9.2라 실기기 시험용, 2.0.0 출시 때 minCore 2.0.0으로, 84KB, 코어 모듈 7개 공유). 코어에서 tools.js 화면·줄, settings.js 꾸미기 버튼(slot look.mine)·스튜디오 칸(slot look.adv), tabs.js·tour.js 안내 글 제거. 시작 때 테마 적용(restoreActiveTheme)은 `data/themes.js`로 옮겨 코어에 남김.
  e2e `app.entry.js`는 기본으로 기능 애드온 소스를 켜고(`FEATURE_ADDONS`), `coreOnly`면 코어만. `run-addon-chattheme.mjs`(코어만/켬/배포 파일 14개).
  참고: `run-app.mjs`는 수정 전에도 실패(오래된 시험).
  ③ AI 제작·위젯 분리 끝(11-06) — `addons/aibuild`(152KB: 편집기 AI는 svc "aibuild" = {load, aitab, openAiPopup, loadPopupGeom}, editor.js `hasAi = !!ctx.ext.get("svc","aibuild")`; 페르소나 빌더는 tab "personabuilder"; tabs.js `addon:` 표시 탭은 `setAddonCheck`로 svc가 있을 때만 보임; characters 버튼·onboarding 소개도 svc 기준. data/personabuilder.js·regextest·lorerefine·preset-format은 코어). `addons/widgets`(246KB: data/widgethome.js+src/widgethome 통째, svc "widgethome"·도구 row(when)·설정 slot "settings.cards"; 카드는 `addons/widgets/card.js`로 옮김(원래 devtools.js widgetHomeCard), 켜고 끄면 카드만 다시 그림). main.js는 `ctx.widgetHome` getter(svc)·openWidgetHome·app.open의 yieldToDusk·onClosed resume만 남김. 애드온 ctx에 `app`(앱 ctx) 추가. ext 변경이 tab·svc뿐이면 메뉴만 고침(refreshTabs). e2e `run-addon-aibuild.mjs`(13)·`run-addon-widgets.mjs`(9). 코어 번들 6,271KB.
  다음: 세 호스트 실기기 확인 → 2.0.0 출시 준비(minCore 2.0.0, 매니페스트 주소 main으로). 사용자 결정 대기: 다른 플러그인에서 넘어오는 유저용 패치(원본 느낌 살리기).
  ④ 조사 결과(11-06, 아직 코드 안 바꿈):
  - main.js 연결: createMemory(L100) · chatRef.of(L101) · affhud(store·link, L102) · setUserPromptProvider(L104) · memory.start(L109) · 위젯 홈 memory.search(L115) · loreLog gauge(L195) · chatMenu openMemory/openRegress(L200) · app.ctx.memory(L241) · erosync cycleProbe·memory.link.backfillErosync(L266~286) · app.ctx.cellar = memory.cellar(L292) · openMemory/regress(L321~) · createMemoryButton 관계도 버튼(L330) · POT_PROMPTS(prompts.json 244KB) · app.js renderMemory·renderRelMap.
  - 코어에 남길 것: data/cellar.js(설정·플러그인 탭은 이미 `ctx.memory?.cellar ?? createCellar()`), data/memoryswitches.js currentChat(provider가 직접 import), pot/의 LLM 클라이언트(llm-client·local-keys·vertex·copilot·model-options — provider·modelhub가 씀), 코코아(cocoa.js → memory/skills.js, data/skillstore·engine/skillhook).
  - 코어 화면의 ctx.memory 사용은 대부분 `?.`라 없으면 건너뜀: settingstab(memoryButton·remote), sectionhome(기억 통계), assetfix(store), promptstab(flow.settings), homestate, characters, onboarding, dicedetail(switches.currentChat). → 애드온이 svc "memory"로 등록하고 main.js는 `ctx.memory` getter(svc)로.
  - 애드온 쪽: data/memory.js와 runner·inject·flow, ui/screens/memory/*(skills.js 제외), relmap, regress, peoplescreen, pot.js, 관계도 버튼(memorybutton), chatMenu의 기억·회귀 항목(slot/svc로), loreLog gauge 연결, userPrompts 공급.
  - 확인할 것: affhud(호감도 HUD, 개발 탭 기능 프리셋)가 memory.store 없이 어떻게 동작할지, memory/skills.js가 기억 모듈을 import하는지, 훅(beforeRequest 주입)이 data/memory.js 안에서 등록되는지(main.js hooks 객체).
  - 에로싱크·기억카드: requires ["memory"], svc "memory"로 flow·link·store 받기.
  ④⑤ 완료(11-06, 2번째 세션): 장기기억·관계도 `addons/memory`(1,491KB, hooks:true: createMemory+affhud+관계도 버튼+userPrompts, svc memory·affhud·memoryButton·memoryui{tracked,STAGE_NAMES,cardSettings}, tab memory·relmap, needsMemory 표시, 채팅 메뉴 `chatMenu.addLink`로 장기 기억·회귀), 기억카드 `addons/cards`(640KB, requires memory, tab cards — cardSettings는 svc memoryui로), Erosync `addons/erosync`(826KB, hooks:true, requires memory, svc erosync). main.js의 ctx.memory·affhud·memoryButton·erosync·cellar는 svc getter. 코어 6,280KB→3,270KB(남은 큰 것: 없음 — cardassets·erosync·pot은 빠짐).
  - manifest `requires`: engine/addons.js `installOrder`·`bootOrder`, data/addons.js install(필요 것 먼저)·boot(순서, 필요 것이 안 켜졌으면 건너뜀)·setOn(켜면 필요 것도 켬, 끄면 의존하는 것도 끔)·remove(의존하는 것도). 설치 기록에 requires 저장.
  - 첫 실행 자동 받기 `addons.adopt(probes)`(키 `dusk.addon.adopted.v2`, 하나라도 실패하면 다음 시작에 재시도): main.js ADOPT — memory(dusk.mem.v3/v2 index·risupot.settings) · cards(cardidx 목록) · erosync(dusk.erosync.on) · widgets(dusk.widgethome.on). 주의: 첫 실행 한 번은 받는 동안 기억 훅이 없음.
  - app.js: 기억 화면은 `ctx.memory.ready()`(memory.js start를 한 번만, 실패해도 풀림)를 최대 20초 기다림(needsMemory). 화면 오류에 '다시 시도'.
  - e2e app.entry.js: opts.memory면 실제 memory·cards 애드온(app.memoryForTest), 아니면 탭 자리만. 2.0.0 출시 때 각 애드온 minCore 2.0.0으로.
  - 남은 것: 실기기(세 호스트)에서 기억 훅이 애드온 로드 뒤에 붙는 순서·첫 실행 자동 받기, cards와 memory가 비코어 공유 모듈을 각자 들고 있음(상태 없는 것뿐이라 동작 문제는 없지만 크기 중복 — 애드온 간 모듈 공유는 미구현).
  프로바이더 애드온(11-06): `addons/provider`(101KB, hooks:true — addProvider는 뺄 수 없음, svc provider·tab provider, setDuskRoute·setDuskServerModel을 애드온이 설정·끌 때 null, adopt 조건 = 실험 기능 켬 + dusk.prov.v1 있음). tabs provider는 exp+addon. 코어 2,024KB.
  기억 이전(11-06): chatKeyOf로 바꾼 뒤 원래 리수폿을 쓰던 채팅(scopeId≠chat.id)은 예전 기억이 chat.id 폴더에 남아 화면이 비었음 → adoptFolder를 모든 칸 일반 병합(빈 칸·없는 항목만, wiki는 지금 것 유지, adoptedFrom으로 1회)으로, switches.cachedCurrent·chatload(고른 채팅)·runner·aitools에서 호출. currentChat 결과에 숨은 legacyId. memoryswitches·memorystore3는 코어 모듈 → 코어도 교체 필요.
  애드온 동시 시작(11-06): boot가 코드를 한꺼번에 읽고(Promise.all) 각 애드온은 requires의 시작 약속만 기다림(launch 메모). bootOrder는 이제 안 씀(engine에 남김). memory 애드온의 chatMenu.addLink는 기다리지 않음.
  애드온 확인 주기(11-06): 켤 때 1번 + 1시간마다(setInterval, timers 주입 가능) + Dusk 창 열 때 checkSoon(10분). 목록 주소엔 ?t=시각, 파일 주소엔 ?v=sha 앞 12자(GitHub raw 캐시 우회). 시험 가짜 fetcher는 ? 뒤를 떼고 비교.
  4차(11-06): 관리 애드온 `addons/manage`(72KB: characters·modules·plugins 화면 탭, svc manage, adopt 조건 rbm:ui:v1 있음). legacy(가져오기)·editor·assetmgr·백업은 코어. app.js 기본 탭 home. 모바일 탭바·홈 '관리' 칸은 보일 탭 없으면 숨김. tour.js visibleTour(애드온 없는 탭 단계 뺌). build-addons: 코어 모듈 전부를 addonlib으로 넘김(279개, 코어 +46KB) → 애드온이 새 코어 모듈을 써도 코어 재배포 불필요(ext 자리·api가 바뀔 때만 코어). 코어 2,120KB.
  코어만 확인(11-06): 애드온 0개로 PC·모바일 전 탭 열기 오류 0, 메뉴는 홈·코코아·캐릭터·모듈·플러그인·꾸미기·도구·설정·개발만(모바일 홈·기억·관리·작업실). 숨긴 탭을 주소로 열면 '준비 중'.
  다음 후보(보류 — 사용자가 '코어만으로도 작동'을 원해 1번안+관리 애드온으로 진행함. 아래는 참고): 코어 = 로더+ext+최소 화면만, 지금 코어 기능(관리·화면 공용 모듈)은 기본 애드온 base로 → 첫 실행 자동 받기(인터넷 필요), 이후 저장본으로 켬, 실패 시 되돌리기, 그래도 안 되면 코어가 '기본 기능 다시 받기' 버튼. 애드온 간 모듈 공유(requires 대상이 모듈을 넘겨주는 구조)가 필요함. 새 챗에서 시작.
  버전(11-06): 애드온 버전 전부 0.1.0으로 초기화(사용자 지시). 주의: 시험으로 1.0.0을 받아 둔 기기는 pickUpdates가 낮은 버전으로 내리지 않으므로 애드온을 지우고 다시 받아야 함. 배포 위치: 전용 브랜치 `addons`(빌드 결과·목록만). 기본 목록 주소 ADDON_MANIFEST_URL·build-addons 기본 BRANCH = addons. 올리기: `node tools/publish-addons.mjs`(--dry 가능, 먼저 build-addons --check). 애드온만 고칠 땐 소스 수정 → addons.src.json 버전 올림 → build-addons → publish-addons. 본체 모듈 목록(addonlib.gen.js)이 바뀌면 본체도 내고 minCore 올림.
  3차(11-06): ProtLink+ 애드온 `addons/protlink`(947KB, svc protlink·tab protlink, 코어 app.ctx.updatePluginScript를 씀, 위젯 애드온은 ctx.app.protlink를 그때그때 읽음, adopt 조건 = 링크 있음). 코어 2,136KB. 장기 기억 → 리수폿 화면 `memory/potpage.js`(page "pot", 탭 개요=pot.js potOverview · 설정=flowSections · 자동 기록=autoTrackingBox(noAdvanced) · 고급=advancedPot), 홈 줄 #rb-mem-go-pot. madv '자동 기록 · 인물 추적'과 settings '세부 설정'의 흐름 칸은 리수폿 화면으로 가는 버튼만 남김. 기능 맛보기: `engine/discover.js`(DISCOVER 목록·pickDiscover) + `ui/discovercard.js`(홈 카드, prefs.ui.discover {seen,off,snoozeUntil}, prefs.ui.opens는 app.open마다 +1, prefs.ui.visited는 app render·memory 페이지에서). 설정 '기능 맛보기 다시 켜기'. screentours: memory:home 선택자 고침, memory:detail·pot·erosync·relmap·protlink·plugins 추가. e2e run-potpage·run-discover.
  시작 안내(11-06): ONBOARD_VER 2(모두에게 한 번 더), 1단계 ‘기능’ = 애드온 고르기(onboarding.js addonStep: 켜면 install/setOn(true), 끄면 setOn(false)만, 목록 못 받으면 안내), 이후 단계 번호 +1(7단계), 요약에 기능 줄. e2e run-onboard는 가짜 ctx.addons(app.entry opts.onboard).
  버그 수정(11-06, 사용자 제보): ① 폴더 키 규칙 `engine/chatkey.js chatKeyOf`(risupotWikiScopeId→id→index)를 runner·inject·turn·switches·affhud·assetfix·rewind·hypa·chatload가 같이 씀, 예전 키 폴더는 `store.adoptFolder`로 빈 칸만 옮김(러너·aitools), aitools는 범위 불일치를 따로 안내, memorystore3 set·potstorage가 setItem===false를 실패로. ② memoryfile v2만 받던 것 → v2·v3, `only`(열린 채팅만)·`target`(열린 채팅에 넣기). 합치기 `relinkNames`(memoryuser.js, {{user}} 합치기와 공용)로 rels·emo·talk 등 이름 옮김, peopledupe `fullAndGiven`(성+이름). ③ usernames `primaryUserName(db, chat)` 채팅 묶인 페르소나 우선·fresh 읽기, relmap 화면 키에 이름. ④ switches.setPot = setPotAll. ⑤ `engine/cyclereport.js`: 월경 추적 켜짐이면 Writer에 `cycle_report` 칸 요구 → 표식 줄로 바꿔 current_state 항목에 붙임(없으면 같은 제목 create → dedupe가 update로). pot 코드는 안 건드림. 스크롤: scrollguard가 목록 밖 rb- 스크롤 영역을 배움(learned), relmap canvas 모바일 flat 클래스 처음부터. 기억 넣기 토큰 → mhome 기억 옵션. ProtLink 플러그인: hooks.updatePlugin(main.js, Cellar 플러그인 편집 있으면 바로 교체, 없으면 파일).
  - 실기기 미확인: 위 전부. 월경 cycle_report는 실제 모델 응답 미확인.
  - 참고: run-app·run-hubs·run-tabs·run-editor-ai·run-lorereq·run-popup은 이 작업 전부터 실패(원래 브랜치에서 같은 결과 확인). run-info 모바일 한 항목은 가끔 실패(재실행하면 통과).
  할 일(11-06, 사용자 요청 '필요한 부분 말고는 다시 그리지 않게'): 화면이 자기 전체를 다시 그리는 곳을 바뀐 부분만 그리게 바꾸기 — characters.js(11곳)·presets.js(7)·plugins.js(7)·dev.js(7)·history.js(6)·lorelog.js(4)·settingstab.js(3)·tools/relmap/pot/people/memory/home/cocoa/cards(각 1), ctx.refresh: patchui·newbot(2)·characters(1). 지금은 스크롤 지킴이로 위치만 지켜짐. 기억 화면들은 애드온으로 옮길 때 같이.
  고침(11-06): 애드온 켜고 끌 때 전체 다시 그리기·스크롤 튐 → ext는 지금 화면이 읽은 자리만 다시 그림, 스크롤 지킴이는 클릭 대신 `ctx.go` 화면 이동(markNav)만 맨 위로. 규칙은 UI-STYLE.md 4-1.
- 매 단계 끝: 애드온 없이 코어만으로 npm test·e2e 통과 + 애드온 켠 상태 e2e 통과 확인.

## 2026-11-05 애드온 로더 시험판 (버전 미변경)
- 설계: 프로젝트 문서 claude/addon-plan.md(1순위 방식). 애드온은 리스 플러그인 목록에 안 뜨고, Dusk가 받아 같은 iframe에서 `import(blob:)`로 켠다.
- 순수 `src/engine/addons.js`(parseManifest·cmpVer·pickUpdates·rowState) / 데이터 `src/data/addons.js` `createAddons(api,{core,ctx})`: boot(저장본으로 바로 켬, 3초 뒤 확인)·check(6시간마다, 바뀐 것만 받기·sha256 검사)·install·setOn·remove·되돌리기(prev). 훅 있는 애드온(`hooks:true`) 업데이트는 다음 시작부터(pendingRestart). 저장 키 `dusk.addon.index`·`dusk.addon.code.<id>`·`dusk.addon.prev.<id>`(getLocalPluginStorage→pluginStorage), 목록 주소 키 `dusk.addon.manifestUrl`(기본 feat/2.0.0 raw).
- 애드온 소스 `addons/<id>/index.js`(export activate(api, ctx) → {deactivate}) → `node tools/build-addons.mjs`로 `addons/dist/<id>.js` + `addons/addons.json`(sha256·주소) 생성, `--check`로 확인. 목록 원본 `addons/addons.src.json`. 시험 애드온 `hello`(켜지면 알림 + 햄버거 버튼).
- 화면: 설정 탭 '애드온 (시험)' 카드(`ui/screens/addonsui.js`). main.js에서 boot.
- 테스트: `tests/addons.test.js`(8), e2e `run-addon-loader.mjs`(리스와 같은 sandbox·CSP에서 실제 blob import), `run-addons-ui.mjs`(PC·모바일 12).
- 고침: v3 api의 getLocalPluginStorage()는 Promise로 와서 `d.setItem is not a function` → await 후 메서드 확인, 없으면 pluginStorage, 값은 문자열로만 저장.
- 고침: 버튼 콜백이 toast 반환값(DOM)을 돌려줘 호스트 복제 실패(`failed to post message to parent`) → 콜백·ctx.toast는 아무것도 돌려주지 않게, hello v0.1.1. 애드온 규칙: api에 넘기는 콜백 반환값은 복제 가능한 값만.
- 고침: 알림(ctx.toast)은 Dusk 창 안에만 떠서 창이 닫혀 있으면 안 보임 → 애드온 ctx에 openDusk(tab) 추가, hello v0.1.2는 버튼을 누르면 설정 탭을 연 뒤 알림.
- 2026-11-06 사용자 실기기 확인: 아이패드(WebKit)에서 받기·켜기·햄버거 버튼·Dusk 열기·알림 모두 됨 → blob import 방식 확정.
- 미확인: Firefox, 호스트별(RisuAI·RisuBard·PocketRisu) 차이, 실제 nativeFetch로 raw.githubusercontent 받기. 실패 시 대체 경로(자기 재조립·nonce script) 아직 없음.
- 다음: 실기기 확인 → 실제 기능 하나(작은 것)를 애드온으로 분리, 공유 코드(`ctx.lib`) 구조.

## 2026-11-05 버그 정리 (2.0.0 애드온 작업 전, 버전 미변경)
- 스크롤 튐: `src/ui/scrollguard.js` `installScrollGuard(win, main)`(app.js에서 설치). 안쪽 영역이 '불러오는 중'으로 짧아지거나 떼었다 다시 붙으면 스크롤이 0으로 가던 문제 — 영역별 마지막 위치를 기억해 되돌림. 사용자가 직접 굴린 스크롤·코드의 scrollTop=0/scrollIntoView는 존중, 버튼·링크 클릭 뒤 3초는 새 영역 되돌리지 않음(화면 이동). e2e `run-scrollkeep.mjs`(NOGUARD=1이면 버그 재현).
- 중복 스위치: 기억 고급(`madv.js` 대화에 넣기)의 사람다운 기억·감정 식음·거짓말 추적 제거(간단 '기억 옵션'에만), 예전 세부(`settings.js` renderGlobalSettings)의 기억 넣기 켜기·확장 기억 넣기 제거(고급 '대화에 넣기'에만). e2e `run-dupes.mjs`(탭별 같은 이름 스위치 검사).
- 미확인: 실기기(세 호스트·모바일 터치 스크롤), 하위 화면(봇 세부 설정 등)의 중복.
- 다음: 애드온 구조(프로젝트 문서 claude/addon-plan.md, 1순위 blob import 로더 PoC).

- 회귀(2026-11-05): `engine/regress.js`(regressSlice·regressCandidates·regressLine, 순수) · `data/regress.js`(createRegressChat: 새 채팅 append+chatPage 이동, risupotWikiScopeId=새 id, 폴더 먼저 쓰고 실패 시 deleteFolder) · `ui/screens/regress.js`(신비 창, .rb-rg 범위 CSS) · 진입: chatmenu `dusk-qt-regress`, people.js 더보기·인물 상세, wikiview 헤더. carried 기록은 at:null(주입 최근 제외 회피)·src/hs 제거(대조 되돌림 회피)·회귀자 ctx=always, memoryinject에 Regression 줄. Erosync 값은 옮기지 않음. 테스트 tests/regress.test.js, e2e run-regress.mjs(22). 실기기 미확인.
- 지난 대화 분석 함께 기록(2026-11-05): memoryrunner `backfillExtras`(settings.backfillExtras 기본 true) → link.backfillPot(묶음 끝 index를 auto.schedule)·backfillPotWait(waitForScope 10분)·backfillPotReady(potState+auto.enabled) — memoryturn rt 시작 시 채움. 끝나면 link.backfillErosync(main.js: Erosync 켜짐+read().people 비었을 때 profile start "full"). Erosync 턴 단위 기록은 planner pending 구조라 과거 재생 불가 → 성향 전체 분석으로 대체. 서버 분석 경로는 함께 기록 안 함. 리수폿 일괄: switches.setPotAll/potAllOn(potBots 초기화).
- 이어서 하기(2026-11-05): 회귀 창에서 전부 고르면 `engine/regress.js continueSlice`(폴더 전체 detach·carried, cursor/runs/undo 등 제외, 위키 scope 교체·automation 제거) → `createRegressChat(mode:"continue")`. UI 전체 선택 버튼(.rb-rg-all), 글자 CONTINUE. e2e run-regress 36.
## 2026-11-05 ProtLink+ 통합 (v1.9.2) — Dusk 방식으로 다시 만듦
- `src/protlink/protlink.js`: 원작자 제공 v1.0.0에서 **Proton 연결부만** 쓴다(`loadProtLinkDriver(api)` → `{G3, Sp, Ln, Pa, PZ, Ot}`; G3({kv}).open(url,signal,pw) → share{list,download,thumbnail}, Sp = 폴더 훑기). 원본 화면·앱 로직은 안 쓴다. `node tools/protlink-prune.mjs --write`로 쓰이지 않는 선언을 걷어 냈다(1089KB→912KB, 이름 기준 도달성이라 더 남기는 쪽으로만 틀림). 번들 6.3MB. 고지 `NOTICES.txt`.
- 업데이트 알림: `src/data/updatetoast.js`(retrytoast 방식, mainDom 권한, 실패 시 false→main.js가 앱 내 toast로 대체) + `engine/protlink.js updateMessage`. 실제 호스트(RisuAI/RisuBard/PocketRisu) 동작은 미확인.
- 순수 로직 `src/engine/protlink.js`(파일 종류·연결 후보 순위·스냅샷 비교), 데이터 `src/data/protlink.js`(링크 저장 `dusk.protlink.links.v1`, 설정 `dusk.protlink.settings.v1`, on 키 `dusk.protlink.on` 기본 켜짐, 확인·받기·연결). 원본 `protlink_plus` 켜져 있으면 시작 안 함.
- 화면 `ui/screens/protlink.js`(관리 탭 `protlink`, 플러그인 아래): 링크 추가(주소 → 파일 확인 → 종류·연결 항목 고르기), 목록(새 파일 배지·받아서 업데이트·확인·연결 바꾸기·이름·해제), 시작 확인 설정. 위젯 `protlink`(연결 항목·새 파일 배지, 누르면 탭 열기).
- 받기: 캐릭터·모듈은 `legacy.startWithFiles(files, {target:{kind,id}})` → 가져오기 창에서 연결 항목이 맨 위 후보(`File.protlinkTarget`, legacy.js `candidatesFor`). 플러그인은 파일 저장만(플러그인 목록 쓰기 불가).
- 테스트: `tests/protlink.test.js`, `protlink-engine.test.js`, e2e `run-protlink.mjs`(38), `run-widgethome.mjs`. 스페셜 땡스에 Erosync·ProtLink+ 추가.
- 미확인: 실제 Proton 링크 열기·받기·비밀번호 링크, 받은 파일의 가져오기 창 후보 순위(실제 .risum/.charx), RisuAI/RisuBard/PocketRisu 실기기, 모바일 실기기. 원본 플러그인 저장소의 링크는 자동 이전 안 됨.
- 참고: `run-app.mjs`(리수폿 탭 없음)·`run-tabs.mjs`·`run-hubs.mjs` 첫 항목은 이 작업 이전부터 낡아서 실패/중단.

## 2026-11-05 Erosync 검토 탭·NSFW 기본 칸 (v1.9.2)
- 엔진 `review.list/act`(duskReviewList/Act) → 컨트롤러 `review(op,id)` → `erosyncreviewui.js`(검토 탭). 선호 후보(preferenceState)는 검토 대상 아님.
- 기본 developmentMode = standard_auto(저장값 없는 사용자만 영향). 극단 행동 수위 select는 NSFW+에서만.
- NSFW 탭은 정보 없어도 기본 칸(personv2 `nsfw()`, `.rb-nsfw-base`). 파일 내보내기·불러오기는 인물 위키 ‘더보기’(`peopleMenuItems`).
- 미확인: 실제 호스트(RisuAI/RisuBard/PocketRisu)·실채팅에서 검토 반영/무시, 모바일 실기기 화면. `src/erosync/tape.js` 미사용(삭제는 지시 시).

## Erosync 전체 이전 — 1단계(저장·이전) 완료, 다음은 2단계
- 결정: 저장 키는 원본과 같은 `erosync_*`를 그대로 쓴다(`dusk.ero.v1.*` 이름 변경 안 함). 원본 사용자의 프로필·세션·봇 설정은 복사 없이 이어진다. 기기별 설정(`getLocalPluginStorage`)만 따로일 수 있음.
- `src/data/erosyncmigrate.js` `scanOriginalErosync(api)` — 원본 기록 개수 감지(읽기 전용, 삭제 없음). 테스트 `tests/erosyncmigrate.test.js`.
- 원본 플러그인이 켜져 있으면 시작 막는 동작 유지.
- 2단계 일부 완료: 장기 기억 홈에 "Erosync" 줄(`#rb-mem-go-erosync`, 관계도 줄 옆) → `memory` page `"erosync"`(`erosyncpage.js`: 원본 기록 감지 문구 + 기존 켜기 카드). 홈의 예전 카드는 제거.
- 수위 카드 완료: `erosynclevel.js`(SFW/NSFW/NSFW+, 극단 행동 수위 6단계, NSFW+ 재검사). 엔진 쪽 연결부 `content.get/set`(erosync.js, 허용 키만) → `data/erosync.js content(patch)`.
- 집착 방지 완료: 엔진 `duskGuard`(집착성 상한 clamp + 같은 대상 연속 목표 턴 초과 시 쉬는 턴 동안 pause, `commitPlannedGoals`/`effectiveProfileForDirector`), 저장 키 `dusk.erosync.guard`, 카드 `erosyncguard.js`. 기본 꺼짐.
- 인물 위키 NSFW 탭 완료(상세 정보와 기록 사이, 항상 보임): `personv2.js nsfw()` — Dusk 월경·임신(`parts.adult.cyc`), 성적 욕망·이상성향 후보(`wikiPanel(env,doc,{adult:true})`, 일반 패널에서는 제외), Erosync 성적 항목(`eroNsfwCard`, 켜짐일 때만). 상세 정보의 Erosync 카드는 8축만.
- 데이터 이전 구현 완료: `data/memoryfile.js`(buildMemoryFile/readMemoryFile/applyMemoryFile/clearErosyncData, 파일 kind `dusk-memory-data` v1), `memoryfileui.js`(장기 기억 홈 `#rb-mem-more` 더보기 → 내보내기·불러오기, 위험 구역 `#rb-erosync-clear`). Erosync 켜짐이면 잠깐 멈췄다 다시 켬. 테스트 `tests/memoryfile.test.js`.
- (결정 기록) Erosync "데이터"는 별도 카드 없이 장기 기억 고급의 설정 내보내기·가져오기(`advanced.js`)와 위험 구역 초기화(`madv.js`)에 합친다(Erosync가 꺼져 있어도 저장된 값은 남아 있으므로 엔진 `exportBackup`을 쓰지 않고 저장소의 `erosync_*` 키를 직접 읽고 쓴다. 내보내기에 항상 포함, 가져오기는 같은 키로 복원, 초기화에 "Erosync 값도 지우기" 선택[기본 해제, 켜져 있으면 먼저 끔]. 채팅별 기록은 `keys()` 지원 호스트에서만 찾음).
- AI 제공자 → Dusk 모델 허브 연결 완료: 엔진 `runProviderOnce`에서 기본 제공자(risu)이고 `host.runAI`가 있으면 그쪽으로(main.js `host.runAI` = Dusk `runAI`, stage `erosync-<role>`, noUserPrompts). Erosync 자체 AI 설정에서 다른 제공자를 고른 사람은 그대로 그 경로. 미확인: 실제 모델 호출·동시 호출 충돌(원래 risu 경로의 busy/preempt 처리는 거치지 않음).
- 월경 주기 합치기(방식: Dusk 우선): Dusk ‘월경·임신 기록’(features.openness.cycle && sexualDesireEnabled)이 켜져 있으면 엔진 `cycleOff()`가 참이 되어 Erosync 자체 주기가 쉰다(`flags.set({duskCycle})`, `createErosync cycleProbe` 30초마다 확인). 저장값은 건드리지 않고, Dusk를 끄면 Erosync 주기가 다시 일한다. 미구현: Dusk 날짜를 Erosync 주기 계산에 먹이는 것.
- 동작·분석 / 프롬프트 카드 완료: 엔진 연결부 `config.get/set`(허용 키 11개, normalizeConfig가 범위 정리)·`prompts.get/set`(promptOverrides, 칸 id·갈래 검증) → `data/erosync.js config()/prompts()` → `erosyncconfig.js`·`erosyncprompts.js`. 실제 엔진 대상 테스트는 `tests/erosync-vendor.test.js` 마지막 항목. 이펙트·소리·인트로·화면 배율 등 화면 설정과 시험 도구·초기화·고급 항목은 옮기지 않음(원본 창).
- 원본 UI 제거는 보류: erosync.js 2.6MB 중 화면 코드(약 26000~36800줄, 0.8MB)에 프로필 만들기·분석 실행·값 고치기·비하인드·시험 도구가 있고, Dusk NSFW 탭은 아직 읽기 전용이라 지금 지우면 기능이 사라진다. 먼저 NSFW 탭에 직접 고치기·AI 값으로·다시 분석 연결부를 만든 뒤 제거할 것(이펙트·소리 코드는 이미 쓰지 않음: tape 비움).
- 남은 일: 세 호스트 실기기 확인, 실제 모델 값 확인. (UI·카드·NSFW 탭·원본 UI 제거는 끝)
- 리수폿 성인 항목 기본값은 켜짐 유지(`src/engine/pot/settings.js:163`).

## 2026-11-04 Erosync 2차: 위키·관계도 연동 + 기억 방식 기본값 (버전 미변경)
- **원본 UI 제거(완료)**: `tools/erosync-prune.mjs`(acorn 도달성 가지치기)로 `src/erosync/erosync.js`에서 설정 창·이펙트·소리·관계망·열기 진입점(725문장, 982KB)을 걷어냄. 스텁: scheduleUiRefresh/uiWorkSchedule/openSettingsPanel/renderSettingsApp/scheduleCompatibilityUiRefresh. `ctx.openErosync`·`erosync.open`·`host.openRelmap`·설정 항목 등록 삭제. 엔진 본문을 다시 갱신할 땐 원본에 같은 명령으로 재적용. `tape.js`는 이제 미사용(삭제는 사용자 지시 대기). 번들 5.97→5.35MB.
- **Erosync 카드 위치**: 접힌 ‘설정/세부 설정’ 안(`settings.js` body)에 있어 안 보였음 → `mhome.js` `settingsCards`가 만들어 ‘기억 옵션’ 바로 아래(main 칸)에 둠(간단·고급 모드, 채팅 유무 모두). `settings.js`에서는 뺌.
- **리수폿 사용 스위치 이동**: `autotrackingbox.js`(고급 → 자동 기록 · 인물 추적)에서 빼서 `mhome.js` `settingsCards`의 ‘기억 옵션’ 박스 맨 아래로(열린 채팅이 있을 때만; `M.switches.setPot(cur.chaId, v)`, 상태는 `sw.pot.on`). 열린 채팅이 없으면 안 보임.
- **기억 방식 기본 `fast`→`accurate`**: `DEFAULT_SETTINGS.flow.mode`(memorystore.js)·`flowOf`/`setPotGlobal`/`stepsOf` 폴백·설정 화면(flowsettings)·시작 안내(setup)에서 ‘더 정확하게 (권장)’을 앞에. `DUSK_FOLLOW`에 `"flow.mode": { old: ["fast"] }` 추가 → 기록(`settings.edited`)이 없는 예전 fast는 새 기본으로 따라감. **직접 고르는 두 곳(flowsettings·setup)은 `noteEdits`로 `flow.mode`를 직접 수정으로 기록**(안 하면 고른 fast가 다음 읽기에 accurate로 되돌아감). 테스트 `memoryturn.test.js`의 `turnOn`·fast 직접 설정은 `edited`에 `flow.mode`를 넣도록 고침.
- **읽기 연결부**: 본체 반환 객체에 `read()`(= `duskReadSnapshot`)·`open()` 추가. `read()`는 원본 프로필 화면 경로(`getUiContext`→`contextProfiles`→`uiProfileViewOf`)를 그대로 써서 현재 봇·채팅의 인물(8축 원값/현재값·성적 축·선호·판정)·목표·경쟁·관계를 일반 JSON으로 돌려줌(3초 캐시, 쓰기 없음). `getUiContext`는 원본 UI 경로라 카탈로그 갱신 등 부수 효과가 있음(위키를 열 때만 호출). 컨트롤러 `read()/open()`(꺼져 있으면 `{ok:false, reason:"off"}`/false). `app.ctx.openErosync`는 Dusk 창을 먼저 닫고 연다(같은 iframe).
- **순수 함수** `src/engine/erosyncview.js`: `eroPerson`(이름·별칭이 정확히 같고 유일할 때만 맞춤)·`eroAxes`·`eroAdult`(SFW·비인물이면 null)·`eroGoalsOf`·`eroPair`·`eroRelmapLayer`·`eroRelmapData`(관계도 데이터에서 Erosync 층만 남김, `noUser`).
- **위키(1단계, 읽기만)**: `memory/erosyncwiki.js` + `personv2.js` — 요약 ‘지금 노리는 목표’, 관계 ‘Erosync 목표·경쟁’(Dusk 상대가 없으면 Erosync 상대별 카드), 상세 정보 ‘Erosync 성향’(8축, 바뀐 축은 옅은 막대로 원래 값, 성인 항목은 `<details>` 접힘). Erosync 꺼짐·이름 안 맞음이면 칸 없음. 고치기는 ‘Erosync에서 고치기’→Erosync 화면(저장은 `erosync_*` 그대로). **2단계(저장을 `dusk.mem.v3.*`로 옮기기)와 기록 탭 ‘성향 변화’는 미구현.**
- **관계도**: `relmap.js`에 ‘Erosync 목표·경쟁만 보기’ 칩(Erosync 켜짐일 때만). 인물은 이름·별칭으로 위키와 맞추고 못 맞춘 인물 수는 토스트. `canvas.js` `setData`가 `map.noUser`면 {{user}} 선을 만들지 않음. Erosync 화면의 ‘관계망’ 탭은 `bootErosync(api, host)`의 `host.openRelmap`이 있으면 안내 화면으로 바뀌어 `st.relmap.eroOnOpen`을 세우고 관계도를 열어 자동으로 Erosync 층을 켬(원래 은하 화면은 호출 안 됨, 코드만 남음).
- **배경음 제거**: `tape.js`는 `null`로 비움(본체가 문자열이 아니면 건너뜀) → 번들 7.1MB→5.9MB. 저장 복구 화면은 body 전체 대신 `.es-shell/.es-app`만 비움(Dusk 화면 보존).
- **겹치는 기능 정리(결과)**: ① 관계망 → Dusk 관계도로 일원화(위). ② 인물 성향 화면 → Dusk 위키 칸으로 읽기 연동(Erosync 자체 프로필 화면은 편집용으로 유지). ③ **월경 주기**: Dusk(`openness.cycle`, pot 코드 `cycle-tracking.js`는 자동 생성·수정 금지: 날짜 기반 프로그램 계산·임신 판정·위키 기록)와 Erosync(`cycleEnabled`: AI 관찰·장면 판단 반영)는 강점이 달라 한쪽을 자동으로 끄지 않고, **둘 다 켜지면 Erosync 카드에 겹침 안내**만 띄움. ④ **AI 제공자 설정**: Erosync는 자체 AI 탭(기본 ‘RisuAI 보조 모델’)을 유지. Dusk 모델 허브 연결은 `runProviderOnce`(erosync.js `providerId` 분기)에 `dusk` 제공자를 추가하면 됨 — 미구현.
- 테스트: `erosyncview.test.js`(5) · `erosync.test.js`(+read) · `erosync-vendor.test.js`(+read·관계망 분기) · e2e `run-erosync-ui.mjs`(PC·모바일 28: 관계도 버튼·자동 켜짐·위키 3탭·고치기 호출) · `run-erosync.mjs`(+겹침 안내). 
- 못 한 것/미확인: 세 호스트 실기기, 실제 모델로 `read()` 값(축·목표) 채워진 상태, `getLocalPluginStorage`가 플러그인별로 나뉘는지(원본 Erosync 데이터 이어받기), Erosync 화면이 Dusk 창과 같은 iframe에서 겹칠 때 실제 모양(Dusk 창을 닫고 여는 것까지만 구현).

## 2026-11-04 Erosync 격리 이식 (V0.9.1, 버전 미변경; CHANGELOG는 ‘(개발 중) v1.9.2’ 섹션)
- 원작자에게 제공받은 `Erosync V0.9.1.js`(36.8k줄, api 3.0)를 위젯 홈처럼 격리 이식. 기억 설정(전체 설정)의 ‘Erosync (NSFW 장면 강화)’ 카드에서 켜고 끔(키 `dusk.erosync.on`, 기본 꺼짐). **비용 안내 문구 포함**(`EROSYNC_COST_NOTE`). 성인 인물 한정 문구·검사는 사용자 결정으로 넣지 않음(Erosync에 원래 없음).
- 구조: `src/erosync/erosync.js`=원본 본문 그대로 + 3곳만 변경(머리말 `//@` 제거, 즉시실행 함수→`bootErosync(api)`, `R`을 api 프록시로 바꿔 `onUnload`를 가로챔 → 끌 때 `dispose()`가 원본 정리 함수를 부름), `tape.js`=배경음 base64 분리(886KB). `src/data/erosync.js`=컨트롤러(`createErosync`, 본체는 켤 때만 `import()`), `src/ui/screens/memory/erosyncui.js`=카드, `main.js`에서 `app.ctx.erosync`로 연결·`boot()`.
- 원본 `erosync` 플러그인이 켜져 있으면 시작하지 않고 안내(같은 요청 이중 주입·같은 저장 키 방지). 요청 훅(`addRisuReplacer`)이 없으면 시작 안 함. 켜기 실패하면 스위치를 되돌리고 저장값도 off.
- Erosync 자체 UI(채팅 ‘에로싱크’ 버튼, 리스 설정 ‘Erosync’ 항목, 관계 그래프)는 원본 그대로 동작. Dusk 주입(`[Dusk Memory]`)과는 별도 `beforeRequest` 훅 두 개가 나란히 돎(마커가 달라 서로 안 지움).
- 번들 크기 4.9MB → 7.6MB(+2.7MB) → 배경음 제거 뒤 5.9MB. 빌드 경고 1건은 원본의 중복 키 `model`(src/erosync/erosync.js 3890, 원본도 동일).
- 테스트: `tests/erosync.test.js`(컨트롤러 7) · `erosync-vendor.test.js`(실제 본체를 가짜 api로 올려 훅 등록·해제, 지문 5) · e2e `tests/e2e/run-erosync.mjs`(PC·모바일 14). npm test 1013 pass / 9 skip / 0 fail, check 동일함.
- 못 한 것/미확인: 세 호스트 실기기(특히 `getLocalPluginStorage`가 플러그인별로 나뉘면 원본 Erosync의 기존 데이터가 안 보일 수 있음 — 기존 사용자는 확인 필요), Erosync 설정 화면이 Dusk 창과 겹칠 때의 화면 겹침, 켜진 상태에서 Dusk 기억 훅과의 순서·토큰 합산. 비용은 안내 문구만(호출 수 제한 없음). 안내서(`docs/site/guide/memory.html`)·NOTICE.md 갱신함, CHANGELOG는 버전 지시가 없어 안 건드림.

## 2026-11-04 도구 → 용량 측정 (RisuMeter 참고, 버전 미변경)
- 사용자가 준 `risu-meter.js`(v0.6.0)를 분석해 **읽기 전용 측정 부분만** 새로 씀(코드 이식 아님 → NOTICE 불필요, 스페셜 땡스에 `RisuMeter`만 추가: tools.js `THANKS`, README, 안내서 start.html). 버린 것: 연결 편집 모달(전체 `setDatabase` fallback 위험 — 연결 편집은 기존 `modlinks.js`), 바로가기 4종, 자체 CSS·테마, 저장 방식 감지·전송/원본 기준 전환(추정 상수 의존).
- 구조: 순수 `src/engine/sizemeter.js`(바이트·분해·렌더 진단·리포트) / 수집 `src/data/sizemeter.js`(`scanSizes`) / 화면 `src/ui/screens/sizemeter.js` + `sizemeter/css.js`(`SIZE_CSS`, styles.js에서 합침) / 진입 도구 탭 '확인·복구' 행 `rb-tool-sizemeter`(`ctx.go("tools","sizemeter")`).
- 읽기: 봇은 `characterOrder`로 순서를 얻고 `getCharacterFromIndex`를 4개씩 읽자마자 `measureCharacter`로 크기만 남기고 버림(전체 `getDatabase(['characters'])` 안 씀). 채팅은 한 번만 직렬화. 모듈·플러그인은 한 번의 `getDatabase`. Dusk가 꺼 둔 모듈(`rbm:disabledModules:v1`)은 `parked`로 포함하고 그 키는 저장소 목록에서 뺌(중복 방지). 저장소는 `storageKeyList`+`storageGet`을 6개씩.
- 활성 판정: 글로벌(`enabledModules`) · 캐릭터 연결 · 채팅 연결 · 네임스페이스(`moduleIntergration`) 중 하나. 없는 모듈 id(고아)는 캐릭터의 '연결된 모듈'에서 제외.
- 렌더 진단 개선점: display 핸들러 **호출 범위 안**의 `getDatabase/getChar*`만 '고부하'(원본은 스크립트 전체). 주석은 지우고 문자열 안 `//`는 유지. 핸들러를 이름으로만 넘기면 고부하로 단정 안 함(score 2). 화면 감시는 `getRootDocument`+`MutationObserver`/`createMutationObserver`. 모듈은 Lua editDisplay·display 트리거·editdisplay 정규식(8개 이상이면 개입).
- 테스트 `tests/sizemeter.test.js`(16) · `sizemeter-data.test.js`(6, 동시 읽기 ≤4·쓰기 0·취소·저장소 실패), e2e `tests/e2e/run-sizemeter.mjs`(PC·모바일 28개). `run-work.mjs` 기대값을 도구 행 5개·땡스 8줄로 고침(땡스는 이전부터 낡은 값이었음).
- 못 한 것/미확인: 세 호스트 실기기에서 측정 시간·메모리(특히 큰 봇 수백 개), 호스트가 `getCharacterFromIndex`에 채팅 스텁을 줄 때의 크기 해석(스텁이면 채팅이 작게 나옴 — 화면 문구는 'JSON 크기 기준'), 기타 설정(페르소나·CSS)·프롬프트 프리셋은 측정 안 함.

## 2026-11-04 위젯 홈 원본 v1.0.34 병합
- 방법: 원본 v18·v34에 같은 1단계 변환(scratchpad의 port 스크립트)을 적용한 뒤 `git merge-file`로 우리 수정과 3방향 병합. 충돌은 core(themePreset·dusk + photoSlotsRevision), widget-layout(IDS 14개: 원본 realm·photo2·photo3 + Dusk 5개, ORIGINAL 기준 예전 배치 허용), home.js 6곳(툴바 옵션·extras 삽입·Editor 문서 어댑터·realm import·hideBox·dispose)을 손으로 합침. style.js는 v34 CSS로 다시 만들고 우리 수정(overflow-x:clip, overscroll 제거, 편집 CSS) 재적용.
- 새 `lib/realm.cjs`: 소개 창을 Shadow DOM에 붙임(`getRootNode`), 홈 영역 찾기는 전역이 없으면 `home-layout.cjs` require(실패해도 무시). 사진 2·3 파일 입력 복제본도 `sr`에 붙임. 포켓리스 문구 2곳 중립화.
- 원본 테스트 test_photos·test_realm·test_realm_download·test_realm_mobile 이식(`tests/widgethome-*.test.cjs`). test_realm의 dock 기대값은 우리 설정 시트(`openSheet`)로 바꿈.
- 다음에 원본이 또 오면: 같은 방법(1단계 변환 → merge-file). 변환 스크립트는 리포에 없음 → `HandOff`에 옮길지 결정 필요.

## 2026-11-04 채팅 메뉴 버튼 id
- `memorybutton.js` registerButton에 `id:"dusk-memory-button"`, 메인 햄버거 버튼 `id:"dusk-atelier-open"`. 포켓리스의 떠 있는 버튼 위치 옮기기·기억이 id 기준이라는 추정(기기 확인 필요).

## 2026-11-04 위젯 홈 설정 시트·색 테마
- `src/widgethome/sheet.js`: `PRESETS`(18개, 앱 팔레트 형식) · 시트 HTML/CSS · `createSheet`. 위쪽 설정/홈 꾸미기·독 홈 꾸미기·제목 연필이 시트를 연다(제목 연필은 홈 탭). 바꾸면 `setPrefs`로 바로 저장.
- 색: core settings에 `themePreset`. `applyColors`가 리스 색을 따르지 않으면 `presetById(themePreset).base`를 앱 팔레트처럼 써서 모든 위젯에 적용. ‘위젯마다 직접’ = themePreset 비움 + 예전 꾸미기 창.
- Dusk 설정 카드의 위젯 디자인·자동 열기·꾸미기 버튼은 사용자 요청으로 뺌(위젯 홈 안에서 바꿈).

## 2026-11-04 위젯 홈: 사이드바 옆 배치·Dusk 디자인
- `lib/home-layout.cjs` `mainPane()`: 포켓리스 홈이 아니면 `.risu-sidebar/.rs-sidebar` 오른쪽의 가장 큰 본문 요소를 홈 자리로(사이드바를 품은 감싸개 제외). `found.generic`이면 관련 링크·네이티브 컨트롤 안 씀. 프레임 찾기는 `iframe[srcdoc*="dusk-widgethome-open"]`(원본 플러그인과 구분), 속성 접두사 `x-dusk-wh-`. **리스·리스바드의 실제 클래스명(`.risu-sidebar`)은 기기 확인 필요**(PocketRisu 원본 코드가 쓰던 이름).
- `lib/auto-home.cjs` `isHome`: 포켓리스 제목이 없어도 캐릭터 미선택(index<0)+설정/대화상자 없음이면 홈.
- 바로 열기는 자동 감지 연결(`inst.ready()`, 최대 2.5초)을 기다린 뒤 아직 안 떴으면 연다.
- `dusk-style.js`: 설정 창 공통 스타일(스위치·알약 라디오·대화상자)과 `data-surface="dusk"`. surface 값 navy/glass/dusk. 대화상자 바깥 클릭 닫기. 인스턴스 `getPrefs/setPrefs/openSettings` → Dusk 카드(디자인 segmented·홈 자동 열기 스위치·위젯 꾸미기 버튼).
- e2e `tests/e2e/run-widgethome-host.mjs`(가짜 SafeDocument로 사이드바 옆 배치·캐릭터 선택 시 닫힘·홈 복귀 시 다시 열림·사이드바 크기 추적·Dusk 디자인·설정 창).
- 남은 것: Dusk 디자인에서 음악 재생 버튼·시계 바늘·하단 독 활성색 등 원본 고정색 일부는 파란색 그대로.

## 2026-11-04 위젯 추가·크기 조절·스크롤 유지
- 새 위젯 `src/widgethome/extras.js`(HTML·CSS·동작·순수 함수): dusk·dday·timer·dice·stats. `widget-layout.cjs` IDS 11개, `ORIGINAL`(6개)만 있으면 예전 배치로 인정하고 없는 새 위젯은 맨 아래에 붙임. 저장 키 ddays·dice·visits(같은 접두사). Dusk 바로가기는 `createWidgetHome({openDusk})` → main.js `app.open({tab})`.
- 크기 조절: hit의 오른쪽 아래 28px를 마우스로 잡으면 resize, `follow()`가 width/height calc로 따라감. 스냅 히스테리시스 0.65칸, 끄는 동안 격자 min-height 고정(스크롤 되먹임 방지), 가장자리 스크롤 48px·거리 비례.
- 스크롤 유지: `ui/dom.js` `replace()`가 `data-keep-scroll`(app main) 안에서 같은 화면(`data-view`=tab|sub, 첫 자식 data-page/class 같음)을 다시 그리면 `.rb-scroll`·main 스크롤을 복원(불러오는 중 화면을 거쳐도 기억).
- 관계도: `.rb-rm`에 padding(18px 22px, 모바일 12px 16px).
- 테스트 `widgethome-extras.test.js`, e2e 위젯 49개(크기 조절·되돌이 깜빡임·새 위젯·Dusk 바로가기).

## 2026-11-04 위젯 홈 수정(속도·스크롤·드래그·바로 열기)
- 스크롤: `:host`에 overflow-x:hidden/overscroll-behavior를 주면 호스트가 스크롤 상자가 돼 휠이 문서로 안 이어짐 → `overflow-x:clip`만 사용(style.js 머리 주석 참고). e2e가 휠 스크롤을 확인.
- 속도: `open()`이 목록(`reloadCatalog`)을 기다리지 않음(60초 안 캐시면 생략), `themeFollower.refresh`·`auto.configure`도 비동기. boot 때 `restore()`→`reloadCatalog` 미리 읽기. 느린 가짜 호스트(getDatabase 1.5초)에서 열기 1987ms→213ms.
- 바로 열기: `data/widgethome.js` `boot()`가 시작 뒤 `inst.open()`(키 `dusk.widgethome.onload`, 기본 켜짐, 카드에 스위치).
- 드래그: `lib/layout-editor.cjs` — `layout-hit`에 마우스·펜 pointerdown→`begin(move)`, `follow()`가 transform으로 손을 따라가고 `release()`가 놓을 때 해제(CSS transition으로 스냅). 터치는 hit이 `touch-action:pan-y`라 스크롤과 충돌하므로 ⠿ 손잡이만.
- 문구: h1 ‘위젯 홈’, `.related-links`는 `onPane`(포켓리스 홈에 겹칠 때)에서만 표시.
- 자동 열기(inline) 안 되는 원인 후보: 호스트의 화면 접근(`getRootDocument`) 권한이 Dusk 플러그인에 없을 때. 카드의 안내 줄과 위젯 홈 설정의 `.auto-status`에 이유가 뜸. 기기 확인 필요.

## 2026-11-04 {{user}} 표시·집단 이름 걸러내기
- `memory/common.js` `avatar`·`isMe`·`shownName`: {{user}} 동그라미는 `userLabel()` 첫 글자 + `data-me`(강조색, styles.js `.rb-mem-av[data-me]`). `people.js` 카드에 `me` 클래스·‘나’ 배지·맨 앞 정렬, 상세 제목도 표시 이름.
- `engine/collective.js` `isCollectiveName`/`COLLECTIVE_RULE`: 반·학년·동급생·…들 같은 집단 이름. 지난 대화 분석(`memoryprompt.js` 규칙 + `memoryapply.js` 필터)과 위키 writer(`tools/pot-patches.json`에 writer-prompt.js 패치 2개: import + 요청의 `dusk_character_rule`)에 적용. 원본 pot 소스가 없어 pot-split 재생성은 못 돌려 봄 → 다음에 원본이 있으면 패치 일치 확인.
- 로어북 읽기: `writerSearchExistingLore`는 이미 기본 켜짐(기존 인물을 찾는 용도라 집단 이름을 막지 못함). 그래서 규칙+필터로 처리.
- 테스트 `tests/collective.test.js`, e2e `tests/e2e/run-useravatar.mjs`.

## 2026-11-04 위젯 홈 이식 (PocketRisu 위젯 홈 v1.0.18, 격리 이식)
- 원본(사용자 제작, zip)을 `src/widgethome/`로 옮김: `lib/*.cjs`(원본 모듈 14개, require 경로만 .cjs로), `style.js`(원본 style.css의 :root/html/body → :host, `:host([hidden])` 추가), `home.js`(원본 view.js를 `bootWidgetHome(api, hostOpts)`로). 원본 대비 바뀐 곳은 home.js 안에서 `sr`(shadowRoot)·`hostEl`·`showBox/hideBox`·`dispose`를 찾으면 돼요. layout-editor에는 `document:{createElement, querySelector→sr}` 어댑터를 넘김.
- 격리: 문서 body에 `<div data-dusk-widgethome hidden>` + Shadow DOM. 위젯 CSS는 Dusk 화면에 새지 않음(e2e로 확인). 같은 플러그인 iframe을 번갈아 쓰므로 Dusk 창을 열기 전 `widgetHome.yieldToDusk()`로 위젯 홈을 닫음(`main.js`에서 `app.open` 감쌈). 위젯 홈을 Dusk에서 열 때는 `ctx.openWidgetHome()`(Dusk 닫고 열기).
- 켜고 끄기: `src/data/widgethome.js` `createWidgetHome`(키 `dusk.widgethome.on`, 기본 꺼짐). 설정 탭 맨 위 카드(`devtools.js` `widgetHomeCard`, 고급 모드 아니어도 보임) + 도구 화면 ‘위젯 홈’ 행. 끄면 `dispose`가 호스트 제거·메뉴 버튼 해제(`unregisterUIPart`).
- 메뉴 버튼 id `dusk-widgethome-open`(원본의 `pocketrisu-basic-home-open`과 다름). 원본 플러그인(`pocketrisu_basic_home`)이 켜져 있어도 Dusk 쪽이 그대로 동작하고, 카드에 끄라는 안내만 뜸. 저장 접두사 `pocketrisu.basic-home.v1.` 그대로라 기존 데이터를 이어 씀.
- 호스트 대응: 저장은 `getLocalPluginStorage`→`pluginStorage` 대체(원본 동작). `getRootDocument`·`createMutationObserver`가 없으면 자동 열기만 못 하고 메뉴 버튼은 됨(e2e: 최소 api에서 열림·경고창 없음). 자동 열기 감지(`auto-home.cjs` `isHome`)는 PocketRisu 홈 화면의 ‘PocketRisu’ 제목 + ‘Related Links/관련 링크’ + `getCurrentCharacterIndex()<0` 기준이라 **리스·리스바드에서는 화면이 달라 자동으로 안 열릴 수 있음(기기 확인 필요)**.
- 테스트: `tests/widgethome-*.test.cjs`(원본 4개 이식) · `widgethome-ctrl.test.js`(컨트롤러 9) · e2e `tests/e2e/run-widgethome.mjs`(격리·열기/닫기·정리·최소 api·설정 카드·도구 행, PC/모바일).
- 못 한 것: 세 호스트 실제 기기 확인(특히 홈 영역 배치·자동 열기·음악 파일 저장), 원본 design.js의 Butter Home v8 출처 라이선스 확인(NOTICE.md에 메모).

## 2026-11-04 프로바이더는 실험 기능으로만 노출
- `prefs.ui.experimental`(설정→실험 기능, `devtools.js` `experimentalCard`). 꺼짐이면: provider 탭 숨김(`tabs.js` `exp`·`tabHidden`), 꾸미기는 원래 자리(큰 카드), registrar·Dusk 자체 AI 경로 모두 막음(`createProvider({allowed})`, main.js `providerRef.exp`). 켜면 꾸미기는 도구로 이동(`hideWhenExp`). 한 번 등록된 이름은 리스를 다시 열 때까지 남음(removeProvider 없음).

## 2026-11-04 프로바이더(Dusk provider) 1차 구현 (버전 미변경, 미커밋 → 이 커밋에 포함)
- 계획 문서: 프로젝트 문서 `claude/provider-plan.md`. CPM v1.99.7·LBI-pre34-plus는 **기능·구조 분석만** 했고 코드는 가져오지 않음(CPM은 분석만 허락받음, UI·설정 가져오기 제외).
- 구조: 순수 `src/engine/provider/`(catalog·sse·messages·build·repeat·keypool·chain·cost·profile·transforms·tools·translate), 호스트 연결 `src/data/provider/`(keyvault·store·transport·gemcache·risutools·runner·toolexec·models·register·index), 화면 `src/ui/screens/provider.js`+`provider/{more,ui,css}.js`.
- 화면 이동: `look`(플러그인 꾸미기) 탭은 `hide:true`로 목록에서 숨기고(id 유지: 위쪽 팔레트·설정 링크 그대로) 도구 화면에 행 추가, 작업실 큰 카드는 `provider`. 숨김 필터는 app.js 3곳·sectionhome.js.
- Dusk 자체 AI 연결: 용도 `analysis` 프로필 지정 시 `engine/runai.js` `duskPickFor`가 보조 모델 호출을 프로필로 보냄, `modelhub.js` `serverModelOf`는 `provider.serverModel`(Vertex·Responses는 서버 직접 호출 불가 → 중계).
- (2026-11-04 화면에서 제거) 도구·검색·번역기 탭은 사용자 요청으로 화면에서 뺌. 엔진·runner·risutools·translate 코드는 그대로 남아 있고 설정 `tools.enabled`/`translator.enabled`가 기본 꺼짐이라 동작하지 않음(필요하면 more.js에 탭을 다시 달면 됨, git 이력 참고).
- 번역기 다듬기는 runner `handle`에서(서식 보호 토큰·용어집·안내문). `req.__purpose`/`req.__profile`로 용도·프로필 강제.
- 쓰기 도구 안전장치: 설정에서 따로 켬 · 매번 확인 · 바꾸기 전 백업(실패하면 중단, 되돌리기 목록에 뜸) · 요청당 3번. (웹 도구와 같은 요청에서 쓰기 막기는 **의도적으로 넣지 않음**, 화면에 경고 문구만.)
- 검증: provider-engine 29 · provider-runner 26 pass, e2e `run-provider.mjs` PC·모바일 통과. `run-look`은 꾸미기 진입을 `__app.ctx.go("look")`로 바꿈. `run-app.mjs`·`run-hubs.mjs`(기억 개요 3줄)는 변경 전에도 실패하던 낡은 기대값.
- **못 한 것/미확인**: ① 호스트 `addProvider` 실제 동작(RisuAI·RisuBard·PocketRisu) ② 실제 공급자 계정으로 호출 ③ iOS 백그라운드 ④ Bedrock·NovelAI 연결 ⑤ 배치(Anthropic·OpenRouter) ⑥ 참고자료 PDF 변환 ⑦ Cellar 경유 대화 전달(서버 분석만 연결됨) ⑧ 키 암호화·동기화 ⑨ 웹 검색 키는 pluginStorage(동기화될 수 있음) ⑩ Cellar 쪽 시험 추가 없음.
- 메인/보조: `cfg.subProfileId`(profile.js). resolve: 메인=봇별→메인, 그 밖=용도 지정→보조→메인. `analysisPick`(index.js)은 analysis 지정 또는 보조가 있을 때 Dusk 자체 AI를 프로필로 보냄(둘 다 없으면 기존 보조 모델 경로).
- OpenRouter 공급자 순서/폴백 입력(provider.js, `params.provider.{order,allow_fallbacks}`), 프리셋은 params 객체 값을 안쪽 키만 넣고 뺌(presets.js).
- 생각 강도: `thinking.effort` ∈ ""(안 보냄)·none·low·medium·high·xhigh 하나로 통일(build.js: OpenAI 그대로 / Claude 적응형+output_config, none이면 생각 끔 / Gemini 3=thinkingLevel·2.5=thinkingBudget 0). `mode`·`budget`은 고급의 토큰 예산용으로만 남음.
- 빠른 설정 프리셋 `engine/provider/presets.js`(프로필 params·headers·tier에 넣고 뺌, anthropic-beta는 쉼표로 겹침) + 연결 카드 모델 검색(화면 안에서만 거름). 프리셋을 늘리려면 PRESETS 배열에 항목 추가.
- 안내서 `docs/site/guide/provider.html` 추가, CHANGELOG는 v1.9.1 섹션에 적음(버전 올릴 때 옮길 것).

---

## 2026-11-04 기본값 변경 (버전 미변경)
- 기억 넣기 기본값: 목표 2000 · 상한 8000 · 이야기 요약 2000 토큰 (`data/memorystore.js` DEFAULT_SETTINGS, `engine/memoryinject.js` 대체값).
- 기존 인물 로어북 검색(`writerSearchExistingLore`) 기본 켜짐: 생성물 `engine/pot/settings.js`는 `tools/pot-patches.json` 패치로 바꿈(직접 고치지 말 것).
- **직접 안 바꾼 값은 기본값을 따라감**: `engine/defaultfollow.js`(`followDefaults`·`noteEdits`, 표 `DUSK_FOLLOW`·`POT_FOLLOW`).
  - Dusk 설정: 읽을 때 `memorystore3.js` `withFollow`가 적용, 직접 바꾼 키는 `settings.edited`에 기록(`ui/screens/memory/settings.js` save에서 `noteEdits`). 기록이 없던 예전 사용자는 값이 예전 기본값(1200/2500/600)이면 새 기본값으로, 다르면 직접 바꾼 것으로 기록해 지킴.
  - 리수폿 설정: `data/potstorage.js`가 읽을 때 적용, 저장 때 바뀐 키를 `idx.pot.edited`에 기록.
  - 기본값을 또 바꿀 때: DEFAULT_SETTINGS(또는 POT_DEFAULTS)를 고치고, 표의 `old`에 이전 기본값을 추가.
- 테스트 `tests/defaultfollow.test.js`. 검증: npm test 846 pass / 0 fail, build·check "동일함 (v1.9.1)", e2e smoke·memed 통과. `run-app.mjs`는 변경 전에도 같은 오류(`reading 'click'`)로 실패(기존 문제).
- 이 브랜치의 package.json은 아직 1.9.1. CHANGELOG는 맨 위 v1.9.1 섹션에 적었음 — 버전 올릴 때 옮길 것.

## 인물 관계도(반3D) — 1차 구현 완료 (2026-11-04, 미릴리스)
- 목업: 프로젝트 문서 `claude/mockup-relmap.html`, 계획: `claude/relmap-plan.md`.
- 구현: 탭 `relmap`(기억 그룹, `ui/tabs.js`·`ui/app.js`) / 화면 `ui/screens/relmap.js` / canvas `ui/screens/relmap/canvas.js` / CSS `ui/screens/relmap/css.js`(styles.js에서 합침) / 데이터 `engine/relmap.js`(순수, `tests/relmap.test.js`) / e2e `tests/e2e/run-relmap.mjs`.
- 진입: ① 채팅 메뉴 떠 있는 버튼(`data/memorybutton.js`, main.js `openRelMap`, 설정 키 `dusk.ui.memoryButton` 그대로, 이름·아이콘만 관계도로) ② 장기기억 홈 '나에 대한 기억' 아래 줄(`mhome.js` `mapRow`) ③ 사이드 메뉴 탭.
- 빨리 뜨게: `peekCurrent` 캐시 사용, 같은 채팅이면 만든 DOM 재사용(`ctx.state.relmap.view`) + 뒤에서 폴더만 다시 읽어 서명이 바뀔 때만 다시 그림, 탭에서 떨어지면 rAF 루프 정지(`stage.isConnected`), 열 때 `getCharacterFromIndex` 호출 없음.
- 데이터(새 필드 없이 기존 기억만): 호감도 = `folder.emo`(그 인물→{{user}}) 좋은 쪽(애정·신뢰·존경) − 나쁜 쪽(적대·두려움)을 0~100으로, 감정 없으면 50. 중요도 = 기록 수 + 최근 20응답 기록. 이번 턴 = 마지막 분석 응답(`nowOf`)에 기록·장면이 있는 인물. NPC 선 = `folder.rels`(+/− 개수로 색, 개수로 굵기, 최근 5응답 변화는 빛남). 점선 = 풀리지 않은 갈등·오해(rifts/beliefs). 인물 최대 40명(중요도 순).
- 아직 안 한 것(다음): ① 소속(`person.faction`)·상태(`person.status`)는 화면이 읽을 준비만 됨, 추출 안 함(없으면 소속 없이 고르게 배치, 필터 숨김) ② 턴 되감기·▲▼ 변화(턴별 호감도 스냅숏 필요) ③ 선의 특수 관계 종류·원문 인용(`kind`/`q`) ④ 실제 터치 기기의 길게 누르기·두 번 누르기·핀치 미확인(헤드리스에서 포인터 이벤트만 확인) ⑤ BardWiki 저장소일 때의 폴더 읽기는 `M.store.getFolder`만 사용(장기기억 홈과 동일).
- 검증: npm test 전부 통과(tests/uimode.test.js 탭 목록 기대값에 relmap 추가), build·check "동일함", e2e `run-relmap.mjs` 22개 통과(PC·모바일).
- 2026-11-04 추가: 관계도 차가운 색 파랑(`--rb-blue` 토큰, theme.js 팔레트 4종) · {{user}} 이름 모으기를 `data/usernames.js`로 통일(username + 선택/전체 페르소나 + 첫 단어; memoryrunner·mepage가 사용). 테스트 `tests/usernames.test.js`.
- 2026-11-04 추가: 관계도 가운데·안내 글을 페르소나 이름으로 표시(`usernames.js` `primaryUserName`, `username.js` loadUserName), 옛 기록 자동 합치기 `data/usermerge.js` `autoMergeUser`(관계도·'나' 화면을 열 때; '나로 합치기' 버튼은 실패 대비로 남김). 테스트 `tests/usermerge.test.js`.
- Cellar 서버 분석(2026-11-04, Cellar 브랜치 0.1.1): 엔진 묶음 `src/cellar/node-entry.js`(러너·저장소·`callWriterModel`·`toPrompt/fromReply`·`folderIdOf`) + `tools/build-cellar-engine.mjs`(분석·모델 호출 코드를 바꾸면 다시 빌드해 Cellar `engine/atelier-engine.mjs`에 커밋). **연결:** `data/cellaranalysis.js`(`prepare`: 기억이 서버 모드·온라인·features analysis일 때만; 서버가 직접 부를 수 있으면 직접, 아니면 `analysis-relay`면 중계; `run`: start → 폴링 → 취소 시 cancel, 시작 전 실패·501은 null → 기기 방식, 시작 뒤 오류는 던짐, 상태 6번 연속 실패면 '연결 끊김'; `resume`: 리스 화면을 다시 열면 `memory.js` detect 뒤 `runner.resumeServer()`가 중계 대기 작업을 이어받음), `modelhub.js` `serverModelOf`(**중요: 기억 분석의 기본 모델 mode는 리스 쪽(submodel 등)이라 custom이 아님 → 설정 `serverModel.presetId`(기억 설정 '서버 분석에 쓸 모델')로 '내 API' 프리셋을 고른 경우에만 직접 호출.** 프리셋·키를 `{kind:"preset"}`로 보내면 Cellar가 같은 llm-client 코드로 호출 — risuai 프리셋만 거절), `memoryrunner.js` backfill 앞 훅(`server` 옵션, 설정 `serverAnalysis` 기본 true, 끝나면 dropCache + 빈 updateFolder로 인덱스 요약 갱신), 설정 스위치·모델 선택(memory/settings.js). 기억 손실 방지(Cellar): 충돌 시 모델 재호출 없이 새로 읽은 폴더에 재적용, 분석 전 폴더 사본 `dusk-data/analysis-backups/`(최근 5개). 시험 `tests/cellaranalysis.test.js` 11개 + Cellar 동시 쓰기·취소 후 재시작·백업·Vertex JWT 시험. 자동 기록은 서버로 안 보냄. 실제 서버 미확인.
- 버그 수정(2026-11-04): ① 2단계 줄 파서가 'Other'(프롬프트 예시)를 상대 이름으로 저장 → `memorylines.js` `targetName`/`realText`로 거름 ② `stageOf`(memoryhuman.js)가 장면 수만 봐서 친한 사이로 시작해도 '처음 봄' → 추억·rels·반말이 있으면 '처음 봄'만 벗김(그 위 단계는 장면 수·감정 그대로). 테스트 `tests/memory-stage-placeholder.test.js`. 이미 저장된 'Other' 항목은 자동 정리 안 함.
- 초기 관계 감지(2026-11-04): 2단계 줄 `start|상대|close or friendly|원문 인용`(사전관계) → `folder.start[쌍키]={a,b,level,q}`(처음 한 번, 인용이 본문에 있어야 함) → `stageOf`가 close=최소 '친한 사이', friendly=최소 '아는 사이'로 바닥을 깖. 가벼운 모델 모드에서는 이 줄을 안 물음. JSON 응답 경로도 `start` 통과. {{user}}로 합치기(`memoryuser.js` rekey)·`pairView().start`·'나' 화면 칩까지 반영. 아직 안 한 것: 일반 인물 합치기(`peoplemerge.js`)는 emo 등과 마찬가지로 별칭에 의존, 인물 위키 관계 탭 표시.
- 다시 분석(2026-11-04): `memoryrunner.js` `planBackfill(.., {all:true})`·`backfill(.., {redo:true})`·`analyzeAt({redo})`(cursor 중복 방지 우회). 홈의 '지난 대화 분석'(`mhome.js` analyze)에서 미처리가 0이면 "이미 모두 분석했어요" 확인창 → 전체 재분석. 설정 폴드의 '미처리만 분석'(`settings.js`)은 그대로. 테스트 `tests/memoryrunner.test.js`.
- 관계도 성능(2026-11-04): `buildRelMap`이 모든 인물에 `counterparts`·`pairView`를 돌려 큰 기억(인물 400·장면 3000)에서 3.7초 걸림 → 값싼 중요도(기록만)로 상위 40명을 먼저 고른 뒤 그 40명에만 `pairView`(0.2초). `tests/relmap.test.js`에 시간 상한 테스트. 아직 안 본 것: 실제 브라우저에서 그리기 루프 프레임 비용(저사양 폰), 폴더 JSON 읽기 자체의 시간.
- 분석 메모리(2026-11-04): `memoryrunner.js` `backfill`이 묶음(3응답)마다 `getCharacterFromIndex`(딸린 채팅 전부 복사)·`getChatFromIndex`를 다시 읽어 큰 채팅에서 OOM 의심 → 시작 때 1번만 읽고 `analyzeAt({shared})`로 넘김, 생성 확인은 5묶음마다 현재 채팅만. 테스트 `memoryrunner.test.js`(호출 횟수). 실기기(아이폰) 효과는 미확인. 다음 후보: Cellar 서버에서 분석 실행(사용자 결정: 서버 사용자만 더 가볍게, Cellar가 리스 데이터를 읽는 것은 허용).
- 이 브랜치의 package.json은 아직 1.9.1. CHANGELOG 항목은 맨 위 v1.9.1 섹션에 있음 — 버전 올릴 때 옮길 것.

---

# 현재 상태 — feat/1.8.1 (main v1.8.0 대비)

검증(2026-11-01): `npm test` 462 pass / 0 fail / 9 skipped(471), `npm run build` 후 `npm run check` → "동일함 (v1.8.1)" (빌드물 최신). 버그 5건 수정분은 아래 "추가 수정" 참고(미커밋 상태일 수 있음: git status 확인).

## v1.8.1 변경 요약: 장기기억 메시지 식별 충돌 수정
**문제:** 메시지 식별에 본문 앞 200자 해시(`hashText`)만 써서, 앞부분이 같은 긴 응답들이 같은 메시지로 취급됨 → 중복 분석 누락·잘못된 앵커 연결.

**해결:** 메시지 ID(`chatId`) + 본문 전체 64비트 해시로 식별.

| 파일 | 변경 |
|---|---|
| `src/engine/chattext.js` | `fullTextHash`(전체 본문, FNV-1a 2개 결합 64비트), `messageIdOf(m)`, `messageIdentity(m)` → `"mid:<id>:<hash>"` 또는 `"body:<hash>"`, `legacyMessageHash(m)`(예전 200자 해시). `hashText`는 호환용으로 유지 |
| `src/engine/memoryreconcile.js` | `indexMessages`에 `byLegacyHash` 추가. `fix()`가 예전 해시를 새 식별자로 **마이그레이션**(at·h·mid 갱신). 같은 ID라도 본문이 바뀌면 새 메시지(리롤 안전). 예전 해시가 여러 메시지와 겹치면 연결하지 않고 orphan → 재분석 대상. `done`/`failedBackfill`/`cursor`/`src`도 새 식별자로 정규화 |
| `src/data/memoryrunner.js` | 앵커·covered·failedBackfill에 `messageIdentity` 사용. `planBackfill`은 폴더 **복사본**을 reconcile해 계획(저장본 미수정) |
| `src/data/memoryturn.js` | 확정 중복 방지 키에 `messageIdentity` 사용 |
| `tests/memoryreconcile.test.js`, `tests/memoryrunner.test.js` | 전체 본문 식별·레거시 마이그레이션·모호 해시·같은 ID 본문 변경 회귀 테스트 |
| `package.json`, `CHANGELOG.md`, `dusk_atelier.js` | 1.8.1 반영·빌드 |

## v1.8.1 추가 수정 (버그 리포트 5건, 버전·CHANGELOG는 건드리지 않음)
| # | 증상 | 원인 | 고친 곳 |
|---|---|---|---|
| 1 | 인물위키에 같은 인물이 생기고 합치기 안 됨 | ① `mergeui.js`가 `applyPersonMerge`의 반환값 `{scope, report}`를 통째로 `folder.wiki`에 넣어 문서가 사라짐 ② 합치기 대상이 Dusk 인물뿐이라, Dusk만 합쳐서 남은 위키 문서(짝 없는 중복)는 다시 합칠 수 없음 ③ 두 인물이 같은 문서를 가리키면 "같은 문서" 오류로 막힘 ④ 빈 인물 추가가 다른 문서의 별칭 중복을 못 막음 | 새 `engine/peoplemerge.js`(항목=Dusk 인물+짝 없는 문서), `ui/screens/memory/mergeui.js`, `engine/wikiedit.js` |
| 2 | AI로 제작 → 작업 프롬프트에서 탭 줄이 세로로 찌그러짐 | 탭 줄(`overflow-x:auto`)이 flex 열에서 최소 높이 0이 되어 긴 화면(textarea 46vh×2)에서 축소됨 | `ui/screens/aitab.js` (`flex-shrink:0`) |
| 3 | 스트리밍 중 버벅임 | 생성 중에도 `getCharacterFromIndex`(채팅 전부 복사) 호출: 기억 재확인(2초), 로어북 로그 청크별 gather, 로어 규칙 display 900ms 뒤 채팅 전체 조회 | `data/genstate.js`(신호), `data/memoryrunner.js`(현재 채팅 1개만 확인), `data/lorelog.js`(잠잠해진 뒤 1회), `data/lorerules.js`(스트리밍 중 미룸), `engine/chattext.js` |
| 4 | 메뉴 'AI로 제작'만 눌러도 새 봇 생성 | 빈 봇을 먼저 DB에 넣고 편집기를 열었음 | `data/addcharacter.js` `createBotDraft`, `ui/screens/chareditor.js`(draftChar), `ui/screens/newbot.js`, `ui/screens/editor.js`(초안은 자동 저장 끔·첫 저장에서만 생성) |
| 5 | 업데이트 뒤 정규식이 깨짐 | 정규식을 항목별로 내 것/새 것 섞어 옛 정규식이 남거나 순서가 꼬임(특히 기준 기록 없음) | `engine/tideplan.js` `regexRule`: 사용자가 정규식을 고친 흔적이 없으면(기준과 같거나 기준이 없음) 새 버전 목록을 순서까지 통째로 채택. `ui/legacy.js`에 안내 한 줄 |

추가(드롭): 가져오기 창(`legacy.js` `takePatches`/`setPatchSink`)과 에셋 창(`assetmgr.js`)에 놓은 `.rbupatch`도 창 전체 드롭과 같이 이름으로 봇·모듈을 찾아 자동 적용. 이름이 다르면 안내 토스트(⋯ 메뉴 → 패치 적용). 브라우저에서 실제 드롭은 미확인.

테스트: `tests/peoplemerge.test.js`, `tests/streamperf.test.js`, `tests/tideplan-regex.test.js`(esbuild로 묶어 TS 코어 사용), `tests/addcharacter.test.js` 추가분.
확인 못 한 것: 실제 RisuAI/RisuBard/PocketRisu 화면에서의 동작(합치기 모달, AI로 제작 초안 저장 흐름, 스트리밍 체감 속도). 연기 시험(`tests/e2e/run-smoke.mjs`)은 통과.
설계 메모: ⑤ 기준 기록이 없을 때도 "고친 흔적을 알 수 없음"으로 보아 정규식을 통째로 교체한다(사용자 지시). 사용자가 직접 추가한 정규식을 지키고 싶으면 `regexRule`의 `base ? … : false`를 바꾼다. ③ `getChatRangeFromIndex`는 시그니처를 확인하지 못해 쓰지 않았다(필요하면 `memoryrunner.tick`·`lorerules.prepareReroll`의 채팅 조회를 범위 조회로 교체).

## HypaPlus 병합 (v1.8.1, 버전·CHANGELOG 미변경)
HypaPlus v1.0.9에서 쓸 만한 것만 우리 방식으로 새로 구현(코드 복사 없음, 데이터 형식만 참조 → NOTICE 불필요). 나머지(시간 감쇠·합성 점수·최근 노드 캐시·청크 요약·요약 메시지 숨기기)는 우리 구조와 겹치거나 호환 위험이 커서 보류.
| 기능 | 파일 |
|---|---|
| 정규식 전처리: 분석 입력·임베딩 질의 글에서 `editprocess` 정규식 적용(올린 파일 → 봇 `customscript` → 켜진 모듈 순). 기본 꺼짐, 원본 채팅 불변, 결과가 비면 원문 유지 | `engine/regexprep.js`, `data/regexprep.js`, `data/memoryrunner.js`(gather `rx`), `data/memoryinject.js`(tail), `ui/screens/memory/regexui.js`, 설정 `settings.regex` |
| 주입 자리표시자 `[Dusk.memory]`: 프롬프트에 있으면 그 자리에 블록 삽입(위치 설정보다 우선, 첫 곳만, 블록이 비면 글자 제거) | `engine/memoryinject.js` `insertBlock`/`PLACEHOLDER` |
| HypaPlus 가져오기: `hypaplus_state_<charId>_<chatId>` 키를 직접 읽어 event→장면+인물 기록, facts→인물 기록(legacy·`imp` 표시로 멱등, 즐겨찾기=고정·A등급, 인물 없는 facts는 건너뜀). 백업 JSON은 지금 열린 채팅에 | `engine/hypaimport.js`, `data/hypaimport.js`, `ui/screens/memory/hypamodal.js` |
| 첫 진입 안내: 기억 탭에 처음 들어갈 때 HypaPlus(기록 키·설정 키·설치 이름)가 감지되면 자동 모달(“동시에 쓸 수 없어요”). 가져오기/나중에/다시 보지 않기. 상태 `idx.hypa={state:done|dismissed}`. 설정 → ‘HypaPlus에서 가져오기’로 다시 열기 | `hypamodal.js` `maybeAskHypa`, `ui/screens/memory/index.js`, `settings.js` |
테스트: `tests/regexprep.test.js`, `tests/memoryinject-placeholder.test.js`, `tests/hypaimport.test.js`. 검증: `npm test` 498 pass / 0 fail, build·check "동일함", `run-smoke.mjs` 통과.
백업·열린 채팅 가져오기는 청크의 `chatIds`로 마지막 메시지에 앵커(at·mid·h)를 달아 리롤·삭제를 따라가고(못 찾으면 legacy), 먼저 legacy로 넣은 항목도 다시 가져오면 앵커를 달아 줌(`upgraded`). `npm test` 502 pass / 0 fail. CHANGELOG v1.8.1 ‘추가한 것’에 반영.
확인 못 한 것: 실제 RisuAI·RisuBard·PocketRisu에서 ① `pluginStorage.keys()` 지원(없으면 기록 키 감지가 안 되고 설정 키·설치 이름·백업 파일 경로만 동작) ② `getDatabase(["modules","enabledModules"])`·`character.customscript` 필드 읽기 ③ 모달 표시. 알려진 한계: 지금 열린 채팅이 아닌 곳으로 가져온 장면은 앵커가 없어 리롤을 따라가지 않고, 임베딩 벡터·대사 원문은 가져오지 않음(대사는 장면 facts 최대 3개로 요약). 아이디에 밑줄이 있는 HypaPlus 키는 건너뜀(백업 파일로 가져오기).

## 남은 일 / 발견한 문제 (머지 전 권장)
- [ ] (보류, main에도 있던 구조) `CHANGELOG.md`: `## v1.8.0 (2026-10-30)` 헤더가 **여러 번** 나오고 "추가 개선" 섹션 아래에 헤더 없는 목록이 섞여 있음 → 정리 권장 (빌드 때 `__CHANGELOG__`로 앱 '새로 바뀐 점'에 들어가므로 정리 시 표시 내용 확인).
- [x] `memoryreconcile.js` 주석의 일본어 혼입 수정·재빌드 완료.
- [ ] `docs/GUIDE-v1.8.1.md` 없음 (필요 시 작성). ~~GUIDE-v1.9.0~~ → 내용이 더 많은 쪽으로 `docs/GUIDE-v1.8.0.md`에 통합 완료.
- [x] 소스맵: v1.8.1·chattext 새 export·HandOff 안내 반영 완료. `HandOff/source-map.md`로 복사 배치(원본 생성 위치 `docs/source-map.md`와 동일 유지).
- [ ] `.github/workflows/`에 `branch-build.yml`(검증)과 `build-branch.yml`(feat/* 빌드 후 자동 커밋)이 공존 — 의도 확인. 자동 커밋 때문에 push 전 항상 `git pull --rebase` 필요.
- [ ] 루트에 작업과 무관한 파일(`HypaPlus_*.js`, `cocoAgent v1.1.5.4.js`, `*.zip`, `bardwiki-grade.patch`) 있음 — 참고용이면 `ref/` 등으로 이동 고려. 빌드에는 영향 없음.
- [x] (2026-11-01 사용자 지시로 main 머지·릴리스 진행) 릴리스(**사용자 결정 사항**, AI가 임의로 하지 않음): main 머지 시 release.yml이 v1.8.1 릴리스 생성. 아카 글은 `docs/arca/v1.8.1.html`(형식: 기존 `docs/arca/v1.7.1.html` 참고).

## 내 프롬프트를 모든 AI 작업에 (v1.8.1)
`engine/customprompt.js`(`applyUserPrompts`: 앞=시스템 글 맨 앞 · 중간=첫 문단 뒤 · 뒤=맨 끝) + `engine/runai.js`(`setUserPromptProvider`, `withUserPrompts`; `runAI` 맨 앞에서 적용) + `dev/aibuild/model.js`(`callModel`도 적용) + `data/memory.js`(`userPrompts()`: 프롬프트 중 '장기기억 분석' 단계를 켠 것, 범위는 지금 열린 채팅) + `main.js`(공급자 등록). 장기기억 분석 호출은 `pick.noUserPrompts`로 건너뜀(대상 채팅 기준으로 직접 끼움). 리수폿 파이프라인(router/director/writer)은 기존 `customPromptBlock`이 그대로 처리. 화면: 기억 설정 카드의 프롬프트 줄과 임베딩 줄을 같은 일반 줄 스타일로(강조 없음), 프롬프트 줄은 항상 표시. 실제 AI 응답 영향 미확인.

## 모바일 가독성 (v1.8.1, 폭 760px 이하)
`styles.js` 끝의 "v1.8.1 모바일 가독성" 블록(CSS만): 경로(crumb) 숨김·"?" 버튼을 설명 옆으로(검색 없는 화면) · 버튼/칩 높이 40px · 11px 글씨 12px · 칩 줄 오른쪽 끝 페이드 · 관리/작업실 타일 2열 · 인물 위키 항목 머리(제목·개수·접기 / 아래 줄 직접 추가·AI 작성) · 기록 줄 글 칸 확장. 실제 폰 미확인(Playwright 375px 사진으로만 확인). 남은 것: 스위치 높이 30px, 빈 항목이 많은 위키의 긴 스크롤. 참고: `tests/e2e/run-app.mjs`의 "[PC] 사이드바 순서" 항목은 이 작업 전부터 실패(시험이 옛 메뉴 구성 기준).

## 탭 화면이 되돌아오는 버그 (v1.8.1)
원인: 탭 A를 불러오는 중 탭 B로 가면, 늦게 끝난 A의 `replace(ctx.main, …)`(기억 탭은 AI 작업 끝의 `redraw`)가 B 화면을 덮어씀. 수정: `ui/staleguard.js` — `render()`마다 번호표를 받아 낡은 화면의 main 변경(replaceChildren 등)을 무시. `app.js`의 `screen(scopeCtx(...))`. 읽기·ctx 쓰기는 그대로. 실제 RisuAI 미확인.

## 기억 탭 진입 속도 (v1.8.1)
`memory/chatload.js`: 채팅 목록의 이름·개수는 이미 읽은 캐릭터 정보에서 만들고 본문은 보는 채팅 1개만 `getChatFromIndex`(예전: 채팅 전부). `memoryswitches.currentChat`은 1초 재사용(여러 화면이 연달아 부를 때 채팅 전체 복사 1회). 개수 정보가 없으면 개수 표시를 생략. 실제 체감 속도 미확인. 아직 손대지 않은 것: `loadBots`의 첫 로딩(`getDatabase(characters)`)과 캐릭터/모듈 탭 첫 로딩.

## 홈 탭 속도 (v1.8.1)
`ui/screens/homestate.js`(홈 상태 읽기)에서 쓰지 않던 백필 계획(`planBackfill`, 전 메시지 해시)과 채팅 통째 읽기(`getChatFromIndex`)를 뺐고, 읽는 동안 로딩 표시. 남은 비용: `currentChat`의 `getCharacterFromIndex`(모든 채팅 복사) — 리스 API 한계. 실제 RisuAI 체감 속도 미확인.

## 자동 게이지 (v1.8.1 구현됨, 실제 RisuAI 미검증)
결정: 게이지 종류 2개(자동 제안 한도, 사용자 직접 추가는 제외) · 정의는 봇당 1벌, 값은 인물×채팅별 · 게이지끼리 연동 없음 · 기존 기억 분석 호출에 얹음(별도 호출 없음) · 수락 시 모든 인물에 적용 · 채팅 박스는 로어북 버튼 '위'.
- 엔진: `src/engine/gauge.js`(정의 검증·델타 적용·8턴 주기·이력 100·되돌리기·제안 한도), `gaugeview.js`(박스 HTML, 인라인 style만). 테스트: `tests/gauge*.test.js`.
- 저장: 정의·제안 `idx.gauges[chaId]={defs,sug,chats}`, 값·이력 `folder.gauge={vals,log,run}`(묶음에 head/tail/snap 저장 → 채팅 표시용).
- 연결: `memoryprompt.js`(gauges/suggestGauge 입력, GAUGE_RULES, validateGaugeOut), `memoryrunner.js`(prepare→apply→afterAnalyze; 리수폿 합친 호출에는 얹지 않음), `memory.js`(gauge 서비스), `lorelog.js`(`above` 훅으로 박스를 버튼 위에 붙임), `main.js`.
- 디자인: AI가 `look`(c1/c2 색, card/fill/track CSS, 모양)을 설계 → `safeCss`로 허용 속성만 남김(url·var·주석 제거). 편집창 "디자인(CSS)"에서 수정·"디자인만 AI로 다시".
- 화면: `ui/screens/memory/gaugeui.js` + `wikiview.js` 수치 상태 끝 블록(+ 추가 · 관리 · 제안 · 되돌리기 · JSON 내보내기/가져오기).
- 한계: 응답 직후 박스는 변화가 있던 응답에만 붙음. 리롤/삭제된 응답의 이력 정리는 이력 100건 한도에 맡김. 실제 RisuAI·RisuBard·PocketRisu 확인 필요(특히 display 핸들러의 인라인 style 통과 여부).

## (참고) 자동 게이지 설계 검토 메모 (원안)
- 위키 수치 엔진(`pot/people-records.js`)은 새 수치를 4개 슬롯만 허용하고 pot은 수정 금지 → 사용자 정의 게이지는 Dusk 쪽 저장소(`folder.emo` 방식)에 둔다.
- 구조 제안: 정의 1개(캐릭터별) + 대상 인물 목록, 값은 채팅×인물별, 이력은 별도 키(모두 `v:1`). 모델은 변화량(±1~3)만 내고 코드가 범위 제한.
- 제안 1건 = 게이지 종류 1개(승인 시 인물별 생성). 하루 한도는 롤링 24h 권장. 8턴 카운트는 `messageIdentity`로 리롤 중복 방지.
- 모든 AI 호출(설계·갱신·제안)에 `MEMORY_DEFAULT_PROMPT_1+2` 포함 여부 테스트. 자동 제안 기본 꺼짐일 때 제안 호출 0회 테스트.
- 결정 대기: ①정의1+인물별 값 구조 ②참조(15·16번) 제거/표시용 유지 ③갱신을 기존 분석에 덧붙일지 독립 호출일지. 구현 순서: 순수 로직→저장소→AI 설계→수동 UI+8턴 갱신→자동 제안.

## 다음 계획 후보 (프로젝트 메모 기준)
- 영어 UI 지원, 로어북 편의 기능 지속.

## 코코아전트(cocoA(gent!)) 기능 이식 — 진행 중 (v1.8.1, 버전·CHANGELOG 미변경)
요구: ① 가치 있는 기능 이식 ② 코코아전트 스킬(SKILL.md 세트·ZIP·JSON `cocoagent.skill-set/library`, `risu-agents.*` 별칭) 전부 호환 ③ 보조모델 **추가 호출 금지**(기존 호출의 프롬프트에 주입만) ④ 장기기억 꺼도/코코아 꺼도 각자 동작 ⑤ 스킬은 기억 탭 아래 별도 탭. 리수폿과 겹치는 기능은 중복 구현 안 함.
- [x] 1단계 엔진: `src/engine/skills.js`(순수; 형식 규격만 따르고 코드는 새로 작성 — cocoAgent 라이선스 미확인이라 복사 안 함) + `tests/skills.test.js` 8개 통과. 아직 어디에도 연결 안 됨(빌드물 불변).
- [x] 2단계 저장·가져오기·주입 연결(완료, 화면은 4단계): `src/data/skillstore.js`(키 `dusk.skills.v1`, 코코아 키 `risu_agents_skill_library_v1`이 있으면 1회 가져오기 제안), ZIP 읽기/쓰기는 `src/vendor/fflate.js` 사용(엔트리 200개 상한, 폭탄 방어), `skillSetFromEntries` 연결.
- [ ] 3단계 주입(추가 호출 없음): 대상 슬롯 ↔ Dusk 호출 매핑 — system_prompt/output_instruction/output_format/checklist/self_check → 리수폿 director·writer, memory_instruction/memory_format → 기억 분석(`engine/memoryprompt.js`). `composeSlot`으로 뒤에 덧붙임, 스킬 0개면 바이트 동일. 재사용 캐시 키에 `skillInjectionSignature` 섞기. 스킬 세트 할당은 호출 단계별(`router/director/writer/analysis`) 설정.
- [x] 4단계 화면(완료): 기억 탭 하위 '스킬' 탭(세트 선택·ZIP/JSON 가져오기·내보내기·frontmatter 슬롯 편집·진단·"에이전트가 보는 색인" 미리보기). UI-STYLE 먼저 읽기.
- [ ] 5단계 후보(★4~3): `skill_read`/`skill_list` 도구(도구 호출 지원하는 호출에서만), Anthropic 프롬프트 캐싱(`modelhub.js`), 롤링 요약(Dusk 장면 기록과 겹침 확인 후), 실행 검사기.
- 결정(사용자): ① 스킬 주입은 **별도 켜기/끄기 토글**(장기기억·코코아와 독립) ② 웹 검색·fetch 도구만 추가 이식(Brave·Tavily·Serper·Exa·DuckDuckGo·Wikipedia·SearXNG 등, SSRF 방어, `nativeFetch` 우선). 나머지 ★2 이하는 안 넣음. 도구는 도구 호출 단계에서만 호출이 늘어나므로 기본 꺼짐.
- 열린 질문: 스킬 주입을 메인 모델 요청에도 넣을지(cocoAgent에는 없는 Dusk 쪽 확장). 기본은 보조 호출(director·writer·기억 분석)만.
- 테스트 전체/빌드/check는 2단계 이후 연결 시 실행(1단계는 미연결).

### 스킬 2단계 결과 (v1.8.1, 버전·CHANGELOG 미변경 — 화면이 붙을 때 CHANGELOG 반영)
- `engine/skillcfg.js`(설정 `{on:false, stages:{router,director,writer,analysis:[세트 참조]}}`, `appendToPrompt/appendToMessages`), `engine/skillhook.js`(공급자 연결점), `data/skillstore.js`(키 `dusk.skills.v1`·`dusk.skills.cfg.v1`, zip/json 가져오기, zip/json 내보내기, 코코아 키 `risu_agents_skill_library_v1` 감지 `detectCocoa`).
- 주입 지점: 리수폿 단계 `data/memoryturn.js` `stageCall`(프롬프트 문자열 뒤), 기억 분석 `data/memoryrunner.js` 기본 `run`(마지막 system 메시지 뒤). 연결: `main.js`에서 `createSkillStore` + `setSkillBlockProvider`. **꺼짐이 기본, 꺼져 있거나 할당이 없으면 프롬프트 원문 그대로, 추가 호출 없음.**
- `vendor/fflate.js`: export에 `zipSync` 추가(zip 내보내기용).
- 테스트: `tests/skills.test.js`, `tests/skillstore.test.js`. 검증: `npm test` 516 pass / 0 fail, build·check "동일함", `run-smoke.mjs` 통과.
- 확인 못 한 것: 실제 RisuAI·RisuBard·PocketRisu에서 주입된 프롬프트가 모델에 전달되는지, 리수폿 writer의 JSON 응답이 스킬 글 때문에 흔들리는지. 가져온 프롬프트 재사용 캐시(정리 노트 재사용)에 스킬 서명 섞기는 **아직 안 함**(3단계 잔여). gauge(`data/gauge.js`)·감정 HUD 호출에는 아직 미주입.
- 다음: 4단계 화면(기억 탭 '스킬' 탭: 켜기 토글, 단계별 세트 할당, 가져오기/내보내기, 편집, 진단, 주입 미리보기 `previewFor`) → CHANGELOG·source-map 갱신.

### 스킬 4단계 결과 (v1.8.1, CHANGELOG v1.8.1 '새로 생긴 것'에 반영)
- 화면 `ui/screens/memory/skills.js`: 기억 탭 `m.page="skills"`(진입은 `mhome.js` 설정 카드의 '스킬' 줄). 구성: 주입 켜기 토글 · 단계별(router/director/writer/analysis) 세트 칩 · 세트 목록(가져오기 ZIP/JSON·새 세트·삭제·전체 내보내기) · 세트 편집기(파일 칩·원문 textarea·진단·ZIP/JSON 내보내기·주입 미리보기) · **코코아전트에서 옮겨오기**.
- 옮겨오기 `engine/cocoamigrate.js`: 코코아 저장소 키 `risu_agents_skill_library_v1`·`risu_agents_pipeline_presets_v1`를 **읽기만**. 스킬 세트(이름 겹치면 건너뜀) / 켜진 에이전트의 `skillSets` → 단계 연결(pre→director, record 후처리→writer+analysis, 그 밖은 연결 없음) / 에이전트 프롬프트 글→스킬 세트 변환(선택, 기본 꺼짐: 기본값이 섞여 있을 수 있음). 옮긴 뒤에도 주입 토글은 꺼진 채 둔다.
- 연결: `main.js` `app.ctx.skills`, `memory/index.js` PAGES.skills. 테스트 `tests/cocoamigrate.test.js`, 연기 시험 `tests/e2e/smoke.entry.js`에 스킬 탭 4건.
- 확인 못 한 것: 실제 RisuAI·RisuBard·PocketRisu에서 코코아전트 저장소 키가 보이는지(pluginStorage 공유 여부는 호스트마다 다를 수 있음 → 안 보이면 ZIP/JSON 가져오기), 파일 선택·다운로드(`Blob` 링크)의 모바일 동작, 좁은 폭 레이아웃(스크린샷 미확인), 코코아 `postMode` 값 가정(`record`).

### 스킬 5단계 결과 — 웹 도구·호출 기록 (v1.8.1, CHANGELOG 반영)
- 웹 도구: `engine/websearch.js`(7개 검색 서비스 요청/해석, SSRF 주소 검사 `checkUrl`, `htmlToText`, 글 규약 `[[tool:이름 {json}]]` + `runToolLoop`), `data/webtools.js`(설정 `dusk.web.v1` 기본 꺼짐·키는 이 기기 저장소만, `nativeFetch`만 사용, 페이지 읽기는 `redirect:"error"`), `engine/webhook.js`(연결점), 연결: `data/memoryturn.js` `stageCall`이 스킬 글을 붙인 뒤 `webWrap`으로 감쌈 → 꺼짐/다른 단계/설정 미비면 원문으로 **한 번만** 호출. 켜진 단계에서 모델이 답 전체를 도구 호출 한 줄로 하면 실행 후 결과를 붙여 다시 호출(최대 `maxSteps` 기본 2, 상한 3). 기본 단계=director.
- 호출 기록: `engine/skillhook.js` `recentCalls`(메모리 30건, 저장 안 함) + 화면 '최근 호출 기록'. 스킬 글이 실제로 붙었는지(글자 수)·도구 사용 확인용 → **실제 호스트 검증 때 이걸 먼저 볼 것.**
- 의도적으로 안 한 것(이유): ① Anthropic 프롬프트 캐싱 — 리수폿 모델 클라이언트(`data/pot/llm-client.js`, 자동 생성·수정 금지)가 프롬프트 전체를 사용자 메시지 한 덩어리로 보내 매 턴 달라지는 글이라 캐시 적중이 거의 없고 쓰기 비용만 늘어남. 필요하면 `tools/pot-patches.json` 패치로 시스템/고정 구간을 분리하는 설계부터. ② 롤링 요약 — Dusk 장면 기록(`sum`)과 겹침. ③ 정리 노트 재사용 캐시 서명 — Dusk에는 해당 캐시가 없음(코코아전트 전용). ④ 게이지·감정 HUD 호출 — 스킬 단계가 아니므로 주입 안 함(게이지는 기억 분석 호출에 얹히므로 analysis 스킬이 간접 적용됨). ⑤ 디버그 챗·별도 실행 검사기 — 호출 기록으로 대체.
- 확인 못 한 것: 실제 호스트에서 `nativeFetch` 응답의 `ok/text()` 형태와 검색 서비스별 CORS·응답(특히 DuckDuckGo HTML 형식은 바뀔 수 있음), 모델이 글 규약을 따르는지(JSON만 내는 단계에서 도구 호출 한 줄을 정확히 내는지), 도구를 켠 단계의 응답 시간. 테스트: `tests/websearch.test.js`, `tests/webtools.test.js`, 연기 시험 1건 추가. `npm test` 529 pass / 0 fail.

### Special thanks (v1.8.1)
- `ui/screens/tools.js` `CREDITS`에 cocoA(gent!)(https://arca.live/b/characterai/179542646?p=1)·HypaPlus(…/180803492) 카드, RisuTide 카드에 글 링크(…/186759072), `ui/styles.js` 색상, README 'Special thanks'. 사용자 확인: cocoA(gent!)·HypaPlus·RisuTide 모두 공식 병합(허락 받음) → 카드는 'PORTED WITH PERMISSION'. 코드는 형식 규격 기준으로 새로 작성(복사 없음). 아카라이브 v1.8.1 글(`docs/arca/v1.8.1.html`)에도 같은 땡스 박스를 넣을 것(글은 릴리스 시점에 사용자 지시로 작성).

### 화면별 둘러보기 (v1.8.1, CHANGELOG 반영)
- `ui/tour.js`: `runTour(ctx, steps, {label, doneLabel, skipMissing})` 공용화(처음 둘러보기 `openTour`는 그 위에서 동작·동작 그대로). 단계: `{icon,title,text,target:[css],tab,el,action:{label,onClick}}`; `el`=직접 넘긴 요소, `action`=추가 버튼, `skipMissing`=없는 목표 건너뜀(화면별용).
- `ui/screentours.js`: `SCREEN_TOURS`(home·memory:home·memory:skills·characters·modules·cards·tools·settings), `screenTourSteps/runScreenTour`. 정의 없는 화면은 `tabs.js`의 desc+help를 한 장으로. **새 화면 추가 시 여기에 단계와 CSS 선택자를 넣을 것**(선택자는 기존 클래스/id, 스킬 화면은 `data-tour`).
- 바뀐 곳: `ui/app.js` ? 버튼(`toggleHelp`→`runScreenTour`, 옛 `.rb-help` 팝업 제거), `memory/guide.js`(`showGuide`는 ? 버튼이 든 카드를 강조·`처음 설정 다시 보기`는 `action`), `memory/embeddingguide.js`(임베딩 줄 강조+`임베딩 설정` 버튼), `cards/index.js`(stepsGuide→'카드 만드는 법 둘러보기' 버튼), `home.js`(`#rb-home-tour` 작은 버튼, 원래 만들어만 두고 안 쓰던 `foot`은 그대로 미사용).
- 간단 모드 손질: 기억 설정 카드 제목('기억 세부 설정'), 스킬 줄 문구, 스킬 화면 웹 도구·호출 기록은 `advFold`(고급).
- 안 바꾼 것(튜토리얼이 아니라 참고/기능이라): 캐릭터 편집기 도움말 패널(`editor.js HELP`), 플러그인 필드 도움말(`plugins.js`), 기억 처음 설정 마법사(`setup.js`, 실제 설정 단계), 도구·설정의 '이럴 땐 여기로' 길잡이 패널(`guidePanel`, 이동 메뉴).
- 테스트: `tests/e2e/smoke.entry.js`에 둘러보기 10건(단계 건너뛰기·하이라이트·동작 버튼·정의 검증·가이드 강조). `run-app`의 '[PC] 사이드바 순서'는 이 작업 전부터 실패.
- 확인 못 한 것: 실제 RisuAI·RisuBard·PocketRisu 화면에서 각 선택자가 잡히는지(특히 모바일 폭에서 가려진 칸은 건너뜀), 둘러보기 카드가 좁은 폭에서 강조 대상을 가리지 않는지 눈으로 확인 안 함.


- 코코아 탭: 사이드바 기억 섹션의 독립 탭 `cocoa`(tabs.js, ui/screens/cocoa.js → memory/skills.js `standalone`). 기억 홈 ‘코코아 · 스킬’ 행은 이 탭으로 이동. 간단 모드=토글+사용할 스킬(연출·집필에 붙임)+목록/편집, 고급 모드=단계별 붙이기·코코아전트 옮기기·웹 도구·호출 기록(advFold). 탭 이름 `코코아`.

- AI로 스킬 만들기: `engine/skillchat.js`(순수: 시스템 글·`<skill-file path>` 파싱·초안 합치기) + `data/skillguide.js`(SKILL_GUIDE 원문, 가이드 바꾸면 재생성) + `ui/screens/memory/skillchat.js`(코코아 탭 우하단 FAB·대화창·초안 미리보기·추가/ZIP/JSON). 모델은 페르소나 빌더의 AI 프리셋(`loadPB`)을 공유. 스트리밍 없음(응답을 한꺼번에 받음). 칩 넘침은 `.rb-skills` 스타일로 해결.
- 한계: 실제 AI 응답으로 만든 스킬의 품질·호스트 확인 못 함.

## 봇빌더 연동 · 로어북 규칙 설계 (v1.8.1, 버전 미변경)
- DA Interop 동작(actions) 확장: 스니펫 `da_interop:action:<id>` 요청 → B 플러그인이 1초마다 확인·실행(15초 지난 요청은 실행 안 함) → reg에 actionRev·actionResult. Dusk `data/plugins.js` sendAction/waitAction/runAction. **외부 저장소 Pyser08/dusk-atelier-interop의 interop-snippet.js·문서는 아직 안 바꿈** (src/data/interopSnippet.js가 앞서 있음).
- 봇빌더 연동판: `data/workshoppatch.js` patchWorkshop(원본 글 → 스니펫 + init()의 open·draft 동작 등록). 명령줄 `tools/compat/workshop-interop.mjs`. 봇빌더 v1.0.1에서 확인.
- 흐름: newbot.js `createBotAndEdit(tab:"ai")` → `ui/screens/workshoplink.js` startWorkshop(연동판이면 open 후 Dusk 닫기, 아니면 안내 창: Dusk에서 만들기/연동판 받기/열러 가기). 인계 `dusk.workshop.handoff.v1`(그때 봇 목록, 24시간). app.open → checkWorkshopReturn: 새 봇·편집한 봇(targetId) → 개발 목록 + 개발 탭(개발 모드 꺼짐이면 편집기). 새 봇이 없으면 원고(연동판=draft 동작, 원본=봇빌더 자동 저장 `risu-character-editor:v1:*`에서 인계 뒤 것) → 새 봇으로 가져올지 확인.
- 로어북 더스크화 규칙 설계: `dev/aibuild/lorerefine.js`. DUSK_GUIDE + 이번 일 안내, 40개씩, 답은 규칙·소속 확률만 남겨(readRefine) convertDesign로 검사, 실패하면 하나씩 넣어 문제 있는 것만 뺌(refineStep). 미리보기에서 항목별 선택(pickRefine).
- 검증: npm test 554/0, build·check 동일함, smoke(봇빌더 연동 6항목·더스크화 3항목) 통과. run-smoke에 fflate alias 추가.
- 확인 못 한 것: 실제 RisuAI·RisuBard·PocketRisu에서 ① 연동판 봇빌더가 Dusk 요청으로 화면을 여는지(두 플러그인 창 전환 순서) ② 원본 봇빌더 자동 저장(3분 간격) 읽기 ③ 실제 AI 응답으로 만든 규칙 품질. 봇빌더가 자동 업데이트되면 원본으로 돌아감(Dusk는 안내 창으로 대체).
- 코코아 탭 화면 정리: 카드는 `rb-card bordered pad rb-sk-card`, 버튼 줄은 `rb-sk-bar`(`.rb-row`는 목록 줄 스타일이라 쓰지 말 것). 넓은·좁은 폭 다크 스크린샷 확인.

### 후속 (코코아 노출·둘러보기·봇빌더 순서)
- 홈 기억 타일/기억 개요 문구에 코코아 추가. TOUR_VER=3(코코아 단계 추가) → 업데이트·신규 모두 1회 자동, 이후 수동만.
- startWorkshop: Dusk를 먼저 닫고(L.open 전) 실패 시 ctx.reopen. 실제 리스에서 z-order 확인은 못 함.

### 후속 (지난 대화 분석 실패 — 낮은 추론 모델)
- memoryprompt.js: parseJson 복구(후행 쉼표·잘린 끝, people/scene 있을 때만), analyze 래핑 해제 + 재요청 2회. memoryrunner.js backfill: 일시적 오류 2회 재시도, 반환값에 reasons. UI 알림에 실패 이유. 실제 모델로는 확인 못 함(원인은 응답 형식·한도 추정).

### 후속 (모바일에서 리스 전체가 느려짐)
- gauge.js onDisplay: 메시지마다 store.getIndex() 하던 것을 ensureView 캐시로(게이지 정의 변경 시 view 무효화). watch.js MOD_EVERY 20s→60s. 실제 모바일 측정은 못 함(원인은 코드상 추정: 표시 훅이 메시지 수만큼 호스트와 왕복).

### 후속 (홈 장기 기억 전체 토글)
- home.js 기억 상태 줄(.rb-status) 오른쪽 끝 스위치(.rb-hall, withAll) → switches.setMemoryEverywhere. engine memoryswitch.js memoryGlobalOn 추가. 홈 화면은 e2e로 직접 확인 못 함(run-app은 기존 '사이드바 순서' 실패로 중단).

### 후속 (외부 부담 최적화)
- data/hookbus.js: main.js의 api 프록시가 add/removeRisuScriptHandler(input·output·display)를 종류당 호스트 훅 1개로 합침(기존 모듈은 수정 없음, 순서 유지·예외 격리). watch.js: 폴링 FAST 8s/SLOW 15s, 클릭 후 메뉴 확인 2s 이하. 실제 리스에서 체감 측정은 못 함.

### 후속 (탭 진입 시간)
- data/dbcache.js: 읽기 전용 getDatabase 캐시(TTL 20s, 동시 요청 합침, 복사본 반환, 쓰기 계열 호출·창 열기 때 비움). main.js 프록시가 api.getDatabaseCached/invalidateDbCache 제공, 화면 목록 읽기(dbRead)만 사용: 캐릭터 목록·모듈 탭 사용처 수·기억 봇 목록·플러그인 목록·봇빌더 상태·HypaPlus 감지·RisuTide 확인·편집기 봇빌더 확인. 편집·저장·감지 경로는 getDatabase(항상 새로 읽음). 프로파일(가짜 DB, 봇 150·모듈 40): 탭 진입 비용의 대부분은 getDatabase 복사(300~400ms)였음. 실제 리스 측정은 못 함.

## 추가 최적화 (외부 부담)
- lorerules.prepareReroll: 채팅 읽기 1회, display 디바운스 2500ms. memoryrunner.recentCheck: 채팅 1회 읽기.
- 실제 호스트 체감 속도는 미측정.
- 게이지 제안 기본값 on:true (engine/gauge.js newSuggestState). 기존 저장 상태는 유지.
- engine/loredusk.js referenceText + batchMessages/refineMessages reference 옵션, editor.js duskify에서 전달.
- referenceText 확장: draft 필드(desc 등) + 정규식·트리거 상세, 총 14000자 제한.

## 브랜치 (2026-11-02)
- v1.8.1 릴리스(c7643b1) 이후 변경은 feat/1.8.2에서 이어가요. CHANGELOG는 v1.8.2(개발 중) 구간. 버전(package.json)은 아직 1.8.1.
- engine/loredusk.js: keyFixes/cleanKeyString/plainWordsOfRegex/defaultConfirmWords, plan.keyFixes → applyPlan. UI loredusk.js 키 정리 카드(키만 정리)·미리보기 섹션.

### 이미지 태그 교정 (feat/1.8.2, 버전 미변경, CHANGELOG v1.8.2에 반영)
- 엔진 `src/engine/imgtagfix.js`(순수): `buildAssetIndex(names)`·`fixImgTags(text, idx, {unknown})`. 에셋 이름에서 구분자(점/첫 밑줄)를 추정해 캐릭터·옷·키워드로 나누고, 정규화 비교→오타(편집거리 ≤1~2, 유일할 때만)→옷 보정→`default` 대체 순으로 맞춘다. 한 태그에 합쳐진 키워드는 에셋 목록에서 가장 드문(=구체적인) 것을 고른다(`default`은 가장 낮음). 지침 원문 복사·없는 캐릭터는 삭제(`unknown:"keep"`이면 둠). URL·`{{…}}`·`=` 가 든 다른 속성 태그·이미 정확한 태그는 건드리지 않음(멱등). 같은 줄의 별개 태그는 합치지 않음.
- 연결 `src/data/imgtagfix.js`: output 훅(저장 전). 설정 `dusk.ui.imgFix`(기본 꺼짐)·`dusk.ui.imgFixUnknown`. `<img` 가 있을 때만 에셋 목록(`getCharacterFromIndex`의 additionalAssets + 켜진 모듈 assets; 모듈은 전역 `enabledModules` + 봇에 고정한 `character.modules` + 이 채팅의 `chat.modules`를 모두 합친다(모자라면 멀쩡한 태그를 지우므로 넉넉하게). 캐시 키는 봇·채팅 번호)을 20초 캐시로 읽고, 1.5초 안에 못 읽으면 그 응답은 그대로 둔다. 교정 내역은 콘솔 로그와 `recent()`(메모리 30건). 켜기: 홈 '이미지 태그 자동 교정'(`ui/screens/home.js`), `main.js`에서 `app.ctx.imgFix`.
- 봇을 바꾸면 에셋 목록 캐시를 버린다(현재 봇 번호를 매번 비교). 테스트 `tests/imgtagfix.test.js` 12건 + `tests/imgtagfix-hook.test.js` 2건. 검증: `npm test` 586 pass / 0 fail / 9 skipped, build·check "동일함", `run-smoke.mjs` 통과.
- 확인 못 한 것: 실제 RisuAI·RisuBard·PocketRisu에서 ① output 훅이 스트리밍 조각마다 불리는지·저장 본문에 반영되는지 ② `getCharacterFromIndex` 응답에 additionalAssets가 있는지 ③ 에셋이 많은 봇(수천 개)에서의 속도. 못 고치는 것: 상황에 안 맞는 키워드, 감정 태그만 쓰는 편향(의미 판단 필요 → 별도 설계 필요).
- 개발 환경 메모: `npm ci`가 막혀서 `/opt/npm-tools/node_modules`의 esbuild·acorn을 `node_modules/`에 링크해 테스트·빌드함(eslint-scope는 없었지만 build·check는 통과).

#### 이미지 태그 2차 (feat/1.8.2)
- 엔진 보강 `engine/imgtagfix.js`: 키워드 맞추기 `pickKeyword`(정확→어간 `stem`→낱말 순서 무시→오타→낱말 포함·덧붙은 낱말 최소 1개), 확장자 제거, 이름 한쪽(`resolveChar` 낱말 부분일치, 유일할 때만), 대체 표정 `FALLBACK`(default·neutral·idle·normal, 없으면 태그 유지 `keep`), `opts.state`(직전 옷). 옷 결정 규칙(사용자 결정 '나'): 옷이 정해지면 옷을 지키고 없는 동작은 그 옷의 기본 표정. 새 export `readTags`, `sceneState`, `stem`.
- 알림 `engine/imghint.js`(순수): `hintForMessages(messages, idx)`→`{hint,state}`(이미지 태그를 쓰는 요청에서만), `presentChars`(최근 3개 응답의 태그 → 마지막 두 글에 이름이 나온 캐릭터, 최대 6명), `buildHint`(우선순위·직전 옷·태그·현재 옷 키워드, 같은 목록은 'same as', 2800자 넘으면 키워드 줄 생략), `insertHint`(마지막 user 앞 system, `HINT_MARK`로 중복 제거).
- 연결 `data/imgtagfix.js`: beforeRequest(type이 model일 때만)로 직전 상황을 뽑아 교정에 넘기고, 알림 켜짐(`dusk.ui.imgFixHint`)이면 요청 사본에 넣음. 교정만 켜도 직전 옷 기억은 동작. 에셋 캐시 5분(봇·채팅 키), 스트리밍 중(`genstate.recentlyStreamed`)엔 새로 읽지 않고 봇 번호 확인도 1초 재사용. 홈 토글 2줄.
- 테스트: `imgtagfix.test.js` 17, `imghint.test.js` 7, `imgtagfix-hook.test.js` 9. `npm test` 607 pass / 0 fail, build·check 동일함, smoke 통과.
- 확인 못 한 것: 실제 호스트에서 beforeRequest messages의 role 이름(assistant 외 char/model도 처리)과 마지막 user 앞 system 삽입이 모델별로 문제없는지, 봇의 editprocess 정규식이 기록 속 `<img>`를 지우면 직전 상황을 못 읽음, 알림의 실제 효과(모델이 따르는지).
- 3번(낱말 단서로 감정→동작 올리기)은 하지 않기로 결정(사용자, 2026-11-02). 1·2번만 사용.

#### 이미지 태그 3차 — 실제 지침 4종 대응 (feat/1.8.2)
- 사용자 제공 지침 4종(해리포터 `name_emotion_x`/`name_position.sex`/`이름_exception_neutral`, 젠레스 `Astra Yao_Sex_Missionary_Cum`, 이로하 `iroha_real_x`+스탠딩 `akira`, 블루아카 `Mika_smile`)을 `tests/imgtagfix-formats.test.js`로 고정.
- 고친 것(`engine/imgtagfix.js`): ① 점 구분 판단을 '점 2개 이름이 절반 이상 또는 90% 이상에 점'으로(키워드 속 점 `missionary.sex` 오판 → 정상 태그 삭제되던 문제) ② 구분자 없는 이름 = 이름만 있는 그림(스탠딩), 대체 그림으로도 사용 ③ 밑줄 형식 형태 감지(모든 키워드가 2~6가지 앞말·각 3개 이상 → 옷처럼; (나) 규칙 적용) ④ `fallbackOf`: 그림 1개뿐이면 그것(예외 캐릭터), 끝 낱말 default(`emotion_default`) ⑤ 이름 속 `'`·`&` 보존(SPLIT에서 제외), 조각 해석 실패 시 통째 해석 결과 사용 ⑥ 합친 태그 동률이면 뒤 키워드(감정+동작 순) ⑦ 지침 자리표시 `[Name]`·`[tag]`·`[emotion]`…와 꺾쇠 원문 `<img="<…>_<…>">` 삭제. 알림: 스탠딩 캐릭터 'name only'.
- 한계: 의미 규칙(해리포터 TS 정체성 전환, 이로하 'NSFW는 real만', 블루아카 '감정·스킨십은 따로 두 태그')은 판단 못 함. 이로하 virtual+NSFW는 (나) 규칙대로 virtual 기본 그림. 블루아카 합친 태그는 둘로 나누지 않고 하나(동작)만 남김.
- 검증: `npm test` 614 pass / 0 fail, build·check 동일함, smoke 통과.

#### 이미지 태그 4차 — 명일방주 형식·모듈 여러 개 (feat/1.8.2)
- 명일방주(`Amiya_smile`, 이름에 밑줄이 든 `Amiya_Demon_King_sad`, `Kal'tsit_…`, NSFW `Amiya_missionary_sex`): 지침의 WRONG 예시 `Amiya smiling`(띄어쓰기) → 앞 낱말부터 캐릭터 찾기(`resolveIn` 낱말 분할), `Amiya_missionary`(뒷말 빠짐) → 동률이면 목록에서 가장 흔한 끝말(`sex`)을 고름(`pickKeyword`, 뚜렷할 때만).
- 모듈 여러 개: `buildAssetIndex`가 묶음 배열([봇, 모듈1, 모듈2…])을 받아 묶음마다 이름 규칙(점/밑줄·형태)을 따로 판단(`parseGroup`), `idx.modes`가 섞이면 `resolveToken`이 두 규칙으로 다 읽어 실제로 맞춘 결과를 우선. `data/imgtagfix.js` `readNames`가 모듈별 묶음을 넘김. 모듈 수 제한 없음(전역+봇 고정+채팅 지정 합집합).
- 테스트: formats 10, hook 10. `npm test` 618 pass / 0 fail, build·check 동일함, smoke 통과.
- 한계: '아미야(마왕)를 Amiya로 쓰는' 같은 의미 오류는 못 고침. 연결 안 된 모듈의 캐릭터 태그는 없는 캐릭터로 보고 지움(설정 `dusk.ui.imgFixUnknown=keep`이면 둠, 아직 화면 토글 없음).

#### 이미지 태그 알림 — 태그 고정 방지 (feat/1.8.2)
- `engine/imghint.js`: ① 문장을 '유지하라' → '직전 상태일 뿐, 동작·단계가 바뀌면 바꾸고 끝나면 감정 태그로' ② `sceneState`의 `streak`(같은 태그를 연달아 쓴 응답 수) ≥3이면 'used in N replies in a row — change it if the scene moved on' ③ `age`(마지막 응답 기준 몇 번째 전) >1이면 '마지막 태그' 줄 생략, 옷만 알림. 교정용 옷 기억(state.outfit)은 기간 제한 없음. 테스트 imghint 10.
- 장기기억 분석에 장면 상태 얹기(4·5번)는 하지 않기로(사용자 결정).

#### 버그: 임베딩 '기본으로 사용' 스위치 (feat/1.8.2)
- 원인: `ui/kit.js` `switchEl`은 스스로 모양을 바꾸지 않음(호출 쪽이 `setSwitch` 해야 함). `memory/embedmodal.js`가 값(f.on)만 바꿔서 화면은 계속 꺼짐 → 켠 것처럼 안 보이고, 켜진 상태에선 클릭마다 false만 나와 끌 수 없었음. 같은 문제: `devtools.js` 패치 만들기의 `row2` 스위치 2개. 둘 다 `setSwitch(el, v)` 추가.
- 테스트: `tests/e2e/smoke.entry.js` '임베딩 스위치' 3항목(수정 전 2개 실패 확인). 다른 `switchEl` 사용처는 setSwitch·aria-checked 직접 변경·redraw로 처리하고 있음을 확인(editor.js set은 redraw, promptstab edit은 paint).
- `npm test` 621 pass / 0 fail, build·check 동일함, smoke 0 실패. 실제 RisuAI에서 저장 후 임베딩이 실제로 쓰이는지는 미확인(저장 로직 자체는 변경 없음).

#### 다음 작업 예정: 도구 탭 '에셋 태그 고치기' (보조모델, 수동)
- 사용자 결정: 범위는 직접 고르기(최근 N개 응답) · 미리보기 후 적용(되돌리기 포함) · 보조모델은 상황 판단까지 · 평소엔 작동 안 함(버튼 누를 때만).
- 결정: (다) 창에서 '엔진이 못 고친 것만 / 상황까지 전부' 선택. → 아래 '구현됨' 참고.
- 설계 메모: ① 엔진(`fixImgTags`) 먼저 → 남은 것만 보조모델에 (태그 앞뒤 문단 + 현재 태그 + 그 캐릭터·옷의 실제 키워드 목록만 전송, 채팅 전체 X) ② 답한 태그는 에셋 색인으로 재검증, 없는 이름은 버림 ③ 저장된 채팅 메시지를 바꾸므로 미리보기·되돌리기 필수 ④ **장기기억 식별 주의**: `messageIdentity`가 본문 전체 해시라 태그만 바꿔도 다른 메시지로 인식 → 고친 메시지의 앵커(at·h·mid)를 새 해시로 옮기는 처리 필요(`memoryreconcile.js` 레거시 마이그레이션 방식 참고) ⑤ 모델은 기존 보조모델 선택(`modelhub.js`) 재사용.

#### 구현됨: 도구 탭 '에셋 태그 고치기' (feat/1.8.2)
- 엔진 `engine/assetfix.js`(순수): `scanReplies`(응답별 태그 분류 exact/case/fuzzy/merged/default/keep/template/unknown, unresolved=default·keep·repeat(3연속), 범위 앞 응답으로 직전 옷 기억) · `aiItems`(mode unresolved|all, 최신부터 MAX_ITEMS 80, 키워드 목록은 sets로 공유, 태그 앞 360·뒤 220자 문맥) · `aiMessages`(봇 규칙 botRules) · `parseAiReply`(그 항목의 실제 키워드만, 같으면 버림, notes) · `changeRows`(AI 제안이 엔진 결과보다 우선) · `applyRows`(고른 줄만, 혼자 있는 줄 삭제 정리) · `renameIds`(기억 폴더 식별자 문자열 교체). `imgtagfix.js`에 `tagSpans`·`renderTag`·`resolveTag` 추가, keep 결과에 char 포함.
- 데이터 `data/assetfix.js`: `loadRange(api,n)`(마지막 n개 AI 응답 + 앞 3개), `applyFix`(다시 읽어 미리보기 뒤 바뀐 응답은 건너뜀, `setChatToIndex`, 기억 폴더가 있을 때만 `messageIdentity` 옛→새 교체, 되돌리기 기록 `dusk.assetfix.undo.v1`), `undoFix`(같은 채팅이 열려 있어야, chatId로 찾음, 그 뒤 바뀐 응답은 건너뜀), `lastUndo`. 에셋 색인은 `ctx.imgFix.assetIndex()`(교정 기능과 같은 캐시·모듈 묶음).
- 화면 `ui/screens/assetfix.js` `openAssetFix(ctx, {runAI})`(모델 선택은 loredusk와 같은 목록, 설정 `dusk.assetfix.ui.v1`), `tools.js` 타일 `#rb-tool-assetfix`(동적 import).
- 테스트: `tests/assetfix.test.js` 7, `tests/assetfix-data.test.js` 4, smoke '에셋 고치기' 5항목. `npm test` 632 pass / 0 fail, build·check 동일함, smoke 0 실패.
- 확인 못 한 것: 실제 RisuAI·RisuBard·PocketRisu에서 `setChatToIndex`로 바꾼 응답이 화면에 바로 반영되는지(새로고침 필요할 수 있음), 실제 보조모델이 JSON 형식을 지키는지·판단 품질, 아주 긴 채팅에서 `getCharacterFromIndex` 지연. 저장된 채팅을 바꾸는 유일한 기능 — '원본 채팅 수정 안 함' 원칙의 예외(사용자 요청, 미리보기·되돌리기로 보완).

#### 기본 프롬프트 위치 통일 (feat/1.8.2)
- 규칙: Dusk의 모든 AI 호출은 `runAI`/`callModel`의 `withUserPrompts`가 '내 프롬프트'(기억 단계, 앞·중간·뒤)를 넣는다. 기본 프롬프트 1(앞)·2(뒤)는 그 목록의 기본 항목(`memoryturn.js` dusk-default-front/back-v1). **지침 글에 MEMORY_DEFAULT_PROMPT_1/2를 직접 붙이지 말 것**(중복·위치 깨짐).
- 바뀐 곳: `data/memory.js` `userPrompts` — 리수폿 설정을 못 읽으면 `DEFAULT_PROMPT_BLOCKS`(앞=1, 뒤=2), 목록이 비어 있으면(사용자가 지움) null. 직접 붙이던 `data/gauge.js` design, `dev/aibuild/core.js` 메시지, `ui/screens/personabuilder.js`(번역·대화 2곳)에서 제거. 장기기억 분석(`noUserPrompts`, 대상 채팅 기준 직접 끼움)은 그대로.
- 테스트 `tests/defaultprompts.test.js` 3. `npm test` 635 pass / 0 fail, build·check 동일함, smoke 0 실패. 실제 모델 응답 영향은 미확인.

## 릴리스 v1.8.2 (2026-11-02, 사용자 지시)
- 릴리스 전 점검으로 추가 수정: 감정 이미지(`emotionImages`)도 에셋으로 읽음(빠지면 정상 태그가 지워질 수 있었음), 그룹 채팅은 교정 안 함, 상황 알림은 최근 응답 20개만 읽음. 테스트 3건 추가(`npm test` 638 pass).
- `package.json` 1.8.2, CHANGELOG `## v1.8.2 (2026-11-02)`(새로 생긴 것/바뀐 점/가벼워진 점/고친 점으로 정리), 아카 글 `docs/arca/v1.8.2.html`(태그 자동 교정이 중심, 시리즈 20편, v1.8.1 글 https://arca.live/b/characterai/187757569).
- feat/1.8.2 → main 빨리감기 머지 → release.yml이 v1.8.2 릴리스 생성.
- 다음 작업은 새 브랜치에서(사용자 지정 필요).

## v1.8.3 개발 중 (feat/1.8.2 브랜치에서 이어서, package.json은 1.8.2 그대로)
- 옷 규칙 변경(사용자 결정 2026-11-02): **동작 우선** — 옷에 없는 키워드는 그 키워드가 있는 다른 옷으로(`engine/imgtagfix.js` resolveIn, kind "outfit"). 어느 옷에도 없으면 그 옷의 default. 이전 (나) 규칙 문구는 모두 이걸로 대체.
- 에셋 태그 고치기: AI 키워드 목록이 그 캐릭터의 모든 옷 키워드(중복 제거), 답은 같은 옷 우선 → 없으면 그 키워드가 있는 옷. 상황 알림 문구에 'action only in another outfit → use that outfit' 추가.
- 테스트 갱신·추가, `npm test` 640 pass / 0 fail.
- (2026-11-02) 사용자 지시로 **v1.8.2 재릴리스**에 포함: CHANGELOG의 v1.8.3(개발 중) 항목을 v1.8.2로 합침, 아카 글 1-2를 '옷보다 동작이 먼저'로, 3-3 문구 수정. release.yml 주석 한 줄로 재실행(같은 버전 → 파일·설명 교체).

## 다음 후보: 장기기억이 사람 사이 커뮤니케이션을 더 잘 반영하게 (사용자와 검토 중, 2026-11-02)
- 확인한 현황: 감정 수치(`engine/memoryemo.js`)는 시간 감쇠 없음 · `attr` 종류는 pref|rel|job|home|belief 5가지(외모·성격 없음) · 거짓말/잘못된 믿음 기록 없음(`know`는 '누가 아는가'만) · 호칭·말투는 리수폿 위키 `core.speech`에만 있고 Dusk 분석엔 없음 · 재등장 공백 표시 없음 · 변화는 `memorytrust.js` classify/chain → 주입 때 `changeNote` "(was: …)".
- 후보: ① 외모·성격·처지 attr 추가 ② 재등장 공백 표시 ③ 변화 이전 기록 '(예전)' 표시 ④ 감정 식기(종류별 속도, 큰 사건은 느리게) ⑤ 잘못된 믿음/거짓말 기록 ⑥ 쌍별 호칭·말투 상태 ⑦ 갈등·사과·앙금 항목 ⑧ '누구 앞에서' 태도. 모두 기존 분석 호출에 얹기(추가 호출 없음). 추천 우선순위: ④·⑥ → ⑤ → ①~③.
- 새 브랜치에서 진행 권장(사용자가 이름 지정).
- 추가 후보(인간다움): ⑨ 관계 진도(쌍별 단계 — 감정 수치·함께한 장면·비밀로 코드 계산, '너무 빨리 친밀해지지 않기') ⑩ 둘만의 추억·농담(분석이 가끔 표시, 그 쌍이 함께 나오면 하나 주입) ⑪ 기억 흐려짐(잊기 전 단계에 '(흐릿한 기억)' 표시, 코드만) ⑫ 인물 목표(바라는 것/막는 것 1개) ⑬ 기념일(이야기 시간과 사건 날짜 일치 시 한 줄, 코드만) ⑭ 첫인상(첫 만남에만 기록, 얕은 관계일 때만 주입).
- 기준 모델: 사용자는 보조모델 하한을 DeepSeek V4 Flash로 봄 → 새 분석 항목은 짧은 규칙·한 줄 예시·'없으면 생략'·항목별 독립 검증(망가져도 기존 people/scene 유지), 판단이 어려운 ⑤는 기본 꺼짐 스위치.
- 추천 1차 묶음: ④ 감정 식기 · ⑥ 호칭·말투 · ② 재등장 공백 · ⑨ 관계 진도 · ⑪ 기억 흐려짐 · ⑩ 둘만의 추억.

# feat/1.8.3 — 사람다운 기억 (진행 중, 2026-11-02 사용자 지시)
범위: ①외모·성격·처지 변화 ②재등장 공백 ③변화 이전 기록 '(earlier)' ④감정 식기 ⑤거짓말·잘못된 믿음(기본 꺼짐) ⑥호칭·말투 ⑨관계 진도 ⑩둘만의 추억 ⑪기억 흐려짐. 추가 AI 호출 없음.
설계:
- 새 순수 모듈 `engine/memoryhuman.js`: 감정 실효값·식기(종류별 반감기, 바닥값), 재등장 공백, earlier 집합, fading, 관계 진도(공유 장면 수 + 애정·신뢰), talk/bond/belief 검증·반영·되돌리기(src, prev), 분석 입력·주입 문장, 분석 규칙 문장.
- 저장(폴더에 새 키, 기존 형식 변경 없음): `folder.talk[from>to]={from,to,call,tone,prev,src,at}`, `folder.bonds[]={id,a,b,moment,hook,at,src,used}`, `folder.beliefs[]={id,who,thinks,truth,by,open,src,at}`.
- 분석: attr 종류에 look·trait·status 추가, `talk`(최대 2, 처음·바뀔 때만), `bond`(중요 응답에서 최대 1), `belief`/`cleared`(설정 켤 때만 규칙·입력 포함). 입력에 talkState·beliefs.
- 감정 식기: 저장값은 분석 직전에 실효값으로 내려 적고(log why "cooled"), 주입·분석 입력은 실효값. 실제 변화(log why≠cooled) 기준 경과로 계산.
- 설정(memory inject): human(②③⑨⑪, 기본 켬) · cool(④, 기본 켬) · beliefs(⑤, 기본 끔). 화면은 기억 고급 설정(madv.js).

## feat/1.8.3 결과 (2026-11-02)
- 구현: `engine/memoryhuman.js`(위 설계 그대로) + 연결: `memoryprompt.js`(규칙 `humanRules`를 본문에 넣은 뒤 `withCustom(custom, base)`로 앞·중간·뒤 적용 — 게이지 규칙이 '뒤' 프롬프트 뒤에 붙던 기존 문제도 함께 해결, 입력 talkState·beliefs·beliefsOn, `validate`→`human`), `memoryapply.js`(applyAnalysis `cool` 옵션: coolEmo 후 applyEmo, applyHuman), `memoryreconcile.js`(revertHuman), `memoryemo.js`(emoForPrompt·emoLines에 `{now, eff}`), `memorytrust.js` ATTR_CATS look·trait·status, `data/memoryrunner.js`(coolOf·talk/belief 입력·cool 옵션), `memoryinject.js`(earlier/vague 표시, 재등장 공백, stage·talk·bond·belief 섹션 각 예산), `ui/screens/memory/madv.js` 스위치 3개(inject.human·cool 기본 켬, beliefs 기본 끔).
- 분석 지침 증가: 약 +100토큰(거짓말 켜면 +190). 주입은 해당 상황에서만, 기존 예산 상한 안.
- 테스트: `tests/memoryhuman.test.js` 11, `tests/memoryhuman-flow.test.js` 4, `prompt-position.test.js` 보강. `npm test` 655 pass / 0 fail, build·check 동일함, smoke 0 실패.
- 확인 못 한 것: 실제 보조모델(특히 DeepSeek V4 Flash 추론 끔/낮음)이 talk·bond·belief 형식을 지키는지와 판단 품질, 실제 대화에서 감정 반감기 값(적대 80·두려움 120·의존 240·애정 400 메시지)이 자연스러운지. 인물 위키 화면에는 talk·bonds·beliefs를 아직 보여 주지 않음(편집 UI 없음) — 필요하면 다음 작업.
- 리수폿 합친 호출(link.take) 결과에는 새 항목이 없음(그 경로는 사람다운 기억 분석 항목 없이 동작, 코드 계산 기능은 그대로 적용).

## 인물 위키 개편 (구현 완료, 2026-11-02, feat/1.8.3)
- 새 `ui/screens/memory/personv2.js` `personTabs(env,{r,doc,p,header,infoBlocks,logBlocks})` — `wikiview.js` personPage가 호출. 상태: `m.wkTab2`(sum|rel|info|log) · `m.wkWith`(관계 상대) · `m.wkFeelRev`.
- 탭 '요약 / 관계 / 상세 정보 / 기록'. 목업의 '달라진 점' 탭 대신 **'상세 정보'**(기존 위키 블록: 프로필·수치·기록 묶음·위키 패널). 달라진 점은 요약 카드 '이전과 달라진 점'에 표시. '기록' = 기존 관리(manage)·이야기 기록.
- 요약: 지금의 ○○(요약글+성격·처지·외모 칩) · 이전과 달라진 점 · 관계 한눈에(4칸 막대, 누르면 관계 탭) · 기억에 남은 순간(A~D, 예전 모습/흐릿한 기억).
- 관계: 상대 고르기 → 관계 진도 · 감정(식기 전 흐린 막대·식은 안내·반대 방향 보기·고치기=setTag) · 호칭·말투(고치기/직접 적기·잠그기·지우기) · 둘만의 추억(고치기·지우기) · 기대 차이 · 오해(진실을 알았어요·지우기).
- 엔진: `engine/memoryhuman.js` 끝 nowOf·counterparts·pairView·changesOf·currentAttrs·momentsOf + 편집 setTalk·toggleTalkLock·deleteTalk·editBond·deleteBond·resolveBelief·deleteBelief(사용자 수정은 user/lock 표시, src 제거). 시험 `tests/memoryhuman-view.test.js`.
- 수치·게이지: `wikiview.js`가 `parts.metrics`(doc.metrics → label·대상 이름) · `parts.gauges`(=`gaugeui.js` `gaugeRows`, 비동기)를 넘김. 요약 '수치 한눈에'(전부) · 관계 탭 '수치'(대상에 그 상대가 있는 것만) · 감정 카드 '아직 없음' 줄. 원래 카드(수치 상태·감정 게이지·게이지 블록)는 상세 정보에 그대로.
- CSS: `styles.js` `.rb-wk2-*` 블록(토큰만). `@container memwrap (min-width:1100px)`에서 요약 칸 고정 + 탭 칸 2열(요약 탭 숨김).
- 단어: 사용자 지시로 "일반적으로 알아들을 수 있을 정도"(관계 진도·감정·호칭·말투·둘만의 추억·기대 차이·오해).
- 확인: 실제 앱(tests/e2e/app.entry.js 기억+기록 데이터에 사람다운 기억·게이지 추가)으로 모바일 390px·PC 1440px 모든 탭 사진. 참고: 실제 앱 창은 PC에서도 기억 영역이 1100px 미만이라 '요약 왼쪽 고정' 2단은 거의 안 보이고 탭으로 동작. 이전엔 Playwright 가짜 데이터로 390px·1300px 사진(가로 넘침 없음, 오류 없음). 실제 RisuAI/RisuBard/PocketRisu 화면·실제 데이터로는 미확인.

## 1.8.3 추가 (2026-11-02): ⑦ 갈등·사과·앙금 · ⑧ 사람 앞 태도 · 상세 정보 탭 정리
- 엔진 `engine/memoryhuman.js`: 분석 `rift`(최대 1: id?, a, b, about, state open|apologized|resolved, grudge none|some|deep, who) · `face`(최대 1: who, to, alone, public). 저장 `folder.rifts[]`(back/src로 되돌리기, 깨끗이 화해=닫힘, 'some' 앙금은 화해 후 GRUDGE_FADE=200응답 뒤 주입 안 함) · `folder.faces{who>to}`. 분석 입력 `rifts`(열린 것), 주입 섹션 rift·face(장면에 둘 다 있을 때, 3명 이상이면 '다른 사람 있음'). 스위치는 inject.human. 규칙 길이 680자(시험 상한 700). 편집 resolveRift·deleteRift·setFace·deleteFace(잠금). 시험 `tests/memoryhuman-rift.test.js`.
- 관계 탭(`personv2.js`): 갈등 카드 · 사람 앞 태도 카드.
- 상세 정보 탭: 새 `ui/screens/memory/infotab.js` `infoTab(env, B)` — `wikiview.js` personPage가 `info: (go) => infoTab(...)`로 넘김(예전 profileBlock·metricCards·emoCards·secCard·blocks 삭제). `gaugeui.js`에 `gaugeSuggestBox`. 빈 항목 칩 → 채우기 창(좁은 화면은 아래 시트, `:has` 미지원이면 가운데 창). 'AI로 빈칸 채우기'는 기존 fillPlan(이 인물만: 빈 수치·성격) 그대로 — 빈 기록 묶음까지 한꺼번에 채우지는 않음.
- 레이아웃: 위키 페이지는 `memwrap` 컨테이너 안이 아니었음(→ 예전 `@container memwrap` 규칙이 안 먹던 원인). `.rb-wk2`를 `container:wk2`로 두고 상세 정보 2열은 `@container wk2 (min-width:760px)`, 요약 고정 2단은 `(min-width:1100px)`.
- 시험: smoke의 감정·게이지 확인 4개가 첫 위키 개편(35566f2)부터 실패하고 있었음(정보가 탭 뒤로 옮겨짐) → 새 구조로 고침, smoke 53/0. `run-app` 사이드바 순서·`run-memed` '기억 방식 아래 편집기'는 main에서도 실패하는 기존 실패.
- 최종 디자인: 인물 위키 최종안 캔버스(탭 4개 모바일·PC). 구현은 여기에 갈등·사람 앞 태도 카드가 더 있음.
- (2026-11-02) 간단 모드 기억 화면에 '기억 옵션' 카드(`mhome.js` memOptions, 고급 모드에선 숨김): inject.human·cool·beliefs 스위치 3개(고급 '대화에 넣기'와 같은 설정, `builders().save`). 주의: human은 inject.plus(장부 넣기, 고급 전용·기본 켬)가 켜져 있어야 동작. `run-app.mjs` 3단계 '간단 모드 스위치 1개' 검사는 머리 스위치만 세게 바꾸고 옵션 3개 검사 추가 — 단, run-app은 그 앞 사이드바 검사(기존 실패)에서 멈춰 3단계까지 못 감. 직접 Playwright로 저장·다시 그리기 확인함.

## 다음 작업: 전체 탭 UI 다듬기 (사용자 결정 2026-11-02, 아직 시작 전)
- 범위: **전체 탭 한 번에** — 홈 / 기억(장기 기억 메인·상황·시간선·열린 항목·관계, 코코아, 기억 카드) / 관리(캐릭터·모듈·플러그인) / 작업실(플러그인 꾸미기·AI로 봇 만들기·AI로 페르소나 만들기·도구·설정). 인물 위키는 끝남.
- 방식: **목업 먼저 → 사용자 확인 → 구현**. 새 Design 캔버스에 탭마다 '지금 / 개편안' 모바일(390) + PC(1280). 기존 UI 스타일(토큰 --rb-*, 카드·칩)은 유지.
- 목표 스타일 = 인물 위키 최종안: 자주 쓰는 것만 카드 · 빈 것/드문 것은 칩·한 줄 · 고정/삭제 등 부가 동작은 '…' 메뉴 · 위쪽 바로가기(넓으면 왼쪽 목록) · 넓은 화면 2열 · 쉬운 말(일반적으로 알아들을 정도).
- 현재 화면 사진: `tests/e2e/app.entry.js`의 `bootApp(seed,{memory:true,story:true})`로 실제 앱을 띄워 찍는다. 모바일은 뷰포트를 7000px로 늘려 요소 사진, PC는 앱 창이 높이 고정이라 안쪽 스크롤 영역을 내려가며 찍어 PIL로 이어 붙임(sticky 요소는 static으로). 첫 둘러보기 '건너뛰기', 임베딩 안내 '나중에'를 먼저 닫아야 함.
- 결정(2026-11-02, 목업 1 확정): 홈은 PC·모바일 모두 개편안(상태 카드+숫자 3개·이어서 하기·최근 기록, 빠른 설정은 지금 토글 5개 그대로 — 공정한 전개·유저 편향 없애기·이야기 시간 자동 삽입·이미지 태그 자동 교정·상황 알림, PC는 오른쪽 열 최근 기록 아래)이되 **바로가기(작은 4칸)와 '처음 둘러보기'는 유지**. 기억·작업실(·관리) 개요는 개편안(목록형 행+한 줄 요약, 작업실은 자주 쓰는 둘만 큰 카드). **모든 화면의 ? 도움말 버튼은 유지.**
- 진행: 목업 1 완료(`docs/mockups/ui-polish-1-hubs.html`, 사진 뺀 가벼운 판), 다음은 목업 2(장기 기억 묶음).
- (이전 기록) 목업 1 제작. 이후 목업 2(장기 기억 메인·상황·시간선·열린 항목·관계, 코코아, 기억 카드) → 3(캐릭터·모듈·플러그인) → 4(꾸미기·AI 봇·AI 페르소나·도구·설정). 구현은 목업 확인 뒤. 소스 코드는 아직 안 건드림.
- 촬영 요령 실제: 환경은 `npm ci` 불가(lock 없음) → `/opt/npm-tools/node_modules`의 esbuild·acorn·@esbuild·playwright를 `node_modules/`에 심볼릭 링크. 앱 화면은 `bootApp({...},{memory:true,story:true})` 후 '건너뛰기'·'나중에' 버튼을 눌러 닫고 촬영(모바일 390 하위 화면은 개요 카드를 눌러 들어가야 함).
- 주의: ① 컨테이너 쿼리는 실제 조상에 그 컨테이너가 있는지 확인(위키는 memwrap 밖이었음) ② e2e는 마지막 줄이 아니라 `grep ✘` 전체로 확인 ③ 기존 실패: run-app '사이드바 순서'(여기서 멈춰 뒤 단계 미실행), run-memed '기억 방식 아래 편집기' — main에서도 실패.

## 설정 '이야기 도우미 세부' 설명 정리 (2026-11-02)
- `ui/screens/settingstab.js` 고급 '이야기 도우미 세부'에서 유저 편향 없애기·공정한 전개 설명 note 2줄 삭제(재해석/존중 segmented와 그 설명, 이야기 시간 설명은 유지). CHANGELOG v1.8.3 '바뀐 점'에 기록.
- 홈 개편 때 참고: 두 기능 설명(유저 편향=공정한 전개 켜져 있을 때만 작동, 공정한 전개=요청이 조금 길어짐)을 홈 토글 쪽(ⓘ 등)에 붙일지 사용자에게 확인 중. 재해석/존중은 고급 설정에 남기는 쪽으로 제안.
- (2026-11-02, 사용자 결정) 홈에서 공정한 전개 꺼짐 + 유저 편향 켜기 → 공정한 전개도 함께 켜고 토스트로 이유 안내(`ui/screens/home.js` setDice, fairCur·fairSw). 공정한 전개를 끌 때 유저 편향은 그대로 둠(요청 없음). 시험 `tests/e2e/run-home-fair.mjs`(수정 전 3개 실패 확인).
- 다음: 전체 탭 UI 다듬기 목업 2 = **코코아 · 기억 카드** 탭부터(사용자 지정).
- (2026-11-02) 목업 2 '코코아·기억 카드' 제작 → 사용자 확인 대기(`docs/mockups/ui-polish-2-cocoa-cards.html`, 사진 뺀 판). 요지: 코코아 = 제목 1개+? · 켜기 카드에 '3개 중 1개 사용 중' · '사용할 스킬'과 '스킬 세트'를 한 목록으로(간단=줄마다 스위치, 고급=줄 아래 붙는 곳 칩 4개) · ZIP/JSON/삭제는 ··· · 'AI로 만들기'는 목록 머리(떠 있는 버튼이 모바일 탭바와 겹침) · 고급 묶음 한 줄씩 · PC 2열. 기억 카드 = 봇·채팅 한 줄 카드('바꾸기') · 만든 카드/새로 만들기 segmented · 2열 타일+'＋ 새 카드' · 단계 동그라미 5개 · 이전/다음 아래 오른쪽 고정 · PC는 오른쪽 카드 미리 보기.
- 발견한 버그(구현 때 수정): 기억 카드 탭 새로 만들기 단계 목록이 '1. 1. 인물'로 번호 이중 표시(`ui/screens/memory/compose.js` `ol.rb-mem-steps`, 카드 탭 `rb-cards2`에서 목록 CSS 미적용 추정).
- 촬영 요령 추가: 코코아는 `bootApp` 후 `__app.ctx.skills = createSkillStore(__api)`로 스킬 저장소를 넣고 세트를 importSet해야 실제 화면이 나옴(없으면 '준비되지 않았어요'). 경로는 `ctx.go("cocoa")`, `ctx.go("cards")`(state.mem.ctab="compose"로 새로 만들기).
- (2026-11-02) **목업 2 사용자 승인**("깔끔하고 직관적"). 다음 할 일: 목업 2대로 코코아(`ui/screens/memory/skills.js`, `ui/screens/cocoa.js`)·기억 카드(`ui/screens/cards/index.js`, `memory/cards.js`, `memory/compose.js`) 구현 + 단계 번호 이중 표시 버그 수정. 그다음 목업 3(관리: 캐릭터·모듈·플러그인) → 4(작업실). 목업 1(홈·개요)도 승인 상태라 함께 구현 가능.
- (2026-11-02, 사용자 결정) **진행 방식 변경: 모든 탭 목업을 먼저 하나씩 만들고 확인받은 뒤, 구현은 한 번에.** (위 '다음 할 일: 목업 2 구현'은 보류)
  - 완료·승인: 목업 1 홈·개요(`docs/mockups/ui-polish-1-hubs.html`) · 목업 2 코코아·기억 카드(`docs/mockups/ui-polish-2-cocoa-cards.html`).
  - 남은 목업 순서: ③ 장기 기억 묶음(메인·상황·시간선·열린 항목·관계) → ④ 관리(캐릭터·모듈·플러그인) → ⑤ 작업실(플러그인 꾸미기·AI로 봇 만들기·AI로 페르소나 만들기·도구·설정). 탭마다 '지금(사진) / 개편안' 모바일 390 + PC 1280, 사용자 확인 후 다음.
  - 목업 공통 규칙(확정): 자주 쓰는 것만 카드 · 부가 동작은 ··· 메뉴 · **? 도움말 버튼은 모든 화면 유지** · 넓으면 2열 · 쉬운 말 · 기존 토큰(--rb-*). 목업 HTML은 scratchpad의 생성 스크립트로 만들고, 저장소엔 사진 뺀 가벼운 판을 `docs/mockups/ui-polish-N-*.html`로 커밋(프로젝트 문서는 용량 가득이라 저장 불가).
  - 구현 단계에서 할 것: 목업 1~5 전부 + 기억 카드 단계 번호 이중 표시 버그. 공용 부품(목록 줄···· 메뉴·segmented·고급 묶음)은 kit.js로 묶기 검토.
- (2026-11-02) 목업 3 '장기 기억' 제작 → 사용자 확인 대기(`docs/mockups/ui-polish-3-memory.html`, 사진 뺀 판). 목업 1·2·인물 위키 규칙 그대로. 요지: **메인** = 머리 스위치+'사용 중' 카드를 상태 카드 하나(스위치·숫자 3·막대·범례)로 합침 · '지난 대화 분석'만 큰 버튼 · 인물 위키/기록 보기/카드로 만들기/다른 채팅은 작은 바로가기 4칸 · 기억 옵션 토글 3개 유지 · 설정은 한 줄 요약 목록 · 고급은 한 줄씩 접은 묶음 · PC 2열. **기록 보기**(mdetail.js) = 5구역(인물 위키·상황·시간선·열린 항목·관계) 칩에 개수 표시, **한 번에 한 구역만**(지금은 한 페이지 앵커 스크롤 → 동작 변경, 사용자 확인 필요) · 빈 구역은 한 줄 안내 · 상황·시간선은 세로 점 시간선 · 열린 항목 해결 버튼+···(삭제) · PC는 왼쪽 구역 목록+오른쪽 내용. **봇별 기억** = 틀 유지, '기억 켜짐 N/전체' 요약·지금 채팅 고정·? 추가.
- 촬영 요령 추가: 기록 보기는 `state.mem.page="detail"`만으론 안 열림 → 기억 홈에서 '인물 Wiki' 버튼 클릭으로 진입(botId 설정됨). 테스트 환경에서 봇별 기억·PC 기록 보기는 오류 알림이 섞여 사진 생략.
- (2026-11-02, 목업 3 확정·사용자 결정) 장기 기억 목업 3 전부 승인. **추가 결정: PC 고급 모드에서 '기억 방식'(자동/플러그인/BardWiki/끔 segmented)은 접지 않고 오른쪽 열 맨 위에 바로 보이게**(고급 묶음 목록에서는 뺌). 모바일 고급은 기존대로 접은 묶음(사용자가 PC만 지정함).
- 남은 목업: ④ 관리(캐릭터·모듈·플러그인) → ⑤ 작업실(플러그인 꾸미기·AI로 봇 만들기·AI로 페르소나 만들기·도구·설정).
- (2026-11-02) 목업 4 '관리(캐릭터·모듈·플러그인)' 제작 → 사용자 확인 대기(`docs/mockups/ui-polish-4-manage.html`, 사진 뺀 판). 요지: **캐릭터**(`ui/screens/characters.js`) 도구 두 줄 → 한 줄(개수·정렬 요약 + 'AI로 봇 만들기' + '＋ 새 봇' + ···[선택·폴더·정렬·가져오기]), 줄은 '편집'+···(AI로 다듬기·에셋·폴더 이동은 ···), '지금 채팅' 라벨, PC 2열 카드. **모듈**(`modules.js`) 필터 칩 6→'전체·켜짐·꺼짐'+'종류 ▾'(전역·LLA·MCP), '연결 N'은 이름 아래 작은 칩, 줄은 스위치·편집····, 도구 한 줄('＋ 새 모듈'+···), PC 2열. **플러그인**(`plugins.js`) 제목·설명 중복 제거, 탭(목록·연동 설정·만들기·저장소) 유지, 도구 한 줄('업데이트 확인'+···[새로고침·내보내기]), '미분류 N'은 접는 머리. 개요 화면은 목업 1 기준.
- 남은 목업: ⑤ 작업실(플러그인 꾸미기·AI로 봇 만들기·AI로 페르소나 만들기·도구·설정).
- (2026-11-02, 목업 4 수정·사용자 결정) **캐릭터·모듈은 리스트형 유지(PC 2열 카드 안 함), 정렬·폴더 버튼은 밖에 그대로**, 끌어서 순서 바꾸기(⠿)·폴더 머리 줄 유지. ···에는 드문 것만(캐릭터: 선택·가져오기 / 모듈: 선택). 새 디자인 스타일(카드·줄 모양·'지금 채팅' 라벨·'연결 N' 칩·필터 '종류 ▾')은 승인. 플러그인 개편안은 승인("깔끔").
- (2026-11-02) 목업 4 최종 승인("이대로"). 목업 5 '작업실' 제작 → 사용자 확인 대기(`docs/mockups/ui-polish-5-work.html`). 요지: **꾸미기**(themestudio/look) 제목 1개·색·밝기·글자 크기 한 카드·'내 채팅 테마 만들기'는 한 줄 목록·PC 2열(오른쪽 미리보기 고정). **AI로 봇 만들기**(aitab.js) 1·2·3 번호 단계 카드·'AI 창 열기'는 아래 고정 하나(위쪽 중복 제거)·안쪽 탭 5개는 한 줄 칩·'사용법'은 ?로·봇 편집 머리/탭 줄 유지·PC 오른쪽 시작하기 상자 고정. **AI로 페르소나**(personabuilder.js) 제목 3중 제거·페르소나 한 줄+····AI로 쓰기는 글 상자1+전체 쓰기/빈 칸만 채우기(추가 지시·번역·수정은 ···)·슬롯머신 한 줄로 접기·항목 폴더는 줄(개수·AI·스위치), 누른 것만 펼침·PC 2열·떠 있는 'AI 대화' 유지. **도구**(tools.js) 타일 7개 → '자주 쓰는 도구 3'+'확인·복구 4' 목록·'도움 주신 분들'은 내용 그대로 한 줄 목록·PC 2열. **설정**(settingstab.js) 간단은 묶음 이름만(화면·백업·도움말)·고급은 묶음별 한 줄 목록(현재 값 오른쪽), 재해석/존중은 바로 고르기 유지, 정리·기록 타일→목록, '이럴 땐 여기로'는 ? 안으로·PC 2열.
- (2026-11-02) 버그 2건 수정(사용자 리포트):
  - 홈 '장기 기억(모든 채팅)' 스위치: 원인 = `home.js` refreshStatus가 상태 줄을 다시 그릴 때 처음 읽은 `globalOn`으로 스위치를 새로 만들어 눌러도 되돌아감(끈 뒤 다시 켤 수 없음). 수정 = refreshStatus에서 `memoryGlobalOn(최신 idx)`로 다시 읽음. 시험 `tests/e2e/run-home-memall.mjs`(수정 전 2개 실패 확인).
  - 호감도 HUD가 Yumi Translator 플로팅 버튼과 겹침: 원인 = `engine/affhud.js` 기본 CSS `.dafx-aff{top:12px;right:12px}`. 수정 = `top:max(112px, calc(env(safe-area-inset-top) + 100px)); right:max(12px, env(safe-area-inset-right))`(사용자 제안값), AI 디자인 지침(`affprompts.js`) 위치 문구도 맞춤. 시험 `tests/affhud.test.js` 1개 추가. **이미 설치된 HUD(봇 배경 HTML에 저장됨)는 자동으로 안 바뀜** — 다시 설치해야 적용(자동 마이그레이션은 저장 데이터 변경이라 사용자 확인 필요).
- (2026-11-02, 목업 5 수정·사용자 지시) 도구 '도움 주신 분들'에서 **원문 글 링크 제거**(이름·한 줄 설명만). **플러그인 꾸미기 폭 확장**: 테마 묶음 6(기본 회백·따뜻한 종이·차가운 회색·숯·미드나잇·보랏빛 밤 = 바탕+강조) · 강조 색 6→12(따뜻한/차분한) · 그라데이션 5(노을·황혼·밤하늘·오로라·복숭아)+직접 · 글자 크기 '아주 크게' · 고급 직접 색에 바탕·카드·글자 색(+대비 검사·자동 맞추기) · 모양(모서리·그림자·테두리·글꼴[기본·기기 글꼴·명조·둥근]) · 움직임 줄이기 · 내 테마(저장·테마 코드 주고받기) · PC 3열(미리보기 고정). 구현 시 `theme.js`에 새 토큰·정규화(예전 저장 테마 호환), 대비 검사, 외부 글꼴 불가(기기 글꼴만).
- (2026-11-02, 목업 5 수정 2·사용자 지시 "조금 더") 꾸미기 추가 확장: 테마 묶음 12(+벚꽃·민트 크림·세피아·OLED 블랙·숲속·바다)+'🎲 아무거나' · 강조 색 18(파스텔 6 추가, 버튼 글자 자동 어둡게) · 그라데이션 8(+숲·모래·네온)+방향(가로·대각선·세로) · 밝기 '시간 따라' · 고급 '바탕'(무늬 없음·점·모눈·종이 / 바탕 그라데이션 / 카드 유리 효과 / PC 사이드바 색 / 강조 색 쓰는 곳) · 모양에 아이콘 굵기 · 글자(글꼴 5[+고정폭]·굵기·줄 높이) · 내 테마 여러 개 저장·밝을 때/어두울 때 따로 · 미리보기 밝게/어둡게 전환.
- (2026-11-02, 사용자 요청) 목업 6 '시작 안내'(처음 설치 시 플러그인 창 전체 화면 마법사) 제작 → 확인 대기(`docs/mockups/ui-polish-6-onboarding.html`). 단계: 0 환영('설정하고 시작하기'/'나중에 하기'=기본값) · 1 화면 모드·글자 크기 · 2 테마 묶음·밝기(즉시 미리보기) · 3 장기 기억 켜기·기록할 AI(리스 보조 모델/내 API)·수준(가볍게/기본/전부) · 4 기억 옵션 3·이야기 도우미 4 토글 · 5 이미 쓰던 것(HypaPlus·코코아전트·RisuPot 중복 경고·임베딩, 찾은 것만/없으면 자동 통과) · 6 요약+'바꾸기'+? 안내. 단계마다 건너뛰기·이전, 즉시 적용. PC: 왼쪽 단계 목록·가운데·오른쪽 미리보기.
  - 합칠 것(자동 표시 중단): 처음 둘러보기(`ui/tour.js` 11단계) · 기억 '처음 설정하기'(`memory/setup.js`, `engine/firstrun.js` WIZARD) · 임베딩 안내(`memory/embeddingguide.js`) · HypaPlus 안내(`memory/hypamodal.js`) · 프롬프트 첫 안내(`promptstab.js` maybePromptIntro). 유지: ? 화면별 둘러보기(`ui/screentours.js`, 누를 때만) · '새로 바뀐 점'.
  - 대상: 새로 설치한 사람만 자동. 기존 사용자는 '새로 바뀐 점'에 '시작 안내 다시 보기' 버튼, 설정 → 도움말에도 추가. 기존 설정 건드리지 않음.
- (2026-11-02, 목업 6 승인·수정) 시작 안내 승인. **2단계 꾸미기는 '플러그인 꾸미기' 기본 화면과 같은 선택지**: 미리보기(맨 위) · 테마 묶음 12+🎲 아무거나 · 강조 색 18(따뜻한·차분한·파스텔) · 그라데이션 8+방향 · 밝기 4 · '모양·글꼴 더 고르기' 펼침(모서리·그림자·글꼴·바탕 무늬). 구현 시 꾸미기 화면과 같은 부품을 재사용할 것.
- **목업 1~6 전부 확정 → 다음은 한 번에 구현**(새 챗 권장). 순서 제안: 공용 부품(kit) → theme.js 확장 → 홈·개요 → 장기 기억 → 코코아·기억 카드 → 관리 → 작업실 → 시작 안내(기존 자동 안내 5개 정리) → e2e/스크린샷 확인.
- (2026-11-02, 목업 6 수정) PC 시작 안내 2단계: 가운데 = 테마 묶음·강조 색·그라데이션, **오른쪽 = 미리보기 아래에 밝기 → 그라데이션 방향(가로·대각선·세로) → '모양·글꼴 더 고르기'**.
- (2026-11-02, 사용자 결정·목업 6 최종) **임베딩 설정은 3단계(장기 기억)에서 함께**(5단계에서 빼기). **시작 안내는 기존 사용자·새 사용자 상관없이 처음 한 번은 무조건 자동으로 띄움**(본 적 있는지 저장 키로 한 번만). 앞의 '새로 설치한 사람만' 문구는 이것으로 대체.

# 구현 진행 (목업 1~6, 2026-11-02 시작)
- (2026-11-02, 목업 6 수정·사용자 결정) **3단계 장기 기억에 임베딩 설정 포함**(쓰기 스위치·API 주소·모델·키(이 기기에만)·연결 테스트, 선택 사항 — 기존 `memory/embedmodal.js` 저장 로직 재사용). 5단계에서는 임베딩 뺌. **표시 대상 변경: 새로 받은 사람·기존 사용자 상관없이 이 버전을 처음 열 때 모두에게 한 번 무조건 표시.** 기존 사용자는 현재 설정이 미리 골라진 채 시작(초기화 없음), 끝내거나 '나중에 하기' 후엔 자동으로 다시 안 뜸, 설정 → 도움말 '시작 안내 다시 보기'. (위 '새로 설치한 사람만' 문구는 이걸로 대체)
- (2026-11-02, 사용자 지시) 시작 안내 임베딩: **기존 기본값을 미리 채움**(`engine/embed.js` DEFAULT_EMBED — 주소 `https://api.voyageai.com/v1/embeddings`, 모델 `voyage-4-large`, 스위치 꺼짐). 키만 넣으면 켤 수 있게. 기존 사용자는 저장된 값이 있으면 그 값을 보여 줌.
- (2026-11-02, 구현 1차 완료·푸시) **공용 부품 + 꾸미기**: `ui/themekit.js`(카탈로그: 테마 묶음 12·강조 색 18·그라데이션 8·글꼴 5 등) · `ui/theme.js` 확장(새 필드 기본값=예전 모습, 예전 저장 호환, `applySet/randomSet/themeCode/parseThemeCode/pickLook`, 묶음·직접 색 대비 자동 맞춤, 밝기 'time') · `ui/lookparts.js`(꾸미기·시작 안내가 같이 쓸 선택 부품; `lookParts({get,set})`) · `ui/screens/settings.js` 꾸미기 재작성(PC 2열+미리보기 고정, 내 테마, 코드) · `styles.js` 끝에 새 토큰 CSS · `app.js applyTheme`에 rb-glass/rb-calm. 시험: `tests/theme-v2.test.js`, `tests/e2e/run-look.mjs`(PC·모바일 34항목).
- **남은 구현(순서)**: 홈·기억 개요(목업 1) → 장기 기억(3) → 코코아·기억 카드(2, '1. 1. 인물' 번호 버그) → 관리(4) → 작업실: AI봇·페르소나·도구·설정(5) → 시작 안내(6; 꾸미기 부품 `lookParts` 재사용, `ui/tour.js` 등 자동 안내 5개 정리). 참고: 모바일 아래 탭은 이미 홈·기억·관리·작업실 4칸. 원격에 `build: dusk_atelier.js` 자동 커밋이 올라오니 push 전 `git pull --rebase`(충돌 나면 `npm run build`로 재생성). `tests/e2e/run-app.mjs`는 앞부분이 옛 구조라 '사이드바 순서'에서 막힘(기존 실패).
- (2026-11-02, **구현 완료** · 목업 1~6 전부) 커밋으로 나눠 푸시함. 파일별 요지:
  - 홈 `screens/home.js`(상태 카드+숫자 `rb-hnums`, 작은 바로가기 `rb-hdo-sm`, 이어서 하기 `rb-hcont`) · 개요 `screens/sectionhome.js`(목록 행 `rb-hubrow`+개수, 작업실 큰 카드 2, `app.js`가 개요에서 `rb-on-hub`로 칩 줄 숨김).
  - 장기 기억 `memory/mhome.js`(상태 카드 `rb-mem-statuscard`, 바로가기 4, 고급은 `madv.js advancedGroups()` → 접은 묶음 `rb-mem-grp`; PC 고급은 기억 방식 오른쪽 맨 위) · `mdetail.js`(한 구역씩, 칩 개수, PC 왼쪽 목록) · `ledger.js`/`scenes.js` 빈 구역 한 줄 · `mbots.js` 요약.
  - 코코아 `memory/skills.js`(한 목록···· 메뉴·고급 묶음) · `cocoa.js`+`skillchat.js`(noFab, 목록 머리 'AI로 만들기'). 기억 카드 `cards/index.js`(한 줄 카드·봇/채팅 고르기 창·segmented) · `memory/compose.js`(동그라미 단계·오른쪽 이전/다음·PC 미리 보기) · `memory/cards.js`.
  - 관리 `characters.js`·`modules.js`·`plugins.js`(도구 한 줄+···, 편집+···, 지금 채팅 라벨, 종류 필터, 연결 칩).
  - 작업실 `settings.js`(꾸미기)·`tools.js`(목록 2묶음·도움 주신 분들)·`settingstab.js`(묶음+현재 값 `valRow`)·`aitab.js`(단계 카드·시작하기 상자)·`personabuilder.js`(접기·2열).
  - 시작 안내 `ui/onboarding.js`(`maybeOnboarding`/`openOnboarding`, `ONBOARD_VER=1`, 끝/나중에 → onboardDone·tourDone·promptIntroDone + 임베딩·AI 제작 안내 키 저장). `app.js` 열 때 시작 안내 → 새로 바뀐 점 → 둘러보기 순. 설정 → 도움말 '시작 안내 다시 보기'(`ctx.openOnboarding`). 기억 처음 설정 저장은 `memory/setup.js applyMemorySetup/readMemorySetup`로 나눠 같이 씀.
  - 공용: `ui/themekit.js`·`theme.js`·`lookparts.js`, CSS는 `styles.js` 끝부분 '1.8.3' 블록들. 아이콘 `message-circle`·`arrow-up` 추가(`tests/icons-used.test.js`가 없는 아이콘 이름을 잡음).
  - 시험: `tests/e2e/run-hubs·run-cards·run-manage·run-work·run-onboard·run-look.mjs` 새로. `app.entry.js` bootApp은 시작 안내를 기본 '본 것'으로(시험할 때 `opts.onboard`), 스킬 저장소(`opts.skills`로 세트 3개). `run-memed`는 새 메뉴 구조로 고쳐 통과(32/32). `run-app.mjs`는 앞부분 옛 구조라 여전히 '사이드바 순서'에서 멈춤(기존).
  - 확인 못 함: 실제 RisuAI·RisuBard·PocketRisu 화면, 기기 글꼴 차이, 시작 안내의 '내 API'·임베딩 연결 테스트 실제 호출.
- 다음 할 일 후보: `run-app.mjs` 새 메뉴 구조로 정리 · 버전 올리기/릴리스(사용자 지시 때) · 실제 환경 확인 뒤 다듬기.

## 다음 작업 (사용자 요청 2026-11-02 22:15, 아직 시작 전)
- 완료: 장기 기억 진입 시 임베딩 안내 자동 표시 제거(mhome.js).
- ① [x] **유저 편향 없애기 강도 (완료 2026-11-02)**: 홈 '유저 편향 없애기' 줄은 스위치 대신 박스 버튼(`#rb-dice-row`, 오른쪽에 꺼짐/강도 표시) → 누르면 상세 창(`ui/dicedetail.js` `diceRow`/`openDiceDetail`, 홈·시작 안내 4단계 공용). 상세 = 사용하기 스위치(켜면 공정한 전개도 같이 켬, 기존 setDice 로직) + 강도 약하게·보통·강하게 + ?(작동 방식) + **고급 모드만** 난이도 수치 4개(쉬움≤보통≤어려움≤극악, 1~100)·주사위 개수(1~6) 직접 입력('직접 입력 적용' → level=custom).
  - 수치(엔진 `DICE_LEVELS`): 약하게 10/35/60/85 · **보통 20/50/75/95(예전 값 그대로)** · 강하게 30/60/85/98. 개수는 프리셋 3. 지침 문장에 `easy N, normal N, …`로 들어감. 순수 함수 `normalizeCuts/normalizeCount/resolveDice`(engine/fairplay.js).
  - 저장(추가만, 기존 키 불변·마이그레이션 불필요): `dusk.ui.fairDiceLevel`(weak|normal|strong|custom, 기본 normal) · `dusk.ui.fairDiceCuts`(JSON) · `dusk.ui.fairDiceCount`. `data/fairplay.js`에 `loadDiceLevel/loadDiceCustom`, 훅에 `setDiceLevel/setDiceCustom/diceLevel`.
  - 같이 고침: 시작 안내(z 300) 위에서 여는 모달(z 50)이 가려지던 문제 → `.rb-onb~.rb-modal{z-index:310}`(HypaPlus 가져오기 창도 해당).
  - 시험: `tests/fairplay-level.test.js`(6개, 구현 전 실패 확인) · `tests/e2e/run-home-dice.mjs`(간단·고급 25항목) · `run-home-fair`·`run-hubs`·`run-onboard`는 새 박스 구조에 맞춰 고침.
  - 확인 못 함: 실제 보조모델이 바뀐 수치(약하게/강하게)를 지침대로 따르는지, 실제 RisuAI·RisuBard·PocketRisu 화면.
- ② [x] **주사위 결과 표시 (완료 2026-11-02)** + ③ [x] **모델 호출 표시 (완료)**: 둘 다 `data/turninfo.js`(`createTurnInfo`, main.js에서 `app.ctx.turnInfo`)와 순수 `engine/turninfo.js`. 홈 빠른 설정 토글 2개(`dusk.ui.diceShow` 기본 꺼짐 · `dusk.ui.callShow` 기본 꺼짐(2026-11-03 사용자 요청으로 변경), RisuBard=`bardWiki.getDocuments` 있으면 훅 안 달고 모델 호출 토글 숨김).
  - 흐름: beforeRequest에서 시작 시각·모델명(`getDatabase(["aiModel","subModel"])`, 30초 캐시)·입력 토큰 어림 → output에서 응답 앞부분 열쇠(`headKey`)·첫/마지막 글자 시각 기록(스트리밍은 앞부분 이어지면 갱신, 1.5초 잠잠하면 완료) → display에서 `matchRecord`로 맞는 응답 아래에 접는 블록(`x-dusk="dice"`/`"turn"`) 붙임. 저장 채팅은 그대로. 기록은 `dusk-turn-info`(최근 100).
  - 주사위: `fairPlay.lastDice()`(요청마다 굴림·수치 보관)를 응답 기록에 붙임. 판정 `judgeRoll(roll, 목표)`: 굴림−목표 ≥20 대성공 · ≥5 성공 · ±5 안 애매 · >−25 실패 · 그 이하 대실패, 1은 늘 대실패·100은 늘 대성공. AI가 어떤 난이도를 골랐는지는 알 수 없어서 4난이도 전부에 대한 판정을 보여줌. 굴러가는 애니메이션은 화면 문서에 심는 keyframes(`dusk-dice-roll`, 움직임 줄이기 존중).
  - 모델 호출: 화면 구석 칩(`x-dusk="callchip"`, 리스 화면 문서에 `getRootDocument` 래퍼로 만듦, `<details>`라 클릭만으로 펼침 → 로어북 목록은 `loreLog.last()`). 완료 15초 뒤 사라짐. 보조 호출은 출력 훅이 없어 4초만 '호출 중'으로 알림. 토큰은 글자 수 어림(`estimateTokens`).
  - 시험: `tests/turninfo.test.js`(6개) · `tests/e2e/run-home-turn.mjs`. lorelog에 `recordFor/last` 추가.
  - 확인 못 한 것(실제 호스트 필요): 모델 이름 필드(`aiModel`/`subModel`)가 RisuAI·PocketRisu에서 맞는지, 화면 구석 칩이 실제 화면에서 위치·표시가 괜찮은지(`getRootDocument` 래퍼의 `setInnerHTML` 등), 응답 아래 블록이 호스트 HTML 정리(sanitize)에서 `<details>`·`animation` 인라인 style이 살아남는지, display 훅이 스트리밍 중 반복 호출될 때 부하.
- 다음 후보: 위 '확인 못 한 것'을 실제 환경에서 확인 · 버전 올리기/릴리스(사용자 지시 때) · `run-app.mjs` 새 메뉴 구조로 정리.

## 2026-11-03 사용자 요청 묶음 (완료)
- **캐시 깨짐(치명)**: 원인 = 주사위 굴림값이 맨 앞 시스템 지침(`buildFairText`)에 들어가 요청마다 접두부가 바뀜. 수정 = `engine/fairplay.js` 고정 규칙 `diceRules`(굴림·힌트 없음)는 앞 지침에, 굴림값 `diceRollText`(`[Dusk Dice]`)는 마지막 user 메시지 바로 앞에 별도 system으로(`insertFairness`). 재해석/존중은 고정 문장만 다름 → 원인 아님. 시험 `fairplay-v168` '캐시' 케이스(마지막 user 앞까지 동일).
- 모델 호출 표시 기본 꺼짐(`loadCallShow`) · 설정 버튼 아이콘 `cog`(icons.js, app.js) · 도구 스페셜 땡스 카드(`tools.js` `.rb-sthanks*`) · 인물 위키 2열을 CSS columns(masonry)로(`.rb-wk3-grid`, `.rb-wk2-cards`) · 열린 채팅 없을 때 기억 홈에 설정 카드·기억 옵션·(고급)전체 설정(`mhome.js settingsCards`).
- **{{user}} = 나**: `engine/memoryuser.js normalizeUserNames`(페르소나 이름·user·유저·플레이어 → `{{user}}`, people·rel·emo·scene.who·know) · 분석 지침에 한 줄 추가(memoryprompt.js) · `applyAnalysis({userNames})`, runner가 `getDatabase(["username"])`(60초 캐시)로 넘김 · 위키 라벨 '나와의 관계'. 시험 `tests/memory-user-identity.test.js`. 기존에 갈라져 쌓인 페르소나 이름 인물은 자동 병합 안 함(저장 데이터 변경이라 필요하면 사용자 확인 후).
- **탭 이동 멈춤**: 원인 추정 = 홈·기억 화면이 탭 진입마다 `currentChat()` → `getCharacterFromIndex`(봇의 모든 채팅 복사, 실제 호스트에서 수백 ms). 수정 = `memoryswitches.js` 위치(ci:ti)별 30초 캐시, 쓰기·창 열기 때 `dbcache.js cacheGen()`으로 비움. 시험 `tests/currentchat-cache.test.js`, 측정 스크립트 `tests/e2e/run-tabperf.mjs`(시험 환경은 API가 즉시라 체감 차이는 실제 호스트에서만 확인 가능).
- 확인 못 함: 실제 호스트에서 캐시 적중률(프로바이더 로그), 탭 이동 체감, 아이콘·땡스 카드 실제 테마별 모양.

## 2026-11-03 추가 기능 (사용자 지시 1·2·4·5·6, 완료)
- RisuAI 소스 확인(kwaroran/RisuAI `src/ts/process/index.svelte.ts`·`request/anthropic.ts`·`request.ts`): 캐시 지점(`cachePoint`)은 리스가 먼저 찍고(자동=마지막 user 3개, 프롬프트 템플릿 'cache' 카드=깊이·역할) 플러그인 beforeRequest는 그 뒤에 받음. Claude 변환에서 첫 메시지 이후 system은 "System: …" user로 바뀌고 같은 역할끼리 한 텍스트 블록으로 합쳐짐(캐시 지점은 합친 블록 끝). → 주사위는 마지막 user와 합쳐지므로, `insertFairness`가 캐시 지점이 1~3개 있을 때만 주사위 앞 assistant에 `cachePoint` 추가(4개 한도, 원본 불변). 시험 `tests/cache-hit.test.js`.
- ① 캐시 적중 어림: `engine/turninfo.js prefixInfo/cacheLine`(직전 메인 요청과 앞부분 같은 토큰·비율, 깨진 메시지 위치, Dusk 표식이면 이름) → `data/turninfo.js` rec.cache, 칩·응답 아래 '캐시(어림)' 줄. 요청 훅은 시작 5초 뒤 remove+add로 맨 뒤로(다른 Dusk 훅 뒤의 최종 프롬프트를 보려고). 실제 프로바이더 적중과 다를 수 있음(어림).
- ② 주사위 기록: `data/fairplay.js` `DICE_LOG_KEY "dusk-dice-log"`(최근 300, 굴릴 때 채팅 정보와 함께, 1.5초 모아 저장), `loadDiceLog/clearDiceLog`, `engine/turninfo.js diceStats`. 화면 `ui/dicedetail.js openDiceLog`(이 채팅/전체·통계·지우기). main에서 `chatRef`로 `memory.switches.currentChat` 연결.
- ④ 합치기: `engine/memoryuser.js userMergePlan/mergeIntoUser`(people·emo·talk·rels·faces·exp·bonds·rifts·beliefs·scenes.who). 저장 데이터 변경이라 '나' 화면에서 미리 보기+확인 후에만. 위키(리수폿 문서)는 건드리지 않음.
- ⑤ '나' 화면: `ui/screens/memory/mepage.js`(m.page="me", 기억 홈 `#rb-mem-go-me` 한 줄 카드), 데이터 `meView`(counterparts/pairView 재사용). CSS `.rb-me*`(styles.js 끝), 넓으면 2열 columns.
- ⑥ 채팅 메뉴: `data/chatmenu.js`(`registerButton` location "chat", id 고정 `dusk-qt-fair|dice|show`로 다시 등록해 이름 갱신). main에서 fairPlay.set/setDice·turnInfo.setDiceShow를 감싸 어디서 바꿔도 이름 갱신. 설정 '로어북 · 채팅 메뉴'에 보임/숨김(`dusk.ui.chatQuick`, 기본 보임).
- 시험: `cache-hit`·`dice-log`·`memory-user-merge`·`chatmenu` 단위, e2e `run-me.mjs`(PC·모바일 16). e2e에서 `.rb-dice .btns button`은 버튼이 2개라 '닫기' 글자로 고름.
- 확인 못 함: 실제 Claude 캐시 적중(프로바이더 사용량), 채팅 메뉴 버튼이 RisuBard·PocketRisu에 있는지(없으면 조용히 생략), '나' 화면의 실제 데이터 품질.
- (2026-11-03, 사용자 결정) 주사위 앞 캐시 지점은 리스가 캐시를 안 써도 찍음(`points < 4`면). 리스 캐시를 안 쓰던 Claude 사용자는 그 지점까지 캐시 쓰기 비용(입력 단가의 약 1.25배)이 생기고 다음 턴부터 읽기 할인을 받음.

## 2026-11-03 추가 2 (사용자 지시 1·2·4·5, 3번은 이미 기본값이라 생략)
- 3번(장기 기억 넣는 위치): 이미 기본 `inject.position = "beforeLastUser"`(마지막 입력 바로 앞), 고급 '삽입 위치'로 변경 가능 → 작업 없음. 리수폿 로어북 방식(lore)은 로어북 위치를 따름.
- ① 리롤 같은 주사위: `engine/fairplay.js turnKey`(Dusk 메시지 뺀 전체 해시) → `data/fairplay.js` sameTurn(같은 열쇠·같은 개수·6시간 안이면 같은 rolls, 기록은 새 턴만). 기존 시험 3개를 '같은 메시지 = 같은 값'에 맞게 고침.
- ⑤ 판정 표식: 고정 규칙에 `<!-- dusk-roll: 행동 | easy|normal|hard|extreme | 굴림 | success|partial|fail -->` 남기기 지시(캐시 영향 없음). `parseRollMarks`, `makeDice`가 지난 턴(마지막 user 앞 assistant) 표식을 `prev`로 → `diceRollText` 'Last turn's judged outcomes'. 화면 `diceHtml(rec, marks)`는 표식이 있으면 실제 행동·난이도. 기억 분석 입력에서는 표식 제거(`memoryrunner.js noRoll`). 모델이 표식을 안 지키면 예전처럼 4난이도 표.
- ② 캐시 깨짐 알림: `data/turninfo.js` `CACHE_ALERT_KEY "dusk.ui.cacheAlert"`(기본 켜짐), 앞부분 < 50% & 전체 ≥ 1500토큰이면 칩 9초(호출 표시가 켜져 있으면 생략). 설정 고급 '이야기 도우미'에 줄(`#rb-set-cachealert`).
- ④ '나' 고치기: `mepage.js editDialog`(호칭·말투·감정 6개) → `setTalk`/`setTag`(잠김). e2e `run-me.mjs` 22항목.
- 확인 못 함: 실제 모델이 판정 표식을 잘 남기는지(특히 작은 모델), 리스 화면에서 HTML 주석이 정말 안 보이는지(마크다운 렌더 기준으론 숨김).

## 2026-11-03 전체 점검 (사용자 지시)
- 고친 버그(시험 `tests/audit-183.test.js` 5개 고치기 전 실패 확인 + e2e `run-home-dice` Esc 항목):
  - turninfo: 응답이 안 오면 '추론 중' 칩 타이머가 영원히 돎 → 5분(`TICK_MAX`) 뒤 멈추고 치움. 호출 표시를 끄면 `stopTick()`. 캐시 알림만 켜져 있으면 `pending`을 안 만들어 응답 기록 저장 안 함.
  - fairplay `turnKey`: system 메시지(기억·이야기 시간 주입)까지 넣어 리롤 판별이 깨짐 → user·assistant만.
  - memoryswitches: 30초 캐시가 채팅 삭제 직후 틀릴 수 있음 → `currentChat({ fresh: true })`, 요청마다 쓰는 내 프롬프트 범위(`data/memory.js`)는 fresh.
  - kit `modal`: 창 위 창에서 Esc가 모든 창을 닫음 → 맨 위 `.rb-modal`만.
  - chatmenu·quickset: RisuBard(응답 아래 표시 불가)에서 '주사위 결과 표시' 숨김. quickset `setDice` 실패 시 다시 던져(`e.shown`) 상세 창 스위치가 되돌아가게.
- 리스 소스로 확인한 것: replacer 두 번째 인자 = `'model'|'submodel'|'memory'|'emotion'|'otherAx'|'translate'`(메인 판별 맞음). `cachePoint`는 Claude 요청에서만 쓰이고 OpenAI 계열은 지워서 보냄(Gemini 요청 코드에서는 안 씀) → '항상 찍기'가 다른 프로바이더에 영향 없음.
- 전체 시험: 단위 719 통과, e2e 18종 통과(`run-tabs`는 4번 중 1번 41줄 모바일 로어북 항목 클릭 타이밍으로 멈춤 — 기존 시험 흔들림, 코드 문제 아님). `run-app.mjs`는 옛 메뉴(리수폿·인물 탭) 기준이라 첫 확인에서 멈춤(기존, 새 시험들이 같은 화면을 다룸).
- 못 한 것: eslint 등 정적 검사(npm 레지스트리 접속 불가), 실제 호스트 확인.

## 2026-11-03 {{user}} 이름 표시 · 마스코트 루네
- 기록 보기에서 {{user}} → 페르소나 이름(`db.username`, 없으면 '나'): `ui/screens/memory/username.js`(userText 조사 맞춤, `watchUserName` MutationObserver로 부분 갱신까지, 입력칸·편집 영역 제외 — 저장 값 불변). mdetail 진입 시 연결, personv2·infotab `shown()`은 `userLabel()`. 시험 `tests/username-display.test.js`, e2e `run-username.mjs`. '나에 대한 기억' 화면은 그대로 '나'.
- 마스코트 '루네'(사용자 지정 이름, 사용자가 준 캐릭터 시트 그림): 넣을 곳 = 시작 안내 환영 화면 · 빈 화면 안내 · 창 왼쪽 위 로고. 사용자 결정: 목업 먼저 보고 결정 → 목업 완료·확인 대기(실제 앱에 얹어 찍은 '지금/개편안' PC·모바일, 사진이 커서 저장소엔 안 넣음). 쓸 그림: 시트에서 자른 표정 4(기본·웃음·놀람·부끄러움)·SD 루네·고양이 정령(배경 투명)·로고 2(고양이/얼굴), webp로 합계 약 40KB. 구현 시: `ui/mascot.js`에 data URL로 넣고 `.rb-logo`(app.js 132줄)·시작 안내 0단계 `.rb-onb-logo`(onboarding.js 251줄)·kit `emptyState`의 `.ico`를 바꿈. 확인할 것: 말풍선 문구, 빈 화면 표정(같게/상황별), 로고(고양이/얼굴).
- (2026-11-03) **루네 구현 완료**: 사용자가 GPT로 새로 뽑은 시트 2장(표정·SD 16칸, 로고·아이콘 9칸) 사용. 결정: 로고 = 로고 시트 1번(얼굴 타일), 빈 화면 = 상황별, 환영 말풍선 그대로. `ui/mascot-data.js`(자동 생성 webp data URL, 얼굴 8·wave·logo 약 110KB) · `ui/mascot.js`(`moodFor` 제목으로 표정: 채팅 없음=surprised, 쓸 수 없음/준비 안 됨=sorry, 기억하는 인물=thinking, 그 밖=basic, `mood`로 직접 지정) · kit `emptyState` 아이콘 → 루네 얼굴 · app.js 로고 → `runeLogo()` · 시작 안내 0단계 SD 손 흔들기+말풍선, 6단계(끝) 머리에 윙크. 시험 `tests/mascot.test.js`. 원본 시트는 저장소에 없음(필요하면 사용자에게 다시 받기).
- (2026-11-03) 루네 추가 자리(사용자 요청 '더 넣어 줘'): 새로 바뀐 점 창 머리 `runeSd("cheer")`(whatsnew.js) · 도구 스페셜 땡스 머리 `runeSd("bow")`(tools.js) · 화면 열기 실패 → `emptyState({mood:"sorry"})`(app.js). mascot-data에 cheer·bow 추가(약 37KB). 확인 못 함: 변경 기록 창 실제 모습(시험 환경에서 버튼 클릭 실패, 빌드·시험은 통과).

## 2026-11-03 아카 글 v1.8.3 디자인 '1+7' 합본 (사용자 요청, 확인 대기)
- 지난 챗의 시안 6종+7번(1+6)은 세션 파일이 없어 사라짐 → 현재 `docs/arca/v1.8.3.html`을 변환해 새로 만듦: `docs/arca/drafts/v1.8.3-design-1plus7.html`(그림 자리 `{{IMG:이름}}`, 최종 글 아님·`v1.8.3.html`은 안 바꿈). 1번(별빛 클래식 카드·요약·접이식 항목) + 7번(금색 가는 테두리·선·세리프 제목·로마숫자 CHAPTER·LD 머리·땡스 카드 통일). 기능별 4색 → 금/라벤더 2색.
- 그림 자리: banner·ld·icon·spot-story·spot-memory·spot-screen·spot-cache·sd-wave·sd-bow·sd-cheer. 사용자가 아카에 올린 주소를 받으면 이 자리를 바꿔 `docs/arca/v1.8.3.html`로 반영.
- 확인: 아카 제약(style·class·script·overflow:hidden) 0건, 360/800px 가로 넘침 없음. 실제 아카 에디터 붙여넣기는 미확인.

- (2026-11-03) 사용자 요청으로 1번 중심+2번 곁들임 판 추가: `docs/arca/drafts/v1.8.3-design-1plus2.html`(네이비 본문 1번 + 장 머리만 밝은 라벤더 종이 카드·동그란 그림·세리프 2번풍, 금색 테두리·선은 뺌). 그림 자리·제약 검사는 1+7판과 같음(0건, 360/800px 넘침 없음). 둘 중 고르면 `v1.8.3.html`에 반영.
- (2026-11-03) 사용자 결정: **디자인은 1번(별빛 클래식)으로** → `docs/arca/drafts/v1.8.3-design-1.html`(배너·LD·장별 작은 루네·금/라벤더 2색). **기능 순서: 새 화면 → 기억 → 이야기 도우미 → 캐시**(번호 1~4·항목 1-1.. 모두 새 순서로, 소개 문장·시리즈 줄도 같은 순서). 머리 제목은 아직 '공정한 주사위, 나를 기억하는 인물들.'(순서와 안 맞으면 바꿀지 확인). 1+7·1+2 초안은 비교용으로 남김. 그림 주소를 받으면 `{{IMG:…}}` 10곳을 바꿔 `v1.8.3.html`로 반영.
- (2026-11-03) **정정**: 사용자가 보낸 실제 1번 시안(`preview-1.html`, 그림 13종 내장)에 순서만 바꿔 `docs/arca/drafts/v1.8.3-design-1-final.html`로 저장 — 위의 `v1.8.3-design-1.html`(내가 다시 만든 판)·1+7·1+2는 쓰지 않음. 순서 새 화면→기억→이야기 도우미→캐시(번호·항목·요약 카드·소개 문장·시리즈 줄 반영). 그림 자리 13곳: icon·guide·banner·ld·spot-screen·spot-memory·spot-story·spot-cache·more·warn·install·thanks·closing(그림 파일은 `arca-images.zip`로 사용자에게 전달, 저장소엔 없음). 머리 제목은 그대로('공정한 주사위, 나를 기억하는 인물들.', 바꿀지 확인 중).
- (2026-11-03) 아카 에디터(Froala)가 이미지에 `fr-dib`(display:block; margin:5px auto)를 붙여 flex 줄 안 그림이 자동 여백으로 글자를 밀어냄 → **flex 줄 안 `<img>`엔 인라인 `margin:0`을 꼭 넣을 것**(ARCA-POST 제약에 추가 필요). `v1.8.3-design-1-final.html`에 반영.
- (2026-11-03) 사용자가 올린 그림 주소(아카 에디터가 만든 `//ac.arca.live/…` 링크)를 그대로 쓰기로 함 → `docs/arca/v1.8.3.html`을 사용자가 붙여 넣은 1번 디자인 소스(+flex 줄 그림 `margin:0` 수정)로 교체. 순서 새 화면→기억→이야기 도우미→캐시. 마무리 루네 그림(closing)은 사용자 소스에 없어서 안 넣음. 머리 제목은 그대로.

## 안내서 사이트 (docs/site/)
- GitHub Pages(feat/1.8.3 · /docs, `docs/.nojekyll` 필수 — Jekyll이 옛 문서의 `{{` 때문에 빌드 실패했음). 주소 `…/Dusk-Atelier/site/`.
- 13페이지: 허브, guide/(start·memory·story·cocoa·image-tags·look·manage·switches·faq), dev/(index·host·workflow). HTML이 원본(생성기 없음) — 직접 고친다.
- 공용: `assets/site.css`(v1→v4 덮어쓰기), `assets/site.js`(상단 바·왼쪽 메뉴 NAV), `assets/widgets.js`(검색 Ctrl+K·탭·체크리스트·표 필터·코드 복사·체험 위젯: 주사위/관계/감정/게이지/태그/코코아/꾸미기/패치). 다크·라이트는 브라우저 설정을 따르고, 상단 GitHub 오른쪽 버튼(🌙/☀️)으로 바꾸면 `da-theme`(localStorage)에 저장돼 `:root[data-theme]`가 우선함.
- 허브는 목업 B(배너 + 큰 검색창 + 낱말 칩 + 벤토 타일). 다른 페이지 제목부는 site.js가 `.phero` 카드(벤토 큰 타일 모양 + 페이지별 루네 그림, IMG 표)로 감싼다. 목업 원본은 `docs/site/mockups/`.
- 새 페이지: site.js NAV, widgets.js PAGES(검색 색인), 허브 타일, 이전/다음 링크를 함께 고친다. 주사위 위젯의 수치(LV·judge)는 `src/engine/fairplay.js`·`turninfo.js`와 같아야 함.
- 내용 출처는 README/CHANGELOG/코드 문구만. 버전이 바뀌면 CHANGELOG 기준으로 갱신.
- **상시 규칙(사용자 지시, 2026-11-03):** 기능 설명이 바뀌거나 새 기능이 생기면 안내서 사이트(docs/site/guide/*.html)의 해당 페이지도 함께 고치고 CHANGELOG에 맞춘다. (아카 글 `docs/arca/v<버전>.html`은 사용자가 요청할 때 갱신.)
- 이번 대화에서 안내서 story(재해석·존중 위치)·memory(봇 로어북 내보내기)와 아카 v1.8.3 글(2-6 로어북 내보내기, 3-1 재해석·존중, 4-4 속도)을 갱신함. 아카 글 '재해석·존중' 문구는 3-1에 있음.
- 아카 v1.8.3 글: 맨 위 '처음이라면' 접이식 상자를 안내서 사이트 안내 큰 상자(NEW · GUIDE SITE, 열기 버튼 + 5개 바로가기 + 예전 가이드 2.0 링크)로 교체. 사이트 주소는 Pages 배포 확인 후 게시할 것(`https://pyser08.github.io/Dusk-Atelier/site/`).
- 채팅 메뉴(입력창 옆, location "chat") 맨 위에 '장기 기억' 바로가기 추가(`data/chatmenu.js` openMemory, main.js에서 memoryRef.open 연결). 토글이 아니라 화면을 여는 버튼(이름에 켜짐/꺼짐 없음), 빠른 설정을 숨기면 함께 숨김. 별도로 location "action"의 기존 '장기기억' 버튼(`memorybutton.js`)은 그대로 — 호스트에서 두 메뉴가 같은 곳으로 보이면 중복이니 실기기 확인 필요(미확인).

- 홈 속도(1.8.3, 이 대화): ① `data/memorystore3.js` 인덱스 원문 5초 캐시(문자열만 캐시·읽을 때마다 파싱, set/rm 때 비움, 문자열 아니면 캐시 안 함) ② `ui/screens/homestate.js` 인덱스·기록 자동 설정 읽기를 currentChat과 동시에 ③ `ui/screens/home.js` quickSettingsCard를 readState와 동시에. 시험: memorystore3·homestate 각 1건. 미측정: PocketRisu 실제 체감. 남은 후보(미착수): watch.js 모듈 전체 폴링(60초) 가볍게, createApp 지연 생성, 번들 데이터(카드 에셋·프롬프트·마스코트 ~1MB) 분리, 홈 상태는 나중에 채우기(골격 먼저), getFolder 대신 최근 기록 요약만 읽기.
- 홈 속도 2(1.8.3): `data/memoryswitches.js` `peekCurrent`(위치 ci:ti 같으면 직전 currentChat 값을 바로 주고 뒤에서 fresh 확인, 달라지면 onChange → `homestate.js`가 홈 refresh). 시험 1건(memoryswitch). 위험: 봇 순서가 바뀐 직후엔 잠깐 이전 봇 이름이 보였다가 바로 다시 그려짐. PocketRisu 체감 미측정.
- 속도 3(1.8.3): memorystore3 원문 캐시를 인덱스+폴더(최대 6키, 5초)로 일반화, 기억 홈(mhome) currentChat을 안내·모드 막대와 동시에(peekCurrent), watch.js MOD_EVERY 60s→120s. 의도적으로 안 한 것: createApp 지연 생성(sync가 app.ctx.svc를 써서 창을 열기 전엔 페르소나 동기화가 멈춤 → 별도 분리 필요), 번들 데이터 분리(CSP·로드 방식 확인 필요), 에셋 저장소로 기억 이전(정리 기능에 지워질 위험).
- 속도 4(1.8.3): `data/dbcache.js` 재작성 — 키별 캐시(TTL 45s), `dbRead`는 shared(복사 없음, 읽기 전용 약속·최상위 객체만 새로 줌), `warm`(watch.js의 characters·modules 읽기가 캐시를 채움), `soften`(창 열 때 15초 안 것 유지; 쓰기 계열은 그대로 hard invalidate). dbRead 호출처(characters·modules·sectionhome·memory/common loadBots·plugins 등)는 값을 고치지 않음을 확인. 새 dbRead 호출처는 반드시 읽기 전용으로. 미측정: 실제 호스트 체감, '응답 없음'의 진짜 원인이 호스트 쪽 복사라면 한계 있음.
- 속도 5(1.8.3): 캐릭터 탭 첫 읽기 단계별(`characters.js fetchCharsStaged`: 캐시 없음+봇 30개 이상일 때 characterOrder→modules→`loadCharacters(onBatch)` 12개씩, 24개 모이면 먼저 그림, 끝나면 `api.storeDbCache`로 캐시). dbcache에 has/store 추가, main.js hasDbCache/storeDbCache. 모듈·플러그인 탭은 아직 통째 읽기. 호스트 쪽 복사 자체는 못 줄임. 미측정.
- 홈 골격 먼저(1.8.3): `home.js` — 바로가기(grid)·처음 둘러보기는 정적으로 먼저 그리고, 머리·상태·이어서·최근·빠른 설정은 자리표시(rb-skel) → `adopt(box, el)`로 내용만 교체(refreshStatus는 statusEl에 씀). 빠른 설정은 readState와 따로 qsP가 끝나는 대로 채움(실패 시 안내 글). 확인: e2e run-home-dice 통과, 느린 저장소로 자리표시 화면 사진 확인.
- CI(1.8.3): `.github/workflows/branch-build.yml`·`build-branch.yml`을 검증만 하도록 바꿈(테스트·빌드·문법, 봇의 '빌드 결과 커밋' 제거, contents: read). 이유: 봇 커밋이 끼어 푸시가 계속 거절됨. 이제 dusk_atelier.js는 로컬 `npm run build` 결과를 직접 커밋. 주의: 봇 빌드가 로컬과 달랐던 원인(번들에 넣는 CHANGELOG 부분 추정) 미확인 → 릴리스 전 release.yml의 `build --check`가 CI에서 통과하는지 확인. release.yml·main은 손대지 않음.
- 봇 로어북 내보내기(1.8.3): `engine/wikilore.js`(순수: wikiLoreText/Entry/Candidates, upsertWikiLore 멱등, 표식 extentions.da_wiki=인물 이름, 비밀·openness·suspicion 구획 제외, 기본 2000자) + `ui/screens/memory/lorexport.js`(체크 목록·미리보기·확인 후 `setCharacterToIndex`로 globalLore 저장, 생성 중이면 거절) + people.js 더보기 메뉴(local 백엔드+위키 있을 때). 시험: tests/wikilore.test.js, tests/e2e/run-lorexport.mjs(app.entry.js 목 setCharacterToIndex가 window.__charWrites에 기록). 미확인: 실제 RisuAI·RisuBard·PocketRisu에서 봇 로어북 저장·화면 반영, 채팅 보호(RisuVault)가 막는 경우. 위키 상세정보 없을 때 칸이 좁아지는 버그는 PC1280·태블릿820·모바일390·간단/고급·위키 없음/빈 문서에서 재현 안 됨 → 사용자 사진 필요.
- 모듈·플러그인 속도(1.8.3): `readDb(api,keys,{cached})`(loadModuleState만 캐시, commit은 새로 읽음), modules.js `linkUseCounts`(60초 기억·200ms 뒤 시작·봇 처음 읽으면 storeDbCache), plugins `listInterop`/`listPlugins` 병렬, viewList 병렬. 시험 tests/modplug-load.test.js. 미확인: 실제 PocketRisu 체감 속도.
- 위키 상세정보 좁아짐 버그(1.8.3): 원인=문서 없을 때 .rb-wk3가 넓은 화면 2칸 grid(140px 목차+본문)에 목차 없이 들어가 카드가 140px. 고침=infotab 없는-문서 뿌리에 rb-wk3-solo + styles.js 덮어쓰기. 시험 tests/wikisolo.test.js(정적). 미확인: 실제 RisuBard PC 화면 재확인.
- 유저 편향 상세(dicedetail.js)에 재해석/존중 세그먼트를 강도 위에 추가(설정 탭과 같은 DICE_MODE_KEY). e2e run-home-dice 선택자는 '강도' 구획으로 한정.
- 설정 고급 '이야기 도우미'의 재해석/존중 행 제거(유저 편향 상세로 이동, 저장 키 DICE_MODE_KEY 동일).
- 버전 1.8.3으로 올림(사용자 지시 2026-11-03): package.json·CHANGELOG 머리(개발 중→2026-11-03)·빌드 산출물. 릴리스는 main push 때만 — 아직 main 머지 안 함.
- 릴리스 전 점검(2026-11-03): main은 브랜치보다 앞선 커밋 없음·충돌 없음, 사이트 링크 깨짐 0, e2e 23개 중 22개 통과. `tests/e2e/run-app.mjs`는 옛 탭 이름(리수폿·인물·꾸미기) 기준이라 사이드바 확인 2개만 새 구성에 맞췄고 그 뒤 단계는 38줄에서 멈춤 → 새 탭 구성(장기 기억·코코아·기억 카드·플러그인 꾸미기 등)에 맞춰 다시 써야 함(회귀 아님, 이전부터 낡음). 릴리스 뒤 Pages 소스를 main /docs로 바꿀 것.
- 자동 릴리스 끔(사용자 지시 2026-11-03): release.yml은 main push로 돌지 않고 `v*` 태그 푸시(package.json 버전과 같아야 함)일 때만 릴리스. 릴리스하려면 사용자가 지시한 뒤 `git tag v1.8.3 <main 커밋> && git push origin v1.8.3`.

## Dusk Cellar (백그라운드 서버, 별도 저장소) — 진행 상황 2026-11-03
- 저장소: **Pyser08/Dusk-Cellar** (main, b48c204). 리스 폴더 안에 클론 → `node setup.cjs` 한 번으로 설치. 그쪽 `HandOff/STATE.md`가 상세 기준.
- 지금 있는 것(뼈대): `setup.cjs`(리스 시작 파일 자동 찾기 → pnpm/npm 빌드 → pm2 목록 보여 주고 지울 것 고르기(리스 직접 실행 항목 '추천') → 실행기 pm2 등록·save → 응답 확인), `cellar-start.cjs`(리스+Cellar 함께 켜고 끄기, Cellar만 재시작), `/cellar/health`(토큰 없이), 그 외 주소는 `dusk-data/token.txt` 토큰 필수, 127.0.0.1:6011. 시험 12개 통과(가짜 pm2·npm 전체 흐름 포함).
- 실제 설치: RisuBard 우분투 서버(pm2)에서 5/5 통과·health 응답(2026-11-03). 미확인: 윈도우·맥·Termux·원본 RisuAI.
- 결정됨: 이름 Dusk Cellar / 리스 프로세스 안에 섞지 않고 실행기로 함께 실행 / 서버는 선택 기능(없으면 플러그인 지금 방식) / 리스 데이터는 건드리지 않음.
- 플러그인 연결(2026-11-03): `src/data/cellar.js`(probeCellar: `api.nativeFetch(GET)` → 실패 시 fetch, health의 name==='dusk-cellar'만 연결, createCellar 1분 기억·동시 요청 합치기, 주소 키 `dusk.cellar.url` 기본 http://127.0.0.1:6011) + 설정 탭 '서버' 카드의 Dusk Cellar 줄(상태·다시 확인, 고급은 주소). 원리: 리스 노드 서버에서 nativeFetch는 리스 서버의 /proxy2(리스 암호 필요, 대상 제한 없음)가 대신 보내므로 127.0.0.1 = 그 서버 → Cellar는 loopback 요청을 토큰 없이 받음(`--require-token`이면 토큰 필수). 호스팅 RisuAI·PocketRisu는 '없음'이 정상. 시험 tests/cellar.test.js, e2e tests/e2e/run-cellar.mjs. 실제 RisuBard(Oracle VM)에서 '연결됨' 확인(2026-11-03). 미확인: PocketRisu·PC 앱.
- 다음: ① 1단계 기억 백업 + 화면에 필요한 조각만 돌려주기(효과 측정) ② (효과 있으면) 분석·임베딩 서버 실행.
- 장기기억 서버 저장(2026-11-03, 사용자 결정: 서버 감지 시 서버에만, 끊기면 플러그인에 임시 대기열): `src/data/memoryremote.js` — `memorystore3.js`에 `storage`를 주입(get/set/rm 3곳)해 `dusk.mem.v3.f.*`만 서버로. 인덱스·설정은 플러그인. 표시 `dusk.cellar.mem`(공유 저장소라 기기마다 다시 올리지 않음), 대기열 `dusk.cellar.queue`(폴더당 마지막 값, opId, baseRev null=모름 → 받아서 합침). 처음 감지 시 전부 올리고 다시 읽어 확인 후 표시. 옛 플러그인 사본은 지우지 않음(끊겼을 때 읽기, 되돌리기). 충돌은 `mergeFolder`(기록·장면 id 합치기, 위키 revision 큰 쪽, 이 기기 삭제 우선). 연속 2번 실패하면 30초 끊김으로 보고 대기열. `memory.js` start: `remote.init()`(표시만, 빠름) → migrate → `remote.detect()`(기다리지 않음). 설정 '서버' 창에 저장 위치·'기억을 이 기기로 되돌리기'. 시험 tests/memoryremote.test.js(13), e2e run-cellar.
- 세이브 백업(2026-11-03): Cellar `/cellar/backup`(증분 하드링크 스냅샷, 복원은 실행기가 리스 멈추고 처리) + `src/data/cellarbackup.js` + 설정 '서버' 창의 '세이브 백업…'(features에 backup일 때만). 시험 tests/cellarbackup.test.js, e2e run-cellar.
- 플러그인 코드 수정(2026-11-03, RisuBard만, 사용자 결정: 리스 암호는 다시 안 묻고 확인 창 + 고치기 전 백업이 대신): 리스가 플러그인의 다른 플러그인 수정을 막아(PR #1572) Cellar `POST /cellar/plugins`(action list·get·apply, features에 `plugins`)가 리스 설정 파일(`settings/app.json`, 비밀 이름이 섞이면 `secrets/credentials.json`)의 그 플러그인 `script`만 고치고 `/api/external-changes/resolve`(accept)로 리스가 받아들이게 한다(자세한 순서·안전장치는 Cellar HandOff/STATE.md). 플러그인 쪽: `src/data/cellarplugins.js`(호출·`lineDiff`·`headerProblem`·`describeEditError`), `src/ui/screens/pluginedit.js`(편집 → 변경 확인 → 백업 선택 → 적용 → 결과·되돌리기), 플러그인 탭 행 메뉴 '코드 수정'(`hasPluginEdit`일 때만). 600KB 넘는 코드는 색 없이 줄 번호만 있는 편집기(측정: 색 편집기는 1MB에 4초·2.3MB에 6초 멈추고, 글자를 칠 때마다 전체를 다시 칠함). 큰 코드는 gzip(scriptZ)으로 주고받는다(리스 프록시가 응답을 조각조각 넘겨 2.3MB가 20~30초 걸린 것이 원인 추정). `cellar.js`: 5xx에도 본문을 오류에 남김(`err.json`), `withTimeout`이 타이머를 지움. 시험 tests/cellarplugins.test.js, e2e run-pluginedit.mjs(+app.entry.js 가짜 /cellar/plugins·__bkJob). CHANGELOG·버전은 건드리지 않음(릴리스 때 반영).
- 플러그인 수정 미확인(실제 RisuBard 서버, 사용자 확인 필요): ① 우리가 고친 settings/app.json을 리스가 '외부 변경 검토'로 잡고 accept로 받아들이는지(소스상 /api/external-changes[/resolve]), ② 열린 화면이 새로고침 전에 저장할 때 우리 수정이 덮이는지(리스는 409로 막는 구조), ③ nativeFetch POST로 3.6MB 본문이 /proxy2를 지나는지, ④ 고치기 전 세이브 백업 시간(31만 파일)과 백업 5개 보관 한도에 수동 백업이 밀려나는 문제(플러그인 수정 때마다 1개씩 씀). 이 환경에선 npm 레지스트리에 못 닿아 실제 RisuBard 서버를 띄우지 못했다(가짜 서버로만 시험).
- 미확인: 실제 RisuBard에서 nativeFetch POST(/proxy2 → Cellar) 동작, 서버 저장 후 기억 화면·주입 체감 속도, 31만 파일 백업 시간, 복원 직후 열린 화면이 옛 DB를 다시 저장하는지.
- 정리 대기(삭제는 사용자 지시 필요): 이 저장소의 `server/dusk-start.cjs`, `tests/dusk-start.test.js`는 Cellar로 옮겨 가 중복.

## 플러그인 매니저(v3.0.1) 기능 이식 (사용자 요청 2026-11-03) — 1~4단계 구현, 5단계(인자 제어 문법)는 매니저 독자 규격이라 제외(사용자 확인)
기준: 사용자가 첨부한 `plugin-manager-v3_3.0.1.js`. 리스가 `setDatabaseLite`의 `plugins`를 잘라 내므로(v3.svelte.ts) 목록을 바꾸는 모든 일은 Cellar `/cellar/plugins`의 `mutate`가 한다(RisuBard만, features `plugins`).
- 데이터: `src/data/pluginmgr.js`(Cellar 호출·`parseRegister`/`buildRegister`/`convertApi21`·`dupPlan`·`makeBackup`/`planRestore`·프리셋 `snapshotPreset`/`presetOps`/`exportPresets`/`importPresets`·카테고리 JSON·`orphanMeta`·`pairTarget`), `src/data/storagemgr.js`(스토리지 저장 충돌 검사·내보내기·가져오기). 화면: `ui/screens/pluginmgr.js`(줄 작업·등록·중복·백업/복원·프리셋·메타 정리), `ui/screens/storageedit.js`(값 수정·새 키·가져오기), `plugins.js`에 연결(줄마다 켜기/끄기 스위치, 줄 메뉴 별칭·위로·아래로·삭제, ··· 메뉴 파일에서 등록·글로벌 프리셋·중복 정리·전체 백업·백업 복원·메타데이터 정리). 시험: tests/pluginmgr.test.js, storagemgr.test.js, e2e run-pluginmgr.mjs.
- 프리셋 = 켜짐/꺼짐 + 순서 + 카테고리(`rbm:pluginPresets:v1`). 설정값·플러그인 스토리지는 안 넣는다. 디바이스 페어는 이름만 저장(`pair.mobile/desktop`) — **화면 너비에 따라 자동 전환하는 동작은 아직 안 넣음**(`pairTarget`·`deviceKind` 함수만 있음).
- 하지 못한 것: TypeScript → JavaScript 변환(등록 화면이 TS로 보이면 경고만), 스토리지 5종 중 pluginStorage만(safeLocalStorage·IndexedDB·서버 저장소·DB 저장 데이터는 아직), 백업에 플러그인 스토리지 미포함(매니저와 같음), 실제 RisuBard 서버 확인 전부 미확인(가짜 서버 시험만).
- 알려진 위험: 백업 복원·통째 바꾸기는 목록 해시로 그새 바뀜을 막지만, 열려 있는 리스 화면이 나중에 저장하면 덮어쓸 수 있다(새로고침 안내).
- (2026-11-03 점검) 플러그인 탭: 서버 기능(Cellar plugins)이 있으면 **서버가 아는 목록**을 보여 준다(`getPlugins`가 `fromServerList`). 리스는 메모리 목록을 들고 있어 Cellar로 바꾼 직후 `getDatabase`는 옛 상태이기 때문. 리스 쪽과 다르면(`needsReload`) '새로고침 필요' 안내. 탭을 열 때 Cellar 확인을 기다리지 않는다(없는 사용자에게 1.5초 지연이 생기던 것 제거; 찾으면 한 번 다시 그림). 자기 자신(dusk_atelier)의 스위치·삭제는 막음. Cellar `replaceAll`(복원)은 머리말 이름 검사를 하지 않음(옛 플러그인 복원용). 백업(`/cellar/backup`)은 호스트 무관(폴더 스냅샷; PocketRisu SQLite는 온라인 백업) — 플러그인 '수정'만 RisuBard 전용.

- Cellar 업데이트 버튼(2026-11-03): `src/data/cellarupdate.js`(check/apply/rollback + 재연결 대기), 설정 → 서버 → Dusk Cellar 창 `rb-cellar-update`(features에 "update"일 때만). 서버는 Dusk-Cellar `update.cjs`·`POST /cellar/update`. 서버 실물 확인은 아직 못 함.

- 플러그인 수정 3호스트(2026-11-03): Cellar `plugins.cjs`가 risubard·risuai·pocketrisu 지원. 결과에 `overwritten`(브라우저가 옛 목록으로 덮어씀) 반영(pluginedit·pluginmgr). 실서버 확인은 아직.
- 업데이트 적용은 응답을 못 받아도(재시작 중 연결 끊김) 재연결 뒤 check로 끝났는지 확인(cellarupdate.js restarting).

## 1.9.0 — Cellar 새 버전 알림 (2026-11-03)
- `src/data/cellarlatest.js`: GitHub 최신 릴리스(Dusk-Cellar) 태그 vs 연결된 Cellar 버전 비교 → toast 1회(버전별, `dusk.cellar.notified`) + 설정 Cellar 줄에 '새 버전 vX'(`ctx.cellarNew`). app.js 열 때 호출. 시험: tests/cellarlatest.test.js.
- 확인 못 한 것: 실제 GitHub API 응답(Cellar 릴리스 v0.1.0이 있어야 동작), 리스 안에서 nativeFetch가 api.github.com을 통과하는지.

## 단계별 분석 (2026-11-04, 1.9.0)
- 원인(추정): 분석 프롬프트가 한 응답에 장면·인물·관계·감정·속마음·신뢰도…를 전부 요구해 길어지면 잘리거나 JSON이 깨져 실패/연속 실패(자동 기록 중단).
- 수정: `memoryprompt.js` `analyzeStaged` — 1단계(개요: 인물 name/act/p/s/r + 장면·관계·떡밥·게이지) 1번 + 점수 ≥1인 인물마다 세부 1번(최대 6명). 세부 실패는 개요만 남기고 계속(`onWarn` 로그). 설정 `settings.staged`(기본 true, 기억 설정에서 끔 → 예전 한 번 호출). 러너 analyzeAt가 사용(자동 기록·지난 대화 전체 분석 모두).
- 시험: tests/memoryprompt-staged.test.js. 한 번 호출을 전제로 한 기존 시험은 `staged=false` 고정.
- 확인 못 한 것: 실제 모델에서의 실패율 변화·호출 시간/비용, 개요 단계가 세부 필드를 안 내보내는지(프롬프트 준수), Risupot 합친 호출(link)은 그대로.

## 줄 형식 분석·가벼운 모드 (2026-11-04, 1.9.1)
- `engine/memorylines.js`: 줄 형식 파서/보정(`who|`,`rel|`,`to|…|인용`), 인용 검증, 이름 정규화. `memoryprompt.js analyzeLines`(1단계 개요→인물별 2단계, 200자 미만은 1단계만, 실패 시 형식 재안내→축소 재시도, 오류에 응답 앞부분). `settings.format="json"`이면 옛 JSON 경로.
- `applyEmo` smooth: ±1 약신호는 같은 방향 2회 누적 시 1칸, 반대는 상쇄, |d|≥2는 즉시, 잠금 값 불변.
- 가벼운 모드: `settings.light===true`일 때만(자동 판별 제거). 기억 설정 스위치.
- 저장소 `auto` = 항상 local(BardWiki는 직접 선택). 첫 진입 BardWiki 질문 제거(`modebar.js maybeAskBardWiki`는 no-op).
- 확인 못 한 것: 실제 약한 모델(DeepSeek flash 등)에서의 준수율·인용 검증 엄격도.

## 중복 인물 방지·한 번에 합치기 (2026-11-04, 1.9.1)
- 원인: Writer가 모델의 `create`를 그대로 믿어 같은 인물이 새 문서로 또 생김(구간이 겹치는 분석 등). 리스바드 BardWiki는 후보의 action을 믿지 않고 서버가 id→제목·별칭 키→별칭=제목→id 오타 순으로 대상을 다시 찾는다(`risubard-memory-analysis.ts resolveCanonicalTarget`), 모호하면 새로 만들지 않고 경고.
- 수정: `engine/pot-dedupe.js redirectDuplicateCreates`(character만) + `tools/pot-patches.json` 패치 2개(writer-apply.js에 import·호출). 이식 원본은 이 환경에 없어 생성 파일에 같은 문자열로 직접 적용 — 다음에 pot-split을 돌릴 때 패치가 같은 결과를 낸다.
- `engine/peopledupe.js`(묶음 찾기·일괄 합치기), UI `mergeui.js mergeSameNames`(더보기 메뉴, 합치기 되돌리기 가능).
- 인물 위키 왼쪽 목록 sticky + 내부 스크롤(`styles.js .rb-wk-side`), 좁은 화면은 기존 가로 목록.
- 확인 못 한 것: 실제 화면에서의 sticky 동작·큰 위키(50명+)에서 일괄 합치기 속도·충돌 많은 문서의 결과.

## BardWiki 비교 반영 P1·P2 (2026-11-04, 1.9.1)
- 실패 종류 구분: `memorylines.js failureKind/RETRY_NOTE/isNoneReply`, `memoryprompt.js askLines`(잘림→최소 요청, 빈 응답→최종 답 요구), 잘린 JSON은 개요 성공으로 치지 않음. 2단계 `none` 응답은 정상(저장 안 함).
- 이름 보정 `canonName`: 별칭만 겹침·오타 후보 여럿은 합치지 않음, 성/이름만 나오면 유일할 때만 합침. `pot-dedupe.js`: 같은 제목 여럿이면 sections 많은 문서, 별칭만 겹침은 합치지 않고 `ambiguous` 카운트.
- 과거 장면 회상: `memoryinject.js pastScenes`(settings.pastTokens 기본 200, 겹치는 낱말 2개 이상, 최대 2개).
- digest 안전: `memorydigest.js coversRecord`(bigram 40%) — 못 담은 기록은 digested 표시 안 함.
- 위키 점검: `engine/wikihealth.js`, UI `mergeui.js openWikiHealth`(더보기 → 위키 점검).
- 하지 않은 것: 전체 재분석 교체(Dusk의 backfill은 이미 추가식·재개식이라 덮어쓰지 않음, 별도 '초기화 후 재분석' 기능이 없음), 스키마 강제 출력·재순위·아크 지도(P3).
- 확인 못 한 것: 실제 모델에서 잘림 판별 휴리스틱(길이 1500자 이상 문장 중간 종료)이 맞는 비율, digest 40% 기준이 한국어 요약에서 너무 엄격한지, 과거 장면 회상의 낱말 겹침 기준(2개) 적정성.

## 스페셜 땡스: 위젯 홈 (v1.9.1 작업 중)
- `src/ui/screens/tools.js` THANKS에 `widgethome` 추가(플러그인 안에는 링크 없음).
- 다음 아카 글의 SPECIAL THANKS 블록에는 위젯 홈 원작 글 링크 사용: https://arca.live/b/characterai/188006855
- 위젯 홈 덮는 범위: `home-layout.cjs` `railEdge`/`boxOf`(generic일 때 아이콘 줄 오른쪽부터), `auto-home.cjs` isHome에 'setting' 클래스 큰 요소 차단 추가. 실제 RisuBard 클래스명은 미검증.
- 리스바드 실제 화면 기준: 아이콘 줄은 CSS 약 44px → railEdge 최소 너비 32px. 설정 화면은 '설정 검색' 입력칸/'앱으로 돌아가기' 버튼으로 감지.
- 원인: 홈 자리에 떠 있으면 auto-home check가 바로 return해서 설정 이동을 못 봄 → 떠 있을 땐 settingsOpen만 검사해 닫음. host e2e에 설정 화면 2항목 추가.
- 위젯 홈 리스바드 3건(2026-11-04 20시): ①새로고침 시 전체 화면 → boot는 화면 접근 되면 `open(false,{automatic,quiet})`로 홈 자리에만 6회 재시도 ②홈 복귀 시 안 뜸 → 자동 열기 실패 시 pause+alert 하던 것 제거(다음 감지 때 재시도), 클릭 후 0.7·1.6초 재검사, 설정 감지는 화면 안에 보이는 요소만 ③아이콘 줄 못 찾음 → `rect()`가 160px 미만을 버려서였음, `rawRect`로 측정(3번에 1번 재측정). host e2e에 44px 아이콘 줄 항목 추가.
- 아이콘 줄 끝 +1px 여유, aside/nav 등도 후보(사이드바 삐짐 대응).
- 리스바드 실측: 아이콘 줄 = `.rs-sidebar.character-list-sidebar`(80px), 안쪽 `.character-list` 72px → 사이드바 자체가 좁으면 그 끝을 경계로.
- Dusk 열었다 닫기: controller yieldToDusk가 resumeAfterDusk 표시 → app.js close() 끝에 ctx.onClosed → main.js에서 widgetHome.resume(). 홈 배치 코드는 건드리지 않음.
- 열린 항목 중복: applyOpen이 닫기를 먼저 처리, 중복 판정에 닫힌 항목 포함(같은 kind 0.5/다른 kind 0.8), openForPrompt 24개, 프롬프트 문구 보강. 모델이 안 닫아 주면 자동으론 안 닫힘(미해결).

## 다음 작업(NSFW 추가 기능, 사용자 승인됨: "저거 다 만들고")
1. Dusk 이야기 날짜를 Erosync 주기 계산에 반영(지금은 Dusk 월경 기록이 켜져 있으면 Erosync 주기만 쉼; `cycleProbe`/`duskFlagsSet` 참고)
2. 봇별 수위 프리셋(수위·동작·집착 방지 값 묶음 저장/적용; `erosynclevel.js`·`erosyncconfig.js`·`erosyncguard.js`)
3. 장면 되돌리기(직전 장면 판단·프로필 변화 한 턴 되돌림)
4. 인물 위키 NSFW 탭 위쪽 한 줄 요약(지금 목표·최근 변화·쉬는 턴; `erosyncwiki.js` `eroNsfwCard`)
5. 인물 1명 NSFW 프로필만 내보내기/가져오기(`memoryfile.js` 재사용)
6. NSFW 기록 확장(아래): 장면 타임라인, 관계 수위 변화 그래프, 비하인드 검색·고정, 장면 메모, 직전 판단 이유 보기, 기록 CSV/MD 내보내기 — 모두 AI 추가 호출 없이 이미 저장된 값만 사용.
규칙: 비용 늘리는 기능(장면마다 AI 추가 호출)은 넣지 않음. 시작 전 STATE.md·`erosyncwiki.js`부터 읽을 것.

## NSFW 추가 기능 구현 완료(2026-11-05, 같은 브랜치)
- 새 데이터 모듈: `src/data/erosyncpreset.js`(프리셋 `dusk.erosync.presets`), `erosynctags.js`(태그 `erosync_dusk_tags_v1` → 장기 기억 파일에 자동 포함), `eroprofilefile.js`(인물 1명 파일 `dusk-ero-profile` v1). 컨트롤러 `createErosync`에 presets/savePreset/applyPreset/deletePreset/tags/setTags/tempTrend/undoScene 추가.
- 엔진(`src/erosync/erosync.js`) 추가: `duskTags*`(선호·금기를 `selectedProfileSummary`에 넣음), `duskTempRecord/Line/Series`(확정 때 관계 온도 기록 `state.duskTemp`, 최근 120턴, 되돌린 뒤 앞선 기록 무시, `flags.tempTrend`), `duskUndoLastScene`(`undo.lastScene`: `undoCommitEntries` + 최신 응답을 읽은 것으로 표시), `duskStoryAbsolute`(`host.storyStatus`로 Dusk 이야기 시간 날짜를 주기 시계에 우선 적용; main.js에서 연결), 읽기 값에 `rests`·`temp` 추가.
- **버그 수정**: `normalizeSessionState`가 `state.duskGuard`를 떨어뜨려 집착 방지 연속/쉬는 턴이 턴을 넘어 이어지지 않았음 → 보존하도록 수정(테스트 있음).
- UI: 수위 탭 `erosyncpresetui.js`, 동작 탭 `erosyncundoui.js`, NSFW 탭 `eroSummaryCard`(erosyncwiki.js)·`erosynctempui.js`·`erosynctagsui.js`·프로필 내보내기/가져오기 버튼(`erosyncprofilefileui.js`). 순수 함수 `eroSummary/eroTemp/tempPath`는 `src/engine/erosyncview.js`.
- 못 한 것/미확인: 실제 채팅·모델에서 장면 되돌리기·관계 온도 기록·태그 주입·이야기 날짜 시계가 도는지(엔진 함수는 단위 시험·소스 확인만), 세 호스트 실기기. 관계 온도의 ‘반감’은 엔진의 hatred 값(별도 ‘긴장’ 값은 없음). 되돌리기 뒤 집착 방지 상태(`duskGuard`)와 온도 기록은 같은 턴 이상만 다음 기록 때 정리됨.
- **값 입력 칸 UI(2026-11-05)**: `src/ui/fields.js`(sliderField·selectField·controlField·toggleField) + `styles.js`의 `.rb-fld`·`.rb-range`. Erosync 수위/동작/분석/집착 방지 카드가 사용. 다른 화면의 기본 모양 input은 이번에 건드리지 않음.
- 집착성 상한 기본 20(엔진·컨트롤러·UI). 선택 칸은 `choiceField`(optionCards+설명), 스위치는 `.rb-toggle`(장기 기억과 같은 모양). '검토 후 반영'(기본값)은 Dusk에 확인 화면이 없어 후보만 쌓임 → 설명에 적어 둠, 기본값 변경은 사용자 결정 필요.

- Erosync 수위 일괄화: 엔진 `globalContent` 오버레이(getBotOverride) + `inst.content.global()`, 값은 dusk.erosync.level(src/data/erosync.js). 봇별 저장은 더 안 씀(기존 봇별 값은 일괄 값이 있으면 가려짐). 지난 대화 분석: 미분석만, 없으면 전체 재분석(안내 후 확인).

## 최근 세션 (2026-11-11 14시 — 에셋·에셋 제작 버튼을 탭 줄로)
- 사용자 지시: '에셋'·'에셋 제작'은 정보·로어북·정규식 탭이 있는 줄에 같이. `editor.js`의 `#rb-edit-sub`을 `.rb-tabs-row`(탭 + 버튼) 안 오른쪽 끝으로 옮김(초안 봇은 target 없어 버튼 없음). run-dev-slot 판정도 '탭 줄 안'으로 바꿈.

## 최근 세션 (2026-11-11 14시 반 — 끌어 옮기기·테두리 선택·샘플링 설명)
- 카드/폴더 한 번 누르면 테두리(`.cur`, `st.focus`), 켜진 걸 다시 누르면 열림(`selectable(card,key,open,kind)`·`setFocus`). 폴더를 고른 채 '새 캐릭터' → 그 폴더 안, 만들어도 열지 않고 테두리+스크롤만(`addChar`).
- 드래그(HTML5 DnD, `studio.js`의 `dragSource`/`dropTarget`): 캐릭터 카드→폴더 줄·경로 칩(전체›…)·다른 카드 앞뒤·바닥 영역, 폴더→다른 폴더 안/앞뒤/경로 칩, 씬 카드→같은 캐릭터 순서·아래 '다른 캐릭터로' 줄. Alt/⌥=복사. 엔진: `project.js`의 `moveChars/reorderChars/placeFolder/reorderScenes/moveScenesToChar`(단위 시험 3개). e2e는 DragEvent를 직접 보냄(`dnd` 헬퍼).
- 샘플링/모델: 토글마다 설명 한 줄, legacy UC·바이브 합은 '고급' 접이식으로.
- 미확인: 터치 화면(리스바드·모바일)에서 HTML5 끌기가 되는지 — 안 되면 포인터 기반 끌기로 바꿔야 함. 실기기 미확인.
- (14시 50분) 폴더만 있고 캐릭터 0명일 때 폴더가 안 보이던 것 수정(빈 화면 조건). 하위 폴더를 상위 폴더 줄 안에 타일(`subTile`, 비어도 보임)로. 끌 때 놓을 곳 위에 '‘X’ 안에 넣기/위에 놓기' 라벨(`data-drop-hint`).
- (15시) 하위 폴더를 타일 대신 상위 폴더 줄 안의 같은 모양 줄로(재귀 `folderRow`, 8단까지). 줄 안 카드는 그 폴더에 바로 든 캐릭터만, 수는 하위 포함.
- (15시 반) 샘플링 토글 즉시 반영(setSwitch, 원인: switchEl은 스스로 모양을 안 바꿈). 넣는 자리 기본=추가 에셋. 에셋 이름 규칙 prefs.nameStyle(scene|us 폴더_캐릭터_씬.ext|dot). 검색 옆 '봇으로 넣기'(#sds-put-all, 보는 범위의 고른 그림). 하위 폴더 줄 적층(.sds-subrows flex-wrap). 폴더 종류 '복장'→'캐릭터'(값은 outfit 그대로).
- 씬: 한 번=고르기, 더블클릭=열기. 그림: 한 번=보낼 그림 고르기, 더블클릭=크게 보기. 맨 위·폴더 갤러리에 일괄 줄(#sds-gbulk: 모두 고르기·풀기·넣기·빼기). 단축키 추가: Delete=고른 것 지우기, Ctrl/⌘+Shift+A=고르기 풀기, 갤러리 Ctrl+A=그림 모두 고르기, Ctrl+B는 어디서든.
- 폴더 프롬프트(folder.prompt): 상위→하위→캐릭터 외형 순으로 붙음(`P.folderPromptFor/ownPrompt`).
- 미룸: 코어 탭 빠르게 누르면 멈춤(에뮬레이터 재현 안 됨, 사용자 상세 대기). 다음: 태그 자동완성 방식 상의.
- (16시) 위 `<` = 한 단계 위로(모드→씬→캐릭터→상위 폴더→닫기). 스위치 옆 이름 보이게(dialogs/viewer의 래퍼 switchEl). 즐겨찾기 끄기(도구 버튼이 켜기만 했음). 우클릭: 그림·폴더 머리·빈 곳 메뉴 추가. 폴더 접기(st.folded). 맨 위 폴더 줄도 적층(.sds-toprows). 봇으로 넣기 = 글자 있는 큰 버튼.
- 생성: 진행 막대(%·장수·예상 시간·재시도). 끊기지 않게 — 네트워크·서버 오류는 3s→6s→15s→30s→60s 간격으로 끝없이 다시, 토큰/결제 오류·멈추기만 멈춤. 3초마다 자동 저장, wakeLock, 창 닫아도 계속(LIVE 맵에 화면을 살려 두고 다시 열면 붙임), prefs.resume로 꺼졌다 켜지면 '이어 그리기' 알림.
- 태그 자동완성: `data/sdstudio/tags_v5.csv.gz`(SDStudio db_v5.csv, MIT 사본 LICENSE-SDStudio.txt) → 처음 쓸 때 raw.githubusercontent(main → jsdelivr → SD-Studio 순)에서 받아 getLocalPluginStorage에 base64로 둠. 엔진 `engine/sdstudio/tags.js`, UI `left.js attachTags`. **주의: main에 이 파일이 올라가야 실제로 받아짐**(지금은 로컬 커밋만). 설정에 '파일에서 불러오기'.
- (17시) 한글 태그 이름 보충 427줄(`data/sdstudio/tags_ko_extra.csv` → `src/engine/sdstudio/tags_ko.js` KO_EXTRA, 사전을 읽을 때 덧붙임). 자모·초성 한글 검색. 작가 태그 창(`S.dlg.artists`, 사전의 작가 종류 → 상위 프롬프트에 artist:이름, 자주 쓰는 작가 prefs.artistFav). 폴더 기본 템플릿(folder.tpl, 하위 폴더로 이어짐, 새 캐릭터에 바꾸기로 적용, 폴더 메뉴에서 정하기·안 캐릭터 모두 적용).
- SDStudio 작가 분석(Kaloscope·WD 태거 ONNX 450MB~1.2GB, 데스크톱 추론)은 플러그인에서 불가 → 작가 태그 고르기 창으로 대신.

## 한글 태그 이름 2차 보충 (SD-Studio)
- tags_ko_extra.csv / tags_ko.js: 일반 태그 상위(빈도 순, 한글 없는 것) 1,977개 추가 → 총 2,404줄. 형식 `분류/한글,0,빈도,영어`.
- 다음 묶음은 빈도 약 9,300 이하부터(일반 태그만, 고유명사 제외). 후보 추출: 사전에서 category 0 · redirect null · 한글 줄/KO_EXTRA에 없는 것.

## 한글 태그 이름 3차 (규칙 생성 + 손번역)
- tags_ko_extra.csv 총 6,911줄. 이번 추가 4,507개 = 규칙 생성 4,067(색·무늬·소재 + 옷·소품·동물 등 머리말 명사 사전, 'holding/no/unworn/torn X') + 손번역 440.
- 생성 규칙/사전은 /tmp/g(세션 임시)였음 — 필요하면 비슷하게 다시 만들 것. 남은 일반 태그 약 28,900개는 사용 횟수 약 2,000 이하의 긴 꼬리.
- `(cosplay)`, `(meme)`, 작품명 괄호가 붙은 태그는 캐릭터·작품 관련이라 제외.

## 대표 고르기 · ★ 없는 씬 · 내보내기 확인 · SDStudio 백업 가져오기 (SD-Studio)
- chooser.js(새): 대표 고르기 오버레이 `#sds-chooser`. ←/→ 후보, ↑/↓·PageUp/Down 씬, F 즐겨찾기, Enter 정하고 다음 씬(★ 없으면 지금 그림 ★), 1~9 후보, '즐겨찾기 없는 씬만'(지금 씬은 남김). 도구 무리 '대표'(`#sds-choose`, `#sds-rsv-nofav`), 씬 메뉴 '여기서 대표 고르기', 단축키 choose=C·putFav=Mod+Shift+B.
- ★ 없는 씬: 씬 카드 `.nofav` 배지, 캐릭터 씬 머리 `#sds-nofav-pill`(누르면 ★ 없는 씬만 대표 고르기), `P.reserveNoFav`(그림 없는 씬 포함).
- 내보내기 확인: `#sds-put-fav` → `dlg.exportPreview`(새로/같은 이름/이미 넣음, 자리·같은 이름 규칙, 안 넣은 것만). 넣으면 그림에 `sent`(넣은 에셋 이름) 기록 → 다음에 '이미 넣음'·체크 꺼짐. project.js: favImages·hasFav·scenesNoFav·reserveNoFav·markSent, normImage에 sent.
- backup.js(새, 순수): tar(pax·GNU 긴 이름) 목록은 File.slice로 머리글만 읽음(큰 백업도 메모리에 안 올림). 프로젝트/폴더(_folder.json)/전체(_backup.json) 백업, zip·gz·프로젝트 .json도. SDStudio 프로젝트 1개 = 캐릭터 1명(이름 겹치면 번호), 씬(인페인트 씬 제외)·조각·앞 프롬프트→외형, 뒤·UC는 비었을 때만 설정에, mains→★, imageMap 순서, 폴더 이름으로 폴더. 그림: 즐겨찾기만/모두/없이. 진입: 맨 위 캐릭터 도구 `#sds-import-backup`, 빈 곳 우클릭.
- 태그 한글 검색 순위: 이름 첫머리·낱말 첫머리 매치를 먼저(‘긴 머’ → 긴 머리가 ‘넘긴 머리’보다 앞).
- 시험: tests/sdstudio-backup.test.js(+tests/tar-helper.mjs), sdstudio-project 즐겨찾기 시험, e2e 대표 고르기·내보내기 확인·백업 가져오기 블록.
- 실기기 미확인: 수천 장 백업 가져오기 속도·리스 저장소 용량, webp 그림(SDStudio 설정이 webp면) 썸네일.

## v2.1.2 릴리스 + 에셋 제작(sdstudio) 0.1.0 배포 (11-11 저녁, 사용자 "배포해줘")
- origin/main(v2.1.1)을 SD-Studio에 병합 → package 2.1.2(코어 변경: 에셋 버튼 편집 탭 줄로). addons.src.json에 sdstudio 0.1.0(minCore 2.1.1 — 탭 줄 아니어도 2.1.1 슬롯에서 동작). 안내서 addons.html#sdstudio, CHANGELOG v2.1.2.
- 순서: test·build·check·e2e → publish-addons → main 빨리감기 → v2.1.2 태그.
- **배포 취소(11-11 20:33, 사용자 지시)**: 위 순서 중 publish-addons만 실행됐었음 → 그 사이 다른 세션이 main에 v2.1.2(모듈 호환 0.1.2~0.1.4·태그 교정)를 올려 둔 상태라 내 배포가 modcompat를 0.1.1로 덮어씀 → addons 브랜치를 4e6ca0f(b31d2d4 배포)와 똑같이 되돌림(새 커밋, 강제 푸시 아님). main 푸시·v2.1.2 태그는 안 됨(main은 앞서 감, 태그 푸시는 403).
- 다시 배포하려면: origin/main(다른 세션 v2.1.2)을 이 브랜치에 병합 → CHANGELOG·addons.src.json 충돌은 둘 다 살림(sdstudio 줄 추가) → 코어 버전은 2.1.3 등 새로 정함(main이 이미 2.1.2) → test·build·check·e2e → publish-addons → main 빨리감기 → 태그(여기선 403이라 사용자가 올려야 할 수 있음).
- 이 브랜치의 package.json 2.1.2·CHANGELOG v2.1.2 문구는 배포용으로 바꾼 것이라 다시 배포할 때 손볼 것.

## v2.1.3 코어 릴리스 (11-11 21시, 사용자 "코어만 2.1.3")
- origin/main(다른 세션 v2.1.2)을 병합. 코어 변경: 에셋 버튼 편집 탭 줄로(editor.js), 오른쪽 위 업데이트 알림 작게(hostupdate.js·toast.js `compact`), 설정 → 업데이트 설정 → ‘업데이트 알림’ 스위치(ui.updateNotice, 기본 켜짐 — main.js `noticeOn`이 새 버전·새로고침·새 애드온 알림을 막음). tests/updatenotice.test.js.
- **에셋 제작(sdstudio) 애드온은 배포 안 함**: 소스(addons/sdstudio, src/engine·ui sdstudio, data/sdstudio)는 main에 같이 들어가지만 addons.src.json에 없음 → 사용자에게 안 보임. 배포할 때 addons.src.json 줄 추가(minCore 2.1.1) + 안내서 addons.html#sdstudio 다시 넣기(초안은 커밋 0090c54의 docs/site/guide/addons.html) + CHANGELOG.
- 태그 푸시가 이 환경에서 403이면 사용자가 `v2.1.3` 태그를 올려야 릴리스됨.
- addons/dist/sdstudio.js(취소된 배포 때 만든 빌드물)가 main에도 들어가지만 addons.json에 없어 쓰이지 않음. 지울지는 사용자 결정.

## 태그 한글 이름 4차 (1000회 이상 마무리)
- 일반 태그 중 사용 1,000회 이상·괄호 없는 미번역 3,954개를 직접 번역해 `data/sdstudio/tags_ko_extra.csv`(10,865줄)·`src/engine/sdstudio/tags_ko.js`에 추가.
- 남은 일반 태그: 1,000회 미만과 괄호 붙은 작품·캐릭터 계열. (기본 사전에 이미 한글 항목이 있는 태그는 영어 쪽 값으로 걸러내야 중복이 안 생김)
- 확인: npm test(fail 0) · build · check 동일함. e2e는 안 돌림(데이터만 바뀜). sdstudio 애드온 배포는 여전히 보류.

## 에셋 제작 2026-11-12 (커밋됨, 애드온 미배포 — 시험 파일 0.1.6)
- 포커스 복귀 시 전체화면 재요청(`studio.js` refull). 씬 카드 우측 상단 예약 버튼(`.rsvbtn`, 호버 +1 없앰). 하위 폴더에서 캐릭터 열면 경로 유지(`openChar(id, from)`).
- 저장 안정성: 플러그인 저장소 + 기기 로컬 복사본(`dusk.sdstudio.mirror.*`) + 봇 안 사본(`engine/sdstudio/botdata.js`, char.extentions.dusk_sdstudio / module.dusk_sdstudio, gzip+b64, 닫을 때·3분·백업 때). 가장 최근 것으로 열기. 방패 버튼으로 봇 사본 끄기(배포용). 코어 내보내기(.charx·.risum·모듈 json)는 이 칸을 뺌(export.js·devfile.js 인라인 stripSnap — 코어 릴리스 필요).
- 백업 둘: 이미지만 zip / 프로젝트 전체 백업 zip(`engine/sdstudio/fullbackup.js`, dusk-sdstudio-backup.json + img/*), 복원은 '백업 가져오기'.
- 폴더 → 로어북 폴더 연동(`engine/sdstudio/loresync.js`, 설정 loreSync 기본 끔, 지워도 로어북은 남김, 코어 editor.js newFolderEntry 사용 → 배포 시 minCore 2.1.4).
- 캐릭터 표기 이름/영어 이름(`en`, `P.fileName`) — zip·에셋 이름에 영어 이름.
- 다음(새 챗): 캐릭터 폴더도 표기/영어 이름, 튜토리얼(로어북 연동·이전 설정 가져오기·씬 프리셋), 봇 로어북 소속 구조 → 폴더로 가져오기, 툴바 프리셋 버튼(SFW·NSFW·+). 세부 결정은 대화에서 정한 것 참고.

### 다음 작업 명세 (사용자 결정, 2026-11-12)
1. **캐릭터 폴더(kind "outfit")도 표기/영어 이름** — 폴더 대화상자에 영어 이름 칸, `charFolderName`(에셋 이름)·zip 경로에 영어 이름 사용. 로어북 연동은 표기 이름.
2. **씬 프리셋 버튼**: 툴바 '즐겨찾기 넣기'·'보기' 아래 줄에 [SFW] [NSFW] [+]. 프리셋 = 씬 세트(씬 이름·프롬프트 묶음)만. 누르면 그 세트로 전환해 SFW/NSFW 그림을 편하게 생성(봇 데이터는 안 바뀜). 폴더 구조(소속·캐릭터 폴더)는 세트와 무관하게 프로젝트에서 공유, 캐릭터 카드는 공유 안 함. '+'로 새 세트. 기본 씬 프리셋은 리스 전체(플러그인 저장소)에 저장해 다른 봇에서도 씀. 기존 '씬 템플릿'과의 관계 정리 필요(재사용 권장).
3. **로어북 연동 양방향**(설정 loreSync 켰을 때): 봇·모듈 로어북에서 만든 Dusk 폴더/[소속] 폴더 구조를 에셋 제작 폴더로 가져옴(소속→group, 하위 구조 유지, lore id로 연결). 지우기는 양쪽 다 전파 안 함.
4. **애드온 튜토리얼**(첫 실행·도움말에서): 로어북 연동 켜기/끄기(기본 끔) 선택, 원본 SDStudio 백업 가져오기 안내, 씬 프리셋(SFW/NSFW) 가져오기·고르기, 봇 안 저장·전체 백업 설명.

## 2026-11-12 오후 — 애드온 박스형·기억 화면 정리·기록기 버그 4건 (커밋됨, 버전·CHANGELOG 안 바꿈)
- 홈 애드온 상자: 줄 목록 → 카드 격자(`addonsui.js` tile, `.rb-addon-grid/.rb-addon-tile/.rb-addon-chip`). 상태 칩은 짧은 말(받기 전·새 버전·켜짐·꺼짐·코어 업데이트 필요, 긴 말은 title). e2e run-addons-ui 문구 맞춤.
- 기억 홈(`mhome.js`): 리수폿 일괄 사용 줄 삭제(리수폿 화면에 있음), 기억 넣기 토큰·남길 최근 턴을 카드 맨 아래로. 안내서 memory.html 고침, e2e run-mem-trim 순서 맞춤.
- 기록기(`engine/recorder.js`, **장기기억 애드온에 들어가므로 애드온 배포해야 사용자에게 적용**):
  1) parseWriterRun이 retrieval_candidate_review·tracking_review refs를 `run.reviewRefs`로 읽고, buildEnvelope 끝에서 안 다룬 후보마다 no_canonical_change("이번 장면에 등장하지 않음").
  2) `stripThoughts`: <Thoughts>/<think> 블록 제거 + 첫 줄이 아닌 {"lines":…} 찾기. ask()의 모든 응답과 parseLinesLoose에 적용.
  4) recordTurn이 인원 상한으로 잘린 인물을 `capped`로 돌려주고 envelope에서 "인원 상한으로 이번엔 묻지 않음".
  시험: tests/recorder-review.test.js(실제 리수폿 검증 통과 확인 포함).
- 3) 업데이트 알림이 업데이트 후 남는 문제: 켜질 때 `clearStaleUpdateToast`로 남은 알림 제거(main.js, 업데이트 알림이 켜져 있을 때만). tests/updatenotice.test.js.
- [x] **Erosync ‘user에게도 적용’**(사용자 선택: ① 관찰만). 엔진 원칙(user 계획·목표·관계 출발 금지, 12444~ 정리 코드)은 안 건드리고 따로 칸 `state.duskUser.log`(턴별, 읽을 때 지금 턴 이후 버림 → 되돌리기 대응)에 상태·user 행동·성향 신호·개방도(±3, 인용 필수, 50 기준 ×5)를 남김. 장면 판단 입력에 `userTracking`(관찰 전용 안내+현재 값+`previousTurnUpdate.userObservation` 응답 칸 설명, SFW는 성적 항목 없음). 확정 `applyPreviousTurnUpdate`에서 `duskUserRecord`. 저장 정리·SESSION_VARIANT_FIELDS에 duskUser 추가. 플래그 `flags.set({userTrack})`, 읽기 `read().user`, `user.view`. Dusk: data/erosync.js `USER_KEY dusk.erosync.userTrack`(기본 꺼짐)·`userTrack()`, erosyncui.js `#rb-ero-user` 스위치, 안내서 memory.html#erosync-user. 시험: erosync-vendor 마지막 시험, e2e run-erosync-ui.
  - 남은 것: [ ] 관찰한 user 값을 화면(인물 위키 NSFW 탭 등)에 보여 주기(`read().user`는 준비됨). [ ] 실제 모델이 userObservation을 잘 채우는지 실기기 확인 못 함.
- [x] 애드온 배포(11-12 14:5x, 사용자 "애드온만, sdstudio 제외"): memory 0.2.10·erosync 0.1.4만 addons 브랜치에 손으로 올림(3f54b34). publish-addons는 cards·chattheme·provider 빌드물도 바뀌고 sdstudio.js까지 실어서 쓰지 않음 — 그 셋은 버전 그대로라 배포 안 함(차이 원인 미확인). 고치기 전 커밋 빌드가 배포본 해시와 같음을 확인. minCore 그대로(바뀐 파일은 코어 공유 모듈 아님).
- [ ] 코어(애드온 상자 박스형·업데이트 알림 남는 문제) 릴리스는 사용자 지시 시.
## 더스크 스텔스 0.3.48 — 휴대폰 입력창·위 줄 사진 맞춤 + 따옴표 상자 (11-12, 애드온 배포)
- 사진 4장(클로드·클로드 코드·GPT·제미나이 모바일) 기준으로 입력창·위 줄만 바꿈(본문 제외). 규칙은 docs/STEALTH.md 4·4-1절.
- stealth.js: `mobileInputCss`(prest `mob`), `splitModel`, `quoteBoxCss`(모든 모양 따옴표 = 인라인 코드 상자, ・ 줄 없앰), 색 `cbg/cline/cfg/mi/mline/mb/ms/msf/mic`, 아이콘 `--st-i-*`(data: SVG).
- stealth-shell.js: mtop.style(center/center2/float/gemini), 아이콘 menu3·menu2b·menu2e·compose·ring·hdots·docr, 위 줄에 `x-mt`. stealth-shellcss.js 휴대폰 규칙.
- 확인: npm test·build·check 동일함·e2e run-stealth-ui, 브라우저 흉내(390px)로 네 모양 눈 확인. **실기기 미확인**: 리스 입력 줄 실제 칸 순서(스티커 켰을 때), 포켓리스의 data: 아이콘, 위 줄 ≡ 자리와 순정 버튼 겹침.
- **0.3.49(11-12 15시, 배포)**: 사용자 화면(웹, 좁은 폭)에서 + ·마이크가 안 보이고 알약 앞에 빈 칸, 사용자 말풍선 따옴표가 봇 CSS의 노랑·파랑 막대 줄로 나옴 → ① '+' 칸을 마지막 칸 대신 "svg 있는 다른 칸"으로, 빈 칸(:empty) 숨김 ② 따옴표 상자 선택자 강화(`body .st-body mark[risu-mark^=quote][risu-mark]`, display·테두리·여백 !important, ::before/::after 끔) ③ 앱 공식 글꼴: 제미나이 Google Sans Flex(구글 폰트 @import), 딥시크 Inter, 클로드 "Anthropic Sans"·GPT/코덱스 "OpenAI Sans"(비공개라 기기에 있을 때만) ④ 진단에 '입력창 추적'(입력 줄 칸 순서·크기, 사용자 따옴표 요소). 원인은 실기기 진단으로 확정 필요.
- **0.3.50(11-12 15시 반)**: '+'가 둘(포켓리스 '채팅 키우기' 버튼) → 보내기/멈춤 바로 뒤 칸만 '+', 나머지 아이콘 칸 숨김(:has 안에 :has 금지라 `:not(.button-icon-send + *)` 꼴). 따옴표 안 끝 '.'이면 mark가 아닌 다른 꾸밈(왼쪽 막대)으로 나옴 → `.chattext` 안 `[style*=border-left]`·`[class*=quote|dialog]`도 상자로(추정, 진단의 '사용자 말풍선 요소'로 확인 필요). 글꼴: Inter+Pretendard(클로드·GPT·코덱스·딥시크), Google Sans(+Flex)+Noto Sans KR(제미나이), @import 여러 개.
- **0.3.51**: 0.3.50에서 '+'가 아예 사라짐(포켓리스는 메뉴가 보내기 바로 뒤가 아님) → 아이콘 버튼 중 첫 번째만 '+', 뒤따르는 것 숨김. 진짜 순서는 진단 '입력창 추적'으로 확인 필요.
- **0.3.52**: 진단(포켓리스) — 입력 줄 = [button(+ 자리) 34] [textarea] [button.composer-expand-btn 0×0] [button.order-2 보내기]. 0.3.51의 '첫 아이콘 버튼만 +'가 맞음. 사용자 따옴표는 봇 정규식 div.x-risu-regex-quote-block("…")·x-risu-regex-thought-block('…') → thought도 상자 대상에 추가.
- **0.3.53**: '…'(quote2 mark·thought-block) 상자는 강조색 쪽 글자색으로 구분.
- **0.3.54**: 포켓리스 '채팅 키우기'(.composer-expand-btn)를 모델 알약 모양으로(누르면 키우기), 없으면 예전처럼 상자 ::before/::after 알약. 클로드·클로드 코드·GPT·제미나이 입력창 버튼 모양을 PC에도 적용(760 밖으로, PC는 본문 폭 가운데). 안내 글 ::before는 휴대폰만. :has 개수 시험은 이 묶음(주석 '입력창 버튼 모양')을 뺌.

## 2026-11-12 16시 — 홈 애드온 상자: 맨 위 받기·업데이트 줄 + ‘업데이트’ 묶음 + 탭 열기 (코어, 미릴리스)
- addonsui.js paint: 맨 위 `.rb-addon-bar`(실패 문구·모두 받기·업데이트 확인), 그다음 새 버전 있는 애드온만 모은 `data-cat=update` 묶음(원래 분류에선 뺌, 카드에 `v옛 → v새`). openBtn은 page가 없으면 tabs.js `addon:` 탭으로 `ctx.go`(protlink·memory·cards·manage 등). e2e: tests/e2e/run-addons-top.mjs.
- [x] v2.1.5 코어 릴리스(11-12, 사용자 지시): SD-Studio → main 빨리감기 + v2.1.5 태그.

## 2026-11-12 17시 — 상자 여백 정리 + v2.1.6 코어 릴리스 (사용자 지시)
- 여백 0이라 내용이 테두리에 붙던 상자: styles.js `.rb-discover{padding:14px 16px}`, `.rb-mem-chg{padding…;flex column;gap 8}`(aitools·writerui·mergeui 비교 상자, 코어 CSS라 코어만으로 적용). gaugeui.js 제안 상자 2개 `pad`, 목록 줄 인라인 padding → **장기기억 애드온 배포 때 적용**(아직 배포 안 함).
- 확인: npm test(실패 0)·build·check 동일함·e2e run-discover. 다른 화면 눈 확인은 못 함.

## 2026-11-12 17시 반 — 봇 업데이트 뒤 옛 버전 Lua 트리거가 남는 버그 (v2.1.7 릴리스)
- 원인: 트리거는 comment로 짝짓고 이름 바뀜 감지는 내용 해시가 같을 때만 → comment(버전)·코드가 함께 바뀐 Lua가 따로 놂. 기록 없으면 unknownExtra가 '기존 유지'로 남고, 기록 있으면 남은 옛 것이 mineAdded(keep)로 계속 남음. 옛 것이 앞에 있어 먼저 실행됨.
- 고침: characterUpdateMerge.ts — `isLuaTrigger`·`luaStem`(버전 표기 제거). 짝 없는 Lua끼리 이름 줄기가 같으면(아니면 하나씩만 남을 때) 교체로 짝지음(기록 있으면 기록에 있는 제작자 것만). mineAdded 옛 Lua는 새 버전에 같은 줄기 Lua가 있으면 keep false. tideplan.js keepSet: '기존 유지'에서 Lua 트리거 제외. characterUpdate.ts 요약 `luaTriggers`, legacy.js 요약에 2개 이상이면 `#rv-lua-warn` 경고, 체크박스 문구에 트리거 추가. 안내서 manage.html.
- 시험: tests/tideplan-lua.test.js. 업데이트 화면 e2e는 없음(눈 확인 못 함).

- [x] 장기기억 애드온 0.2.11 배포(11-12 17시 반, 사용자 지시): 게이지 상자 여백. 다른 애드온은 빌드물 변화 없음.
- ⚠ publish-addons.mjs를 돌리니 버전 그대로인 aibuild·cards·chattheme·provider 빌드물과 미배포 sdstudio.js까지 실림 → addons 브랜치를 손으로 되돌려 memory만 남김(2b1edad). **publish-addons 쓰지 말 것**(원인 미확인, 같은 버전인데 빌드 해시가 다름).

## 버그리포트 대응 (11-13, perf/startup에서 작업)
- [x] 내 API Base URL: 빈 주소 → 공급자 기본 주소(`modelcfg.withDefaultBaseUrl`, modelhub의 presetOf가 적용). 쉬운 설정 saveApi가 주소를 지우던 것 → `easyApiPatch`(같은 공급자면 유지). 시험 tests/modelhub.test.js 2개 추가(고치기 전 실패 확인). v2.1.9·장기기억 애드온 0.2.12로 올림(배포 안 함: 태그 푸시·publish-addons 미실행).
- [x] 나머지 4건(시험 tests/bugreport-1113.test.js 4개, 고치기 전 4개 실패 확인): ① pot-patches relationship-mode 'on'에 cycle.state ② pot-patches cycle-tracking: 기준일 없으면 임시 연도 2000, 연도 있는 날짜(full) 나오면 2000- 기준에서 옮겨 감 ③ 원인은 Dusk `cyclereport.js`가 `new:cycle-N-<한글이름>` 참조를 만들어 new: ASCII 검증에서 제안 전체가 거부 → 문서 ID(ASCII 정리)로 ④ pot-patches main-wiki-hook: `databaseMatched`에 `evidence.matched` 추가(경고 표시는 안 함). 재생성 `node tools/pot-split.mjs`, --check 0개.
- e2e는 Playwright 브라우저(chromium_headless_shell-1254) 미설치로 못 돌림. ④는 훅 단위 시험이 없어 소스 확인 시험만 있음.
- 참고: npm test 기존 실패 3개(pot-port, watch-light, GitHub 릴리스 태그 네트워크)는 이번 변경 전에도 실패.

## 기억 개요 (11-14, 2번 세션 1/5)
- 목업: `docs/mockups/glass-2-memory.html`(5화면 초안), `glass-2-memory-hub.html`(배치 4안, 안 씀), `glass-2-memory-hub2.html`(디자인 6판 — **채택 6번: 왼쪽 색띠 + 약한 네온**, 선 아이콘).
- 구현: `src/ui/screens/sectionhome.js` drawMemory(section==='memory'일 때만) — 상태 줄 `.rb-mhub-stat`(+`.rb-hubstat`, 채팅 이름·켜짐·기억 수·‘지난 대화 분석’→memory 탭의 #rb-mem-analyze로) → 타일 `.rb-hubrow.rb-mtile.k-<id>`(바로가기·옛 시험 호환 위해 rb-hubrow 유지, 칩=저장 N건/인물 N명) → 최근 기록 `.rb-mhub-rec`(mhome.js `recentOf` export, 4건). CSS `src/ui/screens/memhubcss.js`(MEMHUB_CSS, styles.js 끝에 붙임). 관리·작업실 개요는 예전 그대로.
- PC에서는 memory-home이 mobileOnly라 위쪽 메뉴 섹션 알약으로만 열림(그대로).
- 시험: npm test 1554/3(원래 실패), check 동일함. run-hubs 기억 개요 기대값을 새 구조로 바꿈 → 전부 통과(이전 실패 1개도 해소). cards·memed 32·nav·home-grid·smoke·glass-theme·dupes 통과. 실기기 미확인.

## 장기 기억 B안 (11-14, 2번 세션 2/5)
- 목업 `docs/mockups/glass-2-memory-main.html`(A 두 단·B 칸 나누기·C 목차) → **B 채택 + 리수폿은 옵션 칸으로**(사용자).
- `mhome.js` renderMemoryHome(채팅 있을 때): 상태 카드·분석 버튼·진행 막대는 위 고정 → `.rb-mem4-tabs`(#rb-mem-tab-glance/rec/opt/set, 고른 칸 `m.memTab`에 기억) → 칸 패널 `[data-memtab]`(안 고른 칸은 hidden, DOM엔 남음).
  - 한눈에: 바로가기·최근 기록 3 | 나에 대한 기억·인물 관계도. 기록: 최근 기록 12 + 인물 위키·기록 보기 버튼. 옵션: 기억 옵션(토큰 포함) | 리수폿·Erosync 줄. 설정: 예전 오른쪽(프롬프트·임베딩, 고급 모드면 기억 방식·고급 묶음 `.rb-mem4-set`).
  - 채팅 없을 때도 같은 칸 나누기(한눈에=빈 화면 안내·옵션·설정, 기록 칸 없음). 공통 함수 memTabs. CSS는 memhubcss.js 아래쪽(`.rb-mem4*`, 카드 색띠).
- 화면 둘러보기(screentours memory:home) 리수폿·옵션·세부 기능 단계를 칸 단추로 가리키게 바꿈. **임베딩 안내(embeddingguide, [data-tour=mem-embed])는 설정 칸이 닫혀 있으면 대상이 숨겨져 건너뛸 수 있음 — 필요하면 안내 시작 때 설정 칸 열기.**
- 시험: npm test 1554/3(원래 실패), check 동일함. e2e memed 32(고급은 설정 칸 클릭 후 확인으로 수정)·erosync-ui(옵션 칸 클릭 추가; 더보기 메뉴 2개는 원래 실패)·discover·potpage·relmap·username·hubs·cards·smoke·dupes·me·home-memall 통과. run-app 107줄 `.rb-mem-options` 확인은 run-app이 원래 중간에 멈춰 못 봄.
- **(11-14 추가) 장기 기억 화면은 장기기억 애드온(addons/dist/memory.js)에 들어감** — 본체 빌드만으론 안 바뀜. `node tools/build-addons.mjs`로 다시 빌드함(memory 0.2.12 그대로 → **기기에 받게 하려면 버전 올림 + publish-addons 필요, 사용자 지시 대기**). recentOf는 core가 mhome을 끌어오지 않게 `src/engine/memoryusage.js`로 옮김(안 옮기면 core가 2.7MB로 커짐). addonlib.gen.js 재생성(2.2.0 core 전용 모듈 glasscss·homegrid·navcss·memhubcss 등 추가 — 애드온은 안 씀, minCore 그대로 둠).
- (11-14) 개요 아이콘 grid. PC 사이드바엔 개요 안 넣음(사용자). 개요는 폭 제한 없음, 채팅 없을 때 ‘다른 채팅 보기’·최근 기록 자리 안내. 사이드바 아이콘 34/20px, 장기 기억 아이콘 네모 네온형. 시험판은 `node tools/custom-addon.mjs memory cards erosync` → test-addons/.
- (11-14) **라이트바 컨셉** 확정(UI-GLASS 맨 위). 홈은 내용 카드(최근 기록·빠른 설정·이어서 하기·추천)와 위 장기 기억 상태 칸에만 라이트바(바로가기·숫자 칸엔 없음 — 사용자 ‘막 넣지 말고 어울리게’). 남은 기억 화면(관계도·코코아·카드)·3~5번 세션도 이 컨셉으로 목업.
- (11-14) 사이드바 섹션·홈 아이콘과 홈 바로가기 4칸 아이콘을 네온 선형으로(navcss·homegridcss, 지금 섹션은 더 밝게). run-nav 아이콘 기대값 수정.
- (11-14) 모바일 탭바도 네온 아이콘, 아이콘 속 색 더 채움(60%→30%).
- (11-14) 장기 기억 **설정 칸 → 옵션 칸으로 합침**(칸: 한눈에·기록·옵션). 옵션 칸 = 기억 옵션 | 리수폿·Erosync·프롬프트/임베딩 + (고급 모드) ‘고급: 기록·기억 넣기 세부 설정’(madv store+more 합침)·진단·위험 구역. **기억 방식(modeHost) 화면에서 뺌**(renderModeBar는 저장소 맞추기용으로 계속 호출), **자동 기록·인물 추적 묶음 뺌**(리수폿에 있음 — 봇별 ‘기록하지 않을 이름’도 같이 빠짐, 리수폿에 같은 기능 있는지 확인 필요). 장기 기억 폭 제한 없앰. memed 시험 수정.
- (11-14) 장기 기억 기록 칸 없앰(칸: 한눈에·옵션). 한눈에 아래에 최근 기록 12건을 전체 폭으로.
- (11-14) 한눈에 위쪽: 바로가기 4칸 | ‘인물’(나에 대한 기억·인물 관계도) 넓은 칸 2개, 높이 맞춤(.rb-mem4-top).
- (11-14) 채팅 없을 때 옵션 칸 고급: renderGlobalSettings `bare` 모드(설정 찾기·모드 표시·변경 이력·리수폿 안내·프리셋 공유 없이 ‘기록·기억 넣기 세부 설정’ 내용만). 채팅 있을 때 고급 묶음의 세부 설정도 bare. 모바일 홈 바로가기 4칸 안쪽 스크롤 없앰.
- **실시간 미리보기**: `node tools/preview.mjs`(또는 .claude/launch.json ‘preview’) → http://localhost:5178/?chat=0&adv=1&light=1&tab=memory. 소스 고치면 자동 새로고침(e2e 가짜 호스트, `bootApp` opts.noChat 추가). 결과물 .preview/(gitignore). 오른쪽 위 ‘채팅 켬/끔’ 단추로 지금 탭 유지한 채 전환. Erosync 실제 애드온도 켬(opts.erosync, 요청 훅은 opts.host 가짜) — ?eroon=1이면 켠 상태로 시작, ?ero=0이면 뺌.
- (11-14) 옵션 칸 고급 묶음 디자인: 묶음 왼쪽 라이트바(파랑 세부 설정·민트 진단·빨강 위험), 안쪽 칸은 카드 대신 구분선 + 제목 색 막대(memhubcss).
- (11-14) 고급 세부 설정 보기 정리: `src/ui/screens/memory/advorganize.js` organizeAdv — 칸들을 주제 3묶음(기록·분석 / 대화에 넣기 / 저장소·가져오기)으로 옮기고 칸마다 접힌 한 줄(제목+설명). 내용·코드는 그대로 옮겨 담기만, 늦게 붙는 칸도 MutationObserver로 정리.
- (11-14) 장기 기억 칸 이름 ‘옵션’→‘설정’(id는 opt 그대로). 설정 칸: ‘리수폿’ 줄 → **인물 위키 설정**, ‘Erosync’ 줄 → **NSFW 설정**(설명 길게, 오른쪽 열이 왼쪽 기억 옵션과 같은 높이, 모바일은 이 둘이 위로).
- 인물 위키 설정 화면(potpage): 화면 글자 ‘리수폿’ → ‘인물 위키’(pot.js·autotrackingbox·trackui·writerui·conflictui 포함, 주석 제외). **켜기 스위치 없앰 — 열 때 꺼져 있으면 setPotAll(true)로 켬**. 칸 = 개요·설정·고급(고급 = 예전 자동 기록 + 고급 합침). NSFW 설정 화면 머리 ‘NSFW 설정’.
- 두 화면 라이트바 디자인(memhubcss 끝: .rb-pot-page 파랑·.rb-ero-page 분홍, 큰 카드 초록, 칸 고르기 네온). run-potpage 기대값 수정.
- npm test 통과 수가 1551/1554로 왔다 갔다 함(실패는 늘 같은 3개) — 흔들리는 시험 확인 필요.
- (11-14) 인물 위키 설정: 설정 탭의 ‘고급 모드’ 스위치 없앰 → 그 세부 기능(advancedGlobal·advancedModel)은 고급 탭에 늘 보임(flowSections part "basic"/"adv"). 고급 탭 = 세부 기능(채팅 없어도) + 인물 추적·저장·되돌리기(채팅 있을 때).
- (11-14) NSFW 설정 탭 8개 → 3개: 개요 · 장면·수위(수위·집착 방지·프리셋·동작·장면 되돌리기·비하인드) · 분석·관리(인물 분석·분석 설정·성격 변화 검토·프롬프트·데이터). 예전 m.eroTab 값은 새 탭으로 이어 줌(OLD_TAB). run-erosync-ui 탭 이름 수정.
- 인물 위키 설정 ‘AI 모델’ 칸은 설정 탭에서 빼고 고급 탭 맨 위(모델 고르기 + 세부).
- (11-14) 설명 문구 정리: 바뀐 UI·이름에 맞게(리수폿→인물 위키 설정, ‘검토’ 탭→분석·관리, 기억 옵션 위치, 프롬프트 이름 ‘기억·인물 위키 프롬프트’ 등). 외부 리수폿 플러그인·예전 ‘리수폿 기록’ 방식을 가리키는 말은 그대로.
- 관계도(.rb-rm 파랑)·코코아(.rb-skills 민트)·기억 카드(.rb-cards2 주황) 라이트바 디자인: 새 `src/ui/screens/memthemecss.js`(styles.js 끝). 코코아는 한 단 배치.
- 인물 위키 설정의 ‘성인 항목’ → NSFW 설정 장면·수위 탭(flowSections part "adult"). 순서: 수위 · 집착 방지 · 성인 항목 · 동작 · 비하인드 · 장면 되돌리기 · 프리셋.
- **2번 기억 세션: 5화면 모두 끝(디자인). 남은 것 실기기 확인.** 다음은 3번 작업실.
- (11-14) 중복 확인: 장기 기억 고급에서 ‘저장·기록’(분석 모델·자동 기록 시점·응답 대기 시간)이 세부 설정 ‘분석’ 칸과 같은 값이라 madv에서 뺌(묶음 이름 ‘대화에 넣기’). 인물 위키 고급의 기록 시점은 따로 저장되는 값이라 이름을 ‘인물 위키 기록 시점’으로 구분. 나머지 이름 겹침은 같은 칸의 글자·스위치 이름 또는 다른 기능(NSFW ‘분석’)이라 그대로.

## Cellar 연동 (11-14, 이 세션)
- Cellar 리스 분리(Cellar fcb0f8a) · 연결 안정화·예약 복원(780e0f6) · 그림 생성: `src/data/cellarsd.js`(available·enqueue(공통 값 base로)·status·stop·sync·image·putAssets) + `ui/screens/sdstudio/studio.js` runQueueCellar/followCellar/endFollow(prefs.cellarRun으로 이어받기, 예약은 넘길 때 0으로), quickPut 변환본은 Cellar /cellar/assets로 50장씩. Cellar e11b5b2(`sdgen.cjs`).
- 확인 못 함: 실제 NovelAI 호출, 실기기(RisuBard·PocketRisu·RisuAI). sdstudio 애드온 dist는 addons.src.json에 없어 다시 빌드 안 함(배포 보류 그대로).
- e2e run-addon-sdstudio: 변경 전후 같음(58 통과, Ctrl+B 보내기 등 4개 원래 실패).

## 2026-11-15 릴리스 뒤 수정 (v2.2.0 이후, 미배포·미커밋)
- Erosync 매 턴 계산 기본 켜짐(`erosyncturn.js` TURN_DEFAULT.on=true, 저장값 없을 때만; 끈 사람은 그대로).
- 자동 기록 입력 예산 기본 48000→96000: `tools/pot-patches.json` 패치 + `node tools/pot-split.mjs`(직접 고치지 말 것), mhome 입력 칸, pot-port 시험은 예외로 뺌.
- 유저 편향 주사위: 보통 성공 확률 쉬움95·보통75·어려움45·극악20%(수치 6/26/56/81, 성공 확률 = 101−수치). 약하게 98/88/65/30, 강하게 90/62/32/12. 화면·직접 입력·결과 표시 모두 % 기준(저장은 수치 그대로). 안내서 story.html·site widgets.js 반영.
- 조절 수치 옆 ‘기본 N’: `src/ui/defhint.js`(+`.rb-def`), sliderField `def`. 장기기억 설정·고급·인물 위키 흐름, 프로바이더, AI 제작 설정, 테마 스튜디오, Erosync 동작·집착 방지에 적용. 못 한 곳: 모델 세부(온도 등)·스테이블 디퓨전 스튜디오 슬라이더·모듈/로어북 편집 칸(애드온 설정 아님).
- 애드온 빌드물은 바뀌었지만 버전은 그대로(사용자 지시 없음) → 기기에서 받으려면 애드온 버전 올림 + 배포 필요.
- 시험: npm test 1614/0, build·check 동일함, e2e home-fair·memed·erosync·featurefind 통과(erosync-ui 더보기 메뉴 2개는 원래 실패).
- 12-20 장기 기억 인물 위키 시안 2(MemHome.jsx WikiPage·Fold, 미리보기 "위키 시안" 단추로만 열림): 카드 하나 = 묶음 하나, 겉면 그래프 하나(방사형·고리·양쪽 막대·연표·별점·몸 지도) + 펼치면 칸 전부. 칸 안 값은 예시(SAMPLE). 사용자 OK 뒤 wikiview·personv2 실제 값·고치기로 잇기 · 시안 3(12-20): 관계·성인 탭은 그림이 곧 정보인 칸을 접지 않고 크게(한 쌍·마음 온도·호감 사다리·나 앞 성격·착각·모순·몸 지도), 글 목록만 더 보기, 탭 아래 목차 칩, 인물별 관계 줄 목록(눌러 바꿈)
- 12-20 위키 시안 4: 시안 1~3(새로 그린 위키, MemHome.jsx WikiPage)은 정보가 줄어 보인다는 의견 → 원래 위키(personv2 등) 내용·배치 그대로 두고 겉모양만 WIKI_SKIN_CSS(memaddoncss.js, mdetail host data-dk-skin="2", 새 UI일 때만)로 새 UI 결 + 움직임
- 12-20 인물 위키 시안 5: '기본' 탭만 시범 — 원래 칸·글·값 전부 첫 화면에, 배치·그림 새로(프로필 띠·성향 큰 방사형+양끝 막대·고리 수치·부위 칸·종족 칩). MemHome.jsx WikiPage5, 미리보기 '위키 시안 5'. 예시 값, OK 나면 실제 값·동작 연결.
- 남은 일(사용자 12-20 '일단 나중에 고치고'): 위키 시안 5 기본 탭 종족 칩 92개 나열이 너무 많음 → 첫 화면엔 현재 종족 카드만, '바꾸기'로 찾기 칸 있는 고르기 창.
- 12-20 위키 시안 5 나머지 탭(마음·관계·목표·기억·성인): 원래 칸·글 전부 첫 화면, 관계는 '둘의 마음·숨은 속마음·둘의 기록' 세 갈래 제목. 묶음 카드는 @container(카드 너비 기준 배치).
- 12-20 위키 시안 5 손질: 보기/편집 나눔(편집 켜야 칸별 단추), 머리 단추 편집·중요 인물·일기+더 보기, 층 구분(구역=밑줄 탭, 인물=얼굴 판, 인물 탭=흰 손잡이), 폰 인물 탭은 위에 얇게 붙어 따라옴(아래 고정 안은 앱 아래 줄과 겹쳐 버림), 성감대 모형은 원래 모형 도형을 engine/bodyshape.js로 떼어 옛·새 위키가 같이 씀.
- 배포 때 확인: bodyshape.js가 코어로 들어가 '코어가 넘겨 줄 모듈'이 바뀜 → memory 애드온 minCore 올리기(build-addons 안내).
- 12-20 위키 시안 5 겉모양을 메인 홈 결로: 묶음별 무지개 색 → 회색 아이콘 칸 + 포인트 색 하나, 카드 귀퉁이 옅은 큰 아이콘 무늬(홈 숫자 카드와 같은 결), 빈 칸·고리·메달·사다리도 포인트 색/회색으로.
- 12-20 위키 시안 5 관계 탭 덜 빽빽하게(사용자 '포화'): 값은 그대로, 카드 19→9(↔+감정 둘=한 카드, 착각+상황, 처음들+하지 못한 말+몸의 신호, 둘의 기록 7개=줄 목록 한 카드), 세 갈래 제목 키움, 사다리 범례 한 줄.
- 12-20 위키 시안 5 전 탭 검토(폰·PC, 보기·편집): 관계 '나' 막대 색을 사다리와 같은 회색으로, 카드 귀퉁이 무늬 더 옅게·좁은 카드에선 숨김, 몸 상태 빈 게이지 줄에 이름표, 폰 편집 띠 한 줄로, 폰 '더 보기' 글자 숨김.

### 12-21 위키 세계 구역 시안 (시안 5 결)
- MemHome.jsx: WikiPage5에 `area` 상태 + 1층 밑줄 탭 onClick. 세계 = `WorldArea5`(표지: 원래 머리말·꺼짐 알림·숫자 5칸·편집 / 여섯 칸 흰 손잡이 막대 / WDocs5·WGoals5·WRumors5·WCal5·WRipple5·WRoutine5). 상황 등 나머지 구역은 "다음 차례" 자리표시.
- 원래 worldtab.js 글·빈 칸 문구 그대로. 미리보기 세계 기록이 비어 예시 자료 `W5`(표지에 '예시 자료' 표시). 실제 연결 때 W5 → 모델 값.
- 위키 맨 아래 공통 `BotFold5`('이 봇의 세부 설정' 접기: 제외 이름·초기화 3·상태) — 원래 mdetail.js 공통 접기를 옮김.
- Sec5가 title/icon을 직접 받을 수 있게 함.
- 12-21 세계 '알아보기 쉽게'(사용자: "뭐가 뭔지 파악하기 힘들거같은데"): 칸 고르기 아이콘+이름(폰은 위아래), 고른 칸 한 줄 설명, 숫자 칸 '지금까지 모은 것'·누르면 그 칸, '#n' → 'n번째 응답', 연결 → '엮인 것', 진척 이름표, 소문 '보는 법'+전함/들음, 여파 '지금 단계 · n/5', 누구에게·남을 기간, 일과 '기록 없음', 칸마다 한 줄 설명.
- 12-21 세계 홈 결: 표지 = 메인 홈 '장기 기억' 상태 카드 결(회색 칸·Badge·편집), 숫자 = 홈 '이 채팅 숫자' 판(gap-px 칸·구석 큰 아이콘·NumberTicker). 날짜 쪽지 머리 회색.
- 12-21 종족 칸(사용자 "너무 많이 나열"): `RacePick5` — races.js 일곱 묶음(인간형13·수인25·비인간 몸14·용·신비15·마족·어둠11·동양 요괴7·인공·기타7=92) 왼쪽 목록 + 한 묶음 칩 + 찾기 + 고른 종족 한 줄 설명(gen). gen은 애드온 모델 `M.races`(mhome.js)로 받는다(코어가 종족 표를 직접 import하지 않게). 묶음 목록은 지금 MemHome의 RGROUP5에 적어 둠 — 진짜 연결 때 races.js 묶음으로.
- 사용자: 모바일 최적화는 나중에 한 번에 몰아서. 지금부터 PC 기준(폰은 망가지지만 않게).
- 12-21 위키 남은 구역 시안: 상황 `SceneArea5`(지금 장면 큰 카드: 요약·사실 3·인물별 지금 상태·나온 사람 / 지난 장면 세로 줄·최근순/오래된순 / 새 채팅·새 봇은 ⋯, 날짜 넣기는 편집), 시간선 `TimeArea5`(지금 이야기 속 시각 + 날짜 기둥 줄), 뒤에서 `BehindArea5`(숫자 판 3·인물 거르기·갈래 범례·흐림+엿보기, 복선/들켰어요/지우기는 편집), 열린 항목 `OpenArea5`(약속·복선·의문 세 카드 + 해결된 항목 접기). 공통 `AreaCover5`·`Stats5`. 모두 예시 자료(S5·T5·B5·O5) — 진짜 연결 때 모델 값으로.
- 사용자(12-21): 폰 '확인'은 매번, 세밀한 모바일 '최적화'만 나중에 몰아서.

### 12-21 위키 새 화면을 실제로(1단계: 인물 말고 다섯 구역)
- 다리: 코어 `ctx.ui2.memoryWiki(host, model)` (app.js · memhome/index.jsx `mountMemoryWiki`, 같은 host면 값만 바꿈). 애드온 `memory/wikimodel.js`가 기록에서 model(값 + 동작 함수)을 만든다 — 옛 worldtab·scenes·ledger·plusui와 같은 저장(editFolder)·확인창·무시 목록. editrows.js에 `rowActions`(고치기·지우기·추가·되돌리기만 꺼냄)를 두고 editRows가 그걸 씀.
- mdetail.js: 새 코어 + 구역이 인물이 아니면 새 화면. 옛 구역 탭에서 다른 구역을 누르면 redraw. 저장하면 화면 전체를 다시 그리므로 편집 상태(m.wikiEdit)·세계 칸(m.worldSec)·스크롤(m.wikiScroll)을 m에 둔다. '이 봇의 세부 설정'은 옛 DOM을 host 자식(slot="dk-botset")으로 붙여 Shadow DOM 안 <slot>으로 비춘다(옛 CSS 그대로).
- React(MemHome.jsx): 구역 컴포넌트는 모델 모양 하나로 받음. 미리보기는 SAMPLE5(같은 모양, 가짜 동작). 동작 함수가 없으면(BardWiki) 단추 안 그림.
- 미리보기 확인: 장소 추가·이름 고치기·생일 추가·열린 항목 추가·해결·날짜 넣기·시간선→상황 보기·여기서 새 채팅 창 — 모두 동작, 칸·편집 유지.
- 옛 worldtab.js(renderWorld)는 옛 UI용으로 그대로 둠 → 새 UI만 남길 때 정리(값·동작이 wikimodel.js와 겹침).
- 배포 때: 장기 기억 애드온 minCore를 이번 코어로 올려야 함(ctx.ui2.memoryWiki·bodyshape). 없으면 옛 위키로 그려짐(기능 감지).
- 12-21 인물 구역(임시): 새 위키 틀(머리·구역 탭) 안에 원래 인물 위키(renderPeopleTab)를 slot="dk-people"로 그대로 비춤(옛 CSS·동작 그대로, data-dk-skin=2). 이제 위키 전체가 새 틀로 열림. 다음: 인물 탭을 기본→마음→관계→목표→기억→성인 순서로 새 화면(시안 5)으로 하나씩 바꾸기(personv2.js·infotab.js·lifecards.js 등의 값·동작을 wikimodel 쪽으로).

- 12-21 기억 개요(홈 › 기억) 시안 3안: src/ui2/screens/memhub, sectionhome.js renderMemHub(__duskMemHubDraft 미리보기 전용). 사용자 기준 "처음 보는 사람이 보기 쉽게가 주 목적" → 앞으로 모든 화면에 같은 기준(무슨 화면인지·언제 쓰는지·숫자 뜻·어디서 시작). 승인 뒤 게이트 풀고 실제 연결.
- 12-21 기억 개요 4안 실제 연결(sectionhome.js renderMemHub가 기본, 미리보기 ?old만 원래 drawMemory). e2e run-hubs.mjs 모바일 기억 개요 확인을 새 화면 기준으로 바꿈(여기서 못 돌림).
- 12-21 인물 관계도·갈래 보기·코코아(따로 연 탭)·기억 카드: 머리를 ctx.ui2.memIntro(id,{sub})로(제목·이 채팅·이럴 때 열어요·처음이라면 이렇게 써요=tabs.js help, 접기는 localStorage dusk:intro-fold:id). 옛 코어면 pageHead 그대로. memthemecss.js 끝에 메인 홈 결 덮어쓰기(색 막대 없앰·흰 카드 24px·강조색 하나). 배포 때 memory·cards 애드온 minCore를 이 코어로 올릴지 확인(없어도 옛 머리로 돌아감).
- 12-21 인물 위키 새 화면: mdetail이 env.wikiNative(people/person) 연결(ctx.ui2.wikiPeople 있을 때만) → wikiview가 고르기 줄 값, personv2 heroModel이 표지 값을 넘김. 탭 안은 원래 tabBody(+data-dk-skin=2 겉모양). 표지 단추는 원래 header 단추를 눌러 주는 방식(같은 창·같은 저장). 탭별로 완전히 새로 그리는 건 남은 일(시안 5 칸 모양).
- 12-21 남은 기억 화면 4곳(봇별 기억·나에 대한 기억·인물 위키 설정·NSFW 설정) 머리를 ctx.ui2.memIntro(id,{label,sub,when,help,back})로, memthemecss 끝에 카드·창(.rb-dialog 둥글기 24px·제목) 덮어쓰기. '채팅 옮기기' → '채팅 이사' 전부 통일(아카 옛 글 제외).
- 12-21 인물 위키 탭 안 시안 5 배치: personv2 native paint가 tabBody의 .rb-sub-sec마다 칸을 떼어 slot="wk-n" 상자로(data-dk-skin·rb-wk2 감싸서) 넘기고, mdetail이 kit 바로 아래 붙임. MemHome TabBody5가 L5(탭별 줄·묶음 제목, 칸 제목 조각으로 맞춤)대로 배치 + '이 탭에서' 목차(PC 오른쪽, 폰 단추). 칸 속 생김새는 원래 칸(시안 4 겉모양).

## 12-21 관리 애드온 시안 (미리보기 전용)
- src/ui2/screens/manage/ManageDraft.jsx·index.jsx: 관리 개요·캐릭터·모듈·플러그인 시안(예시 값, 단추는 알림만). 코어 화면에는 아직 안 붙음.
- 미리보기: `node tools/home2-preview.mjs <폴더> "관리 시안" manage-home` → 위 줄에 화면별 (새)/원래 단추. tests/e2e/app.entry.js가 globalThis.__duskDrafts.manage로 연다.
- 시안에선 화면 안 검색칸을 빼고 위 막대 검색을 그대로 쓴다. 폰 자세히는 ui-kit Drawer(아래 판).
- 사용자 OK 뒤: 실제 값(characters.js·modules.js·plugins.js 동작)에 잇기, 모듈 병합은 모듈 호환 애드온 차례에.

## 12-21 애드온 리뉴얼 일괄(사용자 "6번까지 싹", 애드온마다 승인 없이) — 1. 관리
- 관리 개요: src/ui2/screens/manage/ManHub.jsx(실제 값: sectionhome readCounts·통합 검색·자주 하는 일). 시안 ManageDraft.jsx는 지움.
- 캐릭터·모듈·플러그인: 화면 머리 = src/ui/screens/intro.js introOf(ctx,id)(ctx.ui2.memIntro, 탭마다 한 번 만들어 재사용). 몸통은 옛 DOM 그대로, 모양·움직임은 src/ui/screens/renewcss.js(RENEW_CSS, styles.js 맨 끝).
- 플러그인 연동 설정 다시 짬(viewInterop: 세 걸음 안내·상태 뜻 글·허용 목록 설명), 옛 화면은 viewInteropOld. 새 버전 띠(.rb-plug-upd), 개요 '플러그인 업데이트 확인' → state.pluginCheckNext.
- 캐릭터: 그림 없는 봇은 첫 글자 그라데이션(.rb-cface), 자세히 단추 묶음(고치기/새 버전 받기·제작자용/맨 아래 삭제).
- '원래 UI' 스위치: globalThis.__duskOldUI + .rb-win[data-dk-old] → 새 코드·CSS가 닿지 않는다(미리보기 전용). app.js go()가 탭을 막 열면 .rb-main[data-r2-enter] 1.5초(목록 들어오기 움직임).
- 미리보기: `node tools/renew-preview.mjs <폴더>`(위 막대: 새 UI/원래 UI + 화면 단추, 탭 목록은 tools/renew-tabs.json). 사진: /home/user/shotkit/rn.mjs.
- 배포 때: 관리 애드온 minCore 올리기(새 코어 모듈 intro.js 사용).
- 2. AI 제작: AI로 봇 만들기(aibot.js)·AI로 페르소나 만들기(personabuilder.js)에 새 머리(introOf, 사용법 세 줄)와 RENEW_CSS 카드 모양(왼쪽 색 막대 없앰, 고른 시작 방식 체크). 편집기 'AI로 제작' 탭은 이미 단계·사용 안내가 있어 그대로. 배포 때 AI 제작 애드온 minCore 올리기(intro.js).
- 3. 채팅 테마: 채팅 테마 빌더(chattheme.js) 새 머리·'어느 리스용' 한 줄·테마 없을 때 세 갈래 카드(빌더로 쉽게/스튜디오/받은 테마 넣기)·테마 카드 모양. 빌더·스튜디오 작업 화면은 그대로. 배포 때 채팅 테마 애드온 minCore 올리기.
- 4. 쉬운 로어북: addons/easylore/index.js가 새 코어면 c.ui2.memIntro 머리(책 위 숫자 뜻 포함)를 위에 두고 책장은 .rb-el-body 안에. 책·책장 그림은 그대로, 바깥 칸만 RENEW_CSS. 관리 개요 칸에 아이콘·설명 추가.
- 5. 작은 화면들: SDK addPage(src/data/addonsdk.js) 머리를 새 코어면 memIntro(홈으로 뒤로)로 → 인물 속마음 보기·모듈 호환 등 애드온 화면 모두. ProtLink+(protlink.js) 새 머리 + '사용' 줄(toggleRow), 더스크 스텔스(stealth.js) 새 머리. 카드 모양은 RENEW_CSS. WHEN에 easylore·modcompat·innerthought·stealth.
- 미리보기 tests/e2e/app.entry.js: opts.protlinkKeepDb(ProtLink+ 켜도 예시 DB 유지).
- 6. 위젯 홈(src/widgethome): 새 디자인 'Dusk 홈'(data-surface="home", home-style.js HOME_CSS) — 평평한 바탕·둥근 카드 24px·차례로 들어오기·손 닿으면 뜸, 색은 리스 테마 그대로. 새 사용자 기본(core.cjs DEFAULTS surface 'home', 이미 고른 사람은 그대로, '디자인 되돌리기'도 home). 모든 디자인 공통 '처음이라면' 띠(.wh-intro: 배치 편집·홈 꾸미기·위젯 보관함, × 누르면 localStorage dusk:wh-intro-done). 미리보기 `node tools/wh-preview.mjs <폴더>`. 배포 때 위젯 애드온 다시 빌드(코어 모듈 widgethome 바뀜).
- 둘러보기: `node tools/walk-preview.mjs <폴더> <리뉴얼 전 커밋 작업 폴더>`(옛 폴더는 `git worktree add --detach <폴더> b32e607c` + node_modules 링크, app.entry에 protlinkKeepDb 한 줄). 단계 목록 tools/walk-steps.json(42단계). 아티팩트 'Dusk 리뉴얼 둘러보기'.
