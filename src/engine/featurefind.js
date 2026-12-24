// 기능 찾기(순수): "이 기능 어디 있지?"를 낱말로 찾는다. 홈 화면 검색창이 쓴다.
// 항목 하나 = { t: 이름, k: 찾을 때 쓰는 다른 말, path: 사람이 읽는 위치, tab, sub?, mem?: 장기 기억 안쪽 화면, find?: 그 화면에서 찾아 갈 제목 글, jump?: 기억 탭 안쪽 화면(crail.js MEM_PAGES), adv?: 고급 모드에서만 보임, addon?: 필요한 애드온 }
// 화면 이름이 바뀌면 여기 path·find도 같이 고친다(tests/featurefind.test.js가 모양을 검사).
const POT = { page: "pot", potTab: "settings" }, POTA = { page: "pot", potTab: "adv" }, MSET = { page: "home", memTab: "opt", homeSub: "settings" };
const M = "장기 기억", P = "장기 기억 › 인물 위키 설정 › 설정", PA = "장기 기억 › 인물 위키 설정 › 고급", E = "장기 기억 › NSFW 설정";

export const FEATURES = [
  // 애드온(2.1.0, 홈)
  { t: "애드온 받기·켜고 끄기", k: "addon 확장 기능 받기 업데이트 카테고리", path: "홈 › 애드온", tab: "home", find: "애드온" },
  { t: "커스텀 애드온 불러오기·만들기", k: "커스텀 addon 직접 만들기 AI로 만들기 파일 불러오기 내보내기 공유 SDK", path: "홈 › 애드온 › 불러오기·만들기", tab: "home", find: "애드온" },
  { t: "모델 호출 표시", k: "모델 호출 표시 추론 중 출력 중 타이머 시간 초 걸린 시간 추론 토큰 보기 왼쪽 아래 칩 끄기 응답 아래 모델 토큰 로어북", path: "홈 › 빠른 설정", tab: "home", find: "모델 호출 표시" },   // 신고 #79: 끄는 곳을 못 찾았다
  { t: "플로팅 버튼 설정", k: "플로팅 버튼 떠 있는 버튼 동그란 버튼 관계도 버튼 숨기기 없애기 크기 투명도 불투명도 fab", path: "홈 › 빠른 설정", tab: "home", find: "플로팅 버튼 설정", addon: "memory" },
  // 장기 기억 — 무엇을 기억할까요
  { t: "추적 수준 (가볍게·기본·전부)", k: "기억 수준 프리셋 무엇을 기억 호출 비용", path: `${P} › 무엇을 기억할까요?`, tab: "memory", mem: POT, find: "무엇을 기억할까요?", addon: "memory" },
  { t: "호감 점수", k: "호감도 affinity 좋아하는 정도 숫자 표시 증가 승수 감소 승수", path: `${P} › 무엇을 기억할까요? › 호감`, tab: "memory", mem: POT, find: "호감", addon: "memory" },
  { t: "관계·호칭 · 말투 변화", k: "호칭 말투 반말 존댓말 register 다변화 조짐", path: `${P} › 무엇을 기억할까요? › 관계·호칭`, tab: "memory", mem: POT, find: "관계·호칭", addon: "memory" },
  { t: "인식 (정체·비밀을 얼마나 아는지)", k: "정체 비밀 인지 perception 라이트", path: `${P} › 무엇을 기억할까요? › 인식`, tab: "memory", mem: POT, find: "인식", addon: "memory" },
  { t: "의심", k: "suspicion 의심도", path: `${P} › 무엇을 기억할까요? › 의심`, tab: "memory", mem: POT, find: "의심", addon: "memory" },
  { t: "마음 열기", k: "openness 개방 마음", path: `${P} › 무엇을 기억할까요? › 마음 열기`, tab: "memory", mem: POT, find: "마음 열기", addon: "memory" },
  { t: "대화 리듬", k: "rhythm 말 속도 길이", path: `${P} › 무엇을 기억할까요? › 대화 리듬`, tab: "memory", mem: POT, find: "대화 리듬", addon: "memory" },
  // 성인 항목
  { t: "월경·임신 기록", k: "생리 주기 생리주기 임신 출산 배란 cycle 확률 배수 성인 nsfw", path: `${P} › 성인 항목`, tab: "memory", mem: POT, find: "성인 항목", addon: "memory" },
  { t: "욕구 기록 (성적 욕망·이상성향)", k: "성인 성욕 desire nsfw 이상성향 이상성욕 페티시 paraphilia 함께", path: `${P} › 성인 항목`, tab: "memory", mem: POT, find: "성인 항목", addon: "memory" },
  { t: "노골적인 묘사 수위", k: "취향 직설 순화 성인 nsfw 노골", path: `${P} › 성인 항목 (욕구 기록을 켜면 보여요)`, tab: "memory", mem: POT, find: "성인 항목", addon: "memory" },
  // 방식·모델
  { t: "기억 방식 (더 정확하게 / 빠르게)", k: "정확 빠르게 호출 수 속도 router keyword 관련 인물 찾기 장면 정리", path: `${P} › 기억 방식`, tab: "memory", mem: POT, find: "기억 방식", addon: "memory" },
  { t: "기억용 AI 모델 · 내 API 키", k: "보조 모델 api 키 공급자 openai claude gemini deepseek openrouter ollama 모델 이름 연결 시험 사용량 토큰", path: `${PA} › AI 모델`, tab: "memory", mem: POTA, find: "AI 모델", addon: "memory" },
  { t: "단계별 모델", k: "router director writer 단계 모델 따로", path: `${PA} › AI 모델 › 고급: 단계별 모델`, tab: "memory", mem: POTA, find: "고급: 단계별 모델", addon: "memory" },
  { t: "리수폿 데이터 가져오기", k: "risupot 백업 불러오기 import 이전", path: `${P} › 가져오기`, tab: "memory", mem: POT, find: "가져오기", addon: "memory" },
  // 고급
  { t: "인물 위키 고급 설정 (세부 기능 모두 보기)", k: "advanced 고급 모드 세부 설정 숨은 기능 인물 추적 저장 되돌리기", path: PA, tab: "memory", mem: POTA, addon: "memory" },
  { t: "서사관계 전용 모드 · 자동 기록 세부", k: "관계만 기록 사건 장면 장소 인지·정체 인식 relationship only 장면 정리 역할 최근 대화 턴", path: `${M} › 설정 › 자동 기록 세부`, tab: "memory", mem: MSET, find: "자동 기록 세부", addon: "memory" },
  { t: "자동 기록 입력 예산", k: "인물 위키 자동 기록 토큰 예산 writer input budget", path: `${M} › 설정 › 비용·속도 › 자동 기록 입력 예산`, tab: "memory", mem: MSET, find: "자동 기록 입력 예산", addon: "memory" },
  { t: "관찰자 모드 · NPC끼리의 관계 기록", k: "observer 지켜보는 인물 기본 정보 자동 npc 감정", path: `${PA} › 무엇을 따라갈까요`, tab: "memory", mem: POTA, find: "무엇을 따라갈까요", addon: "memory" },
  { t: "실행 기록 (모델이 한 일 남기기)", k: "trace 로그 오류 디버그 inspector", path: `${PA} › 실행 기록`, tab: "memory", mem: POTA, find: "실행 기록", addon: "memory" },
  { t: "캐시 진단 (프롬프트 캐시가 깨지는 곳)", k: "cache 캐싱 프롬프트캐시 깨짐 비용 토큰 절약 가격 요금 달러 아낀 출력 입력 복사", path: `${PA} › 캐시 진단`, tab: "memory", mem: POTA, find: "캐시 진단", addon: "memory" },
  { t: "리스 기본 메모리 참고 (Hypa)", k: "hypa hypaplus 하이파 요약 supa", path: `${PA} › 리스 기본 메모리 참고 (Hypa)`, tab: "memory", mem: POTA, find: "리스 기본 메모리 참고", addon: "memory" },
  { t: "기억 설정 내보내기·가져오기", k: "설정 파일 백업 옮기기 export import", path: `${PA} › 설정 내보내기·가져오기`, tab: "memory", mem: POTA, find: "설정 내보내기·가져오기", addon: "memory" },
  // 장기 기억 홈
  { t: "지난 대화 분석", k: "백필 backfill 이전 대화 한꺼번에 분석 범위 일시정지 한 단계씩 수동 실패만 다시", path: `${M} › 도구 › 지난 대화 분석`, tab: "memory", mem: { page: "home", homeSub: "tools" }, find: "지난 대화", addon: "memory" },
  { t: "처음 등장 때 성인 항목 무작위로", k: "랜덤 무작위 성적 욕망 이상성향 이상성욕 성욕 확률 남자 여자 성별 남녀 후보 성적 관심 성적 항목 월경 처음 등장 random 취향 맛 커스텀 항목 분류", path: `${M} › 설정 › 성인`, tab: "memory", mem: MSET, find: "처음 등장 때 성인 항목 무작위로", addon: "memory" },
  { t: "성적 취향 장르 로어", k: "장르 로어 성적 욕망 이상성향 페티시 페티쉬 취향 kink fetish genre 장르 방향 AI로 쓰기 메인 보조", path: `${M} › 설정 › 성인`, tab: "memory", mem: MSET, find: "성적 취향 장르 로어", addon: "memory" },
  { t: "게이지 배수 (오를 때 · 내릴 때)", k: "호감도 배수 감정 게이지 속도 올라가는 내려가는 배율 multiplier 성격 막대 소유욕 독점욕 달아오름 성욕 게이지 달아오르는 속도", path: `${M} › 설정 › 게이지 배수`, tab: "memory", mem: MSET, find: "게이지 배수", addon: "memory" },
  { t: "기억 넣기 토큰 · 대화 기록 한도", k: "주입 토큰 예산 inject 옛 대화 자르기 한도 trim 컨텍스트", path: `${M} › 설정 › 비용·속도`, tab: "memory", mem: MSET, find: "기억 넣기", addon: "memory" },
  { t: "나에 대한 기억", k: "user 페르소나 내 정보 감정", path: `${M} › 나에 대한 기억`, tab: "memory", mem: { page: "me" }, addon: "memory" },
  { t: "장기 기억 옮기기 (파일로 내보내기·불러오기)", k: "기억 백업 내보내기 장기 기억 백업 이사 옮기기 다른 기기 포켓바드 리스바드 새 폴더 내보내기 가져오기 불러오기 파일 export import 이전", path: `${P} › 기억 백업 · 옮기기`, tab: "memory", mem: POT, find: "기억 백업 · 옮기기", addon: "memory" },
  { t: "다른 채팅의 기억 보기", k: "봇별 기억 채팅 목록 인물 위키", path: `${M} › 다른 채팅`, tab: "memory", mem: { page: "bots" }, addon: "memory" },
  // 2.2.4 기능 찾기 보강: 자주 찾는 기억 기능
  { t: "임베딩 (의미 검색)", k: "embedding 의미 검색 voyage 보야지 벡터 뜻 비슷한 기억 원문 회상 raw recall api 키", path: `${M} › 설정 › 임베딩`, tab: "memory", mem: MSET, find: "임베딩", addon: "memory" },
  { t: "원문 회상 (지난 대화 원문 조각)", k: "raw recall 원문 회상 지난 대화 정확한 날짜 사소한 사실 임베딩", path: `${M} › 설정 › 임베딩`, tab: "memory", mem: MSET, find: "임베딩", addon: "memory" },
  { t: "Jev 재정렬 (선택)", k: "jev 재정렬 rerank 고르기 모델 오픈라우터 vercel 버셀 ai gateway 공급자 토큰 절약 원문 회상", path: `${M} › 설정 › Jev 재정렬`, tab: "memory", mem: MSET, find: "Jev 재정렬", addon: "memory" },
  { t: "사람다운 기억", k: "관계 종류 가족 동료 주종 사제 군신 의뢰 친밀도 호칭 말투 추억 human", path: `${M} › 설정 › 기억할 것`, tab: "memory", mem: MSET, find: "사람다운 기억", addon: "memory" },
  { t: "감정이 시간이 지나면 식어요", k: "식음 냉각 cooling 적대 두려움 애정 감정 감소", path: `${M} › 설정 › 관계·감정`, tab: "memory", mem: MSET, find: "감정이 시간이", addon: "memory" },
  { t: "거짓말·오해 추적", k: "거짓말 오해 믿음 belief 잘못 믿는", path: `${M} › 설정 › 기억할 것`, tab: "memory", mem: MSET, find: "거짓말", addon: "memory" },
  { t: "옛 대화 자르기", k: "토큰 아끼기 줄이기 절약 비용 요금 돈 토큰 줄이기 trim 옛 대화 빼기 요약 하이파처럼 문맥 줄이기 캐시 최대 컨텍스트", path: `${M} › 설정 › 비용·속도`, tab: "memory", mem: MSET, find: "옛 대화 30%", addon: "memory" },
  { t: "지난 대화 분석에 함께 기록", k: "백필 backfill 인물 위키 함께 기본 성격 성인 프로필", path: `${M} › 설정 › 기록`, tab: "memory", mem: MSET, find: "지난 대화 분석에", addon: "memory" },
  { t: "자른 자리에 줄거리 남기기", k: "옛 대화 자르기 빼기 줄거리 하이파 요약 Past Events Story So Far", path: `${M} › 설정 › 비용·속도`, tab: "memory", mem: MSET, find: "자른 자리에 줄거리", addon: "memory" },
  { t: "인물 프로필 묶음 (호출 하나에 넣는 인물 수)", k: "인물 프로필 묶음 기본 성격 성인 프로필 일반 칸 인원 사람 수 몇 명 호출", path: `${M} › 설정 › 기록`, tab: "memory", mem: MSET, find: "인물 프로필 묶음", addon: "memory" },
  { t: "지난 대화 분석 속도 (묶음 크기·동시 처리)", k: "백필 backfill 묶음 크기 동시 처리 병렬 빠르게 429", path: `${M} › 설정 › 기록`, tab: "memory", mem: MSET, find: "지난 대화 분석 속도", addon: "memory" },
  { t: "기록 고치기 (모든 기록 직접 고치기)", k: "기록 고치기 수정 편집 직접 고치기 모든 기록 칸별 인물별 감정 호칭 추억 갈등 오해 목표 장면 잠금 자동 기록 덮지 않게 위키 편집 모드 카드 고치기 원본 JSON", path: `${M} › 도구 › 기록 고치기 · 인물 위키 › ✎ 기록 고치기 · 편집 모드`, tab: "memory", mem: { page: "home" }, jump: "tools", addon: "memory", find: "기록 고치기" },
  { t: "인물 위키 (인물·상황·시간선)", k: "인물 위키 wiki 문서 인물 정보 상황 시간선 타임라인 장면 기록 보기 성격 기본 성격 6축 10축 성향 레이더 성격 한 줄 연애 모순 호감 관계 종류 감정", path: `${M} › 채팅 고르기 › 기록 보기`, tab: "memory", mem: { page: "home" }, jump: "people", addon: "memory" },
  { t: "세계 (장소·물건·세력·목표·소문·캘린더)", k: "세계 장소 물건 아이템 선물 세력 조직 가문 목표 진척 소문 전해 들은 말 누가 누구에게 정보 퍼짐 캘린더 달력 생일 기념일 약속 특별한 날", path: `${M} › 설정 › 기록 › 세계 탭 (켜면 기록 보기에 생겨요)`, tab: "memory", mem: MSET, find: "세계 탭 (장소·물건·세력·목표·소문)", addon: "memory" },
  { t: "나 위키 문서 자동 만들기", k: "나 위키 페르소나 문서 유저 플레이어 내 문서 자동 만들기 user persona", path: `${M} › 설정 › 기억할 것 › 나 위키 문서 자동 만들기`, tab: "memory", mem: MSET, find: "나 위키 문서 자동 만들기", addon: "memory" },
  { t: "바꾼 페르소나를 로어북에", k: "페르소나 바꾸기 변경 옛 페르소나 로어북 등록 유저 두 명 persona lorebook", path: `${M} › 설정 › 기억할 것 › 바꾼 페르소나를 로어북에`, tab: "memory", mem: MSET, find: "바꾼 페르소나를 로어북에", addon: "memory" },
  { t: "묘사 지침 (심리학·해부학)", k: "묘사 지침 심리학 해부학 생리학 사실적 현실적 감정 묘사 몸 묘사 조각 guide", path: `${M} › 설정 › 목표·전개 › 묘사 지침`, tab: "memory", mem: MSET, find: "묘사 지침 (심리학·해부학)", addon: "memory" },
  { t: "섞인 마음 (겉과 속)", k: "섞인 마음 겉과 속 복합 감정 양가 감정 츤데레 속마음 반응 인간적 마음 충돌 heart", path: `${M} › 설정 › 기억할 것 › 섞인 마음`, tab: "memory", mem: MSET, find: "섞인 마음 (겉과 속)", addon: "memory" },
  { t: "기록은 한국어로", k: "기록 언어 한국어 영어 번역 English 영어 롤플레이 위키 언어 korean", path: `${M} › 설정 › 기록 › 기록은 한국어로`, tab: "memory", mem: MSET, find: "기록은 한국어로", addon: "memory" },
  { t: "연애·모순 (속도·하필 그때·세부 장치)", k: "연애 모순 너한테만 츤데레 착각 엇갈림 짝사랑 처음 몸의 신호 하필 그때 방해 속도 슬로우번 romance contradiction", path: `${M} › 설정 › 관계·감정 › 연애·모순`, tab: "memory", mem: MSET, find: "연애·모순", addon: "memory" },
  { t: "연애 범위 (이성애·GL·BL)", k: "연애 범위 이성애 GL BL 동성 남남 여여 호감 끌림 썸 질투 남캐 동물 반함 로맨스 romance", path: `${M} › 설정 › 관계·감정 › 연애 범위`, tab: "memory", mem: MSET, find: "연애 범위", addon: "memory" },
  { t: "버릇 교정", k: "버릇 교정 클리셰 반복 말버릇 메아리 되풀이 순서 고정 밈 패턴 style check quirks", path: `${M} › 설정 › 목표·전개 › 버릇 교정`, tab: "memory", mem: MSET, find: "버릇 교정", addon: "memory" },
  { t: "Gemini 4 캐시 이어붙이기", k: "gemini 4 제미나이 4 캐시 이어붙이기 이어 붙이기 캐싱 토큰 절약 비용 hydrogen argon append", path: `${M} › 설정 › 비용·속도 › Gemini 4 캐시 이어붙이기`, tab: "memory", mem: MSET, find: "Gemini 4 캐시 이어붙이기", addon: "memory" },
  { t: "학습식 유동 지침", k: "학습식 유동 지침 gemini 4 제미나이 4 캐시 고정 지침 시스템 system 프리셋 로어북 앞으로 캐싱", path: "홈 › 캐시·PDF", tab: "home", find: "학습식 유동 지침", addon: "memory" },
  { t: "상태이상 (취함·부상·감기·최음제)", k: "상태이상 상태 이상 취함 술 부상 다침 감기 아픔 최음제 수면 부족 저주 컨디션 디버프", path: `${M} › 설정 › 기억할 것 › 상태이상`, tab: "memory", mem: MSET, find: "상태이상", addon: "memory" },
  { t: "캐릭터 상태창 (본문 이름 링크)", k: "캐릭터 상태창 이름 링크 상태창 스탯창 이름 누르면 프로필 팝업 사진 요약 스탯 옷차림 nsfw 본문", path: `${M} › 설정 › 보이는 것 (홈 빠른 설정에도)`, tab: "memory", mem: MSET, find: "캐릭터 상태창 (본문 이름 링크)", addon: "memory" },
  { t: "장면 상태창 (날짜·시간·장소·날씨·등장인물)", k: "장면 상태창 날씨 배경 날짜 시간 장소 등장인물 응답 아래 상태바", path: `${M} › 설정 › 보이는 것 (홈 빠른 설정에도)`, tab: "memory", mem: MSET, find: "장면 상태창 (응답 아래)", addon: "memory" },
  { t: "새 기능 채우기", k: "새 기능 채우기 빈칸 종족 기후 옷차림 노란 버튼 지난 대화 분석 예전 채팅", path: `${M} › 지난 대화 분석`, tab: "memory", mem: { page: "home" }, find: "지난 대화", addon: "memory" },
  { t: "종족", k: "종족 엘프 수인 케모미미 서큐버스 흡혈귀 용족 인어 발정기 체질 몸 모형 꼬리 날개 뿔", path: `${M} › 설정 › 기억할 것 · 인물 위키 › 기본 › 종족`, tab: "memory", mem: MSET, find: "종족", addon: "memory" },
  { t: "옷차림·액세서리", k: "옷 옷차림 복장 의상 액세서리 속옷 신발 삽화 상세 코디", path: `${M} › 설정 › 기억할 것 · 인물 위키 › 기본 › 옷차림`, tab: "memory", mem: MSET, find: "옷차림·액세서리", addon: "memory" },
  { t: "임신·피임 · 강제 피임 · 체내 정액량", k: "임신 피임 강제 피임 콘돔 피임약 체내 정액 정액량 포화도 체형 출산 유산 임신 확률 nsfw", path: `${M} › 기록 보기 › 인물 위키 › 성인 › 상태 › 임신·피임`, tab: "memory", mem: { page: "home" }, jump: "people", addon: "memory" },
  { t: "인물 일기", k: "일기 diary 인물 시점 회고 독백 속마음 응답 아래", path: `${M} › 기록 보기 › 인물 위키 › 더 보기 › 일기 (채팅 메뉴 ≡ › 인물 일기)`, tab: "memory", mem: { page: "home" }, jump: "people", addon: "memory" },
  { t: "다른 봇으로 인물 옮기기", k: "인물 옮기기 이식 복사 다른 봇 다른 캐릭터 가져가기", path: `${M} › 기록 보기 › 인물 위키 › ↗ 다른 봇으로`, tab: "memory", mem: { page: "home" }, jump: "people", addon: "memory" },
  { t: "궁합 · 몸 흔적 · 성감대", k: "궁합 취향 겹침 엇갈림 몸 흔적 키스마크 멍 자국 성감대 약점 정확한 자리 무작위 nsfw", path: `${M} › 기록 보기 › 인물 위키 › 성인 › 몸·궁합`, tab: "memory", mem: { page: "home" }, jump: "people", addon: "memory" },
  { t: "인물 관계도", k: "관계도 relationship map 관계 그래프 연결 누가 누구 남매 연인 애인 이전 턴 지난 턴 되돌려 보기", path: "장기 기억 › 인물 관계도", tab: "relmap", addon: "memory" },
  { t: "갈래 보기", k: "갈래 분기 브랜치 branch fork 복사한 채팅 갈라진 채팅 나무 다른 선택 비교 호감 비교", path: "장기 기억 › 갈래 보기", tab: "branches", addon: "memory" },
  { t: "같은 인물 합치기 · 위키 점검", k: "합치기 중복 같은 이름 별칭 merge 되돌리기 위키 점검 문서 이름 맞추기 빈 문서", path: `${M} › 인물 › 더보기`, tab: "memory", mem: { page: "home" }, jump: "people", addon: "memory" },
  // 설정·도구
  { t: "캐시 배치 (하이파 분리·이어붙이기)", k: "cache 캐시 하이파 hypa 연관 랜덤 이어붙이기 로어북 제미나이 gemini", path: "작업실 › 프로바이더 › 캐시 배치", tab: "provider" },
  { t: "생성 중지 막대 숨기기", k: "생성 중지 막대 떠 있는 바 플로팅바 자동 기록 장기기억 기록 입력창 가림 숨기기 끄기", path: "설정 › 로어북 · 채팅 메뉴 › 리스 화면의 ‘생성 중지’ 막대", tab: "settings", find: "리스 화면의 ‘생성 중지’ 막대" },
  { t: "기억·인물 위키 프롬프트", k: "기본 프롬프트 지침 수정", path: "설정 › 기억·인물 위키 프롬프트", tab: "settings", sub: "prompts" },
  { t: "글래스 배경", k: "배경 단색 빛 번짐 차콜 잉크 그래파이트 포레스트 에스프레소 바탕색 배경색 글래스", path: "설정 › 플러그인 꾸미기 › 모양 › 글래스 배경", tab: "settings", sub: "theme", find: "글래스 배경" },
  { t: "이야기 뒤에서 (뒷이야기)", k: "뒷이야기 비하인드 behind 몰래 비밀 계획 속마음 엿보기 복선", path: "장기 기억 › 설정 › 목표·전개", tab: "memory", mem: MSET, find: "이야기 뒤에서 (뒷이야기)" },
  { t: "목표대로 행동하기", k: "목표 다음 행동 주사위 자율 스스로 움직이기 dice goal", path: "장기 기억 › 설정 › 목표·전개", tab: "memory", mem: MSET, find: "목표대로 행동하기" },
  { t: "좌절과 전환점", k: "좌절 패배 빌런 악당 겁 쫄 복수 전환점 성격 변화 성장 타락 각성 트라우마 arc", path: "장기 기억 › 설정 › 목표·전개", tab: "memory", mem: MSET, find: "좌절과 전환점" },
  { t: "화면 밖 계획", k: "화면 밖 뒤에서 음모 빌런 계획 흔적 offscreen", path: "장기 기억 › 설정 › 목표·전개", tab: "memory", mem: MSET, find: "화면 밖 계획" },
  { t: "사건의 여파", k: "여파 후유증 세계 현실 물가 피해 복구 회복 소문 aftermath ripple", path: "장기 기억 › 설정 › 목표·전개", tab: "memory", mem: MSET, find: "사건의 여파" },
  { t: "인물의 하루", k: "일과 하루 일상 습관 시간대 바쁨 루틴 routine daily 살아 있는 세계", path: "장기 기억 › 설정 › 목표·전개", tab: "memory", mem: MSET, find: "인물의 하루" },
  { t: "우연한 일", k: "우연 랜덤 이벤트 무작위 사건 배경 세계가 굴러감 chance event 돌발", path: "장기 기억 › 설정 › 목표·전개", tab: "memory", mem: MSET, find: "우연한 일" },
  { t: "이번 판의 결", k: "매번 다르게 회차 다양 무작위 새 채팅 랜덤 결 grain", path: "장기 기억 › 설정 › 목표·전개", tab: "memory", mem: MSET, find: "이번 판의 결" },
  { t: "이야기 모순 풀기", k: "모순 앞뒤 안 맞음 설정 충돌 contradiction 성격대로", path: "장기 기억 › 설정 › 목표·전개", tab: "memory", mem: MSET, find: "이야기 모순 풀기" },
  { t: "사람다움 더하기", k: "기분 피로 탈진 약속 곱씹기 취향 선 가치관 말과 속마음", path: "장기 기억 › 설정 › 기억할 것", tab: "memory", mem: MSET, find: "사람다움 더하기" },
  { t: "창 투명도", k: "투명도 투명 반투명 비침 창 바탕 opacity 뒤가 보이게", path: "설정 › 플러그인 꾸미기 › 모양 › 창 투명도", tab: "settings", sub: "theme", find: "창 투명도" },
  { t: "플러그인 꾸미기 (색·테마)", k: "폰트 글씨 글꼴 글자 크기 어둡게 밝게 다크 라이트 색 바꾸기 색 테마 다크 라이트 모양 글꼴", path: "설정 › 플러그인 꾸미기", tab: "settings", sub: "theme" },
  { t: "업데이트 설정", k: "자동 업데이트 버전 알림", path: "설정 › 업데이트 설정", tab: "settings", sub: "updset" },
  { t: "봇 폴더 정리 (책장)", k: "폴더 관리 책장 책 봇 정리 끌어서 옮기기 드래그 폴더 만들기 이름 바꾸기 풀기 캐릭터 폴더", path: "관리 › 폴더 관리/쉬운 로어북", tab: "easylore", addon: "easylore" },
  { t: "봇 자동 정리 (장르·시뮬봇·단일봇)", k: "자동 분류 장르별 시뮬봇 단일 캐릭터봇 그룹 폴더 자동 정리 되돌리기", path: "관리 › 폴더 관리/쉬운 로어북 › 자동 정리(위쪽 버튼)", tab: "easylore", addon: "easylore" },
  { t: "로어북 이름 겹침 막기", k: "쉬운 로어북 마리 히마리 이름 겹침 키 겹침 이름 경계 엉뚱한 인물 로어북 잘못 켜짐 인물만", path: "관리 › 폴더 관리/쉬운 로어북 › 책 펼치기", tab: "easylore", find: "모두 이름 겹침 막기", addon: "easylore" },
  { t: "너무 자주 켜지는 로어북 항목", k: "로어북 자주 켜짐 필요 없는 로어북 덜 켜지게 토큰 낭비 쓸데없이 활성화", path: "관리 › 폴더 관리/쉬운 로어북 › 책 펼치기", tab: "easylore", addon: "easylore" },
  { t: "다른 플러그인의 Dusk 기능 허용", k: "DA Interop 연동 허용 취소 막기 createDuskClient 플러그인 권한 위키 기억 접근", path: "플러그인 › 연동 설정 › Dusk 기능 허용", tab: "plugins", sub: "interop", find: "Dusk 기능 허용", addon: "manage" },
  { t: "설정 정리", k: "초기화 지우기 저장소 청소", path: "설정 › 설정 정리", tab: "settings", sub: "cleanup" },
  { t: "기록 · 되돌리기", k: "undo 실행 취소 이력 복구", path: "설정 › 기록 · 되돌리기", tab: "settings", sub: "history" },
  { t: "프리셋", k: "모듈 프리셋 묶음 저장", path: "도구 › 프리셋", tab: "tools", sub: "presets" },
  { t: "채팅 테마 빌더 · 테마 스튜디오", k: "채팅 모양 css 테마 만들기", path: "도구 › 채팅 테마 빌더", tab: "tools", sub: "chattheme" },
  { t: "로어북 로그", k: "어떤 로어북 들어갔는지 로어북 발동 기록 왜 켜졌나", path: "도구 › 로어북 로그", tab: "tools", sub: "lorelog" },
  { t: "용량 측정", k: "느려요 느려 느린 렉 버벅 무거워 용량 저장 공간 크기 원인 튕김", path: "도구 › 용량 측정", tab: "tools", sub: "sizemeter" },
  { t: "검사기", k: "inspector 요청 내용 보기 프롬프트 확인", path: "도구 › 검사기", tab: "tools", sub: "inspector" },
];

