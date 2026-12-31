// 설정 2단계(12-20): 장기 기억 저장소가 아닌 곳에 사는 설정(홈 빠른 설정·작업실 설정·애드온 줄)을 새 설정 화면에 옮긴 표.
// 값은 옛 화면과 같은 함수로 읽고 같은 곳에 저장한다(옛 자리와 늘 같은 값). 옛 자리는 4단계에서 바로가기로 바꾼다.
// 줄 하나 = { id, group, sub, title, desc, type: "switch"|"select"|"open", options?, load(): Promise<값>, save(v): Promise<알림 글>, open?(), value?(v) }
//  - open: 누르면 옛 창(출력량·플로팅 버튼·유저 편향 자세히 등)을 열고, 닫은 뒤 load()로 다시 읽는다. value(v)는 오른쪽에 보일 글.
// ctx가 있어야 하는 것만 여기. 순수 표(defs.js)는 시험에서 바로 불러 쓴다.
import { quickValues, setFair, setDice, setDiceShow, setCallShow, setImgFix, setImgHint, setStory, setPersonaFab, outLenText } from '../../ui/quickdata.js';
import { isBardHost } from '../../data/turninfo.js';
import { openFab, openOutLen } from '../../ui/quickset.js';
import { openDiceDetail, LEVEL_LABEL } from '../../ui/dicedetail.js';
import { loadDiceLevel } from '../../data/fairplay.js';
import { LORE_DEFAULTS, loadLoreSettings, saveLoreSettings } from '../../data/lorerules.js';
import { loadMemoryButtonOn } from '../../data/memorybuttonkey.js';
import { openMenuOrder } from '../../ui/screens/menuorder.js';
import { watchDefaults } from '../../ui/watch.js';
import { fpsOn, toggleFps } from '../../ui/fpsmeter.js';
import { pushHist } from '../../engine/settingsutil.js';
import { ADDON_URL_KEY, ADDON_TEST_URL } from '../../data/addons.js';
import { USES, FIXED, RISU_SLOTS, loadUses, saveUse } from '../../data/modeluse.js';
import { cacheData, CACHE_TEXT } from '../../ui/screens/memory/cachedata.js';
import { getCfg, saveCfg } from '../../data/modelhub.js';
import { STAGES, STAGE_LABEL } from '../../engine/modelcfg.js';

const opts = (list) => list.map(([value, label]) => ({ value, label }));
const onOff = (v, name) => `${name}을 ${v ? "켰어요" : "껐어요"}.`;

