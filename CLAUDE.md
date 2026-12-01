# Dusk Atelier — Claude 작업 안내

- 프로젝트 규칙·구조·작업 루프: **`HandOff/README.md`** (먼저 읽기). 지금 상태·남은 일: `HandOff/STATE.md` 맨 위.
- 사용자는 한국어로 짧게 지시한다. 대답도 한국어로, 실물 결과 위주로.

## 버그 신고·이슈 ("리폿 봐 줘", "안 고친 것만", "이슈도")
절차는 **`HandOff/REPORTS.md`**. 요약:
1. `curl -s -H "Authorization: Bearer $DUSK_HUB_TOKEN" https://duskhub.duckdns.org/api/admin/reports` (이슈는 `/api/admin/issues`, 최신 버전은 `/api/admin/summary`)
2. `status`가 new·seen·doing인 것만 분류(버그·건의·설정 문제·정보 부족)해 먼저 보고
3. 재현 → 고치기 → 테스트·빌드 확인 → 커밋(배포는 "배포해"라고 할 때만, `npm run release`)
- `DUSK_HUB_TOKEN`은 읽기 전용이다. 값을 파일·커밋·외부에 적지 않는다.

## 연동·애드온
- 외부 플러그인 연동: `docs/interop/dusk-api.md`
- 아카 글 HTML: `HandOff/ARCA-POST.md`
