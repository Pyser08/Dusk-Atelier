// '달' 기억 도구 화면의 데이터 쪽. 원래 창들(careui, faillog, loreeditor, mbots, gaugeui, memoryfileui, recovery, wikilog, aitools, settingstools, flowsettings)이 쓰던 엔진과 저장소를 그대로 쓴다.
import { memStore } from "./memstore.js";
import { CAND_SUGGEST_AT, candidateList, findSplits, mergeSplits, resolveCandidate, samePeople } from "../../../engine/memcare.js";
import { autoFill } from "../../../data/featurefill.js";
import { userText, reportText, eventText } from "../../../data/memlog.js";
import { createBlankPerson } from "../../../engine/wikiedit.js";
import { addNote, deleteNote, dropStale, editLine, editNote, hideLine, loreTokens, loreView, resetLine } from "../../../engine/memorylore.js";
import { injectReasonText } from "../../../engine/memoryinject.js";
import * as G from "../../../engine/gauge.js";
import { readGauge, saveGauge } from "../../../data/gaugemult.js";
import { applyLevel, levelOf } from "../../../engine/trackpreset.js";
import { healDeps, lockedBy } from "../../../engine/settingdeps.js";
import { applyBefore, decodeShare, encodeShare, pushHist } from "../../../engine/settingsutil.js";
import { noteEdits, DUSK_FOLLOW } from "../../../engine/defaultfollow.js";
import { parseRegexFile } from "../../../engine/regexprep.js";
import { editTarget, setAct, setConf, setKind, setRecKeys, setRecValid } from "../../../engine/memoryedit.js";
import { trackingScopeKey, trackingSelectionIds } from "../../../engine/pot/auto-tracking.js";
import { copilotLogin, getCfg, getUsage, keyStore, listModels, resetUsage, saveCfg, testPreset } from "../../../data/modelhub.js";
import { presetOf, updatePreset, STAGES, STAGE_LABEL } from "../../../engine/modelcfg.js";
import { DEFAULT_EMBED } from "../../../engine/embed.js";
import { JEV_PROVIDERS } from "../../../data/jev.js";
import { buildMemoryFile } from "../../../data/memoryfile.js";
import { chatKeyOf } from "../../../engine/chatkey.js";
import { readChar, readChat } from "../../../data/apiread.js";
import { download, fmtWhen } from "../../dom.js";
import { askRefresh, loadBots } from "./common.js";
import { userNamesOf } from "./careui.js";
import { envInfo } from "./faillog.js";
import { memoryFileItems } from "./memoryfileui.js";
import { applyMemorySetup, readMemorySetup } from "./setup.js";
import { hookWhy, toolsFor } from "./aitools.js";
import { liveScope } from "./advanced.js";
import { wikiLogView } from "./wikilog.js";
import { memoryEnv } from "./menv.js";
import { tracked } from "./settingstools.js";
import { PERSON_REFRESH_GROUPS } from "../../../data/pot/person-refresh.js";
import { PEOPLE_AI_METRIC_NAMES } from "../../../data/pot/people-metric-ai.js";

const TITLES = [["Characters in the scene", "지금 장면의 인물"], ["Characters", "인물의 지금 모습"], ["Story so far", "지난 이야기 요약"], ["Story time", "이야기 시간"], ["Open threads", "안 풀린 이야기"], ["Promises settled", "지켜졌거나 깨진 약속"], ["Feelings", "마음 게이지"], ["Romantic pull", "끌리는 마음"], ["Relationship stage", "관계 단계"], ["Relationship shifts", "관계 변화"], ["Relationships", "인물끼리의 관계"], ["Knowledge limits", "누가 무엇을 아는지"], ["False beliefs", "잘못 알고 있는 것"], ["Current facts", "지금 사실인 것"], ["Conflicts between", "풀리지 않은 갈등"], ["How they address", "서로 부르는 말"], ["Source lines", "원문에서 따온 말"], ["Original excerpts", "원문에서 따온 장면"], ["Relevant past", "떠올릴 지난 순간"], ["Shared memories", "함께한 추억"], ["Perspectives", "인물마다의 눈"], ["Inner states", "속마음"], ["Expectation gaps", "기대가 어긋난 곳"], ["Notes written", "내가 적은 글"]];
// 설정 이력에 적힌 항목 이름을 화면에서 쓰는 말로
const KEYS = { autoRecord: "저절로 기록하기", confirm: "기록하는 때", loreOnly: "로어북 인물만 새로 기록", backend: "기억을 넣는 방식", potMode: "인물위키 쓰기", groupPeople: "여러 명 한 번에 묻기", modelTimeoutSec: "기다리는 시간", startTurn: "기록 시작 답변", everyN: "몇 답변마다 분석", minChars: "짧은 답변 기준", personCap: "인물당 기록 수", skipOoc: "OOC 기록하지 않기", light: "가벼운 모델 모드", staged: "단계별 분석", serverAnalysis: "서버에서 분석", inject: "넣는 기억", embed: "기억 찾기", jev: "Jev", flow: "기록 방식",
  autoWriterEnabled: "새 인물 만들기", directorMemoryLimit: "참고할 하이파 기억 수", directorRole: "감독의 역할", hypaReferenceEnabled: "하이파 참고", hypaPlusReferenceEnabled: "하이파 플러스 참고", npcRelationshipEnabled: "인물끼리의 관계", peopleProfileEnabled: "인물 기본 정보", observerModeEnabled: "지켜보기만 하기", relationshipOnlyMode: "관계만 기록", relationshipPerceptionMode: "인식 차이", routerFixedKeywords: "늘 찾을 낱말", stageContext: "단계마다 읽는 양", traceRecordingMode: "실행 기록 남기기", trackedCharactersByScope: "기록할 인물", writerSearchExistingLore: "있는 로어북 찾아보기", writerSourceCheckEnabled: "근거 확인",
  affinity: "호감", register: "부르는 말과 말투", perception: "인식 차이", suspicion: "의심", openness: "성인", rhythm: "생체 리듬" };
