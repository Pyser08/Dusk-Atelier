// 응답 아래 상자들의 공통 모양 (순수, 12-23 '달' 디자인): 캐시 · 주사위 · 모델 호출.
// 리스 메시지 HTML이라 인라인 스타일만 쓴다. 밤하늘 바탕과 글자색을 함께 정해 리스 테마가 밝든 어둡든 똑같이 읽힌다.
// 바탕·막대·버튼 색은 Dusk에서 고른 포인트 색을 따라간다(data/boxtone.js가 globalThis에 적어 둔다: 캐싱 애드온처럼 따로 묶인 코드도 같은 색을 읽게).
//   달은 어떤 색을 골라도 달빛 그대로.
// 글자 크기는 13(보조) · 15(내용) · 17(제목)만. 줄 이름은 옅게, 내용은 또렷하게.
import { moonPalette, rgbOf } from "./moonpal.js";
export const TONE_KEY = "__duskBoxTone";
export const setBoxTone = (hex) => { globalThis[TONE_KEY] = hex; };
let made = null, madeOf = null;
export function skin() {
  const tone = globalThis[TONE_KEY] ?? "";
  if (made && madeOf === tone) return made;
  madeOf = tone;
  return (made = build(moonPalette(tone)));
}
function build(P) {
  const T = { ink: "#f6f7ff", sub: P.nsub, line: "rgba(255,255,255,.15)", well: `rgba(${rgbOf(P.sky0)},.55)`, gold: "#f2dfb4", ok: "#8fe0b4", warn: "#ffcf96", bad: "#ffb3ab", info: P.ninfo, mid: P.sky4 };
  const BOX = `position:relative;margin:10px 0 0;border-radius:20px;background:radial-gradient(120% 80% at 92% 108%,${P.sky3} 0,rgba(${rgbOf(P.sky3)},0) 70%),linear-gradient(180deg,${P.sky1},${P.sky0});box-shadow:inset 0 0 0 1px rgba(255,255,255,.12);color:${T.ink};font-size:15px;line-height:1.5;letter-spacing:-.01em;text-align:left;word-break:keep-all;overflow-wrap:anywhere;overflow:hidden`;
  const SUM = "cursor:pointer;list-style:none;display:flex;align-items:center;gap:12px;padding:13px 16px;min-height:48px;box-sizing:border-box";
  const SMALL = `font-size:13px;color:${T.sub}`;
  const BTN = `display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:42px;box-sizing:border-box;padding:0 16px;border-radius:999px;background:rgba(255,255,255,.13);box-shadow:inset 0 0 0 1px rgba(255,255,255,.12);border:0;font-family:inherit;font-size:14px;font-weight:600;line-height:1.2;color:${T.ink};cursor:pointer;user-select:none;-webkit-user-select:none;list-style:none`;
  // 여는 표시: 옅은 꺾쇠. 상자를 여닫는 줄임을 알린다
  const chevron = `<span aria-hidden="true" style="flex:none;width:9px;height:9px;margin:-4px 3px 0 4px;border-right:2px solid ${T.sub};border-bottom:2px solid ${T.sub};transform:rotate(45deg)"></span>`;
  // 작은 달: p(0~1)만큼 찬다. 그림 파일 없이 색으로만 그린다(답마다 붙는 상자라 가볍게)
  const moon = (p, size = 40) => {
    const v = Math.max(0, Math.min(1, Number(p) || 0)), dx = Math.round(-5 - 102 * v), dy = Math.round(-3 - 30 * v);
    const crater = (x, y, s, a) => `radial-gradient(circle at ${x}% ${y}%,rgba(178,148,92,${a}) 0,rgba(178,148,92,${a}) ${s}%,rgba(178,148,92,0) ${s + 1.5}%)`;
    return `<span aria-hidden="true" style="position:relative;flex:none;display:block;width:${size}px;height:${size}px;border-radius:50%;overflow:hidden;background:${crater(34, 30, 9, 0.42)},${crater(62, 24, 5, 0.34)},${crater(68, 56, 12, 0.36)},${crater(38, 66, 7, 0.4)},${crater(52, 82, 4, 0.3)},radial-gradient(circle at 36% 30%,#fffaf0,#f1e2bd 62%,#d8c08c);box-shadow:0 0 18px -4px rgba(242,223,180,${(0.15 + v * 0.6).toFixed(2)})"><span style="position:absolute;left:-1px;top:-1px;width:${size + 2}px;height:${size + 2}px;border-radius:50%;background:${P.sky2};transform:translate(${dx}%,${dy}%)"></span></span>`;
  };
  const chip = (txt, col = T.sub) => `<span style="display:inline-flex;align-items:center;padding:2px 10px;border-radius:999px;font-size:13px;font-weight:600;line-height:1.55;color:${col};box-shadow:inset 0 0 0 1px currentColor;white-space:nowrap">${txt}</span>`;
  // 이름 위, 내용 아래 한 줄. 좁은 폰에서도 두 칸으로 눌리지 않는다
  const item = (k, v, col = "") => `<div style="padding:10px 0;border-top:1px solid ${T.line}">${k ? `<div style="${SMALL};margin-bottom:1px">${k}</div>` : ""}<div style="font-size:15px${col ? `;color:${col}` : ""}">${v}</div></div>`;
  // 영수증 줄: 이름과 내용은 왼쪽, 값은 오른쪽. 값은 절대 꺾이지 않는다
  const bill = (k, sub, v, { big = false, col = "", top = true } = {}) => `<div style="display:flex;align-items:baseline;gap:14px;padding:${big ? "11px" : "9px"} 0;${top ? `border-top:1px solid ${T.line}` : ""}"><div style="flex:1 1 auto;min-width:0"><span style="font-size:15px;font-weight:${big ? 600 : 500}${col ? `;color:${col}` : ""}">${k}</span>${sub ? `<div style="${SMALL}">${sub}</div>` : ""}</div><span style="flex:none;font-size:${big ? 20 : 15}px;font-weight:${big ? 600 : 500};font-variant-numeric:tabular-nums;white-space:nowrap${col ? `;color:${col}` : ""}">${v}</span></div>`;
  const note = (html, col = T.warn) => `<div style="margin:10px 0 0;padding:11px 14px;border-radius:14px;background:${T.well};font-size:14px"><div style="display:flex;gap:10px"><span aria-hidden="true" style="flex:none;width:8px;height:8px;margin-top:7px;border-radius:50%;background:${col}"></span><div style="flex:1 1 auto;min-width:0">${html}</div></div></div>`;
  // 알약(로어북·주사위·모델 호출): 캐시 상자 아래에 한 줄로 늘어서고, 누르면 그 알약 아래로 카드가 펼쳐진다.
  //   details를 글자처럼(inline-block) 흘려 두면 닫혔을 땐 알약 폭, 열리면 줄 전체 폭이 된다(인라인 스타일에는 [open] 규칙을 못 쓴다)
  const pill = (kind, ico, label, body) => `\n\n<details x-dusk="${kind}" style="display:inline-block;vertical-align:top;max-width:100%;margin:8px 6px 0 0;font-size:15px;line-height:1.5;letter-spacing:-.01em;text-align:left;word-break:keep-all;overflow-wrap:anywhere"><summary style="cursor:pointer;list-style:none;display:inline-flex;align-items:center;gap:8px;max-width:100%;min-height:40px;box-sizing:border-box;padding:0 15px 0 ${ico ? 9 : 15}px;border-radius:999px;background:linear-gradient(180deg,${P.sky2},${P.sky1});box-shadow:inset 0 0 0 1px rgba(255,255,255,.14);color:${T.ink};font-size:14px;font-weight:600;white-space:nowrap">${ico}<span style="overflow:hidden;text-overflow:ellipsis">${label}</span></summary><div style="${BOX};margin-top:8px;padding:4px 16px 14px"><div aria-hidden="true" style="width:900px;max-width:100%;height:0"></div>${body}</div></details>`;   // 900px 칸: 펼친 카드가 글 길이와 상관없이 줄 전체 폭이 되게
  const glyph = (inner) => `<span aria-hidden="true" style="position:relative;flex:none;width:22px;height:22px">${inner}</span>`;
  return { P, T, pill, glyph, BOX, SUM, SMALL, BTN, chevron, moon, chip, item, bill, note };
}
