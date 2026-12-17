// 12-16 캐시 적중 이펙트(개그 기능, 사용자 요청 · 기본 꺼짐): 캐시가 이어진 턴에 적중률만큼 리스 화면 위로 불꽃이 터진다.
// 플러그인은 리스 화면에 캔버스를 못 그린다(안전 DOM) → 미리 만든 HTML 조각 + CSS 애니메이션 한 번으로 그리고 3초 뒤 지운다.
// 판정은 적중률(cachePct)만 본다. 모델 이름은 보지 않는다(캐시는 토글만 따른다). 40% 이하는 깨짐이라 치지 않는다.
// 단계(12-16 사용자 조정, 12-17 맨 아래를 41~로): 41~69 반짝 · 70~80 폭죽 · 81~90 금화 비 · 91~99 LEGENDARY · 100 PERFECT (짤랑 단계는 뺌)
// 콤보: 이어진 턴에서 41% 이상이 연달아 나오면 쌓이고, 이어져야 할 턴이 40% 이하로 깨지면 COMBO BREAKER.

export const FX_KEY = "dusk.ui.cacheFx";
const ATTR = "x-dusk", BOX_ID = "cachefx";
// 12-17 리스는 전역 DOMPurify 규칙으로 모든 class 앞에 "x-risu-"를 붙인다(parser.svelte.ts uponSanitizeAttribute) → .dfx-b가 안 맞아 글씨만 왼쪽 위에 찍혔다.
// 선택자만 두 이름 다 맞게 바꾼다(값·keyframes 안은 그대로).
export const risuCss = (css) => String(css).replace(/([^{}]*)\{/g, (m, sel) => /^\s*(@|from\b|to\b|[\d.]+%)/.test(sel) ? m : sel.replace(/\.([a-zA-Z][\w-]*)/g, (x, c) => c.startsWith("x-risu-") ? x : `:is(.${c},.x-risu-${c})`) + "{");
const BOX_STYLE = "position:fixed;inset:0;pointer-events:none;z-index:2147483000;overflow:hidden;contain:strict";
const RB = [350, 40, 140, 195, 275];

export function fxTier(pct) {
  const p = Number(pct);
  if (!Number.isFinite(p) || p <= 40) return -1;
  return p >= 100 ? 5 : p > 90 ? 4 : p > 80 ? 3 : p >= 70 ? 2 : 0;   // 1(짤랑)은 안 씀
}

const GRAD = {
  pink: ["linear-gradient(180deg,#fff 10%,#ffc4d1 55%,#ff6f8e)", "#ff6f8eaa"],
  peach: ["linear-gradient(180deg,#fff 10%,#ffd9a8 55%,#ff9a5a)", "#ff9a5aaa"],
  gold: ["linear-gradient(180deg,#fffbe6 10%,#ffd166 50%,#e8901a)", "#ffb347bb"],
  rain: ["linear-gradient(90deg,#ff7a9c,#ffd166,#8dffc0,#7ad0ff,#c79bff,#ff7a9c)", "#ffffffaa"],
  ice: ["linear-gradient(180deg,#fff 10%,#c4ecff 55%,#5bbcf0)", "#6ecbffaa"],
};

// 리스 화면에 한 번만 넣는 스타일. 이름은 모두 dfx- 로 시작해 리스·봇 CSS와 안 겹치게.
export const FX_CSS = `
[x-dusk="cachefx"]{position:fixed;inset:0;pointer-events:none;z-index:2147483000;overflow:hidden;contain:strict}
[x-dusk="cachefx"] *{pointer-events:none;box-sizing:border-box}
.dfx-p{position:absolute;left:var(--x);top:var(--y);width:var(--s);height:var(--s);margin:calc(var(--s) / -2) 0 0 calc(var(--s) / -2);border-radius:50%;background:radial-gradient(circle,#fff 0 14%,hsl(var(--h) 100% 72%) 30%,hsla(var(--h),100%,60%,0) 70%);opacity:0;animation:dfx-fly var(--t) cubic-bezier(.12,.8,.3,1) var(--dl) forwards;will-change:transform,opacity}
@keyframes dfx-fly{0%{opacity:1;transform:translate(0,0) scale(1)}65%{opacity:1}100%{opacity:0;transform:translate(var(--dx),calc(var(--dy) + var(--fall))) scale(.35)}}
.dfx-r{position:absolute;left:var(--x);bottom:-12px;width:14px;height:14px;margin-left:-7px;border-radius:50%;background:radial-gradient(circle,#fff 0 20%,hsl(var(--h) 100% 70%) 40%,transparent 70%);box-shadow:0 14px 10px -4px hsla(var(--h),100%,70%,.5);opacity:0;animation:dfx-up .5s cubic-bezier(.3,.6,.5,1) var(--dl) forwards}
@keyframes dfx-up{0%{opacity:1;transform:translateY(0)}95%{opacity:1}100%{opacity:0;transform:translateY(calc(var(--ty) * -1))}}
.dfx-ring{position:absolute;left:var(--x);top:var(--y);width:var(--r);height:var(--r);margin:calc(var(--r) / -2) 0 0 calc(var(--r) / -2);border-radius:50%;border:3px solid hsl(var(--h) 100% 85%);box-shadow:0 0 24px 8px hsla(var(--h),100%,65%,.45),inset 0 0 24px 8px hsla(var(--h),100%,65%,.35);opacity:0;transform:scale(0);animation:dfx-ring .8s cubic-bezier(.1,.7,.3,1) var(--dl) forwards}
@keyframes dfx-ring{0%{opacity:1;transform:scale(0)}100%{opacity:0;transform:scale(1)}}
.dfx-rays{position:absolute;left:50%;top:42%;width:240vmax;height:240vmax;margin:-120vmax 0 0 -120vmax;background:repeating-conic-gradient(from 0deg,hsla(350,100%,80%,.55) 0deg 4deg,transparent 4deg 15deg,hsla(45,100%,80%,.55) 15deg 19deg,transparent 19deg 30deg,hsla(195,100%,80%,.55) 30deg 34deg,transparent 34deg 45deg,hsla(275,100%,82%,.55) 45deg 49deg,transparent 49deg 60deg);-webkit-mask-image:radial-gradient(circle,#000 0,rgba(0,0,0,.6) 12%,transparent 34%);mask-image:radial-gradient(circle,#000 0,rgba(0,0,0,.6) 12%,transparent 34%);opacity:0;animation:dfx-rays var(--t) ease-out var(--dl,0s) forwards;mix-blend-mode:screen}
@keyframes dfx-rays{0%{opacity:0;transform:rotate(0) scale(.6)}15%{opacity:1}70%{opacity:.8}100%{opacity:0;transform:rotate(40deg) scale(1)}}
.dfx-bloom{position:absolute;inset:0;background:radial-gradient(circle at 50% 42%,var(--c) 0%,var(--c2) 30%,transparent 70%);opacity:0;animation:dfx-bloom var(--t) ease-out var(--dl) forwards;mix-blend-mode:screen}
@keyframes dfx-bloom{0%{opacity:var(--o)}100%{opacity:0}}
.dfx-c{position:absolute;left:var(--x);top:-30px;width:var(--s);height:var(--s);animation:dfx-fall var(--t) cubic-bezier(.45,0,.9,.6) var(--dl) forwards;opacity:0}
.dfx-c b{display:block;width:100%;height:100%;border-radius:50%;background:radial-gradient(circle at 32% 30%,#fff7cc 0 12%,transparent 13%),linear-gradient(135deg,#fff6c2,#ffcf40 45%,#c97a12);border:1.5px solid #9c5a0c;box-shadow:inset 0 0 0 3px #ffe08a88;animation:dfx-spin var(--sp) linear infinite}
@keyframes dfx-fall{0%{opacity:1;transform:translate(0,0)}90%{opacity:1}100%{opacity:0;transform:translate(var(--dx),115vh)}}
@keyframes dfx-spin{0%,100%{transform:scaleX(1)}50%{transform:scaleX(.12)}}
.dfx-st{position:absolute;left:var(--x);top:-80px;width:3px;height:90px;border-radius:3px;background:linear-gradient(0deg,#fff,hsla(var(--h),100%,70%,0));transform:rotate(30deg);opacity:0;animation:dfx-star .9s linear var(--dl) forwards}
@keyframes dfx-star{0%{opacity:1;transform:rotate(30deg) translateY(0)}100%{opacity:0;transform:rotate(30deg) translateY(140vh)}}
.dfx-sh{position:absolute;left:50%;top:42%;width:var(--s);height:var(--s);background:linear-gradient(135deg,#ffffffdd,#7ccfff55);clip-path:polygon(50% 0,100% 80%,10% 65%);opacity:0;animation:dfx-shard 1.3s cubic-bezier(.2,.7,.5,1) forwards}
@keyframes dfx-shard{0%{opacity:1;transform:translate(0,0) rotate(0)}100%{opacity:0;transform:translate(var(--dx),calc(var(--dy) + 40vh)) rotate(var(--rot))}}
.dfx-b{position:absolute;left:0;right:0;top:40%;transform:translateY(-50%);text-align:center;padding:0 12px;font-family:"Black Han Sans","Pretendard","Apple SD Gothic Neo","Malgun Gothic",sans-serif;animation:dfx-bout var(--od,.5s) ease-in var(--out) forwards}
.dfx-b.tr .t{animation:dfx-trem .08s linear var(--trd) 7}
@keyframes dfx-trem{25%{transform:translate(-3px,1px)}75%{transform:translate(3px,-1px)}}
.dfx-b .t{font-weight:900;font-size:min(clamp(34px,9vw,88px),calc(150vw / var(--len,8)));line-height:1.05;white-space:nowrap;letter-spacing:-1px}
.dfx-b .t span{display:inline-block;background:var(--g);background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;filter:drop-shadow(0 0 14px var(--gl)) drop-shadow(0 3px 0 rgba(0,0,0,.45));animation:dfx-let .75s cubic-bezier(.2,1.7,.4,1) calc(var(--d0, 0s) + var(--i) * 40ms) both}
.dfx-b.rb .t span{animation:dfx-let .75s cubic-bezier(.2,1.7,.4,1) calc(var(--d0, 0s) + var(--i) * 40ms) both,dfx-slide 1.4s linear infinite}
.dfx-b .s{display:inline-block;background:rgba(10,6,16,.72);border-radius:999px;padding:4px 14px;margin-top:10px;font-size:clamp(13px,2.2vw,17px);color:#fff;text-shadow:0 2px 10px #000c,0 0 2px #000;animation:dfx-sub .6s calc(var(--d0, 0s) + .3s) both}
@keyframes dfx-let{0%{transform:translateY(50px) scale(.2) rotate(-14deg);opacity:0}100%{transform:none;opacity:1}}
@keyframes dfx-sub{from{opacity:0;transform:translateY(10px)}}
@keyframes dfx-bout{to{opacity:0;transform:translateY(-62%) scale(1.04)}}
@keyframes dfx-slide{to{background-position:-200% 0}}
@media (prefers-reduced-motion:reduce){[x-dusk="cachefx"] .dfx-p,[x-dusk="cachefx"] .dfx-r,[x-dusk="cachefx"] .dfx-ring,[x-dusk="cachefx"] .dfx-rays,[x-dusk="cachefx"] .dfx-bloom,[x-dusk="cachefx"] .dfx-c,[x-dusk="cachefx"] .dfx-st,[x-dusk="cachefx"] .dfx-sh{display:none}.dfx-b .t span,.dfx-b .s{animation:none!important}}
`;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const f1 = (n) => Math.round(n * 10) / 10;

// 순수: 적중률·콤보로 그릴 HTML 한 덩어리. rnd를 바꿔 끼우면 시험에서 같은 결과가 나온다.
export function fxHtml({ pct, combo = 0, sub = "", broke = false, twist = false, rnd = Math.random } = {}) {
  const out = [], pick = (a) => a[Math.floor(rnd() * a.length)]; let D = 0;   // D: 반전처럼 뒤에 이어 붙일 때 모든 지연에 더하는 초
  const P = (x, y, n, sp, pal, dl = 0) => { for (let i = 0; i < n; i++) { const ring = rnd() < 0.7, a = ring ? (i / n) * 6.283 : rnd() * 6.283, v = sp * (ring ? 0.9 + rnd() * 0.15 : rnd() * 0.85); out.push(`<i class="dfx-p" style="--x:${x};--y:${y};--s:${f1(10 + rnd() * 9)}px;--h:${pick(pal)};--dx:${f1(Math.cos(a) * v)}vmin;--dy:${f1(Math.sin(a) * v)}vmin;--fall:${f1(4 + rnd() * 6)}vmin;--t:${f1(0.9 + rnd() * 0.6)}s;--dl:${f1(D + dl + rnd() * 0.05)}s"></i>`); } };
  const rocket = (xp, pal, dl) => { const ty = 50 + rnd() * 28, h = pick(pal); out.push(`<i class="dfx-r" style="--x:${xp}%;--h:${h};--ty:${f1(ty)}vh;--dl:${f1(D + dl)}s"></i>`); P(`${xp}%`, `${f1(100 - ty)}vh`, 34, 22, pal, dl + 0.5); ring(`${xp}%`, `${f1(100 - ty)}vh`, h, 26, dl + 0.5); };
  const ring = (x, y, h, r, dl = 0) => out.push(`<i class="dfx-ring" style="--x:${x};--y:${y};--h:${h};--r:${r}vmax;--dl:${f1(D + dl)}s"></i>`);
  const coins = (n) => { for (let i = 0; i < n; i++) out.push(`<i class="dfx-c" style="--x:${f1(rnd() * 100)}%;--s:${f1(16 + rnd() * 10)}px;--dx:${f1((rnd() - 0.5) * 20)}vw;--t:${f1(1.6 + rnd() * 0.9)}s;--dl:${f1(i * 0.012 + rnd() * 0.2)}s;--sp:${f1(0.5 + rnd() * 0.5)}s"><b></b></i>`); };
  const bloom = (c, o, t, dl = 0) => out.push(`<i class="dfx-bloom" style="--c:${c};--c2:${c}55;--o:${o};--t:${t}s;--dl:${f1(D + dl)}s"></i>`);
  const banner = (txt, g, rb, outAt, o = {}) => out.push(`<div class="dfx-b${rb ? " rb" : ""}${o.tr != null ? " tr" : ""}" style="--g:${g[0]};--gl:${g[1]};--len:${[...txt].length + (o.late?.length ?? 0)};--out:${f1(D + outAt)}s;--d0:${f1(D)}s${o.od ? `;--od:${o.od}s` : ""}${o.tr != null ? `;--trd:${o.tr}s` : ""}"><div class="t">${[...txt].map((ch, i) => `<span style="--i:${i}">${ch === " " ? "&nbsp;" : esc(ch)}</span>`).join("")}${(o.late ?? []).map(([ch, at]) => `<span style="--i:0;--d0:${at}s">${esc(ch)}</span>`).join("")}</div>${(o.sub ?? sub) ? `<div class="s">${esc(o.sub ?? sub)}</div>` : ""}</div>`);
  const c = combo > 1 ? ` ×${combo}` : "", X = "50%", Y = "42%";
  if (broke) {
    for (let i = 0; i < 40; i++) { const a = rnd() * 6.283, v = 15 + rnd() * 35; out.push(`<i class="dfx-sh" style="--s:${f1(10 + rnd() * 22)}px;--dx:${f1(Math.cos(a) * v)}vmin;--dy:${f1(Math.sin(a) * v)}vmin;--rot:${Math.round((rnd() - 0.5) * 720)}deg"></i>`); }
    bloom("#9fdcff", 0.4, 0.5); banner(combo > 1 ? "COMBO BREAKER" : "캐시 깨짐", GRAD.ice, false, 1.5);
    return out.join("");
  }
  const t = fxTier(pct); if (t < 0) return "";
  // 12-16 반전(91% 이상에서 5%, 사용자 결정): 진짜 깨짐과 똑같이 시작 → 글씨에 점 둘·물음표가 붙고 떨림 → 무지개로 터짐 → 레전더리
  if (twist && t >= 4) {
    const shards = () => { for (let i = 0; i < 40; i++) { const a = rnd() * 6.283, v = 15 + rnd() * 35; out.push(`<i class="dfx-sh" style="--s:${f1(10 + rnd() * 22)}px;--dx:${f1(Math.cos(a) * v)}vmin;--dy:${f1(Math.sin(a) * v)}vmin;--rot:${Math.round((rnd() - 0.5) * 720)}deg"></i>`); } };
    const fake = combo - 1 > 1 ? "COMBO BREAKER" : "캐시 깨짐", fsub = combo - 1 > 1 ? `콤보 ${combo - 1}에서 끊김` : "";
    shards(); bloom("#9fdcff", 0.4, 0.5);
    banner(fake, GRAD.ice, false, 2.6, { od: 0.05, tr: 2.0, sub: fsub, late: [[".", 0.9], [".", 1.4], ["?", 2.0]] });
    D = 2.6; banner(fake + "..?", GRAD.rain, true, 0.75, { od: 0.15, sub: "" });
    bloom("#ffffff", 0.8, 0.5); P(X, "40%", 120, 34, RB); ring(X, "40%", 0, 50); ring(X, "40%", 195, 35, 0.05);
    D = 3.4;
  }
  if (t === 0) { P(X, Y, 26 + Math.round((pct - 60) * 3), 16, [330, 345, 10]); banner("캐시 히트" + c, GRAD.pink, false, 1.5); }
  else if (t === 1) { P(X, Y, 50, 20, [25, 40, 50]); coins(6 + Math.round((pct - 70) * 1.5)); banner("짤랑!" + c, GRAD.peach, false, 1.5); }
  else if (t === 2) { [30, 50, 70].forEach((x, i) => rocket(x, [40, 48, 30], i * 0.13)); coins(14 + Math.round((pct - 70) * 2)); banner("나이스 캐시" + c, GRAD.gold, false, 1.6); }
  else if (t === 3) { [15, 30, 45, 55, 70, 85].forEach((x, i) => rocket(x, i % 2 ? [45, 35] : [200, 330], i * 0.08)); coins(60 + Math.round((pct - 81) * 8)); P(X, Y, 90, 30, [45, 38, 30]); ring(X, Y, 45, 60); bloom("#ffd166", 0.35, 0.6); banner("CACHE COMBO" + (c || " ×1"), GRAD.gold, false, 1.8); }
  else {
    const perfect = t === 5, n = Math.min(4, Math.max(0, Math.floor((Math.round(pct) - 91) / 2)));
    bloom("#ffffff", 0.95, 0.7);
    out.push(`<i class="dfx-rays" style="--t:${perfect ? 2.4 : 1.5 + n * 0.15}s;--dl:${f1(D)}s"></i>`);
    P(X, Y, 120 + n * 15, 45 + n * 3, RB);
    for (let i = 0; i < (perfect ? 6 : 3 + n); i++) ring(X, Y, RB[i % 5], 60 + i * 14, i * 0.09);
    for (let i = 0; i < (perfect ? 8 : 4 + n); i++) rocket(Math.round(6 + rnd() * 88), [RB[i % 5], RB[(i + 2) % 5]], i * 0.06);
    if (perfect) { for (let i = 0; i < 40; i++) out.push(`<i class="dfx-st" style="--x:${f1(rnd() * 130)}%;--h:${pick(RB)};--dl:${f1(D + 0.3 + i * 0.03)}s"></i>`); bloom("#ff7a9c", 0.5, 0.4, 0.22); bloom("#ffd166", 0.5, 0.4, 0.42); bloom("#7ad0ff", 0.5, 0.4, 0.62); }
    banner((twist ? "반전!! " : "") + (perfect ? "PERFECT CACHE" : "LEGENDARY") + c, GRAD.rain, true, 2.1, twist ? { sub: `…인 줄 알았죠? · ${sub}` } : {});
  }
  return out.join("");
}

// 콤보 세기(순수): 이어진 턴만 센다. 반환 { combo, show:"hit"|"break"|null }
export function nextCombo(combo, { pct, warm }) {
  if (!warm) return { combo, show: null };
  if (pct > 40) return { combo: combo + 1, show: "hit" };
  return { combo: 0, show: combo > 1 ? "break" : null };   // 12-17: 40% 이하는 깨짐(중간 구간 없음)
}

// 리스 화면에 붙이기. 켜져 있을 때만 화면 권한을 쓴다(⚡ 상자와 같은 mainDom).
export const TWIST = 0.2, TWIST_AFTER = 0.1, SEEN_KEY = "dusk.ui.cacheFxTwist";   // 91~99% 반전 확률(12-16 사용자): 처음 20%, 한 번 본 뒤로는 10%. 100%(PERFECT)는 언제나 반전
export function createCacheFx(api, { scheduler = globalThis, life = 3200, rand = Math.random } = {}) {
  let on = false, combo = 0, timer = null, busy = false, seen = false;
  async function load() { try { const v = await api.pluginStorage.getItem(FX_KEY); on = v === "on"; } catch { on = false; } try { seen = (await api.pluginStorage.getItem(SEEN_KEY)) === "1"; } catch { seen = false; } return on; }
  async function set(v) { on = !!v; try { await api.pluginStorage.setItem(FX_KEY, on ? "on" : "off"); } catch { /* 저장만 실패 */ } if (on && typeof api.requestPluginPermission === "function") { try { await api.requestPluginPermission("mainDom"); } catch { /* 권한 없음 */ } } return on; }
  async function paint(html, ms = life) {
    if (!html || busy || typeof api.getRootDocument !== "function") return false;
    busy = true;
    try {
      const doc = await api.getRootDocument(); if (!doc) return false;
      const body = await doc.querySelector("body"); if (!body) return false;
      const old = await doc.querySelector(`[${ATTR}="${BOX_ID}"]`); if (old) { try { await old.remove(); } catch { /* 이미 없음 */ } }
      // 12-17 실기기(Android): head에 따로 넣은 <style>이 먹지 않아 글씨만 왼쪽 위에 찍혔다 → 위치는 직접 붙이고, 스타일은 묶음 안에(맨 앞 <style>은 DOMPurify가 지워서 빈 요소 뒤에)
      const box = await doc.createElement("div"); await box.setAttribute(ATTR, BOX_ID);
      await box.setStyleAttribute(BOX_STYLE);
      await box.setInnerHTML(`<i hidden></i><style>${risuCss(FX_CSS).replace(/<\/style/gi, "<\\/style")}</style>` + html); await body.appendChild(box);
      if (timer !== null) scheduler.clearTimeout(timer);
      timer = scheduler.setTimeout(() => { timer = null; Promise.resolve().then(() => box.remove()).catch(() => {}); }, ms);
      return true;
    } catch { return false; } finally { busy = false; }
  }
  // rec 하나(캐시 기록) → 터뜨리기. pct·warm은 cacheview가 계산해 넘긴다.
  function play({ pct, warm, cached = 0 }) {
    const r = nextCombo(combo, { pct, warm }); combo = r.combo;
    if (!on || !r.show) return null;
    const sub = r.show === "hit" ? `적중률 ${pct}%${cached > 0 ? ` · ${Number(cached).toLocaleString()} 토큰 캐시에서` : ""}` : `콤보 ${r.combo || ""}`.trim();
    const twist = r.show === "hit" && (fxTier(pct) === 5 || (fxTier(pct) >= 4 && rand() < (seen ? TWIST_AFTER : TWIST)));
    if (twist && !seen) { seen = true; Promise.resolve().then(() => api.pluginStorage.setItem(SEEN_KEY, "1")).catch(() => {}); }
    const html = r.show === "break" ? fxHtml({ broke: true, combo: 2 }) : fxHtml({ pct, combo, sub, twist });   // 움직임 줄이기는 FX_CSS의 media가 입자를 숨기고 글씨만 남긴다
    paint(html, twist ? life + 3600 : life);
    return twist ? "twist" : r.show;
  }
  return { load, set, on: () => on, play, paint, test: (pct) => paint(fxHtml({ pct, combo: 3, sub: `적중률 ${pct}% · 미리 보기` })), combo: () => combo };
}
