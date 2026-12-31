// '달' 찾기의 사전과 짝 맞추기(순수). 화면(parts/spot.js, parts/set.js)은 H.finder로 쓴다.
//   화면·설정 줄을 새로 만들면 여기에도 한 줄 더한다(tests/moonfinder.test.js가 빠진 것을 잡는다).
//   찾는 순서: 이름 → 그 기능만의 다른 말 → 뜻이 같은 말(SAME) → 설명 → 초성·적는 중 → (아무것도 없을 때만) 비슷한 철자
import { hit } from "../../engine/featurefind.js";

/* ── 뜻이 같은 말: 한 줄이 한 뜻. 그중 하나로 적으면 나머지가 든 기능도 나온다 ── */
export const SAME = `색 색상 색깔 컬러 칼라 포인트색 강조색 color
글자 글씨 텍스트 폰트 글꼴 서체 글씨체 글자체 font
크기 사이즈 확대 축소 배율 줌 zoom size
어둡게 다크 다크모드 어두운 야간 나이트 dark
밝게 라이트 라이트모드 밝은 화이트모드 밝기 light
디자인 테마 스킨 모양 외형 꾸미기 커스터마이징 커스텀 룩 theme skin design
배경 배경화면 바탕 벽지 하늘 풍경 background
투명 투명도 반투명 비침 유리 글래스 블러 흐림 불투명도
움직임 애니메이션 모션 이펙트 효과 animation
기억 메모리 장기기억 memory
기록 로그 이력 일지 히스토리 내역 log history
비용 돈 요금 가격 값 토큰 절약 아끼기 저렴 싸게 과금 지출 cost token
캐시 캐싱 cache caching
모델 ai 에이아이 인공지능 llm model
제미나이 gemini 구글 재미나이
백업 보관 세이브 backup
복원 복구 되돌리기 되살리기 롤백 실행취소 undo restore
초기화 리셋 원래대로 기본값 reset
삭제 지우기 제거 없애기 비우기 청소 delete
가져오기 불러오기 넣기 임포트 업로드 import
내보내기 추출 익스포트 다운로드 export
공유 나누기 배포 share
업데이트 새버전 최신 버전 갱신 update version
알림 통지 노티 알람 notification
버그 오류 에러 문제 고장 신고 문의 건의 제보 안돼요 bug error
느려요 느림 느린 렉 버벅 버벅임 무거워 성능 최적화 용량
캐릭터 봇 캐릭 챗봇 bot character
인물 등장인물 사람 npc
페르소나 내캐릭터 유저 플레이어 주인공 persona user
로어북 로어 세계관 설정집 월드인포 lorebook lore worldinfo
관계 관계도 인맥 사이 relation
호감 호감도 애정도 친밀도 게이지 수치 affinity
연애 로맨스 사랑 썸 러브 연인 커플 romance
성인 야한 19금 nsfw 수위 성적
월경 생리 임신 생리주기
감정 기분 마음 속마음 심리 emotion
채팅 대화 챗 chat
답변 응답 대답 출력 메시지 response
길이 분량 글자수 출력량 장문 단문 길게 짧게
리롤 재생성 다시생성 재시도 reroll retry
주사위 다이스 확률 판정 랜덤 무작위 dice random
언어 번역 한국어 영어 한글 language
그림 이미지 사진 일러스트 삽화 에셋 스프라이트 image asset
옷 옷차림 의상 복장 패션 코디
날짜 시간 달력 캘린더 calendar
검색 찾기 탐색 search
버튼 단추 플로팅 button
폴더 그룹 분류 카테고리 책장 folder
애드온 확장 확장기능 부가기능 addon extension
플러그인 plugin
모듈 module risum
요약 줄거리 압축 하이파 summary hypa
분기 갈래 갈라진 나뉜 브랜치 branch fork
연결 api 키 프로바이더 공급자 provider key
프롬프트 지침 지시문 prompt
도움말 안내 사용법 가이드 튜토리얼 둘러보기 help guide
위키 인물위키 wiki
숨기기 감추기 위장 스텔스 stealth
위젯 widget
스킬 코코아 코코아전트 skill`.split("\n").map((l) => l.split(" "));

