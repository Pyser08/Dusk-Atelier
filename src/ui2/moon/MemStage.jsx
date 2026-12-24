/** @jsxRuntime automatic */
// '달' 기억 첫 화면(12-23 견본). 값과 동작은 장기 기억 애드온의 model 그대로, 이전 첫 화면(Stage)에 있던 것은 모두 여기에도 있다.
import { useState } from "react";
import { ArrowRight, BookOpen, Brain, CircleHelp, Clock, Globe, Image, List, MessageSquare, Network, Pencil, Search, Settings2, Sparkles, TriangleAlert, GitBranch, UserRound, Wrench } from "lucide-react";
import { Button, Switch, cn } from "../../../ui-kit/index.js";
import { Go, Moon, Night, Row, Sec } from "./kit.jsx";
import { useHeadPart } from "./head.jsx";

const ICON = { list: List, edit: Pencil, split: GitBranch, image: Image, message: MessageSquare, sparkle: Sparkles, search: Search, alert: TriangleAlert, help: CircleHelp, globe: Globe, clock: Clock, network: Network, character: UserRound, book: BookOpen, brain: Brain, set: Settings2, tool: Wrench };
const first = (n) => [...String(n)][0] ?? "?";
export const Orb = ({ name, hue, img, size = 72, v, className }) => (
  <span aria-hidden="true" className={cn("relative grid shrink-0 place-items-center rounded-full", className)} style={{ width: size, height: size, background: v == null ? undefined : `conic-gradient(var(--gold) ${Math.max(0, Math.min(100, v)) * 3.6}deg, var(--low2) 0)`, padding: v == null ? 0 : 3 }}>
    <span className="grid size-full place-items-center overflow-hidden rounded-full font-medium text-white" style={{ fontSize: size * 0.36, background: `linear-gradient(160deg, hsl(${hue} 46% 40%), hsl(${(hue + 24) % 360} 52% 24%))`, boxShadow: v == null ? "none" : "0 0 0 3px var(--paper)" }}>{img ? <img src={img} alt="" className="size-full object-cover object-top" /> : first(name)}</span></span>);

function SceneCard({ s, hueOf }) {
  const top = [s.weather, s.temp != null ? `${s.temp}°` : null].filter(Boolean), night = /밤|새벽|저녁/.test(s.time ?? "") || /^(1[89]|2\d|0[0-5]):/.test(s.time ?? "");
  return (
    <Night as="button" id="rb-mem-go-scene" onClick={s.open} className="dk-press group flex min-h-[230px] w-full flex-col p-5" moon={night ? 1 : 0.5} moonSize={72}>
      <span className="flex items-baseline gap-2 pr-20">{s.temp != null ? <b className="text-[40px] leading-none font-light tracking-[-0.05em]">{s.temp}°</b> : null}<span className="text-lg font-medium">{s.weather || (top.length ? "" : "지금")}</span></span>
      <span className="mt-2 pr-20 text-[15px]">{s.place}</span><span className="text-sm text-[var(--nsub)]">{[s.date, s.time].filter(Boolean).join(" ")}</span>
      <span className="mt-auto flex pt-6">{(s.people ?? []).slice(0, 5).map((n) => <Orb key={n} name={n} hue={hueOf(n)} size={34} className="-mr-2 ring-2 ring-[var(--sky1)] rounded-full" />)}</span>
      {s.sum ? <span className="mt-3 flex items-end gap-2 text-base leading-normal font-medium"><span className="line-clamp-3 min-w-0 flex-1">{s.sum}</span><Go className="mb-1 text-[var(--nsub)]" /></span> : null}
    </Night>);
}
const Lines = ({ items, onClick }) => <ul className="flex flex-col">{items.map((r, i) => (
  <li key={i} className="list-none border-t border-line first:border-t-0"><button type="button" onClick={r.run ?? onClick} className="dk-press flex min-h-13 w-full items-center gap-3 py-2.5 text-left">
    {r.moon != null ? <Moon v={r.moon} size={30} /> : null}<span className="min-w-0 flex-1 text-base">{r.who ? <b className="font-semibold">{r.who} </b> : null}{r.text}{r.sub ? <small className="block text-sm text-sub">{r.sub}</small> : null}</span>
    {r.at ? <small className="shrink-0 text-sm tabular-nums text-sub">{r.at}</small> : null}<Go /></button></li>))}</ul>;
const None = ({ children }) => <p className="py-3 text-base text-sub">{children}</p>;

