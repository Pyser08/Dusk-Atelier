// 2.4.0 퍼스널 컬러: 인물마다 색 1개(+이름·이유). 보조 모델이 처음 볼 때 같이 정하고(추가 호출 없음), 사용자가 바꾸면 그게 우선.
// 화면 전용(요청에 안 넣음 → 캐시 영향 없음). 너무 어둡거나 밝은 색은 범위 안으로 보정해 밝은/진한 두 단계로 쓴다(어두운 배경 6종에서 글씨 대비 유지).
import { nk } from "./memextra.js";

const HEX = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i;
export function parseHex(v) {
  const m = String(v ?? "").trim().match(HEX); if (!m) return null;
  const s = m[1].length === 3 ? m[1].split("").map((c) => c + c).join("") : m[1];
  return "#" + s.toLowerCase();
}
function toHsl(hex) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l * 100];
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const hue = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [hue * 60, s * 100, l * 100];
}
function toHex(h, s, l) {
  s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))))).toString(16).padStart(2, "0");
  return `#${f(0)}${f(8)}${f(4)}`;
}
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
// 보정: 채도 35~85, 밝은 단계 밝기 66~78, 진한 단계 42~56 — 어두운 배경 위 글씨·막대가 잘 보이게
export function tonesOf(hex) {
  const c = parseHex(hex); if (!c) return null;
  const [h, s0, l0] = toHsl(c), s = clamp(s0 || 50, 35, 85);
  return { base: c, light: toHex(h, s, clamp(l0 + 12, 66, 78)), dark: toHex(h, s, clamp(l0, 42, 56)), hue: Math.round(h) };
}
// 이름 → 색 기록({c, name, why, by}). 없으면 null
export function colorOf(folder, names) {
  const box = folder?.extra?.pcolor ?? {};
  for (const n of [].concat(names ?? [])) { const x = box[nk(n)]; if (x?.c) return x; }
  return null;
}
// 저장(사용자가 고르면 by:"user" — AI가 다시 덮지 않음)
export function setColor(folder, name, { c, label = "", why = "", by = "user" } = {}) {
  const hex = parseHex(c); if (!hex || !name) return false;
  folder.extra ??= {}; folder.extra.pcolor ??= {};
  folder.extra.pcolor[nk(name)] = { c: hex, name: String(label).slice(0, 20), why: String(why).slice(0, 60), by, at: Date.now() };
  return true;
}
