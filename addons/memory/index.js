// 장기기억·관계도 애드온(2.0.0): 장기 기억(기록·주입·턴 흐름·리수폿 위키), 인물 관계도, 회귀, 호감도 HUD.
// 저장 데이터·설정 키(dusk.mem.v3.*, risupot.*, dusk.ui.memoryButton 등)는 그대로라 애드온을 다시 받으면 이어서 써요.
// 요청 훅(beforeRequest 주입)이 있어요(hooks:true). 코어 2.0.0 로더가 끌 때 훅을 떼 주므로 업데이트도 바로 적용돼요.
import { createLastHook } from "../../src/data/lasthook.js";
import { createHostToast } from "../../src/ui/toast.js";
import { cacheKit } from "../../src/data/cachekit.js";
import { createCacheSlot } from "../../src/data/cacheslot.js";
import { createDoctorExtra } from "../../src/data/runedoctorextra.js";
import { copyText } from "../../src/ui/dom.js";
import { seedWikiNow, syncOrientNow } from "../../src/data/adultseed.js";
import { auxSlots } from "../../src/engine/auxslots.js";
import { ensureProfiles } from "../../src/data/profileseed.js";
import { applyNsfwTurn } from "../../src/data/nsfwturn.js";
import { createMemory } from "../../src/data/memory.js";
import { createAffHud } from "../../src/data/affhud.js";
import { createMemoryButton } from "../../src/data/memorybutton.js";
import { openAsk } from "../../src/ui/screens/memory/askui.js";
import POT_PROMPTS from "../../src/data/pot/prompts.json";
import { setUserPromptProvider } from "../../src/engine/runai.js";
import { iconMarkup } from "../../src/ui/icons.js";
import { renderMemory } from "../../src/ui/screens/memory/index.js";
import { renderRelMap } from "../../src/ui/screens/relmap.js";
import { renderBranches } from "../../src/ui/screens/branches.js";
import { tracked, openSettingsHistory } from "../../src/ui/screens/memory/settingstools.js";
import { openEmbedModal } from "../../src/ui/screens/memory/embedmodal.js";
import { openHypaModal } from "../../src/ui/screens/memory/hypamodal.js";
import { askRefresh } from "../../src/ui/screens/memory/common.js";
import { STAGE_NAMES } from "../../src/ui/screens/memory/advanced.js";
import { cardSettings } from "../../src/ui/screens/memory/settings.js";
import { createDiaryDisplay } from "../../src/data/diary.js";
import { syncMeDoc } from "../../src/data/medoc.js";
import { createNameLinks } from "../../src/data/namelinks.js";
import { quickRows, quickRowData } from "../../src/ui/screens/memory/quickrows.js";
import { cacheData } from "../../src/ui/screens/memory/cachedata.js";
import { cacheRows } from "../../src/ui/screens/memory/cacherows.js";
import { duplicateGroups, mergeExactDuplicates } from "../../src/engine/peopledupe.js";
import { assignTemps, settleTemps, isPlaceholderName, parseTag } from "../../src/engine/tempname.js";
// 2.4.0 가칭: 코드 없는 가칭이나 진짜 이름이 붙은 [T#]이 있으면 정리가 필요
const needsTemp = (f) => [...Object.values(f?.people ?? {}).map((p) => p?.name), ...Object.values(f?.wiki?.documents ?? {}).filter((d) => d?.type === "Character").map((d) => d.title)].some((n) => isPlaceholderName(n) || (parseTag(n) && !isPlaceholderName(parseTag(n).base)));
import { logEvent } from "../../src/data/memlog.js";
import { notePersona, personaNames, personaNeedsNote } from "../../src/engine/personas.js";
import { createMemoryApi } from "../../src/data/memoryapi.js";
import { registerMemoryMethods } from "../../src/data/memorybridge.js";
import { personaLoreEntry } from "../../src/engine/personalore.js";
import { upsertWikiLore } from "../../src/engine/wikilore.js";
import { isGenerating } from "../../src/engine/safety.js";
import { dbRead } from "../../src/data/dbcache.js";
import { loadPrimaryUserName } from "../../src/data/usernames.js";
import { setPastPersonas } from "../../src/engine/pastpersona.js";
import { createWikiFeed } from "../../src/ui/screens/memory/wikifeed.js";
import { createMoreFeed } from "../../src/ui/screens/memory/moonfeed.js";