export function MemStage({ M, on, flip, prog, go, RunBox, hueOf }) {
  const t = M.todo, done = M.nums?.find((n) => n.key === "rec")?.n ?? 0, left = M.nums?.find((n) => n.key === "todo")?.n, part = M.answers ? (M.answers - (left ?? 0)) / M.answers : left ? 0.5 : 1;
  const act = !prog && t.act && t.kind !== "ok" ? { id: "rb-mem-analyze", label: t.act.label.replace(" · ", " "), run: t.act.run } : !prog && M.analyze && !M.analyze.inAct ? { id: "rb-mem-analyze-all", label: "지난 대화 분석", run: M.analyze.run } : null;
  useHeadPart({ eyebrow: "", title: M.bot, sub: !on ? "이 채팅의 기억이 꺼져 있어요." : M.answers && left != null ? `답변 ${M.answers}개 중 ${M.answers - left}개를 기억했어요.` : `기억 ${done}개를 모았어요.`, phase: !on ? 0 : part, big: true, actions: act ? [act] : [] }, [M.bot, on, left, done, !!prog, act?.label]);
  const cast = M.people.slice(0, 12), n = M.castN ?? M.people.length;
  return (
    <div className="@container mx-auto flex w-full max-w-6xl flex-col gap-10 overflow-x-clip px-[22px] pt-5 pb-10 md:px-10 md:pt-7">
      <div className="flex flex-col gap-3" data-enter="" data-tour="mem-chat">
        <label className="flex min-h-14 cursor-pointer items-center justify-between gap-4"><span className="min-w-0"><b className="block text-base font-medium">이 채팅에서 기억하기</b><span className="block text-sm text-sub">{M.status.text.replace(/^(사용 중|준비 중|준비|꺼짐|멈춤|문제)\s*·?\s*/, "")}</span></span><Switch checked={on} onCheckedChange={flip} aria-label="이 채팅에서 사용" /></label>
        {prog ? <RunBox p={prog} className="rounded-[24px] bg-raised/70 p-5" /> : t.text && t.kind !== "ok" ? <p className="text-sm text-sub">{t.text}</p> : null}
      </div>

      <Sec title="인물 위키" count={n} more="모두 보기" moreId="rb-mem-go-wiki" onMore={M.wiki.open} data-enter="" aria-label="등장인물">
        {cast.length ? <div className="-mx-[22px] flex gap-4 overflow-x-auto overscroll-x-contain px-[22px] py-2 [scrollbar-width:none] md:-mx-10 md:px-10">{cast.map((p) => (
          <button key={p.name} type="button" onClick={p.open} aria-label={`${p.name}, 호감 ${p.aff}`} title={p.sum || p.name} className="dk-press flex w-[88px] shrink-0 flex-col items-center text-center"><Orb name={p.name} hue={p.hue} v={p.aff} size={80} />
            <b className="mt-2.5 w-full truncate text-base font-medium">{p.name}</b><span className="line-clamp-2 w-full text-sm leading-snug text-sub">{p.label || "알아 가는 중"}</span></button>))}</div>
          : <None>대화가 쌓이면 등장인물이 여기에 서요.</None>}
      </Sec>

      <div className="grid gap-x-12 gap-y-10 @3xl:grid-cols-2">
        {M.scene ? <Sec title="지금 장면" data-enter=""><SceneCard s={M.scene} hueOf={hueOf} /></Sec> : null}
        <Sec title="지난 이야기" more="모두 보기" onMore={() => go("story", "이야기와 기록")} data-enter="">
          {M.recent.length ? <Lines items={M.recent.slice(0, 5).map((r) => ({ who: r.who, text: r.act, at: r.at }))} onClick={() => go("story", "이야기와 기록")} /> : <None>아직 쌓인 기록이 없어요.</None>}</Sec>
        {M.opens ? <Sec title="안 풀린 이야기" count={M.opens.n || null} more={M.opens.n ? "모두 보기" : null} onMore={M.opens.open} data-enter="">
          {M.opens.list.length ? <Lines items={M.opens.list.map((x) => ({ text: x.text, sub: x.sub, moon: 0.25 }))} onClick={M.opens.open} /> : <None>남은 약속이나 궁금한 일이 없어요.</None>}</Sec> : null}
        {M.goals?.length ? <Sec title="노리는 것" more="모두 보기" onMore={M.openGoals} data-enter=""><Lines items={M.goals.slice(0, 3).map((g) => ({ who: g.who, text: g.text }))} onClick={M.openGoals} /></Sec> : null}
        {M.relmap?.nodes?.length > 1 ? <Sec title="관계도" more="크게 보기" onMore={M.openRelmap} data-enter=""><RelCard M={M} hueOf={hueOf} /></Sec> : null}
        {M.move ? <Sec title="채팅 이사" data-enter=""><p className="-mt-1 mb-3 text-base text-sub">대화가 길어졌다면, 기억만 들고 새 채팅으로 옮겨요.</p>
          <div className="grid grid-cols-2 gap-3">{[["이어서 하기", "기억을 모두 들고 가요", 1, true, "rb-mem-move-all"], ["처음부터 다시", "고른 사람만 기억해요", 0.25, false, "rb-mem-move"]].map(([a, b, v, all, id]) => (
            <button key={id} type="button" id={id} onClick={() => M.move(all)} className="dk-press group flex flex-col rounded-[24px] bg-raised/70 p-4 text-left"><Moon v={v} size={44} /><b className="mt-3 flex items-center gap-1 text-base font-medium">{a}<Go /></b><span className="text-sm text-sub">{b}</span></button>))}</div></Sec> : null}
      </div>

      <Sec title="기억 도구" more="모두 보기" onMore={() => go("tools", "도구")} data-enter="">
        <div className="grid grid-cols-3 gap-2.5 @2xl:grid-cols-6">{[...(M.entrances ?? []).filter((x) => x.id !== "rb-mem-go-relmap-row"), ...(M.tools ?? []).filter((x) => x.id !== "rb-mem-go-analyze")].slice(0, 11).map((x) => { const I = ICON[x.icon] ?? Sparkles; return (
          <button key={x.id ?? x.name} type="button" id={x.id} title={x.sub} onClick={x.open} className={cn("dk-press relative flex min-h-[88px] flex-col items-center justify-center gap-2 rounded-[22px] bg-raised/70 px-1.5 text-center text-[14px] leading-tight font-medium [word-break:keep-all]", x.off && "text-sub")}><I className="size-[22px] text-accent" />{x.name}{x.badge ? <i className="absolute top-2.5 right-3 min-w-5 rounded-full bg-bad px-1 text-[13px] leading-5 font-semibold text-white not-italic">{x.badge}</i> : null}</button>); })}
          <button type="button" id="rb-mem-go-set" onClick={() => go("settings", "설정")} className="dk-press flex min-h-[88px] flex-col items-center justify-center gap-2 rounded-[22px] bg-raised/70 text-[14px] font-medium"><Settings2 className="size-[22px] text-accent" />설정</button></div>
      </Sec>
    </div>);
}
// 관계도 작은 그림: 나를 가운데 두고 호감이 높을수록 가깝게. 선은 이어진 사이
function RelCard({ M, hueOf }) {
  const nodes = M.relmap.nodes.slice(0, 6), W = 320, H = 240;
  const at = nodes.map((n, i) => { const a = (i / nodes.length) * Math.PI * 2 - 1.1, r = 62 + (1 - Math.max(0, Math.min(100, n.aff ?? 50)) / 100) * 46; return [W / 2 + Math.cos(a) * r * 1.25, H / 2 + Math.sin(a) * r * 0.86]; });
  const ix = new Map(nodes.map((n, i) => [n.key ?? n.id ?? n.name, i]));
  return (
    <Night as="button" id="rb-mem-go-relmap" aria-label="인물 관계도 크게 보기" onClick={M.openRelmap} className="dk-press w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" aria-hidden="true">
        {[46, 78, 108].map((r) => <ellipse key={r} cx={W / 2} cy={H / 2} rx={r * 1.25} ry={r * 0.86} fill="none" stroke="rgb(255 255 255 / .12)" />)}
        {(M.relmap.edges ?? []).map((e, i) => { const a = at[ix.get(e.a ?? e.from)], b = at[ix.get(e.b ?? e.to)]; return a && b ? <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="rgb(255 255 255 / .28)" /> : null; })}
        {at.map(([x, y], i) => <line key={i} x1={W / 2} y1={H / 2} x2={x} y2={y} stroke="var(--gold)" strokeOpacity={0.2 + (nodes[i].aff ?? 50) / 160} />)}
        <circle cx={W / 2} cy={H / 2} r="9" fill="var(--gold)" />
        {nodes.map((n, i) => <g key={i} transform={`translate(${at[i][0]} ${at[i][1]})`}><circle r="19" fill={`hsl(${hueOf(n.name)} 46% 34%)`} stroke="var(--sky1)" strokeWidth="2.5" /><text y="6" textAnchor="middle" fill="#fff" fontSize="16">{first(n.name)}</text><text y="36" textAnchor="middle" fill="rgb(255 255 255 / .86)" fontSize="13">{n.name}</text></g>)}
      </svg></Night>);
}