export function ctxDefs(ctx) {
  const api = ctx.api;
  // 여러 줄이 같이 쓰는 값은 한 번만 읽는다. 잠깐만 나눠 쓴다: 전에는 처음 읽은 값을 계속 써서, 켠 뒤 창을 다시 열면 저장은 됐는데 꺼짐으로 보였다(12-31)
  let qv = null, lore = null;
  const quick = () => { if (!qv) { const p = qv = quickValues(ctx), end = () => { const t = setTimeout(() => { if (qv === p) qv = null; }, 300); t?.unref?.(); }; p.then(end, end); } return qv; };
  const lr = () => (lore ??= loadLoreSettings(api).catch(() => ({ ...LORE_DEFAULTS })));
  const saveLore = async (patch) => {
    const cur = { ...(await lr()), ...patch }; lore = Promise.resolve(cur);
    await saveLoreSettings(api, cur); ctx.loreRuntime?.setSettings?.(cur); ctx.loreLog?.setSettings?.(cur);
  };
  const q = (k) => async () => (await quick())[k], put = (f) => (v) => { qv = null; return f(ctx, v); };
  const ui = (k) => async () => watchDefaults(ctx.prefs.ui)[k];
  const saveUi = (k, name, after) => async (v) => { await ctx.prefs.saveUi({ [k]: v }); after?.(v); return onOff(v, name); };
  const dice = { id: "story.dice", group: "story", sub: "전개", type: "open", title: "유저 편향 없애기", desc: "캐릭터가 나만 편들지 않게 해요. 누르면 세기를 고르는 창이 열려요.",
    load: async () => ({ on: !!(await quick()).dice, level: await loadDiceLevel(api).catch(() => "normal") }),
    value: (v) => (v?.on ? LEVEL_LABEL[v.level] ?? "보통" : "꺼짐"),
    open: async (v) => { await openDiceDetail(ctx, { on: !!v?.on, level: v?.level ?? "normal" }, { setOn: async (on) => { const fair = (await quick()).fair; const r = await setDice(ctx, on, fair); qv = null; ctx.toast?.(r.msg); } }); qv = null; } };

  return [
    // ── 이야기 연출
    { id: "story.fair", group: "story", sub: "전개", type: "switch", title: "공정한 전개", desc: "내 뜻대로만 흐르지 않게 해요.", load: q("fair"), save: put(setFair) },
    dice,
    { id: "story.time", group: "story", sub: "전개", type: "switch", title: "이야기 시간 자동 삽입", desc: "이야기 속 시각을 AI에게 알려줘요.", load: q("story"), save: put(setStory) },
    ctx.outLen ? { id: "story.outLen", group: "story", sub: "전개", type: "open", title: "출력량", desc: "응답 본문 글자 수를 몇 자 이상·이하로(추론 제외)", load: q("outLen"), value: outLenText,
      open: () => openOutLen(ctx, {}).then(() => { qv = null; }) } : null,
    ctx.imgFix ? { id: "story.imgFix", group: "story", sub: "이미지 태그", type: "switch", title: "이미지 태그 자동 교정", desc: "AI가 틀리게 쓴 에셋 이미지 태그를 이 봇의 실제 에셋 이름으로 고쳐요.", load: q("imgFix"), save: put(setImgFix) } : null,
    ctx.imgFix ? { id: "story.imgHint", group: "story", sub: "이미지 태그", type: "switch", title: "이미지 태그 상황 알림", desc: "직전 옷·동작과 쓸 수 있는 태그를 AI에게 다시 알려줘요.", load: q("imgHint"), save: put(setImgHint) } : null,
    ctx.skills ? { id: "story.cocoa", group: "story", sub: "코코아", type: "switch", title: "코코아 기능 켜기", desc: "고른 스킬 지침을 AI 요청에 붙여요. 스킬은 기억 → 코코아에서 골라요.",
      load: async () => !!(await ctx.skills.getCfg()).on, save: async (v) => { const cfg = await ctx.skills.getCfg(); await ctx.skills.saveCfg({ ...cfg, on: v }); return v ? "스킬 주입을 켰어요." : "스킬 주입을 껐어요."; } } : null,
    { id: "story.reroll", group: "story", sub: "로어북", type: "select", title: "다시 생성(리롤) 때 로어북", desc: "확률로 켜지는 로어북을 다시 굴릴지", options: opts([["new", "새로 굴리기"], ["keep", "이전 결과 유지"]]),
      load: async () => ((await lr()).reroll === "keep" ? "keep" : "new"), save: async (v) => { await saveLore({ reroll: v }); return "저장했어요."; } },
    { id: "story.boundary", group: "story", sub: "로어북", type: "select", title: "이름 경계", desc: "키가 다른 낱말 속에 끼어 잘못 켜지는 걸 막아요", options: opts([["short", "짧은 이름만 (추천)"], ["all", "모든 키"], ["off", "끄기"]]),
      load: async () => { const b = (await lr()).boundary; return ["off", "all"].includes(b) ? b : "short"; }, save: async (v) => { await saveLore({ boundary: v }); return "저장했어요."; } },
    { id: "story.lorelog", group: "story", sub: "로어북", type: "switch", title: "로어북 로그", desc: "응답마다 들어간 로어북을 남겨요", load: async () => (await lr()).log !== false, save: async (v) => { await saveLore({ log: v }); return onOff(v, "로어북 로그"); } },

    // ── 채팅에 보이는 것
    { id: "chat.diceShow", group: "chat", sub: "응답 아래", type: "switch", title: "주사위 결과 표시", desc: "응답 아래에 굴린 값과 판정을 보여줘요.", load: q("diceShow"), save: put(setDiceShow) },
    isBardHost(api) ? null : { id: "chat.callShow", group: "chat", sub: "응답 아래", type: "switch", title: "모델 호출 표시", desc: "모델·걸린 시간·토큰·들어간 로어북을 보여줘요.", load: q("callShow"), save: put(setCallShow) },
    { id: "chat.lorebtn", group: "chat", sub: "응답 아래", type: "switch", title: "응답 아래 로어북 버튼", desc: "📖 버튼을 누르면 그 응답에 들어간 로어북을 봐요.", load: async () => (await lr()).button !== false, save: async (v) => { await saveLore({ button: v }); return v ? "로어북 버튼을 보여요." : "로어북 버튼을 숨겼어요."; } },
    ctx.turnInfo ? { id: "chat.cacheAlert", group: "chat", sub: "응답 아래", type: "switch", title: "캐시 깨짐 알림", desc: "캐시가 깨지면 화면 구석에 잠깐 알려요.", load: async () => ctx.turnInfo.isCacheAlert?.() !== false, save: async (v) => { await ctx.turnInfo.setCacheAlert(v); return onOff(v, "캐시 깨짐 알림"); } } : null,
    { id: "chat.fab", group: "chat", sub: "떠 있는 버튼", type: "open", title: "플로팅 버튼 설정", desc: "채팅 위 동그란 관계도 버튼 · 켜기·크기·불투명도", load: q("fab"), value: (v) => (v ? "켜짐" : "꺼짐"), open: () => openFab(ctx, {}).then(() => { qv = null; }) },
    ctx.personaFab ? { id: "chat.personaFab", group: "chat", sub: "떠 있는 버튼", type: "switch", title: "플로팅 버튼 페르소나 칸", desc: "떠 있는 막대에 ‘페르소나(봇 맞춤)’ 칸을 보여줘요.", load: q("personaFab"), save: put(setPersonaFab) } : null,
    { id: "chat.aiStop", group: "chat", sub: "떠 있는 버튼", type: "switch", title: "리스 화면의 ‘생성 중지’ 막대", desc: "Dusk 창을 닫았을 때 기억 자동 기록 같은 AI 작업이 돌면 오른쪽 아래에 떠요.",
      load: async () => ctx.prefs.ui?.aiStopFloat !== false, save: async (v) => { await ctx.prefs.saveUi({ aiStopFloat: v }); ctx.aiStop?.sync?.(); return v ? "AI 작업 중에 생성 중지 막대를 보여요." : "리스 화면에는 생성 중지 막대를 띄우지 않아요."; } },
    ctx.chatMenu ? { id: "chat.menuQuick", group: "chat", sub: "채팅 메뉴", type: "switch", title: "채팅 메뉴의 빠른 설정", desc: "입력창 옆 메뉴에 공정한 전개·유저 편향·주사위 결과 표시", load: () => ctx.chatMenu.isOn().catch(() => true), save: async (v) => { await ctx.chatMenu.setOn(v); return v ? "채팅 메뉴에 빠른 설정을 보여요." : "채팅 메뉴의 빠른 설정을 숨겼어요."; } } : null,
    { id: "chat.memBtn", group: "chat", sub: "채팅 메뉴", type: "switch", title: "채팅 메뉴의 [관계도] 버튼", desc: "누르면 인물 관계도가 열려요.", load: () => loadMemoryButtonOn(api),
      save: async (v) => { const ok = await ctx.memoryButton?.set(v); return ok === false ? "저장했어요. 리스를 새로 고치면 적용돼요." : v ? "채팅 메뉴에 관계도 버튼을 보여요." : "채팅 메뉴의 관계도 버튼을 숨겼어요."; } },
    ctx.menuOrder ? { id: "chat.menuOrder", group: "chat", sub: "채팅 메뉴", type: "open", title: "채팅 메뉴 순서·숨기기", desc: "입력창 ☰ 메뉴 항목을 옮기거나 숨겨요(리스·플러그인 항목 모두)", load: async () => null, value: () => "", open: () => openMenuOrder(ctx, ctx.menuOrder) } : null,
    // 애드온이 홈 빠른 설정에 내준 줄(캐릭터 상태창·장면 상태창·인물 속마음·오토 스크롤 등) — 같은 값
    ...(ctx.ext?.list?.("data", "home.quick") ?? []).flatMap((f) => { try { return f(ctx) ?? []; } catch { return []; } }).map((r) => ({
      id: `chat.addon.${r.id}`, group: "chat", sub: "애드온", type: r.kind === "open" ? "open" : "switch", title: r.title, desc: r.desc,
      load: r.kind === "open" ? async () => null : () => r.get(), save: (v) => r.set(ctx, v), value: () => { try { return String(r.value?.() ?? ""); } catch { return ""; } }, open: () => r.open?.() })),

    // ── 화면·앱
    { id: "app.uiMode", group: "app", sub: "화면", type: "select", title: "화면 모드", desc: "고급을 켜면 각 화면에 세부 설정이 더 보여요.", options: opts([["simple", "간단"], ["advanced", "고급"]]),
      load: async () => (ctx.prefs.uiMode === "advanced" ? "advanced" : "simple"), save: async (v) => { await ctx.setUiMode(v); return v === "advanced" ? "고급 화면으로 바꿨어요." : "간단 화면으로 바꿨어요."; } },
    { id: "app.layout", group: "app", sub: "화면", type: "select", title: "메뉴 위치", desc: "PC에서 메뉴를 왼쪽 아이콘 줄(누르면 가운데에 세부 판) 또는 위쪽 줄에 둬요. 폰은 늘 아래 탭이에요.", options: opts([["left", "왼쪽 아이콘 줄"], ["top", "위쪽 줄"]]),
      load: async () => (ctx.prefs.ui?.theme?.layout === "top" ? "top" : "left"), save: async (v) => { await ctx.setLayout(v); return v === "top" ? "메뉴를 위쪽에 둬요." : "메뉴를 왼쪽에 둬요."; } },
    { id: "app.look", group: "app", sub: "화면", type: "open", title: "플러그인 꾸미기", desc: "밝기(라이트·다크)·포인트 색·글자 크기", load: async () => null, value: () => "", open: async () => ctx.go("look") },
    ctx.coreUp ? { id: "app.coreAuto", group: "app", sub: "업데이트", type: "switch", title: "알아서 업데이트", desc: "코어 애드온의 새 버전이 나오면 뒤에서 받아 둬요. 다른 애드온은 늘 알아서 업데이트돼요.",
      load: async () => ctx.coreUp.status().auto, save: async (v) => { await ctx.coreUp.setAuto(v); return v ? "새 버전을 알아서 받아요." : "새 버전을 알아서 받지 않아요."; } } : null,
    ctx.coreUp ? { id: "app.coreIdle", group: "app", sub: "업데이트", type: "switch", title: "쓰지 않는 틈에 바꾸기", desc: "리스를 다시 열지 않아도 새 버전으로 바뀌어요. 그때 다른 플러그인도 함께 다시 켜져요.", load: ui("coreIdle"), save: saveUi("coreIdle", "쓰지 않는 틈에 바꾸기") } : null,
    { id: "app.updateNotice", group: "app", sub: "업데이트", type: "switch", title: "업데이트 알림", desc: "Dusk나 애드온에 새 버전이 나오면 화면 오른쪽 위에 알려요. 알림을 꺼도 자동 업데이트는 유지돼요.", load: ui("updateNotice"), save: saveUi("updateNotice", "업데이트 알림") },
    { id: "app.autoDetect", group: "app", sub: "업데이트", type: "switch", title: "새로 가져온 봇 자동 감지", desc: "봇이나 모듈을 새로 가져오면 기존 항목의 새 버전인지 확인해 이어 붙일지 물어요.", load: ui("autoDetect"), save: saveUi("autoDetect", "자동 감지", (v) => ctx.watcher?.setEnabled(v)) },
    { id: "app.trashCopies", group: "app", sub: "업데이트", type: "switch", title: "이어 붙인 뒤 받은 사본을 휴지통으로", desc: "새 버전을 이어 붙인 뒤, 대화가 없는 사본 봇은 자동으로 휴지통으로 옮겨요.", load: ui("trashCopies"), save: saveUi("trashCopies", "사본 정리") },
    { id: "app.chatBackup", group: "app", sub: "업데이트", type: "switch", title: "업데이트 전 백업에 채팅도 넣기", desc: "업데이트 전 백업에 채팅도 함께 담아요. 채팅이 많으면 백업 용량이 커져요.", load: ui("chatBackup"), save: saveUi("chatBackup", "채팅 백업") },
    ctx.hub?.setStats ? { id: "app.stats", group: "app", sub: "개발자에게 보내기", type: "switch", title: "익명 사용 통계", desc: "하루 한 번 무작위 ID·버전·애드온 목록만 보내요. 대화·봇·키는 보내지 않아요.",
      load: async () => (await ctx.hub.statsOn?.().catch?.(() => true)) ?? true, save: async (v) => { await ctx.hub.setStats(v); return v ? "익명 사용 통계를 보내요. 고마워요!" : "사용 통계를 보내지 않아요."; } } : null,
    ctx.hub?.setCacheStats ? { id: "app.cacheStats", group: "app", sub: "개발자에게 보내기", type: "switch", title: "캐시 통계 보내기", desc: "캐시가 깨지는 버그를 찾는 데 도움이 돼요. 보낼 내용은 작업실 → 설정에서 먼저 볼 수 있어요.",
      load: async () => (await ctx.hub.cacheAnswer?.()) === "on", save: async (v) => { await ctx.hub.setCacheStats(v); return v ? "캐시 통계를 보내요. 고마워요!" : "캐시 통계를 보내지 않아요."; } } : null,
    ctx.hub?.setBreakMode ? { id: "app.breaks", group: "app", sub: "개발자에게 보내기", type: "select", reload: true, title: "깨진 순간의 정보 보내기", desc: "캐시가 깨진 순간의 요청 모양과, 앞 요청과 같은지 견준 결과를 보내요. 대화 글은 넣지 않아요.", options: opts([["on", "보내기"], ["basic", "기본 항목만"], ["off", "보내지 않기"]]),
      load: async () => (await ctx.hub.breakMode()) || "off", save: async (v) => { await ctx.hub.setBreakMode(v); return v === "off" ? "깨짐 정보를 보내지 않아요." : "깨짐 정보를 보내요. 고마워요!"; } } : null,
    ctx.hub?.setBreakMode ? { id: "app.breakText", group: "app", sub: "개발자에게 보내기", type: "switch", reload: true, title: "깨진 자리의 글도 보내기", desc: "깨진 자리 앞뒤 글을 함께 보내요. 대화와 프롬프트가 그대로 들어갈 수 있어요. 30일 뒤 지워요.",
      load: async () => (await ctx.hub.breakAnswer()) === "all", save: async (v) => { if (v && !["all", "notext"].includes(await ctx.hub.breakAnswer())) throw new Error("먼저 ‘깨진 순간의 정보 보내기’를 켜 주세요"); if (v || (await ctx.hub.breakAnswer()) === "all") await ctx.hub.setBreaks(v ? "all" : "notext"); return v ? "깨진 자리의 글도 보내요. 고마워요!" : "글은 빼고 보내요."; } } : null,
    { id: "app.experimental", group: "app", sub: "고급", type: "switch", title: "실험 기능", desc: "아직 다듬는 중인 기능을 메뉴에 보여요.", load: async () => !!ctx.prefs.ui?.experimental,
      save: async (v) => { await ctx.prefs.saveUi({ experimental: v }); ctx.refreshTabs?.(); ctx.provider?.sync?.().catch(() => {}); return onOff(v, "실험 기능"); } },
    { id: "app.devMode", group: "app", sub: "고급", type: "switch", title: "개발자 모드", desc: "캐릭터·모듈 화면에 상세 패널과 패치·개발 목록 기능, 메뉴에 개발 탭이 생겨요.", load: async () => !!ctx.prefs.ui?.devMode,
      save: async (v) => { await ctx.prefs.saveUi({ devMode: v }); ctx.refreshTabs?.(); return onOff(v, "개발자 모드"); } },
    { id: "app.fps", group: "app", sub: "고급", type: "switch", title: "화면 속도 재기", desc: "창 오른쪽 위에 1초에 화면을 몇 번 그리는지와 끊긴 횟수를 보여요. 창을 닫으면 꺼져요.", load: async () => fpsOn(),
      save: async (v) => { toggleFps(ctx.win, v); return v ? "화면 속도를 재요." : "화면 속도 재기를 껐어요."; } },
    ...modelDefs(ctx),
    ...cacheDefs(ctx),
    ...flowDefs(ctx),
    ...addonDefs(ctx),
    ...toolDefs(ctx),
    ...addonCardDefs(ctx),
  ].filter(Boolean);
}

