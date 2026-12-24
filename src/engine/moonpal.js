// '달' 디자인의 색 계산 (순수, 12-23): 고른 포인트 색 하나 → 밤하늘 다섯 단 · 종이 · 글자 · 버튼 색 전부.
// 밝기를 OKLCH로 다뤄 어떤 색을 골라도 글자 대비가 지켜진다(until). 앱 화면(ui/moon)과 채팅 상자(boxskin)가 같이 쓴다.
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const gam = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const lum = (h) => rgb(h).map(lin).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
export const rgbOf = (h) => rgb(h).map((v) => Math.round(v * 255)).join(",");
export function toOk(hex) {
  const [r, g, b] = rgb(hex).map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(A, B), ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360];
}
const raw = (L, C, H) => {
  const a = C * Math.cos((H * Math.PI) / 180), b = C * Math.sin((H * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
};
export function okHex(L, C, H) {   // 화면이 못 내는 색이면 채도를 줄인다
  const ok = (c) => raw(L, c, H).every((v) => v > -0.0005 && v < 1.0005);
  if (!ok(C)) { let lo = 0, hi = C; for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; if (ok(m)) lo = m; else hi = m; } C = lo; }
  return "#" + raw(L, C, H).map((v) => Math.round(gam(Math.min(1, Math.max(0, v))) * 255).toString(16).padStart(2, "0")).join("");
}
// 바탕과의 대비가 need가 될 때까지 밝기를 옮긴다(dir: 1 밝게, -1 어둡게)
export function until(L, C, H, bg, need, dir) { let c = okHex(L, C, H); for (let i = 0; i < 90 && contrast(c, bg) < need; i++) { L += dir * 0.008; c = okHex(L, C, H); } return c; }

export const MOON_POINT = "#3b82f6";   // 고른 적이 없는 사람의 기본색
const HEX = /^#[0-9a-f]{6}$/i, memo = new Map();
export function moonPalette(pick, dark = false) {
  const p = HEX.test(String(pick ?? "")) ? String(pick).toLowerCase() : MOON_POINT, key = `${p}${dark ? "d" : "l"}`;
  if (memo.has(key)) return memo.get(key);
  const [, c, h] = toOk(p), gray = c < 0.03, k = gray ? 0.07 : Math.min(1.06, Math.max(0.5, c / 0.18)), W = "#ffffff", ck = Math.min(1, k);
  const d = ((290 - h + 540) % 360) - 180, N = (t) => (h + d * t + 360) % 360, warm = !gray && h > 14 && h < 116;   // 밤 쪽은 해가 진 뒤처럼 남색으로 기운다
  const L = dark ? [0.155, 0.19, 0.25, 0.33, 0.47] : [0.225, 0.275, 0.345, 0.44, 0.62], C = dark ? [0.045, 0.06, 0.085, 0.11, 0.135] : [0.068, 0.088, 0.112, 0.14, 0.165];
  const S = L.map((l, i) => okHex(l + (warm ? [0, 0, 0.01, 0.05, 0.08][i] * (dark ? 0.5 : 1) : 0), C[i] * k * (warm ? 1.18 : 1), N((warm ? [0.52, 0.47, 0.38, 0.2, 0] : [0.4, 0.34, 0.24, 0.12, 0])[i])));
  const low = dark ? okHex(0.225, 0.014 * ck, h) : okHex(0.972, 0.006 * ck, h), low2 = dark ? okHex(0.285, 0.02 * ck, h) : okHex(0.932, 0.014 * ck, h);
  const v = {
    sky0: S[0], sky1: S[1], sky2: S[2], sky3: S[3], sky4: S[4], gold: "#ecd9ae", deep: okHex(0.23, 0.06 * k, N(0.35)),
    paper: dark ? okHex(0.178, 0.016 * ck, h) : W, low, low2, line: dark ? okHex(0.27, 0.016 * ck, h) : okHex(0.925, 0.009 * ck, h),
    ink: dark ? okHex(0.955, 0.006 * ck, h) : okHex(0.2, 0.025 * ck, h),
    sub: dark ? until(0.78, 0.02 * ck, h, low2, 6, 1) : until(0.47, 0.025 * ck, h, low2, 5.6, -1),   // 12-23 읽기 쉽게: 견본보다 대비를 한 단 올렸다
    mute: dark ? until(0.7, 0.02 * ck, h, low, 4.6, 1) : until(0.54, 0.025 * ck, h, low, 4.6, -1),
    fill: until(dark ? 0.54 : 0.48, 0.155 * k, N(0.03), W, 5.2, -1), onf: W,
    blue: dark ? until(0.76, 0.11 * k, h, low, 5, 1) : until(0.5, 0.16 * k, N(0.03), low, 5, -1), trk: "",
    off: dark ? okHex(0.44, 0.02 * ck, h) : until(0.66, 0.022 * ck, h, W, 3.05, -1), offk: dark ? okHex(0.56, 0.022 * ck, h) : okHex(0.56, 0.025 * ck, h),
    warn: warm ? (dark ? "#ff9d94" : "#a8321f") : dark ? "#f0b57c" : "#8a4a10", danger: dark ? "#ff9d94" : "#b3261e", okc: dark ? "#7ed3a5" : "#1f7a4d",
  };
  v.trk = v.fill;
  if (warm) {   // 따뜻한 색은 진하게 하면 빨강·갈색이 되므로 버튼은 고른 색을 살리고 글자를 짙게
    const l = h > 62 ? 0.79 : 0.72;
    v.fill = okHex(l, 0.16 * k, h); v.onf = okHex(0.23, 0.06, h - 14); v.trk = until(0.62, 0.175 * k, h, "#e6d3a6", 3.1, -1);
    v.blue = dark ? until(0.78, 0.11 * k, h, low, 5, 1) : until(0.56, 0.15 * k, h, low, 4.8, -1);
  }
  // 밤하늘 위의 글자: 가장 밝은 바탕(sky3)에서도 읽히게
  v.nsub = until(0.84, 0.045 * ck, h, S[3], 5, 1); v.ninfo = until(0.82, 0.09 * ck, h, S[3], 4.8, 1);
  memo.set(key, v);
  return v;
}
