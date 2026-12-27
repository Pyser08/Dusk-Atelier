/** @jsxRuntime automatic */
// 새 홈 '애드온' 상자(12-18 홈 4차). 옛 상자(addonsui.js addonBox)와 같은 API·같은 확인 창·같은 버튼 id.
// 묶음(카테고리)별 카드 격자, 새 버전은 맨 위 '업데이트' 묶음, 모두 받기·업데이트 확인, 불러오기·만들기, 커스텀 메뉴.
import { useEffect, useState } from "react";
import { Download, MoreHorizontal, Package, RefreshCw, Sparkles, Trash2, Upload, Wand2 } from "lucide-react";
import { Badge, BorderGlow, Button, NumberTicker, Skeleton, Switch, cn, toast } from "../../../../ui-kit/index.js";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "motion/react";
import { spring } from "../../../../ui-kit/motion.js";
import { usePortal } from "../../../../ui-kit/portal.js";
import { DropdownMenu as M } from "radix-ui";

const TONE = { new: "accent", upd: "accent", on: "ok", off: "neutral", warn: "warn" };

export function AddonBox({ ctx, x }) {
  const portal = usePortal();
  const A = ctx.addons;
  const [st, setSt] = useState(null);
  const [, tick] = useState(0);
  const fail = (e) => toast.error(`애드온: ${e?.message ?? e}`);
  const paint = async () => {
    try {
      const idx = await A.getIndex();
      let list = A.manifest(), listErr = "";
      if (!list) list = await A.loadManifest().catch((e) => { listErr = e?.message ?? String(e); return null; }) ?? [];
      const customs = Object.values(await A.customs?.().catch(() => ({})) ?? {}).map((c) => ({ ...c, custom: true }));
      setSt({ idx, list, customs, listErr, core: A.core?.() ?? ctx.version, err: A.lastError() });
    } catch (e) { fail(e); }
  };
  const busy = async (fn) => { try { await fn(); } catch (e) { fail(e); } await paint(); };
  useEffect(() => { paint(); const un = A.subscribe?.(() => paint().catch(() => {})), offCore = ctx.coreUp?.onChange?.(() => tick((n) => n + 1)); return () => { un?.(); offCore?.(); }; }, []);   // eslint-disable-line

  if (!st) return <Shell ctx={ctx} x={x} paint={paint}><div className="grid gap-3 @lg:grid-cols-2"><Skeleton className="h-28" /><Skeleton className="h-28" /></div></Shell>;
  const { idx, list, customs, core } = st;
  const rs = (a) => x.rowState(a, idx[a.id], core);
  const todo = list.filter((a) => !A.installing?.(a.id) && ["available", "update"].includes(rs(a))).map((a) => a.id);
  const isUpd = (a) => !a.custom && rs(a) === "update";
  const upd = list.filter(isUpd);
  const groups = x.groupByCategory([...list, ...customs], { keepCustom: !!A.customs });
  const cats = upd.length ? groups.map((g) => ({ ...g, items: g.items.filter((a) => !isUpd(a)) })).filter((g) => g.items.length || g.cat.id === "custom") : groups;
  const getting = (id) => { const p = busy(() => A.install(id)); tick((n) => n + 1); return p; };
  const getAll = async () => {
    const p = A.installMany(todo); tick((n) => n + 1);
    const r = await p, bad = r.filter((y) => !y.ok);
    if (bad.length) toast.error(`${r.length - bad.length}개 받았어요 · 실패 ${bad.map((y) => `${y.id}(${y.error})`).join(", ")}`); else toast(`${r.length}개 모두 받았어요`);
    await paint();
  };

  const official = (a) => {
    const cur = idx[a.id], s = rs(a), on = !!cur && cur.on !== false, going = !!A.installing?.(a.id), open = cur && on ? x.openTarget(ctx, a.id, false) : null;
    const meta = [cur ? (s === "update" ? `v${cur.version} → v${a.version}` : `v${cur.version}`) : `v${a.version}`, cur?.pendingRestart ? "새로고침하면 새 버전이 적용돼요" : "", cur?.rolledBack ? `v${cur.rolledBack}에서 오류가 나 되돌렸어요` : "", cur?.error ? `오류: ${cur.error}` : "", cur && on ? (A.running(a.id) ? "작동 중" : "멈춤") : ""].filter(Boolean).join(" · ");
    return <Tile key={a.id} id={a.id} going={going} name={a.name} desc={a.desc} chip={x.CHIP[s] ?? "off"} chipText={x.SHORT[s] ?? x.STATE[s]} chipTitle={x.STATE[s]} meta={meta} on={cur && on} running={cur && on && A.running(a.id)}
      sw={cur ? <Switch checked={on} onCheckedChange={(v) => busy(() => A.setOn(a.id, v))} aria-label={`${a.name} 켜기`} /> : null}>
      {going ? <small className="dk-twinkle-text text-xs text-sub">{cur ? "업데이트하는 중…" : "받는 중…"}</small> : null}
      {!going && !cur && s === "available" ? <Button size="sm" variant="primary" onClick={() => getting(a.id)}><Download />받기</Button> : null}
      {!going && s === "update" ? <Button size="sm" variant="primary" onClick={() => getting(a.id)}><RefreshCw />업데이트</Button> : null}
      {open ? <Button size="sm" title={open.title} onClick={open.run}>{open.label}</Button> : null}
      {cur ? <Button size="sm" variant="ghost" onClick={async () => { if (await x.confirmRemoveOfficial(ctx, a)) busy(() => A.remove(a.id)); }}>지우기</Button> : null}
    </Tile>;
  };
  const custom = (a) => {
    const on = a.on !== false, open = on ? x.openTarget(ctx, a.id, true) : null;
    const meta = [`v${a.version}`, a.author ? `만든 사람 ${a.author}` : "", a.error ? `오류: ${a.error}` : on ? (A.runningCustom(a.id) ? "작동 중" : "멈춤") : "꺼져 있어요"].filter(Boolean).join(" · ");
    return <Tile key={`custom-${a.id}`} id={`custom-${a.id}`} custom name={a.name} desc={a.desc} chip={a.error ? "warn" : on ? "on" : "off"} chipText={a.error ? "오류" : on ? "켜짐" : "꺼짐"} meta={meta} on={on} running={on && A.runningCustom(a.id)}
      sw={<Switch checked={on} onCheckedChange={(v) => busy(() => A.setCustomOn(a.id, v))} aria-label={`${a.name} 켜기`} />}>
      {open ? <Button size="sm" title={open.title} onClick={open.run}>{open.label}</Button> : null}
      <M.Root><M.Trigger asChild><Button size="sm" variant="ghost" aria-label={`${a.name} 메뉴`}><MoreHorizontal /></Button></M.Trigger>
        <M.Portal container={portal}><M.Content align="end" sideOffset={6} className="dk-pop z-50 min-w-44 rounded-lg border border-line bg-solid p-1 shadow-pop">
          <Item icon={<Download />} onSelect={() => busy(() => x.exportCustom(ctx, a))}>내보내기(파일)</Item>
          <Item icon={<Wand2 />} onSelect={async () => { const { code } = await A.exportCustom(a.id).catch(() => ({})); x.openMaker(ctx, { existing: code, onDone: paint }); }}>AI로 고치기</Item>
          <M.Separator className="my-1 h-px bg-line" />
          <Item danger icon={<Trash2 />} onSelect={async () => { if (await x.confirmRemoveCustom(ctx, a)) busy(() => A.removeCustom(a.id)); }}>지우기</Item>
        </M.Content></M.Portal></M.Root>
    </Tile>;
  };
  // 코어 애드온(2.8.2): 늘 맨 위, 스위치와 지우기가 없다. 글과 할 일은 옛 상자와 같은 함수(addonsui.js coreCard)
  const cc = x.coreCard(ctx);
  const base = cc ? (
    <div data-cat="core" className="flex flex-col gap-2">
      <h3 className="px-1 text-xs font-semibold text-faint">기본</h3>
      <div className="grid gap-3 @lg:grid-cols-2 @3xl:grid-cols-3"><Tile {...cc} on running>
        {cc.act ? <Button size="sm" variant="primary" onClick={() => busy(async () => { const t = await cc.act.run(); if (t) toast(t); })}><RefreshCw />{cc.act.label}</Button> : null}
      </Tile></div>
    </div>
  ) : null;
  const cat = (c, items) => (
    <motion.div key={c.id} layout="position" transition={spring} data-cat={c.id} className="flex flex-col gap-2">
      <h3 className="flex items-center gap-2 px-1 text-xs font-semibold text-faint">{c.name}<span className="rounded-full bg-raised px-1.5 tabular-nums"><NumberTicker value={items.length} /></span></h3>
      {c.id === "custom" ? <p id="rb-addon-custom-note" className="px-1 text-xs text-sub">{x.CUSTOM_NOTE}</p> : null}
      {c.id === "custom" && !items.length ? <p className="rounded-xl border border-dashed border-line p-4 text-center text-xs text-faint">아직 없어요. 오른쪽 위 ‘불러오기’로 파일을 넣거나 ‘만들기’로 AI와 함께 만들어요.</p> : null}
      {items.length ? <div className="grid gap-3 @lg:grid-cols-2 @3xl:grid-cols-3"><AnimatePresence mode="popLayout" initial={false}>{items.map((a, i) => <Pos key={a.custom ? `custom-${a.id}` : a.id} i={i}>{a.custom ? custom(a) : official(a)}</Pos>)}</AnimatePresence></div> : null}
    </motion.div>
  );
  return (
    <Shell ctx={ctx} x={x} paint={paint}>
      <div className="flex flex-wrap items-center gap-2">
        {st.err ? <small className="text-xs text-warn">업데이트 확인 실패: {st.err}</small> : null}
        {st.listErr ? <small className="text-xs text-warn">목록을 받지 못했어요: {st.listErr}</small> : null}
        <span className="flex-1" />
        {todo.length > 1 ? <Button size="sm" variant="primary" id="rb-addon-all" className="dk-pop" onClick={getAll}>모두 받기·업데이트 ({todo.length})</Button> : null}
        <Button size="sm" id="rb-addon-check" onClick={() => busy(async () => { const r = await x.checkAll(ctx); if (r.error) toast.error(r.error); else toast(r.text); })}><RefreshCw />업데이트 확인</Button>
      </div>
      {base}
      <LayoutGroup>
        <AnimatePresence initial={false}>{upd.length ? cat({ id: "update", name: "업데이트" }, upd) : null}</AnimatePresence>
        {cats.map(({ cat: c, items }) => cat(c, items))}
      </LayoutGroup>
    </Shell>
  );
}

