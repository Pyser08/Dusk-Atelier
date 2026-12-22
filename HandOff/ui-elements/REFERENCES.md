# 쓸 수 있는 동작·형태 목록 (12-18)

사용자(12-18): "레퍼런스에 있는 동작들이나 형태를 적극적으로 사용." 새 UI는 React 19 + Radix + Tailwind v4 + Motion이라 아래 소스를 거의 그대로 옮겨 쓸 수 있다.
옮길 때 규칙: 색은 무채색 + 포인트 하나(`ui-kit/tokens.css`), 움직임은 `ui-kit/motion.js` 값(POP 곡선·통통), 기기 '동작 줄이기'면 멈춤, 라이선스 표시는 `ui-kit/THIRD_PARTY.md`.
✅ = 이미 `ui-kit`에 옮김.

## Magic UI — 효과·움직임 (`magicuidesign_magicui/apps/www/registry/magicui/*.tsx`, MIT)
| 부품 | 모양 | Dusk에서 쓸 자리(제안) |
|---|---|---|
| magic-card ✅ | 마우스 따라 빛나는 카드 | 카드 전반 |
| border-beam ✅ | 테두리 따라 도는 빛 | 장기 기억 작동 중 |
| shimmer-button ✅ | 빛이 도는 버튼 | 첫 시작·중요 버튼 |
| number-ticker ✅ | 숫자 굴러가기 | 홈 숫자 |
| animated-list ✅ | 위로 쌓이며 들어오는 목록 | 최근 기록·알림 |
| blur-fade | 흐림에서 또렷이 | 화면 등장(차례 등장 대신·같이) |
| shine-border | 테두리 빛 흐름 | 고른 카드·켜진 묶음 |
| animated-beam | 두 점 사이 흐르는 빛줄 | 관계도 연결·데이터 흐름(기억→요청) |
| orbiting-circles | 가운데를 도는 아이콘 | 인물 위키 머리(인물 주위 관계) |
| dock | 맥 독처럼 커지는 아이콘 줄 | 아래 탭 막대·바로가기 |
| bento-grid | 크기 다른 칸 격자 | 홈 위젯 격자(5차) |
| marquee | 끝없이 흐르는 줄 | 공지·추천 카드 |
| animated-circular-progress-bar | 원형 진행 | 캐시 적중률·분석 진행 |
| confetti · cool-mode | 터지는 조각 | 캐시 100%·완료 순간 |
| ripple · ripple-button · pulsating-button | 물결·맥박 | 작동 중 상태·녹음/분석 버튼 |
| sparkles-text · aurora-text · animated-gradient-text · animated-shiny-text | 글자 효과 | 제목 한 곳만(포인트) |
| text-animate · typing-animation · hyper-text · word-rotate · morphing-text | 글자 등장 | AI가 쓰는 중·안내 문구 |
| progressive-blur | 끝이 흐려지는 스크롤 | 긴 목록 위·아래 |
| scroll-progress | 읽은 만큼 막대 | 긴 위키·변경 기록 |
| lens · glare-hover | 확대경·반사광 | 인물 사진·카드 이미지 |
| avatar-circles | 겹친 동그란 얼굴 | 등장인물 묶음 |
| file-tree | 접히는 파일 나무 | 모듈·로어북 구조 |
| terminal · code-comparison | 터미널·코드 비교 | 개발자·패치 화면 |
| dot/grid/hexagon/striped/retro-grid/flickering-grid/interactive-grid-pattern · noise-texture · light-rays · meteors · particles · warp-background · dither | 바탕 무늬 | 빈 화면·첫 화면 바탕(아주 옅게) |
| globe · icon-cloud · dotted-map | 지구본·아이콘 구름 | (쓸 곳 적음) |
| interactive-hover-button · rainbow-button · shiny-button · animated-subscribe-button | 버튼 효과 | 상태가 바뀌는 버튼(저장됨 ✓) |
| neon-gradient-card · backlight | 빛나는 카드 | 추천·새 기능 카드 |
| text-reveal · scroll-based-velocity · kinetic-text · text-3d-flip · spinning-text · comic-text · line-shadow-text · video-text · highlighter | 글자 연출 | 둘러보기·변경 기록 |
| smooth-cursor · pointer | 커서 | 안 씀(리스 화면과 부딪힘) |
| iphone · android · safari · hero-video-dialog · tweet-card | 기기 틀 | 안내 화면 그림 |

## shadcn/ui — 형태 (`shadcn-ui_ui/apps/v4/registry/new-york-v4/`, MIT)
- 부품(ui/): accordion, alert(-dialog), avatar, badge, breadcrumb, button(-group), calendar, card, carousel, chart, checkbox, collapsible, combobox, command(명령 팔레트), context-menu, dialog, drawer, dropdown-menu, empty, field, form, hover-card, input(-group·otp), item, kbd, menubar, navigation-menu, pagination, popover, progress, radio-group, resizable, scroll-area, select, separator, sheet, sidebar, skeleton, slider, sonner, spinner, switch, table, tabs, textarea, toggle(-group), tooltip
  - ✅ 옮김: button, card, dialog(시트 겸), select, slider, switch, tabs, tooltip, skeleton·empty(Card 안), sonner
  - 바로 쓸 만함: **command**(기능 찾기), **sheet**(오른쪽 반 패널), **resizable**(지도+패널), **drawer**(폰 아래 시트), **context-menu**(인물·카드 길게 누르기), **carousel**, **accordion**(설정 묶음), **chart**(사용량·캐시), **sidebar**(옆 메뉴), **hover-card**(인물 이름 위 미리보기), **toggle-group**, **kbd**
- 묶음(blocks/): dashboard-01, sidebar-01~16, login·signup — sidebar 묶음은 옆 메뉴 개편 때 참고

## Motion — 움직임 (`motiondivision_motion/dev/react/src/examples`, MIT, 예제 156개)
- 목록 들고 나기: AnimatePresence-*(알림 쌓기·갤러리·바꿔치기)
- 자리 옮김: Animation-layout-*, Shared-layout-*(카드 → 펼친 화면 이어지기, 목록 → 상세, 탭 밑줄 ✅)
- 끌기: Drag-*, Drag-to-reorder, Reorder-grid(홈 위젯 순서·크기 = 5차)
- 누르기·올리기: Events-whileTap/whileHover(지금은 motion.js bindPress가 대신)
- SVG 선 그리기: SVG-path(관계도 선 그려지기)
- 사진 확대: Pinch-photo, Shared-layout-lightbox(인물 사진)

## Radix · Floating UI · Sonner · Lucide
- Radix primitives: 접근성(포커스 가두기·Esc·화살표 키) — 모든 팝업의 바탕 ✅
- Floating UI: 팝업 자리 잡기(Radix 안에 들어 있음)
- Sonner ✅: 알림(쌓이고 밀림)
- Lucide ✅: 아이콘(필요한 것만 import)

## 지침(코드 아님)
- emilkowalski_skills · pbakaus_impeccable · Leonxlnx_taste-skill · ui-ux-pro-max: 점검·다듬기용. 스킬로 설치됨(`~/.claude/skills`). **사용자 결정이 우선**(예: 등장 차례·통통 튀는 움직임은 사용자 취향으로 씀)
- playwright: 화면 시험(`tools/ui-kit-shots.mjs`)
- tailwindcss: 지금 v4 씀 · storybook: 안 씀(부품 보기 화면으로 대신) · penpot: 안 씀