// 12-20 'AI 모델'(사용자: 모델을 부르는 모든 곳을 각각): 맨 위 기본 모델 + 부르는 곳마다(기본 따르기/따로) + 위키 단계 + 따로 못 고르는 곳 안내.
// type "model": 고르기 + '모델 ID 직접'이면 옆에 글 칸. 값은 data/modeluse.js의 문자열. 내 API 프리셋은 열 때 읽어 같은 배열에 채운다.
function modelDefs(ctx) {
  const api = ctx.api;
  let cfgP = null;
  const cfg = () => (cfgP ??= getCfg(api).catch(() => null));
  const presetOpts = [];   // 열 때 채운다(모든 줄이 같은 배열을 본다)
  let filling = null;
  const fillPresets = () => (filling ??= cfg().then((c) => { for (const p of c?.presets ?? []) presetOpts.push({ value: `preset:${p.id}`, label: `내 API · ${p.name}` }); }));
  const base = [...RISU_SLOTS.map(([m, l]) => ({ value: `risu:${m}`, label: l })), { value: "static", label: "모델 ID 직접 적기" }];
  const options = (first) => () => [{ value: "", label: first }, ...base, ...presetOpts];
  const name = (v) => (v ? [...base, ...presetOpts].find((o) => o.value === v || (o.value === "static" && String(v).startsWith("static:")))?.label ?? "" : "");
  const said = (v, what) => (v ? `${what}: ${String(v).startsWith("static:") ? String(v).slice(7) : name(v)}(으)로 보내요.` : `${what}: 기본을 따라요.`);
  const defRow = { id: "model.use.def", group: "model", sub: "부르는 곳마다", type: "model", title: "기본 모델",
    desc: "아래에서 '기본 따르기'인 곳이 이 모델로 보내요. '지금처럼'이면 기능마다 원래 고르던 대로 보내요(예전 설정 그대로).",
    options: options("지금처럼 (기능마다 원래 설정)"),
    load: async () => { await fillPresets(); return (await loadUses(api)).def; },
    save: async (v) => { await saveUse(api, "def", v); return v ? said(v, "기본 모델") : "기본 모델: 기능마다 원래 설정대로 보내요."; } };
  const useRows = USES.map((u) => ({ id: `model.use.${u.id}`, group: "model", sub: `부르는 곳 · ${u.sub}`, type: "model", title: u.title,
    desc: `${u.desc}.${u.note ? " 정하면 그 화면 안의 모델 고르기보다 앞서요." : ""}`,
    options: options("기본 따르기"),
    load: async () => { await fillPresets(); return (await loadUses(api)).by[u.id] ?? ""; },
    save: async (v) => { await saveUse(api, u.id, v); return said(v, u.title); } }));
  // 인물 위키 단계: 모델 허브(내 API 프리셋)의 공용·단계별 칸과 같은 값
  const wikiRows = [
    { id: "model.wiki.shared", group: "model", sub: "인물 위키 단계", type: "select", title: "위키 공용 모델", desc: "인물 위키 단계가 '공용 따르기'일 때 쓰는 모델이에요.",
      options: () => [{ value: "", label: "리스 모델 (분석 모델 칸 따름)" }, ...presetOpts],
      load: async () => { await fillPresets(); const c = await cfg(); return c?.easy?.kind === "api" ? `preset:${c.easy.presetId}` : ""; },
      save: async (v) => { const c = await cfg(); const next = await saveCfg(api, { ...c, easy: v ? { kind: "api", presetId: v.slice(7) } : { kind: "risuai", presetId: "" } }); cfgP = Promise.resolve(next); return v ? `위키 공용 모델: ${name(v)}` : "위키 공용 모델: 리스 모델"; } },
    ...STAGES.map((st) => ({ id: `model.wiki.${st}`, group: "model", sub: "인물 위키 단계", type: "select", title: `위키 · ${STAGE_LABEL[st]}`, desc: "내 API 모델에 저장한 프리셋만 고를 수 있어요.",
      options: () => [{ value: "", label: "위키 공용 모델 따르기" }, ...presetOpts],
      load: async () => { await fillPresets(); const c = await cfg(); const s = c?.stages?.[st]; return s?.mode === "dedicated" ? `preset:${s.presetId}` : ""; },
      save: async (v) => { const c = await cfg(); const next = await saveCfg(api, { ...c, stages: { ...c.stages, [st]: v ? { mode: "dedicated", presetId: v.slice(7) } : { mode: "shared", presetId: "" } } }); cfgP = Promise.resolve(next); return v ? `${STAGE_LABEL[st]}: ${name(v)}` : `${STAGE_LABEL[st]}: 공용 모델을 따라요.`; } })),
  ];
  const fixedRows = FIXED.map(([title, why], i) => ({ id: `model.fixed.${i}`, group: "model", sub: "따로 못 고르는 곳", type: "note", title, desc: why, load: async () => null, save: async () => "" }));
  return [defRow, ...useRows, ...wikiRows, ...fixedRows];
}