function Shell({ ctx, x, paint, children }) {
  return (
    <section id="rb-addonbox" aria-label="애드온" data-enter="" className="@container flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3 px-1">
        <div className="flex min-w-0 flex-1 flex-col"><h2 className="flex items-center gap-2 text-base font-bold"><Package className="size-4 text-accent" />애드온</h2>
          <small className="text-xs text-sub">필요한 기능만 받아서 써요. 리스 플러그인 목록에는 안 뜨고, 자동으로 업데이트돼요.</small></div>
        {ctx.addons.customs ? <div className="flex gap-2">
          <Button size="sm" id="rb-addon-import" onClick={() => x.importFile(ctx).then((m) => m && paint()).catch((e) => toast.error(String(e?.message ?? e)))}><Upload />불러오기</Button>
          <Button size="sm" variant="primary" id="rb-addon-make" onClick={() => x.openMaker(ctx, { onDone: paint })}><Sparkles />만들기</Button>
        </div> : null}
      </div>
      {children}
    </section>
  );
}

// 카드 자리: 보일 때 차례로 통통 올라오고(whileInView), 묶음을 옮길 땐 미끄러져 가고(layout), 사라질 땐 작아진다.
function Pos({ i, children }) {
  const reduce = useReducedMotion();
  if (reduce) return <div>{children}</div>;
  return (
    <motion.div layout transition={spring}
      initial={{ opacity: 0, scale: 0.86, y: 18 }} whileInView={{ opacity: 1, scale: 1, y: 0, transition: { ...spring, delay: Math.min(i, 8) * 0.05 } }}
      viewport={{ once: true, amount: 0.2 }} exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.18 } }}
      whileHover={{ y: -3, transition: spring }} whileTap={{ scale: 0.98 }}>
      {children}
    </motion.div>
  );
}

