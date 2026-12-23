// '달' 인물 위키 칸 모양(12-23 견본). 칸 DOM과 동작은 그대로 두고, 상자 테두리·그림자·색 번짐을 걷어 종이 위 글처럼 읽히게 한다.
// 이전 화면(:where 바깥)에는 닿지 않는다.
const S = '.rb-win.rb-moon:not([data-dk-old]) [data-dk-skin="2"]';
export const WIKI_MOON_CSS = `
${S}{--sk-sh:none;container-type:inline-size}
${S} :is(.rb-wk2-card,.rb-wk3-card,.rb-card.bordered,.rb-wk2-acc){border:0!important;border-radius:0!important;background:none!important;background-image:none!important;box-shadow:none!important;padding:0!important;gap:14px!important;backdrop-filter:none!important}
${S} .rb-wk2-ch{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;min-height:36px}
${S} .rb-wk2-ch>b,${S} .rb-wk2-ch>b:has(>.rb-pb-ic){display:block;flex:1 1 auto;font-size:19px;line-height:28px;font-weight:600;letter-spacing:-.025em}
${S} .rb-wk2-ch .rb-pb-ic,${S} .rb-wk2-ch small.sub,${S} .rb-pb-boxsub{display:none}
${S} .rb-wk2-ch>span:empty{display:none}
${S} .rb-wk2-card>small.rb-muted:last-child{display:none}
${S} :is(.rb-muted,small){color:var(--sub);font-size:14px;line-height:21px}
${S} :is(p,li,dd,blockquote,.t){font-size:15.5px;line-height:25px}
${S} .rb-btn.sm{min-height:36px;padding:0 14px;font-size:14px;font-weight:500;border:0!important;background:var(--low)!important;color:var(--blue)!important;box-shadow:none!important}
${S} .rb-btn.primary{background:var(--fill)!important;color:var(--onf)!important}
${S} .rb-btn.danger{color:var(--rb-bad)!important}
${S} :is(.rb-wk2-chip,.rb-chip){min-height:36px;padding:0 14px;display:inline-flex;align-items:center;gap:6px;font-size:15px;font-weight:500;border:0!important;background:var(--low)}
${S} .rb-wk2-chips{gap:8px}
${S} .rb-pb-quote{margin:0;padding:0;border:0;border-radius:0;background:none;color:var(--ink);font-size:18px;line-height:29px;font-weight:500;letter-spacing:-.02em}
/* 이름표 + 값: 두 칸으로 */
${S} .rb-pb-ikv{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:18px 20px;padding:0;margin:0;list-style:none}
${S} .rb-pb-ikv li{display:block;padding:0;border:0;border-radius:0;background:none;box-shadow:none}
${S} .rb-pb-ikv li>.i{display:none}
${S} .rb-pb-ikv b{display:block;font-size:16.5px;line-height:26px;font-weight:500}
/* 성향: 밤하늘 별자리 */
${S} .rb-axb{display:grid;gap:16px}
${S} .rb-axb-one{position:relative;padding:0 92px 0 0;border:0;border-radius:0;background:none;box-shadow:none;display:grid;gap:4px}
${S} .rb-axb-one .nm small{display:none}${S} .rb-axb-one .nm b{font-size:18px;line-height:28px;font-weight:600;color:var(--ink);background:none;-webkit-text-fill-color:currentColor}
${S} .rb-axb-one p{margin:0;font-size:15.5px;line-height:25px;color:var(--sub)}
${S} .rb-axb-one .acts{position:absolute;right:0;top:0;display:flex;gap:6px}
${S} .rb-axb-kw{background:none!important;border:0!important;padding:0!important;font-weight:500;color:var(--ink)!important;border-bottom:1.5px dotted var(--faint)!important;border-radius:0!important}
${S} .rb-axb-ib{width:40px;height:40px;border-radius:50%;border:0;background:var(--low);box-shadow:none}
${S} .rb-axb-head{display:flex;align-items:center;justify-content:space-between;gap:12px}
${S} .rb-axb-radar{padding:18px 8px 16px;border:0;border-radius:26px;color:#fff;background:radial-gradient(120% 110% at 96% 100%,var(--sky3) 0,transparent 58%),linear-gradient(165deg,var(--sky0),var(--sky1) 56%,var(--sky2));box-shadow:var(--lift)}
${S} .rb-axb-radar svg text{fill:rgb(255 255 255/.86)!important}
${S} .rb-axb-radar svg :is(polygon,line):not(.me):not(.tw){stroke:rgb(255 255 255/.18)!important}
${S} .rb-axb-radar polygon.me{fill:color-mix(in srgb,var(--gold) 26%,transparent)!important;stroke:var(--gold)!important}
${S} .rb-axb-radar circle{fill:var(--gold)!important;stroke:none!important}
${S} .rb-axb-radar :is(small,span){color:rgb(255 255 255/.78)!important}${S} .rb-axb-leg small{display:none}
${S} .rb-axb-twb{min-height:36px;border:0;background:rgb(255 255 255/.14);color:#fff;border-radius:18px;padding:0 14px;font-size:14px}
${S} .rb-axb-chips{display:flex;flex-wrap:wrap;gap:8px}${S} .rb-axb-chips .lab{flex:1 0 100%;font-size:14px;color:var(--sub)}
${S} .rb-axb-chip{min-height:40px;padding:0 14px;border:0!important;border-radius:20px;background:var(--low)!important;box-shadow:none!important;color:var(--ink)!important}
${S} .rb-axb-chip b{font-size:15px;font-weight:600}${S} .rb-axb-chip :is(small,em){font-size:13.5px;color:var(--sub);font-style:normal}
/* 수치: 큰 숫자 + 달 손잡이 막대 */
${S} .rb-wk3-nums{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:20px 24px}${S} .rb-wk3-nums:empty{display:none}
${S} .rb-wk3-num{display:grid;grid-template-columns:auto 1fr;gap:2px 8px;align-items:baseline;padding:0;border:0!important;background:none!important;box-shadow:none!important;text-align:left}
${S} .rb-wk3-num .v{order:-2;grid-row:1;font-size:34px;line-height:40px;font-weight:300;letter-spacing:-.04em;color:var(--ink)!important}
${S} .rb-wk3-num .d{order:-1;grid-row:1;align-self:end;padding-bottom:6px;color:var(--sub)}
${S} .rb-wk3-num .n{grid-column:1/-1;font-size:14.5px;font-weight:500;white-space:normal}
${S} .rb-wk3-num .track{grid-column:1/-1;position:relative;height:5px;overflow:visible!important;background:var(--low2);border-radius:3px;margin:8px 8px 6px 0}
${S} .rb-wk3-num .track i{position:relative;display:block;height:100%;border-radius:3px;background:var(--trk)!important}
${S} .rb-wk3-num .track i::after{content:"";position:absolute;right:-8px;top:50%;width:17px;height:17px;margin-top:-8.5px;border-radius:50%;background:radial-gradient(circle at 34% 30%,#fffdf6,#f3e4bd 58%,#dcc48e);box-shadow:0 1px 4px rgb(0 0 0/.35)}
${S} .rb-wk3-unset{display:flex;flex-wrap:wrap;align-items:center;gap:8px;border:0;padding:0}
${S} .rb-wk3-chip{min-height:36px;padding:0 14px;border-radius:18px;font-size:14.5px;border:0;background:var(--low)}${S} .rb-wk3-chip.dash{background:none;box-shadow:inset 0 0 0 1px var(--line);color:var(--sub)}
/* 줄 목록 */
${S} .rb-of{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:14px 20px;padding:0;margin:0;list-style:none}
${S} .rb-of-row{display:grid;grid-template-columns:minmax(0,1fr) 40px;align-items:center;min-height:52px;padding:0;border:0!important;background:none!important;border-radius:0}
${S} .rb-of-row>small{grid-column:1}${S} .rb-of-row>div{grid-column:1}${S} .rb-of-row>.rb-bzb{grid-column:2;grid-row:1/3}
${S} .rb-of-row b{font-size:16px;font-weight:500}${S} .rb-of-row.empty b{color:var(--faint)}
${S} :is(.rb-bzb){width:40px;height:40px;border:0;border-radius:50%;background:none;color:var(--faint);box-shadow:none}
${S} .rb-of-top{display:flex;flex-wrap:wrap;gap:8px;align-items:center}${S} .rb-of-top>p{display:none}${S} .rb-of-tg{min-height:36px;padding:0 14px;border:0;border-radius:18px;background:var(--low);color:var(--blue);font-size:14px}
${S} :is(ul,ol)>li:not(.rb-of-row):not(.rb-pb-ikv li){border-radius:0}
${S} details>summary{min-height:44px;display:flex;align-items:center;font-size:15px;color:var(--sub)}
${S} :is(input,select,textarea).rb-input{min-height:46px;border-radius:16px;font-size:16px;border-color:var(--line)}
/* 성향 그림 글자 */
${S} .rb-axb-radar .lb tspan{fill:rgb(255 255 255/.92)!important}${S} .rb-axb-radar .lb .pw{fill:rgb(255 255 255/.62)!important}${S} .rb-axb-radar .lb.st .pw{fill:var(--gold)!important}
${S} .rb-axb-radar .dt.est,${S} .rb-axb-radar .dt.emp{fill:transparent!important;stroke:var(--gold)!important}
/* 둘 사이: 색은 테마색 하나로 */
${S} :is(.e-affection-c,.e-attraction-c,.e-trust-c,.e-respect-c,.e-dependence-c,.e-hostility-c,.e-fear-c,.e-possess-c,.e-exclusive-c,.e-intim-c),${S} .rb-pb-rt .n{--c:var(--trk)!important}
${S} .rb-pb-relbar .opts{gap:10px}
${S} .rb-pb-rt{border:0;border-radius:22px;background:var(--low);padding:14px 16px;box-shadow:none}
${S} .rb-pb-rt[aria-pressed=true]{box-shadow:inset 0 0 0 2px var(--fill)}${S} .rb-pb-rt .n{background:none;color:var(--ink)}${S} .rb-pb-rt .n b{color:var(--ink);font-size:20px;font-weight:300}
${S} .rb-rm{border-radius:26px;padding:24px 18px 18px;color:#fff;background:radial-gradient(120% 110% at 96% 100%,var(--sky3) 0,transparent 58%),linear-gradient(165deg,var(--sky0),var(--sky1) 56%,var(--sky2));box-shadow:var(--lift);--c:var(--gold)}
${S} .rb-rm :is(small,b,.v,.word,.rb-rm-leg span){color:#fff!important}${S} .rb-rm .rb-rm-leg span{color:rgb(255 255 255/.7)!important}
${S} .rb-rm .rb-gx-ring,${S} .rb-rm .rb-gx-ring.big{border:0;background:none;--c:var(--gold)!important}
${S} .rb-rm-hero .mid::before,${S} .rb-rm-hero .mid::after{background:linear-gradient(90deg,transparent,var(--gold))}
${S} .rb-rm-row{--c:var(--gold)!important}${S} .rb-rm-row .lb{background:none!important;border:0!important}
${S} .rb-gx-rings{gap:14px}${S} .rb-gx-ring{border:0;background:none;padding:4px 0 30px}
${S} .rb-gx-ring .in b{font-weight:300;font-size:28px;color:inherit}
/* 호감 사다리: 달이 차오른다 */
${S} .rb-rc-lad{margin:0;padding:44px 16px 44px;border-radius:26px;color:#fff;background:linear-gradient(165deg,var(--sky0),var(--sky1) 56%,var(--sky2));box-shadow:var(--lift)}
${S} .rb-rc-cells{gap:6px;align-items:center}
${S} .rb-rc-cells i{--p:.1;height:auto;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle at calc(50% + var(--p)*110%) 50%,#1b2144 0 49%,transparent 52%),radial-gradient(circle at 36% 30%,#fffdf6,#f3e4bd 58%,#dcc48e);opacity:.42;box-shadow:none}
${S} .rb-rc-cells i:nth-child(2){--p:.2}${S} .rb-rc-cells i:nth-child(3){--p:.3}${S} .rb-rc-cells i:nth-child(4){--p:.4}${S} .rb-rc-cells i:nth-child(5){--p:.5}${S} .rb-rc-cells i:nth-child(6){--p:.6}${S} .rb-rc-cells i:nth-child(7){--p:.7}${S} .rb-rc-cells i:nth-child(8){--p:.8}${S} .rb-rc-cells i:nth-child(9){--p:.9}${S} .rb-rc-cells i:nth-child(10){--p:1.1}
${S} .rb-rc-cells i.me{opacity:1;background:radial-gradient(circle at calc(50% + var(--p)*110%) 50%,#1b2144 0 49%,transparent 52%),radial-gradient(circle at 36% 30%,#fffdf6,#f3e4bd 58%,#dcc48e)}
${S} .rb-rc-cells i.both{box-shadow:0 0 0 1.5px rgb(255 255 255/.34)}${S} .rb-rc-cells i.now{outline:0;scale:1.34;box-shadow:0 0 16px rgb(243 228 189/.6)}
${S} .rb-rc-nums{color:rgb(255 255 255/.6);font-size:13px;margin-top:10px}${S} .rb-rc-nums .cur{color:#fff}
${S} .rb-rc-mk{font-size:14px;top:12px;bottom:auto}${S} .rb-rc-mk.bot{top:auto;bottom:12px}
${S} .rb-rc-badge{font-size:14px;border:0!important;background:none;color:var(--faint);padding:0 4px}${S} .rb-rc-badge.on{background:none!important;color:var(--ink)!important;font-weight:600}
/* 기록 줄 */
${S} .rb-mem-rec,${S} .rb-wk2-ibox .rb-mem-rec{display:grid!important;grid-template-columns:auto minmax(0,1fr) auto;gap:4px 12px;align-items:start;padding:14px 0;border:0;border-top:1px solid var(--line);border-radius:0;background:none}
${S} .rb-mem-rec>span:empty{display:none}${S} .rb-mem-reclist{gap:0}
${S} .rb-wk-sec{border:0;padding:0;background:none}${S} .rb-wk-sec::before{display:none}
${S} .rb-wk-sh h3{font-size:19px;font-weight:600}${S} .rb-wk-sh h3 .rb-muted{display:none}
${S} .rb-rm .rb-mem-av{background:rgb(255 255 255/.16)!important;color:#fff!important;border:0;box-shadow:inset 0 0 0 1.5px rgb(255 255 255/.3)}
${S} .rb-pb-rt .rb-mem-av{border:0;background:var(--low2)}
${S} .rb-wk2-card :is(.rb-wk2-card,.bordered,[class*=box],[class*=-row]):not(.rb-of-row):not(.rb-rm-row){border-color:var(--line)}
`;
