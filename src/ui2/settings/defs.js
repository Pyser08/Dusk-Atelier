// 설정 정의 표 (UI 리뉴얼 2단계). 칸 하나 = 줄 하나. 새 설정 화면은 이 표만 보고 그린다.
// 지금은 장기 기억 '전체 설정'(memorystore index.settings) 칸을 옮겼다. 저장 방식·값 범위·특수 처리는 옛 화면(screens/memory/settings.js)과 똑같이.
//  id     : 칸 이름(검색·시험용, 겹치면 안 됨)
//  group  : 설정 7묶음 중 하나(GROUPS) — 옛 묶음 이름은 sub(작은 제목)로 바뀐다   tier: "common"(자주 쓰는 것) | "more"(더 보기)
//  type   : switch | number | select | text | action
//  path   : settings 안 위치("inject.fromTurn"). get/set이 있으면 그걸 쓴다
//  options: 목록, 또는 화면이 채우는 이름("aiModes"·"aiModesOrNone"·"serverPresets" — 엔진 모듈을 시험에서 안 불러오려고)
//  def    : 기본값(되돌리기·'바뀜' 표시)   show(S): 이 조건일 때만 보임   after: "refresh"면 저장 뒤 다시 불러오기 안내

// 7묶음(12-20, 배치안 '새 설정 묶음' 표). sub: 한 묶음 안의 작은 제목. soon: 아직 옛 자리에 있는 칸 — [이름, 지금 자리, 열 화면(ctx.go), 기억 탭 안쪽 자리(m.jump)]
// 1단계: 장기 기억 '전체 설정' 25칸. 2단계(12-20): 이야기 연출·채팅에 보이는 것·화면·앱은 ctxdefs.js(옛 자리와 같은 저장). 나머지는 '아직 옛 자리' 목록에서 그 화면으로.
const HOME = "홈 → 꺼내는 판", MEM = "장기 기억 → 설정";
export const GROUPS = [
  { id: "story", icon: "sparkles", label: "이야기 연출", desc: "공정한 전개·유저 편향·출력량·로어북", soon: [] },
  { id: "chat", icon: "message", label: "채팅에 보이는 것", desc: "주사위·상태창·플로팅 버튼·속마음", soon: [] },
  { id: "cache", icon: "zap", label: "캐시·비용", desc: "캐싱·⚡상자·PDF·캐시 유지·토큰 상한", subOrder: ["캐싱", "캐싱 · 하나씩 정하기", "PDF", "응답 아래 ⚡ 상자", "캐시 유지 (Gemini)", "옛 대화 자르기", "기억 넣기 토큰"], soon: [] },
  { id: "model", icon: "cpu", label: "AI 모델", desc: "분석·기본 모델·부르는 곳마다·위키 단계", soon: [] },
  { id: "memory", icon: "brain", label: "장기 기억", desc: "기록·기억 넣기·서버·도구", soon: [
    ["모든 채팅에서 켜기", "홈 → 장기 기억 상태", "home"], ["주입 로어 편집", MEM, "memory", "lore"]] },
  { id: "devices", icon: "dice", label: "이야기 장치", desc: "목표·관계·감정·연애·성인", soon: [
    ["처음 등장 때 성인 항목 · 성적 취향 장르 로어", MEM, "memory", "settings"], ["성인 장면 연출 세부 칸", MEM, "memory", "settings"]], folded: ["목표·전개", "인물", "연애 범위", "묘사·지침", "성인"], subOrder: ["목표·전개", "세계", "인물", "관계·감정", "연애·모순", "연애·모순 · 세부 장치", "연애 범위", "묘사·지침", "몸·차림", "성인"] },
  { id: "addons", icon: "package", label: "애드온", desc: "켜 둔 애드온의 설정", soon: [] },
  { id: "app", icon: "monitor", label: "화면·앱", desc: "화면 모드·꾸미기·업데이트·개발자", folded: ["서버·백업", "정리·기록", "도움말", "개발자에게 보내기"], subOrder: ["화면", "업데이트", "고급", "서버·백업", "정리·기록", "개발자에게 보내기", "도움말"], soon: [
    ["더스크 스텔스 켜기", "작업실 → 더스크 스텔스", "stealth"], ["ProtLink+ 켜기 · 시작할 때 확인", "관리 → ProtLink+", "protlink"]] },
];
// 예전 5묶음(AI 모델·기억·기록·기억 넣기·서버·저장소·도구) → 장기 기억 안의 작은 제목으로(AI 모델은 그대로 묶음)
const SUBS = { memory: "기억·기록", inject: "기억 넣기", server: "서버·저장소", tools: "도구" };

