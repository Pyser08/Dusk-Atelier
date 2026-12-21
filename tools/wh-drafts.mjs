// 12-21 위젯 홈 새 디자인 시안 3개(미리보기 전용 — 제품 코드에는 아직 안 들어감). 그대가 고르면 src/widgethome에 옮긴다.
//   A 밝은 홈: Dusk 메인 홈과 같은 결(연회색 바탕 + 흰 카드 24px + 포인트 한 색)
//   B 포근한 노트: 크림색 종이 + 명조 인사말 + 점선 구분, 다이어리 느낌
//   C 밤하늘: 아주 어두운 바탕에 은은한 빛 + 반투명 카드
const rise = (s) => `${s} .layout-grid .card{animation:wh-rise .45s cubic-bezier(.2,.8,.2,1) both}${Array.from({ length: 14 }, (_, i) => `${s} .layout-grid .card:nth-child(${i + 1}){animation-delay:${60 + i * 45}ms}`).join("")}`;
const tint = (s) => `${s} .clock-face{background:var(--soft);border-color:var(--line);box-shadow:inset 0 0 0 5px var(--surface),inset 0 0 0 6px var(--line),0 6px 18px -10px #0000004d}${s} .clock-face .hour-hand,${s} .hour-hand{background:var(--ink)}${s} .clock-face .minute-hand,${s} .minute-hand{background:var(--accent)}${s} .clock-face .second-hand,${s} .second-hand{background:var(--muted)}${s} .clock-face,${s} .clock-face *{color:var(--ink)}${s} .clock-pin{background:var(--accent);box-shadow:0 0 0 2px var(--surface)}${s} .music-disc{background:color-mix(in srgb,var(--accent) 16%,var(--surface));color:var(--accent)}${s} .music-controls .music-play{background:var(--accent);color:var(--surface)}${s} .photo-select{background:color-mix(in srgb,var(--surface) 85%,transparent);color:var(--ink);border-color:var(--line)}${s} .layout-grid .card.photo-card,${s} .photo-card{border-color:var(--line)!important}${s} .avatar{background:color-mix(in srgb,var(--accent) 14%,var(--surface));color:var(--accent)}`;
const A = '.page[data-surface="d-light"]', B = '.page[data-surface="d-note"]', C = '.page[data-surface="d-night"]';
export const DRAFT_CSS = `
${A},${A} *{--bg:#f3f3f5!important;--surface:#ffffff!important;--soft:#f4f4f6!important;--button:#f1f1f4!important;--line:#e4e4e9!important;--ink:#18181b!important;--muted:#71717a!important;--accent:#e5552e!important}
${A}{color:var(--ink);color-scheme:light;background:#f3f3f5}
${A} .backdrop{background:#f3f3f5}
${A} .layout-grid .card{background:#fff;border:1px solid #ececf0;border-radius:24px;box-shadow:0 1px 2px #0000000a,0 12px 30px -20px #0000002e;transition:transform .35s cubic-bezier(.34,1.56,.64,1),box-shadow .25s}
${A} .layout-grid .card:hover{transform:translateY(-3px);box-shadow:0 2px 4px #0000000d,0 20px 38px -22px #00000040}
${A} .card-head h2{font-weight:800;letter-spacing:-.02em}
${A} .card-head h2 svg{width:28px;height:28px;padding:6px;border-radius:10px;background:#fdebe5;color:#e5552e}
${A} .greeting{text-align:left}${A} .greeting-heading{justify-content:flex-start}
${A} .greeting-title{font-weight:800;letter-spacing:-.03em}
${A} .brand-mark{border-radius:14px;background:#e5552e;color:#fff}
${A} .pill,${A} .top-actions button{border-radius:999px;background:#fff;border-color:#e4e4e9}
${A} .top-actions button:hover{border-color:#e5552e;color:#e5552e}
${A} .primary{border-radius:999px;background:#e5552e;border-color:#e5552e;color:#fff}
${A} .wh-intro{background:#fff;border-color:#f5cfc2}
${rise(A)}${tint(A)}
${B},${B} *{--bg:#f5efe4!important;--surface:#fffcf6!important;--soft:#f3ecdf!important;--button:#efe7d8!important;--line:#e2d6c1!important;--ink:#3b3127!important;--muted:#8a7a66!important;--accent:#b5603c!important}
${B}{color:var(--ink);color-scheme:light;background:#f5efe4}
${B} .backdrop{background:radial-gradient(ellipse at 0 0,#fbe7d2,transparent 50%),#f5efe4}
${B} .layout-grid .card{background:#fffcf6;border:1px solid #e6dcc9;border-radius:18px;box-shadow:0 1px 0 #fff inset,0 6px 18px -12px #6b4a2a40;transition:transform .35s cubic-bezier(.34,1.56,.64,1),box-shadow .25s}
${B} .layout-grid .card:hover{transform:translateY(-2px) rotate(-.2deg);box-shadow:0 10px 24px -14px #6b4a2a59}
${B} .card-head{border-bottom:1px dashed #e2d6c1;padding-bottom:8px;margin-bottom:10px}
${B} .card-head h2{font-weight:700}
${B} .card-head h2 svg{color:#b5603c}
${B} .greeting-title{font-family:"Noto Serif KR","Nanum Myeongjo",Georgia,serif;font-weight:700;letter-spacing:-.01em}
${B} .greeting-subtitle{font-style:italic}
${B} .brand-mark{border-radius:50%;background:#b5603c;color:#fffcf6}
${B} .pill,${B} .top-actions button{border-radius:10px;background:#fffcf6;border-color:#e2d6c1}
${B} .top-actions button:hover{border-color:#b5603c}
${B} .primary{border-radius:10px;background:#b5603c;border-color:#b5603c;color:#fffcf6}
${B} .wh-intro{background:#fffcf6;border:1px dashed #d9b99f}
${rise(B)}${tint(B)}
${C},${C} *{--bg:#0b0b10!important;--surface:#15151c!important;--soft:#1c1c25!important;--button:#22222d!important;--line:#2a2a36!important;--ink:#eeeef3!important;--muted:#8d8da0!important;--accent:#a78bfa!important}
${C}{color:var(--ink);background:#0b0b10}
${C} .backdrop{background:radial-gradient(ellipse 70% 45% at 50% -5%,#a78bfa2e,transparent 70%),radial-gradient(ellipse 40% 30% at 100% 100%,#38bdf81a,transparent 70%),#0b0b10}
${C} .layout-grid .card{background:#ffffff08;border:1px solid #ffffff14;border-radius:22px;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:0 1px 0 #ffffff12 inset;transition:transform .35s cubic-bezier(.34,1.56,.64,1),border-color .25s,box-shadow .25s}
${C} .layout-grid .card:hover{transform:translateY(-3px);border-color:#a78bfa55;box-shadow:0 1px 0 #ffffff12 inset,0 0 0 1px #a78bfa22,0 18px 40px -20px #a78bfa55}
${C} .card-head h2{font-weight:700}
${C} .card-head h2 svg{color:#a78bfa}
${C} .greeting-title{font-weight:800;letter-spacing:-.03em;background:linear-gradient(90deg,#fff,#c4b5fd);-webkit-background-clip:text;background-clip:text;color:transparent}
${C} .brand-mark{border-radius:14px;background:linear-gradient(135deg,#a78bfa,#38bdf8);color:#0b0b10}
${C} .pill,${C} .top-actions button{border-radius:999px;background:#ffffff08;border-color:#ffffff1a}
${C} .top-actions button:hover{border-color:#a78bfa}
${C} .primary{border-radius:999px;background:#a78bfa;border-color:#a78bfa;color:#0b0b10}
${C} .wh-intro{background:#ffffff08;border-color:#a78bfa40}
${rise(C)}${tint(C)}
@media (prefers-reduced-motion:reduce){${A} .layout-grid .card,${B} .layout-grid .card,${C} .layout-grid .card{animation:none}}
`;
