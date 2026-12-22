// 탭 목록과 설명 문구 (홈 카드·위쪽 줄·도움말이 같이 쓴다). 화면 코드 없음.
// 메뉴 섹션: 기억 → 관리 → 작업실. 홈은 섹션 바깥에 둔다.
export var TABS = [
  { id: "home", short: "지금 채팅 상태를 봐요", label: "홈", icon: "home", group: "base", desc: "지금 열린 채팅의 상태를 보고, 하고 싶은 일을 골라요.", help: [] },
  { id: "memory-home", label: "개요", icon: "grid", mobileOnly: true, group: "more", section: "memory", desc: "기억 기능을 골라 열어요.", card: "장기 기억·기억 카드·코코아로 이동해요.", help: ["원하는 기억 기능을 눌러 바로 이동해요."] },
  {
    id: "memory", short: "AI가 지난 일을 기억하게 해요", addon: "memory", label: "장기 기억", icon: "brain", group: "more", section: "memory",
    desc: "평소처럼 대화하면 기억이 저절로 쌓여요. 여기서 보고 고쳐요.",
    card: "응답마다 기억을 쌓고 필요할 때 꺼내 써요.",
    help: ["맨 위 ‘이 채팅’ 스위치만 켜면 바로 작동해요.", "‘지난 대화 분석’을 누르면 지난 대화를 기억으로 만들어요.", "위키·이야기·도구·설정 단추로 안쪽 화면을 열어요. 오른쪽 위 ? 버튼이 화면마다 짚어 드려요."]
  },
  {
    id: "relmap", short: "누가 누구와 친한지 봐요", addon: "memory", label: "인물 관계도", icon: "network", group: "more", section: "memory",
    desc: "나를 가운데 두고 인물들의 거리·관계를 한눈에 봐요.",
    card: "인물들의 거리·관계를 한눈에 봐요.",
    help: ["가까울수록 호감이 높고, 위에 있을수록 지금 중요한 인물이에요.", "인물이나 선을 누르면 위키 요약이 나와요(PC는 오른쪽, 폰은 아래). 두 번 누르면 인물 위키로 가요.", "오른쪽 위 ? 버튼에서 읽는 법을 볼 수 있어요."]
  },
  {
    id: "branches", menu: "나눠진 채팅 비교 (갈래 보기)", short: "어디서 달라졌는지 봐요", addon: "memory", label: "갈래 보기", icon: "split", group: "more", section: "memory",
    desc: "분기한 채팅들을 나무로 보고 갈래마다 호감을 비교해요.",
    card: "분기한 채팅을 나무로 보고 호감을 비교해요.",
    help: ["리스에서 분기·복사한 채팅이 나무로 이어져요.", "채팅 두 개를 누르면 A·B로 골라져 인물별 호감을 나란히 비교해요.", "보기 전용이고 AI를 부르지 않아요."]
  },
  {
    id: "cocoa", menu: "AI 지침 (코코아)", short: "AI에게 줄 지침을 켜고 꺼요", label: "코코아", icon: "sliders", group: "more", section: "memory",
    desc: "AI에게 줄 추가 지침(스킬)을 켜고, 코코아전트 스킬을 그대로 가져와요.",
    card: "스킬 지침을 켜고 코코아전트 스킬을 가져와요.",
    help: ["위쪽 스위치로 코코아 기능을 켜고 꺼요.", "스킬은 ‘이렇게 써 줘’ 하고 AI에게 주는 지침 글이에요. 받은 파일을 ‘가져오기’로 넣거나 AI로 만들어요.", "단계별 붙이기·웹 도구 같은 세부 설정은 고급 모드에서 보여요."]
  },
  {
    id: "cards", short: "기억을 담아 새 봇을 만들어요", addon: "cards", label: "기억 카드", icon: "sparkle", group: "more", section: "memory",
    desc: "기억을 카드 한 장으로 만들고, 그 카드로 새 봇을 이어 가요.",
    card: "기억을 카드로 만들고 새 봇으로 이어 가요.",
    help: ["봇을 고르면 그 봇에서 만든 카드가 보여요.", "‘새로 만들기’를 누르고 담을 인물과 이야기 범위를 골라요.", "다 만든 카드로 새 봇을 만들면, 그 인물이 지난 이야기를 기억한 채 시작해요."]
  },
  { id: "manage-home", label: "개요", icon: "character", mobileOnly: true, group: "more", section: "manage", desc: "캐릭터·모듈·플러그인을 관리해요.", card: "관리 기능을 골라 열어요.", help: ["원하는 관리 기능을 눌러 바로 이동해요."] },
  {
    id: "characters", short: "봇을 폴더로 정리하고 고쳐요", addon: "manage", label: "캐릭터", icon: "character", group: "more", section: "manage",
    desc: "캐릭터를 폴더로 정리하고 에셋·로어북을 다듬어요.",
    card: "캐릭터를 폴더로 정리하고 에셋·로어북을 다듬어요.",
    help: ["캐릭터를 누르면 그림(에셋) 관리·편집 메뉴가 열려요.", "봇이 많으면 ‘폴더’를 만들어 끌어 넣어요.", "찾는 봇이 안 보이면 위 검색칸에 이름이나 제작자를 적어요."]
  },
  {
    id: "modules", short: "모듈을 켜고 끄고 고쳐요", addon: "manage", label: "모듈", icon: "module", group: "more", section: "manage",
    desc: "모듈을 켜고 끄고, 순서를 정하고, 로어북·정규식을 고쳐요.",
    card: "모듈을 켜고 끄고 순서를 정해요. 로어북·정규식도 여기서 고쳐요.",
    help: ["스위치로 모듈을 켜고 꺼요.", "‘연결’을 누르면 어느 봇·채팅에서 켤지 정해요. ‘전역’이 붙은 모듈은 모든 봇에서 켜져요.", "이름을 누르면 자세한 내용과 편집 버튼이 나와요.", "줄을 잡고 끌면 순서가 바뀌어요."]
  },
  {
    id: "plugins", short: "플러그인 새 버전을 확인해요", addon: "manage", label: "플러그인", icon: "plugin", group: "more", section: "manage",
    desc: "설치된 플러그인을 모아 보고 새 버전이 있는지 확인해요.",
    card: "플러그인을 모아 보고 업데이트를 확인해요.",
    help: ["‘업데이트 확인’을 누르면 새 버전이 있는지 찾아 줘요.", "많아지면 ··· 에서 카테고리를 붙여 나눠요.", "지원하는 다른 플러그인과 설정을 주고받을 수 있어요."]
  },
  {
    id: "easylore", short: "로어북이 잘못 켜지는 걸 막아요", addon: "easylore", label: "폴더 관리/쉬운 로어북", icon: "book", group: "more", section: "manage",
    desc: "봇을 책, 폴더를 책장처럼 보며 끌어서 정리하고, 로어북 이름 겹침을 토글 하나로 막아요.",
    card: "봇을 책장에 정리하고 로어북 이름 겹침을 막아요.",
    help: ["책(봇)을 끌어 위 책장(폴더)에 놓으면 꽂혀요. ‘자동 정리’로 장르·종류별로 한 번에 나눠요.", "책을 누르면 펼쳐져요. ‘이름 겹침 막기’를 켜면 ‘마리’ 키가 ‘히마리’에 걸리지 않고, 인물 항목에만 적용돼요.", "‘너무 자주 켜지는 항목’에서 ‘덜 켜지게’를 누르면 방금 메시지에 키가 나올 때만 켜져요. 언제든 되돌릴 수 있어요."]
  },
  {
    id: "protlink", menu: "공유 링크 업데이트 (ProtLink+)", short: "공유 링크로 새 파일을 받아요", addon: "protlink", label: "ProtLink+", icon: "link", group: "more", section: "manage",
    desc: "Proton Drive 링크를 캐릭터·모듈·플러그인에 연결해 두고, 새 파일이 올라오면 받아서 업데이트해요.",
    card: "Proton Drive 링크를 항목에 연결해 새 파일을 받아요.",
    help: ["링크를 붙여 넣으면 안의 파일을 확인하고, 어느 캐릭터·모듈·플러그인에 연결할지 물어봐요.", "연결하면 다음부터 새 파일이 올라올 때 알려 주고, 받으면 그 항목의 업데이트(영향 미리보기 → 백업 → 적용)로 넘어가요.", "플러그인은 리스가 목록을 바꾸지 못하게 막혀 있어서 파일로 저장돼요. 시작 확인은 이 화면 설정에서 끌 수 있고, 위젯 홈에도 ProtLink+ 위젯이 있어요."]
  },
  { id: "work-home", label: "개요", icon: "tools", mobileOnly: true, group: "more", section: "work", desc: "AI로 만들기·꾸미기·도구·설정을 모았어요.", card: "작업실 기능을 골라 열어요.", help: ["원하는 작업 기능을 눌러 바로 이동해요."] },
  {
    id: "provider", addon: "provider", label: "프로바이더", icon: "network", group: "more", section: "work", exp: true,
    desc: "리스의 모델 목록에 Dusk를 더해요. 키·모델·용도별 설정을 한곳에서 관리해요.",
    card: "키·모델·용도별 설정을 한곳에서.",
    help: ["연결(키)과 프로필(모델·생각·캐시)을 만들면 리스 모델 목록에 ‘Dusk 자동’이 생겨요.", "키는 이 기기에만 저장돼요. 번역·감정·기억 등 용도마다 다른 프로필을 쓸 수 있어요."]
  },
  {
    id: "look", short: "색·밝기·글자 크기를 바꿔요", label: "플러그인 꾸미기", icon: "palette", group: "more", section: "work", hideWhenExp: true,
    desc: "라이트·다크와 포인트 색, 글자 크기를 골라요. 바로 바뀌어요.",
    card: "밝기·포인트 색·글자 크기를 골라요.",
    help: ["누르면 바로 바뀌고 자동으로 저장돼요.", "‘고급 모드’에서 메뉴 위치·밀도·확대율을 더 바꿔요."]
  },
  {
    id: "stealth", short: "리스를 다른 AI 앱처럼 꾸며요", addon: "stealth", label: "더스크 스텔스", icon: "palette", group: "more", section: "work",
    desc: "리스 채팅을 클로드·GPT 같은 다른 AI 앱처럼 꾸며요.",
    card: "리스를 다른 AI 앱처럼 꾸며요.",
    help: ["모양을 고르고 ‘켜기’를 누르면 리스 설정의 커스텀 CSS·채팅 HTML에 적용돼요.", "끄면 켜기 전 값으로 되돌려요."]
  },
  { id: "aibot", short: "말로 설명하면 봇을 만들어요", addon: "aibuild", label: "AI로 봇 만들기", icon: "sparkle", group: "more", section: "work", desc: "AI 제작 화면으로 새 봇을 만들어요.", card: "AI로 새 봇 만들기", help: ["새 봇을 만든 뒤 AI로 제작 화면을 열어요."] },
  { id: "personabuilder", short: "AI가 내 캐릭터 설정을 써 줘요", addon: "aibuild", label: "AI로 페르소나 만들기", icon: "character", group: "more", section: "work", desc: "양식과 AI를 이용해 페르소나를 만들어요.", card: "AI로 페르소나 만들기", help: ["페르소나 양식을 고르고 AI로 전체 또는 일부 내용을 만들 수 있어요."] },
  {
    id: "tools", short: "프리셋·백업·로어북 기록", label: "도구", icon: "tools", group: "more", section: "work",
    desc: "프리셋·로어북 로그·용량 측정 같은 도구 모음이에요.",
    card: "프리셋·로어북 로그·용량 측정 같은 도구 모음.",
    help: ["줄을 누르면 그 도구가 열려요.", "돌아올 때는 왼쪽 아이콘 줄(폰은 아래 탭)의 작업실이나 홈을 눌러요."]
  },
  {
    id: "settings", label: "설정 (옛 화면)", icon: "sliders", group: "more", section: "work", retired: true,   // 12-20 6단계: 새 설정(settings2)으로 갈아끼움. 기록·업데이트 설정·정리·프롬프트 같은 하위 화면만 이 탭으로 연다
    desc: "화면 모드·테마·업데이트·백업을 한곳에서 바꿔요.",
    card: "화면 모드, 테마, 백업, 업데이트 설정.",
    help: ["‘화면 모드’에서 간단·고급을 골라요.", "바꾸면 바로 적용되고 자동으로 저장돼요.", "색·글자 크기는 [플러그인 꾸미기], 복구는 [기록·되돌리기], 기기 이동은 [백업 만들기], 새 봇 감지는 [업데이트 설정]을 이용하세요.", "세부 설정(이야기 도우미·로어북·정리)은 고급 모드에서 보여요."]
  },
  {
    id: "dev", label: "개발", icon: "code", group: "more", section: "work", dev: true,
    desc: "프로젝트 점검과 릴리즈를 돕는 개발자용 도구예요.",
    card: "프로젝트 점검과 릴리즈 도구 (개발자 모드).",
    help: ["설정 → 개발자 모드를 켠 사람에게만 보여요."]
  },
  {
    id: "settings2", short: "모든 설정을 찾아서 바꿔요", label: "설정", icon: "cog", group: "more", section: "work",
    desc: "이야기 연출·채팅·화면 같은 설정을 묶음별로 보고 바로 찾아 바꿔요.",
    card: "설정을 묶음별로 보고 찾아 바꿔요.",
    keys: "설정 찾기 즐겨찾기 꽂기 핀 화면 모드 둘러보기 시작 안내 애드온",
    help: ["위 찾기 칸에 설정 이름을 적거나, 묶음을 눌러 들어가요.", "줄 오른쪽 📌를 누르면 홈 ‘즐겨찾기’에 꽂혀서 홈에서 바로 바꿔요.", "장기 기억 설정은 여기와 장기 기억 → 설정에 같이 있어요(같은 값)."]
  },
  {
    id: "home1", label: "옛 홈", icon: "home", group: "more", section: "work", dev: true,
    desc: "UI 리뉴얼 전 옛 홈 화면(개발자 모드). 홈은 새 홈으로 바뀌었어요.",
    card: "옛 홈 비교해 보기 (개발자 모드).",
    help: ["12-20부터 홈은 새 홈(위젯 격자·꺼내는 판)이에요. 옛 홈은 비교용으로만 남겨 뒀어요(HandOff/ui-elements/home.md)."]
  }
];
export var BASE_IDS = TABS.filter((t) => t.group === "base").map((t) => t.id);
export var SECTION_NAMES = { memory: "기억", manage: "관리", work: "작업실" };
export var SECTION_IDS = ["memory", "manage", "work"];
export var MORE_IDS = TABS.filter((t) => t.group === "more").map((t) => t.id);
export var SUBNAMES = {
  settings: { prompts: "기억·인물 위키 프롬프트", theme: "플러그인 꾸미기", updset: "업데이트 설정", cleanup: "설정 정리", history: "기록 · 되돌리기" },
  tools: { presets: "프리셋", chattheme: "채팅 테마 빌더", themebuilder: "테마 빌더", themestudio: "테마 스튜디오", lorelog: "로어북 로그", inspector: "모듈 파일 들여다보기", sizemeter: "용량 측정", history: "기록 · 되돌리기" },
  dev: { patchmaker: "패치 만들기" },
  plugins: { interop: "연동 설정" }
};
export var subLabel = (tab, sub) => sub ? SUBNAMES[tab]?.[sub] ?? null : null;
// 검색창이 있는 탭과 안내 문구
export var SEARCH = {
  home: "기능 찾기 (예: 생리, 호감, 테마, API)",
  modules: "모듈 이름, 로어북 키워드 검색",
  plugins: "플러그인 이름, 카테고리 검색",
  characters: "캐릭터 이름, 제작자 검색"
};

