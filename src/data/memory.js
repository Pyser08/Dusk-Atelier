// 장기기억 조립: 저장소·러너·주입·BardWiki 백엔드를 묶고, 선택된 백엔드에 따라 훅을 등록한다.
import { reconcile } from "../engine/memoryreconcile.js";
import { createJev } from "./jev.js";
import { createMemLog, createEventLog } from "./memlog.js";
import { DEFAULT_PROMPT_BLOCKS } from "./memory-default-prompts.js";
import { createMemoryStoreV3 as createMemoryStore } from "./memorystore3.js";
import { createMemoryRunner } from "./memoryrunner.js";
import { createMemoryInjector } from "./memoryinject.js";
import { createEmbedder } from "./embed.js";
import { createRegexPrep } from "./regexprep.js";
import { createHypaImporter } from "./hypaimport.js";
import { createBardWikiBackend } from "./memorybackend-bardwiki.js";
import { selectBackend, capabilitiesOf } from "./memorybackend.js";
import { createCardStore } from "./cardstore.js";
import { createTurnFlow } from "./memoryturn.js";
import { customPromptPlain } from "../engine/pot/custom-prompts.js";
import { createGaugeService } from "./gauge.js";
import { createSwitches } from "./memoryswitches.js";
import { createForkSplit } from "./forksplit.js";
import { policyReader } from "../engine/pot/wiki-rewind.js";
import { createCellar } from "./cellar.js";
import { createMemoryRemote, REMOTE_PREFIX } from "./memoryremote.js";
import { createServerAnalysis } from "./cellaranalysis.js";
import { setRisuModeSource } from "./pot/llm-client.js";
import { wikiRisuMode } from "../engine/wikimode.js";
import { setRisuSlotSource } from "./modelhub.js";
import { logEvent } from "./memlog.js";
import { setCensorFallbackSource } from "../engine/runai.js";

