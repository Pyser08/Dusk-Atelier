// 12-21 위젯 홈 새 디자인 시안(미리보기 전용 — 제품 코드에는 아직 안 들어감). 그대가 고르면 src/widgethome에 옮긴다.
//   2차(사용자 '디자인 자체를 좀 바꾸고'): 색만이 아니라 화면 짜임부터 다르게.
//   D 옆 패널: 왼쪽에 이름·인사·단추(세로)를 고정한 패널, 오른쪽에 위젯 — 메인 홈의 사이드바 결
//   E 인사 배너: 맨 위를 큰 배너 한 장(인사말 크게·단추는 배너 안 알약), 위젯은 그림자만 있는 칸 + 작은 머리말
//   F 폰 홈: 이름·인사를 크게 가운데, 단추는 아래 떠 있는 독, 위젯은 둥근 사각 타일(머리에 색 띠) — 휴대폰 홈 화면 결
const rise = (s) => `${s} .layout-grid .card,${s} .layout-grid .music-slot{animation:wh-rise .45s cubic-bezier(.2,.8,.2,1) both}${Array.from({ length: 14 }, (_, i) => `${s} .layout-grid > :nth-child(${i + 1}){animation-delay:${80 + i * 45}ms}`).join("")}`;
// 색 묶음: 카드마다 리스 테마 색이 인라인으로 들어오므로 시안에서는 !important로 맞춘다(옮길 때 '테마 색 따르기'를 따로 정함)
const pal = (s, v) => `${s},${s} *{${Object.entries(v).map(([k, x]) => `--${k}:${x}!important`).join(";")}}${s}{color:var(--ink)}`;
const tint = (s) => `${s} .clock-face{background:var(--soft);border-color:var(--line);box-shadow:inset 0 0 0 5px var(--surface),inset 0 0 0 6px var(--line),0 6px 18px -10px #0000004d}${s} .clock-face .hour-hand,${s} .hour-hand{background:var(--ink)}${s} .clock-face .minute-hand,${s} .minute-hand{background:var(--accent)}${s} .clock-face .second-hand,${s} .second-hand{background:var(--muted)}${s} .clock-face,${s} .clock-face *{color:var(--ink)}${s} .clock-pin{background:var(--accent);box-shadow:0 0 0 2px var(--surface)}${s} .music-disc{background:color-mix(in srgb,var(--accent) 16%,var(--surface));color:var(--accent)}${s} .music-controls .music-play{background:var(--accent);color:var(--surface)}${s} .photo-select{background:color-mix(in srgb,var(--surface) 85%,transparent);color:var(--ink);border-color:var(--line)}${s} .layout-grid .card.photo-card,${s} .photo-card{border-color:var(--line)!important}${s} .avatar{background:color-mix(in srgb,var(--accent) 14%,var(--surface));color:var(--accent)}${s} .primary{background:var(--accent);border-color:var(--accent);color:#fff}`;
const D = '.page[data-surface="d-side"]', E = '.page[data-surface="d-banner"]', F = '.page[data-surface="d-phone"]';
const LIGHT = { bg: "#f3f3f5", surface: "#ffffff", soft: "#f4f4f6", button: "#f1f1f4", line: "#e6e6eb", ink: "#18181b", muted: "#71717a", accent: "#e5552e" };
export const DRAFT_CSS = `
${pal(D, LIGHT)}
${D}{color-scheme:light;background:#f3f3f5}${D} .backdrop{background:#f3f3f5}
${D} .shell{display:grid;grid-template-columns:260px minmax(0,1fr);column-gap:28px;align-items:start;max-width:1400px}
${D} .shell > *{grid-column:2}
${D} .topbar,${D} .greeting,${D} .wh-intro{grid-column:1}
${D} .topbar{grid-row:1;position:sticky;top:20px;flex-direction:column;align-items:stretch;gap:18px;margin:0;padding:20px;border-radius:24px 24px 0 0;background:#fff;border:1px solid #ececf0;border-bottom:0}
${D} .top-actions{flex-direction:column;align-items:stretch;gap:6px}
${D} .top-actions .pill,${D} .top-actions button{justify-content:flex-start;border:0;border-radius:12px;background:transparent;padding:10px 12px;font-size:13px;transition:background .2s,color .2s,transform .2s}
${D} .top-actions .pill:hover,${D} .top-actions button:hover{background:#fdebe5;color:#e5552e;transform:translateX(2px)}
${D} .brand-mark{border-radius:14px;background:#e5552e;color:#fff}
${D} .greeting{grid-row:2;margin:0;padding:4px 20px 20px;text-align:left;background:#fff;border:1px solid #ececf0;border-top:1px dashed #ececf0;border-radius:0 0 24px 24px}
${D} .greeting-heading{justify-content:flex-start}
${D} .greeting-title{font-size:20px;font-weight:800;letter-spacing:-.02em;line-height:1.3}
${D} .wh-intro{grid-row:3;margin-top:14px}
${D} .wh-intro ol{grid-template-columns:minmax(0,1fr)}
${D} .layout-grid{grid-row:1 / span 4}
${D} footer{grid-column:1 / -1}
${D} .layout-grid .card{background:#fff;border:1px solid #ececf0;border-radius:22px;box-shadow:0 1px 2px #0000000a;transition:transform .35s cubic-bezier(.34,1.56,.64,1),box-shadow .25s}
${D} .layout-grid .card:hover{transform:translateY(-3px);box-shadow:0 14px 30px -18px #0000003d}
${D} .card-head h2{font-weight:800}${D} .card-head h2 svg{color:#e5552e}
${rise(D)}${tint(D)}
@media (max-width:900px){${D} .shell{display:block}${D} .topbar{position:static;flex-direction:row;border-radius:20px;border-bottom:1px solid #ececf0;margin-bottom:12px}${D} .top-actions{flex-direction:row;flex-wrap:wrap}${D} .greeting{border-radius:20px;border-top:1px solid #ececf0;padding:16px 18px;margin-bottom:14px}${D} .top-actions{justify-content:flex-start;gap:2px}${D} .top-actions .pill,${D} .top-actions button{padding:8px 10px}}
${pal(E, { ...LIGHT, bg: "#f6f5f3", accent: "#e5552e" })}
${E}{color-scheme:light;background:#f6f5f3}${E} .backdrop{background:#f6f5f3}
${E} .topbar{position:relative;z-index:2;margin:0;padding:22px 26px 0}
${E} .brand,${E} .brand *{color:#fff!important}${E} .brand-mark{border-radius:14px;background:#ffffff2e;color:#fff}
${E} .top-actions .pill,${E} .top-actions button{border-radius:999px;background:#ffffff26;border-color:#ffffff4d;color:#fff;backdrop-filter:blur(8px);transition:background .2s,transform .2s}
${E} .top-actions .pill:hover,${E} .top-actions button:hover{background:#ffffff40;transform:translateY(-1px)}
${E} .greeting{position:relative;margin:-78px 0 22px;padding:108px 30px 34px;text-align:left;border-radius:28px;color:#fff;background:radial-gradient(120% 140% at 100% 0,#ff9a6b 0,transparent 55%),linear-gradient(135deg,#e5552e,#c2410c);box-shadow:0 20px 40px -24px #c2410c99;overflow:hidden;animation:wh-rise .45s cubic-bezier(.2,.8,.2,1) both}
${E} .greeting::after{content:"";position:absolute;right:-40px;bottom:-60px;width:220px;height:220px;border-radius:50%;background:#ffffff14}
${E} .greeting-heading{justify-content:flex-start}
${E} .greeting-title{font-size:clamp(26px,3.4vw,40px);font-weight:800;letter-spacing:-.035em;color:#fff}
${E} .greeting-subtitle{color:#ffffffcc;font-size:15px}
${E} .greeting .title-edit{color:#fff}
${E} .layout-grid .card{background:#fff;border:0;border-radius:20px;box-shadow:0 1px 2px #0000000d,0 10px 26px -18px #00000040;transition:transform .35s cubic-bezier(.34,1.56,.64,1),box-shadow .25s}
${E} .layout-grid .card:hover{transform:translateY(-3px);box-shadow:0 2px 4px #0000000f,0 18px 34px -20px #0000004d}
${E} .card-head h2{font-size:12px;font-weight:700;letter-spacing:.06em;color:var(--muted);text-transform:uppercase}
${E} .card-head h2 svg{width:26px;height:26px;padding:5px;border-radius:9px;background:#fdebe5;color:#e5552e}
${E} .wh-intro{border:0;background:#fff;box-shadow:0 1px 2px #0000000d}
${rise(E)}${tint(E)}
@media (max-width:640px){${E} .topbar{padding:16px 16px 0}${E} .greeting{margin-top:-108px;padding:128px 20px 24px;border-radius:24px}}
${pal(F, { bg: "#0d0d12", surface: "#1a1a22", soft: "#23232d", button: "#2a2a35", line: "#30303c", ink: "#f2f2f6", muted: "#9696a8", accent: "#8b7bff" })}
${F}{background:#0d0d12}
${F} .backdrop{background:radial-gradient(60% 40% at 20% 0,#8b7bff38,transparent 70%),radial-gradient(50% 40% at 100% 30%,#ff7ab633,transparent 70%),#0d0d12}
${F} .topbar{justify-content:center;margin-bottom:6px}${F} .brand{opacity:.75}
${F} .top-actions{position:fixed;left:50%;bottom:calc(18px + var(--pv-bar,0px));max-width:calc(100vw - 24px);transform:translateX(-50%);z-index:20;flex-wrap:nowrap;gap:4px;padding:6px;border-radius:24px;background:#1a1a22d9;border:1px solid #ffffff1a;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);box-shadow:0 16px 40px -16px #000c}
${F} .top-actions .pill,${F} .top-actions button{white-space:nowrap;border:0;border-radius:18px;background:transparent;color:#f2f2f6;padding:9px 13px;transition:background .2s,transform .2s}
${F} .top-actions .pill:hover,${F} .top-actions button:hover{background:#ffffff14;transform:translateY(-2px)}
${F} .greeting{margin:18px 0 26px}
${F} .greeting-title{font-size:clamp(30px,4.6vw,52px);font-weight:800;letter-spacing:-.04em;background:linear-gradient(180deg,#fff,#c9c3ff);-webkit-background-clip:text;background-clip:text;color:transparent}
${F} .greeting-subtitle{color:#9696a8}
${F} .layout-grid .card{border-radius:30px;background:#1a1a22;border:1px solid #ffffff12;box-shadow:0 1px 0 #ffffff0f inset;overflow:hidden;transition:transform .35s cubic-bezier(.34,1.56,.64,1),box-shadow .25s}
${F} .layout-grid .card:hover{transform:scale(1.015);box-shadow:0 1px 0 #ffffff0f inset,0 20px 44px -24px #8b7bff80}
${F} .card-head{margin:-18px -18px 12px;padding:12px 18px;background:linear-gradient(90deg,#8b7bff26,transparent)}
${F} .card-head h2{font-size:13px;font-weight:700}
${F} .card-head h2 svg{color:#8b7bff}
${F} .wh-intro{border-radius:26px;background:#1a1a22;border-color:#8b7bff40}
${F} footer{padding-bottom:80px}
@media (max-width:640px){${F} .top-actions .pill,${F} .top-actions button{padding:8px 9px;font-size:11px}${F} .top-actions .pill svg{width:14px;height:14px}}
${rise(F)}${tint(F)}
@media (prefers-reduced-motion:reduce){${D} .layout-grid .card,${E} .layout-grid .card,${E} .greeting,${F} .layout-grid .card{animation:none;transition:none}}
`;
