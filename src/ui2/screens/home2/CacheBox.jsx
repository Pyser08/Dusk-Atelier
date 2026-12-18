/** @jsxRuntime automatic */
// 새 홈 '캐시·PDF'(12-18 홈 3차). 저장·연동은 장기기억 애드온의 cachedata.js(옛 상자와 같은 값). 애드온이 없으면 안 보임.
import { useEffect, useState } from "react";
import { ChevronDown, FileText, Sparkles, TriangleAlert, Zap } from "lucide-react";
import { Button, Skeleton, Switch, cn, toast } from "../../../../ui-kit/index.js";

function Line({ t, on, onChange, children, big }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={cn("flex items-start gap-3 px-4 py-3", big && "py-4")}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="min-w-0 flex-1 text-left">
        <b className={cn("block font-semibold", big ? "text-[15px]" : "text-sm")}>{t[0]}</b>
        <span className={cn("block text-xs text-sub", !open && "line-clamp-2")}>{t[1]}</span>
        {children}
      </button>
      <Switch checked={!!on} onCheckedChange={onChange} aria-label={t[0]} className="mt-0.5" />
    </div>
  );
}
const Box = ({ children, className }) => <div className={cn("dk-glass dk-depth divide-y divide-line overflow-hidden rounded-xl border border-line", className)}>{children}</div>;
const Label = ({ icon, children }) => <span className="flex items-center gap-1.5 px-1 text-xs font-semibold text-faint [&_svg]:size-3.5">{icon}{children}</span>;

export function CacheBox({ api }) {
  const [s, setS] = useState(null);
  const [more, setMore] = useState(false);
  const load = async () => { try { setS(await api.read()); } catch { setS(null); } };
  useEffect(() => { load(); }, []);   // eslint-disable-line
  const flip = async (key, v) => {
    setS((o) => ({ ...o, [key]: v }));
    try { for (const m of await api.set(key, v)) toast(m); } catch (e) { toast.error(e?.message ?? String(e)); }
    await load();
  };
  const T = api.text;
  return (
    <section aria-label="캐시·PDF" className="flex flex-col gap-3">
      <div className="flex items-center gap-2 px-1"><Zap className="size-4 text-accent" /><h2 className="text-base font-bold">캐시·PDF</h2></div>
      {!s ? <Box className="p-4"><Skeleton className="h-5 w-3/5" /></Box> : <>
        {s.fitOff ? <p role="alert" className="flex gap-2 rounded-xl border border-warn/30 bg-warn/10 p-3 text-xs text-text"><TriangleAlert className="size-4 shrink-0 text-warn" />{T.warn}</p> : null}
        <Box className={cn(s.all && "border-accent/40")}>
          <Line t={T.all} on={s.all} onChange={(v) => flip("all", v)} big />
          <button type="button" onClick={() => setMore((m) => !m)} aria-expanded={more}
            className="dk-press flex w-full items-center justify-between px-4 py-2.5 text-xs text-sub hover:bg-raised/60">
            하나씩 정하기 (문제 확인용)<ChevronDown className={cn("size-4 transition-transform duration-300 [transition-timing-function:var(--ease-pop)]", more && "rotate-180")} />
          </button>
          {more ? <div className="divide-y divide-line bg-bg/40">
            {s.has.fit ? <Line t={T.fit} on={s.fit} onChange={(v) => flip("fit", v)} /> : null}
            <Line t={T.autoFit} on={s.autoFit} onChange={(v) => flip("autoFit", v)} />
            {["append", "fixedFront", "liftPost"].map((k) => (
              <Line key={k} t={T[k]} on={s[k]} onChange={(v) => flip(k, v)}>
                {s.fitOff ? <small className="mt-1 block text-xs font-semibold text-warn">⚠ ‘Gemini 캐시 맞춤’이 꺼져 있어 지금은 작동하지 않아요.</small> : null}
              </Line>))}
          </div> : null}
        </Box>
        {s.has.box || s.has.fx ? <div className="flex flex-col gap-1.5"><Label icon={<Sparkles />}>보이기</Label><Box>
          {s.has.box ? <Line t={T.box} on={s.box} onChange={(v) => flip("box", v)} /> : null}
          {s.has.fx ? <Line t={T.fx} on={s.fx} onChange={(v) => flip("fx", v)}>
            <span className="mt-2 block"><Button size="sm" variant="secondary" onClick={(e) => { e.stopPropagation(); api.fxTest(); }}>미리 보기</Button></span>
          </Line> : null}
        </Box></div> : null}
        <div className="flex flex-col gap-1.5"><Label icon={<FileText />}>PDF</Label><Box>
          <Line t={T.geminiPdf} on={s.geminiPdf} onChange={(v) => flip("geminiPdf", v)} />
          <Line t={T.wikiPdf} on={s.wikiPdf} onChange={(v) => flip("wikiPdf", v)} />
        </Box></div>
      </>}
    </section>
  );
}