const log = (m) => console.log(`[Dusk Atelier] ${m}`);

export async function activate(api, ctx) {
  const ext = ctx.ext, app = ctx.app;
  if (!ext || !app) throw new Error("Dusk가 애드온 자리(ext)를 지원하지 않아요 — Dusk를 업데이트해 주세요");
  const toast = (t) => { try { app.toast?.(t, { seconds: 8 }); } catch { /* 창이 닫혀 있음 */ } };
  const openTab = (tab) => Promise.resolve(ctx.openDusk?.(tab)).catch((e) => log(`열기 실패: ${e?.message ?? e}`));
  const memory = app.memoryForTest ?? createMemory(api, {
    storyNow: (c, t) => app.storyTime?.current?.(c, t), notify: toast, potLibrary: POT_PROMPTS, onOpen: () => openTab("memory")
  });
  // 11-23 이름(제목)이 완전히 같은 인물 문서는 턴마다 묻지 않고 하나로 합친다(관계도·성인 기록도 함께). 성+이름·별칭만 겹치는 건 그대로
  // 11-23 채팅 도중 페르소나가 바뀌면 그때까지의 {{user}} 기록을 옛 페르소나 인물로 떼어 두고, 새 페르소나는 {{user}}로 새로 시작
  // 11-23 설정 ‘바꾼 페르소나를 로어북에’(inject.personaLore, 기본 꺼짐): 옛 페르소나 설명을 봇 로어북 항목으로({{user}}는 그 이름으로 바꿔 지움)
  const personaToLore = async (name) => {
    const idx = await memory.store.getIndex().catch(() => null); if (idx?.settings?.inject?.personaLore !== true) return;
    const db = await dbRead(api, ["personas"]).catch(() => null);
    const p = (Array.isArray(db?.personas) ? db.personas : []).find((x) => String(x?.name ?? "").trim() === name);
    const entry = personaLoreEntry(name, p?.personaPrompt ?? "");
    if (!entry) { logEvent({ kind: "skip", area: "페르소나", title: `‘${name}’ 페르소나 설명을 찾지 못해 로어북에 넣지 않았어요` }); return; }
    const ci = await api.getCurrentCharacterIndex(), ch = await api.getCharacterFromIndex(ci);
    if (!ch || isGenerating(ch)) { logEvent({ kind: "skip", area: "페르소나", title: "응답이 나오는 중이라 옛 페르소나를 로어북에 넣지 않았어요" }); return; }
    const r = upsertWikiLore(ch.globalLore, [entry]);
    if (r.added || r.updated) { await api.setCharacterToIndex(ci, { ...ch, globalLore: r.list }); logEvent({ area: "페르소나", title: `옛 페르소나 ‘${name}’을(를) 봇 로어북에 ${r.added ? "넣었어요" : "갱신했어요"}` }); }
  };
  const watchPersona = async () => {
    const cur = await memory.switches?.currentChat?.().catch?.(() => null); if (!cur) return;
    let chat = null; try { const ci = await api.getCurrentCharacterIndex(), ti = await api.getCurrentChatIndex(); chat = await api.getChatFromIndex(ci, ti); } catch { chat = null; }
    const name = await loadPrimaryUserName(api, { fresh: true, chat }); if (!name) return;
    let res = { changed: false }, past = [];
    // 신고 #5: 바뀔 것이 있을 때만 저장(저장 큐 안에서 다시 확인). 폴더가 아직 없으면 예전처럼 만든다
    const seen = await memory.store.peekFolder(cur.chaId, cur.chatId);
    if (seen && !personaNeedsNote(seen, name)) past = personaNames(seen);
    else await memory.store.updateFolder(cur.chaId, cur.chatId, (f) => { res = notePersona(f, name, { turn: Number.isInteger(f?.cursor?.at) ? f.cursor.at : null }); past = personaNames(f); });
    setPastPersonas(past);
    if (res.changed) await personaToLore(res.from).catch((e) => log(`옛 페르소나 로어북 등록 실패 ${e?.message ?? e}`));
    if (res.changed) { logEvent({ area: "페르소나", title: `페르소나가 ‘${res.from}’ → ‘${res.to}’로 바뀌었어요 · 지금까지의 기록은 ‘${res.from}’ 인물로 남겼어요` }); toast(`페르소나가 바뀌었어요. 지금까지의 기록은 ‘${res.from}’(으)로 남기고 관계도 가운데에 함께 보여 드려요.`); }
  };
  const autoMergeSame = async () => {
    const cur = await memory.switches?.currentChat?.().catch?.(() => null); if (!cur) return;
    const slots = (() => { try { return JSON.parse(memory.lib.base.slots).slots; } catch { return []; } })();
    const seen = await memory.store.peekFolder(cur.chaId, cur.chatId);
    if (!seen || !(duplicateGroups(seen, { exact: true }).length || needsTemp(seen))) return;   // 신고 #5: 합칠 것이 없으면 저장하지 않는다
    let res = { merged: 0, skipped: [] }, tmp = { coded: 0, settled: [] };
    await memory.store.updateFolder(cur.chaId, cur.chatId, (f) => {
      // 2.4.0 가칭 인물: 진짜 이름이 나온 [T#]부터 정리하고, 새 가칭에 코드를 붙인 뒤, 같은 이름 합치기
      tmp.settled = settleTemps(f, { slotDefinitions: slots }); tmp.coded = assignTemps(f, { slotDefinitions: slots });
      if (duplicateGroups(f, { exact: true }).length) res = mergeExactDuplicates(f, { slotDefinitions: slots });
    });
    for (const s of tmp.settled) logEvent({ area: "인물 합치기", title: `가칭 ‘${s.from}’ [${s.code}]의 진짜 이름이 ‘${s.to}’로 밝혀져 ${s.merged ? "이미 있던 인물과 합쳤어요" : "이름을 바꿨어요"}` });
    if (tmp.coded) logEvent({ area: "인물 합치기", title: `이름 없는 인물 ${tmp.coded}명에게 임시 코드를 붙였어요(이름이 나오면 그 이름으로 옮겨요)` });
    if (res.merged) logEvent({ area: "인물 합치기", title: `이름이 같은 인물 ${res.merged}명을 하나로 합쳤어요` });
  };
  // 2.2.6 기억 옵션 ‘처음 등장 때 성인 항목 무작위로’: 턴 기록 뒤 위키가 저장될 틈을 두고 새 인물에게 후보를 넣는다
  const seedOff = memory.flow?.onTurn?.((info) => { setTimeout(async () => { await watchPersona().catch((e) => log(`페르소나 변경 확인 실패 ${e?.message ?? e}`)); await autoMergeSame().catch((e) => log(`같은 이름 합치기 실패 ${e?.message ?? e}`)); syncMeDoc(memory, api).catch(() => false); await applyNsfwTurn(memory, log, info, api).catch((e) => log(`성인 프로필 반영 실패 ${e?.message ?? e}`)); await ensureProfiles(memory, { log, api, wait: 120000 }).catch(() => 0); seedWikiNow(api, memory, log).catch((e) => log(`성인 항목 무작위 기록 실패 ${e?.message ?? e}`)); syncOrientNow(memory, app.erosync).catch(() => {}); }, 6000); });
  // 2.2.6 지난 대화 분석에서도: 시작 전 성적 지향을 옮기고, 끝나면 새 인물에게 기본 성격·성인 프로필·무작위 성인 항목을 넣는다
  memory.link.beforeBackfill = () => syncOrientNow(memory, app.erosync).catch(() => 0);
  // 이미 3턴 넘게 진행한 채팅이면 글(성적 욕망·이상성향 후보)은 새로 넣지 않고, 비어 있는 수치만 채운다
  memory.link.afterBackfill = async ({ turns = 0 } = {}) => {
    const progressed = turns >= 3;
    await new Promise((r) => setTimeout(r, 3000));   // 함께 기록(인물 위키)이 저장될 틈
    await ensureProfiles(memory, { log, api, wait: 120000, slot: (k) => auxSlots().take(k) }).catch(() => 0);   // 12-11 보조 호출 3번 안   // addon-rebuild: 기본 성격 없는 인물부터 만들고
    if (!progressed) await seedWikiNow(api, memory, log).catch(() => 0);
    // addon-rebuild: 성인 프로필은 장기기억(folder.nsfw)으로 — Erosync 출발값은 더 만들지 않는다
    const er = app.erosync;
    await syncOrientNow(memory, er).catch(() => 0);
  };
  // 0.3.22 인물 일기: 게이지 박스 자리(응답 맨 아래, 로어북·주사위 버튼 위)에 붙인다 — 코어 로어북 로그가 memory.gauge.onDisplay를 부른다
  const diary = createDiaryDisplay(memory); memory.diary = diary;
  const gaugeShow = memory.gauge?.onDisplay;
  // 0.3.22 본문 인물 이름 → 상태창 링크: 본문(t)에만 달고, 게이지 박스·일기는 그 뒤에 그대로 붙인다(일기·게이지 매칭은 원래 글로)
  // 0.3.22 장면 상태창은 그 아래(로어북 버튼 바로 위)에 붙인다
  const names = createNameLinks(memory, api, { thoughts: () => ext.get?.("svc", "innerthought") ?? null });   // 11-23 속마음 보기 애드온이 있으면 상태창에 ‘속마음’ 탭
  memory.nameLinks = names;
  memory.meDoc = { sync: (o) => syncMeDoc(memory, api, o) };   // 설정에서 켤 때 지금 채팅에 바로 만들기
  setTimeout(() => { names.prepare?.().catch(() => {}); }, 1500);   // 2.2.25 응답을 그리기 전에 상태창 방식(화면 위/펼침)을 정한다
  if (memory.gauge && typeof gaugeShow === "function") memory.gauge.onDisplay = async (t, x) => {
    const g = await gaugeShow(t, x), d = await diary.onDisplay(g, x);
    if (typeof t !== "string" || typeof d !== "string" || !d.startsWith(t)) return d;
    return (await names.link(t, x)) + d.slice(t.length) + (await names.scene(t, x));
  };
  // 11-30 응답 아래 캐시 상자(로어북 상자 아래)·캐시 진단 실제 값
  let hostToast = null;   // 채팅 중에도 보이게 리스 화면에 띄운다(권한이 없으면 Dusk 창 알림)
  const mv = typeof __ADDON_VERSION__ === "string" ? __ADDON_VERSION__ : "";
  // 신고 #350 다음 턴 예고: 지금 채팅의 기록을 주입기에 넘겨 실제 자르기를 돌려 본다
  const forecast = async (chat, key) => { const ti = await Promise.resolve(api.getCurrentChatIndex?.()).catch(() => 0); return memory.injector?.forecast?.(String(key).split("|")[0], chat, ti ?? 0) ?? null; };
  const makeView = (kit, tail) => kit.createCacheView(api, { forecast, version: kit.version ? `${mv}+${kit.version}` : mv, tail,   // 캐싱 애드온을 쓰면 "장기기억+캐싱" 버전
    ensureDoc: () => names.ensureDoc(), notify: async (t, o = {}) => { const d = await names.ensureDoc().catch(() => null); if (!d || !(await (hostToast ??= createHostToast(() => d)).show({ title: o.title ?? "캐시가 이어지지 않았어요", text: t, action: "눌러서 닫기", icon: "⚡", ms: 20e3, compact: true }))) toast(t); }, log, onRecord: (r, t) => logEvent({ area: r.gemini ? "Gemini 캐시" : "프롬프트 캐시", title: t }),
    prices: (() => { const pr = kit.createPrices(api, { log }); return () => pr.get(); })(), copy: (t) => copyText(t), diagnose: kit.createRuneCacheDiag(api, { getHub: () => app?.ctx?.hub ?? null, log: (m, e) => log(`${m} ${e ?? ""}`) }), openDoctor: (o) => app?.ctx?.openRuneDoctor?.(o),   // 12-01 응답 비용·아낀 값, 복사
    say: async (t) => { const d = await names.ensureDoc().catch(() => null); if (!d || !(await (hostToast ??= createHostToast(() => d)).show({ title: "Dusk", text: t, action: "눌러서 닫기", icon: "⚡", ms: 4e3, compact: true }))) toast(t); } });
  const cacheSlot = memory.injector?.gemTail ? createCacheSlot({ builtin: cacheKit("", typeof __CACHE_VERSION__ === "string" ? __CACHE_VERSION__ : ""), injector: memory.injector, makeView, onView: (v) => { memory.cacheView = v; }, log }) : null;
  cacheSlot?.init(); memory.cacheSlot = cacheSlot;   // 12-13 캐싱 애드온(addons/cache)이 엔진을 끼우는 자리
  globalThis.__duskDoctorExtra = createDoctorExtra(api, memory);   // 12-10 루네 점검이 장기기억 상태를 보고 Dusk 설정을 고치는 통로
  const lastHook = memory.injector?.finalRequest ? createLastHook(api, (m, t) => memory.injector.finalRequest(m, t), { watch: app.watchReplacers, log }) : null;
  const affhud = createAffHud(api, { store: memory.store, link: memory.link });
  setUserPromptProvider(() => memory.userPrompts());
  // Erosync가 있으면 지난 대화 분석 끝에 성향 분석을 한 번(이미 있으면 그대로)
  memory.link.backfillErosync = async () => false;   // addon-rebuild: Erosync 전체 분석은 Dusk에서 부르지 않는다(성인 프로필은 장기기억)
  const regress = async () => {
    try { await openTab("memory"); const { openRegressHere } = await import("../../src/ui/screens/regress.js"); await openRegressHere(app); }
    catch (e) { log(`회귀 창 열기 실패: ${e?.message ?? e}`); }
  };
  // 0.3.75 기억 묻기: Dusk 창을 연 뒤 루네 창을 띄운다
  const openAskNow = async () => {
    const A = ctx.app ?? ctx, fail = (e) => log(`기억 묻기 열기 실패: ${e?.message ?? e}`);
    if (typeof A.dialogAnywhere === "function") return A.dialogAnywhere((host) => openAsk(A, { host })).catch(fail);   // 2.2.73: Dusk 창 없이 리스 화면 위에 바로
    await openTab("memory"); await new Promise((r) => setTimeout(r, 180)); await openAsk(A).catch(fail);   // 예전 본체
  };
  const memBtn = createMemoryButton(api, { name: "인물 관계도", icon: iconMarkup("network", 22), open: () => openTab("relmap"), log, ensureDoc: () => names.ensureDoc(), more: [{ key: "ask", title: "기억 묻기 (루네)", open: openAskNow, order: 25 }] });   // 2.2.25 동그란 반투명 버튼(끌어서 옮김)
  const off = [
    () => { try { seedOff?.(); } catch { /* 이미 떨어짐 */ } },
    ext.add("svc", "memory", memory),
    ext.add("svc", "memoryApi", createMemoryApi(memory)),   // 11-23 다른 애드온용 연동 창구(src/data/memoryapi.js)
    registerMemoryMethods(globalThis.__duskBridge, memory, { api, log }),   // 0.3.75 외부 플러그인용 memory.* (DA Interop, 코어 2.2.72+)
    ext.add("svc", "affhud", affhud),
    ext.add("svc", "memoryButton", memBtn),
    ext.add("svc", "memoryui", { tracked, STAGE_NAMES, cardSettings, openEmbedModal, openHypaModal, openSettingsHistory, askRefresh, wikiFeed: createWikiFeed, moonFeed: createMoreFeed }),   // 12-17 새 설정 화면(코어)이 옛 창을 빌려 연다
    ext.add("slot", "home.quick", (c) => quickRows(c, memory)),
    ext.add("data", "home.quick", (c) => quickRowData(c, memory)),   // 12-18 새 홈 빠른 설정(같은 줄을 데이터로)   // 0.3.22 홈 빠른 설정: 캐릭터 상태창·장면 상태창
    ext.add("slot", "home.cache", (c) => cacheRows(c, memory)),
    ext.add("data", "home.cache", (c) => cacheData(c, memory)),   // 12-18 새 홈 캐시·PDF(같은 저장값·같은 연동)   // 12-11 홈 캐시·PDF 상자(캐시 맞춤·이어붙이기·⚡ 상자·PDF 두 가지 — PDF는 빠른 설정 맨 위에서 옮김)
    ext.add("tab", "memory", renderMemory),
    ext.add("tab", "relmap", renderRelMap),
    ext.add("tab", "branches", renderBranches),
    ext.add("needsMemory", "memory", true),
    ext.add("needsMemory", "relmap", true),
    ext.add("needsMemory", "branches", true)
  ];
  // 채팅 메뉴 바로가기는 리스와 여러 번 오가서 느리다 → 기다리지 않는다(켜기를 막지 않게, 뒤따르는 애드온도 안 늦게)
  const menuOff = [];
  if (app.chatMenu?.addLink) (async () => {
    // 2.2.22: 하나씩 붙이면 메뉴 전체를 네 번 떼었다 붙여 버튼이 빠지기도 했다 → 한 번에
    menuOff.push(await app.chatMenu.addLink([
      { id: "dusk-qt-dusk", key: "dusk", title: "Dusk 열기", open: () => openTab() },   // 0.3.22 Dusk 창 바로 열기
      { id: "dusk-qt-memory", key: "memory", title: "장기 기억", open: () => openTab("memory") },
      { id: "dusk-qt-regress", key: "regress", title: "회귀 / 채팅 이사", open: regress },
      { id: "dusk-qt-diary", key: "diary", title: "인물 일기", open: () => openTab("memory").then(() => import("../../src/ui/screens/memory/extracards.js")).then((x) => x.openDiaryHere(app)).catch((e) => log(`일기 창 열기 실패: ${e?.message ?? e}`)) }
    ]));
  })().catch((e) => log(`채팅 메뉴 바로가기 실패 ${e?.message ?? e}`));
  lastHook?.start().then((ok) => { if (ok) memory.injector.setFinal(true); }).catch((e) => log(`맨 뒤 요청 훅 실패: ${e?.message ?? e}`));
  // 12-13 캐싱 애드온이 설치돼 켜져 있으면 예비 엔진은 켜지 않고 애드온을 기다린다
  const cacheOn = async () => { try { const v = await api.pluginStorage.getItem("dusk.addon.index"), x = (typeof v === "string" ? JSON.parse(v) : v)?.cache; return !!x && x.on !== false; } catch { return false; } };
  cacheOn().then((expect) => cacheSlot?.start({ expect })).catch((e) => log(`캐시 표시 시작 실패: ${e?.message ?? e}`));
  affhud.start().catch((e) => log(`호감도 HUD 시작 실패: ${e?.message ?? e}`));
  if (!app.memoryForTest) memory.start().catch((e) => log(`장기기억 시작 실패: ${e?.message ?? e}`));   // 시험에서 끼운 기억은 이미 준비된 것으로 본다
  memBtn.start().catch((e) => log(`관계도 버튼 시작 실패: ${e?.message ?? e}`));
  return {
    async deactivate() {
      off.forEach((f) => f());
      if (memory.gauge && gaugeShow) memory.gauge.onDisplay = gaugeShow;
      for (const f of menuOff) await f?.().catch?.(() => {});
      setUserPromptProvider(() => null);
      await memBtn.hide?.().catch?.(() => {});
      memory.injector?.setFinal?.(false); await lastHook?.stop().catch(() => {});
      await cacheSlot?.stop().catch(() => {});
      if (globalThis.__duskDoctorExtra) delete globalThis.__duskDoctorExtra;
      try { names.stop(); affhud.stop(); } catch (e) { log(`이름 링크·호감도 멈추기 실패: ${e?.message ?? e}`); }   // 신고 #323-13
      await memory.stop?.().catch(() => {});
    }
  };
}
