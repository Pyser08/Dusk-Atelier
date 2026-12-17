/** @jsxRuntime automatic */
// 인물 관계도 → '관계 별자리' (UI 리뉴얼 예시). 데이터는 지금 관계도와 같은 모양(engine/relmap.js buildRelMap 결과)을 그대로 받고,
// 자리도 같은 계산(layoutNodes: 소속별 부채꼴 + 호감도 거리)을 쓴다. 바뀌는 건 그림뿐:
//  나 = 가운데 가장 밝은 별 · 호감도/끌림 = 나와의 거리(궤도 고리) · 중요도 = 별 크기(입체 높이 대신) · 소속 = 하늘 구역(별자리 이름)
//  성별 = 별빛 색(여 분홍·남 파랑) · 실종 = 점선 빈 별 · 정체 불명 = ? · 사망 = 꺼진 별 · 이번 턴 등장 = 맥박 고리
//  선: 따뜻함 붉게/차가움 파랗게, 굵기 = 강도, 연인 = 분홍 빛줄기, 짝사랑 = 점선, 최근 변화 = 흐르는 빛, 나와의 갈등 = 붉은 점선
import { useMemo, useState } from "react";
import { Search, Route, X } from "lucide-react";
import { layoutNodes, findPath } from "../../../engine/relmap.js";
import { Badge, Button, Switch, Tabs, Slider, cn } from "../../../../ui-kit/index.js";

const R = 330;   // 보이는 반지름(layoutNodes는 최대 약 300 + 밀어내기)
const starColor = (n) => n.status === "dead" ? "var(--d-faint)" : n.g === "f" || n.g === "female" ? "#ff8fc7" : n.g === "m" || n.g === "male" ? "#7cc4ff" : "#ffd27a";
const edgeColor = (e) => e.lover ? "#ff6fb5" : e.w >= 0.15 ? `color-mix(in oklab, var(--d-glow-1) ${50 + e.w * 50}%, var(--d-glow-2))` : e.w <= -0.15 ? "#5aa9ff" : "var(--d-sub)";