function Tile({ id, custom, name, desc, chip, chipText, chipTitle, meta, sw, on, running, going, children }) {
  return (
    <div data-addon={id} data-custom={custom ? "1" : undefined}
      className={cn("dk-glass dk-depth dk-spot relative h-full transition-opacity duration-300 flex flex-col gap-2 overflow-hidden rounded-xl border p-4", on ? "border-line" : "border-line opacity-90")}>
      {running ? <BorderGlow width={1.5} /> : null}
      {going ? <span aria-hidden="true" className="dk-load absolute inset-x-0 top-0 h-0.5 overflow-hidden bg-accent/15"><span className="block h-full w-1/3 bg-accent" /></span> : null}
      <div className="flex items-center gap-2">{running ? <span className="dk-ping shrink-0" title="작동 중" /> : null}<b className="min-w-0 flex-1 truncate text-sm font-bold" title={name}>{name}</b>{sw}</div>
      <div className="flex flex-wrap items-center gap-1.5"><AnimatePresence mode="popLayout" initial={false}>{chipText ? <motion.span key={chipText} initial={{ opacity: 0, scale: 0.6, y: -6 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.7 }} transition={spring} className="inline-flex"><Badge tone={TONE[chip] ?? "neutral"} title={chipTitle ?? chipText}>{chipText}</Badge></motion.span> : null}</AnimatePresence>{meta ? <small className="text-xs text-faint">{meta}</small> : null}</div>
      {desc ? <p className="line-clamp-2 text-xs text-sub" title={desc}>{desc}</p> : null}
      {children ? <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">{children}</div> : null}
    </div>
  );
}
const Item = ({ icon, danger, onSelect, children }) => (
  <M.Item onSelect={onSelect} className={cn("flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-sm outline-none data-[highlighted]:bg-raised [&_svg]:size-4", danger ? "text-bad" : "text-text")}>{icon}{children}</M.Item>
);
