// 장기기억 0.3.75 외부 플러그인 연동: DA Interop 브리지(코어 2.2.72+ globalThis.__duskBridge.addMethod)에 memory.* 메서드를 붙인다.
// 모든 메서드는 { chaId, chatId }를 주면 그 채팅, 안 주면 지금 열린 채팅. 읽기는 처음 한 번 허용, 쓰기는 부를 때마다 사용자에게 묻는다(코어 규칙).
// 문서: docs/interop/dusk-api.md — 이름·모양을 바꾸면 문서와 memoryApi.version도 함께 올린다.
import { memoryViews } from "./memoryapi.js";
import { healthOf, findSplits, mergeSplits, candidateList, resolveCandidate } from "../engine/memcare.js";
import { searchMemory, askMessages, splitMood, castCounts } from "../engine/runeask.js";
import { nameUser } from "../engine/usertext.js";
import { loadPrimaryUserName } from "./usernames.js";
import { featureGaps } from "./featurefill.js";
import { createBlankPerson } from "../engine/wikiedit.js";
import { folderIdOf } from "./memorystore.js";
import { runAITask } from "../engine/runai.js";
import { pickForStage, pickForDusk } from "./modelhub.js";

const userNamesOf = (f) => [f?.persona?.name, ...(f?.persona?.aliases ?? []), ...(f?.userAliases ?? [])].filter(Boolean).map(String);
const charDocs = (f) => Object.values(f?.wiki?.documents ?? {}).filter((d) => d?.type === "Character");