const at = (o, p) => p.split(".").reduce((x, k) => x?.[k], o);
const put = (o, p, v) => { const ks = p.split("."), last = ks.pop(); let x = o; for (const k of ks) x = x[k] ??= {}; x[last] = v; };
const POS = [["end", "맨 뒤 (권장)"], ["beforeLastUser", "마지막 사용자 메시지 앞"], ["afterSystem", "시스템 프롬프트 뒤"]];
const opts = (list) => list.map(([value, label]) => ({ value, label }));

export const DEFS = [
  // ---- 캐시·비용 (12-20 3단계: 장기 기억 저장값 inject.* — 기억 옵션 화면과 같은 값)
  { id: "cache.keepAlive", group: "cache", sub: "캐시 유지 (Gemini)", type: "switch", title: "캐시 유지 (Gemini)", desc: "대화가 쉬는 동안 정한 간격으로 짧은 요청을 보내 캐시가 식지 않게 해요. 매번 소액의 요금이 들고, 설정 시간이 지나거나 다른 채팅으로 옮기면 멈춰요. 폰 화면이 꺼진 동안에는 브라우저가 멈춰서 보내지 못해요.",
    def: false, get: (S) => S.inject?.keepAlive?.on === true, path: "inject.keepAlive.on" },
  { id: "cache.keepAlive.every", group: "cache", sub: "캐시 유지 (Gemini)", type: "number", title: "몇 분마다", unit: "분", min: 1, max: 55, step: 1, def: 3, get: (S) => S.inject?.keepAlive?.every ?? 3, path: "inject.keepAlive.every", clamp: (v) => Math.min(55, Math.max(1, Math.round(v))), show: (S) => S.inject?.keepAlive?.on === true },
  { id: "cache.keepAlive.idle", group: "cache", sub: "캐시 유지 (Gemini)", type: "number", title: "쉬면 멈출 때", unit: "분", min: 5, max: 240, step: 5, def: 30, get: (S) => S.inject?.keepAlive?.idle ?? 30, path: "inject.keepAlive.idle", clamp: (v) => Math.min(240, Math.max(5, Math.round(v))), show: (S) => S.inject?.keepAlive?.on === true },
  { id: "cache.trimLimit", group: "cache", sub: "옛 대화 자르기", type: "number", title: "옛 대화 자르는 한도", desc: "대화 기록이 이 토큰을 넘으면 정리된 옛 대화를 잘라 최근 부분만 보내요. 프리셋과 기억은 빼고 대화만 세요. 리스 최대 컨텍스트가 더 작으면 리스 한도를 따라요.", unit: "토큰", min: 8000, max: 2000000, free: true, step: 1000, def: 120000, get: (S) => S.inject?.trimLimit ?? 120000, path: "inject.trimLimit", clamp: (v) => Math.max(8000, Math.round(v)) },
  { id: "cache.trimStory", group: "cache", sub: "옛 대화 자르기", type: "switch", title: "자른 자리에 줄거리 남기기", desc: "자른 옛 대화 자리에 장면 요약을 시간순으로 넣어 줄거리를 이어 줘요.", def: true, get: (S) => S.inject?.trimStory !== false, path: "inject.trimStory" },
  { id: "cache.targetTokens", group: "cache", sub: "기억 넣기 토큰", type: "number", title: "인물 기억", desc: "응답마다 등장인물 기억에 쓰는 양이에요. 너무 크면 비용이 늘어요.", unit: "토큰", min: 200, max: 100000, free: true, step: 100, def: 2000, get: (S) => S.inject?.targetTokens ?? 2000, path: "inject.targetTokens", clamp: (v) => Math.max(200, Math.round(v)),
    set: (s, v) => { s.inject ??= {}; s.inject.targetTokens = v; if ((s.inject.capTokens ?? 8000) < v) s.inject.capTokens = v; } },
  { id: "cache.capTokens", group: "cache", sub: "기억 넣기 토큰", type: "number", title: "전체 상한", desc: "부가 정보까지 합친 최대치예요. 인물 기억보다 작게 하면 인물 기억에 맞춰요.", unit: "토큰", min: 200, max: 100000, free: true, step: 100, def: 8000, get: (S) => S.inject?.capTokens ?? 8000, path: "inject.capTokens", clamp: (v) => Math.max(200, Math.round(v)),
    set: (s, v) => { s.inject ??= {}; s.inject.capTokens = Math.max(v, s.inject.targetTokens ?? 2000); } },
  // ---- 이야기 장치·장기 기억 나머지 (12-20 3단계, inject.* — 기억 옵션 화면과 같은 값)
  { id: "dev.world", group: "devices", sub: "세계", type: "switch", title: "세계 탭 (장소·물건·세력·목표·소문)", desc: "응답에 나온 장소·물건·세력·인물 목표·들은 소문을 모아 장면에 맞는 것만 넣어요.", def: false, get: (S) => S.inject?.world === true, path: "inject.world" },
  { id: "dev.ripple", group: "devices", sub: "세계", type: "switch", title: "사건의 여파", desc: "사건이 세상에 남긴 변화를 기억하고 이야기 날짜를 따라 서서히 회복시켜요.", def: true, get: (S) => S.inject?.ripple !== false, path: "inject.ripple" },
  { id: "dev.routine", group: "devices", sub: "세계", type: "switch", title: "인물의 하루", desc: "인물이 시간대마다 하던 일을 기억해 다시 만날 때 그 모습으로 나와요.", def: true, get: (S) => S.inject?.routine !== false, path: "inject.routine" },
  { id: "dev.arc", group: "devices", sub: "인물", type: "switch", title: "좌절과 전환점", desc: "큰 일을 겪은 인물이 성격대로 대응하거나 성향이 변해요.", def: true, get: (S) => S.inject?.arc !== false, path: "inject.arc" },
  { id: "dev.offscreen", group: "devices", sub: "인물", type: "switch", title: "화면 밖 계획", desc: "장면에 없는 적대 인물 한 명이 뒤에서 움직이고, 흔적만 가끔 보여요.", def: true, get: (S) => S.inject?.offscreen !== false, path: "inject.offscreen" },
  { id: "dev.behindHint", group: "devices", sub: "인물", type: "switch", title: "뒷이야기를 복선으로", desc: "장면 인물의 뒷이야기를 은근한 복선으로 써요.", def: false, get: (S) => S.inject?.behindHint === true, path: "inject.behindHint" },
  { id: "dev.dice", group: "devices", sub: "인물", type: "switch", title: "목표 주사위", desc: "유저와 무관한 인물 행동의 성패를 주사위로 정해요.", def: true, get: (S) => S.inject?.dice !== false, path: "inject.dice" },
  { id: "dev.human", group: "devices", sub: "관계·감정", type: "switch", title: "사람다운 기억", desc: "관계 종류·호칭·말투·둘만의 추억을 기억해요.", def: true, get: (S) => S.inject?.human !== false, path: "inject.human" },
  { id: "dev.cool", group: "devices", sub: "관계·감정", type: "switch", title: "감정이 시간이 지나면 식어요", desc: "적대·두려움은 빨리, 애정은 천천히 누그러져요.", def: true, get: (S) => S.inject?.cool !== false, path: "inject.cool" },
  { id: "dev.beliefs", group: "devices", sub: "관계·감정", type: "switch", title: "거짓말·오해 추적", desc: "누가 무엇을 잘못 믿는지 기억해요. 분석 모델이 약하면 틀릴 수 있어요.", def: false, get: (S) => S.inject?.beliefs === true, path: "inject.beliefs" },
  { id: "dev.human2", group: "devices", sub: "관계·감정", type: "switch", title: "사람다움 더하기", desc: "기분·피로·약속·넘지 않는 선을 기록해 장면 인물에게 반영해요.", def: true, get: (S) => S.inject?.human2 !== false, path: "inject.human2" },
  { id: "dev.status", group: "devices", sub: "몸·차림", type: "switch", title: "상태이상", desc: "취함·부상·감기 같은 상태를 나을 때까지 행동에 반영해요.", def: true, get: (S) => S.inject?.status !== false, path: "inject.status" },
  { id: "dev.outfit", group: "devices", sub: "몸·차림", type: "switch", title: "옷차림·액세서리", desc: "인물이 입은 옷과 액세서리를 기록해 장면과 상태창에 써요.", def: true, get: (S) => S.inject?.outfit !== false, path: "inject.outfit" },
  { id: "dev.race", group: "devices", sub: "몸·차림", type: "switch", title: "종족", desc: "인물의 종족을 기록해 체질·발정기·임신·성감대에 반영해요.", def: true, get: (S) => S.inject?.race !== false, path: "inject.race" },
  { id: "dev.contra", group: "devices", sub: "연애·모순", type: "switch", title: "연애·모순 쓰기", desc: "'평소엔 안 그런데 너한테만' 같은 어긋남을 장면에 살려요. 끄면 예전 호감 지침만 써요.", def: true, get: (S) => S.inject?.contra?.on !== false, path: "inject.contra.on" },
  { id: "dev.contra.pace", group: "devices", sub: "연애·모순", type: "select", title: "속도", desc: "한 단계에 머무는 시간만 달라져요.", options: [{ value: "slow", label: "느리게 (기본)" }, { value: "normal", label: "보통" }, { value: "fast", label: "빠르게" }], def: "slow", get: (S) => S.inject?.contra?.pace ?? "slow", path: "inject.contra.pace", show: (S) => S.inject?.contra?.on !== false },
  { id: "dev.contra.adult", group: "devices", sub: "연애·모순", type: "switch", title: "성인 장면에도 적용", desc: "이 채팅에 성인 프로필이 있을 때만 넣어요.", def: true, get: (S) => S.inject?.contra?.adult !== false, path: "inject.contra.adult", show: (S) => S.inject?.contra?.on !== false },
  { id: "mem.meDoc", group: "memory", sub: "기억·기록", type: "switch", title: "나 위키 문서 자동 만들기", desc: "모든 채팅의 인물 위키에 '나' 문서를 만들고 대화에서 드러난 성격·수치·감정을 기록해요.", def: false, get: (S) => S.inject?.meDoc === true, path: "inject.meDoc" },
  { id: "mem.personaLore", group: "memory", sub: "기억·기록", type: "switch", title: "바꾼 페르소나를 로어북에", desc: "채팅 도중 페르소나를 바꾸면 이전 설명을 이 봇의 로어북 인물 항목으로 저장해요.", def: false, get: (S) => S.inject?.personaLore === true, path: "inject.personaLore" },
  { id: "mem.forkInherit", group: "memory", sub: "기억·기록", type: "switch", title: "분기한 채팅에 기억 이어받기", desc: "채팅을 분기·복사하면 갈라지기 전까지의 기억을 이어받아요.", def: true, get: (S) => S.inject?.forkInherit !== false, path: "inject.forkInherit" },
  { id: "mem.nameLinks", group: "memory", sub: "보이는 것", type: "switch", title: "캐릭터 상태창 (본문 이름 링크)", desc: "본문의 인물 이름을 누르면 그 인물 상태창이 떠요.", def: true, get: (S) => S.inject?.nameLinks !== false, path: "inject.nameLinks" },
  { id: "mem.scenePanel", group: "memory", sub: "보이는 것", type: "switch", title: "장면 상태창 (응답 아래)", desc: "응답 아래에 날짜·시간·장소·날씨·등장인물 상태창을 보여 줘요.", def: true, get: (S) => S.inject?.scenePanel !== false, path: "inject.scenePanel" },
  { id: "mem.skipOoc", group: "memory", sub: "기억·기록", type: "switch", title: "OOC 상담은 기록하지 않기", desc: "켜 두면(기본) (OOC: …)·[OOC: …]·((…)) 같은 OOC 내용은 기억과 위키에서 빼요. RP와 섞여 있으면 실제 이야기만 기록돼요.", def: true, get: (S) => S.skipOoc !== false, path: "skipOoc" },
  { id: "mem.backfillExtras", group: "memory", sub: "지난 대화 분석", type: "switch", title: "지난 대화 분석에 함께 기록", desc: "지난 대화 분석 때 인물 위키도 함께 채워요. 묶음마다 AI 호출이 1번쯤 더 들어요.", def: true, get: (S) => S.backfillExtras !== false, path: "backfillExtras" },
  { id: "cache.trimOld", group: "cache", sub: "옛 대화 자르기", type: "switch", title: "옛 대화 자르기", desc: "대화 기록이 한도를 넘으면 이미 정리된 옛 대화를 한꺼번에 잘라 최근 20%만 보내요. 캐시 효율이 높아 비용이 줄어요.", def: true, get: (S) => S.inject?.trimOld !== false, path: "inject.trimOld" },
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
  { id: "groupPeople", group: "model", tier: "more", type: "switch", title: "인물 여러 명 한 번에 묻기", desc: "켜 두면(기본) 인물 2~3명을 한 번에 물어 AI 호출과 토큰을 줄여요.", def: true, get: (S) => S.groupPeople !== false, path: "groupPeople" },
  { id: "light", group: "model", tier: "more", type: "switch", title: "가벼운 모델 모드", desc: "flash·mini 같은 모델이 형식을 못 맞출 때", help: "세부 분석을 최대 3명으로 줄이고 속마음·갈등·추억은 요구하지 않아요.", def: false, get: (S) => S.light === true, path: "light" },
  { id: "staged", group: "model", tier: "more", type: "switch", title: "단계별 분석", desc: "상황을 먼저 파악한 뒤 중요한 인물마다 나눠서 분석해요(최대 6명). 응답이 길어져 형식이 깨지는 일을 줄여요.", def: true, get: (S) => S.staged !== false, path: "staged" },

  // ---- 기억·기록
  { id: "autoRecord", group: "memory", tier: "common", type: "switch", title: "전체 자동 기록", desc: "응답마다 인물·장면을 자동으로 기록", def: true, get: (S) => S.autoRecord !== false, path: "autoRecord" },
  { id: "confirm", group: "memory", tier: "common", type: "select", title: "자동 기록 시점", options: opts([["next", "다음 입력을 보낼 때 (권장)"], ["now", "응답을 받은 직후"]]), def: "next",
    help: "‘다음 입력을 보낼 때’는 내가 다음 말을 보내는 순간 직전 응답을 확정해서 기록해요. 리롤하거나 고치는 중인 응답은 기록하지 않아요. 대신 마지막 응답은 다음 말을 보낼 때까지 기록되지 않아요.",
    get: (S) => S.confirm ?? "next", set: (s, v) => { s.confirm = v; s.potStore = { ...(s.potStore ?? {}), confirm: v }; } },
  { id: "loreOnly", group: "memory", tier: "common", type: "switch", title: "로어북에 있는 인물만 새로 기록", desc: "켜 두면 봇 설명이나 로어북에 이름이 있는 인물만 위키에 새로 만들어요. 로어북이 비어 있으면 제한하지 않아요.", def: true, get: (S) => S.loreOnly !== false, path: "loreOnly" },
  { id: "startTurn", group: "memory", tier: "more", type: "number", title: "기록 시작 턴", desc: "1이면 첫 응답부터", min: 1, max: 50, def: 1, path: "startTurn", clamp: (v) => Math.max(1, v) },
  { id: "everyN", group: "memory", tier: "more", type: "number", title: "N턴마다 분석", min: 1, max: 20, def: 1, path: "everyN", clamp: (v) => Math.max(1, v) },
  { id: "minChars", group: "memory", tier: "more", type: "number", title: "짧은 응답 기준", desc: "이보다 짧은 응답은 기록 안 함", unit: "글자", min: 0, max: 2000, step: 10, def: 120, path: "minChars" },
  { id: "personCap", group: "memory", tier: "more", type: "number", title: "인물당 기록 상한", desc: "넘으면 사소한 기록부터 고르게 솎아요", unit: "개", min: 20, max: 2000, free: true, step: 10, def: 1000, path: "personCap", clamp: (v) => Math.max(20, v) },

  // ---- 기억 넣기
  { id: "inject.fromTurn", group: "inject", tier: "common", type: "number", title: "기억 넣기 시작 턴", min: 1, max: 50, def: 1, path: "inject.fromTurn", clamp: (v) => Math.max(1, v) },
  { id: "inject.lang", group: "inject", tier: "common", type: "select", title: "응답 언어", options: opts([["ko", "한국어 (기본)"], ["en", "English — 기억은 한국어, 응답은 영어"], ["ja", "日本語 — 기억은 한국어, 응답은 일본어"], ["auto", "자동 — 최근 응답의 언어에 맞춤"]]), def: "ko", get: (S) => S.inject?.lang ?? "ko", path: "inject.lang" },
  { id: "inject.position", group: "inject", tier: "common", type: "select", title: "기억 넣는 위치", options: opts(POS), def: "end", path: "inject.position",
    warn: (v) => v === "afterSystem" ? "이 위치는 매 턴 바뀌는 기억이 대화보다 앞에 와서 프롬프트 캐시가 거의 깨져요. 캐시를 쓴다면 ‘맨 뒤’를 권해요." : "" },
  { id: "inject.eventTokens", group: "inject", tier: "more", type: "number", title: "이야기 요약 토큰", unit: "토큰", min: 0, max: 4000, free: true, step: 100, def: 2000, path: "inject.eventTokens" },
  { id: "inject.recentSkip", group: "inject", tier: "more", type: "number", title: "최근 메시지 겹침 제외", desc: "최근 대화와 겹치는 기억은 빼요", unit: "개", min: 0, max: 40, def: 8, path: "inject.recentSkip" },
  { id: "inject.wikiPosition", group: "inject", tier: "more", type: "select", title: "인물 위키·디렉터 노트 위치", options: opts([["end", "맨 뒤 (기본·권장)"], ...POS.slice(1)]), def: "end", get: (S) => S.inject?.wikiPosition ?? "end", path: "inject.wikiPosition",
    help: "위키가 대화보다 앞에 오면 내용이 바뀔 때마다 캐시가 깨져요. 캐시를 쓴다면 ‘마지막 사용자 메시지 앞’을 권해요.",
    warn: (v) => v === "afterSystem" ? "지금 위치에서는 위키가 바뀔 때마다 캐시가 깨져요." : "" },
  { id: "inject.wikiRole", group: "inject", tier: "more", type: "select", title: "인물 위키·디렉터 노트 역할", options: opts([["system", "system (기본)"], ["user", "user"]]), def: "system", get: (S) => S.inject?.wikiRole ?? "system", path: "inject.wikiRole" },

  // ---- 서버·저장소
  { id: "backend", group: "server", tier: "common", type: "select", title: "기억 저장소", options: opts([["auto", "자동"], ["local", "플러그인"], ["bardwiki", "BardWiki"], ["off", "끔"]]), def: "auto", path: "backend", after: "refresh" },
  { id: "serverAnalysis", group: "server", tier: "more", type: "switch", title: "서버에서 지난 대화 분석", desc: "따로 서버(Dusk Cellar)를 연결해 쓰는 분만 해당돼요. ‘지난 대화 분석’을 서버가 대신 처리해요.", def: true, get: (S) => S.serverAnalysis !== false, path: "serverAnalysis" },
  { id: "serverModel", group: "server", tier: "more", type: "select", title: "서버 분석에 쓸 모델", options: "serverPresets", def: "", get: (S) => S.serverModel?.presetId ?? "", set: (s, v) => { s.serverModel = { presetId: v }; },
    help: "‘내 API’ 모델을 고르면 화면을 닫아도 끝까지 진행돼요. 리스 모델을 쓰면 리스 화면이 켜져 있을 때만 진행돼요." },

  // ---- 도구(옛 창을 그대로 연다)
  { id: "tool.embed", group: "tools", type: "action", title: "임베딩(의미 검색)", desc: "뜻이 비슷한 기억을 찾아 넣어요", action: "embed", label: "임베딩 설정" },
  { id: "tool.hypa", group: "tools", type: "action", title: "HypaPlus에서 가져오기", desc: "HypaPlus 기억을 장면·인물 기록으로 옮겨요", action: "hypa", label: "가져오기" },
  { id: "tool.history", group: "tools", type: "action", title: "설정 변경 이력", desc: "언제 무엇을 바꿨는지 보고 되돌려요", action: "history", label: "이력 보기" },
];

