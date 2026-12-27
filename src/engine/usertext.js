// {{user}}를 이름으로(순수). 이름 뒤 조사(와/과·이/가·은/는·을/를)는 받침에 맞춘다. 화면(username.js)과 루네(runeask.js)가 같이 쓴다.
const hasBatchim = (w) => { const c = String(w).trim().slice(-1).charCodeAt(0); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 > 0; };
const PAIRS = { 와: ["과", "와"], 과: ["과", "와"], 이: ["이", "가"], 가: ["이", "가"], 은: ["은", "는"], 는: ["은", "는"], 을: ["을", "를"], 를: ["을", "를"] };
export const isUserTag = (s) => /^\{\{user\}\}$/i.test(String(s ?? "").trim());
export function nameUser(s, name) {
  const b = hasBatchim(name);
  return String(s ?? "").replace(/\{\{user\}\}(와|과|이|가|은|는|을|를)?/gi, (_, p) => name + (p ? PAIRS[p][b ? 0 : 1] : ""));
}
// 되돌리기: AI가 이름으로 고쳐 쓴 글을 저장할 때 다시 {{user}}로. 이름만 떨어져 있거나 조사가 붙은 것만(‘하나’ 같은 흔한 낱말을 건드리지 않게)
export function tagUser(s, name) {
  const n = String(name ?? "").trim(); if (n.length < 2) return String(s ?? "");
  const esc = n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return String(s ?? "").replace(new RegExp(`(?<![\\p{L}\\p{N}])${esc}(?=(?:이랑|랑|와|과|이|가|은|는|을|를|의|도|에게|에게서|한테|께|께서|님|씨|야|아)?(?![\\p{L}\\p{N}]))`, "gu"), "{{user}}");
}