const norm = (v) => String(v ?? "").normalize("NFKC").toLowerCase().replace(/[\s·\-_/()]+/g, "");
// 2.2.4 초성 검색: "ㅇㅂㄷ" → 임베딩. 조합 중인 끝 글자("이" → 임)도 맞게, 마지막 음절은 초성+중성까지만 비교한다
const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
const choOf = (s) => [...s].map((c) => { const n = c.charCodeAt(0) - 0xac00; return n >= 0 && n < 11172 ? CHO[Math.floor(n / 588)] : c; }).join("");
const isCho = (w) => /^[ㄱ-ㅎ]+$/.test(w);
const openSyl = (c) => { const n = c.charCodeAt(0) - 0xac00; return n >= 0 && n < 11172 && n % 28 === 0; };   // 받침 없는 음절(뒤에 받침이 붙을 수 있음)
export function hit(text, w) {
  w = w.replace(/[\u1100-\u1112]/g, (c) => CHO[c.charCodeAt(0) - 0x1100]);   // NFKC가 바꾼 초성(ᄋ)을 다시 ㅇ으로
  if (text.includes(w)) return true;
  if (isCho(w)) return choOf(text).includes(w);
  const last = w.at(-1);
  if (w.length >= 1 && openSyl(last)) {   // "이" → "임"·"인"… : 앞부분은 그대로, 끝 음절은 받침 무시
    const head = w.slice(0, -1), base = last.charCodeAt(0);
    for (let i = text.indexOf(head); i >= 0 && i + head.length < text.length; i = text.indexOf(head, i + 1)) {
      const c = text.charCodeAt(i + head.length) - base;
      if (c >= 0 && c < 28) return true;
    }
  }
  return false;
}
const words = (q) => String(q ?? "").normalize("NFKC").toLowerCase().split(/[\s,]+/).map((w) => w.replace(/[·\-_/()]+/g, "")).filter(Boolean);

