// 신고 #320-1: 편집기를 열어 둔 사이 같은 봇·모듈의 같은 칸(로어북·정규식 등)이 다른 곳에서 바뀌면, 저장이 그 내용을 통째로 덮어 지웠다.
//   저장 직전에 다시 읽은 값이 '열 때의 값'과 다르고, 나도 그 칸을 고쳤으면 멈추고 알린다. 서로 다른 칸을 고쳤으면 그대로 합쳐 저장한다.
import { stableJson } from "./util.js";

const NAMES = { lorebook: "로어북", regex: "정규식", trigger: "트리거", assets: "에셋" };
// 리스가 채팅을 열 때 스스로 채우는 기본값(빈 칸·꺼짐·판 번호 등)은 '바뀜'으로 치지 않는다
const SELF = new Set(["id", "bookVersion", "loreCache", "extentions", "extensions"]);
const lean = (v) => {
  if (Array.isArray(v)) return v.map(lean);
  if (!v || typeof v !== "object") return v;
  const o = {};
  for (const [k, x] of Object.entries(v)) {
    if (SELF.has(k) || x == null || x === "" || (x === false && k !== "enabled") || (k === "activationPercent" && Number(x) === 100) || (k === "mode" && x === "normal")) continue;
    const y = lean(x); if (y && typeof y === "object" && !Array.isArray(y) && !Object.keys(y).length) continue;
    o[k] = y;
  }
  return o;
};
const sig = (v) => stableJson(v == null || v === "" || (Array.isArray(v) && !v.length) ? null : lean(v));
/** 나도 고치고 다른 곳에서도 바뀐 칸 → [{ key, label }] */
export function editConflicts(original, draft, fresh, { labels = {}, skip = [] } = {}) {
  const out = [], no = new Set(["id", "chaId", ...skip]);
  for (const k of new Set([...Object.keys(original ?? {}), ...Object.keys(draft ?? {})])) {
    if (no.has(k)) continue;
    const o = sig(original[k]), m = sig(draft[k]), f = sig(fresh?.[k]);
    if (m !== o && f !== o && f !== m) out.push({ key: k, label: NAMES[k] ?? labels[k] ?? k });
  }
  return out;
}
export class EditConflict extends Error {
  constructor(list) { super(`편집하는 사이 다른 곳에서 바뀐 내용이 있어요: ${list.map((x) => x.label).join(", ")}`); this.name = "EditConflict"; this.list = list; }
}
export function guardEdit(original, draft, fresh, opt) { const l = editConflicts(original, draft, fresh, opt); if (l.length) throw new EditConflict(l); }

// 같은 봇·모듈의 편집기는 하나만: 여는 중이면 그것을 기다리고, 열려 있으면 앞으로 가져온다
// 신고 #323-13: 닫은 편집기(편집하던 내용·원본)를 계속 붙잡았다 → 다 열린 뒤엔 창에 매달아 두고 약하게만 기억한다(창이 화면에 있는 동안은 창이 붙잡는다)
const OPEN = new Map(), HANDLE = Symbol("handle"), weak = (hd) => { if (typeof WeakRef !== "function") return Promise.resolve(hd); try { hd.panel[HANDLE] = hd; } catch { return Promise.resolve(hd); } const w = new WeakRef(hd.panel); return { catch: () => Promise.resolve(w.deref()?.[HANDLE] ?? null) }; };
export async function openOnce(key, startTab, open) {
  const cur = OPEN.get(key);
  if (cur) {
    const hd = await cur.catch(() => null);
    if (hd?.panel?.isConnected) { hd.front?.(startTab); return hd; }
    if (OPEN.get(key) !== cur) return openOnce(key, startTab, open);   // 기다리는 사이 다른 누름이 새로 열었다
  }
  const p = Promise.resolve().then(open); OPEN.set(key, p);
  try { const hd = await p; if (OPEN.get(key) === p) { if (hd?.panel) OPEN.set(key, weak(hd)); else OPEN.delete(key); } return hd; }
  catch (e) { if (OPEN.get(key) === p) OPEN.delete(key); throw e; }
}
