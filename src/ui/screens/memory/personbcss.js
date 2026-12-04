// 2.4.0 인물 위키 B안 '캐릭터 카드'(HandOff/NEWUI-2.4.0.md 4): 위 전체 폭 프로필 카드 · 🎯 목표 탭 · 오른쪽 이동 막대(아이콘+이름).
export const PERSONB_CSS = `
.rb-pb>.rb-pb-hero{grid-column:1/-1}
.rb-wk2-ibox.rb-pb.one{display:flex;flex-direction:column;gap:14px;align-items:stretch}
.rb-pb-hero{display:grid;grid-template-columns:minmax(150px,210px) minmax(0,1fr);gap:20px;padding:0;overflow:hidden;align-items:stretch;border-radius:calc(var(--rb-r3) + 4px);border:1px solid var(--rb-line2);
  background:radial-gradient(80% 120% at 0% 0%,hsl(var(--h) 70% 60% / .16),transparent 60%),var(--rb-glass-bg,var(--rb-surf));animation:rb-pb-pop .45s cubic-bezier(.34,1.56,.64,1) both}
.rb-pb-por{position:relative;min-height:240px;height:100%;border-radius:0;overflow:hidden;display:grid;place-items:center;border:2px solid hsl(var(--h) 70% 70% / .55);
  background:linear-gradient(160deg,hsl(var(--h) 75% 72%),hsl(var(--h) 55% 40%));box-shadow:0 10px 26px hsl(var(--h) 60% 30% / .35)}
.rb-pb-por img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.rb-pb-por .ini{font-size:56px;font-weight:800;color:#fff;text-shadow:0 2px 12px rgba(0,0,0,.25)}
.rb-pb-por.has-img .ini{display:none}
.rb-pb-info{min-width:0;display:flex;flex-direction:column;gap:7px;padding:16px 18px 16px 0}
.rb-pb-name small{font-size:13px;font-weight:500;color:var(--rb-mute)}
.rb-pb-acts{display:flex;flex-wrap:wrap;gap:6px}.rb-pb-acts .rb-mem-rowact{display:flex;flex-wrap:wrap;gap:6px}
.rb-pb-fac{font-size:12px;font-weight:700;color:hsl(var(--h) 80% 75%)}
.rb-pb-name{margin:0;font-size:24px;letter-spacing:-.02em;display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.rb-pb-bio{margin:2px 0;font-size:14px;line-height:1.55;color:var(--rb-sub)}
.rb-pb-pc{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px;border-radius:12px;background:var(--rb-surf2);border:1px solid var(--rb-line);width:fit-content;max-width:100%}
.rb-pb-pc i{width:18px;height:18px;border-radius:50%;flex:none;box-shadow:0 0 0 2px rgba(255,255,255,.25)}
.rb-pb-pc b{font-size:13px}.rb-pb-pc small{font-size:12px}
.rb-pb-tags{display:flex;flex-wrap:wrap;gap:6px}
.rb-pb-info .rb-wk4-more{margin-top:4px}
.rb-pb-kpi{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px;margin-top:4px}
.rb-pb-k{padding:0}
.rb-pb-k .h{display:flex;flex-direction:column}.rb-pb-k .h>b{display:flex;align-items:baseline;gap:2px}.rb-pb-k .h>b small{font-size:12px;color:var(--rb-mute);font-weight:500}
.rb-pb-k small{display:block;font-size:12px;color:var(--rb-sub)}.rb-pb-k small.st{color:var(--rb-mute);margin-top:3px}
.rb-pb-k b{font-size:24px;font-weight:800;font-variant-numeric:tabular-nums}
.rb-pb-k .bar{display:block;height:5px;border-radius:9px;background:var(--rb-line);overflow:hidden;margin-top:4px}
.rb-pb-k .bar i{display:block;height:100%;background:linear-gradient(90deg,hsl(var(--h) 75% 70%),hsl(var(--h) 65% 55%));transform-origin:left;animation:rb-pb-fill .8s cubic-bezier(.34,1.56,.64,1) both}
.rb-pb-goals{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px}
.rb-pb-goal{display:grid;grid-template-columns:minmax(0,1fr) 120px 42px;gap:10px;align-items:center}
.rb-pb-goal .t{min-width:0}.rb-pb-goal b{display:block;font-size:14px}.rb-pb-goal em{font-style:normal;font-size:12px;font-weight:700;text-align:right;font-variant-numeric:tabular-nums}
.rb-pb-gbar{display:block;height:6px;border-radius:9px;background:var(--rb-line);overflow:hidden}.rb-pb-gbar i{display:block;height:100%;background:var(--c)}
/* 오른쪽 이동 막대: 아이콘+이름 버튼(원본처럼 늘 보임), 고른 칸 강조 */
.rb-pb .rb-sub.dock{grid-template-columns:minmax(0,1fr) 132px}
.rb-pb .rb-sub-nav.dock{border-radius:18px;padding:6px;gap:4px}
.rb-pb .rb-sub-k{width:auto;height:auto;border-radius:12px;display:flex;align-items:center;justify-content:flex-start;gap:8px;padding:8px 10px;text-align:left}
.rb-pb .rb-sub-k .tip{position:static;opacity:1;transform:none;background:none;color:inherit;padding:0;font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none}
.rb-pb .rb-sub-k.sel{transform:none;color:var(--rb-on-acc,#fff)}
/* 상자: 위에 상자 색 강조선 + 아이콘, 차분한 면 */
.rb-pb .rb-wk2-card{position:relative;border-radius:16px;border:1px solid var(--rb-line2);background:var(--rb-glass-bg,var(--rb-surf));padding:14px 16px;overflow:hidden}
.rb-pb .rb-wk2-card::before{content:"";position:absolute;left:16px;right:16px;top:0;height:2px;border-radius:0 0 2px 2px;background:var(--k,var(--rb-acc));opacity:.85}
.rb-pb .rb-wk2-ch>b{display:inline-flex;align-items:center;gap:8px;font-size:14.5px}
.rb-pb-ic{width:28px;height:28px;border-radius:9px;display:inline-grid;place-items:center;font-size:15px;background:color-mix(in srgb,var(--k,var(--rb-acc)) 18%,transparent);border:1px solid color-mix(in srgb,var(--k,var(--rb-acc)) 40%,transparent)}
.rb-pb-quote{margin:4px 0 8px;padding:12px 14px 12px 16px;border-left:3px solid var(--k,var(--rb-acc));border-radius:0 12px 12px 0;background:color-mix(in srgb,var(--k,var(--rb-acc)) 9%,transparent);font-size:14.5px;line-height:1.6}
.rb-pb-facts{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:8px;margin:8px 0}
.rb-pb-fact{padding:10px 12px;border-radius:12px;background:var(--rb-surf2);border:1px solid var(--rb-line)}
.rb-pb-fact .i{font-size:16px}.rb-pb-fact small{display:block;font-size:12px;color:var(--rb-mute);margin:2px 0}.rb-pb-fact p{margin:0;font-size:13.5px;line-height:1.5}
.rb-pb-sub{margin:10px 0 4px;font-size:13px}.rb-pb-sub small{font-weight:400;color:var(--rb-mute)}
.rb-wk3-ax .track.mid{position:relative;overflow:visible;background:var(--rb-line)}
.rb-wk3-ax .track.mid u{position:absolute;left:50%;top:-3px;bottom:-3px;width:1px;background:var(--rb-line3)}
.rb-wk3-ax .track.mid i{position:absolute;top:0;bottom:0;border-radius:9px;background:linear-gradient(90deg,var(--k,var(--rb-acc)),color-mix(in srgb,var(--k,var(--rb-acc)) 60%,#fff))}
.rb-wk3-ax .track.mid .dot{position:absolute;top:50%;width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;background:#fff;box-shadow:0 0 0 3px color-mix(in srgb,var(--k,var(--rb-acc)) 45%,transparent)}
.rb-pb-vs{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:8px;align-items:stretch;margin:4px 0}
.rb-pb-vs>div{padding:10px 12px;border-radius:12px;background:var(--rb-surf2);border:1px solid var(--rb-line)}
.rb-pb-vs>div.t{border-color:color-mix(in srgb,#3fcfa6 45%,transparent);background:color-mix(in srgb,#3fcfa6 9%,transparent)}
.rb-pb-vs small{display:block;font-size:12px;color:var(--rb-mute);margin-bottom:2px}.rb-pb-vs b{font-size:13.5px;font-weight:600}
.rb-pb-vs .op{align-self:center;font-size:20px;font-weight:800;color:#ff8c9a}
.rb-pb-steps{display:flex;list-style:none;margin:8px 0;padding:0;gap:0}
.rb-pb-steps li{flex:1;position:relative;text-align:center;font-size:12px;color:var(--rb-mute);padding-top:16px}
.rb-pb-steps li::before{content:"";position:absolute;top:4px;left:50%;width:10px;height:10px;margin-left:-5px;border-radius:50%;background:var(--rb-line3);z-index:1}
.rb-pb-steps li+li::after{content:"";position:absolute;top:8px;right:50%;width:100%;height:2px;background:var(--rb-line2)}
.rb-pb-steps li.d::before,.rb-pb-steps li.on::before{background:#3fcfa6}.rb-pb-steps li.d+li::after,.rb-pb-steps li.on::after{background:#3fcfa6}
.rb-pb-steps li.on{color:var(--rb-text);font-weight:700}.rb-pb-steps li.on::before{box-shadow:0 0 0 4px color-mix(in srgb,#3fcfa6 30%,transparent)}
.rb-pb .rb-sum-chgrow span{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:8px;align-items:center}
.rb-pb .rb-sum-chgrow s{text-decoration:none;color:var(--rb-mute);padding:8px 10px;border-radius:10px;background:var(--rb-surf2)}
.rb-pb .rb-sum-chgrow b{padding:8px 10px;border-radius:10px;background:color-mix(in srgb,#3fcfa6 12%,transparent);border:1px solid color-mix(in srgb,#3fcfa6 40%,transparent)}
.rb-pb .rb-wk3-num{border-radius:12px}
.rb-pb .rb-wk3-num .d.up{color:#7fe0b0}.rb-pb .rb-wk3-num .d.down{color:#ff8c9a}
/* 관계 칸: 모든 관계 카드 줄 */
.rb-pb-relbar{display:flex;flex-direction:column;gap:8px;margin-bottom:12px}
.rb-pb-relbar .lead{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}
.rb-pb-relbar .opts{display:flex;gap:8px;overflow-x:auto;padding:2px 2px 8px;scrollbar-width:thin}
.rb-pb-rt{flex:none;display:grid;grid-template-columns:auto minmax(0,1fr);grid-template-rows:auto auto;gap:4px 10px;align-items:center;min-width:190px;padding:10px 12px;border-radius:14px;border:1px solid var(--rb-line2);background:var(--rb-glass-bg,var(--rb-surf));color:inherit;font:inherit;text-align:left;cursor:pointer;transition:transform .25s cubic-bezier(.34,1.56,.64,1),border-color .2s}
.rb-pb-rt:hover{transform:translateY(-2px)}.rb-pb-rt:active{transform:scale(.97)}
.rb-pb-rt[aria-pressed=true]{border-color:var(--rb-acc);box-shadow:0 0 0 3px color-mix(in srgb,var(--rb-acc) 25%,transparent)}
.rb-pb-rt.lover{border-color:color-mix(in srgb,#ff8cc0 55%,transparent)}
.rb-pb-rt .nm{min-width:0}.rb-pb-rt .nm b{display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rb-pb-rt .nm small{display:block;font-size:12px;color:var(--rb-mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rb-pb-rt .nums{grid-column:1/-1;display:grid;grid-template-columns:repeat(3,1fr);gap:4px}
.rb-pb-rt .n{display:flex;flex-direction:column;align-items:center;padding:4px 0;border-radius:9px;background:color-mix(in srgb,var(--c) 12%,transparent)}
.rb-pb-rt .n b{font-size:15px;font-variant-numeric:tabular-nums;color:var(--c)}.rb-pb-rt .n small{font-size:11px;color:var(--rb-mute)}
.rb-pb-face{margin-bottom:12px}
.rb-pb-dir{margin-bottom:12px}
/* 큰 탭: 아이콘·이름·설명 */
.rb-pb-tabs{display:grid!important;grid-template-columns:repeat(6,minmax(0,1fr));gap:4px;padding:5px;border-radius:16px;background:var(--rb-glass-bg,var(--rb-surf));border:1px solid var(--rb-line2)}
.rb-pb-tabs .rb-wk2-tab{display:flex;flex-direction:column;align-items:center;gap:1px;padding:8px 4px;border-radius:12px;min-width:0;height:auto}
.rb-pb-tabs .rb-wk2-tab .i{font-size:16px;line-height:1}.rb-pb-tabs .rb-wk2-tab b{font-size:14px}.rb-pb-tabs .rb-wk2-tab small{font-size:11px;color:var(--rb-mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.rb-pb-tabs .rb-wk2-tab.pane-sel small{color:inherit;opacity:.85}
/* 상자마다 칸: 상자 사이 넉넉히 */
.rb-pb .rb-sub-sec.box+.rb-sub-sec.box{margin-top:18px}
.rb-pb .rb-wk2-ch>b{flex-wrap:wrap;row-gap:2px}
.rb-pb .rb-wk2-ch small.sub{flex-basis:100%;padding-left:36px;font-size:12px;font-weight:400;color:var(--rb-mute)}
@media (max-width:760px){.rb-pb-hero{grid-template-columns:110px minmax(0,1fr);gap:12px}.rb-pb-por{min-height:160px}.rb-pb-info{padding:12px 12px 12px 0}.rb-pb-tabs{grid-template-columns:repeat(3,minmax(0,1fr))}}
.rb-pb-ikv{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px}
.rb-pb-ikv li{display:flex;gap:10px;align-items:center;padding:9px 11px;border-radius:12px;background:var(--rb-surf2);border:1px solid var(--rb-line)}
.rb-pb-ikv .i{font-size:16px}.rb-pb-ikv small{display:block;font-size:11.5px;color:var(--rb-mute)}.rb-pb-ikv b{font-size:13.5px;font-weight:600}
.rb-pb-axes{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px 18px}
.rb-pb-axes .l.ends{display:grid;grid-template-columns:auto 1fr auto;gap:6px;align-items:baseline}.rb-pb-axes .l.ends span{text-align:center;font-weight:700;font-size:13px}.rb-pb-axes .l.ends small{font-size:11.5px;color:var(--rb-mute)}
.rb-pb-boxsub{margin:0 0 8px;font-size:12px}
.rb-pb .rb-wk3-nums{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px}
.rb-pb .rb-wk3-num{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 8px;align-items:center;padding:12px 14px;background:var(--rb-surf2);border:1px solid var(--rb-line);text-align:left}
.rb-pb .rb-wk3-num .track{grid-column:1/-1}.rb-pb .rb-wk3-num .v{font-size:20px}
@media (max-width:760px){.rb-pb-axes{grid-template-columns:1fr}}
@keyframes rb-pb-pop{from{opacity:0;transform:translateY(8px) scale(.98)}to{opacity:1;transform:none}}
@keyframes rb-pb-fill{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@media (prefers-reduced-motion:reduce){.rb-pb-hero,.rb-pb-k .bar i{animation:none}}
@media (max-width:760px){.rb-pb-hero{grid-template-columns:96px minmax(0,1fr);gap:12px;padding:12px}.rb-pb-name{font-size:20px}.rb-pb-goal{grid-template-columns:minmax(0,1fr) 70px 36px}}
/* 12-04 좁은 화면(폰): 초상이 오른쪽 정보 높이만큼 세로로 늘어나 칸을 다 먹던 것 → 작은 초상(88×118)을 이름·소개 옆에 두고, 색·버튼·수치는 아래 전체 폭 */
@media (max-width:600px){.rb-pb-hero{grid-template-columns:88px minmax(0,1fr);grid-auto-rows:auto;column-gap:12px;row-gap:6px;padding:12px;align-items:start}
.rb-pb-hero>.rb-pb-info{display:contents}
.rb-pb-hero>.rb-pb-por{grid-column:1;grid-row:1/span 4;align-self:start;width:88px;height:118px;min-height:0;border-radius:12px}
.rb-pb-hero>.rb-pb-por .ini{font-size:34px}.rb-pb-hero>.rb-pb-por .src{display:none}
.rb-pb-info>.rb-pb-fac,.rb-pb-info>.rb-pb-name,.rb-pb-info>.rb-pb-bio,.rb-pb-info>.rb-pb-tags{grid-column:2;min-width:0}
.rb-pb-info>.rb-pb-pc,.rb-pb-info>.rb-pb-acts,.rb-pb-info>.rb-pb-kpi{grid-column:1/-1;min-width:0}
.rb-pb-name{font-size:19px}.rb-pb-bio{font-size:13px}}
@container wk2 (max-width:560px){.rb-pb-hero{grid-template-columns:88px minmax(0,1fr);grid-auto-rows:auto;column-gap:12px;row-gap:6px;padding:12px;align-items:start}
.rb-pb-hero>.rb-pb-info{display:contents}
.rb-pb-hero>.rb-pb-por{grid-column:1;grid-row:1/span 4;align-self:start;width:88px;height:118px;min-height:0;border-radius:12px}
.rb-pb-hero>.rb-pb-por .ini{font-size:34px}.rb-pb-hero>.rb-pb-por .src{display:none}
.rb-pb-info>.rb-pb-fac,.rb-pb-info>.rb-pb-name,.rb-pb-info>.rb-pb-bio,.rb-pb-info>.rb-pb-tags{grid-column:2;min-width:0}
.rb-pb-info>.rb-pb-pc,.rb-pb-info>.rb-pb-acts,.rb-pb-info>.rb-pb-kpi{grid-column:1/-1;min-width:0}
.rb-pb-name{font-size:19px}.rb-pb-bio{font-size:13px}}
`;
