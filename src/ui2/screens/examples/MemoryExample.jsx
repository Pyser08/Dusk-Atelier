/** @jsxRuntime automatic */
// 장기 기억 기록 예시: 응답 번호 순서의 별 띠(시간선) + 종류 필터 + 기록 카드. 새 기록은 위에서 쌓인다.
import { useState } from "react";
import { Feather, Heart, MapPin, Pencil, Sparkles, Swords, Trash2 } from "lucide-react";
import { AnimatedList, Badge, Button, EmptyState, Tabs, Tooltip, cn, toast } from "../../../../ui-kit/index.js";

const KINDS = { rel: { label: "관계", icon: <Heart />, tone: "accent" }, event: { label: "사건", icon: <Swords />, tone: "warn" }, place: { label: "장소", icon: <MapPin />, tone: "neutral" }, change: { label: "변화", icon: <Feather />, tone: "ok" } };
const SEED = [
  { id: 1, at: 212, k: "rel", who: "시로코 ↔ 나", t: "자전거 훈련 뒤 처음으로 고맙다고 말했다", w: 3 },
  { id: 2, at: 209, k: "event", who: "호시노", t: "밤 순찰을 혼자 나갔다 돌아왔다. 다친 곳은 숨겼다", w: 2 },
  { id: 3, at: 205, k: "change", who: "세리카", t: "아르바이트를 그만두려 한다고 털어놓았다", w: 2 },
  { id: 4, at: 201, k: "place", who: "아비도스 본관", t: "모래에 묻힌 3층 교실을 다시 쓰기 시작했다", w: 1 },
  { id: 5, at: 198, k: "rel", who: "히나 ↔ 시로코", t: "선도부 일로 처음 마주쳤다. 서로 경계했다", w: 2 },
];
const MORE = [{ k: "event", who: "노노미", t: "모두에게 선물을 돌렸다", w: 1 }, { k: "rel", who: "아야네 ↔ 세리카", t: "작전 회의에서 크게 다퉜다", w: 2 }];

export function MemoryExample() {
  const [list, setList] = useState(SEED), [f, setF] = useState("all"), [n, setN] = useState(0);
  const shown = list.filter((r) => f === "all" || r.k === f);
  const add = () => { const m = MORE[n % MORE.length]; setList((l) => [{ id: Date.now(), at: l[0].at + 1, ...m }, ...l]); setN(n + 1); toast.success("기억 하나가 새로 생겼어요"); };
  return (
    <div className="flex flex-col gap-4">
      {/* 시간선: 응답마다 별 하나, 무게만큼 밝게 */}
      <div className="dk-glass relative rounded-lg border border-line px-4 pt-4 pb-3 shadow-card">
        <div className="flex items-center justify-between"><p className="text-sm font-bold">이야기 흐름</p><p className="text-xs text-sub">#1 — #{list[0].at}</p></div>
        <div className="relative mt-3 h-10">
          <div className="absolute inset-x-0 top-1/2 h-px bg-gradient-to-r from-transparent via-line to-transparent" />
          {list.map((r) => { const x = ((r.at - 190) / (list[0].at - 190 + 4)) * 100; return (
            <Tooltip key={r.id} label={`#${r.at} · ${r.t}`}>
              <button type="button" aria-label={`#${r.at} 기록`} className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 p-2" style={{ left: `${x}%` }}>
                <span className={cn("block rounded-full bg-white", r.w === 3 ? "size-3 shadow-[0_0_14px_4px_var(--d-glow-2)]" : r.w === 2 ? "size-2 shadow-[0_0_10px_2px_var(--d-glow-1)]" : "size-1.5 opacity-70")} />
              </button>
            </Tooltip>); })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Tabs value={f} onValueChange={setF} items={[{ value: "all", label: "전체" }, ...Object.entries(KINDS).map(([value, k]) => ({ value, label: k.label }))]} className="min-w-0 flex-1" />
        <Button variant="primary" size="sm" onClick={add}><Sparkles />새 기록 시험</Button>
      </div>

      {shown.length ? (
        <AnimatedList items={shown.map((r) => ({ id: r.id, node: (
          <article className="dk-glass group flex gap-3 rounded-lg border border-line p-3.5 shadow-card">
            <span className="grid size-9 shrink-0 place-items-center rounded-full dk-dusk text-white [&_svg]:size-4">{KINDS[r.k].icon}</span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5"><span className="text-xs tabular-nums text-faint">#{r.at}</span><Badge tone={KINDS[r.k].tone}>{KINDS[r.k].label}</Badge><span className="text-xs text-sub">{r.who}</span></div>
              <p className="mt-1 text-sm">{r.t}</p>
            </div>
            <div className="flex gap-1 opacity-100 transition-opacity duration-150 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
              <Button size="icon" variant="ghost" aria-label="고치기"><Pencil /></Button>
              <Button size="icon" variant="ghost" aria-label="지우기" onClick={() => setList((l) => l.filter((x) => x.id !== r.id))}><Trash2 /></Button>
            </div>
          </article>) }))} />
      ) : <EmptyState icon={<Feather />} title="이 종류의 기록이 아직 없어요" desc="채팅을 이어 가면 자동으로 정리돼요. 직접 적어 넣을 수도 있어요." action={<Button size="sm" onClick={() => setF("all")}>전체 보기</Button>} />}
    </div>
  );
}
