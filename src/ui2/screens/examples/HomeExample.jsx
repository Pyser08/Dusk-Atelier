/** @jsxRuntime automatic */
// 홈 예시: 지금 채팅 상태 한눈에(계획서 3장) — 기억·캐시·모델·문제 알림 + 자주 쓰는 바로가기.
import { AlertTriangle, BookOpen, Brain, ChevronRight, Cpu, Layers, Palette, Users, Wand2, Zap } from "lucide-react";
import { Badge, BorderBeam, Button, Card, MagicCard, NumberTicker, Progress, ShimmerButton, toast } from "../../../../ui-kit/index.js";

const Stat = ({ icon, label, value, unit, tone, children }) => (
  <MagicCard className="h-full">
    <div className="flex h-full flex-col gap-2 p-4">
      <div className="flex items-center gap-2 text-sm text-sub"><span className="[&_svg]:size-4">{icon}</span>{label}{tone ? <Badge tone={tone} className="ml-auto">{tone === "ok" ? "좋음" : "확인"}</Badge> : null}</div>
      <div className="flex items-baseline gap-1"><NumberTicker value={value} className="text-[32px] leading-none font-extrabold tracking-[-0.04em]" /><span className="text-sm text-sub">{unit}</span></div>
      {children}
    </div>
  </MagicCard>
);
const Go = ({ icon, title, desc }) => (
  <button type="button" onClick={() => toast(`${title}(으)로 가요`)} className="dk-press dk-glass group flex items-center gap-3 rounded-lg border border-line p-3.5 text-left shadow-card hover:border-faint/40">
    <span className="grid size-10 shrink-0 place-items-center rounded-md bg-gradient-to-br from-glow-1/25 via-glow-2/20 to-glow-3/25 ring-1 ring-inset ring-white/10 [&_svg]:size-[18px]">{icon}</span>
    <span className="min-w-0 flex-1"><b className="block text-sm font-bold">{title}</b><span className="block truncate text-xs text-sub">{desc}</span></span>
    <ChevronRight className="size-4 text-faint transition-transform duration-150 group-hover:translate-x-0.5" />
  </button>
);

export function HomeExample() {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-sm text-sub">지금 열린 채팅</p><h2 className="text-xl font-extrabold tracking-[-0.03em]">시로코 · 아비도스의 밤</h2></div>
        <Button variant="secondary" size="sm"><Palette />홈 꾸미기</Button>
      </div>

      <Card className="flex items-center gap-3 border-warn/40 p-4">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-warn/15 text-warn"><AlertTriangle className="size-[18px]" /></span>
        <div className="min-w-0 flex-1"><p className="text-sm font-bold">캐시가 3번 연속 깨졌어요</p><p className="text-xs text-sub">로어북이 매 턴 바뀌는 것 같아요. 고정하면 토큰이 약 40% 줄어요.</p></div>
        <Button size="sm">살펴보기</Button>
      </Card>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat icon={<Brain />} label="장기 기억" value={340} unit="개" tone="ok"><p className="text-xs text-sub">방금 3개 넣음 · 23:15</p></Stat>
        <Stat icon={<Users />} label="인물" value={12} unit="명"><p className="text-xs text-sub">이번 턴 등장 2명</p></Stat>
        <Stat icon={<Zap />} label="캐시 적중" value={82} unit="%" tone="warn"><Progress value={82} /></Stat>
        <Stat icon={<Cpu />} label="이번 달" value={4210} unit="원"><p className="text-xs text-sub">Gemini Flash · Claude</p></Stat>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <Card className="relative overflow-hidden p-4 md:col-span-2">
          <BorderBeam duration={6} />
          <div className="flex items-center gap-2"><Badge tone="accent">정리 중</Badge><p className="text-sm text-sub">방금 채팅 12턴을 기억으로 정리하고 있어요</p></div>
          <p className="mt-3 text-base font-bold">"시로코가 선생님에게 처음으로 고맙다고 했다"</p>
          <p className="mt-1 text-xs text-faint">#212 · 관계 변화 · 시로코 ↔ 나</p>
        </Card>
        <Card className="flex flex-col justify-between gap-3 p-4">
          <p className="text-sm text-sub">새 봇이 필요하면</p>
          <ShimmerButton className="w-full"><Wand2 />AI로 봇 만들기</ShimmerButton>
        </Card>
      </div>

      <div><h3 className="mb-2 text-sm font-bold text-sub">자주 쓰는 곳</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          <Go icon={<Brain />} title="장기 기억" desc="기록 340 · 인물 12" />
          <Go icon={<Users />} title="관계 별자리" desc="이번 턴 바뀐 관계 2개" />
          <Go icon={<BookOpen />} title="로어북" desc="쉬운 로어북 · 폴더" />
          <Go icon={<Layers />} title="모듈" desc="켜진 모듈 7개" />
        </div>
      </div>
    </div>
  );
}