// 12-20 남은 옛 자리(장기 기억 '기억 옵션'에만 있던 칸). 값·기본값·저장 자리는 mhome.js·guidesui.js와 같다(애드온 화면에도 그대로 남음)
const O = (a) => a.map(([value, label]) => ({ value, label }));
const selD = (id, group, sub, title, desc, path, def, opts, extra = {}) => ({ id, group, sub, type: "select", title, desc, options: O(opts), def, get: (S) => at(S, path) ?? def, path, ...extra });
const swD = (id, group, sub, title, desc, path, def, extra = {}) => ({ id, group, sub, type: "switch", title, desc, def, get: def ? (S) => at(S, path) !== false : (S) => at(S, path) === true, path, ...extra });
const numSel = (id, group, sub, title, desc, path, def, opts) => ({ id, group, sub, type: "select", title, desc, options: O(opts.map(([v, l]) => [String(v), l])), def: String(def), get: (S) => String(Number(at(S, path)) || def), set: (s, v) => put(s, path, Number(v)), path });
const contraOn = (S) => S.inject?.contra?.on !== false;
const CONTRA_DEV = [["guess", "마음 온도차·착각"], ["tell", "몸의 신호"], ["unsaid", "하지 못한 말·다음 날 어색함"], ["firsts", "처음들·속도"], ["noted", "사소한 기억·우리끼리"], ["eyes", "주변의 눈"], ["world", "세계의 방해·장면의 긴장"]];
const interruptOf = (S) => { const i = S.inject?.contra?.interrupt; return i?.mode === "off" ? "off" : i?.mode === "manual" ? `m${i.pct ?? 15}` : "auto"; };
DEFS.push(
  selD("dev.behind", "devices", "목표·전개", "이야기 뒤에서 (뒷이야기)", "유저가 없는 자리에서 인물이 한 일·속마음을 기록해요.", "inject.behind", "some", [["off", "끔"], ["some", "가끔"], ["often", "자주"]]),
  selD("dev.goalAct", "devices", "목표·전개", "목표대로 행동하기", "인물이 품은 목표와 다음 행동을 대화에 반영해요.", "inject.goalAct", "normal", [["off", "끔"], ["weak", "약하게"], ["normal", "보통"], ["strong", "강하게"]]),
  selD("dev.chance", "devices", "목표·전개", "우연한 일", "유저와 상관없는 작은 일이 가끔 배경에서 일어나요.", "inject.chance", "weak", [["off", "끄기"], ["weak", "드물게"], ["normal", "가끔"], ["strong", "자주"]]),
  selD("dev.grain", "devices", "목표·전개", "이번 판의 결", "새 채팅마다 인물의 작은 성향 차이·고민·초반 사건을 정해 그 채팅 내내 유지해요.", "inject.grain", "normal", [["off", "끔"], ["weak", "약하게"], ["normal", "보통"], ["strong", "강하게"]]),
  selD("dev.conflict", "devices", "목표·전개", "이야기 모순 풀기", "앞뒤가 안 맞는 기록이 생기면 어떻게 할지 골라요.", "inject.conflict", "character", [["character", "성격대로 풀기"], ["fix", "기록 고치기(확신 높은 쪽)"], ["keep", "그냥 두기"], ["ask", "물어보기"]]),
  selD("dev.diceLevel", "devices", "인물", "주사위 난이도", "후하게일수록 잘 성공해요.", "inject.diceLevel", "normal", [["weak", "후하게"], ["normal", "보통"], ["strong", "엄격하게"]], { show: (S) => S.inject?.dice !== false }),
  { id: "dev.contra.interrupt", group: "devices", sub: "연애·모순", type: "select", title: "‘하필 그때’ 세계 방해", desc: "분위기가 무르익었을 때 제3자나 전화 같은 방해를 넣어요.",
    options: O([["auto", "자동 (긴장·단계로)"], ["m5", "드물게 5%"], ["m15", "가끔 15%"], ["m30", "자주 30%"], ["off", "끔"]]), def: "auto", get: interruptOf, path: "inject.contra.interrupt", show: contraOn,
    set: (s, v) => { s.inject ??= {}; s.inject.contra = { ...(s.inject.contra ?? {}), interrupt: v === "auto" ? { mode: "auto" } : v === "off" ? { mode: "off" } : { mode: "manual", pct: Number(v.slice(1)) } }; } },
  ...CONTRA_DEV.map(([k, title]) => ({ id: `dev.contra.dev.${k}`, group: "devices", sub: "연애·모순 · 세부 장치", type: "switch", title, def: true, show: contraOn, path: "inject.contra.off",
    get: (S) => !(S.inject?.contra?.off ?? []).includes(k),
    set: (s, v) => { s.inject ??= {}; const c = s.inject.contra = { ...(s.inject.contra ?? {}) }; const o = new Set(c.off ?? []); if (v) o.delete(k); else o.add(k); c.off = [...o]; } })),
  ...[["hetero", "이성애", true], ["gl", "GL (여-여)", true], ["bl", "BL (남-남)", false]].map(([k, title, def]) => ({ id: `dev.romance.${k}`, group: "devices", sub: "연애 범위", type: "switch", title, def, path: `inject.romance.${k}`,
    desc: k === "hetero" ? "이성적 호감·질투가 생길 조합이에요. 끈 조합은 우정·존중으로만 이어져요." : undefined,
    get: (S) => (def ? S.inject?.romance?.[k] !== false : S.inject?.romance?.[k] === true) })),
  swD("dev.guides", "devices", "묘사·지침", "묘사 지침 (심리학·해부학)", "장면에 맞는 감정·몸 묘사 지침을 2개까지 넣어요. 조각 고치기는 장기 기억 화면에서.", "inject.guides", true),
  swD("dev.heart", "devices", "묘사·지침", "섞인 마음 (겉과 속)", "상반된 감정이 클 때 성격에 맞는 겉행동 지침을 넣어요.", "inject.heart", true),
  swD("dev.quirks", "devices", "묘사·지침", "버릇 교정", "최근 응답에 반복된 클리셰·문장 패턴을 다음 응답에서 피하게 해요.", "inject.quirks", true),
  selD("dev.lustMax", "devices", "성인", "성욕이 가득 찼을 때", "성욕 게이지가 90을 넘었을 때 어떻게 할지예요.", "inject.lustMax", "hint", [["off", "끄기"], ["hint", "간접적으로 전달"], ["event", "이벤트 발생"]],
    { get: (S) => { const v = S.inject?.lustMax; return v === "off" || v === "event" ? v : "hint"; } }),
  swD("mem.recordKo", "memory", "기억·기록", "기록은 한국어로", "영어로 대화해도 기억과 인물 위키를 한국어로 기록해요.", "inject.recordKo", true),
  numSel("mem.profileBatch", "memory", "기억·기록", "인물 프로필 묶음", "프로필 호출 한 번에 처리할 인물 수예요. 크면 빠르지만 잘릴 수 있어요.", "profileBatch", 5, [[1, "1명씩"], [2, "2명씩"], [3, "3명씩"], [4, "4명씩"], [5, "5명씩(기본)"], [6, "6명씩"], [8, "8명씩"], [10, "10명씩"]]),
  numSel("mem.backfillBatch", "memory", "지난 대화 분석", "묶음 크기", "크게 하면 호출 수가 줄어요.", "backfillBatch", 3, [[1, "1개씩"], [2, "2개씩"], [3, "3개씩(기본)"], [5, "5개씩"], [8, "8개씩"]]),
  numSel("mem.backfillParallel", "memory", "지난 대화 분석", "동시 처리", "2~3개를 함께 보내면 빨라져요. 요청 한도가 나면 저절로 줄여요.", "backfillParallel", 1, [[1, "하나씩(기본)"], [2, "2개 동시"], [3, "3개 동시"]]),
  swD("mem.inject.on", "memory", "대화에 넣기", "기억을 대화에 넣기", "끄면 기록만 하고 응답에는 넣지 않아요.", "inject.on", true),
  swD("mem.inject.plus", "memory", "대화에 넣기", "장부 넣기", "안 풀린 이야기·관계 변화·지식 경계를 함께 넣어요.", "inject.plus", true),
  swD("mem.inject.stage3", "memory", "대화에 넣기", "인물 관점·내면 넣기", "관점·내면·기대 불일치를 넣어요. 토큰이 늘 수 있어요.", "inject.stage3", true),
);

for (const d of DEFS) if (SUBS[d.group]) { d.sub = SUBS[d.group]; d.group = "memory"; }
// 묶음을 쓰려면 장기 기억 애드온이 있어야 하는지(값을 장기 기억 저장소에 둔다)
export const NEEDS_MEMORY = new Set(["model", "memory", "cache", "devices"]);

export const readDef = (d, S) => d.get ? d.get(S) : at(S, d.path);
export function writeDef(d, s, v) {
  if (d.type === "number") v = Math.min(d.free ? Number.MAX_SAFE_INTEGER : d.max ?? 1e9, Math.max(d.min ?? -1e9, Number(v) || 0));
  if (d.clamp) v = d.clamp(v);
  if (d.set) d.set(s, v); else put(s, d.path, v);
}
export const isChanged = (d, S) => d.type !== "action" && readDef(d, S) !== d.def;
// 기본값이 엔진 기본값(DEFAULT_SETTINGS)과 어긋나지 않는지 시험용. 코어 파일에 기억 저장소를 묶지 않으려고 기본값 표는 받아서 쓴다
export const engineDefault = (d, base) => d.path && !d.get ? at(base, d.path) : undefined;
