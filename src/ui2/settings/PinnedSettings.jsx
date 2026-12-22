/** @jsxRuntime automatic */
// 홈 꺼내는 판의 '즐겨찾기'(12-20 5단계): 새 설정에서 📌 꽂은 칸을 그 자리에서 바로 바꾼다(같은 값·같은 저장 — useSettings).
// 글은 줄이고(제목 + 어디 칸인지 한 줄, 긴 설명은 (?)) 꽂은 차례대로. 지금 쓸 수 없는 칸(장기 기억 꺼짐·조건 안 맞음)은 까닭만 한 줄.
import { Pin, Settings2 } from "lucide-react";
import { Button, EmptyState, SettingRow, cn } from "../../../ui-kit/index.js";
import { GROUPS, readDef, isChanged } from "./defs.js";
import { useSettings, usePins, isCx } from "./useSettings.jsx";

export function PinnedSettings({ ctx, actions }) {
  const [pins, togglePin] = usePins(ctx);
  const { S, ALL, usable, ok, save, control } = useSettings(ctx, actions, { ids: pins });
  const list = pins.map((id) => ALL.find((d) => d.id === id)).filter(Boolean);
  const openSettings = (id) => { if (id) ctx.state.set2Pick = id; ctx.go("settings2"); };
  if (!list.length) return (
    <EmptyState icon={<Pin />} title="꽂은 설정이 없어요"
      desc="설정에서 줄 옆 📌을 누르면 여기 모여요. 자주 바꾸는 것만 꽂아 두세요."
      action={<Button size="sm" variant="secondary" onClick={() => openSettings()}><Settings2 />설정 열기</Button>} />);
  const where = (d) => [GROUPS.find((x) => x.id === d.group)?.label, d.sub].filter(Boolean).join(" · ");
  return (
    <section aria-label="즐겨찾기" className="flex flex-col gap-2">
      <div className="dk-glass dk-depth dk-spot divide-y divide-line overflow-hidden rounded-xl border border-line">
        {list.map((d) => {
          const can = isCx(d) || !S || ok(d);
          const why = !can ? (!usable(d.group) ? "장기 기억이 꺼져 있어 지금은 못 바꿔요" : "다른 칸을 켜야 쓸 수 있어요") : where(d);
          return (
            <div key={d.id} data-enter="" data-pinned={d.id} className={cn(!can && "opacity-60")}>
              <SettingRow id={`pin-${d.id}`} title={d.title} desc={why} help={d.desc} stack={d.type === "select" || d.type === "text" || d.type === "model"}
                control={can ? control(d) : <Button size="sm" variant="ghost" onClick={() => openSettings(d.id)}>설정에서</Button>}
                changed={!isCx(d) && S && can && isChanged(d, S)} onReset={isCx(d) || !can ? undefined : () => save(d, d.def)}
                error={(can && !isCx(d) && S && d.warn && d.warn(readDef(d, S))) || undefined} pin={{ on: true, toggle: () => togglePin(d.id, d.title) }} />
            </div>);
        })}
      </div>
      <button type="button" onClick={() => openSettings()} className="dk-press self-center rounded-full px-3 py-1.5 text-xs text-faint hover:bg-raised hover:text-sub">설정에서 더 꽂기 ›</button>
    </section>
  );
}