// Build trigger: UI relocation changes are already integrated in the v1.9.0 development branch.

// Build trigger: restore the requested v1.8.0 bundle version.

// 실험 기능(설정 → 실험 기능)에 따라 숨기는 탭: exp는 켜야 보이고, hideWhenExp는 켜면 다른 곳(도구)으로 옮겨진다.
// 애드온 탭(addon: "<서비스 이름>"): 그 애드온이 켜져 있을 때만 보인다. app.js가 setAddonCheck로 ctx.ext를 잇는다.
let addonOn = () => false;
export const setAddonCheck = (fn) => { addonOn = fn; };
export const tabHidden = (t, ui) => !!t.retired || (!!t.exp && !ui?.experimental) || (!!t.hideWhenExp && !!ui?.experimental) || (!!t.addon && !addonOn(t.addon));

// 받기만 하면 쓸 수 있는 탭: 애드온이 없거나 꺼져서 숨은 것(개발 중단·실험 기능은 빼고). 메뉴·찾기·홈이 '받기'로 보여 준다(12-22, ui/opentab.js가 받고 연다)
export const tabMissing = (t, ui) => !!t.addon && !t.retired && !t.exp && !t.mobileOnly && !t.dev && !(t.hideWhenExp && ui?.experimental) && !addonOn(t.addon);
