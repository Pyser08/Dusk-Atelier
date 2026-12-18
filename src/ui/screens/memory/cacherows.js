// 12-11 홈 '캐시·PDF' 위젯(사용자 지시): 흩어져 있던 캐시·PDF 설정을 한 상자에. 값은 장기 기억 설정과 같다(어디서 바꿔도 같은 값).
// 12-17 캐시 적중 이펙트 스위치도 ⚡ 상자 줄 아래에(사용자: 장기기억 화면과 둘 다)
// 신고 #156: '캐시 맞춤'을 시험용으로 꺼 둔 채 캐시가 안 된다고 알려 왔다 → 꺼져 있으면 맨 위에 알린다.
import { h } from "../../dom.js";
import { note } from "../../kit.js";
import { cacheFitRow, cacheBoxRow, cacheFxRow, appendRow, fixedFrontRow, liftPostRow, autoFitRow, cacheAllRow, keepAliveRow, trimLimitRow } from "./guidesui.js";
import { quickTopRows } from "./quickrows.js";

export function cacheRows(ctx, memory) {
  if (!memory?.store?.getIndex) return null;
  const box = h("div", { style: "display:contents" });
  const fitOff = () => ctx?.memory?.cacheView?.fitOn?.() === false;
  const warn = h("div", { hidden: !fitOff() }, note("warn", "캐시 맞춤이 꺼져 있어요. 매 턴 바뀌는 Dusk 글(기억·위키)이 통째로 맨 뒤에 붙어 캐시가 덜 걸려요. 시험 중이 아니면 켜 두세요."));
  memory.store.getIndex().then((idx) => {
    const save = (fn) => memory.store.updateIndex((i) => { fn(i.settings); }).then(() => ctx.toast?.("저장했어요. 다음 요청부터 적용돼요.")).catch((e) => ctx.toast?.(e?.message ?? String(e), { error: true }));
    const fit = cacheFitRow(ctx);
    // 캐시 맞춤을 바꾸면 경고도 바로 따라 바뀐다(저장은 cacheFitRow가 함)
    fit?.querySelector?.("[role=switch]")?.addEventListener("click", () => setTimeout(() => { warn.hidden = !fitOff(); }, 0));
    box.addEventListener?.("click", (e) => { if (e.target?.closest?.('[data-ckey="all"]')) setTimeout(() => { warn.hidden = !fitOff(); }, 0); });
    box.append(warn, cacheAllRow(idx, save, ctx, { details: [fit, autoFitRow(idx, save, ctx), appendRow(idx, save, ctx), fixedFrontRow(idx, save, ctx), liftPostRow(idx, save, ctx)] }), trimLimitRow(idx, save), keepAliveRow(idx, save, ctx), ...[cacheBoxRow(ctx), cacheFxRow(ctx)].filter(Boolean));   // 12-16 토글 하나로
    const pdf = quickTopRows(ctx, memory); if (pdf) box.append(pdf);
    // 줄이 늦게 붙으므로 상자의 '아래에 설정이 더 있어요' 표시를 다시 맞춘다(PDF 줄도 한 번 더 늦게 붙음)
    for (const ms of [0, 300]) setTimeout(() => box.parentElement?.closest?.(".rb-qs-scroll")?.dispatchEvent(new Event("scroll")), ms);
  }).catch(() => {});
  return box;
}
