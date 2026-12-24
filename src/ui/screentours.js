// 화면별 둘러보기 (v1.8.1): ? 버튼과 각 화면의 '둘러보기' 버튼이 같은 하이라이트 방식(처음 둘러보기)으로 지금 화면을 짚어 준다.
// 목표가 지금 화면에 없으면(예: 모바일에서 안 보이는 칸) 그 단계는 건너뛰고, 정의가 없는 화면은 설명+팁을 한 장으로 보여 준다.
import { TABS } from "./tabs.js";
import { runTour } from "./tour.js";

const st = (icon, title, text, ...target) => ({ icon, title, text, target });

// 키: 탭 id · `탭:하위` · `memory:페이지`. 첫 안내(화면 설명)는 자동으로 앞에 붙는다.
export const SCREEN_TOURS = {
  home: [
    st("brain", "지금 상태", "지금 열린 채팅의 장기 기억 상태예요. 켜져 있는지, 기록이 쌓이고 있는지 보여 줘요.", "#rb-home-status", ".rb-hstats"),
    st("search", "찾기", "하고 싶은 일이나 설정 이름을 적으면 그 화면·설정으로 바로 데려다줘요. PC는 왼쪽 아이콘 줄, 폰은 아래 가운데 둥근 단추예요. 키보드에서는 / 를 눌러도 돼요.", ".rb-crail-btn[data-key=find]"),
    st("upload", "바로가기", "하고 싶은 일을 골라요. 옆으로 밀어 넘기고 가운데 카드를 누르면 열려요. ‘가져오기’는 봇·모듈 파일을 불러오고, 기억·관리·작업실은 기능을 모아 둔 곳이에요.", "[data-w=sc]", ".rb-hw[data-w=imp]", ".rb-hw[data-w=mem]"),
    st("list", "이 채팅 숫자", "저장된 기억·이번에 넣은 기억·인물 수·안 풀린 이야기(약속·복선·의문) 수예요. 숫자를 누르면 그 화면으로 가요. 많다고 문제가 있는 건 아니에요.", "[data-w=nums]"),
    st("history", "최근 기록", "최근에 쌓인 인물 기록이에요. 누가 무엇을 했는지 한눈에 볼 수 있어요.", "[data-w=rec]", ".rb-hrecent"),
    st("sliders", "오른쪽 사이드바 (빠른 판)", "즐겨찾기·빠른 설정·애드온·캐시·PDF를 모아 둔 판이에요. PC는 오른쪽 가장자리 손잡이나 위 버튼, 폰은 아래 손잡이를 누르거나 끌어요.", "#rb-home-panel", "#rb-home-pull"),
    st("sliders", "홈 꾸미기", "위젯을 끌어 옮기고(폰은 위 손잡이) 모서리로 크기를 바꿔요. 안 쓰는 위젯은 숨기고, ‘기본 배치로’로 되돌릴 수 있어요. 키보드는 화살표·Shift+화살표·Delete.", "#rb-home-edit"),
    st("help", "처음 둘러보기", "전체 안내를 다시 보고 싶으면 여기를 눌러요. 설정에서도 볼 수 있어요.", "#rb-home-tour"),
    st("help", "? 버튼", "어느 화면에서든 이 ? 버튼을 누르면 그 화면을 이렇게 하나씩 짚어 드려요.", "#rb-help-btn"),
  ],
  // 2.5.0: 새 기억 화면(React·그림자 뿌리 — tour.js가 안까지 찾는다)에 맞춤. 안쪽 화면은 memory:home:<설정|도구|이야기>
  "memory:home": [
    st("brain", "이 채팅", "이 채팅에서 기억을 켜고 끄는 곳이에요. 켜 두면 AI 응답마다 인물의 상태와 있었던 일이 쌓여요. 처음엔 이것만 켜 두면 돼요.", '[data-tour="mem-chat"]'),
    st("sparkle", "지난 대화 분석", "켜기 전에 나눈 대화는 이 단추로 정리해요. 누르면 지난 대화를 읽어 기억으로 만들어요. AI 호출이 들어요.", "#rb-mem-analyze, #rb-mem-analyze-all"),
    st("list", "위키·이야기·도구·설정", "위키는 인물마다 성격·마음·관계·목표를 문서로 보고, 이야기는 쌓인 기록과 숫자, 도구는 세계·상황·시간선과 관리 도구, 설정은 장기설정·고급 설정이에요.", 'nav[aria-label="장기 기억 바로가기"]'),
    st("character", "등장인물", "이 채팅에 나온 인물이에요. 카드를 누르면 그 인물의 위키가 열리고, ‘관계도’로 인물 사이를 한눈에 봐요.", 'section[aria-label="등장인물"]'),
    st("history", "이야기 조각", "방금 쌓인 기록이에요. ‘모두 보기’를 누르면 이야기와 기록 화면이 열려요.", '[aria-label="이야기 조각"]'),
  ],
  "memory:home:settings": [
    st("book", "장기설정", "맨 위 ‘인물 위키 · NSFW 설정’에서 무엇을 얼마나 자세히 기억할지, 성인 항목과 수위를 정해요. 그 아래는 장기 기억에만 있는 창이에요.", 'section[aria-label="장기설정"]'),
    st("sliders", "고급 설정", "인물 위키 고급·NSFW 고급·기록과 기억 넣기 세부, 그 아래 자세한 설정이에요. 처음엔 안 만져도 돼요. 같은 값이 설정 화면에도 있어요.", 'section[aria-label="고급 설정"]'),
  ],
  "memory:home:tools": [
    st("globe", "둘러보기", "세계·상황·시간선·인물 관계도·나에 대한 기억을 열어요. 흐리게 보이는 칸은 설정에서 켜면 모여요.", 'section[aria-label="둘러보기"]'),
    st("tools", "도구", "기록 정리·되돌리기·내보내기 같은 관리 도구예요.", 'section[aria-label="도구"]'),
  ],
  "memory:home:story": [
    st("history", "숫자", "인물 수·쌓인 기록·이번에 넣은 기억·아직 처리 못 한 것을 한눈에 봐요.", '[aria-label="숫자"]'),
    st("list", "최근 기록", "응답마다 쌓인 기록이에요. 인물들이 노리는 것과 그동안 뒤에서 있었던 일도 여기 모여요.", '[aria-label="최근 기록"]'),
  ],
  "memory:detail": [
    st("list", "위키 구역", "인물·세계·상황·시간선·뒤에서·안 풀린 이야기를 오가요. 숫자는 쌓인 항목 수예요.", 'nav[aria-label="위키 구역"]'),
    st("character", "인물 고르기", "볼 인물을 골라요. 이름으로 찾거나 중요 인물만 볼 수 있어요.", 'section[aria-label="인물 고르기"]'),
    st("book", "표지", "인물의 얼굴·호칭·말투·관계 수와 지금 상태 숫자예요. 초상을 눌러 그림을 바꿀 수 있어요.", '[data-tour="wk-cover"]'),
    st("list", "문서 탭", "기본·마음·관계·목표·기억·성인 갈래로 나눈 문서예요. 탭마다 ‘이 탭에서’ 목차로 칸을 바로 찾아가요.", '[role="tablist"][aria-label="인물 문서"]', 'nav[aria-label="탭 목차"]'),
    st("edit", "편집", "‘편집’을 켜면 칸마다 고치기·추가·지우기 단추가 나와요. 다 고치면 ‘편집 끝내기’를 눌러요.", '[data-tour="wk-edit"]'),
  ],
  "memory:pot": [
    st("book", "인물 위키", "무엇을 얼마나 자세히 기억할지 정해요. 처음엔 기본값으로 둬도 충분해요.", "#rb-pot-h-wiki"),
    st("shield", "NSFW", "성인 항목을 쓸지, 수위를 어디까지 둘지 정해요. 성인용이고 AI 호출이 늘 수 있어요.", "#rb-pot-h-nsfw"),
  ],
  "memory:erosync": [
    st("sparkle", "NSFW 고급", "인물마다 성인 항목의 출발값을 만들고, 매 턴 계산·결과 검토·프롬프트·데이터를 다뤄요. 처음엔 안 만져도 돼요.", "#rb-erosync-analyze", "#rb-erosync"),
  ],
  relmap: [
    st("network", "관계도", "가운데가 나예요. 가까울수록 호감이 높고, 위에 있을수록 지금 중요한 인물이에요. 끌어서 돌리고, 두 손가락으로 확대해요.", ".rb-rm-stage"),
    st("sliders", "보기 바꾸기", "평면·입체, 약한 관계 숨기기, 소속별 보기를 골라요.", ".rb-rm-ctrls"),
    st("help", "읽는 법", "선 색·굵기가 무엇을 뜻하는지 여기서 볼 수 있어요.", ".rb-rm-help"),
    st("character", "인물 요약", "인물이나 선을 누르면 여기에 위키 요약이 나와요. 두 번 누르면 인물 위키로 가요.", ".rb-rm-panel"),
  ],
  protlink: [
    st("link", "링크 추가", "Proton Drive 공유 링크를 붙여 넣고, 어느 캐릭터·모듈·플러그인에 연결할지 골라요.", "#rb-protlink-head"),
    st("refresh", "새 파일 알림", "연결해 둔 링크에 새 파일이 올라오면 알려 주고, ‘받아서 업데이트’로 바로 넘겨요.", "#rb-protlink-body"),
    st("sliders", "확인 설정", "리스를 켤 때 자동으로 확인할지 정해요.", "#rb-pl-settings"),
  ],
  plugins: [
    st("plugin", "플러그인 목록", "설치한 플러그인을 묶음별로 보고 켜고 꺼요.", ".rb-plugins-body"),
    st("tools", "도구", "프리셋·백업·중복 정리 같은 도구는 여기 있어요.", ".rb-plug-tools"),
  ],
  cocoa: [
    st("sliders", "코코아 기능 켜기", "스킬 지침을 AI 호출에 붙일지 정해요. 꺼져 있으면 아무것도 붙지 않아요. 별도 AI 호출은 만들지 않아요.", '[data-tour="sk-toggle"]'),
    st("list", "사용할 스킬", "쓸 스킬 세트를 골라요. 고급 모드에서는 정리 노트·기록하기·기억 분석 중 어디에 붙일지도 정할 수 있어요.", '[data-tour="sk-stages"]'),
    st("upload", "스킬 세트", "코코아전트용 스킬 ZIP·JSON을 가져오고, 안의 파일을 고치고, 주입 미리보기로 확인해요.", '[data-tour="sk-lib"]'),
    st("refresh", "코코아전트에서 옮겨오기", "코코아전트를 쓰셨다면 ‘찾아보기’로 스킬과 설정을 그대로 옮겨 와요. 원본은 바뀌지 않아요.", '[data-tour="sk-cocoa"]'),
    st("tools", "웹 도구", "모델이 필요할 때 검색·페이지 읽기를 요청하게 해요. 기본은 꺼짐이고, 쓰면 AI 호출이 늘 수 있어요.", '[data-tour="sk-web"]'),
    st("history", "최근 호출 기록", "스킬 글이 실제로 붙었는지, 웹 도구가 쓰였는지 확인해요.", '[data-tour="sk-calls"]'),
  ],
  characters: [
    st("character", "개수", "정리된 캐릭터와 폴더의 개수예요.", ".rb-stats"),
    st("search", "검색", "이름이나 제작자로 캐릭터를 찾아요. 키보드 / 키로 바로 검색창이 열려요.", ".rb-search"),
    st("list", "캐릭터 목록", "폴더를 만들어 묶고, 줄을 끌어 옮겨요. 캐릭터를 누르면 에셋·로어북 편집 메뉴가 열려요.", ".rb-list"),
    st("check", "여러 개 고르기", "‘선택’을 누르면 여러 캐릭터를 한꺼번에 옮기거나 정리할 수 있어요.", "#rb-pick-toggle"),
  ],
  modules: [
    st("module", "개수", "가진 모듈과 안에 든 로어북·정규식·트리거·에셋의 개수예요.", ".rb-stats"),
    st("search", "검색", "모듈 이름이나 로어북 키워드로 찾아요.", ".rb-search"),
    st("list", "모듈 목록", "줄을 끌어 순서를 바꾸고, 오른쪽 스위치로 켜고 꺼요. 줄을 누르면 자세한 내용과 편집 버튼이 나와요.", ".rb-list"),
    st("check", "여러 개 고르기", "‘선택’을 누르면 여러 모듈을 한꺼번에 켜고 끄거나 연결할 수 있어요.", "#rb-pick-toggle"),
  ],
  cards: [
    st("character", "카드를 만들 봇", "먼저 카드를 만들 봇을 골라요. 그 봇에서 쌓은 기억이 카드의 재료가 돼요.", ".rb-cards2-pick"),
    st("sparkle", "카드 만들기", "봇을 고르면 이미 만든 카드가 보여요. ‘새 카드·새 봇 만들기’에서 인물과 범위를 고르고, 마음에 들면 새 봇으로 이어 가요.", ".rb-cards2 .rb-mem-root"),
  ],
  tools: [
    st("tools", "도구 모음", "자주 쓰는 도구와 확인·복구 도구로 나눠 두었어요. 줄을 누르면 그 도구가 열려요.", ".rb-toolgrp"),
    st("sparkle", "도움 주신 분들", "Dusk Atelier의 바탕이 된 기능들이에요.", ".rb-credits"),
  ],
  settings2: [
    st("search", "설정 찾기", "설정 이름을 적으면 그 줄로 바로 데려다줘요(예: 캐시, 위키, 테마).", "#rb-set2-find"),
    st("list", "묶음", "이야기 연출·채팅에 보이는 것·캐시·AI 모델·장기 기억·애드온·화면 같은 묶음으로 나눠 두었어요. 눌러서 들어가요.", 'nav[aria-label="설정 묶음"]'),
    st("sparkle", "📌 홈에 꽂기", "줄 오른쪽 📌를 누르면 홈 ‘즐겨찾기’에 꽂혀서 홈에서 바로 바꿀 수 있어요.", 'button[data-pin]'),
    st("help", "처음 둘러보기", "‘화면·앱’ 묶음의 도움말에서 이 둘러보기와 시작 안내를 다시 볼 수 있어요.", 'nav[aria-label="설정 묶음"]'),
  ],
};

