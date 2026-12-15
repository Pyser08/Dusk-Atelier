// #219 릴름에서 열기: 리스 화면에 링크 판을 띄운다(플러그인 창은 이동·새 창을 못 함). 화면 권한이 없거나 실패하면 주소를 복사해 알려 준다
import { appOrigin, realmLinks } from "../engine/realmopen.js";
let open = null;
async function close() { const o = open; open = null; if (!o) return; for (const [n, id] of o.ls) try { await n.removeEventListener("click", id); } catch { /* 이미 없음 */ } try { await o.panel.remove(); } catch { /* 이미 없음 */ } }
export async function showRealmLinks(api, { id, name = "" }, { toast = () => {}, copy = (t) => navigator.clipboard?.writeText(t) } = {}) {
  const L = realmLinks(id, appOrigin()); if (!L) { toast("이 캐릭터는 릴름 번호를 찾지 못했어요."); return false; }
  await close();
  let doc = null; try { doc = typeof api?.getRootDocument === "function" ? await api.getRootDocument() : null; } catch { doc = null; }
  const body = doc ? await doc.querySelector("body").catch(() => null) : null;
  if (!body) { try { await copy(L.app || L.site); toast("리스 화면 권한이 없어 릴름 주소를 복사했어요. 주소창에 붙여 넣어 열어 주세요."); } catch { toast(`릴름 주소: ${L.app || L.site}`); } return false; }
  const ls = [], el = async (tag, text, css) => { const n = await doc.createElement(tag); if (text) await n.setTextContent(text); if (css) await n.setStyleAttribute(css); return n; };
  const panel = await el("div", "", "position:fixed!important;z-index:2147483647!important;left:50%!important;bottom:24px!important;transform:translateX(-50%)!important;width:min(420px,calc(100vw - 32px))!important;box-sizing:border-box!important;padding:18px!important;border-radius:16px!important;background:#1f1d24!important;color:#f3eefa!important;box-shadow:0 8px 40px #0008!important;font:15px/1.5 system-ui,sans-serif!important;display:grid!important;gap:10px!important");
  await panel.appendChild(await el("b", `릴름 · ${String(name || id).slice(0, 60)}`));
  const link = async (href, text, sub) => { const a = doc.createAnchorElement(href); await a.setTextContent(text); await a.setStyleAttribute("display:block!important;padding:11px!important;text-align:center!important;border-radius:10px!important;background:#7b5cff!important;color:#fff!important;text-decoration:none!important"); await panel.appendChild(a); if (sub) await panel.appendChild(await el("small", sub, "opacity:.75")); };
  try {
    if (L.app) await link(L.app, "리스 안에서 열기", "리스가 새로 열리면서 이 캐릭터의 릴름 창이 떠요. 쓰던 화면은 닫혀요(저장은 리스가 해요).");
    await link(L.site, "릴름 사이트 열기 ↗", "");
  } catch { await close(); try { await copy(L.app || L.site); toast("링크를 띄우지 못해 릴름 주소를 복사했어요."); } catch { toast(`릴름 주소: ${L.app || L.site}`); } return false; }
  const x = await el("button", "닫기", "padding:9px!important;border-radius:10px!important;background:#ffffff1a!important;color:inherit!important;border:0!important");
  ls.push([x, await x.addEventListener("click", () => { void close(); })]); await panel.appendChild(x);
  open = { panel, ls }; await body.appendChild(panel);
  toast("리스 화면 아래에 릴름 링크를 띄웠어요.");
  return true;
}
