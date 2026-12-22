/** @jsxRuntime automatic */
import { useState } from "react";
import { Bell, Brain, Cpu, Inbox, Moon, Palette, Plug, Sparkles, Sun } from "lucide-react";
import { RelStars } from "../relstars/RelStars.jsx";
import { DEMO_MAPS, DEMO_TURNS } from "../relstars/demo.js";
import { HomeExample } from "../examples/HomeExample.jsx";
import { SettingsExample } from "../examples/SettingsExample.jsx";
import { MemoryExample } from "../examples/MemoryExample.jsx";
import {
  Badge, Button, Card, CardBody, CardHeader, Dialog, DialogClose, EmptyState, Help, List, ListRow, NumberField,
  Progress, Select, SettingGroup, SettingRow, Skeleton, Slider, Spinner, Switch, TabPanel, Tabs, TextArea, TextField,
  Tooltip, Shine, toast,
} from "../../../../ui-kit/index.js";

// 화면이 열릴 때 한꺼번에 날아드는 움직임은 넣지 않는다(작업 화면은 바로 일할 수 있게 — Impeccable Operate).
const Section = ({ title, desc, children }) => (
  <section className="flex flex-col gap-3">
    <div><h2 className="text-lg font-bold tracking-[-0.02em]">{title}</h2>{desc ? <p className="text-sm text-sub">{desc}</p> : null}</div>
    {children}
  </section>
);
const VIEWS = [{ value: "stars", label: "관계 별자리" }, { value: "home", label: "홈" }, { value: "settings", label: "설정" }, { value: "memory", label: "기억 기록" }, { value: "kit", label: "부품" }];

const MODELS = [{ value: "default", label: "리스 기본 모델 따름", hint: "리스에서 고른 모델을 그대로" }, { value: "flash", label: "Gemini Flash", hint: "빠르고 쌈" }, { value: "sonnet", label: "Claude Sonnet", hint: "정확함" }];