// 12-20 3단계 '캐시·비용': 홈 캐시·PDF 상자와 같은 함수(cachedata.js)로 읽고 바꾼다. 하나를 바꾸면 같이 바뀌는 칸이 있어(캐싱 켜기·자동 맞춤) 다 다시 읽는다(reload)
function cacheDefs(ctx) {
  let C = null;
  const cd = () => (C ??= cacheData(ctx, ctx.ext?.get?.("svc", "memory") ?? ctx.memory));
  let rd = null;
  const read = () => (rd ??= Promise.resolve(cd()?.read?.()).finally(() => setTimeout(() => { rd = null; }, 50)));
  const T = (k) => CACHE_TEXT[k] ?? ["", ""];
  const row = (k, sub, extra = {}) => ({ id: `cache.${k}`, group: "cache", sub, type: "switch", title: T(k)[0] || k, desc: T(k)[1], reload: true,
    load: async () => { const r = await read(); if (!r) throw new Error("장기 기억이 없어요"); return !!r[k]; },
    save: async (v) => { const c = cd(); if (!c) throw new Error("장기 기억 애드온이 켜져 있어야 해요"); return (await c.set(k, v)).join(" "); }, ...extra });
  const make = () => [
    row("all", "캐싱"),
    ...["fit", "autoFit", "append", "fixedFront", "liftPost"].map((k) => row(k, "캐싱 · 하나씩 정하기")),
    row("box", "응답 아래 ⚡ 상자"), row("ahead", "응답 아래 ⚡ 상자"), row("fx", "응답 아래 ⚡ 상자"),
    row("geminiPdf", "PDF"), row("wikiPdf", "PDF"),
  ];
  return make();
}