export function RelStars({ maps, turns, romance, onRomance, className }) {
  const [ti, setTi] = useState(turns.length - 1);
  const map = maps[romance ? "romance" : "affinity"][ti];
  const { nodes, factions } = useMemo(() => { const ns = map.nodes.map((n) => ({ ...n })); const { factions } = layoutNodes(ns); return { nodes: ns, factions }; }, [map]);
  const by = useMemo(() => Object.fromEntries(nodes.map((n) => [n.id, n])), [nodes]);
  const [sel, setSel] = useState(null), [hover, setHover] = useState(null), [pathFrom, setPathFrom] = useState(null), [weak, setWeak] = useState(false), [q, setQ] = useState("");
  const edges = map.edges.filter((e) => by[e.a] && by[e.b] && (!weak || e.s >= 0.45));
  const path = pathFrom && sel && pathFrom !== sel ? findPath(edges, pathFrom, sel) : null;
  const onPath = (a, b) => path && path.some((x, i) => i && ((path[i - 1] === a && x === b) || (path[i - 1] === b && x === a)));
  const focus = hover ?? sel;
  const lit = (id) => !focus || id === focus || edges.some((e) => (e.a === focus && e.b === id) || (e.b === focus && e.a === id)) || (path?.includes(id));
  const found = q ? nodes.filter((n) => n.name.includes(q)) : [];
  const S = sel ? by[sel] : null;
  const rings = [0.33, 0.66, 1];

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div className="flex flex-wrap items-center gap-2">
        <Tabs value={romance ? "r" : "a"} onValueChange={(v) => { onRomance(v === "r"); setSel(null); setPathFrom(null); }} items={[{ value: "a", label: "호감도" }, { value: "r", label: "이성적 감정" }]} className="w-56" />
        <label className="ml-auto flex h-10 items-center gap-2 rounded-full border border-line bg-raised px-3 text-sm backdrop-blur-md">
          <Search className="size-4 text-faint" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="인물 찾기" aria-label="인물 이름 검색" className="w-24 bg-transparent outline-none placeholder:text-faint" />
        </label>
        <label className="flex items-center gap-2 text-sm text-sub"><Switch checked={weak} onCheckedChange={setWeak} aria-label="약한 관계 숨기기" />약한 관계 숨기기</label>
      </div>
      {found.length ? <div className="flex flex-wrap gap-1.5">{found.map((n) => <Button key={n.id} size="sm" onClick={() => { setSel(n.id); setQ(""); }}>{n.name}</Button>)}</div> : null}

      <div className="relative overflow-hidden rounded-lg border border-line bg-[radial-gradient(circle_at_50%_50%,color-mix(in_oklab,var(--d-glow-3)_18%,transparent),transparent_65%)]">
        <svg viewBox={`${-R - 20} ${-R - 20} ${2 * R + 40} ${2 * R + 40}`} className="block aspect-square max-h-[560px] w-full select-none" role="group" aria-label={romance ? "이성적 감정 별자리" : "관계 별자리"} onClick={(e) => { if (e.target === e.currentTarget) setSel(null); }}>
          <defs>
            <radialGradient id="rs-core"><stop offset="0" stopColor="#fff" /><stop offset=".4" stopColor="#fff" stopOpacity=".9" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
            {["#ff8fc7", "#7cc4ff", "#ffd27a"].map((c) => <radialGradient key={c} id={`rs-g${c.slice(1)}`}><stop offset="0" stopColor={c} stopOpacity=".9" /><stop offset="1" stopColor={c} stopOpacity="0" /></radialGradient>)}
          </defs>
          {/* 궤도 고리 = 호감도(끌림) 거리 */}
          {rings.map((r, i) => <circle key={r} r={70 + r * 230} fill="none" stroke="var(--d-line)" strokeDasharray={i === 2 ? "2 6" : undefined} />)}
          <text x={R - 4} y={R + 2} textAnchor="end" fontSize="11" fill="var(--d-faint)">가운데에 가까울수록 {romance ? "끌림" : "호감"} ↑</text>
          {/* 소속 = 하늘 구역 이름 */}
          {factions.map((f, i) => { const a = (90 + i * 360 / factions.length) * Math.PI / 180; return <text key={f} x={Math.cos(a) * (R + 2)} y={Math.sin(a) * (R + 2)} textAnchor="middle" dominantBaseline="middle" fontSize="12" fontWeight="700" letterSpacing="2" fill="var(--d-sub)" opacity=".8">{f}</text>; })}
          {/* 나와의 선 */}
          {nodes.map((n) => <line key={`u${n.id}`} x1="0" y1="0" x2={n.tx} y2={n.tz} stroke={n.uSpecial ? "var(--d-bad)" : n.uLover ? "#ff6fb5" : "var(--d-line)"} strokeWidth={n.uSpecial || n.uLover ? 1.4 : 0.8} strokeDasharray={n.uSpecial ? "4 4" : undefined} opacity={lit(n.id) ? 0.9 : 0.15} />)}
          {/* 인물끼리 선 */}
          {edges.map((e, i) => {
            const A = by[e.a], B = by[e.b], on = lit(e.a) && lit(e.b) && (!focus || e.a === focus || e.b === focus || onPath(e.a, e.b)), hot = onPath(e.a, e.b);
            return (
              <g key={e.id} opacity={on ? 1 : 0.12} style={{ transition: "opacity 200ms var(--ease-out)" }}>
                {e.lover || hot ? <line x1={A.tx} y1={A.tz} x2={B.tx} y2={B.tz} stroke={hot ? "#fff" : "#ff6fb5"} strokeWidth={6} opacity=".18" strokeLinecap="round" /> : null}
                <line className="dk-draw" x1={A.tx} y1={A.tz} x2={B.tx} y2={B.tz} stroke={hot ? "#fff" : edgeColor(e)} strokeWidth={1 + e.s * 2.6} strokeLinecap="round"
                  strokeDasharray={e.sp || e.unrequited ? "5 5" : undefined} style={e.sp ? undefined : { "--len": 700, strokeDasharray: 700, animation: `dk-draw 1.1s var(--ease-out) ${i * 0.05}s both` }} />
                {e.rc ? <line className="dk-twinkle" x1={A.tx} y1={A.tz} x2={B.tx} y2={B.tz} stroke="#fff" strokeWidth="1.6" strokeDasharray="3 18" style={{ animation: "dk-flow 1.4s linear infinite" }} /> : null}
                {focus && (e.a === focus || e.b === focus) ? <text x={(A.tx + B.tx) / 2} y={(A.tz + B.tz) / 2 - 6} textAnchor="middle" fontSize="11" fontWeight="600" fill="var(--d-text)" style={{ paintOrder: "stroke", stroke: "var(--d-bg)", strokeWidth: 4 }}>{e.label}</text> : null}
              </g>
            );
          })}
          {/* 나 */}
          <g><circle r="34" fill="url(#rs-core)" opacity=".5" className="dk-twinkle" style={{ animation: "dk-twinkle 5s ease-in-out infinite" }} /><circle r="9" fill="#fff" /><text y="26" textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--d-text)">나</text></g>
          {/* 인물 별 */}
          {nodes.map((n, i) => {
            const c = starColor(n), r = 4 + n.imp / 100 * 7, s = sel === n.id, dim = !lit(n.id);
            return (
              <g key={n.id} transform={`translate(${n.tx} ${n.tz})`} opacity={dim ? 0.3 : 1} style={{ transition: "opacity 200ms var(--ease-out)", cursor: "pointer" }}
                onPointerEnter={() => setHover(n.id)} onPointerLeave={() => setHover(null)} onClick={() => setSel(s ? null : n.id)}
                role="button" tabIndex={0} aria-pressed={s} aria-label={`${n.name}, ${n.uLabel}`} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSel(s ? null : n.id); } }}>
                <circle r="22" fill="transparent" />
                {n.status !== "dead" ? <circle r={r * 3} fill={`url(#rs-g${c.slice(1)})`} opacity=".55" className="dk-twinkle" style={{ animation: `dk-twinkle ${3 + (i % 5) * 0.7}s ease-in-out ${i * 0.3}s infinite` }} /> : null}
                {n.thisTurn ? <circle r={r + 6} fill="none" stroke={c} strokeWidth="1.5" className="dk-twinkle" style={{ animation: "dk-pulse 1.8s var(--ease-out) infinite", transformOrigin: "center", transformBox: "fill-box" }} /> : null}
                {n.status === "missing" ? <circle r={r} fill="none" stroke={c} strokeWidth="1.5" strokeDasharray="3 3" /> : <circle r={r} fill={n.status === "dead" ? "var(--d-raised)" : "#fff"} stroke={c} strokeWidth="2" />}
                {n.status === "unknown" ? <text y="4" textAnchor="middle" fontSize="11" fontWeight="800" fill="#1a1030">?</text> : null}
                {s ? <circle r={r + 9} fill="none" stroke="#fff" strokeWidth="1.5" /> : null}
                <text y={r + 16} textAnchor="middle" fontSize="12.5" fontWeight={s ? 800 : 600} fill="var(--d-text)" style={{ paintOrder: "stroke", stroke: "var(--d-bg)", strokeWidth: 4, strokeOpacity: 0.8 }}>{n.persona ? `${n.name} (페르소나)` : n.name}</text>
              </g>
            );
          })}
        </svg>

        {/* 고른 인물 — 별자리 위에 뜨는 밤유리 쪽지 */}
        {S ? (
          <div className="dk-glass absolute inset-x-3 bottom-3 rounded-lg border border-line p-4 shadow-pop sm:left-auto sm:w-80">
            <div className="flex items-start gap-3">
              <span className="mt-1 size-3 shrink-0 rounded-full" style={{ background: starColor(S), boxShadow: `0 0 12px ${starColor(S)}` }} />
              <div className="min-w-0 flex-1">
                <p className="text-base font-bold">{S.name} {S.faction ? <span className="text-sm font-medium text-sub">· {S.faction}</span> : null}</p>
                <p className="text-sm text-sub">{S.uLabel}</p>
              </div>
              <button type="button" aria-label="선택 해제" onClick={() => setSel(null)} className="dk-press grid size-8 place-items-center rounded-full text-sub hover:bg-raised"><X className="size-4" /></button>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Badge tone="accent">{romance ? "끌림" : "호감"} {S.aff}</Badge><Badge>중요도 {S.imp}</Badge>{S.thisTurn ? <Badge tone="ok">이번 턴 등장</Badge> : null}{S.uSpecial ? <Badge tone="bad">풀리지 않은 갈등</Badge> : null}
            </div>
            {S.sum ? <p className="mt-2 text-sm">{S.sum}</p> : null}
            <ul className="mt-2 flex flex-col gap-1">{S.rec.map(([at, t], i) => <li key={i} className="flex gap-2 text-xs text-sub"><span className="tabular-nums text-faint">{at}</span>{t}</li>)}</ul>
            <div className="mt-3 flex gap-2">
              <Button size="sm" variant="primary">인물 보기</Button>
              <Button size="sm" onClick={() => setPathFrom(pathFrom === S.id ? null : S.id)}><Route />{pathFrom === S.id ? "경로 찾는 중" : "이 인물에서 경로 찾기"}</Button>
            </div>
            {pathFrom && pathFrom !== S.id ? <p className="mt-2 text-xs text-sub">{path ? path.map((id) => by[id].name).join(" → ") : "이어지는 관계가 없어요."}</p> : pathFrom === S.id ? <p className="mt-2 text-xs text-sub">경로를 볼 다른 인물을 눌러 주세요.</p> : null}
          </div>
        ) : null}
      </div>

      {/* 시점: 지난 응답의 관계 보기 */}
      <div className="flex items-center gap-3">
        <span className="w-16 shrink-0 text-sm tabular-nums text-sub">#{turns[ti] + 1}</span>
        <Slider value={ti} onValueChange={setTi} min={0} max={turns.length - 1} label="볼 응답 시점" />
        <Button size="sm" variant="ghost" disabled={ti === turns.length - 1} onClick={() => setTi(turns.length - 1)}>지금으로</Button>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-sub">
        <span><i className="mr-1 inline-block size-2 rounded-full bg-[#ff8fc7]" />여성</span><span><i className="mr-1 inline-block size-2 rounded-full bg-[#7cc4ff]" />남성</span>
        <span><i className="mr-1 inline-block h-0.5 w-4 bg-glow-1 align-middle" />따뜻한 관계</span><span><i className="mr-1 inline-block h-0.5 w-4 bg-[#5aa9ff] align-middle" />차가운 관계</span>
        <span><i className="mr-1 inline-block h-0.5 w-4 bg-[#ff6fb5] align-middle" />연인</span><span>점선 = 짝사랑·한쪽만 · 빈 별 = 실종 · ? = 정체 불명</span>
      </div>
    </div>
  );
}
