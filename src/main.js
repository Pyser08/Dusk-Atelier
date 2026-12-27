import { quietMemory } from "./data/quietmemory.js";
import { createFabHub } from "./data/fabhub.js";
import { fabCore, fabGo, firstStyle, moonPaint } from "./ui/fabcore.js";
import { createPersonaFit, loadFabPersonaOn, FAB_PERSONA_KEY } from "./data/personafit.js";
import { openPersonaFit } from "./ui/screens/personafit.js";
import { createKits, clearLooks } from "./data/kitlive.js";
import { moveButtons } from "./ui/kitmove.js";
import { isGenerating } from "./engine/safety.js";
import { createUnloadCleaner } from './data/unloadclean.js';
import { parseStatus as parseStoryStatus } from "./engine/storytime.js";
import { createAddons } from "./data/addons.js";
import { createStoreGuard } from "./data/storeguard.js";
import { needCachePopup, showCachePopup } from "./data/cachepopup.js";
import { LIB as ADDON_LIB } from "./addonlib.gen.js";
import { clearStaleUpdateToast, coreBusy, createCoreNotice } from './ui/hostupdate.js';
import { createCoreIdle, watchRequests } from './data/coreidle.js';
import { createDbCache, WRITE_RE } from './data/dbcache.js';
import { createHookBus } from './data/hookbus.js';
import { createHostGate } from './data/hostgate.js';
import { createDbWriteGuard, DBREAD_FNS, DBWRITE_FNS, dbWriteMessage, isDbWriteError } from './data/dbwrite.js';
import * as engine_exports from './engine/index.js';
import { hostBlockedMessage, isHostBlocked } from './data/modules.js';
import { createLegacy } from './ui/legacy.js';
import { h } from './ui/dom.js';
import { iconMarkup } from './ui/icons.js';
import { createApp } from './ui/app.js';
import { createHostToast } from './ui/toast.js';
import { createWatcher, readUi, watchDefaults } from './ui/watch.js';
import { CSS2 } from './ui/styles.js';
import { applyPreset, isMobileDevice, loadPresets, pairSwitchTarget, savePresets } from './data/presets.js';
import { createLoreRuntime, loadLoreSettings, saveLoreSettings } from './data/lorerules.js';
import { createLoreLog } from './data/lorelog.js';
import { sharedPerf } from './data/perf.js';
import { createTurnInfo } from './data/turninfo.js';
import { startProviderHook, startPmHook, startCpmHook } from './data/providerhook.js';
import { startInteropBridge } from './data/interopbridge.js';
import { createReplacerWatch } from './data/replacerorder.js';
import { createChatMenu } from './data/chatmenu.js';
import { createMenuOrder } from './data/menuorder.js';
import { createStoryTime } from './data/storytime.js';
import { createFairPlay } from './data/fairplay.js';
import { createOutLen } from './data/outlen.js';
import { createImgTagFix } from './data/imgtagfix.js';
import './data/modelhub.js';
import { setDuskRoute, runAI } from './engine/runai.js';
import { installModelUses } from './data/modeluse.js';
import { setDuskServerModel } from './data/modelhub.js';
import { setSkillBlockProvider } from './engine/skillhook.js';
import { createSkillStore } from './data/skillstore.js';
import { setWebWrapProvider } from './engine/webhook.js';
import { createWebTools } from './data/webtools.js';
import { trackedRunLLM, stopError } from './engine/aistop.js';
import { r64Opts } from './data/risu64link.js';
import { createDuskBridge } from './data/duskbridge.js';
import { createAiStopButton } from './ui/aistopbtn.js';
import { restoreActiveTheme } from './data/themes.js';
import { createStartGate } from './data/startgate.js';
import { createHub, startLogCapture, envInfo } from './data/hub.js';
import { createReadShare, createGetShare, scopedReplacer } from './data/hostreads.js';
import { createRuneDoctor } from './data/runedoctor.js';
import { hasPersonaLinks, loadPersonaMap, resetPersonaSyncCache, syncPersonaModules } from './data/persona.js';