// 12-20 남은 옛 자리: 인물 위키(자동 기록) 설정 값 — 장기 기억 화면 '기억 옵션'과 같은 값(flow.settings), 바꾸면 변경 이력에도 남긴다
function flowDefs(ctx) {
  const M = ctx.ext?.get?.("svc", "memory") ?? ctx.memory;
  if (!M?.flow?.settings) return [];
  let stP = null;
  const st = () => (stP ??= Promise.resolve(M.flow.settings()).then((s) => { if (!s || s.status?.().blocked) throw new Error("인물 위키 설정을 읽지 못했어요"); return s; }));
  const upd = async (fn) => {
    const s = await st(), before = s.rawSnapshot(); s.update(fn);
    try { const after = s.rawSnapshot(); await M.store?.updateIndex?.((i) => { i.settingsHistory = pushHist(i.settingsHistory, "flow", before, after); }); } catch { /* 이력은 부가 기능 */ }
  };
  return [
    { id: "cache.writerBudget", group: "cache", sub: "기억 넣기 토큰", type: "number", title: "자동 기록 입력 예산", desc: "인물 위키 자동 기록이 한 번에 읽는 글의 양이에요. 기본값이면 충분해요.", unit: "토큰", min: 1000, max: 1000000, free: true, step: 1000,
      load: async () => (await st()).rawSnapshot().writerInputBudgetTokens ?? 48000,
      save: async (v) => { const n = Math.max(1000, Math.round(Number(v) || 48000)); await upd((x) => { x.writerInputBudgetTokens = n; }); return ""; } },
    { id: "dev.cycle", group: "devices", sub: "성인", type: "switch", title: "월경·임신 기록", desc: "여성 인물의 월경 주기를 이야기 날짜로 따라가고, 임신 여부를 성인 탭에 기록해요.",
      load: async () => { const r = (await st()).rawSnapshot(); return r?.sexualDesireEnabled === true && r?.features?.openness?.cycle === true; },
      save: async (v) => { await upd((x) => { x.features ??= {}; x.features.openness ??= {}; x.features.openness.cycle = v; if (v) x.sexualDesireEnabled = true; }); return v ? "월경·임신 기록을 켰어요. 다음 응답부터 따라가요." : "월경·임신 기록을 껐어요."; } },
  ];
}

