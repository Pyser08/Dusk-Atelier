# 버그 신고·GitHub 이슈 처리 절차 (Claude용)

사용자가 "리폿 봐 줘", "새 신고", "안 고친 것만", "이슈도" 같은 말을 하면 이 순서로 알아서 한다.

## 1. 가져오기
허브(개발자 서버)에 쌓인다. 읽기 전용 토큰은 환경 변수 `DUSK_HUB_TOKEN`에 있다(없으면 사용자에게 설정을 부탁하고 멈춘다. 토큰 값을 파일·커밋·외부에 적지 않는다).

```bash
H=https://duskhub.duckdns.org; A="Authorization: Bearer $DUSK_HUB_TOKEN"
curl -s -H "$A" $H/api/admin/reports  > /tmp/reports.json   # 최신 것부터
curl -s -H "$A" $H/api/admin/issues   > /tmp/issues.json
curl -s -H "$A" $H/api/admin/summary  > /tmp/summary.json   # 최신 본체·애드온 버전(latestCore, addons[].latest)
```
- 서버 안(우분투, `~/dusk-hub`)에서 작업 중이면 토큰 없이 `~/dusk-hub/hub-data/reports.json`·`issues.json`을 바로 읽어도 된다.
- 신고 한 건: `no`, `status`(new·seen·doing·done·dup), `text`, `contact`, `v`(본체), `addons[{id,v,on}]`, `env`(ua·mobile·screen), `logs`(콘솔 오류), `diag`(fails 실패 기록·events 동작 기록·models 단계별 모델·page), `shots[{i,ext}]`(사진), `memo`, `reply`.
- 사진: `curl -s -H "$A" $H/api/admin/shots/<no>/<i> -o /tmp/shot-<no>-<i>.webp` 받아서 Read로 본다.
- **안 고친 것** = `status`가 `new`·`seen`·`doing`. `done`·`dup`은 건너뛴다. 글이 `[기능 건의]`로 시작하면 건의다.
- GitHub 이슈는 `state: "open"`만. `pr: true`는 PR.

## 2. 분류해서 먼저 보고
번호마다 한 줄씩: 버그 / 기능 건의 / 사용 문의·설정 문제 / 버그 아님(정보 부족). 그다음 처리 방향.
- **버전부터 본다**: 신고자의 `v`·애드온 버전이 `summary`의 최신보다 낮고 로그에 "Dusk를 업데이트해 주세요"가 있으면 업데이트 안내가 먼저.
- **설정 문제**: 로그·diag에 `didn't provide an API key`(키 없음), `401/403`(키 거절), `300초 제한시간`(모델 느림), `검열`(모델 거절)이면 코드 버그가 아니라 안내 대상. `diag.models`로 어떤 모델이었는지 확인.
- 같은 증상이 여러 번 오면 실제 버그일 가능성이 높다(예: 성인 기록 멈춤 #39·#43).

## 3. 고치기
- `HandOff/README.md`의 규칙을 그대로 따른다(계층, 장기기억 데이터 마이그레이션, AI 호출은 runAI/runAITask 등).
- 원인을 코드에서 찾고 **재현(작은 node 스크립트나 테스트)** 한 뒤 고친다. 고친 자리에 `// 신고 #번호: 이유` 주석.
- 검증: 관련 `tests/*.test.js` → 가능하면 테스트 추가 → `npm run build` → `node tools/build-addons.mjs` → 다시 `npm run build` → `npm run check`·`node tools/build-addons.mjs --check`가 "동일함".
- 전체 테스트(`npm test`)는 몇 분 걸린다. 백그라운드로 돌리고 기다린다. 끝나지 않으면 `setInterval`이 프로세스를 붙잡는 코드가 있는지 본다(`timer.unref?.()`).
- 브랜치: 사용자가 말한 브랜치(예: 로컬 `dev-0.4.0`)에서. 말이 없으면 `fix/report-<번호들>`을 새로 만든다.

## 4. 배포 (사용자가 "배포해"라고 할 때만)
- 버전: 본체가 바뀌면 `package.json` 패치 +1, 장기기억 등 애드온이 바뀌면 `addons/addons.src.json`의 그 애드온 버전 +1(공유 코어 모듈만 바뀌어 dist가 달라진 애드온도 올린다).
- `CHANGELOG.md` 맨 위에 `## v<본체>` + `## 장기기억 애드온 <버전>` 섹션(사용자 대상 "~해요", 끝에 `(신고 #번호)`).
- `HandOff/STATE.md` 맨 위에 변경 요약과 남은 일.
- 커밋 → 브랜치 push → `npm run release`(시험·빌드 확인 → main 합치기 → 태그 → 릴리스 → 애드온 배포). 출력의 `✔ v… 배포 끝`을 확인.

## 5. 마무리
- 사용자에게: 고친 것(원인 한 줄 + 고친 내용), 못 고친 것(이유), 신고자에게 보낼 안내 문구.
- 허브 상태 바꾸기(done·메모·답장)는 토큰으로 안 된다. 사용자에게 허브 웹(https://duskhub.duckdns.org)에서 바꾸라고 하거나, 서버 안이면 `pm2 stop dusk-hub` → `hub-data/reports.json`의 status·memo 수정(백업 먼저) → `pm2 start dusk-hub`.
- 허브 자체(`server/dusk-hub/hub.cjs`)를 고쳤으면 main에도 넣는다 — 서버가 main에서 한 시간마다 스스로 업데이트해서, 안 넣으면 옛 파일로 돌아간다.