export function registerMemoryMethods(bridge, memory, { api, log = () => {} } = {}) {
  if (typeof bridge?.addMethod !== "function") return () => {};
  const where = async (p) => {
    if (p?.chaId && p?.chatId) return { chaId: String(p.chaId), chatId: String(p.chatId) };
    const c = await memory.switches?.currentChat?.().catch(() => null); if (!c) throw new Error("열린 채팅이 없어요 (chaId·chatId를 주세요)"); return c;
  };
  const folderOf = async (p) => { const w = await where(p); const f = await memory.store.getFolder(w.chaId, w.chatId).catch(() => null); if (!f) throw new Error("이 채팅에는 기억이 없어요"); return { w, f }; };
  const pick = (f, keys) => Object.fromEntries(keys.filter((k) => f?.[k] !== undefined).map((k) => [k, f[k]]));
  const M = {
    "memory.chats": { kind: "read", desc: "기억이 있는 봇·채팅 목록 [{ chaId, name, chats:[chatId…] }]", run: async () => { const idx = await memory.store.getIndex(); return Object.entries(idx?.bots ?? {}).map(([chaId, b]) => ({ chaId, name: b?.name ?? "", chats: Object.keys(b?.chats ?? {}) })); } },
    "memory.people": { kind: "read", desc: "인물 목록 [{ name, aliases, docId, records }]", params: "{ chaId?, chatId? }", run: async (p) => memoryViews.people((await folderOf(p)).f) },
    "memory.person": { kind: "read", desc: "인물 한 명의 위키 문서·기록·성인 기록 { name }", params: "{ name, chaId?, chatId? }", run: async (p) => {
      const { f } = await folderOf(p), n = String(p?.name ?? "").replace(/\s+/g, "").toLowerCase();
      const doc = charDocs(f).find((d) => [d.title, ...(d.aliases ?? [])].some((x) => String(x).replace(/\s+/g, "").toLowerCase() === n)) ?? null;
      const rec = Object.values(f.people ?? {}).find((x) => [x.name, ...(x.aliases ?? [])].some((y) => String(y).replace(/\s+/g, "").toLowerCase() === n)) ?? null;
      return { doc, records: rec?.records ?? [], profile: doc ? f.wiki?.people?.profiles?.[doc.id] ?? null : null, adult: doc ? memoryViews.adult(f, doc.title) : null, race: Object.values(f.extra?.race ?? {}).find((r) => String(r.name).replace(/\s+/g, "").toLowerCase() === n) ?? null, outfit: f.extra?.outfit?.[doc?.title ?? ""] ?? null };
    } },
    "memory.wiki": { kind: "read", desc: "인물 위키 전체(문서·프로필·핀)", params: "{ chaId?, chatId? }", run: async (p) => (await folderOf(p)).f.wiki ?? null },
    "memory.scenes": { kind: "read", desc: "장면 요약 목록(최근 것부터) { limit? }", params: "{ limit?, chaId?, chatId? }", run: async (p) => [...((await folderOf(p)).f.scenes ?? [])].filter((s) => !s.orphan).reverse().slice(0, Math.min(500, Number(p?.limit) || 100)) },
    "memory.relations": { kind: "read", desc: "관계도 데이터(노드·선)", params: "{ chaId?, chatId? }", run: async (p) => memoryViews.relations((await folderOf(p)).f) },
    "memory.feelings": { kind: "read", desc: "감정·호칭·태도·관계 종류·추억·오해·갈등 원자료", params: "{ chaId?, chatId? }", run: async (p) => { const { f } = await folderOf(p); return { emo: f.emo ?? {}, talk: f.talk ?? {}, faces: f.faces ?? {}, ties: f.extra?.ties ?? {}, bonds: f.bonds ?? [], beliefs: f.beliefs ?? [], rifts: f.rifts ?? [], lovers: f.lovers ?? {} }; } },
    "memory.adult": { kind: "read", desc: "성인 기록·프로필 { name }", params: "{ name, chaId?, chatId? }", run: async (p) => memoryViews.adult((await folderOf(p)).f, String(p?.name ?? "")) },
    "memory.world": { kind: "read", desc: "세계 정보(종족·옷차림·기후·날씨·상태이상 등 extra 칸)", params: "{ chaId?, chatId? }", run: async (p) => { const { f } = await folderOf(p); const { npc, ...rest } = f.extra ?? {}; return { ...rest, weather: f.weather ?? null, storyDate: f.storyDate ?? null }; } },
    "memory.gauges": { kind: "read", desc: "직접 만든 게이지 정의와 이 채팅 값", params: "{ chaId?, chatId? }", run: async (p) => { const { w, f } = await folderOf(p); const defs = await memory.gauge?.getDefs?.(w.chaId).catch(() => []) ?? []; return { defs, values: f.gauge ?? null }; } },
    "memory.personas": { kind: "read", desc: "지금 페르소나와 채팅 도중 바꾼 옛 페르소나", params: "{ chaId?, chatId? }", run: async (p) => memoryViews.personas((await folderOf(p)).f) },
    "memory.search": { kind: "read", desc: "기억 찾기(기록·장면·위키·추억, 임베딩이 켜져 있으면 의미로도) → [{ kind, id, text, s }]", params: "{ query, limit?, chaId?, chatId? }", run: async (p) => {
      const { w, f } = await folderOf(p), q = String(p?.query ?? "").slice(0, 500); if (!q.trim()) throw new Error("query가 필요해요");
      let sem = null; try { sem = await memory.embedder?.scores?.(folderIdOf(w.chaId, w.chatId), f, q, { budgetMs: 4000 }); } catch { sem = null; }
      return searchMemory(f, q, { sem, limit: Math.min(40, Number(p?.limit) || 14) });
    } },
    "memory.ask": { kind: "ai", desc: "루네에게 묻기(기억에서 찾아 대답) → { answer, sources }", params: "{ question, mode?: 'memory'|'free', chaId?, chatId? }", run: async (p) => {
      const q = String(p?.question ?? "").slice(0, 1500); if (!q.trim()) throw new Error("question이 필요해요");
      const mode = p?.mode === "free" ? "free" : "memory"; let hits = [], people = [], user = "", cast = null;
      if (mode === "memory") { const { w, f } = await folderOf(p); let sem = null; try { sem = await memory.embedder?.scores?.(folderIdOf(w.chaId, w.chatId), f, q, { budgetMs: 4000 }); } catch { sem = null; } const chat = Number.isInteger(w.ci) && Number.isInteger(w.ti) ? await Promise.resolve(api.getChatFromIndex(w.ci, w.ti)).catch(() => null) : null; user = (!chat && f.persona?.name) || await loadPrimaryUserName(api, { fresh: true, chat }).catch(() => ""); hits = searchMemory(f, q, { sem, user: user || "플레이어" }); cast = castCounts(f, { user }); people = charDocs(f).map((d) => d.title); }
      const raw = await runAITask("기억 묻기 (플러그인)", api, askMessages({ question: q, mode, hits, people, user, cast }), await pickForDusk(api, "director"));
      const sm = splitMood(String(raw ?? "").replace(/<think>[\s\S]*?<\/think>/gi, "").trim()); return { answer: nameUser(sm.text, user || "플레이어"), mood: sm.mood, sources: hits };
    } },
    "memory.block": { kind: "read", desc: "다음 요청에 들어갈 기억 블록 미리 보기 { text, manifest }", run: async () => (await memory.injector?.preview?.()) ?? null },
    "memory.health": { kind: "read", desc: "기억 건강 검진(기록 못 한 응답·갈라진 기록·인물 후보·빈칸·실패)", params: "{ chaId?, chatId? }", run: async (p) => {
      const { f } = await folderOf(p), idx = await memory.store.getIndex();
      const hv = healthOf(f, { userNames: userNamesOf(f), fails: globalThis.__duskMemLog?.items ?? [], gaps: featureGaps(f, idx.settings?.inject ?? {}), retry: memory.flow?.runtime?.()?.care?.pending?.() ?? 0 });
      return { items: hv.items, splits: hv.splits, candidates: hv.cands };
    } },
    "memory.candidates": { kind: "read", desc: "로어북 밖 인물 후보함", params: "{ chaId?, chatId? }", run: async (p) => candidateList((await folderOf(p)).f, { withIgnored: true }) },
    "memory.candidate": { kind: "write", desc: "후보 처리 { k, action: 'make'|'ignore'|'unignore' } — make는 빈 인물 문서를 만든다", params: "{ k, action, chaId?, chatId? }", run: async (p) => {
      const w = await where(p); let out = null;
      await memory.store.updateFolder(w.chaId, w.chatId, (f) => { const c = f.extra?.npc?.[p?.k]; if (!c) throw new Error("후보가 없어요"); if (p.action === "make") { if (!f.wiki?.documents) throw new Error("인물 위키가 아직 없어요"); f.wiki = createBlankPerson(f.wiki, c.name); out = resolveCandidate(f, p.k, "made"); } else out = resolveCandidate(f, p.k, p.action === "unignore" ? "unignore" : "ignore"); });
      return out;
    } },
    "memory.mergeSplits": { kind: "write", desc: "갈라진 같은 사람 기록 모두 합치기 → 합친 묶음 수", params: "{ chaId?, chatId? }", run: async (p) => { const w = await where(p); let n = 0; await memory.store.updateFolder(w.chaId, w.chatId, (f) => { n = mergeSplits(f, findSplits(f, { userNames: userNamesOf(f) })); }); return n; } },
    "memory.retry": { kind: "write", desc: "기록 못 한 응답 다시 기록하기 → 다시 한 수", run: async () => (await memory.flow?.runtime?.()?.care?.retryNow?.()) ?? 0 },
    "memory.fails": { kind: "read", desc: "이 기기의 장기기억 실패 기록(최근 것부터) { limit? }", params: "{ limit? }", run: async (p) => (await memory.failLog?.list?.() ?? []).slice(0, Math.min(200, Number(p?.limit) || 50)) },
    "memory.events": { kind: "read", desc: "이 기기의 장기기억 동작 기록(성공·건너뜀·실패, 최근 것부터) { limit? }", params: "{ limit? }", run: async (p) => (await memory.eventLog?.list?.() ?? []).slice(0, Math.min(300, Number(p?.limit) || 100)) },
    "memory.settings": { kind: "read", desc: "장기기억 설정(키 제외)", run: async () => { const s = (await memory.store.getIndex())?.settings ?? {}; const { model, ...rest } = s; return { ...rest, model: model ? pick(model, ["provider", "model", "temperature", "maxTokens"]) : null }; } },
    "memory.status": { kind: "read", desc: "자동 기록 상태 { phase, message, ... }(폴링용)", run: async () => { const rt = memory.flow?.runtime?.(); return rt?.auto?.status?.() ?? null; } },
  };
  const offs = [];
  for (const [name, def] of Object.entries(M)) { try { offs.push(bridge.addMethod(name, def)); } catch (e) { log(`연동 메서드 등록 실패 ${name}: ${e?.message ?? e}`); } }
  return () => { for (const f of offs) try { f(); } catch { /* 이미 뗌 */ } };
}
