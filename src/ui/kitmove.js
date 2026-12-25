// 떠 있는 달의 ‘버튼 자리 옮기기’(12-25): 지금 입힌 꾸미기의 버튼을 채팅 화면 위에서 바로 끌어 옮긴다.
// 투명한 Dusk 창을 리스 위에 띄우고 그 위에 손잡이(risuskin-edit.js)를 그린다. 자리를 재고 입히는 일은 kits.mover()가 한다.
import { openSkinEdit } from "../data/risuskin-edit.js";
/** Lucide(ISC) move */
export const MOVE_PIC = '<path d="M12 2v20"/><path d="m15 19-3 3-3-3"/><path d="m19 9 3 3-3 3"/><path d="M2 12h20"/><path d="m5 9-3 3 3 3"/><path d="m9 5 3-3 3 3"/>';
const light = (hex) => { const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(hex ?? ""); return !!m && 0.299 * parseInt(m[1], 16) + 0.587 * parseInt(m[2], 16) + 0.114 * parseInt(m[3], 16) > 140; };
let on = false;
/** over(fn): 리스 위에 투명한 창을 띄우고 fn이 끝나면 내린다. pick(): 입힌 꾸미기가 없을 때. 옮기기를 마쳤으면 true */
export async function moveButtons({ kits, over, say = () => {}, pick = () => {}, edit = openSkinEdit }) {
  if (on) return false; on = true;
  try {
    const m = await kits.mover(); if (!m.ok) { if (m.why === "chat") say("채팅을 하나 연 다음에 눌러 주세요"); else { say("먼저 꾸미기를 하나 입혀 주세요"); await pick(); } return false; }
    let bad = null; const keep = (e) => { bad = e; };
    // 옮기는 동안 이 창에는 손잡이만 보인다: 뒤에 숨겨 둔 Dusk 화면 가운데 스스로 보이게 정한 것들이 비쳤다.
    // 밝고 어두움(color-scheme)이 리스와 다르면 브라우저가 창을 불투명하게 칠해 채팅이 안 보인다
    const only = document.createElement("style"); only.textContent = "body>:not(.dke){display:none!important}html,body{background:transparent!important" + (m.scheme ? `;color-scheme:${m.scheme}!important}` : "}"); document.head.append(only);
    await over(() => new Promise((end) => { try { edit({ rects: m.rects, apply: (p) => m.apply(p).catch(keep), done: (p) => { m.done(p).catch(keep).finally(end); } }, { pos: m.pos, base: m.base, dark: !light(m.c.bg), accent: m.c.accent, on: m.c.on }); } catch (e) { keep(e); end(); } })).finally(() => only.remove());
    if (bad) say(`버튼을 옮기지 못했어요: ${bad?.message ?? bad}`); return !bad;
  } finally { on = false; }
}
