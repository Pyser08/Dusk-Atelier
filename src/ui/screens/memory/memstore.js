// 장기기억 애드온이 업데이트되며 다시 켜지는 사이(ctx.memory가 잠깐 비는 때) 버튼을 눌러도 오류 대신 안내
import { linesIn, goneLines } from "../../../engine/forget.js";
const made = new WeakMap();
export function memStore(ctx) {
  const M = ctx?.memory, st = M?.store;
  if (st) { let w = made.get(st); if (!w) made.set(st, w = forgetting(st, () => M.injector, () => M.fork)); return w; }
  const err = new Error("장기 기억이 다시 켜지는 중이에요. 잠시 뒤 다시 눌러 주세요."); err.soft = true; throw err;
}
// 12-25 화면에서 고친 저장만 이 길을 지난다(자동 기록·정리는 저장소를 바로 쓴다 — 그때마다 빼면 캐시가 자주 깨진다).
// 사라진 글을 알려 앞에 보낸 글(캐시 엔진)과 늦을 때 다시 쓰는 기억 묶음(주입기)에서도 빼게 한다. 실패해도 저장은 그대로다
export function forgetting(st, injOf, forkOf = () => null) {
  const tell = async (key, prefix, gone) => { const I = injOf(), T = I?.gemTail; for (const f of [() => I?.dropBlock?.(key, prefix), () => (prefix ? T?.forgetAll?.(key) : T?.forget?.(key, gone))]) try { await f(); } catch (e) { console.log(`[Dusk Atelier] 지운 기억을 보낸 글에서 빼지 못함: ${e?.message ?? e}`); } };
  const w = Object.create(st);
  w.updateFolder = async (chaId, chatId, fn, ...rest) => {
    let gone = []; const r = await st.updateFolder(chaId, chatId, async (f, idx) => { const was = linesIn(f), v = await fn(f, idx); gone = goneLines(was, linesIn(f)); return v; }, ...rest);
    if (gone.length) await tell(`${chaId}|${chatId}`, false, gone); return r;
  };
  w.deleteFolder = async (chaId, chatId) => {
    // 신고 #378·#379: 원본과 아직 한 번호를 쓰는 분기에서 지우면 원본의 기억이 사라진다
    if (forkOf()?.sharedKey?.(chaId, chatId)) { const e = new Error("분기한 채팅의 기억을 아직 원래 채팅과 나누지 못해 지우지 않았어요. 답변이 끝난 뒤 다시 눌러 주세요."); e.soft = true; throw e; }
    const r = await st.deleteFolder(chaId, chatId); await tell(`${chaId}|${chatId}`, false, null); return r; };
  w.deleteBot = async (chaId) => { const r = await st.deleteBot(chaId); await tell(`${chaId}|`, true); return r; };
  w.resetAll = async () => { const r = await st.resetAll(); await tell("", true); return r; };
  return w;
}
