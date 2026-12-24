/** @jsxRuntime automatic */
// 새 홈 '빠른 설정'(12-18 홈 2차). 12-20: 줄을 촘촘하게(설명은 한 줄, 길면 … 뒤는 올리면 보임). 줄·저장은 src/ui/quickdata.js(옛 홈과 같음), 창(출력량·플로팅 버튼·유저 편향)은 옛 창을 연다.
// 애드온 줄은 ext "data"/"home.quick"으로 받는다(장기기억: 캐릭터·장면 상태창).
import { useEffect, useRef, useState } from "react";
import { ChevronRight, SlidersHorizontal } from "lucide-react";
import { Skeleton, Switch, cn, toast } from "../../../../ui-kit/index.js";

function Row({ title, desc, children, onClick, id }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag type={onClick ? "button" : undefined} id={id} onClick={onClick} aria-haspopup={onClick ? "dialog" : undefined} data-enter=""
      className={cn("group flex w-full items-center gap-3 px-4 py-2.5 text-left", onClick && "dk-press hover:bg-raised/60")}>
      <span className="min-w-0 flex-1" title={desc}><b className="block text-sm leading-5 font-semibold">{title}</b><span className="block truncate text-xs leading-4 text-sub">{desc}</span></span>
      {children}
    </Tag>
  );
}

export function QuickSettings({ ctx, q, bare = false }) {   // bare: 제목 없이(꺼내는 판 안)
  const [v, setV] = useState(null);       // { id: 값 }
  const [extra, setExtra] = useState([]); // 애드온 줄
  const fairRef = useRef(false);
  const fail = (e) => toast.error(`저장하지 못했어요: ${e?.message ?? e}`);
  const load = async () => {
    const [vals, level] = await Promise.all([q.values(), q.diceLevel()]);
    fairRef.current = vals.fair;
    setV({ ...vals, diceLevel: level });
    const rows = q.addonRows();
    // 신고 #317 로그: 창을 여는 줄(kind "open")엔 get이 없다. 그대로 부르면 여기서 멈춰 애드온 줄이 모두 사라졌다
    const got = await Promise.all(rows.map(async (r) => { try { return r.get ? await r.get() : false; } catch { return false; } }));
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
    if (row.value) { try { return String(row.value()); } catch { return ""; } }
    return "";
  };
  const openExtra = async (row) => { try { await row.open(); setExtra((xs) => [...xs]); } catch (e) { fail(e); } };
  const line = (row, isExtra) => row.kind === "open"
    ? <Row key={row.id} id={row.domId} title={row.title} desc={row.desc} onClick={() => (isExtra ? openExtra(row) : open(row))}>
        <span className={cn("shrink-0 text-xs", right(row) === "꺼짐" ? "text-faint" : "font-semibold text-accent")}>{right(row)}</span>
        <ChevronRight className="size-4 shrink-0 text-faint transition-transform group-hover:translate-x-0.5" />
      </Row>
    : <Row key={row.id} id={row.domId} title={row.title} desc={row.desc}>
        <Switch checked={!!(isExtra ? row.on : v[row.id])} onCheckedChange={(on) => (isExtra ? flipExtra(row, on) : flip(row, on))} aria-label={row.title} />
      </Row>;
  // 보기 편하게 묶음으로(줄 순서는 옛 홈과 같고, 묶음 안에서만 모은다)
  const all = [...q.defs.map((r) => [r, false]), ...extra.map((r) => [r, true])];
  const groupOf = (r) => (r.addon ? "addon" : GROUP_OF[r.id] ?? "show");
  return (
    <section aria-label="빠른 설정" className="flex flex-col gap-2">
      {bare ? null : <div className="flex items-center gap-2 px-1"><SlidersHorizontal className="size-4 text-accent" /><h2 className="text-base font-bold">빠른 설정</h2></div>}
      {!v ? <div className="dk-glass dk-depth flex flex-col gap-3 rounded-xl border border-line p-4"><Skeleton className="h-5 w-3/5" /><Skeleton className="h-5 w-2/5" /><Skeleton className="h-5 w-1/2" /></div>
        : GROUPS.map(([g, label]) => { const rows = all.filter(([r]) => groupOf(r) === g); return rows.length ? (
          <div key={g} className="flex flex-col gap-1">
            <span className="px-1 text-xs font-semibold text-faint">{label}</span>
            <div className="dk-glass dk-depth dk-spot divide-y divide-line overflow-hidden rounded-xl border border-line">{rows.map(([r, x]) => line(r, x))}</div>
          </div>) : null; })}
    </section>
  );
}
const GROUPS = [["story", "이야기"], ["reply", "응답"], ["show", "화면"], ["addon", "애드온"]];
const GROUP_OF = { fair: "story", dice: "story", story: "story", outLen: "reply", imgFix: "reply", imgHint: "reply", diceShow: "show", callShow: "show", fab: "show", personaFab: "show", "mem-nameLinks": "show", "mem-scenePanel": "show" };
