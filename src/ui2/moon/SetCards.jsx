/** @jsxRuntime automatic */
// 설정 첫 화면 맨 위 세 카드(12-23 '달'): 캐싱, PDF로 보내기, 애드온. 값과 함께 켤 수 없는 조합 처리는 cachedata.js 그대로.
import { useEffect, useState } from "react";
import { Brain, FileText, Sparkles, Zap } from "lucide-react";
import { Skeleton, Switch, toast } from "../../../ui-kit/index.js";
import { Go, Moon, Night } from "./kit.jsx";

const stop = (e) => e.stopPropagation();
export function SetCards({ ctx, act }) {
  const [s, setS] = useState(null), cache = act.cache;
  const load = () => cache?.read().then(setS).catch(() => setS(null));
  useEffect(() => { load(); const f = ctx.quickClosed; ctx.quickClosed = load; return () => { ctx.quickClosed = f; }; }, []);   // eslint-disable-line
  const flip = async (k, v) => { setS((o) => ({ ...o, [k]: v })); try { for (const m of await cache.set(k, v)) toast(m); } catch (e) { toast.error(e?.message ?? String(e)); } await load(); };
  const n = ctx.addons?.running?.().length ?? 0;
  const open = (tab) => () => ctx.openQuick?.(true, tab);
  const soft = "relative flex min-h-[168px] flex-col rounded-[24px] bg-raised/70 p-4";
  const hit = "absolute inset-0 rounded-[inherit]";
  return (
    <div className="grid gap-3 @2xl:grid-cols-[1.35fr_1fr_1fr]" data-enter="">
      {cache ? <Night className="min-h-[168px] p-5" moon={0.75} moonSize={104}>
        <button type="button" id="rb-set-cache" aria-label="캐싱 자세히" className={hit} onClick={open("cache")} />
        <div className="pointer-events-none flex h-full min-h-[128px] flex-col">
          <b className="flex items-center gap-1 text-lg font-semibold"><Zap className="size-[18px]" />캐싱<Go className="text-[var(--nsub)]" /></b>
          <span className="max-w-[11em] text-sm text-[var(--nsub)]">읽은 글을 다시 써서 값을 줄여요</span>
          <span className="pointer-events-auto relative mt-auto flex items-center justify-between gap-3 pt-3 text-sm" onClick={stop}>{!s ? <Skeleton className="h-8 w-14" /> : <><span>{s.all ? "켜짐" : "꺼짐"}</span><Switch checked={!!s.all} onCheckedChange={(v) => flip("all", v)} aria-label="캐싱" /></>}</span>
        </div></Night> : null}
      <div className="grid grid-cols-2 gap-3 @2xl:contents">
        {cache ? <div className={soft}>
          <button type="button" id="rb-set-pdf" aria-label="PDF로 보내기 자세히" className={hit} onClick={open("cache")} />
          <FileText className="mb-3 size-7 text-accent" /><b className="flex items-center gap-1 text-base font-semibold">PDF로 보내기<Go /></b><span className="text-sm text-sub">Gemini 3을 쓰면 값이 크게 줄어요</span>
          <span className="relative mt-auto flex items-center justify-between gap-3 pt-3 text-sm text-sub">{!s ? <Skeleton className="h-8 w-14" /> : <><span>{s.geminiPdf ? "켜짐" : "꺼짐"}</span><Switch checked={!!s.geminiPdf} onCheckedChange={(v) => flip("geminiPdf", v)} aria-label="PDF로 보내기" /></>}</span>
        </div> : null}
        {act.addons ? <button type="button" id="rb-set-addons" onClick={open("add")} className={`${soft} dk-press group text-left`}>
          <span className="mb-3 flex">{[Brain, Zap, Sparkles].map((I, i) => <span key={i} className="dk-night -mr-2 grid size-8 place-items-center rounded-full text-white ring-2 ring-[var(--paper)] [&_svg]:size-4"><I /></span>)}</span>
          <b className="text-base font-semibold">애드온</b><span className="text-sm text-sub">필요한 기능을 더하고 빼요</span>
          <span className="mt-auto flex items-center justify-between pt-3 text-sm text-sub">{n}개 켜짐<Go /></span></button> : null}
      </div>
    </div>);
}