// 1단계 부품 보기 화면(개발 모드). 부품이 폰·PC에서 어떻게 보이는지 한 화면에서 확인한다.
export function KitView({ onTheme, theme }) {
  const [on, setOn] = useState(true), [model, setModel] = useState("default"), [n, setN] = useState(8), [lv, setLv] = useState(40);
  const [tab, setTab] = useState("a"), [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [key, setKey] = useState("sk-");
  const keyBad = key.length > 0 && key.length < 8;
  const [view, setView] = useState("stars"), [romance, setRomance] = useState(false);
  const auto = { def: true, v: on }, amount = { def: 8, v: n };
  return (
    <div className="relative mx-auto flex max-w-4xl flex-col gap-10 px-4 py-7 sm:px-8">
      <header className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-extrabold tracking-[-0.03em]">부품 보기</h1>
          <p className="text-sm text-sub">UI 리뉴얼 1단계에서 만든 새 화면 부품이에요. 개발자 모드에서만 보여요.</p>
        </div>
        <Tooltip label={theme === "dark" ? "밝게 보기" : "어둡게 보기"}>
          <Button size="icon" variant="ghost" aria-label="밝기 바꾸기" onClick={onTheme}>{theme === "dark" ? <Sun /> : <Moon />}</Button>
        </Tooltip>
      </header>

      <Tabs value={view} onValueChange={setView} items={VIEWS} />
      {view === "stars" ? <RelStars maps={DEMO_MAPS} turns={DEMO_TURNS} romance={romance} onRomance={setRomance} /> : null}
      {view === "home" ? <HomeExample /> : null}
      {view === "settings" ? <SettingsExample /> : null}
      {view === "memory" ? <MemoryExample /> : null}
      {view === "kit" ? <>
      <Section title="버튼" desc="주요 · 보조 · 투명 · 위험 / 작게 · 보통 · 크게">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary"><Sparkles />AI로 만들기</Button>
          <Button>보조</Button><Button variant="ghost">투명</Button><Button variant="danger">지우기</Button>
          <Button variant="primary" busy={busy} onClick={() => { setBusy(true); setTimeout(() => setBusy(false), 1600); }}>{busy ? "저장 중" : "눌러 보기"}</Button>
          <Button size="sm">작게</Button><Button size="lg" variant="secondary">크게</Button><Button disabled>못 누름</Button>
        </div>
      </Section>

      <Section title="설정 칸" desc="제목 한 줄 + 설명 한 줄. 바뀐 칸엔 점, 옆에 '기본값으로'. 긴 설명은 (?)">
        <SettingGroup title="기억·기록">
          <SettingRow id="autoRecord" title="자동 기록" desc="채팅이 끝날 때마다 기억을 정리해요"
            help="끄면 '지금 기록' 버튼을 눌렀을 때만 정리해요. 토큰을 아끼고 싶을 때 끄세요."
            changed={auto.v !== auto.def} onReset={() => setOn(auto.def)} control={<Switch checked={on} onCheckedChange={setOn} aria-label="자동 기록" />} />
          <SettingRow id="injectAmount" title="기억 넣기 양" desc="한 번에 넣을 기억 개수" changed={amount.v !== amount.def} onReset={() => setN(amount.def)}
            control={<NumberField value={n} onChange={setN} min={1} max={40} aria-label="기억 넣기 양" />} />
          <SettingRow id="model" stack title="분석 모델" desc="기억을 정리할 때 쓰는 모델" control={<Select value={model} onValueChange={setModel} options={MODELS} className="w-full sm:w-56" />} />
          <SettingRow id="apiKey" stack title="API 키" desc="이 기기에만 저장돼요" error={keyBad ? "키가 너무 짧아요. 복사할 때 잘리지 않았는지 확인해 주세요." : null}
            control={<TextField aria-label="API 키" aria-invalid={keyBad || undefined} value={key} onChange={(e) => setKey(e.target.value)} className="sm:w-56" />} />
          <SettingRow id="detail" stack title="자세한 정도" desc={`지금 ${lv}`} control={<div className="w-full sm:w-56"><Slider value={lv} onValueChange={setLv} label="자세한 정도" /></div>} />
        </SettingGroup>
      </Section>

      <Section title="카드와 목록 줄">
        <div className="grid gap-3 sm:grid-cols-2">
          <Card>
            <CardHeader icon={<Brain />} title="이야기 기억" desc="인물 12 · 기록 340" action={<Badge tone="ok">켜짐</Badge>} />
            <List className="border-t border-line">
              <ListRow icon={<Inbox />} title="장기 기억" desc="최근 기록 3분 전" onClick={() => toast("장기 기억을 열어요")} />
              <ListRow icon={<Plug />} title="연결" desc="프로바이더 · 캐시" trailing={<Badge tone="warn">확인 필요</Badge>} onClick={() => {}} />
              <ListRow icon={<Bell />} title="알림 받기" trailing={<Switch defaultChecked aria-label="알림 받기" />} />
            </List>
          </Card>
          <Card>
            <CardHeader icon={<Palette />} title="빈 화면" />
            <EmptyState icon={<Cpu />} title="연결이 없어요" desc="OpenAI·Claude·Gemini 키를 넣으면 리스 모델 목록에 Dusk가 생겨요." action={<Button variant="primary" size="sm">연결 추가</Button>} />
          </Card>
        </div>
        <div className="flex flex-wrap gap-2"><Badge>보통</Badge><Badge tone="accent">새 기능</Badge><Badge tone="ok">작동 중</Badge><Badge tone="warn">주의</Badge><Badge tone="bad">오류</Badge></div>
      </Section>

      <Section title="탭" desc="화살표 키로도 움직여요">
        <Tabs value={tab} onValueChange={setTab} items={[{ value: "a", label: "한눈에" }, { value: "b", label: "연결" }, { value: "c", label: "사용량" }, { value: "d", label: "로그" }]}>
          <TabPanel value="a"><p className="text-sm text-sub">한눈에 내용</p></TabPanel>
          <TabPanel value="b"><TextField placeholder="API 키 (이 기기에만 저장)" /></TabPanel>
          <TabPanel value="c"><Progress value={62} label="이번 달 사용량" /></TabPanel>
          <TabPanel value="d"><TextArea placeholder="로그" /></TabPanel>
        </Tabs>
      </Section>

      <Section title="팝업·알림" desc="창은 폰에서 아래 시트, PC에서 가운데. Esc로 닫혀요">
        <div className="flex flex-wrap items-center gap-2">
          <Dialog open={open} onOpenChange={setOpen} title="기억을 지울까요?" desc="지운 기억은 되돌릴 수 없어요."
            trigger={<Button>창 열기</Button>}
            footer={<><DialogClose asChild><Button variant="ghost">취소</Button></DialogClose><Button variant="danger" onClick={() => { setOpen(false); toast.success("지웠어요"); }}>지우기</Button></>}>
            <p className="text-sm text-sub">인물 '시로코'의 기록 14개가 지워져요.</p>
          </Dialog>
          <Button onClick={() => toast("저장했어요", { description: "다음 채팅부터 적용돼요" })}>알림</Button>
          <Button onClick={() => toast.error("연결 실패", { description: "키를 확인해 주세요" })}>오류 알림</Button>
          <span className="inline-flex items-center gap-1 text-sm text-sub">긴 설명 <Help>이 칸은 이렇게 (?)를 눌러 펼쳐요. 폰에서도 눌러서 열려요.</Help></span>
        </div>
      </Section>

      <Section title="빛 테두리 (Magic UI)" desc="처음 보는 새 기능, 캐시 적중 같은 드문 순간에만. 늘 보이는 곳엔 안 써요">
        <Card className="relative max-w-sm overflow-hidden">
          <Shine />
          <CardHeader icon={<Sparkles />} title="새 기능: 이야기 기억 2" desc="인물마다 기억을 따로 정리해요" action={<Badge tone="accent">새로</Badge>} />
        </Card>
      </Section>

      <Section title="작업 중 표시">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 text-sm text-sub"><Spinner className="text-accent" /> 기억을 정리하는 중…</div>
          <Progress value={null} label="모델에 묻는 중" />
          <div className="flex gap-3"><Skeleton className="size-10" /><div className="flex flex-1 flex-col gap-2"><Skeleton className="h-3 w-2/3" /><Skeleton className="h-3 w-1/2" /></div></div>
        </div>
      </Section>
      </> : null}
    </div>
  );
}
