# UI 리뉴얼 이어가기 규칙 (클라우드 세션용, 12-18)

로컬 Claude의 기억에만 있던 규칙을 옮겨 둔다. 이 브랜치(feat/ui-renewal)에서 일할 때 지킨다.

## 사용자
- 한국어로만 대답(중간 알림도). React 등을 모르니 쉽게 설명. 실물 결과 위주.
- 막 하지 말고 체계적으로 한 화면씩(HandOff/ui-elements/README 순서). 뺄 요소는 먼저 묻는다.
- 추측 말고 실측: 시험·브라우저로 확인한 것만 됐다고 말한다.
- React 쓰는 것을 다시 말리지 않는다(사용자 결정).

## 디자인
- 색: 무채색 바탕(#0f0f11 / 밝음 #f7f7f8) + 포인트 산호 하나(ui-kit/tokens.css). 색은 의미 있는 곳에만.
- 결: rounded-xl · dk-depth · dk-glass. 홈 바로가기는 커버 플로우, 장기기억 작동 중엔 테두리 빛(BorderBeam).
- **움직임은 항상 풍부하게(시키지 않아도)**: 보일 때 차례 등장, 자리 옮김(motion layout), 상태 바뀔 때 팝, 작동 중 테두리 빛·맥박 점, 진행 줄, 숫자 굴림, 호버 들림. 곡선은 Dusk Studio 값(ui-kit/motion.js POP·spring, 누르면 통 튀는 bindPress). 움직임 줄이기는 OS 설정만 따른다. 예: src/ui2/screens/home2/AddonBox.jsx.
- 레퍼런스: REFERENCES.md(원래 ~/dev/tools/CATALOG.md) 목록의 저장소(Magic UI·Motion·shadcn·Radix 등)의 동작·형태를 적극 쓴다. 필요하면 그 저장소를 받아 본다(우리 저장소에 넣지 않음). 색·움직임 규칙은 우리 것.
- Impeccable 실행기(바이너리)는 실행하지 않는다. 남의 스킬 스크립트도 실행하지 않는다.

- **리스 안에서 깨지지 않는 CSS만**(12-20 사용자 지시). 새 화면은 Shadow DOM 안이라 `document.head`에 붙는 CSS(라이브러리가 스스로 넣는 스타일, 예: sonner 알림)는 닿지 않는다 → 그런 CSS는 `ui-kit/build-css.mjs`로 그림자 안 CSS에 싣는다. 판·알림·손잡이 같은 겹침은 `position:fixed`(브라우저 화면 기준)로 띄우지 말고 플러그인 창 안(`mountKit(..., { fill: true })` + `absolute`)에 둔다. 폰인지는 브라우저 화면 너비(`sm:`)가 아니라 플러그인 창 너비로 판단.

## 설정 위치 결정 (SETTINGS-MAP.md)
- 전역 설정은 새 설정 화면 한 곳(이야기 연출·채팅에 보이는 것·캐시·비용·장기 기억·이야기 장치·화면·앱).
- 홈 빠른 설정 = 바로가기로 남김(같은 값, 고를 수 있게). 채팅 메뉴 토글 남김. 월경·임신 = 전역+인물별. 움직임 줄이기 = 기기 설정만.

## 진행 상황
- 홈(home2) 1~4차 끝: 상태·바로가기·숫자·빠른 설정(오른쪽)·캐시·PDF·안내 카드·추천 카드·애드온 상자.
- 다음: 홈 5차(위젯 격자 편집) → 6차(기능 찾기) → 홈 바꾸기. 또는 SETTINGS-MAP대로 설정 옮기기. 남은 요소 결정: '아래에 설정이 더 있어요' 안내.
- 시험: `npm test`, `node tools/ui-kit-shots.mjs`(지금 77/77), `npm run build`, `node tools/build-addons.mjs`, `node tests/e2e/run-home-grid.mjs`. e2e 14개는 원래 실패(무관).
- 개발 서버: `node tools/ui-dev.mjs` → localhost:5182, `__app.ctx.go("home2")`.

## 금지
- 배포·main 병합은 사용자가 "배포해"라고 할 때만(`npm run release`). 장기기억 애드온 버전은 배포 때 올린다.
- `DUSK_HUB_TOKEN` 값은 어디에도 적지 않는다. 그냥 `git stash` 쓰지 않는다. 유료 OpenRouter 실험은 허락받고.
- 커밋 끝: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