// q의 모든 낱말이 이름·다른 말·위치 어딘가에 들어 있는 항목. 이름에 든 것이 먼저, 그다음 다른 말, 위치 순.
// opts.has(addonId): 그 애드온이 켜져 있는지(없으면 전부 보임). 꺼진 애드온의 기능은 off:true로 표시해 맨 뒤에 둔다.
export function findFeatures(q, list = FEATURES, { has = null, limit = 20 } = {}) {
  const ws = words(q);
  if (!ws.length) return [];
  const out = [];
  for (const f of list) {
    const t = norm(f.t), k = norm(f.k), p = norm(f.path);
    let score = 0, ok = true;
    for (const w of ws) {
      if (t.includes(w)) score += t.startsWith(w) ? 5 : 4;
      else if (k.includes(w)) score += 2;
      else if (p.includes(w)) score += 1;
      else if (hit(t, w)) score += 3;
      else if (hit(k, w)) score += 1.5;
      else if (hit(p, w)) score += 0.5;
      else { ok = false; break; }
    }
    if (!ok) continue;
    const off = !!(f.addon && has && !has(f.addon));
    out.push({ ...f, score: score - (off ? 100 : 0), off });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}

// 찾기 판(crail.js)의 '다른 말로 찾기'(2.5.7): 화면에 적힌 말과 달라도(생리·백필·수위…) 위 낱말 목록으로 찾아 지금 있는 자리로 잇는다.
//   sets: 새 설정 칸 [{id,title,sub}]. 돌려주는 값: [{ f, set } | { f, jump } | { f }] — set이면 설정 칸, jump면 기억 탭 안쪽 화면, 둘 다 없으면 f.tab·f.sub로 간다
const sq = (s) => String(s ?? "").toLowerCase().replace(/\s+/g, "");
export const wordHit = (hay, query) => { const h = sq(hay), q = sq(query); if (!q) return false; if (h.includes(q)) return true; const w = String(query).trim().split(/\s+/).map(sq); return w.length > 1 && w.every((x) => h.includes(x)); };
export function resolveFeature(f, sets = []) {
  if (f.mem?.page === "pot" || f.mem?.page === "ero") return { f, jump: "pot" };
  if (f.jump || f.mem?.homeSub === "tools") return { f, jump: f.jump ?? "tools" };
  if (f.mem?.homeSub === "settings" || f.tab === "settings") {
    const a = sq(f.find), t = sq(f.t), T = (s) => sq(s.title);
    const s = sets.find((s) => a && T(s) === a) ?? sets.find((s) => T(s) === t) ?? sets.find((s) => a && sq(s.sub) === a) ?? sets.find((s) => a.length > 2 && (T(s).startsWith(a) || (T(s).length > 3 && a.startsWith(T(s))))) ?? null;
    if (s) return { f, set: s.id };
    if (f.mem) return { f, jump: "settings" };
  }
  return { f };
}
export function findByWords(query, sets = [], { has = () => true } = {}) {
  if (sq(query).length < 2) return [];
  // 자리 글(path)에만 걸린 것(예: '설정')은 뺀다
  return findFeatures(query, FEATURES.filter((f) => f.tab !== "home" && has(f))).filter((f) => f.score >= 1.5 * words(query).length).map((f) => resolveFeature(f, sets));
}