const keyKo = (k) => { const L = String(k).split(".").filter((x) => x !== "features"); return KEYS[L[0]] ?? (L.map((x) => KEYS[x]).find(Boolean) || k); };
const titleKo = (t) => (t ? TITLES.find(([k]) => t.startsWith(k))?.[1] ?? t.replace(/:$/, "") : "지금 상황");
const FEAT = { aff: "affinity", call: "register", know: "perception", sus: "suspicion", open: "openness", rhy: "rhythm" }, LV = { low: "light", mid: "basic", all: "full" }, LVK = { light: "low", basic: "mid", full: "all", custom: "own" };
const MULT = { gmup: "up", gmdown: "down", gmrup: "romUp", gmrdn: "romDown", gmnup: "negUp", gmndn: "negDown", gmlust: "lust" };
const show = (v) => (v == null || v === "" ? "" : Array.isArray(v) ? v.map(show).join("\n") : typeof v === "object" ? Object.values(v).map(show).filter(Boolean).join("\n") : String(v));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function createToolsFeed(ctx, { changed, ai }) {
  const M = () => ctx.memory; let cur = null, X = null, seq = 0, view = null, impU = null;
  const flow = async () => { const st = tracked(ctx, await M().flow?.settings?.()); if (!st || st.status().blocked) throw new Error("기억 설정을 아직 쓸 수 없어요. 리스를 새로고침해 주세요"); return st; };
  const applyF = async () => { try { await M().flow?.apply?.(); } catch { /* 저장된 값은 남는다 */ } };
  const flowUp = async (fn) => { const st = await flow(); st.update((x) => { fn(x); healDeps(x); }); await applyF(); };
  const idxUp = (fn) => M().store.updateIndex((i) => { const b = structuredClone(i.settings); fn(i.settings, i); i.settings.edited = noteEdits(b, i.settings, i.settings.edited, DUSK_FOLLOW); i.settingsHistory = pushHist(i.settingsHistory, "dusk", b, i.settings); });
  const fold = (fn) => { if (!cur) throw new Error("리스에서 채팅을 먼저 열어 주세요"); return memStore(ctx).updateFolder(cur.chaId, cur.chatId, fn); };
  const env = async () => { if (!cur) throw new Error("리스에서 채팅을 먼저 열어 주세요"); const r = await memoryEnv(ctx, { botId: cur.chaId, chatIndex: cur.ti ?? 0, redraw: () => {} }); if (!r.env) throw new Error("채팅을 읽지 못했어요"); return r.env; };
  const kit = async () => { const e = await env(), c = await toolsFor(e); if (!c.tools) throw new Error(c.why); return { e, ...c }; };
  const embed = async () => { const E = M().embedder; if (!E) return null; await E.load(); return E; }, jev = async () => { const J = M().jev; if (!J) return null; await J.load(); return J; };
  const preset = async (patch) => { const c = await getCfg(ctx.api), id = c.easy.kind === "api" ? c.easy.presetId : ""; if (!id) throw new Error("내 API로 정리할 때만 바꿀 수 있어요"); await saveCfg(ctx.api, updatePreset(c, id, { ...presetOf(c, id), ...patch })); await applyF(); };
  const model = () => ({ ...X?.idx.settings.model, timeoutSec: Number.isFinite(X?.idx.settings.modelTimeoutSec) ? X.idx.settings.modelTimeoutSec : 600 });
  const feat = (id, p) => flowUp((x) => { x.features[id] = { ...(x.features[id] ?? {}), ...p }; });

  // 화면의 칸 → [읽기, 저장]. 화면은 이 이름만 안다
  const Q = {
    mkway: [(s) => (s.S.flow?.mode === "fast" ? "fast" : "best"), (v) => idxUp((S) => { S.flow = { ...(S.flow ?? {}), mode: v === "fast" ? "fast" : "accurate" }; }).then(applyF)],
    mklv: [(s) => LVK[levelOf(s.f.features)] ?? "own", (v) => flowUp((x) => { x.features = applyLevel(x.features, LV[v]); })],
    mkbas: [(s) => (s.f.peopleProfileEnabled ? 1 : 0), (v) => flowUp((x) => { x.peopleProfileEnabled = !!v; })],
    mknpc: [(s) => (s.f.npcRelationshipEnabled ? 1 : 0), (v) => flowUp((x) => { x.npcRelationshipEnabled = !!v; })],
    mknew: [(s) => (s.f.autoWriterEnabled === false ? "off" : s.S.loreOnly !== false ? "lore" : "auto"), async (v) => { await flowUp((x) => { x.autoWriterEnabled = v !== "off"; }); if (v !== "off") await idxUp((S) => { S.loreOnly = v === "lore"; }); }],
    mxwho: [(s) => (s.f.autoWriterEnabled === false ? "pick" : "all"), (v) => flowUp((x) => { x.autoWriterEnabled = v === "all"; })],
    mxwk: [(s) => (s.S.potMode !== false ? 1 : 0), (v) => M().switches.setPotAll(!!v)],
    mxob: [(s) => (s.S.autoRecord === false ? 1 : 0), (v) => idxUp((S) => { S.autoRecord = !v; })],
    mxwh: [(s) => (s.S.confirm === "now" ? "now" : "send"), (v) => idxUp((S) => { S.confirm = v === "now" ? "now" : "next"; }).then(applyF)],
    mxbk: [(s) => ({ local: "plug", bardwiki: "bard", off: "off" })[s.S.backend] ?? "auto", async (v) => { await idxUp((S) => { S.backend = { plug: "local", bard: "bardwiki", off: "off" }[v] ?? "auto"; }); askRefresh(ctx); }],
    mxhy: [(s) => (s.f.hypaPlusReferenceEnabled ? "hp" : s.f.hypaReferenceEnabled ? "hy" : "no"), async (v) => { await flowUp((x) => { x.hypaReferenceEnabled = v === "hy"; x.hypaPlusReferenceEnabled = v === "hp"; }); await idxUp((S) => { S.flow = { ...(S.flow ?? {}), hypaPicked: true }; }); }],
    mxhn: [(s) => s.f.directorMemoryLimit ?? 16, (v) => flowUp((x) => { x.directorMemoryLimit = Math.max(0, Math.round(+v || 0)); })],
    mxvar: [(s) => s.f.features.register?.variety ?? "off", (v) => feat("register", { variety: v })],
    kpct: [(s) => s.f.features.register?.change ?? "ask", (v) => feat("register", { change: v })],
    kpcn: [(s) => s.f.features.register?.signLimit ?? 3, (v) => feat("register", { signLimit: Math.min(9, Math.max(1, Math.round(+v || 1))) })],
    kpkn: [(s) => (s.f.features.perception?.mode === "light" ? "lite" : "on"), (v) => feat("perception", { mode: v === "lite" ? "light" : "on", enabled: true })],
    kpan: [(s) => (s.f.features.affinity?.numbers ? 1 : 0), (v) => feat("affinity", { numbers: !!v })],
    kpup: [(s) => s.f.features.affinity?.increase ?? 1, (v) => feat("affinity", { increase: Math.max(1, Math.round(+v || 1)) })],
    kpdn: [(s) => s.f.features.affinity?.decrease ?? 1, (v) => feat("affinity", { decrease: Math.max(1, Math.round(+v || 1)) })],
    kpas: [(s) => (s.f.features.suspicion?.numbers ? 1 : 0), (v) => feat("suspicion", { numbers: !!v })],
    kpon: [(s) => (s.f.features.openness?.numbers ? 1 : 0), (v) => feat("openness", { numbers: !!v })],
    kpou: [(s) => s.f.features.openness?.increase ?? 1, (v) => feat("openness", { increase: Math.max(1, Math.round(+v || 1)) })],
    kpod: [(s) => s.f.features.openness?.decrease ?? 1, (v) => feat("openness", { decrease: Math.max(1, Math.round(+v || 1)) })],
    dr9: [(s) => s.f.directorRole ?? "directing", (v) => flowUp((x) => { x.directorRole = v; })],
    pc9: [(s) => s.f.relationshipPerceptionMode ?? "light", (v) => flowUp((x) => { x.relationshipPerceptionMode = v; })],
    wrsrc: [(s) => (s.f.writerSourceCheckEnabled ? 1 : 0), (v) => flowUp((x) => { x.writerSourceCheckEnabled = !!v; })],
    wrlore: [(s) => (s.f.writerSearchExistingLore ? 1 : 0), (v) => flowUp((x) => { x.writerSearchExistingLore = !!v; })],
    wrrel: [(s) => (s.f.relationshipOnlyMode ? 1 : 0), (v) => flowUp((x) => { x.relationshipOnlyMode = !!v; })],
    wrkey: [(s) => s.f.routerFixedKeywords ?? "", (v) => flowUp((x) => { x.routerFixedKeywords = String(v ?? "").slice(0, 2000); })],
    mxem: [(s) => (s.em?.on ? 1 : 0), async (v) => { await (await embed()).save({ on: !!v }); }],
    mxemu: [(s) => s.em?.url ?? "", async (v) => { await (await embed()).save({ url: String(v ?? "").trim() || DEFAULT_EMBED.url }); }],
    mxemo: [(s) => s.em?.model ?? "", async (v) => { await (await embed()).save({ model: String(v ?? "").trim() || DEFAULT_EMBED.model }); }],
    mxems: [(s) => Math.round((s.em?.minSim ?? .32) * 100), async (v) => { await (await embed()).save({ minSim: Math.min(80, Math.max(10, +v || 32)) / 100 }); }],
    mxemw: [(s) => Math.round((s.em?.timeoutMs ?? 4000) / 1000), async (v) => { await (await embed()).save({ timeoutMs: Math.min(20, Math.max(1, +v || 4)) * 1000 }); }],
    mxjev: [(s) => (s.jv?.on ? 1 : 0), async (v) => { await (await jev()).save({ on: !!v }); }],
    mxjp: [(s) => s.jv?.provider ?? "openrouter", async (v) => { await (await jev()).save({ provider: v }); }],
    mxjm: [(s) => s.jv?.model ?? "", async (v) => { await (await jev()).save({ model: String(v ?? "").trim() }); }],
    mxju: [(s) => s.jv?.url ?? "", async (v) => { const u = String(v ?? "").trim(); if (u && !/^https:\/\//.test(u)) throw new Error("https:// 로 시작하는 주소를 적어 주세요"); await (await jev()).save({ url: u }); }],
    mxjw: [(s) => Math.round((s.jv?.timeoutMs ?? 3000) / 1000), async (v) => { await (await jev()).save({ timeoutMs: Math.min(20, Math.max(1, +v || 3)) * 1000 }); }],
    mxro: [(s) => (s.S.regex?.on ? 1 : 0), (v) => rx((r) => { r.on = !!v; })],
    mxrc: [(s) => (s.S.regex?.useChar !== false ? 1 : 0), (v) => rx((r) => { r.useChar = !!v; })],
    mxrm: [(s) => (s.S.regex?.useModules !== false ? 1 : 0), (v) => rx((r) => { r.useModules = !!v; })],
    mxfit: [(s) => (s.fit ? 1 : 0), (v) => M().cacheView.setFit(!!v)],
    hypig: [(s) => (s.idx.hypa?.state ? 1 : 0), (v) => (v ? M().hypa.dismiss() : M().store.updateIndex((i) => { delete i.hypa; }))],
    mxga: [(s) => (s.sug?.on ? 1 : 0), (v) => M().gauge.setSuggestOn(need(), !!v)],
    gmhost: [(s) => (s.gm.hostOff ? 1 : 0), (v) => saveGauge(ctx.api, { hostOff: !!v })],
    ax9c: [(s) => s.pr?.contextWindow ?? 0, (v) => preset({ contextWindow: Math.min(200, Math.max(0, Math.round(+v || 0))) })],
    ax9t: [(s) => s.pr?.timeoutSeconds ?? 180, (v) => preset({ timeoutSeconds: Math.min(900, Math.max(10, Math.round(+v || 180))) })],
    ax9m: [(s) => s.pr?.maxTokens ?? 8192, (v) => preset({ maxTokens: Math.max(256, Math.round(+v || 8192)) })],
    ax9d: [(s) => Math.round((s.pr?.temperature ?? 0) * 10), (v) => preset({ temperature: Math.min(20, Math.max(0, +v || 0)) / 10 })],
    ax9n: [(s) => s.pr?.model ?? "", (v) => { if (!String(v ?? "").trim()) throw new Error("모델 이름을 적어 주세요"); return preset({ model: String(v).trim() }); }],
    ax9u: [(s) => s.pr?.baseUrl ?? "", (v) => preset({ baseUrl: String(v ?? "").trim() })],
    ax9j: [(s) => s.pr?.extraBodyJson ?? "", (v) => preset({ extraBodyJson: String(v ?? "") })],
    ax9p: [(s) => s.pr?.pdfMode ?? "none", (v) => preset({ pdfMode: v, receiveContextAsPdf: v !== "none" })],
    ax9e: [(s) => s.pr?.copilotEngine ?? "vscode", (v) => preset({ copilotEngine: v })],
  };
  for (const [k, id] of Object.entries(FEAT)) Q["kp_" + k] = [(s) => (s.f.features[id]?.enabled ? 1 : 0), (v) => feat(id, { enabled: !!v, ...(id === "perception" ? { mode: v ? "on" : "off" } : {}) })];
  for (const [k, id] of Object.entries(MULT)) Q[k] = [(s) => Math.round(s.gm[id] * 10), (v) => saveGauge(ctx.api, { [id]: Math.min(30, Math.max(0, +v)) / 10 })];
  Q.mxlg = Q.tr9 = [(s) => s.f.traceRecordingMode ?? "errors", (v) => flowUp((x) => { x.traceRecordingMode = v; })];
  Q.mkwat = Q.mxobs = [(s) => (s.f.observerModeEnabled ? 1 : 0), (v) => flowUp((x) => { x.observerModeEnabled = !!v; })];
  Q.mxtr = Q.mklv; Q.kpcv = Q.mxvar; Q.mxgau = Q.mxga;
  STAGES.forEach((k, i) => { Q["stg" + i] = [(s) => (s.cfg.stages[k].mode === "dedicated" ? s.cfg.stages[k].presetId : "same"), async (v) => { const c = await getCfg(ctx.api); await saveCfg(ctx.api, { ...c, stages: { ...c.stages, [k]: v === "same" ? { mode: "shared", presetId: "" } : { mode: "dedicated", presetId: v } } }); await applyF(); }]; Q["stc" + i] = [(s) => s.f.stageContext?.[k] ?? 2, (v) => flowUp((x) => { x.stageContext = { ...(x.stageContext ?? {}), [k]: Math.min(200, Math.max(0, Math.round(+v || 0))) }; })]; });
  const need = () => { if (!cur) throw new Error("리스에서 채팅을 먼저 열어 주세요"); return String(cur.chaId); };
  const rx = (fn) => idxUp((S) => { fn(S.regex ??= { on: false, useChar: true, useModules: true, files: [] }); });

  const safe = async (p, d) => { try { return (await p) ?? d; } catch { return d; } };
  async function load() {
    const n = ++seq; if (!M()?.store) return changed({ mx: { ready: true, off: true } });
    const c = await safe(M().switches.peekCurrent ? M().switches.peekCurrent({}) : M().switches.currentChat(), null), idx = await M().store.getIndex(), S = idx.settings; cur = c;
    const [f, fails, st, cfg, gm, usage, E, J, defs, sug] = await Promise.all([c ? safe(M().store.getFolder(c.chaId, c.chatId), null) : null, safe(M().failLog?.list?.(), []), safe(flow(), null), getCfg(ctx.api), readGauge(ctx.api), getUsage(ctx.api), safe(embed(), null), safe(jev(), null), c ? safe(M().gauge?.getDefs?.(String(c.chaId)), []) : [], c ? safe(M().gauge?.getSuggest?.(String(c.chaId)), null) : null]);
    if (n !== seq) return; const raw = st?.rawSnapshot() ?? { features: {} }, pid = cfg.easy.kind === "api" ? cfg.easy.presetId : "";
    X = { idx, S, f: raw, cfg, gm, em: E?.status(), jv: J?.status(), sug, defs, folder: f, pr: pid ? presetOf(cfg, pid) : null, fit: M().cacheView?.fitOn?.() !== false, fails };
    const q = {}; for (const [k, [get]] of Object.entries(Q)) { try { q[k] = get(X); } catch { /* 값이 없으면 견본의 처음 값 */ } }
    const rt = M().flow?.runtime?.(), pend = rt?.care?.pending?.() ?? 0, day = fails.filter((x) => Date.now() - (x.at ?? 0) < 864e5), shown = (day.length ? day : pend ? fails.slice(0, 3) : []).slice(0, 8), un = f ? userNamesOf(f) : [], sg = G.shownSuggestion(sug), hist = await safe(wikiHist(), null), stat = {}, L = Object.entries(idx.folders ?? {}).map(([, x]) => x);
    if (n !== seq) return;
    for (const x of L) { const o = (stat[x.chaId] ??= { r: 0, c: 0 }); o.r += x.counts?.records ?? 0; o.c++; }
    const here = L.find((x) => c && String(x.chaId) === String(c.chaId) && String(x.chatId) === String(c.chatId));
    changed({ mx: { ready: true, none: !c, blocked: !st, why: st ? "" : hookWhy(M().flow?.hookState?.()), bot: c?.botName, chat: c?.chatName, botId: c && String(c.chaId), q, pend,
      fail: shown.map((e) => ({ id: e.id, n: e.title, s: [e.area, fmtWhen(e.at), e.count > 1 ? `${e.count}번` : ""].filter(Boolean).join(", "), t: e.why, d: e.todo, fb: e.fallback })), failN: fails.length,
      splits: f ? findSplits(f, { userNames: un }).map((x) => ({ k: { emo: "감정", talk: "부르는 말", face: "태도", tie: "관계" }[x.kind], n: x.names })) : [], dups: f ? samePeople(f).slice(0, 20).map((g) => [g[0].name, g.slice(1).map((e) => e.name)]) : [],
      cand: f ? candidateList(f, { withIgnored: true }).slice(0, 20).map((x) => ({ k: x.k, n: x.name, c: x.n, q: x.quote, ig: !!x.ignored, hot: x.n >= CAND_SUGGEST_AT })) : [], hist, last: (idx.settingsHistory ?? [])[0] ? sHist(idx.settingsHistory[0]) : null,
      bots: Object.fromEntries(Object.entries({ ...idx.bots, ...stat }).map(([id]) => [id, { on: idx.bots[id]?.on !== false, r: stat[id]?.r ?? 0, c: stat[id]?.c ?? 0, ig: (idx.bots[id]?.ignore ?? []).join(", ") }])), here: here?.counts?.records ?? 0, all: L.reduce((s, x) => s + (x.counts?.records ?? 0), 0), chats: L.length,
      ga: defs.map((d) => ({ id: d.id, n: d.name, a: d.min, z: d.max, s: d.step, i: d.init, d: d.desc, m: d.measure, r: d.rule, u: d.update, sh: d.look.shape, on: d.on, w: Array.isArray(d.targets) ? d.targets.join(", ") : "", hue: d.look.hue })), sug: sg ? { id: sg.id, n: sg.name, d: sg.desc, who: sg.who ?? "", dup: G.isDuplicateName(defs, sg.name) } : null,
      rx: (S.regex?.files ?? []).flatMap((x, fi) => x.entries.map((e, i) => ({ f: fi, i, n: e.comment || x.name, r: e.in, o: e.out }))), use: STAGES.map((k) => { const u = usage.by[k] ?? { calls: 0, input: 0, output: 0 }; return [STAGE_LABEL[k], u.calls, u.input, u.output]; }), useO: ["tools"].map((k) => usage.by[k]).filter(Boolean).map((u) => ["그 밖의 도구", u.calls, u.input, u.output]),
      stages: STAGES.map((k) => STAGE_LABEL[k]), presets: cfg.presets.map((p) => [p.id, p.name]), api: !!pid, prov: X.pr?.provider ?? "", emk: E?.status().hasKey ? E.status().keyTail : "", emd: DEFAULT_EMBED, jvk: J?.status().hasKey ? J.status().keyTail : "", jvp: Object.entries(JEV_PROVIDERS).map(([k, x]) => [k, x.label]), hasJ: !!J, lockP: st ? lockedBy("relationshipPerceptionMode", raw) : "", wiki: !!f?.wiki, multi: true } });
  }
  const sHist = (e) => ({ n: [...new Set(e.keys.map(keyKo))].join(", ") + (e.more ? ` 외 ${e.more}개` : ""), a: { flow: "기록 방식", dusk: "기억 설정" }[e.area] ?? "설정", w: fmtWhen(e.at) });
  const wikiHist = async () => { const w = M().flow?.runtime?.()?.wiki; if (!w || !cur || !liveScope(M(), cur.chaId)) return null; const v = wikiLogView(w.snapshot()); return { n: v.history.length, L: v.history.slice(0, 60).map((e) => ({ id: e.id, n: e.title, s: [e.action, e.summary].filter(Boolean).join(", "), w: fmtWhen(Date.parse(e.at)) })), auto: v.auto }; };
  const again = (p) => p.then(async (r) => { await load(); return r; });
  const importer = async () => (await kit()).tools.importer;
  // 다시 정리, 직접 지시, 항목, 수치: 넷 다 '변경안 → 보고 → 반영'
  let AI = null;
  const outAI = (s) => { const p = s.proposal; if (s.error) throw new Error(s.error); if (!p) return []; const L = p.changes ?? (p.changed === false ? [] : [{ label: s.label, before: p.before ?? p.current, after: p.after ?? p.proposed }]); return L.map((c) => ({ n: c.label ?? c.heading ?? "바뀌는 곳", a: show(c.before), b: show(c.after ?? c.value ?? c.text) })); };

  return {
    load, again: load, CAND: CAND_SUGGEST_AT, groups: PERSON_REFRESH_GROUPS.map((g) => [g.id, g.id === "userRelationship" ? "나와의 관계" : g.label.replace("사용자", "나")]), metrics: Object.entries(PEOPLE_AI_METRIC_NAMES).filter(([k]) => k !== "openness.score"), copilot: null,
    has: (k) => k in Q, set: async (k, v) => { await Q[k][1](v); await load(); },
    /* 돌보기 */
    retry: () => again((async () => { const n = await M().flow?.runtime?.()?.care?.retryNow?.(); if (!n) { const a = M().flow?.runtime?.()?.auto; if (!(await a?.retry?.())) throw new Error("다시 할 기록이 없어요. 리스에서 이 채팅을 연 채로 해 주세요"); } return n || 1; })()),
    failText: async (id) => { const L = await M().failLog.list(), I = envInfo(ctx); return (id ? L.filter((e) => e.id === id) : L.slice(0, 30)).map((e) => reportText(e, I)).join("\n\n----\n\n"); }, failShort: async (id) => { const e = await M().failLog.get(id); return e ? userText(e) : ""; }, failClear: () => again(M().failLog.clear()),
    log: async () => ((await M().eventLog?.list?.()) ?? []).slice(0, 150).map((e) => ({ k: { fail: "bad" }[e.kind] ?? e.kind, n: `${e.area}, ${e.title}`, t: String(e.detail ?? "").slice(0, 140), w: fmtWhen(e.at) })), logText: async (k) => ((await M().eventLog?.list?.()) ?? []).filter((e) => k === "all" || (e.kind === "fail" ? "bad" : e.kind) === k).map(eventText).join("\n\n"), logClear: () => M().eventLog.clear(),
    split: () => again((async () => { let n = 0; await fold((f) => { n = mergeSplits(f, findSplits(f, { userNames: userNamesOf(f) })); }); return n; })()),
    cand: (k, how, name) => again(fold((f) => { if (how === "made") { if (!f.wiki?.documents) throw new Error("인물위키가 아직 없어요. 답변을 한 번 받은 뒤에 해 주세요"); f.wiki = createBlankPerson(f.wiki, name); } resolveCandidate(f, k, how); })),
    dup: (i) => again((async () => { const { mergeSameNames } = await import("./mergeui.js"), f = await M().store.getFolder(cur.chaId, cur.chatId), g = samePeople(f)[i]; if (!g) throw new Error("그 사이에 바뀌었어요. 다시 봐 주세요"); await mergeSameNames({ ctx: { win: ctx.win, memory: M(), toast: (t) => ctx.toast(t) }, folder: f, bot: { id: cur.chaId }, chatItem: { id: cur.chatId }, redraw: () => {} }, [], g); })()),
    gaps: () => again((async () => { need(); const [chat, char] = await Promise.all([safe(readChat(ctx.api, cur.ci, cur.ti), null), safe(readChar(ctx.api, cur.ci, cur.ti), null)]); return autoFill(ctx.api, M().store, { chaId: cur.chaId, chatId: cur.chatId, chat, char, inj: { ...(X.S.inject ?? {}), autoFill: true }, force: true }); })()),
    hist: wikiHist, restore: async (id) => { const w = M().flow.runtime().wiki; await w.restore(id); await load(); }, histClear: async () => { await M().flow.runtime().wiki.clearHistory(); await load(); },
    act: async (k) => { const rt = M().flow.runtime(); if (k === "retry") { if (!(await rt.auto.retry())) throw new Error("다시 할 답변이 없어요"); } else if (k === "fail") await rt.wiki.clearFailedAutomationRecords(); else await rt.wiki.clearAutomationActivity(); await load(); },
    menu: async (label) => { const { peopleMenuItems } = await import("./people.js"), e = await env(), P = Object.entries(e.folder.people ?? {}).filter(([, p]) => (p.records ?? []).some((r) => !r.orphan) || p.digest), it = peopleMenuItems(e, P).find((x) => x.label === label); if (!it) throw new Error("이 채팅에서는 쓸 수 없어요"); await it.onClick(); await load(); },
    /* AI로 위키 고치기 */
    people: async () => Object.values((await env()).folder.wiki?.documents ?? {}).filter((d) => d?.type === "Character").map((d) => ({ id: d.id, n: d.title, S: (d.sections ?? []).map((s) => [`section:${s.id}`, s.heading || s.title || "항목"]) })),
    aiRun: async ({ id, how, text, zone, field, metric, deep }) => { const { e, tools } = await kit(); for (const c of [tools.refresh, tools.command, tools.field, tools.metric]) c.cancel(); const c = AI = { all: tools.refresh, cmd: tools.command, one: tools.field, num: tools.metric }[how];
      if (how === "all") await c.generate(id, { groups: zone, mode: deep ? "thorough" : "standard" }); else if (how === "cmd") await c.generate(id, text); else if (how === "one") await c.generate(id, field); else { const P = (() => { try { return JSON.parse(e.ctx.memory.lib.base.policies).policies[metric] ?? null; } catch { return null; } })(); await c.generate(id, metric, { policy: P, targetRefs: metric.startsWith("affinity.") ? ["actor:user"] : [] }); }
      const s = c.status(); return { L: outAI(s), issues: s.proposal?.issues ?? [] }; },
    aiStop: () => AI?.cancel(), aiApply: async () => { await AI.apply(); const s = AI.status(); if (s.error) throw new Error(s.error); await load(); },
    /* 루네 */
    rune: async (o) => { if (!ctx.runeDoctor) throw new Error("루네 점검을 쓸 수 없어요. 리스를 새로고침해 주세요"); return ctx.runeDoctor.diagnose(o); }, runeFix: (c) => ctx.runeDoctor.apply(c), runeUndo: (i) => ctx.runeDoctor.undo(i), runeHist: () => safe(ctx.runeDoctor?.history(), []), report: async (text) => { const { openBugReport } = await import("../bugreport.js"); return openBugReport(ctx, { text }); },
    /* 넣는 기억 */
    see: async (last) => { if (!cur) return { why: "리스에서 채팅을 먼저 열어 주세요" }; const p = last ? M().injector.lastRequest() : await M().injector.preview(), f = await M().store.getFolder(cur.chaId, cur.chatId), m = p?.manifest ?? {}; if (!p) return { why: "아직 보낸 답변이 없어요. 답변을 한 번 받으면 보여요", L: [], O: [] }; if (p.ok === false) return { why: p.why, L: [], O: [] };
      const v = view = loreView(p.raw ?? p.text ?? "", f?.lore ?? null), I = v.sections.map((s, i) => { const on = s.lines.filter((l) => !l.hidden); return { i, n: titleKo(s.title), t: loreTokens(on.map((l) => l.text).join("\n")), c: s.lines.length, e: s.lines.filter((l) => l.edited).length, hid: s.lines.length - on.length }; });
      return { total: m.tokens ?? loreTokens(p.text ?? ""), why: p.injected === false ? injectReasonText(p.reason) || "지금은 넣지 않아요" : "", text: p.text ?? "", L: I.filter((x) => x.hid < x.c), O: I.filter((x) => x.hid === x.c), N: v.notes.filter((x) => !last || (p.text ?? "").includes(x.text)).map((x) => ({ id: x.id, t: x.text, on: x.on !== false, k: loreTokens(x.text) })), out: [...(m.excluded ?? []), ...(m.capDropped ?? [])].map((x) => ({ n: x.name ?? titleKo(x.kind ?? ""), t: x.tokens ?? 0 })), stale: last ? [] : v.stale.map((x) => ({ k: x.key, from: x.from, t: x.text, h: x.kind === "hide" })) }; },
    lines: (i) => view.sections[i].lines.map((l) => ({ k: l.key, t: l.text, o: l.orig, h: l.hidden, e: l.edited })), secName: (i) => titleKo(view.sections[i].title),
    lineSave: (i, T) => fold((f) => { view.sections[i].lines.forEach((l, j) => { const t = String(T[j] ?? "").trim(); if (!t) hideLine(f, l.key, l.orig, true); else { if (l.hidden) hideLine(f, l.key, l.orig, false); if (t !== l.text) t === l.orig ? resetLine(f, l.key) : editLine(f, l.key, l.orig, t); } }); }), secHide: (i, on) => fold((f) => { for (const l of view.sections[i].lines) hideLine(f, l.key, l.orig, on); }), secReset: (i) => fold((f) => { for (const l of view.sections[i].lines) resetLine(f, l.key); }),
    note: (id, p) => fold((f) => { if (!id) addNote(f, p.text); else if (p.del || p.text === "") deleteNote(f, id); else editNote(f, id, p); }), stale: (k, t) => fold((f) => { if (t) addNote(f, t); dropStale(f, k); }),
    /* 봇마다 */
    bots: async () => (await loadBots(ctx)).map((b) => String(b.id)), botOn: (id, v) => again(M().switches.setMemory(id, v)), ignore: (id, t) => again(M().store.updateIndex((i) => { (i.bots[id] ??= {}).ignore = [...new Set(String(t ?? "").split(/[,，\n]/).map((x) => x.trim()).filter(Boolean))]; })),
    wipe: async (what, id, back) => { if (what !== "all" && !id) need(); const S = memStore(ctx); if (back) { const missed = [], d = await buildMemoryFile(ctx.api, S, what === "chat" ? { only: cur, erosync: false, missed } : { erosync: what === "all", missed }), lost = missed.filter((f) => what !== "bot" || String(f.chaId) === String(id)).length; if (lost) throw new Error(`채팅 ${lost}개의 기억을 읽지 못해 파일로 남길 수 없어요. 아직 아무것도 지우지 않았어요. 그래도 지우려면 ‘지우기 전에 백업하기’를 꺼 주세요.`); if (what === "bot") d.folders = d.folders.filter((f) => String(f.chaId) === String(id)); download(`dusk-memory-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(d)); await wait(300); } if (what === "chat") await S.deleteFolder(cur.chaId, cur.chatId); else if (what === "bot") await S.deleteBot(id); else await S.resetAll(); try { await M().flow?.runtime?.()?.wiki?.refresh?.(); } catch { /* 다음 답변 때 맞춰진다 */ } await load(); },
    track: () => { const w = M().flow?.runtime?.()?.wiki?.scope, key = w && cur && liveScope(M(), cur.chaId) ? trackingScopeKey(w) : null; if (!key) return null; const on = new Set(trackingSelectionIds(X.f, w)); return { auto: X.f.autoWriterEnabled !== false, L: Object.values((w.documents ? w : X.folder?.wiki ?? {}).documents ?? {}).filter((d) => d?.type === "Character").map((d) => ({ id: d.id, n: d.title, on: on.has(d.id) })) }; },
    trackSet: (id, v) => again((async () => { const w = M().flow.runtime().wiki.scope, key = trackingScopeKey(w); await flowUp((x) => { const L = new Set(trackingSelectionIds(x, w)); v ? L.add(id) : L.delete(id); const m = { ...(x.trackedCharactersByScope ?? {}) }; if (L.size) m[key] = [...L]; else delete m[key]; x.trackedCharactersByScope = m; }); })()),
    /* 게이지 */
    gaSet: (id, p) => again((async () => { const d = X.defs.find((x) => x.id === id), t = p.w === undefined ? d.targets : String(p.w).split(/[,，]/).map((x) => x.trim()).filter(Boolean); const n = G.normalizeDef({ ...d, name: p.n ?? d.name, desc: p.d ?? d.desc, min: p.a ?? d.min, max: p.z ?? d.max, step: p.s ?? d.step, init: p.i ?? d.init, measure: p.m ?? d.measure, rule: p.r ?? d.rule, update: p.u ?? d.update, on: p.on ?? d.on, targets: Array.isArray(t) && !t.length ? "all" : t, look: { ...d.look, shape: p.sh ?? d.look.shape } }, { id }); await M().gauge.updateDef(need(), id, n); M().gauge.invalidate(); })()),
    gaNew: (name, desc) => again((async () => { const d = G.normalizeDef({ name, desc }); await M().gauge.addDef(need(), { ...d, on: false }); M().gauge.invalidate(); return d.id; })()), gaAI: (name, desc, m) => again((async () => { const d = await M().gauge.design({ bot: cur?.botName, name, desc }, m ?? model()), n = G.normalizeDef(d); await M().gauge.addDef(need(), { ...n, on: false }); M().gauge.invalidate(); return n.name; })()),
    gaDel: (id) => again(M().gauge.removeDef(need(), id)), gaUndo: async () => { const r = await M().gauge.undo(need(), String(cur.chatId)); await load(); return r; }, gaSug: (id, how, who) => again(how === "yes" ? M().gauge.acceptSuggestion(need(), id, model(), cur?.botName, who ? [who] : "all") : M().gauge.resolveSuggestion(need(), id, how)), gaJson: () => G.exportDefs(X.defs),
    gaJsonSet: (t) => again((async () => { const o = JSON.parse(t), L = Array.isArray(o) ? o : o.defs; if (!Array.isArray(L)) throw new Error("게이지 JSON이 아니에요"); let n = 0; for (const [i, r] of L.entries()) { const was = X.defs.find((d) => d.name === r.name) ?? (X.defs[i] && !L.some((y) => y.name === X.defs[i].name) ? X.defs[i] : null); if (was) await M().gauge.updateDef(need(), was.id, G.normalizeDef({ ...was, ...r, look: { ...was.look, ...(r.look ?? {}) } }, { id: was.id })); else await M().gauge.addDef(need(), { ...G.normalizeDef({ ...r, id: undefined }), on: false }); n++; } M().gauge.invalidate(); return n; })()),
    mult0: () => again(saveGauge(ctx.api, { up: 1, down: 1, romUp: 1, romDown: 1, negUp: 1, negDown: 1, lust: 1, hostOff: false })), kpReset: (p) => again(flowUp((x) => { for (const [k, v] of Object.entries(p)) x.features[FEAT[k]] = { ...x.features[FEAT[k]], ...v }; })),
    /* 옮기기 */
    file: async (i) => { await memoryFileItems(ctx, () => { load().catch(() => {}); })[i].onClick(); },
    hypa: () => M().hypa.detect(), hypaGo: async (keys, det, say) => { const c = await safe(M().injector.current(), null), r = await M().hypa.importAll(det.chats.filter((x) => keys.includes(x.key)), { onProgress: say, messagesFor: async (a, k) => (c && String(c.character.chaId) === String(a) && chatKeyOf(c.chat, c.ti ?? 0) === String(k) ? c.chat.message ?? [] : null) }); await load(); return r; },
    hypaFile: async (t) => { const c = await M().injector.current(); if (!c) throw new Error("리스에서 채팅을 먼저 열어 주세요"); const r = await M().hypa.importFile(t, c.character.chaId, chatKeyOf(c.chat, c.ti ?? 0), c.chat.message ?? []); await load(); return r; }, pot: async (t) => { const r = await M().store.importPot(t); await applyF(); await load(); return r; },
    imp: async (mode, form, say) => { const I = await importer(); impU?.(); impU = I.subscribe((s) => say?.(s.stage, s.completed, s.total)); try { await (mode === "direct" ? I.runDirect(form) : I.run(mode)); } finally { impU?.(); impU = null; } const s = I.status(); if (s.error) throw new Error(s.error); return (s.candidates ?? []).map((c) => ({ id: c.id, n: c.name, a: (c.aliases ?? []).join(", "), on: !!c.selected, x: !!c.ambiguous })); },
    impStop: async () => (await importer()).cancel(), impGo: async (ids) => { const I = await importer(); for (const c of I.status().candidates) I.toggle(c.id, ids.includes(c.id)); await I.applySelection(); const s = I.status(); if (s.error) throw new Error(s.error); await load(); return ids.length; },
    fix: async () => { const { tools } = await kit(), r = tools.recovery, out = () => { const s = r.status(); return { json: s.json ?? "", err: s.error ?? "", notes: (s.notes ?? []).map((n) => n.message ?? String(n)), recs: (s.records ?? []).map((x) => [x.id, `${x.turn ?? "?"}번째 답변, ${fmtWhen(x.at)}`]), rep: !!s.canRepair, pre: !!s.canPrepareForce, ok: !!s.canApply, force: !!s.canForceApply, done: !!s.applied }; }; return { now: out, from: async (id) => { await r.fromTrace(id); return out(); }, edit: (t) => r.edit(t), look: async () => { await r.diagnose(); return out(); }, ai: async () => { await r.repair(); return out(); }, go: async (force) => { if (force) { if (!r.status().canForceApply) await r.prepareForce(); await r.applyForce(); } else await r.apply(); const o = out(); if (o.err) throw new Error(o.err); await load(); return o; } }; },
    runs: async () => { const { scope } = await kit(), T = M().flow.runtime().trace; return (T.snapshot(scope) ?? []).slice().reverse().slice(0, 60).map((r) => ({ id: r.id, n: STAGE_LABEL[r.stage] ?? r.stage, s: `${r.turnNumber ?? "?"}번째 답변, ${fmtWhen(r.startedAt)}`, ok: !r.error, e: r.error ? String(r.error?.message ?? r.error) : "", o: String(r.output ?? "").slice(0, 6000) })); }, runDel: async (id) => { const { scope } = await kit(); M().flow.runtime().trace.deleteRecord(id, scope); },
    /* 자세히 */
    emKey: async (k) => { const E = await embed(), s = await E.save({ key: k }); if (!s.persisted) throw new Error("이 환경에서는 키를 저장할 수 없어요"); await load(); }, emTest: async () => (await embed()).test(), emClear: async () => (await embed()).clear(), jvKey: async (k) => { const s = await (await jev()).save({ key: k }); if (!s.persisted) throw new Error("이 환경에서는 키를 저장할 수 없어요"); await load(); }, jvTest: async () => (await jev()).test(),
    rxAdd: () => again(rx((r) => { r.files ??= []; let f = r.files.find((x) => x.name === "직접 적은 규칙"); if (!f) r.files.push(f = { name: "직접 적은 규칙", entries: [] }); f.entries.push({ comment: "새 규칙", in: "새 규칙", out: "", flag: "g" }); })), rxSet: (fi, i, p) => again(rx((r) => { Object.assign(r.files[fi].entries[i], p); })), rxDel: (fi, i) => again(rx((r) => { r.files[fi].entries.splice(i, 1); if (!r.files[fi].entries.length) r.files.splice(fi, 1); })), rxFile: (name, t) => again((async () => { const p = parseRegexFile(t); if (p.error) throw new Error(p.error); await rx((r) => { r.files = [...(r.files ?? []).filter((x) => x.name !== name), { name: name.slice(0, 80), entries: p.entries }].slice(-8); }); return p.entries.length; })()),
    raw: async () => { const f = cur && await M().store.getFolder(cur.chaId, cur.chatId), L = []; for (const [pk, p] of Object.entries(f?.people ?? {})) for (const r of p.records ?? []) if (!r.orphan) L.push({ pk, id: r.id, w: p.name, t: r.act, k: r.kd === "i" ? "i" : r.kd === "f" ? "f" : "", c: (r.kd === "i" ? r.ic : r.fc) ?? "", y: (r.keys ?? []).join(", "), end: r.valid === false ? 1 : 0, at: r.at, m: r.at_ms ?? 0 }); return L.sort((a, b) => (b.at ?? -1) - (a.at ?? -1) || b.m - a.m); },
    rawSet: async (x, k, v) => { let r; await fold((f) => { r = editTarget(f, { kind: "rec", pk: x.pk, id: x.id }, (t) => { if (k === "t") setAct(t, v); else if (k === "k") setKind(t, v || null); else if (k === "c") setConf(t, t.kd === "i" ? "ic" : "fc", v || null); else if (k === "y") setRecKeys(t, String(v ?? "").split(/[,，]/).map((s) => s.trim()).filter(Boolean)); else setRecValid(t, !v); }); }); if (!r?.ok) throw new Error(r?.why ?? "고치지 못했어요"); },
    setHist: async () => ((await M().store.getIndex()).settingsHistory ?? []).map(sHist), setBack: (i) => again((async () => { const e = (await M().store.getIndex()).settingsHistory?.[i]; if (!e) throw new Error("이미 되돌렸어요"); if (e.area === "flow") { const st = await M().flow.settings(); st.update((x) => applyBefore(x, e)); await applyF(); } await M().store.updateIndex((idx) => { if (e.area === "dusk") applyBefore(idx.settings, e); idx.settingsHistory = (idx.settingsHistory ?? []).filter((_, j) => j !== i); }); })()),
    share: async () => encodeShare((await flow()).rawSnapshot()), shareIn: (t) => again((async () => { const { settings } = decodeShare(t); const st = await flow(); st.update((x) => { const keep = { models: x.models }; Object.assign(x, settings, keep); }); await applyF(); return Object.keys(settings).length; })()),
    setup: () => readMemorySetup(ctx), setupGo: (o) => again(applyMemorySetup(ctx, o)), use0: () => again(resetUsage(ctx.api)), diag: (t) => M().cacheView?.report?.(t) ?? "",
    models: async () => { const c = await getCfg(ctx.api), r = await listModels(ctx.api, c.easy.presetId); return (Array.isArray(r) ? r : r?.models ?? []).map((m) => (typeof m === "string" ? m : m?.id ?? m?.name)).filter(Boolean).slice(0, 400); }, test: async () => { const c = await getCfg(ctx.api), r = await testPreset(ctx.api, c.easy.presetId); if (r?.ok === false) throw new Error(r.message ?? "답이 없어요"); },
    login: async () => copilotLogin(ctx.api, { engine: X.pr?.copilotEngine ?? "vscode" }), loginOk: async (login) => { const tok = await copilotLogin(ctx.api, { login }); await (await keyStore(ctx.api)).set("copilot", tok); }, key: async (t) => { try { JSON.parse(t); } catch { throw new Error("JSON 형식이 아니에요"); } await (await keyStore(ctx.api)).set("vertex-ai", t.trim()); }, ai,
  };
}
