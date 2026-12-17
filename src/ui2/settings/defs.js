// 설정 정의 표 (UI 리뉴얼 2단계). 칸 하나 = 줄 하나. 새 설정 화면은 이 표만 보고 그린다.
// 지금은 장기 기억 '전체 설정'(memorystore index.settings) 칸을 옮겼다. 저장 방식·값 범위·특수 처리는 옛 화면(screens/memory/settings.js)과 똑같이.
//  id     : 칸 이름(검색·시험용, 겹치면 안 됨)
//  group  : 설정 6묶음 중 하나(GROUPS)   tier: "common"(자주 쓰는 것) | "more"(더 보기)
//  type   : switch | number | select | text | action
//  path   : settings 안 위치("inject.fromTurn"). get/set이 있으면 그걸 쓴다
//  options: 목록, 또는 화면이 채우는 이름("aiModes"·"aiModesOrNone"·"serverPresets" — 엔진 모듈을 시험에서 안 불러오려고)
//  def    : 기본값(되돌리기·'바뀜' 표시)   show(S): 이 조건일 때만 보임   after: "refresh"면 저장 뒤 다시 불러오기 안내

export const GROUPS = [
  { id: "model", icon: "cpu", label: "AI 모델", desc: "분석·검열 대체·제한시간" },
  { id: "memory", icon: "brain", label: "기억·기록", desc: "자동 기록·기록 조건" },
  { id: "inject", icon: "layers", label: "기억 넣기", desc: "넣는 시점·위치·언어" },
  { id: "server", icon: "cloud", label: "서버·저장소", desc: "Dusk Cellar·저장 위치" },
  { id: "tools", icon: "wrench", label: "도구", desc: "임베딩·가져오기·변경 이력" },
];

const at = (o, p) => p.split(".").reduce((x, k) => x?.[k], o);
const put = (o, p, v) => { const ks = p.split("."), last = ks.pop(); let x = o; for (const k of ks) x = x[k] ??= {}; x[last] = v; };
const POS = [["end", "맨 뒤 (권장)"], ["beforeLastUser", "마지막 사용자 메시지 앞"], ["afterSystem", "시스템 프롬프트 뒤"]];
const opts = (list) => list.map(([value, label]) => ({ value, label }));

