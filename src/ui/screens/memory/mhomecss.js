// 2.4.0 장기기억 첫 화면: 머리 카드(.rb-mh)·한눈에(인물 카드·도구·빠른 설정). 앱 테마 변수만 쓴다(HandOff/NEWUI-2.4.0.md 2·3).
export const MHOME_CSS = `
.rb-mh{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:20px;align-items:center;padding:20px 22px;border-radius:calc(var(--rb-r3) + 6px);
  background:radial-gradient(90% 120% at 100% 0%,color-mix(in srgb,var(--rb-acc) 26%,transparent),transparent 60%),var(--rb-glass-bg,var(--rb-surf))}
.rb-mh-k{font-size:12px;font-weight:700;color:var(--rb-sub)}
.rb-mh-title{margin:2px 0 12px;font-size:24px;line-height:1.25;letter-spacing:-.02em;overflow-wrap:anywhere}
.rb-mh-title span{font-weight:600;color:var(--rb-sub);font-size:.72em}
.rb-mh-stat{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:14px;background:color-mix(in srgb,var(--rb-surf) 55%,transparent);border:1px solid var(--rb-line)}
.rb-mh-stat>:first-child{flex:1;min-width:0;margin:0;background:none;border:0;padding:0;box-shadow:none}
.rb-mh .rb-hnums.rb-mh-nums{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:8px}
.rb-mh.rb-mem-statuscard::before{display:none}
.rb-mh-nums .rb-hnum{padding:10px 12px;border-radius:13px;background:color-mix(in srgb,var(--rb-surf) 50%,transparent);border:1px solid var(--rb-line);text-align:left}
.rb-mh-nums small{display:block;font-size:12px;color:var(--rb-sub);white-space:nowrap}
.rb-mh-nums b{font-size:24px;font-weight:800;font-variant-numeric:tabular-nums}
.rb-mh .rb-mbar{margin-top:10px}
.rb-mh-todo{display:flex;align-items:center;gap:10px;margin-top:10px;padding:8px 10px 8px 13px;border-radius:13px;font-size:13px;border:1px solid var(--tc);background:color-mix(in srgb,var(--tc) 12%,transparent);flex-wrap:wrap;--tc:#3fcfa6}
.rb-mh-todo.is-info{--tc:#ff9f6b}.rb-mh-todo.is-warn{--tc:#f5c451}.rb-mh-todo.is-err{--tc:#ff6b81}.rb-mh-todo.is-off{--tc:var(--rb-line3)}
.rb-mh-todo .t{flex:1;min-width:150px}
.rb-mh-dot{width:8px;height:8px;border-radius:50%;flex:none;background:var(--tc);box-shadow:0 0 8px var(--tc)}
.rb-mh-todo .rb-mh-act{min-height:32px;padding:4px 12px;font-size:12.5px;max-width:100%;white-space:normal}
.rb-mh .rb-mh-embed{margin:10px 0 0;padding:8px 10px;font-size:13px;border-radius:13px}
.rb-mh-grid{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:16px;align-items:start}
.rb-mh-h{display:flex;justify-content:space-between;align-items:center;margin:2px 4px -4px;font-size:13px;font-weight:700;color:var(--rb-sub)}
.rb-mh-ppl{display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:10px}
.rb-mh-pp{padding:13px;text-align:left;cursor:pointer;color:inherit;font:inherit;min-width:0}
.rb-mh-pp .a{width:40px;height:40px;border-radius:50%;margin-bottom:8px;display:grid;place-items:center;font-weight:800;color:#fff;border:2px solid #ffffff40;
  background:linear-gradient(135deg,hsl(var(--h) 80% 78%),hsl(var(--h) 60% 52%))}
.rb-mh-pp b{display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rb-mh-pp small{display:block;color:var(--rb-mute);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rb-mh-gb{display:block;height:5px;border-radius:9px;background:var(--rb-line);margin-top:7px;overflow:hidden}
.rb-mh-gb i{display:block;height:100%;background:linear-gradient(90deg,#ff9ac9,#ff6b9d);transform-origin:left;animation:rb-mh-fill .7s cubic-bezier(.34,1.56,.64,1) both}
.rb-mh-tools{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.rb-mh-tool{display:flex;align-items:center;gap:11px;padding:12px;text-align:left;cursor:pointer;color:inherit;font:inherit;min-width:0}
.rb-mh-tool .ico{width:36px;height:36px;border-radius:12px;display:grid;place-items:center;flex:none;color:#fff;
  background:linear-gradient(135deg,color-mix(in srgb,var(--k) 60%,transparent),color-mix(in srgb,var(--k) 30%,transparent));border:1px solid color-mix(in srgb,var(--k) 60%,transparent)}
.rb-mh-tool .t{flex:1;min-width:0}.rb-mh-tool b{font-size:13.5px;display:block}
.rb-mh-tool small{display:block;color:var(--rb-mute);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rb-mh-card{padding:14px 16px}.rb-mh-card h3{margin:0 0 4px;font-size:15px}
.rb-mh-q{display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--rb-line);font-size:13.5px}.rb-mh-q:last-child{border:0}.rb-mh-q .t{flex:1}
.rb-mh-pentry{margin-bottom:4px}
.rb-mh-empty{margin:4px}
.rb-mh,.rb-mh-grid>.rb-mem4-col>*{animation:rb-mh-in .45s cubic-bezier(.34,1.56,.64,1) both}
.rb-mh-grid>.rb-mem4-col>:nth-child(2){animation-delay:.04s}.rb-mh-grid>.rb-mem4-col>:nth-child(3){animation-delay:.08s}.rb-mh-grid>.rb-mem4-col>:nth-child(4){animation-delay:.12s}
.rb-mh-pp,.rb-mh-tool{transition:transform .25s cubic-bezier(.34,1.56,.64,1)}
.rb-mh-pp:hover,.rb-mh-tool:hover{transform:translateY(-2px)}.rb-mh-pp:active,.rb-mh-tool:active{transform:scale(.97)}
@keyframes rb-mh-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@keyframes rb-mh-fill{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@media (prefers-reduced-motion:reduce){.rb-mh,.rb-mh-grid *,.rb-mh-gb i{animation:none!important;transition:none!important}}
.rb-calm .rb-mh,.rb-calm .rb-mh-grid *,.rb-calm .rb-mh-gb i{animation:none!important}
@media (max-width:820px){.rb-mh{grid-template-columns:1fr;padding:16px}.rb-mh-grid{grid-template-columns:1fr}}
@media (max-width:480px){.rb-mh .rb-hnums.rb-mh-nums{grid-template-columns:repeat(2,minmax(0,1fr))!important}.rb-mh-x{grid-template-columns:repeat(2,minmax(0,1fr))}.rb-mh-tools{grid-template-columns:1fr}}
`;
