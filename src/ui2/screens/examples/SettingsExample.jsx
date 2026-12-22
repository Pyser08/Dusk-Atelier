/** @jsxRuntime automatic */
// 새 '설정' 예시(계획서 3장 설정 6묶음): 왼쪽 묶음 목록 + 오른쪽 내용. 폰에선 목록이 위 가로 알약으로.
// 2단계에서 '설정 정의 표'가 이 화면을 자동으로 그리게 된다(여기 칸은 손으로 넣은 예시).
import { useState } from "react";
import { Brain, Code2, Cpu, Eye, Heart, Search, Wallet } from "lucide-react";
import { Badge, Button, NumberField, Select, SettingGroup, SettingRow, Switch, cn } from "../../../../ui-kit/index.js";

const GROUPS = [
  { id: "model", icon: <Cpu />, label: "AI 모델", desc: "분석·검열 대체·제한시간" },
  { id: "memory", icon: <Brain />, label: "기억·기록", desc: "자동 기록·넣는 양·임베딩" },
  { id: "adult", icon: <Heart />, label: "성인 기능", desc: "켜기·단계·은근히" },
  { id: "cache", icon: <Wallet />, label: "캐시·비용", desc: "캐시·토큰 절약·사용량" },
  { id: "look", icon: <Eye />, label: "화면", desc: "테마·움직임·알림" },
  { id: "dev", icon: <Code2 />, label: "고급·개발", desc: "정규식·프롬프트·진단" },
];
const MODELS = [{ value: "risu", label: "리스 기본 모델 따름" }, { value: "flash", label: "Gemini Flash", hint: "빠르고 쌈" }, { value: "sonnet", label: "Claude Sonnet", hint: "정확함" }];

export function SettingsExample() {
  const [g, setG] = useState("model"), [v, setV] = useState({ analyze: "risu", censor: "flash", timeout: 60, server: false, auto: true, amount: 8 });
  const set = (k) => (x) => setV((o) => ({ ...o, [k]: x }));
  const D = { analyze: "risu", censor: "risu", timeout: 60, server: false, auto: true, amount: 8 };
  const row = (k, o) => <SettingRow id={k} changed={v[k] !== D[k]} onReset={() => set(k)(D[k])} {...o} />;
  return (
    <div className="flex flex-col gap-4 md:flex-row md:gap-6">
      <nav aria-label="설정 묶음" className="flex shrink-0 gap-1.5 overflow-x-auto pb-1 md:w-56 md:flex-col md:overflow-visible">
        <label className="mb-2 hidden h-10 items-center gap-2 rounded-full border border-line bg-raised px-3 text-sm md:flex"><Search className="size-4 text-faint" /><input placeholder="설정 찾기" className="w-full bg-transparent outline-none placeholder:text-faint" aria-label="설정 찾기" /></label>
        {GROUPS.map((x) => (
          <button key={x.id} type="button" onClick={() => setG(x.id)} aria-current={g === x.id ? "page" : undefined}
            className={cn("dk-press flex shrink-0 items-center gap-3 rounded-full px-3.5 py-2 text-left text-sm md:rounded-md md:py-2.5", g === x.id ? "bg-raised text-text shadow-card ring-1 ring-line [&_svg]:text-accent" : "text-sub hover:bg-raised/60 hover:text-text")}>
            <span className="[&_svg]:size-4">{x.icon}</span>
            <span className="min-w-0"><b className="block font-semibold">{x.label}</b><span className={cn("hidden truncate text-xs md:block", "text-faint")}>{x.desc}</span></span>
          </button>
        ))}
      </nav>
      <div className="flex min-w-0 flex-1 flex-col gap-5">
        <div className="flex items-end justify-between gap-2"><div><h2 className="text-lg font-bold">{GROUPS.find((x) => x.id === g).label}</h2><p className="text-sm text-sub">여러 곳에 흩어져 있던 모델 고르기를 여기로 모았어요</p></div><Badge tone="accent">바뀐 칸 {Object.keys(D).filter((k) => v[k] !== D[k]).length}</Badge></div>
        <SettingGroup title="자주 쓰는 것">
          {row("analyze", { stack: true, title: "분석 모델", desc: "기억을 정리할 때 쓰는 모델", control: <Select value={v.analyze} onValueChange={set("analyze")} options={MODELS} className="w-full sm:w-56" /> })}
          {row("censor", { stack: true, title: "검열되면 다시 보낼 모델", desc: "거절 답이 오면 한 번 더 이 모델로", help: "리스 모델이 거절하거나 막히면 30분에 한 번 알려 주고 이 모델로 다시 보내요.", control: <Select value={v.censor} onValueChange={set("censor")} options={MODELS} className="w-full sm:w-56" /> })}
          {row("auto", { title: "자동 기록", desc: "채팅이 끝날 때마다 기억 정리", control: <Switch checked={v.auto} onCheckedChange={set("auto")} aria-label="자동 기록" /> })}
        </SettingGroup>
        <SettingGroup title="더 보기">
          {row("timeout", { title: "제한시간", desc: "이보다 오래 걸리면 멈춰요", control: <NumberField value={v.timeout} onChange={set("timeout")} min={10} max={300} step={10} unit="초" aria-label="제한시간" /> })}
          {row("amount", { title: "기억 넣기 양", desc: "한 번에 넣을 기억 개수", control: <NumberField value={v.amount} onChange={set("amount")} min={1} max={40} aria-label="기억 넣기 양" /> })}
          {row("server", { title: "서버에서 분석", desc: "실험 기능 · 기기 대신 서버가 정리", control: <Switch checked={v.server} onCheckedChange={set("server")} aria-label="서버에서 분석" /> })}
        </SettingGroup>
        <div className="flex justify-end"><Button variant="ghost" size="sm" onClick={() => setV(D)}>이 묶음 모두 기본값으로</Button></div>
      </div>
    </div>
  );
}