// 12-20 애드온 설정(사용자 '애드온 설정도 메인 설정처럼'): 애드온이 ext "data"/"settings.defs"로 칸을 내놓으면
// 새 설정 '애드온' 묶음(작은 제목 = 애드온 이름)과 그 애드온 화면(ctx.ui2.settingsPanel, only)에서 같은 칸을 그린다. 값·저장은 애드온 것.
//   내놓는 꼴: (ctx) => ({ addon: "이름", rows: [{ key, type: switch|select|number|open, title, desc, options, min, max, step, unit, load, save, open, value }] })
export function addonDefs(ctx) {
  return (ctx.ext?.list?.("data", "settings.defs") ?? []).flatMap((f) => {
    let pack; try { pack = f(ctx); } catch { return []; }
    if (!pack?.rows?.length) return [];
    const aid = pack.id ?? pack.addon;
    return pack.rows.filter((r) => r?.key && typeof r.load === "function").map((r) => ({ ...r, id: `addon.${aid}.${r.key}`, group: "addons", sub: r.sub ? `${pack.addon} · ${r.sub}` : pack.addon, addonId: aid }));
  });
}

// 12-20 6단계(옛 설정 화면 갈아끼우기): 옛 설정에만 있던 줄 — 서버·백업·정리·도움말·보낼 내용 보기. 누르면 옛 창을 그대로 연다(필요할 때만 불러옴)
function toolDefs(ctx) {
  const ui = () => import('../../ui/screens/settingstab.js');
  const tools = () => import('../../ui/screens/tools.js');
  const fail = (e) => ctx.toast?.(String(e?.message ?? e), { error: true });
  const o = (id, sub, title, desc, open, extra = {}) => ({ id, group: "app", sub, type: "open", title, desc, load: async () => null, value: () => "", open: () => Promise.resolve().then(open).catch(fail), ...extra });
  return [
    o("app.cellar", "서버·백업", "Dusk Cellar", "리스와 따로 늘 켜져 있는 선택 서버예요. 없어도 모든 기능이 그대로 돼요.", () => ui().then((m) => m.openCellarSettings(ctx)),
      { load: () => ui().then((m) => m.cellarLine(ctx)).catch(() => ""), value: (v) => v || "" }),
    o("app.backup", "서버·백업", "백업 만들기", "모듈·에셋·설정을 zip 한 파일로", () => tools().then((m) => m.fullBackup(ctx))),
    o("app.restore", "서버·백업", "백업에서 복원", "전체 백업 zip으로 되살리기", () => tools().then((m) => m.fullRestore(ctx))),
    o("app.history", "정리·기록", "기록 · 되돌리기", "편집·삭제 전 상태 보기", () => ctx.go("settings", "history")),
    o("app.updset", "정리·기록", "업데이트 설정 자세히", "새 버전 확인·되돌리기, 새로 가져온 봇 감지", () => ctx.go("settings", "updset")),
    o("app.cleanup", "정리·기록", "설정 정리", "저장한 순서·폴더·프리셋 골라 지우기", () => ctx.go("settings", "cleanup")),
    ctx.hub?.setCacheStats ? o("app.cachePreview", "개발자에게 보내기", "캐시 통계 · 보낼 내용 보기", "실제로 나가는 숫자를 그대로 보여 드려요", () => import('../../ui/screens/cacheconsent.js').then((m) => m.showCachePreview(ctx))) : null,
    ctx.hub?.setBreaks ? o("app.breakPreview", "개발자에게 보내기", "깨짐 정보 · 보낼 내용 보기", "실제로 나가는 내용을 그대로 보여 드려요", () => import('../../ui/screens/cacheconsent.js').then((m) => m.showBreakPreview(ctx))) : null,
    o("app.bug", "도움말", "버그 신고 · 기능 건의", "문제나 바라는 기능을 개발자에게 바로 보내요. 보낼 내용은 먼저 보여 드려요", () => import('../../ui/screens/bugreport.js').then((m) => m.openBugReport(ctx))),
    ctx.openOnboarding ? o("app.onboard", "도움말", "시작 안내 다시 보기", "처음 설정을 단계별로 다시 해요", () => ctx.openOnboarding()) : null,
    o("app.discover", "도움말", "기능 추천 다시 켜기", "홈에서 다음에 써 볼 기능을 하나씩 다시 권해요", async () => { await ctx.prefs.saveUi({ discover: {} }); ctx.toast?.("홈에서 다시 권해 드릴게요."); }),
    o("app.tour", "도움말", "처음 둘러보기", "버튼을 하나씩 짚어 드려요", () => import('../../ui/tour.js').then((m) => m.openTour(ctx))),
    o("app.whatsnew", "도움말", "새로 바뀐 점", "", () => import('../../ui/whatsnew.js').then((m) => m.openChangelog(ctx, m.CHANGELOG.slice(0, 4), "변경 기록")), { value: () => `v${ctx.version ?? ""}` }),
    { ...o("mem.prompts", "도구", "기억·인물 위키 프롬프트", "기억·인물 위키를 쓸 때 덧붙는 프롬프트(Jev·추가 프롬프트)", () => ctx.go("settings", "prompts")), group: "memory" },
    ctx.prefs?.ui?.devMode ? { id: "app.addonTest", group: "app", sub: "고급", type: "switch", title: "애드온 시험판 받기", desc: "리뉴얼 브랜치에서 빌드한 애드온을 받아요(새 화면 확인용). 끄면 배포판으로 되돌아가요.",
      load: async () => { try { return (await ctx.api.pluginStorage.getItem(ADDON_URL_KEY)) === ADDON_TEST_URL; } catch { return false; } },
      save: async (v) => { if (v) await ctx.api.pluginStorage.setItem(ADDON_URL_KEY, ADDON_TEST_URL); else await ctx.api.pluginStorage.removeItem?.(ADDON_URL_KEY) ?? ctx.api.pluginStorage.setItem(ADDON_URL_KEY, "");
        const r = await ctx.addons?.check?.({ force: true, fresh: true }); const n = r?.updates?.length ?? 0;
        return r?.error ? `목록을 받지 못했어요: ${r.error}` : `${v ? "시험판" : "배포판"} 애드온 ${n}개를 받았어요.${n ? " 훅을 쓰는 애드온은 리스를 새로 고치면 바뀌어요." : ""}`; } } : null,
    o("app.about", "도움말", "정보 · 라이선스", "버전·AGPL-3.0·소스 위치", () => import('../../ui/screens/about.js').then((m) => m.openAbout(ctx))),
  ].filter(Boolean);
}

