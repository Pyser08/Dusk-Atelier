/** @jsxRuntime automatic */
// 새 홈 '빠른 설정'(12-18 홈 2차). 줄·저장은 src/ui/quickdata.js(옛 홈과 같음), 창(출력량·플로팅 버튼·유저 편향)은 옛 창을 연다.
// 애드온 줄은 ext "data"/"home.quick"으로 받는다(장기기억: 캐릭터·장면 상태창).
import { useEffect, useRef, useState } from "react";
import { ChevronRight, SlidersHorizontal } from "lucide-react";
import { Skeleton, Switch, cn, toast } from "../../../../ui-kit/index.js";

function Row({ title, desc, children, onClick, id }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag type={onClick ? "button" : undefined} id={id} onClick={onClick} aria-haspopup={onClick ? "dialog" : undefined} data-enter=""
      className={cn("group flex w-full items-center gap-3 px-4 py-3 text-left", onClick && "dk-press hover:bg-raised/60")}>
      <span className="min-w-0 flex-1"><b className="block text-sm font-semibold">{title}</b><span className="block text-xs text-sub">{desc}</span></span>
      {children}
    </Tag>
  );
}

export function QuickSettings({ ctx, q }) {
  const [v, setV] = useState(null);       // { id: 값 }
  const [extra, setExtra] = useState([]); // 애드온 줄
  const fairRef = useRef(false);
  const fail = (e) => toast.error(`저장하지 못했어요: ${e?.message ?? e}`);
  const load = async () => {
    const [vals, level] = await Promise.all([q.values(), q.diceLevel()]);
    fairRef.current = vals.fair;
    setV({ ...vals, diceLevel: level });
    const rows = q.addonRows();
    const got = await Promise.all(rows.map((r) => r.get().catch(() => false)));
    setExtra(rows.map((r, i) => ({ ...r, on: got[i] })));
  };
  useEffect(() => { load(); }, []);   // eslint-disable-line

  const flip = async (row, on) => {
    setV((o) => ({ ...o, [row.id]: on }));
    try { toast(await row.set(ctx, on)); if (row.id === "fair") fairRef.current = on; }
    catch (e) { setV((o) => ({ ...o, [row.id]: !on })); fail(e); }
  };
  const flipExtra = async (row, on) => {
    setExtra((xs) => xs.map((x) => (x.id === row.id ? { ...x, on } : x)));
    try { toast(await row.set(ctx, on)); } catch (e) { setExtra((xs) => xs.map((x) => (x.id === row.id ? { ...x, on: !on } : x))); fail(e); }
  };
  const open = async (row) => {
    try {
      if (row.id === "outLen") await q.openOutLen({ onSaved: (c) => setV((o) => ({ ...o, outLen: c })), fail });
      if (row.id === "fab") await q.openFab({ onShown: (on) => setV((o) => ({ ...o, fab: on })), fail });
      if (row.id === "dice") {
        await q.openDice({ on: v.dice, level: v.diceLevel }, async (on) => { const r = await q.setDice(on, fairRef.current); if (r.also?.fair) fairRef.current = true; toast(r.msg); });
        await load();   // 창 안에서 바꾼 단계·켜짐을 다시 읽는다
      }
    } catch (e) { fail(e); }
  };
  const right = (row) => {
    if (row.id === "outLen") return q.outLenText(v.outLen);
    if (row.id === "fab") return v.fab ? "켜짐" : "꺼짐";
    if (row.id === "dice") return v.dice ? (q.levelLabel[v.diceLevel] ?? "보통") : "꺼짐";
    return "";
  };

  return (
    <section aria-label="빠른 설정" className="flex flex-col gap-3">
      <div className="flex items-center gap-2"><SlidersHorizontal className="size-4 text-accent" /><h2 className="text-base font-bold">빠른 설정</h2></div>
      <div className="dk-glass dk-depth dk-spot divide-y divide-line overflow-hidden rounded-xl border border-line">
        {!v ? <div className="flex flex-col gap-3 p-4"><Skeleton className="h-5 w-3/5" /><Skeleton className="h-5 w-2/5" /><Skeleton className="h-5 w-1/2" /></div>
          : <>
            {q.defs.map((row) => row.kind === "open"
              ? <Row key={row.id} id={row.domId} title={row.title} desc={row.desc} onClick={() => open(row)}>
                  <span className={cn("shrink-0 text-xs", right(row) === "꺼짐" ? "text-faint" : "font-semibold text-accent")}>{right(row)}</span>
                  <ChevronRight className="size-4 shrink-0 text-faint transition-transform group-hover:translate-x-0.5" />
                </Row>
              : <Row key={row.id} title={row.title} desc={row.desc}>
                  <Switch checked={!!v[row.id]} onCheckedChange={(on) => flip(row, on)} aria-label={row.title} />
                </Row>)}
            {extra.map((row) => (
              <Row key={row.id} title={row.title} desc={row.desc}>
                <Switch checked={!!row.on} onCheckedChange={(on) => flipExtra(row, on)} aria-label={row.title} />
              </Row>))}
          </>}
      </div>
    </section>
  );
}