export const DEFS = [
  // ---- AI 모델
  { id: "model.mode", group: "model", tier: "common", type: "select", title: "분석 모델", desc: "기억을 정리할 때 쓰는 모델",
    options: "aiModes", def: "memory", get: (S) => S.model?.mode ?? "memory",
    set: (s, v) => { s.model = { mode: v, ...(v === "memory" ? { explicit: true } : {}), ...(v === "static" ? { staticModel: s.model?.staticModel ?? "" } : {}) }; } },
  { id: "model.staticModel", group: "model", tier: "common", type: "text", title: "모델 ID", desc: "직접 적은 모델 이름", def: "", show: (S) => S.model?.mode === "static",
    get: (S) => S.model?.staticModel ?? "", set: (s, v) => { s.model = { ...s.model, staticModel: v.trim() }; } },
  { id: "censorFallback", group: "model", tier: "common", type: "select", title: "검열되면 다시 보낼 모델", desc: "거절 답이나 안전 필터에 막히면 이 모델로 한 번 더",
    help: "분석 모델이 거절하거나(“I can't…”) 안전 필터로 막히면 여기 고른 모델로 한 번 더 보내요. 예: 리스 ‘기타 보조 작업 모델’에 덜 막히는 모델을 넣고 여기서 고르세요.",
    options: "aiModesOrNone", def: "", get: (S) => S.censorFallback?.mode ?? "",
    set: (s, v) => { s.censorFallback = v ? { mode: v, ...(v === "static" ? { staticModel: s.censorFallback?.staticModel ?? "" } : {}) } : null; } },
  { id: "censorFallback.staticModel", group: "model", tier: "common", type: "text", title: "검열 대체 모델 ID", def: "", show: (S) => S.censorFallback?.mode === "static",
    get: (S) => S.censorFallback?.staticModel ?? "", set: (s, v) => { s.censorFallback = { ...s.censorFallback, staticModel: v.trim() }; } },
  { id: "modelTimeoutSec", group: "model", tier: "more", type: "number", title: "보조 모델 제한시간", desc: "이보다 오래 걸리면 멈춰요", unit: "초", min: 10, max: 3600, step: 10, def: 600, path: "modelTimeoutSec", clamp: (v) => Math.max(10, v) },
  { id: "groupPeople", group: "model", tier: "more", type: "switch", title: "인물 여러 명 한 번에 묻기", desc: "호출·토큰 절약. 못 맞추면 그 묶음만 한 명씩", def: true, get: (S) => S.groupPeople !== false, path: "groupPeople" },
  { id: "light", group: "model", tier: "more", type: "switch", title: "가벼운 모델 모드", desc: "flash·mini 같은 모델이 형식을 못 맞출 때", help: "세부 분석을 최대 3명으로 줄이고 속마음·갈등·추억은 요구하지 않아요.", def: false, get: (S) => S.light === true, path: "light" },
  { id: "staged", group: "model", tier: "more", type: "switch", title: "단계별 분석", desc: "안정적, 호출은 늘어요", help: "먼저 누가 나오는지 파악하고, 중요한 인물마다 한 번씩(최대 6명) 세부를 분석해요. 한 인물이 실패해도 나머지는 기록돼요.", def: true, get: (S) => S.staged !== false, path: "staged" },

  // ---- 기억·기록
  { id: "autoRecord", group: "memory", tier: "common", type: "switch", title: "전체 자동 기록", desc: "응답마다 인물·장면을 자동으로 기록", def: true, get: (S) => S.autoRecord !== false, path: "autoRecord" },
  { id: "confirm", group: "memory", tier: "common", type: "select", title: "자동 기록 시점", options: opts([["next", "다음 입력을 보낼 때 (권장)"], ["now", "응답을 받은 직후"]]), def: "next",
    help: "‘다음 입력을 보낼 때’는 내가 다음 말을 보내는 순간 직전 응답을 확정해서 기록해요. 리롤하거나 고치는 중인 응답은 기록하지 않아요. 대신 마지막 응답은 다음 말을 보낼 때까지 기록되지 않아요.",
    get: (S) => S.confirm ?? "next", set: (s, v) => { s.confirm = v; s.potStore = { ...(s.potStore ?? {}), confirm: v }; } },
  { id: "loreOnly", group: "memory", tier: "common", type: "switch", title: "로어북에 있는 인물만 새로 기록", desc: "지나가는 엑스트라는 만들지 않아요", def: true, get: (S) => S.loreOnly !== false, path: "loreOnly",
    help: "봇 이름·설명이나 로어북(캐릭터·채팅·모듈)에 이름이 나오는 인물만 새로 만들어요. 이미 있는 인물은 그대로 기록하고, 로어북이 비어 있는 봇에서는 막지 않아요." },
  { id: "startTurn", group: "memory", tier: "more", type: "number", title: "기록 시작 턴", desc: "1이면 첫 응답부터", min: 1, max: 50, def: 1, path: "startTurn", clamp: (v) => Math.max(1, v) },
  { id: "everyN", group: "memory", tier: "more", type: "number", title: "N턴마다 분석", min: 1, max: 20, def: 1, path: "everyN", clamp: (v) => Math.max(1, v) },
  { id: "minChars", group: "memory", tier: "more", type: "number", title: "짧은 응답 기준", desc: "이보다 짧은 응답은 기록 안 함", unit: "글자", min: 0, max: 2000, step: 10, def: 120, path: "minChars" },
  { id: "personCap", group: "memory", tier: "more", type: "number", title: "인물당 기록 상한", unit: "개", min: 20, max: 2000, step: 10, def: 300, path: "personCap", clamp: (v) => Math.max(20, v) },

  // ---- 기억 넣기
  { id: "inject.fromTurn", group: "inject", tier: "common", type: "number", title: "기억 넣기 시작 턴", min: 1, max: 50, def: 1, path: "inject.fromTurn", clamp: (v) => Math.max(1, v) },
  { id: "inject.lang", group: "inject", tier: "common", type: "select", title: "응답 언어", options: opts([["ko", "한국어 (기본)"], ["en", "English — 기억은 한국어, 응답은 영어"]]), def: "ko", get: (S) => S.inject?.lang ?? "ko", path: "inject.lang" },
  { id: "inject.position", group: "inject", tier: "common", type: "select", title: "기억 넣는 위치", options: opts(POS), def: "end", path: "inject.position",
    warn: (v) => v === "afterSystem" ? "이 위치는 매 턴 바뀌는 기억이 대화보다 앞에 와서 프롬프트 캐시가 거의 깨져요. 캐시를 쓴다면 ‘맨 뒤’를 권해요." : "" },
  { id: "inject.eventTokens", group: "inject", tier: "more", type: "number", title: "이야기 요약 토큰", unit: "토큰", min: 0, max: 4000, step: 100, def: 2000, path: "inject.eventTokens" },
  { id: "inject.recentSkip", group: "inject", tier: "more", type: "number", title: "최근 메시지 겹침 제외", desc: "최근 대화와 겹치는 기억은 빼요", unit: "개", min: 0, max: 40, def: 8, path: "inject.recentSkip" },
  { id: "inject.wikiPosition", group: "inject", tier: "more", type: "select", title: "인물 위키·디렉터 노트 위치", options: opts([["end", "맨 뒤 (기본·권장)"], ...POS.slice(1)]), def: "end", get: (S) => S.inject?.wikiPosition ?? "end", path: "inject.wikiPosition",
    help: "프롬프트에 [Dusk.wiki]를 적어 두면 위치·역할 설정 대신 그 자리에 들어가요.",
    warn: (v) => v === "afterSystem" ? "위키가 바뀌는 턴마다 그 뒤 대화의 프롬프트 캐시가 깨져요. 캐시를 쓴다면 ‘마지막 사용자 메시지 앞’이나 ‘맨 뒤’로 두세요." : "" },
  { id: "inject.wikiRole", group: "inject", tier: "more", type: "select", title: "인물 위키·디렉터 노트 역할", options: opts([["system", "system (기본)"], ["user", "user"]]), def: "system", get: (S) => S.inject?.wikiRole ?? "system", path: "inject.wikiRole" },

  // ---- 서버·저장소
  { id: "backend", group: "server", tier: "common", type: "select", title: "기억 저장소", options: opts([["auto", "자동"], ["local", "플러그인"], ["bardwiki", "BardWiki"], ["off", "끔"]]), def: "auto", path: "backend", after: "refresh" },
  { id: "serverAnalysis", group: "server", tier: "common", type: "switch", title: "서버에서 지난 대화 분석", desc: "Dusk Cellar가 대신 계산(기기 배터리 절약)", def: true, get: (S) => S.serverAnalysis !== false, path: "serverAnalysis" },
  { id: "serverModel", group: "server", tier: "common", type: "select", title: "서버 분석에 쓸 모델", options: "serverPresets", def: "", get: (S) => S.serverModel?.presetId ?? "", set: (s, v) => { s.serverModel = { presetId: v }; },
    help: "'내 API' 모델을 고르면 리스 화면을 닫아도 서버가 끝까지 돌려요. 리스 쪽 모델이면 리스 화면이 켜져 있을 때만 진행돼요." },

  // ---- 도구(옛 창을 그대로 연다)
  { id: "tool.embed", group: "tools", type: "action", title: "임베딩(의미 검색)", desc: "뜻이 비슷한 기억을 찾아 넣어요", action: "embed", label: "임베딩 설정" },
  { id: "tool.hypa", group: "tools", type: "action", title: "HypaPlus에서 가져오기", desc: "HypaPlus 기억을 장면·인물 기록으로 옮겨요", action: "hypa", label: "가져오기" },
  { id: "tool.history", group: "tools", type: "action", title: "설정 변경 이력", desc: "언제 무엇을 바꿨는지 보고 되돌려요", action: "history", label: "이력 보기" },
];

export const readDef = (d, S) => d.get ? d.get(S) : at(S, d.path);
export function writeDef(d, s, v) {
  if (d.type === "number") v = Math.min(d.max ?? 1e9, Math.max(d.min ?? -1e9, Number(v) || 0));
  if (d.clamp) v = d.clamp(v);
  if (d.set) d.set(s, v); else put(s, d.path, v);
}
export const isChanged = (d, S) => d.type !== "action" && readDef(d, S) !== d.def;
// 기본값이 엔진 기본값(DEFAULT_SETTINGS)과 어긋나지 않는지 시험용. 코어 파일에 기억 저장소를 묶지 않으려고 기본값 표는 받아서 쓴다
export const engineDefault = (d, base) => d.path && !d.get ? at(base, d.path) : undefined;