// 옛 모양 애드온 카드(커스텀 애드온의 addSettingsCard 등 slot "settings.cards")는 '애드온' 묶음에 한 줄씩: 누르면 그 카드를 창으로 연다
function addonCardDefs(ctx) {
  const list = ctx.ext?.list?.("slot", "settings.cards") ?? [];
  return list.map((f, i) => {
    let title = "애드온 설정";
    try { const el = f(ctx); title = (el?.querySelector?.(".h, b, h3, h4")?.textContent ?? el?.getAttribute?.("aria-label") ?? title).trim() || title; } catch { /* 제목 없이 */ }
    return { id: `addon.card.${i}`, group: "addons", sub: "옛 모양 카드", type: "open", title, desc: "이 애드온이 아직 옛 모양으로 내놓은 설정이에요.", load: async () => null, value: () => "열기",
      open: () => import('../../ui/kit.js').then(({ modal }) => modal(ctx.win, (done) => { let el = null; try { el = f(ctx); } catch { /* 없음 */ }
        const close = document.createElement("button"); close.type = "button"; close.className = "rb-btn"; close.textContent = "닫기"; close.onclick = () => done();
        const box = document.createElement("div"); box.className = "rb-dialog"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", title);
        const foot = document.createElement("div"); foot.style.cssText = "display:flex;justify-content:flex-end;margin-top:12px"; foot.append(close);
        if (el) box.append(el); box.append(foot); return box; })) };
  });
}