/* ── 설정 한 줄마다의 다른 말. 앞의 것은 묶음 전체에 거는 말(점으로 끝난다) ── */
export const SETW = {
  "cache.": "캐싱 캐시 비용 요금 토큰 절약", "model.": "모델 에이아이 보조", "dev.contra.dev.": "연애 세부 장치", "dev.romance.": "연애 범위 성별 커플 끌림 짝", "model.use.": "용도 부르는 곳 쓸 모델", "model.wiki.": "인물위키 단계 모델", "app.": "앱 화면",
  "cache.all": "캐싱 켜기 프롬프트 캐시 비용 줄이기 아끼기 할인 캐쉬", "cache.fit": "캐시 맞춤 적중 고정 순서 히트", "cache.autoFit": "자동 맞춤 알아서 뒤로 바뀌는 글", "cache.append": "이어붙이기 제미나이 4 append 덧붙이기", "cache.fixedFront": "학습식 유동 지침 고정 시스템 프롬프트 앞으로", "cache.liftPost": "후처리 프롬프트 내 말 뒤 포스트 글 위치", "cache.box": "번개 상자 토큰 표시 가격 표시 요금 보기 아낀 돈 얼마 사용량", "cache.ahead": "캐시 예고 예고창 미리 알림 다음 턴 새로 시작 예측 토글 작가의 노트 바꿀 때", "cache.fx": "불꽃 폭죽 적중 이펙트 연출", "cache.geminiPdf": "피디에프 제미나이 문서 첨부 싸게", "cache.wikiPdf": "피디에프 장기기억 보조 모델", "cache.trimOld": "토큰 줄이기 문맥 컨텍스트 오래된 대화 빼기 대화 길어짐 하이파 최대 컨텍스트", "cache.trimLimit": "한도 최대 컨텍스트 토큰 제한", "cache.trimStory": "요약 하이파 빠진 이야기 이어 주기", "cache.keepAlive": "캐시 유지 핑 식지 않게 자리 비움 만료 5분", "cache.keepAlive.every": "캐시 유지 간격 주기 몇 분", "cache.keepAlive.idle": "캐시 유지 멈춤 시간", "cache.targetTokens": "기억 토큰 주입 양 얼마나 기억 예산", "cache.capTokens": "토큰 상한 한도 최대 제한 예산", "cache.writerBudget": "입력 예산 자동 기록 토큰 읽는 양",
  "story.fair": "공평 억까 억지 편애 내 맘대로 쉬운 전개 난이도 현실적", "story.dice": "주사위 편애 봐주기 억지 난이도 실패 성공 다이스", "story.dice.claim": "결과 선언 내가 쓴 결과 무적 갓모드 주사위", "story.dice.set": "주사위 확률 판정 기록 성공률", "story.time": "시계 날짜 시각 지금 몇 시 타임", "story.outLen": "답변 길이 글자 수 분량 길게 짧게 장문 출력량 최소 최대", "story.imgFix": "그림 태그 에셋 이미지 안 나옴 깨짐 교정", "story.imgHint": "그림 태그 에셋 이미지 옷 동작 알림", "story.cocoa": "코코아 코코아전트 스킬 기술", "story.reroll": "리롤 재생성 확률 로어북 다시 뽑기", "story.boundary": "이름 경계 겹침 엉뚱한 로어북 잘못 켜짐 키워드", "story.lorelog": "로그 발동 어떤 로어북 켜졌는지 활성화",
  "chat.diceShow": "주사위 판정 굴린 값 보이기", "chat.callShow": "타이머 걸린 시간 추론 토큰 모델 이름 몇 초", "chat.lorebtn": "책 버튼 켜진 로어북 확인", "chat.cacheAlert": "캐시 깨짐 경고 끊김 알람", "chat.fab": "플로팅 버튼 동그란 버튼 떠다니는 둥근 달 버튼 없애기 숨기기", "chat.fabSet": "플로팅 버튼 크기 투명도 위치 순서 모양", "chat.personaFab": "플로팅 버튼 페르소나 바꾸기", "chat.aiStop": "중지 막대 멈춤 정지 취소 스톱 가림", "chat.menuQuick": "입력창 메뉴 빠른 설정 햄버거", "chat.memBtn": "관계도 버튼 입력창 메뉴", "chat.menuOrder": "입력창 메뉴 순서 숨기기 정렬 햄버거",
  "app.uiMode": "고급 간단 모드 쉬운 화면 전체 설정 보이기 숨은 설정", "app.layout": "사이드바 왼쪽 위쪽 탭 내비게이션 배치", "app.look": "디자인 테마 달밤 구름바다 구름 바다 배경 하늘 다크 라이트 밝기 어둡게 밝게 포인트 색 스킨", "app.updateNotice": "새 버전 알림 최신", "app.coreIdle": "새로고침 없이 업데이트 바로 적용 저절로 바뀌기", "app.coreAuto": "코어 애드온 자동 업데이트 새 버전 최신 본체 저절로 플러그인 업데이트 버튼", "app.autoDetect": "봇 업데이트 자동 감지 새 버전 이어 붙이기", "app.trashCopies": "휴지통 중복 사본 청소 삭제", "app.chatBackup": "대화 백업 저장 안전", "app.stats": "익명 통계 수집 개인정보 정보 보내기", "app.cacheStats": "캐시 통계 수집 보내기 개인정보", "app.breaks": "진단 정보 수집 캐시 깨짐 보내기 개인정보", "app.breakText": "진단 정보 수집 캐시 깨짐 글 대화 보내기 개인정보", "app.experimental": "실험실 베타 미리 써 보기 시험 기능", "app.devMode": "개발자 제작자 디버그 고급 도구", "app.fps": "프레임 주사율 렉 버벅임 끊김 성능 fps", "app.addonTest": "베타 시험판 테스트 애드온", "app.cellar": "셀라 서버 저장소 도커 동기화 기기 사이", "app.backup": "저장 복구 내보내기 보관 파일로", "app.restore": "복구 되살리기 불러오기 백업 파일", "app.history": "실행 취소 이력 로그 바꾼 것 undo", "app.updset": "코어 애드온 새 버전 확인 최신 되돌리기 이전 버전 자동 업데이트 버전 확인", "app.cleanup": "초기화 청소 삭제 비우기 저장 공간 용량", "app.bug": "문의 오류 신고 에러 제보 고장 안돼요 피드백", "app.onboard": "첫 설정 처음부터 온보딩 초기 설정 마법사", "app.discover": "추천 팁 제안 다시 보기", "app.tour": "튜토리얼 사용법 설명 안내 가이드", "app.whatsnew": "업데이트 내역 변경 사항 패치 노트 체인지로그 새 소식", "app.about": "버전 라이선스 만든 사람 저작권 agpl", "app.cachePreview": "캐시 통계 미리 보기 보내는 정보", "app.breakPreview": "진단 정보 미리 보기 보내는 정보",
  "model.mode": "보조 모델 분석 모델 장기기억 모델 기억용 api", "model.staticModel": "모델 아이디 id 직접 입력 커스텀", "censorFallback": "검열 거절 필터 차단 우회 대체 모델 안전 예비", "censorFallback.staticModel": "검열 대체 모델 아이디 id", "modelTimeoutSec": "제한 시간 타임아웃 시간 초과 기다리기 멈춤", "groupPeople": "묶어서 호출 줄이기 토큰 절약 인물", "light": "가벼운 모델 플래시 flash mini 미니 형식 오류", "staged": "단계별 정밀 정확하게 분석 두 번", 
  "autoRecord": "자동 기록 기억 켜기 끄기 저장 장기기억 멈추기", "confirm": "기록 시점 타이밍 바로 확정 다음 답변", "loreOnly": "엑스트라 단역 로어북 인물만 새 인물 막기", "startTurn": "시작 턴 처음 몇 턴", "everyN": "주기 간격 몇 턴 자주", "minChars": "짧은 응답 최소 글자", "personCap": "상한 한도 최대 개수 인물 기록", "inject.fromTurn": "시작 턴 주입 언제부터", "inject.lang": "한국어 영어 일본어 번역 출력 언어 영출 일출 자동", "inject.position": "주입 위치 프롬프트 어디에 깊이", "inject.eventTokens": "요약 토큰 사건 줄거리 예산", "inject.recentSkip": "중복 겹침 최근 메시지", "inject.wikiPosition": "주입 위치 위키 디렉터 노트", "inject.wikiRole": "역할 시스템 유저 어시스턴트 role 디렉터 노트", "backend": "저장소 저장 위치 바드위키 서버 플러그인 db", "serverAnalysis": "서버 셀라 백필 백그라운드 분석", "serverModel": "서버 셀라 분석 모델", "tool.embed": "임베딩 의미 검색 벡터 보야지 voyage 비슷한 뜻", "tool.hypa": "하이파 하이파플러스 이전 옮기기 요약 가져오기", "tool.history": "변경 이력 되돌리기 설정 로그",
  "mem.meDoc": "나 페르소나 내 문서 유저 위키 자동", "mem.personaLore": "페르소나 바꾸기 변경 로어북 저장", "mem.forkInherit": "분기 복사 이어받기 상속 브랜치 갈래", "mem.nameLinks": "상태창 스탯창 이름 누르기 프로필 팝업", "mem.scenePanel": "상태창 날씨 날짜 장소 등장인물 상태바", "mem.skipOoc": "ooc 잡담 상담 괄호 작가 말 제외", "mem.backfillExtras": "백필 지난 대화 분석 위키 채우기", "mem.recordKo": "언어 한글 번역 영어 롤플레이", "mem.profileBatch": "프로필 묶음 인원 몇 명", "mem.backfillBatch": "백필 묶음 크기 지난 대화 분석", "mem.backfillParallel": "병렬 동시 처리 속도 빠르게 백필 429", "mem.inject.on": "주입 넣기 기억 쓰기 끄기 반영", "mem.inject.plus": "장부 떡밥 복선 미해결 지식", "mem.inject.stage3": "관점 내면 속마음 심리", "mem.prompts": "프롬프트 지침 문구 고치기 덧붙이기 수정",
  "dev.world": "세계 아이템 물건 지역 세력 단체 소문 월드", "dev.ripple": "여파 후유증 결과 사건 영향 복구", "dev.routine": "일과 일상 습관 루틴 하루 일정 스케줄", "dev.arc": "좌절 전환점 성장 타락 각성 트라우마 성격 변화", "dev.offscreen": "빌런 악당 음모 뒤에서 화면 밖 계획 적대", "dev.behind": "뒷이야기 비하인드 없는 자리 몰래 속마음", "dev.behindHint": "복선 암시 떡밥 뒷이야기 힌트", "dev.dice": "주사위 성공 실패 목표 확률", "dev.diceLevel": "난이도 확률 성공률 쉽게 어렵게", "dev.goalAct": "목표 자율 스스로 움직이기 능동 행동", "dev.chance": "랜덤 이벤트 돌발 무작위 사건 우연", "dev.grain": "매번 다르게 회차 다양 랜덤 성향", "dev.conflict": "모순 충돌 앞뒤 안 맞음 설정 구멍", "dev.human": "관계 호칭 말투 반말 존댓말 추억 가족 친구", "dev.human2": "기분 피로 컨디션 약속 선 경계", "dev.cool": "감정 식음 냉각 화 풀림 시간 지나면", "dev.beliefs": "거짓말 오해 착각 믿음 속임수", "dev.status": "상태이상 부상 감기 취함 술 아픔 디버프 병", "dev.outfit": "옷 의상 복장 패션 코디 액세서리 장신구", "dev.race": "종족 엘프 수인 흡혈귀 서큐버스 용족 꼬리 발정기",
  "dev.contra": "연애 로맨스 사랑 썸 츤데레 갭 너한테만 모순", "dev.contra.pace": "연애 속도 슬로우번 천천히 빠르게 진도", "dev.contra.adult": "성인 야한 19금 연애 nsfw", "dev.contra.interrupt": "방해 하필 그때 타이밍 훼방 전화", "dev.contra.dev.guess": "착각 엇갈림 짝사랑 온도차 오해", "dev.contra.dev.tell": "몸짓 신호 얼굴 빨개짐 버릇 스킨십", "dev.contra.dev.unsaid": "미련 어색함 말 못 한 다음 날", "dev.contra.dev.firsts": "첫 키스 첫 경험 진도 천천히 처음", "dev.contra.dev.noted": "사소한 기억 챙김 둘만의 비밀", "dev.contra.dev.eyes": "소문 시선 주변 눈치 남의 눈", "dev.contra.dev.world": "긴장 방해 장애물 시련", "dev.romance.hetero": "이성애 남녀 헤테로 노멀", "dev.romance.gl": "백합 동성 여여 레즈 지엘 gl", "dev.romance.bl": "동성 남남 게이 비엘 bl", "dev.guides": "묘사 심리학 해부학 표현 자세히 문체", "dev.heart": "겉과 속 츤데레 양가 감정 복잡한 마음", "dev.quirks": "클리셰 반복 버릇 똑같은 말 되풀이 표현 지겨움 문체", "dev.lustMax": "욕구 게이지 성인 흥분 19금", "dev.cycle": "생리 월경 임신 주기 배란 출산 성인",
  "addon.widgets.on": "위젯 대시보드 첫 화면 바탕화면", "addon.widgets.onload": "위젯 자동 실행 시작 화면", "addon.widgets.open": "위젯 대시보드 첫 화면",
  "model.use.def": "기본 모델 공통 전체 한꺼번에", "model.use.ask": "기억 묻기 질문 물어보기", "model.use.cards": "기억카드 카드 뽑기", "model.use.grade": "중요도 등급 매기기 별점", "model.use.rewind": "이사 회귀 되감기 첫 메시지", "model.use.diary": "일기 다이어리 독백", "model.use.gauge": "게이지 수치 상태 스탯", "model.use.affhud": "호감도 hud 표시 하트", "model.use.fill": "빈칸 채우기 새 기능", "model.use.skill": "스킬 코코아 만들기", "model.use.persona": "페르소나 내 캐릭터 만들기", "model.use.personafit": "페르소나 맞추기 어울리게", "model.use.lore": "로어북 정리 청소", "model.use.genre": "장르 취향 로어 성인", "model.use.import": "세계관 맞추기 가져온 봇", "model.use.asset": "그림 태그 에셋 이미지 이름", "model.use.theme": "채팅 테마 css 디자인", "model.use.addonmake": "애드온 제작 만들기", "model.use.addon": "애드온 확장 기능 모델", "model.use.rune": "루네 점검 진단 상담", "model.use.runecache": "루네 캐시 진단 깨짐", "model.wiki.shared": "위키 공용 공통 모델", "model.wiki.router": "라우터 router 인물 고르기", "model.wiki.director": "디렉터 director 정리 노트", "model.wiki.writer": "라이터 writer 기록하기",
};
export const wordsOf = (id) => SETW[id] ?? "", familyOf = (id) => Object.entries(SETW).filter(([k]) => k.endsWith(".") && id.startsWith(k)).map(([, w]) => w).join(" ");

