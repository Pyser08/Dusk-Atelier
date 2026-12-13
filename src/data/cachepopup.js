// 12-13 사용자 결정: 리스 화면 한가운데에 '캐싱 애드온을 설치해 주세요' 창을 한 번 띄운다. 장기기억을 켜 둔 사람에게만(캐싱은 장기기억에 끼워 쓴다).
// 답(설치·나중에)을 누르면 다시 안 뜬다. 설치에 실패하면 창을 남겨 다시 누를 수 있다. 리스 화면 권한이 없으면 false(부른 쪽이 다른 알림으로).
import { listen, removeWith } from "./domlisten.js";
export const CACHE_POPUP_KEY = "dusk.ui.cachePopup.v1";
const BTN = (primary) => `cursor:pointer;min-height:42px;padding:0 18px;border-radius:999px;font-size:14px;font-weight:700;font-family:inherit;border:1px solid ${primary ? "transparent" : "rgba(255,255,255,.22)"};background:${primary ? "linear-gradient(135deg,#4f7cf7,#7c5cf0)" : "transparent"};color:#fff;`;
export async function needCachePopup(api, addons) {
  const answered = await Promise.resolve(api.pluginStorage.getItem(CACHE_POPUP_KEY)).catch(() => null); if (answered) return false;
  const idx = await addons.getIndex(); return !!idx.memory && idx.memory.on !== false && !idx.cache;
}
export async function showCachePopup(api, { addons, toast = () => {}, log = () => {} }) {
  if (typeof api.getRootDocument !== "function") return false;
  if (typeof api.requestPluginPermission === "function" && !(await api.requestPluginPermission("mainDom"))) return false;
  const root = await api.getRootDocument(); if (!root) return false;
  for (let i = 0; i < 4; i++) { const old = await root.querySelector('[x-dusk="cachepopup"]'); if (!old) break; await old.remove(); }
  const el = async (tag, css, text) => { const e = await root.createElement(tag); await e.setStyleAttribute(css); if (text) await e.setTextContent(text); return e; };
  const wrap = await el("div", "position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;background:rgba(8,7,16,.55);font-family:system-ui,sans-serif;");
  await wrap.setAttribute("x-dusk", "cachepopup");
  const card = await el("div", "box-sizing:border-box;width:min(400px,100%);max-height:100%;overflow:auto;padding:22px 20px 18px;border-radius:20px;border:1px solid #6a43d6;background:linear-gradient(135deg,#1b1930,#26204a);box-shadow:0 18px 50px rgba(0,0,0,.55);color:#ecebf6;word-break:keep-all;");
  const body = await el("div", "margin-top:8px;font-size:14px;line-height:1.65;color:#d3d0ea;", "캐싱 기능을 따로 애드온으로 만들었어요. 캐싱만 따로 업데이트하고, 문제가 생기면 캐싱만 끌 수 있어요.");
  const more = await el("div", "margin-top:8px;font-size:12.5px;line-height:1.6;color:#a9a5cc;", "설치하지 않아도 장기기억에 든 캐싱은 그대로 작동해요. 나중에 Dusk 홈 → 애드온에서도 설치할 수 있어요.");
  const row = await el("div", "display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;margin-top:18px;");
  const offs = []; let busy = false, closed = false;
  const close = async () => { if (closed) return; closed = true; await removeWith(wrap, offs); };
  const answer = (v) => Promise.resolve(api.pluginStorage.setItem(CACHE_POPUP_KEY, v)).catch((e) => log("답 저장 실패", e?.message ?? e));
  const later = await el("button", BTN(false), "나중에"), go = await el("button", BTN(true), "설치하기");
  await listen(later, "click", async () => { if (busy) return; await answer("later"); await close(); }, offs);
  await listen(go, "click", async () => {
    if (busy) return; busy = true;
    try {
      await go.setTextContent("설치하는 중…");
      await addons.check({ force: true, fresh: true });   // 장기기억이 옛 버전이면 먼저 올린다
      await addons.install("cache"); await answer("installed"); await close(); toast("캐싱 애드온을 설치했어요. 바로 작동해요.");
    } catch (e) { busy = false; log("설치 실패", e?.message ?? e); await body.setTextContent(`설치하지 못했어요: ${String(e?.message ?? e).slice(0, 120)}`); await go.setTextContent("다시 시도"); }
  }, offs);
  await row.appendChild(later); await row.appendChild(go);
  for (const x of [await el("div", "font-size:18px;font-weight:800;line-height:1.4;", "⚡ 캐싱 애드온을 설치해 주세요"), body, more, row]) await card.appendChild(x);
  await wrap.appendChild(card); await (await root.querySelector("body") || root).appendChild(wrap);
  return true;
}