var VERSION = typeof __VERSION__ !== "undefined" ? __VERSION__ : "dev";
var TITLE = "Dusk Atelier";
// 리스 화면에서 이 플러그인 iframe을 찾는 표식(srcdoc 안 글자). 위젯 홈 애드온이 홈 자리에 배치할 때 쓴다(home-layout.cjs) — 지우지 말 것
globalThis.__duskFrameMark = "dusk-atelier-plugin-frame";
async function start() {
  const host = globalThis.risuai ?? globalThis.Risuai;
  if (!host) return;
  startLogCapture();   // 버그 신고에 붙일 최근 오류 기록(메모리에만, 2.2.46)
  // 무거운 호스트 호출(데이터베이스·봇·채팅 읽기/쓰기)은 동시에 3개까지만 — 여러 기능이 몰려도 리스 화면이 멈추지 않게(2.0.1)
  const raw = createHostGate(host);
  const friendly = (fn) => async (...args) => {
    try {
      return await fn(...args);
    } catch (e) {
      // PocketRisu 1.18.0: 다시 써도 거절되면 영어 원문 대신 알아볼 수 있는 안내로(2.2.68)
      if (isDbWriteError(e) && !e?.dbWriteBlocked) {
        const err = new Error(dbWriteMessage);
        err.dbWriteBlocked = true;
        err.cause = e;
        throw err;
      }
      if (isHostBlocked(e) && !e?.hostBlocked) {
        const err = new Error(hostBlockedMessage);
        err.hostBlocked = true;
        err.cause = e;
        throw err;
      }
      throw e;
    }
  };
  // dbWrite 권한(2.2.68, PocketRisu 1.18.0 임시 대응): 첫 쓰기 전에 한 번 묻고, 같은 대상은 차례대로, 거절되면 한 번 다시 쓴다(data/dbwrite.js)
  const dbw = createDbWriteGuard(raw);
  const wrapped = {};
  const reads = createReadShare();   // 12-21 같은 읽기 나누기(동시에 같은 것·본 요청 훅 동안): data/hostreads.js
  for (const name of DBWRITE_FNS) if (typeof raw[name] === "function") wrapped[name] = friendly(dbw.wrapWrite(name, (...a) => raw[name](...a)));
  for (const name of DBREAD_FNS) if (typeof raw[name] === "function") wrapped[name] = dbw.wrapRead((...a) => raw[name](...a));
  for (const [name, o] of [["getChatFromIndex", { copy: true }], ["getCharacterFromIndex", { copy: true, scope: false }], ["getCurrentCharacterIndex", {}], ["getCurrentChatIndex", {}]]) {
    const f = wrapped[name] ?? (typeof raw[name] === "function" ? (...a) => raw[name](...a) : null);
    if (f) wrapped[name] = reads.wrap(name, f, o);
  }
  // 생성 중지(2.1.0): 플러그인·애드온이 직접 부르는 모델 호출도 세어 '생성 중지' 버튼으로 끊을 수 있게
  // Risu64 연동(2.2.11): Risu64가 DA Interop 'obfuscate' 동작을 등록해 두면 보내기 전에 메시지를 난독화(data/risu64link.js)
  if (typeof raw.runLLMModel === "function") wrapped.runLLMModel = trackedRunLLM(async (opts, ...a) => { try {
    // 12-23 캐시 유지 핑(duskRaw): 이미 다 거친 글이라 다시 난독화하지 않고, 부른 순간을 알려 준다(그때 '최대 응답'을 되돌린다 — data/keepalive.js withCap)
    if (opts?.duskRaw) { const { duskRaw, ...o } = opts, p = raw.runLLMModel(o, ...a); try { globalThis.__duskLLMSent?.(duskRaw); } catch { /* 알림만 */ } return await p; }
    try { await globalThis.__duskStatsHold?.(opts?.abortSignal); } catch { /* 기다림만 실패 */ }   // 12-25 훅을 끈 유미의 본 답 숫자를 먼저 읽는다(data/cacheview.js hold)
    if (opts?.abortSignal?.aborted) throw stopError();
    return await raw.runLLMModel(await r64Opts(raw, opts), ...a); } finally { reads.invalidate(); } });
  // 스크립트 훅(input·output·display)은 종류마다 하나만 호스트에 달고 안에서 나눠 부른다(호스트 왕복 감소, v1.8.1)
  if (typeof raw.addRisuScriptHandler === "function" && typeof raw.removeRisuScriptHandler === "function") {
    const bus = createHookBus(raw, { onRun: () => { reads.invalidate(); reads.begin(); }, onEnd: () => reads.end(0) });
    wrapped.addRisuScriptHandler = (...a) => bus.add(...a);
    wrapped.removeRisuScriptHandler = (...a) => bus.remove(...a);
  }
  // 요청 훅 등록 알림(2.1.4): 모델 호출 표시가 나중에 붙은 훅(애드온)보다 뒤에서 최종 프롬프트를 세도록
  let replacerWatch = null;
  if (typeof raw.addRisuReplacer === "function") {
    replacerWatch = createReplacerWatch(raw, { wrapBefore: (fn) => watchRequests(scopedReplacer(reads, fn)), join: typeof raw.removeRisuReplacer === "function" ? 1500 : 0 });
    // 본 요청이 시작되면 번호 둘을 같이 묻고, 지난번에 채팅을 읽었으면 채팅도 바로 읽기 시작한다(신고 #320-24)
    reads.warmWith(async (used, quiet) => {
      const [ci, ti] = await Promise.all(quiet(() => [wrapped.getCurrentCharacterIndex?.(), wrapped.getCurrentChatIndex?.()]));
      if (ci >= 0 && ti >= 0 && used.has("getChatFromIndex")) await quiet(() => wrapped.getChatFromIndex(ci, ti));
    });
    wrapped.addRisuReplacer = (...a) => replacerWatch.add(...a);
    if (typeof raw.removeRisuReplacer === "function") wrapped.removeRisuReplacer = async (...a) => { dbc.invalidate(); reads.invalidate(); try { return await replacerWatch.remove(...a); } finally { dbc.invalidate(); } };
  }
  // 화면 목록용 getDatabase 짧은 캐시(getDatabaseCached): 쓰기 계열 호출이 있으면 바로 비운다. Dusk 창을 열 때도 비운다.
  const dbc = createDbCache(raw);
  wrapped.getDatabaseCached = (keys, opts) => dbc.get(keys, opts);
  wrapped.getDatabaseWarm = (keys) => dbc.warm(keys);   // 감시가 읽은 것도 캐시에 넣어 탭을 처음 열 때 다시 읽지 않게(1.8.3)
  wrapped.hasDbCache = (keys) => dbc.has(keys);
  wrapped.storeDbCache = (keys, value) => dbc.store(keys, value);
  wrapped.invalidateDbCache = (opts) => (opts?.soft ? dbc.soften(opts.maxAge) : dbc.invalidate());
  let writing = 0;
  for (const name of DBWRITE_FNS) {
    const f = wrapped[name];
    if (!f) continue;
    wrapped[name] = async (...a) => { dbc.invalidate(); reads.invalidate(); writing++; try { return await f(...a); } finally { writing--; dbc.invalidate(); reads.invalidate(); } };
  }
  wrapped.isWriting = () => writing > 0;   // 신고 #320-21: 저장하는 동안 뒤 새로 고침이 쉬게
  // 12-15 신고 #200: 웹·모바일 리스는 막 켰을 때 저장소 읽기가 'Failed to load plugin storage index'로 잠깐 실패한다. 장기기억 저장소만 다시 읽어서
  // 다른 곳(캐싱 옵션 등)은 그 오류로 화면을 못 그렸다 → 모든 읽기를 같은 방식으로(잠깐 쉬고 두 번 더)
  if (raw.pluginStorage && typeof raw.pluginStorage.getItem === "function") {
    const ps = raw.pluginStorage, retry = async (k) => { for (let n = 0; ; n++) { try { return await ps.getItem(k); } catch (e) { if (n >= 2 || !/storage index|not (yet )?(loaded|ready)/i.test(String(e?.message ?? e))) throw e; await new Promise((r) => setTimeout(r, n ? 1200 : 400)); } } };
    const gets = createGetShare(retry);   // 12-21 같은 키를 동시에 읽으면 한 번만(data/hostreads.js)
    const forgetting = (f) => (key, ...a) => { gets.forget(key); return f(key, ...a); };
    wrapped.pluginStorage = new Proxy(ps, { get: (t, k) => (k === "getItem" ? gets.getItem : (k === "setItem" || k === "removeItem") && typeof t[k] === "function" ? forgetting(t[k].bind(t)) : typeof t[k] === "function" ? t[k].bind(t) : t[k]) });
  }
  const api = new Proxy(raw, {
    get: (t, k) => {
      if (k in wrapped) return wrapped[k];
      const v = t[k];
      if (typeof v === "function" && typeof k === "string" && WRITE_RE.test(k)) {
        return async (...a) => { dbc.invalidate(); reads.invalidate(); try { return await v.apply(t, a); } finally { dbc.invalidate(); reads.invalidate(); } };
      }
      return v;
    }
  });
  installModelUses(() => api);   // 12-20 설정 'AI 모델': 부르는 곳마다 고른 모델(data/modeluse.js)
  console.log(`[${TITLE}] 진입 경로`, globalThis.__RBM_ENTRY__ ?? "normal");
  const memoryRef = { toast: null };
  const storyTime = createStoryTime(api);
  storyTime.start().catch((e) => console.log(`[${TITLE}] 이야기 시간 시작 실패: ${e?.message ?? e}`));
  const chatRef = { of: null };   // 주사위 기록에 붙일 지금 채팅(장기 기억이 만들어진 뒤 연결)
  const fairPlay = createFairPlay(api, { chatOf: () => chatRef.of?.() ?? null });
  fairPlay.start().catch((e) => console.log(`[${TITLE}] 공정한 전개 시작 실패: ${e?.message ?? e}`));
  const outLen = createOutLen(api);   // 12-07 출력량(글자 수 지침, 기본 꺼짐)
  outLen.start().catch((e) => console.log(`[${TITLE}] 출력량 시작 실패: ${e?.message ?? e}`));
  const imgFix = createImgTagFix(api);
  imgFix.start().catch((e) => console.log(`[${TITLE}] 이미지 태그 교정 시작 실패: ${e?.message ?? e}`));
  // 장기기억·관계도는 애드온(addons/memory, 2.0.0). 코어는 등록된 서비스가 있을 때만 쓴다.
  const mem = () => app?.ctx?.ext?.get("svc", "memory") ?? null;
  chatRef.of = () => mem()?.switches?.currentChat?.() ?? null;
  const skills = createSkillStore(api);   // 스킬 라이브러리·주입 (꺼짐이 기본, v1.8.1)
  setSkillBlockProvider((stage) => skills.blockFor(stage));
  const web = createWebTools(api);   // 웹 검색·가져오기 도구 (꺼짐이 기본, v1.8.1)
  setWebWrapProvider((stage, prompt, call) => web.wrap(stage, prompt, call));
  // Dusk 프로바이더는 애드온(addons/provider, 2.0.0 실험 기능). 설정 화면의 동기화는 ctx.provider(애드온 서비스)로.
  const ICON = iconMarkup("module", 20);
  if (globalThis.__RBM_ENTRY__ === "legacy") {
    if (!document.getElementById("rb-style")) document.head.appendChild(h("style", { id: "rb-style" }, CSS2));
    const legacy2 = await createLegacy(api);
    await api.registerButton({ name: TITLE, icon: ICON, iconType: "html", location: "hamburger" }, () => legacy2.open());
    await api.registerSetting(TITLE, () => legacy2.open(), ICON, "html");
    dbw.ensure();   // 메뉴 등록 뒤 dbWrite를 미리 묻는다(PocketRisu 1.18.0, 2.2.68)
    return;
  }
  let app = null;
  const hooks = {};
  const legacy = await createLegacy(api, {
    hooks,
    onExit: () => {
      // Dusk 창이 닫힌 채로 감지 알림만 띄웠던 경우: 리스 화면을 가리지 않게 플러그인 화면도 닫는다
      const r = app?.ctx.root;
      if (!app || !r || r.hidden) return api.hideContainer();
      app.ctx.state.modDirty = true;
      app.ctx.refresh();
    },
    host: () => app?.ctx.root,
    links: {
      get: (k) => app?.ctx.prefs.meta?.links?.[k],
      set: (k, id) => {
        app?.ctx.svc.meta((m) => {
          m.links ??= {};
          m.links[k] = id;
        }).catch(() => {
        });
      }
    }
  });
  // 새로 가져온 봇 감지 (+ 메뉴 버튼 포함). 설정에서 끌 수 있다.
  // 리스에서 가져오자마자 잡히도록 다른 준비(화면·버튼 등록·프리셋)보다 먼저 시작한다. 콜백은 감지될 때 불리므로 app은 그때 쓴다.
  const toast = createHostToast(() => watcher.doc);
  const watcher = createWatcher(api, {
    // 리스 쪽에서 모듈이 바뀌면 목록 캐시를 비운다
    onModChanged: () => app?.ctx.svc.invalidate(),
    onDetected: (items) => legacy.offerCopies(items).catch(() => {
    }),
    onModules: (items) => legacy.offerModules(items).catch(() => {
    }),
    // 새 봇(업데이트 후보는 아님): 메인 화면 오른쪽 위 알림 → 누르면 합칠 봇 고르기. 권한이 없으면 바로 창으로
    onNew: async (items) => {
      const n = legacy.queueNew(items);
      const first = items[0]?.copyName || "새 봇";
      const shown = await toast.show({
        title: n > 1 ? `새 봇 ${n}개를 가져왔어요` : `새 봇 '${first}'`,
        text: "다른 봇과 합칠까요? 그냥 두셔도 돼요.",
        action: "합칠 봇 고르기",
        onClick: () => legacy.openNew().catch(() => {
        })
      });
      if (!shown) legacy.openNew().catch(() => {
      });
    },
    onOpenUpdater: () => legacy.open().catch(() => {
    }),
    isBusy: () => legacy.busy
  });
  hooks.created = (id) => watcher.markKnown(id);
  hooks.modulesChanged = () => watcher.snapshotModules();
  watcher.start().catch((e) => console.log(`[${TITLE}] 새 봇 감지 시작 실패: ${e?.message ?? e}`));
  // 로어북 규칙(조건·확률·중복 금지·연쇄): 관리 항목이 있는 봇에서만 요청 훅을 건다
  const loreRuntime = createLoreRuntime(api);
  loreRuntime.start().catch((e) => console.log(`[${TITLE}] 로어북 규칙 시작 실패: ${e?.message ?? e}`));
  // 로어북 로그: 응답마다 들어간 로어북을 남기고, 응답 아래에 버튼을 붙인다
  const memGate = createStartGate(3000);   // 신고 #5: 새로고침 직후 장기기억 애드온이 켜지기 전에 그려진 줄은 기억 표시가 빠졌다 → 최대 3초 기다린다
  // 12-23 신고 #327: 늦은 상자를 채울 길. 장기기억이 아직 켜지는 중이면 켜질 때까지 기다렸다가 찾는다(없는 사람은 null → 예전처럼 상자를 기다림)
  const lateDoc = () => mem()?.nameLinks?.lateDoc ?? (memGate.opened ? null : { denied: () => false, wait: async (ms) => { await memGate.wait(); return mem()?.nameLinks?.lateDoc?.wait(ms) ?? null; } });
  const loreLog = createLoreLog(api, { loreRuntime, lateDoc, above: async (t, x) => { const w = memGate.wait(); if (w) { const t0 = Date.now(); await w; sharedPerf().add?.("display:lorelog·시작 대기", Date.now() - t0); } return mem()?.gauge?.onDisplay?.(t, x) ?? t; } });   // 12-15: 시작 대기(최대 3초)도 따로 잰다
  loreLog.start().catch((e) => console.log(`[${TITLE}] 로어북 로그 시작 실패: ${e?.message ?? e}`));
  const turnInfo = createTurnInfo(api, { lateDoc, layout: () => app?.ctx?.ext?.get?.("svc", "cachelayout") ?? null,   // 하이파 분리·이어붙이기는 프로바이더 애드온이 단다
 watchReplacers: replacerWatch?.onAdded ?? null, diceSource: () => fairPlay.lastDice(), loreFor: (t) => loreLog.recordFor(t), loreLast: () => loreLog.last() });   // 주사위 결과·모델 호출 표시 (1.8.3)
  startProviderHook(api, { log: (...m) => console.log(`[${TITLE}]`, ...m) }).catch((e) => console.log(`[${TITLE}] 프로바이더 사용량 훅 실패: ${e?.message ?? e}`));
  startInteropBridge(api, { log: (...m) => console.log(`[${TITLE}]`, ...m) }).catch((e) => console.log(`[${TITLE}] RisuNest 연동 다리 실패: ${e?.message ?? e}`));   // 12-16 RisuNest: 플러그인별 저장소 → 연동을 채널로
  startPmHook(api, { log: (...m) => console.log(`[${TITLE}]`, ...m) }).catch((e) => console.log(`[${TITLE}] 유미 사용량 훅 실패: ${e?.message ?? e}`));   // 12-16 유미(Provider Manager) 메타데이터 훅   // 12-14 유미·마루 등이 알려 주는 실제 토큰
  startCpmHook(api, { log: (...m) => console.log(`[${TITLE}]`, ...m) }).catch((e) => console.log(`[${TITLE}] 컵케이크 사용량 구독 실패: ${e?.message ?? e}`));   // 12-19 컵케이크 프로바이더 매니저 요청 정보 알림
  turnInfo.start().catch((e) => console.log(`[${TITLE}] 호출 표시 시작 실패: ${e?.message ?? e}`));
  // 채팅 입력창 옆 메뉴의 빠른 설정 (1.8.3). 어디서 바꾸든(홈·시작 안내·메뉴) 버튼 이름이 따라 바뀌게 설정 함수를 감싼다.
  const chatMenu = createChatMenu(api, { fairPlay, turnInfo });   // 맨 위 '장기 기억'·'회귀' 바로가기는 장기기억 애드온이 addLink로 붙인다
  for (const [obj, names] of [[fairPlay, ["set", "setDice"]], [turnInfo, ["setDiceShow"]]]) for (const n of names) {
    const f = obj[n]; obj[n] = async (...a) => { const r = await f(...a); chatMenu.refresh().catch(() => {}); return r; };
  }
  chatMenu.start().catch((e) => console.log(`[${TITLE}] 채팅 메뉴 빠른 설정 실패: ${e?.message ?? e}`));
  const menuOrder = createMenuOrder(api);   // ☰ 메뉴 순서·숨기기: 설정 창을 한 번 연 사람만 작동
  menuOrder.start().catch((e) => console.log(`[${TITLE}] 채팅 메뉴 정리 실패: ${e?.message ?? e}`));
  let handlers = null, timer = null;
  const sync = () => app?.ctx.svc.serial(() => syncPersonaModules(api)).catch((e) => console.log("[Dusk Atelier] 페르소나 동기화 실패", e?.message ?? e));
  const onInput = async (text) => {
    await sync();
    return text;
  };
  const onDisplay = async (text) => {
    clearTimeout(timer);
    timer = setTimeout(sync, 250);
    return text;
  };
  onInput.duskTag = onDisplay.duskTag = "persona";
  async function refreshPersonaHandlers() {
    const on = hasPersonaLinks(await loadPersonaMap(api).catch(() => ({ map: {} })));
    if (on && !handlers) {
      await api.addRisuScriptHandler("input", onInput);
      await api.addRisuScriptHandler("display", onDisplay);
      handlers = true;
    }
    if (!on && handlers) {
      try {
        await api.removeRisuScriptHandler("input", onInput);
        await api.removeRisuScriptHandler("display", onDisplay);
      } catch {
      }
      handlers = null;
    }
    resetPersonaSyncCache();
    if (on) sync();
  }
  app = createApp(api, { legacy, version: VERSION, onPersonaChanged: () => refreshPersonaHandlers().catch(() => {
  }) });
  app.ctx.watcher = watcher;
  app.ctx.aiStop = createAiStopButton(api, { getCtx: () => app?.ctx });
  app.ctx.loreRuntime = loreRuntime;
  app.ctx.loreLog = loreLog;
  app.ctx.turnInfo = turnInfo;
  app.ctx.watchReplacers = replacerWatch ? (f) => replacerWatch.onAdded(f) : null;   // 애드온의 맨 뒤 훅이 다른 훅 등록을 안다
  Object.defineProperty(app.ctx, "cacheLayout", { configurable: true, get: () => app.ctx.ext.get("svc", "cachelayout") ?? null });
  app.ctx.chatMenu = chatMenu;
  app.ctx.menuOrder = menuOrder;
  for (const [k, id] of [["memory", "memory"], ["affhud", "affhud"], ["memoryButton", "memoryButton"]]) Object.defineProperty(app.ctx, k, { configurable: true, enumerable: true, get: () => app.ctx.ext.get("svc", id) ?? null });
  Object.defineProperty(app.ctx, "provider", { configurable: true, get: () => app.ctx.ext.get("svc", "provider") ?? null });
  // 위젯 홈(v1.9.2): 기본 꺼짐. 켜져 있으면 시작해서 메뉴 버튼을 달고, Dusk 창을 열 땐 먼저 닫아 같은 플러그인 화면을 번갈아 쓴다
  // ProtLink+(v1.9.2): 기본 켜짐. Proton Drive 링크를 캐릭터·모듈·플러그인에 연결해 두고 새 파일을 받아 Dusk 업데이트로 넘긴다.
  // ProtLink+는 애드온(addons/protlink, 2.0.0). 위젯 홈 등은 ctx.protlink가 없으면 그 칸을 숨긴다.
  Object.defineProperty(app.ctx, "protlink", { configurable: true, get: () => app.ctx.ext.get("svc", "protlink") ?? null });
  // Dusk Cellar 플러그인 편집이 켜져 있으면 플러그인 코드를 바로 바꾼다(ProtLink+ 애드온이 쓴다). 못 하면 false.
  app.ctx.updatePluginScript = async (name, script) => {
    const { createCellar } = await import("./data/cellar.js"), { createCellarPlugins, hasPluginEdit } = await import("./data/cellarplugins.js");
    const cel = app.ctx.cellar ?? (app.ctx.cellar = createCellar(api));
    const st = await cel.status?.().catch(() => null);
    if (!hasPluginEdit(st)) return false;
    const cp = createCellarPlugins(api, { url: st.url, via: st.via }), cur = await cp.get(name);
    await cp.apply([{ name, ...(cur.index === undefined ? {} : { index: cur.index }), expectSha: cur.sha256, script }]);
    return true;
  };
  // 위젯 홈은 애드온(addons/widgets). 코어는 켜져 있을 때만 그 기능을 부른다.
  const wh = () => app.ctx.ext.get("svc", "widgethome") ?? null;
  Object.defineProperty(app.ctx, "widgetHome", { configurable: true, get: wh });
  app.ctx.openWidgetHome = async () => { const w = wh(); if (!w) return false; try { await app.close(); } catch { /* 이미 닫힘 */ } return w.open(); };
  const duskOpen = app.open;
  app.open = async (o) => { await wh()?.yieldToDusk?.().catch(() => {}); app.ctx.addons?.checkSoon?.().catch?.(() => {}); globalThis.__duskCore?.checkSoon().catch(() => {}); return duskOpen(o); };   // 창을 열 때 애드온과 본체 업데이트도 확인(10분 넘었으면)
  app.ctx.onClosed = () => wh()?.resume?.();   // Dusk 창을 닫으면 떠 있던 위젯 홈을 다시 띄운다
  // 2.2.9: Erosync는 사용 중단(장기기억 애드온의 성인 프로필·장면 연출로 옮김) — ctx.erosync 연결과 자동 받기를 뺐다. 저장 값(erosync_*)은 그대로 남는다.
  // 애드온(2.0.0): 받아 둔 애드온을 같은 창에서 불러온다. 리스 플러그인 목록에는 안 뜬다.
  globalThis.__duskLib = ADDON_LIB; globalThis.__duskVersion = VERSION;   // 애드온이 코어 모듈을 다시 넣지 않고 함께 쓴다(tools/build-addons.mjs)
  // 훅 있는 애드온(장기기억·Erosync) 업데이트를 받아 두면 새로고침을 부탁한다: 리스 화면 알림 → 못 띄우면 Dusk 창 안 알림
  const pendingNames = new Set();
  // 업데이트 알림(새 버전·새로고침·새 애드온): 설정 → 업데이트 설정에서 끔
  const noticeOn = async () => { try { return (await readUi(api))?.updateNotice !== false; } catch { return true; } };
  const askRefresh = ({ name, version }) => {
    pendingNames.add(`${name} v${version}`);
    const text = `${[...pendingNames].join(", ")} 업데이트를 받았어요. 리스를 새로고침하면 적용돼요.`;
    noticeOn().then((on) => { if (!on) return;
      toast.show({ title: "새로고침해 주세요", text, action: "눌러서 닫기", ms: 60e3, icon: "⬇", compact: true }).then((ok) => { if (!ok) app?.ctx?.toast?.(text, { seconds: 15 }); }).catch(() => app?.ctx?.toast?.(text, { seconds: 15 })); });
  };
  // 받지 않은 새 애드온이 올라오면 리스 화면 오른쪽 위에 알린다(버전만 오른 것은 알리지 않음). 누르면 설정의 애드온 목록으로
  const newAddons = async (list) => {
    if (list.some((a) => a.id === "cache") && await needCachePopup(api, app.ctx.addons).catch(() => false)) list = list.filter((a) => a.id !== "cache");   // 가운데 창이 따로 뜬다
    if (!list.length) return;
    const text = `${list.map((a) => a.name).join(", ")} — 홈 → 애드온에서 받을 수 있어요.`;
    const go = () => app.open({ tab: "settings" }).then(() => setTimeout(() => { try { app.ctx.win?.document?.getElementById("rb-addons")?.scrollIntoView({ block: "start" }); } catch { /* 없음 */ } }, 300)).catch(() => {});
    noticeOn().then((on) => { if (!on) return;
      toast.show({ title: "새 애드온이 나왔어요", text, action: "눌러서 보기", icon: "🧩", onClick: go, ms: 30e3, compact: true }).then((ok) => { if (!ok) app?.ctx?.toast?.(text, { seconds: 10 }); }).catch(() => app?.ctx?.toast?.(text, { seconds: 10 })); });
  };
  // 2.2.66 떠 있는 버튼 막대: 애드온(장기기억·Dusk Saga)이 칸을 붙인다
  // 12-24 새 화면이면 막대 대신 달 하나. 누르면 고른 버튼이 펼쳐진다(무엇을 넣을지는 '떠 있는 버튼 꾸미기'에서)
  const fabHub = createFabHub(api, { log: (...m) => console.log(`[${TITLE}]`, ...m), paint: moonPaint, onEdit: () => fabGo(app, (a) => a.fab()) }); globalThis.__duskFab = fabHub; app.ctx.fab = fabHub;
  fabHub.setCore(fabCore(app)); firstStyle(api).then((s) => (app.ctx.prefs.ui ? null : fabHub.setStyle(s))).catch(() => {});
  // 12-05 봇 맞춤 페르소나(코어): 봇마다 페르소나 할당 + 그 봇 세계에 맞춘 설명을 요청 사본에만 바꿔 넣는다. 막대 '페르소나' 칸에서 연다
  const personaFit = createPersonaFit(api, { addonBotDef: () => app.ctx.ext?.get?.("svc", "aibuild")?.botDefaults ?? null });
  globalThis.__duskPersonaFit = personaFit; app.ctx.personaFit = personaFit;
  personaFit.start().catch((e) => console.log(`[${TITLE}] 봇 맞춤 페르소나 시작 실패: ${e?.message ?? e}`));
  const openPersona = () => (typeof app.ctx.dialogAnywhere === "function" ? app.ctx.dialogAnywhere((host) => openPersonaFit(app.ctx, { fit: personaFit, host })) : app.open().then(() => openPersonaFit(app.ctx, { fit: personaFit })))
    .catch((e) => console.log(`[${TITLE}] 페르소나 창 열기 실패: ${e?.message ?? e}`));
  const personaFab = (() => {
    let off = null, part = null, wanted = false;   // wanted: 저장된 켬(붙이기 전·늦게 시작해도 화면 스위치가 맞게)
    let touched = false; loadFabPersonaOn(api).then((v) => { if (!touched) wanted = v; }).catch(() => {});
    const show = async () => {
      if (off || part) return true;
      off = await fabHub.add({ key: "persona", title: "페르소나 (봇 맞춤)", order: 5, open: openPersona }).catch(() => null);
      if (off) return true;
      try { part = await api.registerButton({ name: "페르소나 (봇 맞춤)", icon: "👤", iconType: "html", location: "action", id: "dusk-persona-fit" }, openPersona); return true; } catch { return false; }   // 리스 화면 권한이 없으면 채팅 메뉴 버튼
    };
    const hide = async () => {
      if (off) { const f = off; off = null; await f(); }
      if (part) { const id = part?.id ?? part; part = null; try { await api.unregisterUIPart(id); } catch { /* 이미 없음 */ } }
      return true;
    };
    return { open: openPersona, isOn: () => wanted || !!(off || part), async set(on) { touched = true; wanted = !!on; try { await api.pluginStorage.setItem(FAB_PERSONA_KEY, on ? "on" : "off"); } catch { /* 이번만 */ } if (on) await fabHub.want("persona").catch(() => {}); return on ? show() : hide(); }, start: async () => ((wanted = await loadFabPersonaOn(api)) ? show() : false) };
  })();
  app.ctx.personaFab = personaFab;
  setTimeout(() => { personaFab.start().catch((e) => console.log(`[${TITLE}] 페르소나 칸 붙이기 실패: ${e?.message ?? e}`)); }, 1500);
  // 12-25 리스 꾸미기: 파일 하나로 리스 화면을 바꾸고, 봇마다 다른 꾸미기를 입힌다. 본창이 없어도 시작부터 움직인다
  const kits = createKits(api, { docOf: async (may) => ((await fabHub.docNow()) ?? ((await fabHub.ready()) || may ? (await fabHub.docNow()) ?? (await api.getRootDocument?.()) ?? null : null)), clear: (doc) => clearLooks(api, doc), busy: isGenerating, log: (m, e) => console.log(`[${TITLE}] 리스 꾸미기: ${m}`, e ?? ""),
    ask: (label, value) => app.ctx.dialogAnywhere(async (host) => (await import("./ui/kit.js")).promptDialog(host, { title: label, label, value })).catch(() => null), openDusk: () => { app.open().catch(() => {}); },
    toast: (text) => toast.show({ title: text, compact: true, ms: 4000 }).then((ok) => { if (!ok) app.ctx.toast?.(text); }).catch(() => app.ctx.toast?.(text)), onYield: () => { toast.show({ title: "리스 꾸미기를 멈췄어요", text: "리스 모양이 다른 곳에서 바뀌었어요. 작업실의 ‘리스 꾸미기’에서 다시 켤 수 있어요.", ms: 12e3, compact: true }).catch(() => {}); } });
  app.ctx.moveButtons = async () => { await app.ctx.close?.(); return moveButtons({ kits, over: app.ctx.dialogAnywhere, say: (t) => toast.show({ title: t, compact: true, ms: 4000 }).catch(() => {}), pick: () => fabGo(app, (a) => a.go("kitx", "my")) }); };
  globalThis.__duskKits = kits; app.ctx.kits = kits; kits.start().catch((e) => console.log(`[${TITLE}] 리스 꾸미기 시작 실패: ${e?.message ?? e}`));
  // 신고 #50·#54: Dusk를 끄면 메인 화면에 붙인 것(떠 있는 막대·탭·알림·상단 바)을 지운다. 리스는 정리 함수를 1초만 기다리므로
  // 리스 화면 문서를 미리 받아 두고(권한이 이미 있을 때만, 묻지 않음) 끌 때 한 번에 찾아 동시에 지운다. (2.3.0은 이 코드가 legacy 경로에만 있었다)
  // 신고 #94: 끌 때 스텔스 모양도 리스 원래 설정으로 되돌린다(다시 켜면 돌아옴)
  const unloadCleaner = createUnloadCleaner(api, { docOf: () => fabHub.docNow?.() });
  if (typeof api.onUnload === "function") { try { await api.onUnload(() => Promise.all([kits.stop().catch(() => {}), fabHub.killNow?.().catch?.(() => {}), unloadCleaner.clean(),   // 신고 #99: 막대는 들고 있는 요소로 먼저(문서 질의 없이)
 import("./data/stealth-apply.js").then((m) => m.suspendStealth(api)).catch(() => false)])); } catch { /* 예전 호스트 */ } }
  const addons = createAddons(api, { core: VERSION, onPendingRestart: askRefresh, onNewAddons: newAddons, ...quietMemory(api, { memory: mem, toast: (t) => app.ctx.toast?.(t, { seconds: 10 }) }), ctx: { ext: app.ctx.ext, app: app.ctx, toast: (t, o) => { app.ctx.toast?.(t, o); }, openDusk: async (tab) => { await app.open(tab ? { tab } : undefined).catch(() => {}); } } });   // 반환값 없음: 애드온 콜백이 그대로 돌려주면 호스트로 복제가 안 돼요
  app.ctx.addons = addons;
  // Dusk 허브(2.2.46): 익명 사용 통계(하루 한 번, 끌 수 있음)와 버그 신고. 서버 주소는 data/hub.js의 HUB_URL
  const hub = createHub(api, { version: VERSION, addons });
  app.ctx.hub = hub;
  // 12-10 루네 점검: 볼 수 있는 리스·Dusk 상태를 모아 루네가 원인을 찾고 고칠 것을 제안(적용·되돌리기). 장기기억이 있으면 그 상태도(globalThis.__duskDoctorExtra)
  app.ctx.runeDoctor = createRuneDoctor(api, { env: async () => { const e = envInfo(); let list = []; try { list = (await hub.addonList?.()) ?? []; } catch { list = []; } return { version: VERSION, risu: hub.risu?.() ?? "", mobile: e.mobile, host: e.host, addons: list.map((a) => (typeof a === "string" ? a : `${a.id}@${a.v ?? a.version ?? ""}`)) }; }, log: (m, e) => console.log("[Dusk 루네 점검]", m, e ?? "") });
  app.ctx.reportBell?.attach(hub);
  setTimeout(() => { hub.pingSoon().catch(() => {}); }, 20e3);
  setTimeout(() => { hub.sendCacheSoon().catch(() => {}); }, 60e3); setInterval(() => { hub.sendCacheSoon().catch(() => {}); }, 6 * 3600e3);   // 12-12 동의한 사람만(6시간마다, 예전 문구에 동의한 사람은 하루 한 번)
  { let t = null; globalThis.__duskOnCacheBreak = () => { clearTimeout(t); t = setTimeout(() => { hub.sendBreaks().catch(() => {}); }, 15e3); }; }   // 12-14 깨진 순간의 정보(따로 동의한 사람만)
  // 애드온을 설치·업데이트·끄면 30초 뒤 한 번 확인(버전이 실제로 바뀐 경우에만 보냄)
  { let t = null; try { addons.subscribe?.(() => { clearTimeout(t); t = setTimeout(() => { hub.pingSoon().catch(() => {}); }, 30e3); }); } catch { /* 구독 없음 */ } }
  // 2.0.0으로 올라온 기존 사용자: 쓰던 기능(장기기억·기억카드·위젯)의 애드온을 자동으로 받아 그대로 쓰게 한다.
  const rawOf = async (k) => { try { const v = await api.pluginStorage.getItem(k); return v == null || v === "" ? null : v; } catch { return null; } };
  const on = (v) => v === true || v === "on" || v === "true";
  const ADOPT = [
    // 관리(캐릭터·모듈·플러그인): 예전 버전을 쓰던 사람이면(화면 설정이 있으면) 받는다
    ["manage", async () => !!(await rawOf("rbm:ui:v1"))],
    ["memory", async () => !!((await rawOf("dusk.mem.v3.index")) || (await rawOf("dusk.mem.v2.index")) || (await rawOf("risupot.settings")))],
    ["cards", async () => { const v = await rawOf("dusk.mem.v2.cardidx"); try { return (typeof v === "string" ? JSON.parse(v) : v)?.list?.length > 0; } catch { return false; } }],
    ["widgets", async () => on(await rawOf("dusk.widgethome.on"))],
    // 프로바이더(실험): 실험 기능을 켜 두고 프로필을 만들어 둔 사람
    ["provider", async () => { try { const ui = JSON.parse((await rawOf("rbm:ui:v1")) || "{}"); return ui.experimental === true && !!(await rawOf("dusk.prov.v1")); } catch { return false; } }],
    // ProtLink+: 연결해 둔 링크가 있으면
    ["protlink", async () => { const v = await rawOf("dusk.protlink.links.v1"); try { const d = typeof v === "string" ? JSON.parse(v) : v; return (Array.isArray(d) ? d : d?.links ?? []).length > 0; } catch { return false; } }]
  ];
  // 12-11 #154 비상 사본: 장기기억·받은 애드온 목록이 통째로 사라지면 기기에 남은 사본으로 되돌릴지 묻는다(코어에 둠 — 애드온이 사라지면 애드온은 물을 수 없음)
  const askLong = ({ title, text }) => new Promise((res) => { let fin = false; const end = (v) => { if (!fin) { fin = true; res(v); } };
    toast.show({ title, text, action: "눌러서 되돌리기 (그냥 두면 그대로)", icon: "🛟", ms: 90e3, onClick: () => end(true) }).catch(() => end(false)); setTimeout(() => end(false), 90e3); });
  try { createStoreGuard(api, { addons, ask: askLong, toast: (t) => app.ctx.toast?.(t, { seconds: 15 }) }).start(); } catch (e) { console.log(`[${TITLE}] 비상 사본 시작 실패 ${e?.message ?? e}`); }
  addons.boot({ onIndex: (ids) => { if (!ids.includes("memory")) memGate.open(); }, onSettled: (id) => { if (id === "memory") memGate.open(); } }).finally(() => memGate.open()).then(() => addons.adopt(ADOPT)).then((r) => { setTimeout(() => { needCachePopup(api, addons).then(async (need) => { if (need && !(await showCachePopup(api, { addons, toast: (t) => app.ctx.toast?.(t, { seconds: 8 }), log: (...m) => console.log(`[${TITLE}] 캐싱 안내`, ...m) }))) app.ctx.toast?.("캐싱 애드온이 나왔어요. 홈 → 애드온에서 설치할 수 있어요.", { seconds: 10 }); }).catch((e) => console.log(`[${TITLE}] 캐싱 안내 실패: ${e?.message ?? e}`)); }, 5000); if (r?.got?.length) console.log(`[${TITLE}] 쓰던 기능 애드온을 받았어요: ${r.got.join(", ")}`); })
    .catch((e) => console.log(`[${TITLE}] 애드온 시작 실패 ${e?.message ?? e}`));
  // Cellar 연결: 장기기억 애드온이 있으면 그쪽에서 찾은 것을, 없으면 화면이 직접 만든다(plugins·settingstab의 createCellar)
  Object.defineProperty(app.ctx, "cellar", { configurable: true, get: () => app.ctx._cellar ?? mem()?.cellar ?? null, set: (v) => { app.ctx._cellar = v; } });
  app.ctx.skills = skills;
  app.ctx.web = web;
  app.ctx.storyTime = storyTime;
  app.ctx.fairPlay = fairPlay;
  app.ctx.outLen = outLen;
  app.ctx.imgFix = imgFix;
  memoryRef.toast = (t) => app.ctx.toast(t, { seconds: 8 });
  // DA Interop 역방향(2.2.11): 다른 플러그인이 스니펫 createDuskClient로 Dusk 기능을 부른다(data/duskbridge.js). 허용은 화면 오른쪽 위 알림을 눌러서
  const askToast = ({ title, text }) => new Promise((res) => {
    let fin = false; const end = (v) => { if (!fin) { fin = true; res(v); } };
    toast.show({ title, text, action: "눌러서 허용 (그냥 두면 거절)", icon: "🔌", ms: 25e3, compact: true, onClick: () => end(true) }).catch(() => end(false));
    setTimeout(() => end(false), 25e3);
  });
  const bridge = createDuskBridge(api, { version: VERSION, memory: mem, runAI, addons: async () => Object.entries((await addons?.getIndex?.()) ?? {}).map(([id, a]) => ({ id, version: String(a?.version ?? ""), on: a?.on !== false })), loadLore: loadLoreSettings, saveLore: saveLoreSettings,
    open: (tab) => app.open(tab ? { tab } : undefined), toast: (t) => app.ctx.toast?.(t, { seconds: 6 }), ask: askToast });
  app.ctx.bridge = bridge; globalThis.__duskBridge = bridge;   // 2.2.72 애드온이 addMethod로 연동 메서드를 붙인다
  bridge.start().catch((e) => console.log(`[${TITLE}] 플러그인 연동 시작 실패: ${e?.message ?? e}`));
  refreshPersonaHandlers().catch(() => {
  });
  // 본체 자동 업데이트(2.8.0): 받기·되돌리기는 시작점(src/boot/coreupdate.js)이 하고, 여기서는 알리기만 한다
  const { coreUp } = app.ctx;
  // 리스 화면은 켤 때 한 번 받아 둔 것만 쓴다. 쓰지 않는 틈에 권한 창이 뜨면 안 되므로 fabHub.ready()처럼 새로 묻는 길은 쓰지 않는다
  let hostDoc = null; app.ctx.canIdle = () => !!hostDoc;
  const hostSeen = new Promise((r) => { setTimeout(() => { clearStaleUpdateToast(api, (d) => { hostDoc = d; }).catch(() => {}).then(() => r(hostDoc)); }, 4000); });
  const idleOn = async () => { try { return watchDefaults(await readUi(api)).coreIdle; } catch { return false; } };
  if (coreUp) createCoreIdle(coreUp, { on: idleOn, open: () => app.ctx.shown(), busy: coreBusy, doc: async () => hostDoc, store: api.pluginStorage, log: (m) => console.log(`[${TITLE}] 본체 업데이트: ${m}`) }).start();
  if (coreUp) createCoreNotice(coreUp, { on: noticeOn, idle: async () => (await idleOn()) && !!(await hostSeen), open: () => app.open(), say: (o) => toast.show({ compact: true, ...o }), inside: (t) => app?.ctx?.toast?.(t, { seconds: 12 }) }).start();
  (async () => {
    const data = await loadPresets(api);
    const device = isMobileDevice() ? "mobile" : "desktop";
    const target = pairSwitchTarget(data, device);
    if (target) await app.ctx.svc.serial(() => applyPreset(api, target));
    const fresh = await loadPresets(api);
    if (fresh.lastDeviceType !== device && (fresh.defaultMobile || fresh.defaultDesktop || target)) {
      fresh.lastDeviceType = device;
      await savePresets(api, fresh);
    }
    if (target) console.log(`[Dusk Atelier] ${device === "mobile" ? "모바일" : "데스크탑"} 감지 → '${target}' 프리셋으로 전환`);
  })().catch((e) => console.log("[Dusk Atelier] 디바이스 페어 확인 실패", e?.message ?? e));
  restoreActiveTheme(api).catch((e) => console.log("[Dusk Atelier] 테마 적용 실패", e?.message ?? e));
  const open = () => app.open().catch((e) => console.log(`[${TITLE}] 열기 실패: ${e?.message ?? e}`));
  await api.registerButton({ name: TITLE, icon: ICON, iconType: "html", location: "hamburger", id: "dusk-atelier-open" }, open);
  await api.registerSetting(TITLE, open, ICON, "html");
  dbw.ensure();   // 메뉴 등록 뒤 dbWrite를 미리 묻는다(PocketRisu 1.18.0, 2.2.68). 결과는 보지 않는다 — 구버전 호스트는 false
}
if (typeof globalThis.__RBU_TEST__ !== "undefined") globalThis.__RBU_TEST__.RBU = { ...engine_exports };
else start().then(() => globalThis.__duskCore?.ready(), (e) => { console.log(`[${TITLE}] 초기화 실패: ${e?.message ?? e}`); globalThis.__duskCore?.failed(); });   // 새로 받은 본체가 제대로 켜졌는지 시작점에 알린다