/* ── 애드온 ── */
export const ADDW = { manage: "폴더 정리 봇 목록 켜고 끄기", chattheme: "채팅 디자인 스킨 css 말풍선", aibuild: "봇 제작 캐릭터 만들기 페르소나 생성", memory: "메모리 위키 기록 하이파 추억", cache: "비용 요금 토큰 절약 pdf", cards: "기억 이어 주기 추억 카드", protlink: "프롯링크 공유 링크 릴름 자동 업데이트", widgets: "대시보드 시계 음악 메모 첫 화면", modcompat: "에셋 이미지 충돌 그림 안 나옴", stealth: "위장 숨기기 몰래 회사 학교 챗지피티", autoscroll: "자동 스크롤 자동 넘기기 읽기 속도", easylore: "책장 이름 겹침 로어북 정리 폴더", innerthought: "생각 독백 말풍선 심리 잠금 자물쇠 가리기 숨기기" };

/* ── 갈 수 있는 곳과 할 일: [이름, 다른 말, 아이콘, 누르면, 어디에 있나]. spt:화면|탭|버튼 = 그 자리로 가서 반짝인다. 앞의 다섯은 찾기 첫 화면에 나온다 ── */
const go = (t, x) => `data-go="${t}"${x ? ` data-x="${x}"` : ""}`, fx = (f) => `data-fx="${f}"`, at = (s, t = "", k = "") => fx(`spt:${s}|${t}|${k}`);
export const PLACES = [
  ["채팅하러 가기", "대화 닫기 나가기 리스로 돌아가기 챗", "message-circle", fx("rsin")],
  ["떠 있는 버튼 꾸미기", "플로팅 버튼 동그란 띄우기 크기 투명도 순서", "moon-star", fx("fabset")],
  ["채팅 이사", "회귀 되감기 이어서 새 채팅 옮기기 처음부터 새로 시작 이어하기", "door-open", fx("move"), "기억"],
  ["새 봇 만들기", "제작 생성 캐릭터 ai 에이아이 봇빌더 창작", "sparkles", go("aib"), "작업실"],
  ["봇이나 모듈 파일 넣기", "가져오기 불러오기 risum charx png 파일 추가 설치 임포트", "file-up", fx("imp")],
  // 디자인
  ["디자인 바꾸기", "달밤 구름바다 구름 바다 달 하늘 집 풍경 산 배경 테마 스킨 화면 모양 새 디자인 예쁘게 인테리어", "cloud", at("lookx", "th", "ds"), "플러그인 꾸미기"],
  ["색 바꾸기", "꾸미기 테마 밝기 다크 어둡게 라이트 밝게 야간 포인트 색 색깔 그라데이션", "palette", go("work", "look"), "꾸미기"],
  ["글자 크기와 글꼴", "폰트 글씨 서체 크게 작게 굵기 줄 간격 고대비 안 보여요 노안 가독성", "type", at("lookx", "tx"), "플러그인 꾸미기"],
  ["모서리와 그림자", "둥글기 둥글게 각지게 모양 테두리 무늬 메뉴 자리", "square-round-corner", at("lookx", "sh"), "플러그인 꾸미기"],
  ["유리와 움직임", "투명도 반투명 비침 글래스 흐림 블러 애니메이션 효과 줄이기 가볍게 렉 어지러움", "blend", at("lookx", "mv"), "플러그인 꾸미기"],
  ["리스 꾸미기", "리스 스킨 테마 디자인 화면 바꾸기 커스텀 꾸미기 파일 새 단장 예쁘게 배경 벚꽃 수첩 메신저 원래대로 risukit skin", "paintbrush", go("kitx"), "작업실"],
  ["버튼 자리 옮기기", "버튼 위치 이동 배치 바꾸기 끌어서 옮기기 드래그 보내기 메뉴 전송 버튼 왼손 오른손 순서 숨기기", "move", fx("kimove"), "리스 꾸미기"],
  ["봇마다 다른 모습", "봇별 테마 할당 지정 캐릭터마다 스킨 따로 다르게 꾸미기", "users", at("kitx", "bots"), "리스 꾸미기"],
  ["꾸미기 파일 만들기", "스킬 설명서 ai에게 부탁 직접 만들기 제작 파일 넣기 불러오기", "file-up", at("kitx", "mk"), "리스 꾸미기"],
  ["내 테마 저장하기", "테마 공유 코드 저장 불러오기 프리셋", "bookmark", at("lookx", "my"), "플러그인 꾸미기"],
  ["화면 고르기", "이전 화면 옛날 화면 예전 화면 구버전 새 화면 돌아가기", "gallery-horizontal", fx("scrp"), "꾸미기"],
  ["채팅 테마", "채팅 화면 디자인 말풍선 css 스킨 메신저 비주얼 노벨 꾸미기 배경", "message-square-heart", go("chatth"), "작업실"],
  ["채팅 테마 만들기", "테마 빌더 스튜디오 말풍선 css html 사진에서 색 폰트 직접", "wand-sparkles", at("chatth", "mk"), "채팅 테마"],
  ["채팅 테마 주고받기", "공유 코드 css 파일 가져오기 내보내기", "share-2", at("chatth", "sh"), "채팅 테마"],
  ["다른 앱처럼 위장하기", "스텔스 숨기기 몰래 회사 학교 챗지피티 gpt 클로드 위장", "venetian-mask", fx("stealth"), "작업실"],
  ["위젯 홈", "대시보드 첫 화면 시계 음악 메모 바탕화면", "layout-grid", fx("widg"), "작업실"],
  ["홈 꾸미기", "위젯 배치 순서 옮기기 빼기 첫 화면 편집", "layout-grid", `${go("home")} data-sp="homeed"`, "홈"],
  ["빠른 설정 열기", "답변 길이 캐싱 퀵 단축 자주 쓰는 설정 토글", "sliders-horizontal", 'data-sp="quick"'],
  // 기억
  ["지난 이야기 보기", "기억 장기 위키 연표 타임라인 사건 줄거리 요약 있었던 일", "history", go("world", "line"), "기억"],
  ["안 풀린 이야기", "떡밥 복선 미해결 약속 남은 일 의문", "circle-help", go("world", "open"), "기억"],
  ["인물위키", "등장인물 사람 목록 프로필 성격 캐릭터 정보 문서 상태창", "users", go("world", "ppl"), "기억"],
  ["새 인물 만들기", "위키 문서 수동 직접 만들기 추가 더하기 작성 인물 등록 빈 문서 사람 넣기", "user-round-plus", fx("wnew"), "인물위키"],
  ["장소 보기", "지역 위치 배경 지도 세계 월드", "map-pin", go("world", "place"), "인물위키"],
  ["물건 보기", "아이템 소지품 선물 인벤토리 도구 세계", "gem", go("world", "thing"), "인물위키"],
  ["단체 보기", "세력 조직 가문 모임 길드 학교 회사 세계", "users-round", go("world", "group"), "인물위키"],
  ["소문 보기", "루머 정보 들은 말 비밀 뒷말 세계", "message-circle", go("world", "rumor"), "인물위키"],
  ["이야기 달력", "캘린더 날짜 생일 기념일 약속 일정 스케줄 디데이", "calendar-days", go("world", "cal"), "인물위키"],
  ["관계도 보기", "인물 관계 별자리 인맥 호감 누가 누구 그래프 연인 가족", "waypoints", go("rmap"), "기억"],
  ["기억 카드 만들기", "카드 새 봇 이어 주기 추억 뽑기 등급", "gem", go("cards"), "기억"],
  ["나뉜 채팅", "분기 갈래 브랜치 복사한 채팅 갈라진 다른 선택 비교", "git-branch", go("branch"), "기억"],
  ["스킬", "코코아 코코아전트 기술 능력 지침 묶음 툴", "wand-sparkles", go("cocoa"), "기억"],
  ["기억 도구", "장기기억 관리 고치기 점검 돌보기", "wrench", go("memx"), "기억"],
  ["다시 정리", "빠진 것 실패한 기록 정리 안 된 답변 재시도 다시 기억 다시 분석 누락 미분석 다시 하기", "rotate-cw", at("memory", "", "redo"), "기억"],
  ["루네 점검", "진단 왜 안 돼요 문제 찾기 고장 상담 기억 안 됨 실패", "stethoscope", at("memx", "care", "rune"), "기억 도구"],
  ["빈칸 채우기", "지난 대화 분석 백필 새 기능 채우기 빠진 기록 예전 채팅", "scan-text", at("memx", "care", "tlr"), "기억 도구"],
  ["로어북에서 인물 가져오기", "위키로 옮기기 세계관 인물 장소 불러오기", "book-down", at("memx", "care", "mxlo"), "기억 도구"],
  ["위키 변경 이력", "되돌리기 기록 실행 취소 바뀐 것 undo", "history", at("memx", "care", "mxhis"), "기억 도구"],
  ["기록 일지", "로그 실패 성공 기록됐는지 확인 오류", "scroll-text", at("memx", "care", "mxlog"), "기억 도구"],
  ["AI로 위키 고치기", "수정 편집 부탁하기 기억 고치기 말로", "sparkles", at("memx", "care", "mxai"), "기억 도구"],
  ["같은 인물 합치기", "중복 이름 별칭 병합 위키 점검 두 명", "merge", at("memx", "care", "mxmn"), "기억 도구"],
  ["기억할 것 고르기", "추적 수준 호감 호칭 말투 정체 비밀 의심 마음 열기 대화 리듬 무엇을 기억", "list-checks", at("memx", "keep"), "기억 도구"],
  ["성인 기록 설정", "야한 19금 nsfw 성욕 욕구 이상성향 페티시 수위 취향 무작위 노골", "flame", at("memx", "keep", "adset"), "기억 도구"],
  ["AI에게 넣는 기억 보기", "주입 확인 무엇을 보내는지 토큰 미리 보기 원문 회상", "eye", at("memx", "see"), "기억 도구"],
  ["봇마다 기억 켜고 끄기", "특정 봇만 기억 끄기 제외 기록할 사람", "toggle-right", at("memx", "bots"), "기억 도구"],
  ["기억 지우기", "삭제 초기화 비우기 리셋 처음부터 없애기", "trash-2", at("memx", "bots", "mxdan"), "기억 도구"],
  ["게이지", "호감도 수치 스탯 긴장 상태 능력치 막대 점수 설계", "gauge", at("memx", "gau"), "기억 도구"],
  ["게이지 배수", "호감도 속도 천천히 빠르게 오르는 배율 감정 난이도", "sliders-horizontal", at("memx", "gau", "mxmul"), "기억 도구"],
  ["기억 내보내기", "백업 저장 파일 옮기기 다른 기기 이전 공유", "upload", at("memx", "move", "mxex"), "기억 도구"],
  ["기억 파일 불러오기", "복원 복구 가져오기 옮기기 다른 기기 이전", "download", at("memx", "move", "mxex:2"), "기억 도구"],
  ["깨진 기억 되살리기", "복구 고장 오류 못 읽은 기록 수리", "bandage", at("memx", "move", "mxfix"), "기억 도구"],
  ["HypaPlus·리수폿에서 가져오기", "하이파 하이파플러스 risupot 요약 이전 옮기기", "package-open", at("memx", "move", "mximp"), "기억 도구"],
  ["인물 가져오기", "다른 봇 캐릭터 추가 카드 로어북 옮기기 이식", "user-plus", at("memx", "move", "mxpp"), "기억 도구"],
  ["뜻으로 찾기와 임베딩", "의미 검색 벡터 임베딩 보야지 voyage jev 재정렬 키", "search", at("memx", "adv", "mxemb"), "기억 도구"],
  ["글 다듬는 정규식", "상태창 태그 빼기 regex 필터 거르기", "regex", at("memx", "adv", "mxrx"), "기억 도구"],
  ["기억 프롬프트", "지침 문구 지시문 고치기 수정 덧붙이기", "scroll-text", at("memx", "adv", "prms"), "기억 도구"],
  ["기억 데이터 고치기", "원본 json 직접 수정 편집 사실 추론", "database", at("memx", "adv", "mxraw"), "기억 도구"],
  ["기억에 쓴 양", "토큰 사용량 비용 요금 통계 얼마", "chart-pie", at("memx", "adv", "mxsum"), "기억 도구"],
  ["기억 정리 AI 연결", "api 키 보조 모델 공급자 openai 제미나이 딥시크 오픈라우터 올라마", "plug-zap", at("memx", "adv", "ax9"), "기억 도구"],
  // 관리
  ["캐릭터 목록", "봇 관리 폴더 정리 정렬 여러 개 고르기 삭제 옮기기", "users", go("chars"), "관리"],
  ["봇 고치기", "캐릭터 수정 편집 설명 첫 메시지 로어북 정규식 트리거 에셋 그림 이름 배경 토글 변수", "pencil", go("chars"), "캐릭터를 고르면 있어요"],
  ["채팅 내보내기와 넣기", "대화 백업 저장 파일 옮기기 추출 채팅 목록 폴더", "message-circle", go("chars"), "캐릭터를 고르면 있어요"],
  ["모듈", "모듈 관리 켜기 끄기 리숨 risum 새 모듈 목록 순서", "layers", go("modules"), "관리"],
  ["플러그인", "플러그인 관리 설치 삭제 켜기 끄기 js 목록 업데이트", "puzzle", go("plugs"), "관리"],
  ["플러그인 업데이트", "새 버전 최신 확인 갱신", "refresh-cw", go("plugs"), "플러그인"],
  ["겹치는 플러그인 찾기", "중복 충돌 두 개 사본", "copy", at("plugs", "", "pgdup"), "플러그인"],
  ["플러그인 만들기", "직접 제작 개발 코드 연동 js", "code", at("plugs", "", "pgmk"), "플러그인"],
  ["플러그인 백업하기", "저장 보관 복원 내보내기", "archive", at("plugs", "", "pgbk"), "플러그인"],
  ["플러그인 남은 설정 정리", "청소 찌꺼기 저장소 삭제 용량 비우기", "trash-2", at("plugs", "", "pgcl"), "플러그인"],
  ["플러그인에 Dusk 기능 쓰게 하기", "연동 허용 권한 허락 차단 interop", "shield-check", at("plugs", "", "pgper"), "플러그인"],
  ["공유 링크", "프롯링크 protlink 릴름 realm 자동 업데이트 url 주소", "link", go("links"), "관리"],
  // 작업실
  ["내 캐릭터 만들기", "페르소나 나 유저 프로필 주인공 설정 바꾸기", "user-round", go("persona"), "작업실"],
  ["프로바이더", "ai 연결 api 키 공급자 모델 추가 프로필 openai 제미나이 클로드 오픈라우터", "plug-zap", go("prov"), "작업실"],
  ["프로바이더 사용량", "토큰 비용 요금 얼마 썼는지 통계 잔액", "chart-pie", at("prov", "cost"), "프로바이더"],
  ["프로바이더 로그", "보낸 기록 요청 내용 오류 확인 디버그", "scroll-text", at("prov", "log"), "프로바이더"],
  ["로어북 책장", "쉬운 로어북 폴더 세계관 정리 이름 겹침 켜고 끄기 설정집", "library", go("elore"), "작업실"],
  ["그림 만들기", "sd studio 스테이블 디퓨전 comfy 노벨ai 삽화 일러스트 이미지 생성 갤러리", "image-plus", go("sd"), "작업실"],
  ["개발", "제작자 버전 패치 노트 시험 배포 비교", "git-branch", go("dev"), "작업실"],
  ["도구", "툴 유틸 백업 되돌리기 용량", "wrench", go("tools"), "작업실"],
  ["백업하기", "저장 복구 복원 보관 되살리기 파일 안전 세이브", "archive", at("tools", "", "tbk"), "도구"],
  ["바꾼 것 되돌리기", "실행 취소 복구 이력 롤백 실수 undo 봇 모듈", "undo-2", at("tools", "", "tundo"), "도구"],
  ["용량 보기", "느려요 렉 버벅 무거워 저장 공간 크기 줄이기 메모리 부족 튕김 속도", "chart-pie", at("tools", "", "tsize"), "도구"],
  ["읽은 로어북 보기", "로어북 로그 발동 켜진 어떤 로어북 들어갔는지 확인", "book-open", at("tools", "", "tlog"), "도구"],
  ["안 나오는 그림 고치기", "이미지 태그 에셋 깨짐 사진 안 보여요 엑박", "image-off", at("tools", "", "ttag"), "도구"],
  ["모듈 묶음 바꾸기", "프리셋 한꺼번에 켜기 세트 조합 저장", "layers", at("tools", "", "ps"), "도구"],
  ["모듈 파일 들여다보기", "risum 열어 보기 검사 내용 확인 뜯어보기", "package-open", at("tools", "", "peek"), "도구"],
  ["도움 주신 분들", "감사 제작자 만든 사람 크레딧 후원", "heart", at("tools", "", "thx"), "도구"],
  ["오토 스크롤", "자동 스크롤 내리기 자동 넘기기 읽기 속도", "chevrons-down", fx("ascr"), "작업실"],
  ["모듈 호환", "충돌 부딪침 그림 안 나옴 에셋 맞추기", "blend", fx("mcomp"), "작업실"],
  // 설정과 도움말
  ["설정", "옵션 환경설정 세팅 preferences settings", "settings", go("set")],
  ["캐시·비용", "캐싱 요금 돈 토큰 절약 pdf 아끼기", "zap", go("cache"), "설정"],
  ["턴마다 보기", "캐시 적중률 기록 답변별 비용 요금 토큰 통계 얼마 아꼈는지 그래프", "chart-pie", go("turns"), "캐시·비용"],
  ["애드온", "확장 기능 추가 받기 설치 삭제 켜기 끄기 부가기능", "package", go("addons"), "설정"],
  ["애드온 만들기", "ai로 제작 커스텀 직접 기능 추가 sdk", "sparkles", at("addons", "", "admk"), "애드온"],
  ["장기 기억 설정", "메모리 기록 저장 옵션 얼마나 기억", "brain", go("grp", "memory"), "설정"],
  ["인물과 관계 설정", "목표 감정 연애 세계 이야기 장치 성인", "dices", go("grp", "devices"), "설정"],
  ["이야기 전개 설정", "공정한 전개 답변 길이 로어북 주사위 연출", "wand-sparkles", go("grp", "story"), "설정"],
  ["채팅에 보이는 것", "주사위 상태창 버튼 표시 숨기기 채팅 화면", "message-circle", go("grp", "chat"), "설정"],
  ["AI 모델 고르기", "보조 모델 분석 모델 바꾸기 api 제미나이 클로드 gpt", "cpu", go("grp", "model"), "설정"],
  ["화면·앱 설정", "디자인 업데이트 백업 도움말 개발자 통계", "monitor", go("grp", "app"), "설정"],
  ["처음 둘러보기", "튜토리얼 사용법 설명 안내 가이드 배우기 도움말 어떻게 써요", "circle-help", fx("tourp"), "도움말"],
  ["문제 알려 주기", "버그 신고 건의 오류 문의 에러 제보 피드백 안돼요", "bug", fx("bug"), "도움말"],
];