export function createMemory(api, { storyNow = null, notify = () => {}, log = (...a) => console.log("[Dusk 기억]", ...a), potLibrary = null, onOpen = null, memDeferMs = 400 } = {}) {
  // Dusk Cellar가 있으면 채팅 기억 폴더는 서버에만 저장한다(memoryremote.js). 없으면 지금처럼 플러그인 저장소.
  const cellar = createCellar(api);
  const remote = createMemoryRemote(api, { cellar, notify, log });
  // 12-27: 인물당 상한을 넘어 기록을 솎으면 '전체 기록 보기'에 남긴다. 상한에 찬 뒤엔 턴마다 솎으므로 인물마다 처음과 50개마다만
  const thinned = new Map(), onPrune = ({ folder, name, gone, cap }) => {
    const k = `${folder.chaId}|${folder.chatId}|${name}`, was = thinned.get(k) ?? 0, now = was + gone; thinned.set(k, now);
    if (!was || Math.floor(now / 50) > Math.floor(was / 50)) logEvent({ area: "기억 정리", title: `‘${name}’의 기록이 상한(${cap}개)을 넘어 사소한 기록 ${gone}개를 솎았어요`, detail: { 채팅: folder.chatName ?? "", "앱을 켠 뒤 솎은 수": now, "더 남기려면": "설정의 ‘인물당 기록 상한’을 올려 주세요" } });
  };
  const store = createMemoryStore(api, { storage: remote.storage, deferMs: memDeferMs, onPrune, policyOf: policyReader(potLibrary) });   // 점검 보고(#83) 2-1: 폴더·인덱스 쓰기를 모아 키마다 한 번
  // 신고 #88: 위키 흐름(리스 보조 모델 경로)도 장기기억 설정의 분석 모델을 따른다. '보조 모델'(기본)이면 예전처럼 기타 보조 작업 모델.
  setCensorFallbackSource(async () => { const f = (await (store.peekIndex ?? store.getIndex)())?.settings?.censorFallback; return f?.mode === "memory" && api?.bardWiki ? { mode: "submodel" } : f; });
  { let toldC = 0; globalThis.__duskCensorFallbackNote = (why) => { try { logEvent?.({ area: "AI 모델", title: "검열돼서 다른 모델로 다시 보냈어요", msg: String(why ?? "") }); } catch { /* 기록만 */ } if (Date.now() - toldC > 1800000) { toldC = Date.now(); try { notify("검열돼서 ‘검열되면 다시 보낼 모델’로 한 번 더 보냈어요."); } catch { /* 알림만 */ } } }; }
  globalThis.__duskNoMemorySlot = !!api?.bardWiki;   // 12-17 #248·#251: 리스바드 메모리 칸 = 바드위키 분석
  try { globalThis.__duskRisuSlotMode = async () => wikiRisuMode((await (store.peekIndex ?? store.getIndex)())?.settings?.model, { noMemorySlot: !!api?.bardWiki }); } catch { /* 없음 */ }   // 12-17 성인 항목(erosync)도 같은 칸
  { let told = 0; try { globalThis.__duskSlotFallback = (mode, why) => { const name = { memory: "메모리 모델", otherAx: "기타 보조 작업 모델", translate: "번역 모델", emotion: "감정 모델" }[mode] ?? mode;
      try { logEvent({ kind: "info", area: "AI 모델", title: `리스 ‘${name}’ 칸이 키·인증 오류라 이번 호출은 ‘보조 모델’로 다시 보냈어요`, detail: { 오류: why, 고치기: "리스 설정 → 보조 모델 분리에서 그 칸의 모델(키)을 고치거나, 장기기억 ‘리스 모델 칸’을 ‘보조 모델’로 바꿔 주세요" } }); } catch { /* 기록만 */ }
      if (Date.now() - told > 30 * 60e3) { told = Date.now(); try { notify(`리스 ‘${name}’ 칸에 키가 없어 장기기억은 ‘보조 모델’로 보냈어요. 리스 보조 모델 분리 설정을 확인해 주세요.`); } catch { /* 알림만 */ } } }; } catch { /* 없음 */ } }
  // 2.5.7 보조 모델이 PDF를 못 받아 글로 바꿨을 때: 포켓리스·리스바드 모델 프리셋은 ‘이미지 입력’이 꺼져 있으면 첨부를 말없이 버린다(OpenAI 호환·NanoGPT 등은 기본 꺼짐) → 켤 곳을 알려 준다
  { let told = 0; try { globalThis.__duskNoPdf = (mode, why) => { const refused = why === "refused";
      try { logEvent({ kind: "info", area: "AI 모델", title: refused ? "보조 모델 쪽에서 PDF를 거절해 글로 다시 보냈어요" : "보조 모델에 PDF가 전달되지 않아 글로 다시 보냈어요", detail: { 칸: mode, 고치기: refused ? "이 서비스나 모델이 PDF를 읽지 못할 수 있어요. Gemini 3으로 바꾸거나 ‘장기기억 PDF’를 꺼 주세요" : "포켓리스·리스바드의 모델 프리셋이면 보조 모델 프리셋에서 ‘이미지 입력’을 켠 뒤, ‘장기기억 PDF’를 껐다 켜 주세요. 프로바이더 플러그인이면 그쪽 PDF 설정을 봐 주세요", 그동안: "30분 동안 글로 보내요" } }); } catch { /* 기록만 */ }
      if (Date.now() - told > 6 * 3600e3) { told = Date.now(); try { notify(refused ? "보조 모델이 PDF를 거절해서 글로 보냈어요. Gemini 3이 아니면 ‘장기기억 PDF’를 꺼 주세요." : "보조 모델에 PDF가 전달되지 않아 글로 보냈어요. 리스 모델 프리셋을 쓰면 그 프리셋의 ‘이미지 입력’을 켜 주세요."); } catch { /* 알림만 */ } } }; } catch { /* 없음 */ } }
  setRisuSlotSource(async () => wikiRisuMode((await (store.peekIndex ?? store.getIndex)())?.settings?.model, { noMemorySlot: !!api?.bardWiki }));
  setRisuModeSource(async () => wikiRisuMode((await (store.peekIndex ?? store.getIndex)())?.settings?.model, { noMemorySlot: !!api?.bardWiki }));   // 12-11 #152: 보조 모델은 otherAx가 아니라 submodel
  remote.attach({ serial: store.serial, dropCache: () => store.dropCache(), folderKeys: async () => Object.keys((await store.getIndex()).folders ?? {}).map((id) => REMOTE_PREFIX + id) });
  const cards = createCardStore(api);
  let runner = null;  // 아래에서 만든다. 요청 직전 훅은 이 시점 이후에만 불린다.
  const embedder = createEmbedder(api, { log });
  const jev = createJev(api, { log });
  const failLog = createMemLog(api), eventLog = createEventLog(api);   // 2.2.4 실패 기록(한눈에 → 실패 기록 보기)   // 2.2.4 선택: 원문 회상 재정렬(기본 꺼짐)
  const prep = createRegexPrep(api, { store, log });
  const hypa = createHypaImporter(api, { store });
  const injector = createMemoryInjector(api, { store, prep, storyNow, log, embedder, rerank: (x) => jev.rerank(x), onRequest: () => runner?.confirmNext() });
  const gauge = createGaugeService(api, { store, log, current: () => switches?.currentChat?.() ?? null });
  const fork = createForkSplit(api, { store, wiki: () => flow?.runtime?.()?.wiki ?? null, log });   // 신고 #378·#379: 분기한 채팅을 원본 기억에서 떼어 낸다
  const link = {};  // 턴 흐름이 켜지면 채워진다(리수폿 Writer와 기록 호출을 합칠 때 러너가 쓴다)
  runner = createMemoryRunner(api, { store, prep, log, notify, gauge, fork, server: createServerAnalysis(api, { cellar, remote }), prompts: async () => (await flow?.settings?.())?.rawSnapshot?.() ?? null, link, afterAnalyze: async (ci, ti) => { if (injector.mode() === "lore") await injector.syncLore(ci, ti); else injector.prepare(ci, ti).catch(() => {}); } });
  const bardwiki = createBardWikiBackend(api, { store, log });
  const flow = potLibrary ? createTurnFlow(api, { store, runner, injector, embedder, sourceLibrary: potLibrary, link, onOpen, log }) : null;
  // 화면이 저장소에 직접 쓴 위키(문서 만들기·편집·합치기 등)를 기억 흐름 런타임의 사본에도 반영한다.
  // 안 그러면 방금 만든 문서를 AI 채우기·직접 지시가 못 찾아 "저장을 완료한 뒤 실행해주세요"로 잘못 안내된다.
  let syncTimer = null, syncTries = 0;
  const syncRuntimeWiki = () => {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(async () => {
      const rt = flow?.runtime?.(); if (!rt?.wiki?.refresh) return;
      if (rt.auto?.processingKeys?.size && syncTries++ < 8) return syncRuntimeWiki();  // 자동 기록이 도는 중이면 끝난 뒤에 맞춘다
      syncTries = 0;
      try { await rt.wiki.refresh(); } catch (e) { log("위키 사본 갱신 실패", e?.message ?? e); }
    }, syncTries ? 1000 : 150);
  };
  store.onWikiWritten?.(() => { if (flow?.isOn?.()) syncRuntimeWiki(); });
  const backend = (settings) => selectBackend(api, settings?.backend ?? "auto");
  let active = "off";
  // 반환: 선택된 백엔드 id. bardwiki/off면 러너·주입 훅을 등록하지 않는다(이중 비용·이중 주입 방지).
  // 시작이 끝나기 전에 화면이 저장소·흐름을 쓰면(새로고침 직후 바로 열어 버튼을 누르는 경우) 원격 저장 전환·이전과 겹쳐
  // 먹통이 되던 문제(2.0.0) → 화면은 ready()를 기다린다. 실패해도 풀린다(화면은 지금처럼 동작).
  let readyP = null, readyDone = false;
  function start() { if (!readyP) readyP = run().finally(() => { readyDone = true; }); return readyP; }
  const ready = () => readyP ?? Promise.resolve();
  async function run() {
    await remote.init().catch((e) => log("기억 서버 표시 읽기 실패", e?.message ?? e));
    await store.migrate().catch((e) => log("v1 이전 실패", e?.message ?? e));
    // 기다리지 않는다(없으면 몇 초 걸릴 수 있음). 켜자마자는 리스 서버가 바빠 못 찾을 수 있어서, 못 찾으면 3·10·30초 뒤에 다시 찾는다.
    (async () => {
      for (const wait of [0, 3e3, 7e3, 20e3]) {
        if (wait) await new Promise((r) => { const t = setTimeout(r, wait); t.unref?.(); });
        try { await remote.detect(); runner?.resumeServer?.().catch(() => {}); if (cellar.peek()?.ok) return; } catch (e) { log("Dusk Cellar 확인 실패", e?.message ?? e); }
      }
    })();
    const idx = await store.getIndex(), sel = backend(idx.settings);
    active = sel.id;
    if (sel.id === "local") {
      await injector.start().catch((e) => log("주입 시작 실패", e?.message ?? e));
      await injector.startTrim?.().catch((e) => log("옛 대화 빼기 시작 실패", e?.message ?? e));
      await runner.start();
      if (flow) await flow.start().catch((e) => log("턴 흐름 시작 실패", e?.message ?? e));
    } else {
      if (idx.status?.hook !== (sel.id === "bardwiki" ? "bardwiki" : "off")) await store.updateIndex((i) => { i.status.hook = sel.id === "bardwiki" ? "bardwiki" : "off"; });
      // 리수폿 기능이 켜져 있고 장기기억(턴 흐름)을 켜 둔 경우엔 BardWiki와 함께 돌린다 (사용자가 직접 켠 경우만)
      if ((sel.id === "bardwiki" || sel.id === "off") && flow && idx.settings.potMode !== false && idx.settings.flow?.on === true) await flow.start().catch((e) => log("턴 흐름 시작 실패", e?.message ?? e));
    }
    if (sel.duplicate) notify("BardWiki와 장기기억이 중복돼요. 비용이 두 번 들 수 있어요.");
    return active;
  }
  // 애드온을 끌 때: 요청 훅·타이머를 내린다(데이터는 그대로)
  async function stop() {
    try { await flow?.stop?.(); } catch (e) { log("턴 흐름 정지 실패", e?.message ?? e); }
    try { await injector.stop?.(); } catch (e) { log("주입 정지 실패", e?.message ?? e); }
    try { await injector.stopTrim?.(); } catch { /* 이미 없음 */ }
    try { runner.stop?.(); } catch { /* 이미 멈춤 */ }
    active = "off"; readyP = null; readyDone = false;
  }
  const switches = createSwitches({ api, store, flow, fork });
  // 내 프롬프트 중 '장기기억 분석' 단계를 켠 것을 위치별 글로 돌려준다. 플러그인의 모든 AI 호출이 같은 위치로 끼운다(runai.js).
  // 범위(전체·봇·채팅)는 지금 열린 채팅 기준. 열린 채팅이 없으면 '전체' 범위만 적용된다.
  async function userPrompts() {
    let s = null;
    try { s = (await flow?.settings?.())?.rawSnapshot?.() ?? null; } catch { s = null; }
    if (!s) return DEFAULT_PROMPT_BLOCKS;   // 설정을 못 읽으면 기본 프롬프트를 기억/리수폿과 같은 위치(앞·뒤)로
    if (!s.customPrompts?.length) return null;   // 사용자가 지운 경우는 존중
    const cur = await switches.currentChat({ fresh: true }).catch(() => null), sc = cur ? { characterId: cur.chaId, chatKey: cur.chatId } : {};
    return { front: customPromptPlain(s, "memory", sc, "front"), middle: customPromptPlain(s, "memory", sc, "middle"), back: customPromptPlain(s, "memory", sc, "back") };
  }
  return { failLog, eventLog, reconcile, store, fork, cellar, remote, userPrompts, gauge, link, cards, runner, injector, embedder, jev, prep, hypa, flow, lib: potLibrary, bardwiki, backend, capabilities: capabilitiesOf, switches, start, stop, ready, isReady: () => readyDone || !readyP, active: () => active };
}
