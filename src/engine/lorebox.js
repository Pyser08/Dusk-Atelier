// 응답 아래 '로어북 n' 알약 (순수, 12-23 lorelog.js에서 모양만 옮김). list = 토글이 아닌 것, tog = 토글 로어북
import { skin } from "./boxskin.js";
import { hardName } from "./hardtext.js";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export function lorePill(normal, tog, how) {
  const { T, SMALL, pill, glyph } = skin();
  const row = (x) => `<div style="display:flex;gap:12px;align-items:baseline;padding:9px 0;border-top:1px solid ${T.line}"><span style="flex:1 1 auto;min-width:0;font-size:15px;font-weight:500">${hardName(x.n)}<span style="display:block;${SMALL}">${esc(x.s)}</span></span><span style="flex:0 1 auto;max-width:55%;min-width:0;overflow-wrap:anywhere;text-align:right;font-size:14px;color:${T.gold}">${esc(x.w)}</span></div>`;
  const rows = normal.length || tog.length ? normal.map(row).join("") + (tog.length ? `<div style="padding:14px 0 6px;font-size:15px;font-weight:600">토글 로어북 ${tog.length}개</div>${tog.map(row).join("")}` : "") : `<div style="padding:9px 0;color:${T.sub}">들어간 로어북이 없어요</div>`;
  const book = glyph(`<span style="position:absolute;left:2px;top:4px;width:8px;height:13px;border:2px solid ${T.gold};border-right:0;border-radius:4px 0 0 4px;box-sizing:content-box;width:7px;height:11px"></span><span style="position:absolute;right:2px;top:4px;border:2px solid ${T.gold};border-radius:0 4px 4px 0;box-sizing:content-box;width:7px;height:11px"></span>`);
  return pill("lore", book, `로어북 ${normal.length}${tog.length ? `, 토글 ${tog.length}` : ""}`, `<div style="padding:10px 0 11px;font-size:17px;font-weight:600">로어북 ${normal.length}개</div>${rows}<div style="${SMALL};padding-top:9px;border-top:1px solid ${T.line}">${how}. 더 보기: Dusk → 도구 → 로어북 로그</div>`);
}