// 기억 탭 안쪽 화면의 첫 장(탭 설명 대신)
const INTRO = {
  "memory:home:settings": ["sliders", "장기 기억 설정, 이렇게 써요", "위는 장기설정, 아래는 고급 설정이에요. 바꾸면 바로 저장돼요."],
  "memory:home:tools": ["tools", "장기 기억 도구, 이렇게 써요", "쌓인 기억을 갈래별로 둘러보고, 정리·되돌리기 같은 도구를 써요."],
  "memory:home:story": ["history", "이야기와 기록, 이렇게 써요", "이 채팅에 쌓인 기록과 숫자를 모아 봐요."],
  "memory:detail": ["book", "위키, 이렇게 써요", "이 채팅에 쌓인 인물·세계·상황·시간선을 문서로 봐요."],
  "memory:pot": ["book", "인물 위키 · NSFW 설정, 이렇게 써요", "인물 위키와 NSFW를 한 장에서 정해요. 자세한 것은 장기 기억 설정의 고급 설정에 있어요."],
  "memory:erosync": ["shield", "NSFW 고급, 이렇게 써요", "성인 항목의 계산과 데이터를 다루는 고급 화면이에요."],
};
export function screenTourKey(ctx) {
  const tab = ctx.state?.tab ?? "home", sub = ctx.state?.sub;
  if (tab === "memory") {
    const pg = ctx.state?.mem?.page || "home", inner = ctx.state?.mem?.inner;
    return pg === "home" && inner && SCREEN_TOURS[`memory:home:${inner}`] ? `memory:home:${inner}` : `memory:${pg}`;
  }
  return sub && SCREEN_TOURS[`${tab}:${sub}`] ? `${tab}:${sub}` : tab;
}
export function screenTourSteps(ctx) {
  const tab = ctx.state?.tab ?? "home", t = TABS.find((x) => x.id === tab) ?? TABS[0], defs = SCREEN_TOURS[screenTourKey(ctx)];
  const key = screenTourKey(ctx), sub = INTRO[key];
  const intro = sub ? { icon: sub[0], title: sub[1], text: sub[2] } : { icon: t.icon, title: `${t.label}, 이렇게 써요`, text: t.desc };
  if (defs) return [intro, ...defs];
  // 정의가 없는 화면: 설명과 팁을 한 장에
  return [{ ...intro, text: [t.desc, ...(t.help ?? []).map((x) => `· ${x}`)].join("\n") }];
}
export function runScreenTour(ctx) {
  const t = TABS.find((x) => x.id === (ctx.state?.tab ?? "home")) ?? TABS[0];
  return runTour(ctx, screenTourSteps(ctx), { label: `${t.label} 설명`, doneLabel: "알겠어요", skipMissing: true });
}