/* ── 짝 맞추기 ── */
const low = (s) => String(s ?? "").normalize("NFKC").toLowerCase();
const words = (s) => low(s).split(/[\s·,.()‘’“”'"!?~:/|]+/).filter(Boolean);
export const flat = (s) => words(s).join("");
const TAIL = /(으로|에서|에게|부터|까지|이랑|처럼|을|를|은|는|이|가|의|에|로|와|과|도|만|좀|랑)$/, cut = (w) => { const v = w.replace(TAIL, ""); return v.length > 1 ? v : w; };
// 다른 말과 같이 적으면 없어도 되는 말: "글꼴 바꾸는 법"은 글꼴로 찾는다
const SOFT = /^(바꾸|바꿔|변경|고치|고쳐|수정|켜|끄|꺼|보기|보여|보는|보고|만들|하기|하는|하고|해줘|해요|넣|설정|기능|방법|어디|어떻게|싶|나오|나와|안나|많이|너무|자꾸|계속|갑자기|찾|쓰|써|관련|화면|메뉴)|^(법|좀|거|것|있어요?|있는|있나요?|되나요?|되는|돼요?|안|안돼요?|왜)$/;
const memo = new Map(), prep = (s) => { let r = memo.get(s); if (!r) { const L = words(s), at = new Set(); let j = ""; for (const w of L) { at.add(j.length); j += w; } r = { L, j, at, set: new Set(L.flatMap((w) => [w, cut(w)])) }; if (memo.size > 3000) memo.clear(); memo.set(s, r); } return r; };
// 0 앞에서, 1 안에서, -1 없음. 두 낱말에 걸치면 낱말 첫머리에서 시작할 때만 맞다("유지 도움"의 '지도'는 아니다). 한 글자는 낱말 첫머리만
const where = (p, q) => { if (!q) return -1; if (p.j.startsWith(q)) return 0; if (p.L.some((w) => (q.length > 1 ? w.includes(q) : w.startsWith(q)))) return 1; for (const i of p.at) if (p.j.startsWith(q, i)) return 1; return -1; };
const same = new Map(), kin = (t) => { let r = same.get(t); if (!r) { const c = cut(t); r = [...new Set(SAME.filter((G) => G.some((g) => g === t || g === c || (c.length > 1 && (g.startsWith(c) || (g.length > 1 && c.startsWith(g)))))).flat())]; if (same.size > 500) same.clear(); same.set(t, r); } return r; };
const has = (p, w) => (w.length > 1 ? where(p, w) >= 0 : p.set.has(w));
// 뜻이 같은 말은 낱말 첫머리에서만 맞춘다('텍스트'가 '컨텍스트'에 걸리지 않게)
const head = (p, w) => (w.length > 1 ? p.L.some((x) => x.startsWith(w)) : p.set.has(w));
/** 얼마나 가까운가: 0 이름 앞 · 1 이름 안 · 2 그 기능의 다른 말 · 2.3 낱말을 나눠서 · 2.6 뜻이 같은 말 · 3 설명 · 3.5 초성·적는 중 · 9 아님 */
export function rank(q, { n, w = "", f = "", s = "" }) {
  const k = flat(q); if (!k) return 5;
  const N = prep(n), a = where(N, k); if (a >= 0) return a;
  const K = prep(w); if (where(K, k) >= 0) return 2;
  const F = prep(f); if (where(F, k) >= 0) return 2.4;
  const all = words(q), hard = all.filter((t) => !SOFT.test(t)), T = hard.length ? hard : all, soft = hard.length ? all.filter((t) => !hard.includes(t)) : [];
  const direct = (t) => { const c = cut(t); return [N, K, F].some((p) => has(p, t) || has(p, c)); }, near = (t) => kin(t).some((x) => head(N, x) || head(K, x));
  const bonus = Math.max(0, ...soft.map((t) => { const c = cut(t).slice(0, 2); return N.L.some((x) => x.startsWith(c)) ? .08 : K.L.some((x) => x.startsWith(c)) ? .05 : 0; }));
  if (T.every(direct)) return 2.3 - bonus;
  if (T.every((t) => direct(t) || near(t))) return 2.6 - bonus;
  if (where(prep(s), k) >= 0) return 3;
  return k.length > 1 && [N, K].some((p) => p.L.some((x) => hit(x, k))) ? 3.5 : 9;
}

/* 아무것도 안 나올 때만: 한두 획 틀린 말("케싱" → 캐싱) */
const jamo = (s) => [...s.normalize("NFD")];
const dist = (a, b, max) => { if (Math.abs(a.length - b.length) > max) return 99; let R = a.map((_, i) => i + 1); R.unshift(0); for (let j = 1; j <= b.length; j++) { const S = [j]; for (let i = 1; i <= a.length; i++) S[i] = Math.min(R[i] + 1, S[i - 1] + 1, R[i - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); R = S; } return R[a.length]; };
export function typo(q, { n, w = "" }) {
  const k = jamo(flat(q)), max = k.length >= 9 ? 2 : k.length >= 5 ? 1 : 0; if (!max) return 9;
  let m = 99; const L = [...words(n), flat(n), ...words(w)]; for (const x of L) m = Math.min(m, dist(k, jamo(x), max));
  if (m > max) for (const x of new Set(SAME.flat())) if (dist(k, jamo(x), max) <= max && rank(x, { n, w }) < 3) return 4.5;
  return m <= max ? 4 + m * .1 : 9;
}
// 여러 낱말 가운데 몇 개만 맞을 때(긴 문장으로 적었을 때). 많이 맞을수록 가깝다
export function some(q, { n, w = "" }) { const T = words(q).filter((t) => !SOFT.test(t) && (cut(t).length > 1 || kin(t).length)); if (!T.length) return 9; const c = T.filter((t) => rank(t, { n, w }) < 3).length; return c ? 4 - c / T.length * .4 : 9; }
// 제대로 맞은 것이 있으면 초성·적는 중으로 걸린 것은 뺀다
export const clear = (L, at = (x) => x[0]) => (L.some((x) => at(x) < 3.3) ? L.filter((x) => at(x) < 3.5) : L);
/** 목록에서 찾기: [가까운 정도, 항목]을 가까운 순서로. of(항목) = { n, w, f, s } */
export function pick(q, list, of) {
  const by = (f) => list.map((x) => [f(q, of(x)), x]).filter((r) => r[0] < 9); let L = clear(by(rank)); if (!L.length) L = by(some); if (!L.length) L = by(typo);
  return L.sort((a, b) => a[0] - b[0]);
}
