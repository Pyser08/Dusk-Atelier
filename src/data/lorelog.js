// 로어북 로그 런타임
// · 요청 직전(beforeRequest): 보낼 프롬프트에 어떤 로어북 본문이 들어 있는지 찾아 '대기 기록'을 만든다
//   (리스 버전에 따라 이 훅이 없으면 출력 때 키·Dusk 규칙으로 추정한다)
// · 응답이 나오면(output): 응답 앞부분을 열쇠로 기록에 붙여 저장한다
// · 화면에 그릴 때(display): 열쇠가 맞는 응답 아래에 '📖 로어북 N개' 접는 버튼을 붙인다 (저장된 채팅은 건드리지 않음)
import { createLateBox, pushBox } from "./latebox.js";
import { dbLite } from "./dbcache.js";
import { createSideCheck } from "./sidecheck.js";
import { createBoxPlacer } from "./boxplace.js";
import { primaryUserName } from "./usernames.js";
import { detectInPrompt, estimateUsed, headKey, tailKey, midKey, loreButtonHtml, matchRecord } from '../engine/lorelog.js';
import { loadLoreSettings } from './lorerules.js';
import { noteStreamChunk } from './genstate.js';
import { sharedPerf } from './perf.js';
import { readCharNow, fullChat } from "./apiread.js";

export const LORE_LOG_KEY = "dusk-lore-log";
const MAX_RECS = 300;
const MAX_ENTRIES = 80;

export async function loadLoreLog(api) {
  try {
    const raw = await api.pluginStorage.getItem(LORE_LOG_KEY);
    const v = typeof raw === "string" ? JSON.parse(raw) : raw;
    return Array.isArray(v?.recs) ? v.recs : [];
  } catch {
    return [];
  }
}
export async function clearLoreLog(api) {
  await api.pluginStorage.setItem(LORE_LOG_KEY, JSON.stringify({ v: 1, recs: [] }));
}

const textOf = (c) => typeof c === "string" ? c : Array.isArray(c) ? c.map((p) => typeof p === "string" ? p : p?.text ?? "").join("\n") : String(c ?? "");

export function createLoreLog(api, { loreRuntime, above = null, lateDoc = null, late = null, quietMs = 1500, log = (...a) => console.log("[Dusk 로그]", ...a) } = {}) {
  let recs = null;
  let pending = null;
  let saveTimer = null;
  let settings = null;

  const ensure = async () => recs ??= await loadLoreLog(api);
  const save = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      api.pluginStorage.setItem(LORE_LOG_KEY, JSON.stringify({ v: 1, recs: (recs ?? []).slice(-MAX_RECS) })).catch((e) => log("저장 실패", e?.message ?? e));
    }, 600);
  };
  const conf = async () => settings ??= await loadLoreSettings(api);

  // 지금 채팅에 걸린 로어북을 출처 이름과 함께 모은다
  async function gather() {
    const charIdx = await api.getCurrentCharacterIndex();
    const chatIdx = await api.getCurrentChatIndex();
    if (!(charIdx >= 0) || !(chatIdx >= 0)) return null;
    const ch = await readCharNow(api, charIdx);
    const chat = await fullChat(api, ch, charIdx, chatIdx);
    const tagged = [];
    for (const e of ch?.globalLore ?? []) tagged.push({ entry: e, src: "캐릭터" });
    for (const e of chat?.localLore ?? []) tagged.push({ entry: e, src: "채팅" });
    let user = "", vars = null;
    try {
      const db = await dbLite(api, ["modules", "enabledModules", "username", "personas", "selectedPersona", "globalChatVariables"], { modules: ["id", "name", "lorebook"] });
      vars = db?.globalChatVariables ?? null;   // 12-06 신고 #100: 토글 값(꺼진 토글 로어북은 들어간 것으로 치지 않음)
      // 리스는 프롬프트의 {{user}}를 활성 페르소나(채팅에 묶인 것이 먼저) 이름으로 렌더한다 — 전역 username만 쓰면 이름이 다를 때 그 줄을 못 찾는다
      user = primaryUserName(db, chat);
      const ids = new Set([...(db?.enabledModules ?? []), ...(ch?.modules ?? []), ...(chat?.modules ?? [])]);
      for (const m of db?.modules ?? []) {
        if (!ids.has(m.id)) continue;
        for (const e of m.lorebook ?? []) tagged.push({ entry: e, src: `모듈 · ${m.name || "이름 없음"}` });
      }
    } catch {
    }
    const msgs = (chat?.message ?? []).map((m) => ({ role: m.role === "user" ? "user" : "char", data: m.data ?? "" }));
    const lastUser = [...msgs].reverse().find((m) => m.role === "user")?.data ?? "";
    return {
      tagged,
      msgs,
      vars,
      names: { char: ch?.name ?? "", user },
      depth: Number(ch?.loreSettings?.scanDepth) || 5,
      meta: { char: ch?.name ?? "", chatId: chat?.id ?? `${charIdx}:${chatIdx}`, chat: chat?.name ?? "", input: String(lastUser).slice(0, 200), turn: msgs.filter((m) => m.role === "user").length }
    };
  }
  const duskFired = () => Object.fromEntries((loreRuntime?.lastFired ?? []).map((x) => [x.name, x.why]));

  // 요청 직전: 프롬프트를 보고 기록을 만든다. 메시지는 그대로 돌려준다
  const isSide = createSideCheck(api);
  async function beforeRequest(messages, type) {
    try {
      if (type && type !== "model") return messages;
      if (await isSide(messages, type)) return messages;
      if ((await conf()).log === false) return messages;
      const g = await gather();
      if (!g) return messages;
      const prompt = (Array.isArray(messages) ? messages : []).map((m) => textOf(m?.content)).join("\n");
      pending = { ...g.meta, at: Date.now(), method: "prompt", entries: detectInPrompt(g.tagged, prompt, { names: g.names, duskFired: duskFired(), vars: g.vars, scan: g.msgs.slice(-Math.max(1, g.depth)).map((m) => m.data).join("\n") }).slice(0, MAX_ENTRIES) };
    } catch (e) {
      log("프롬프트 확인 실패", e?.message ?? e);
    }
    return messages;
  }

  // 응답: 기록에 응답 열쇠를 붙여 저장 (스트리밍 중 여러 번 불려도 같은 기록을 갱신)
  // 무거운 조회(gather = 캐릭터 통째 복사)는 스트리밍 중에는 하지 않는다: 앞부분이 어긋나는 청크는 잠잠해진 뒤 마지막 본문으로 한 번만 처리한다.
  let quietTimer = null, lastOutAt = 0;
  async function onOutput(text) {
    noteStreamChunk();
    const gap = Date.now() - lastOutAt;
    lastOutAt = Date.now();
    try {
      if ((await conf()).log === false) return text;
      const head = headKey(text);
      if (head.length < 4) return text;
      await ensure();
      const rec = pending && Date.now() - pending.at < 10 * 60e3 ? pending : null;
      // 같은 요청의 응답이 이어서 들어옴(스트리밍): 앞부분이 이어지면 같은 기록
      if (rec?.id && (head.startsWith(rec.head) || rec.head.startsWith(head))) {
        rec.head = head;
        rec.tail = tailKey(text); rec.mid = midKey(text);
        save();
        return text;
      }
      if (!rec || rec.id) {
        clearTimeout(quietTimer);
        // 첫 청크(직전 출력이 한참 전)는 바로 처리하고, 청크가 이어지는 중이면 잠잠해진 뒤 마지막 본문으로 한 번만 처리
        if (gap >= quietMs) await settle(text);
        else quietTimer = setTimeout(() => settle(text), quietMs);
        return text;
      }
      commit(rec, head, text);
    } catch (e) {
      log("기록 실패", e?.message ?? e);
    }
    return text;
  }
  function commit(rec, head, text) {
    rec.id = `${rec.at.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    rec.head = head;
    rec.tail = tailKey(text); rec.mid = midKey(text);
    recs.push(rec);
    if (recs.length > MAX_RECS) recs.splice(0, recs.length - MAX_RECS);
    save();
  }
  // 스트리밍이 잠잠해진 뒤 한 번: 이어지는 기록이면 갱신하고, 새 응답이면 키·Dusk 규칙으로 추정해 새 기록을 만든다
  async function settle(text) {
    try {
      const head = headKey(text);
      let rec = pending && Date.now() - pending.at < 10 * 60e3 ? pending : null;
      if (rec?.id && (head.startsWith(rec.head) || rec.head.startsWith(head))) { rec.head = head; rec.tail = tailKey(text); rec.mid = midKey(text); save(); return; }
      if (!rec || rec.id) {
        // 프롬프트 훅이 없는 리스(또는 훅 없이 다시 생성): 키·Dusk 규칙으로 추정
        const g = await gather();
        if (!g) return;
        rec = { ...g.meta, at: Date.now(), method: "estimate", entries: estimateUsed(g.tagged, g.msgs, { depth: g.depth, duskFired: duskFired() }).slice(0, MAX_ENTRIES) };
        pending = rec;
      }
      commit(rec, head, text);
    } catch (e) {
      log("기록 실패", e?.message ?? e);
    }
  }

  // 화면: 맞는 기록이 있으면 버튼을 붙인다
  const boxes = createBoxPlacer(api), lateBox = late ?? createLateBox({ doc: lateDoc, log, perf: sharedPerf() });
  // 12-23 신고 #327·#328: 저장소가 늦으면 글을 먼저 보여 주고 상자는 나중에 채운다(data/latebox.js)
  const onDisplay = (text) => lateBox.run(text, (ctx) => compose(text, ctx), (t, h) => boxes.place(t, h, { waitMs: 60 }));
  async function compose(text, ctx) {
    // 게이지 박스는 로어북 버튼 '위'에 붙인다(above가 text를 받아 text+박스를 돌려줌)
    // 12-15 성능: 이 훅 시간(신고 평균 1.2초)이 어디서 나는지 나눠 잰다 — 게이지·일기(above) / 로어북 상자 넣기
    const perf = sharedPerf(), clock = () => globalThis.performance?.now?.() ?? Date.now();
    let base = text, t0 = clock();
    try { if (above && typeof text === "string") base = (await above(text, ctx)) ?? text; } catch { base = text; }
    try { perf.add?.("display:lorelog·게이지·일기", clock() - t0); } catch { /* 재기만 */ }
    try {
      if (!recs) return base;
      const s = await conf();
      if (s.button === false) return base;
      if (typeof text !== "string" || text.includes('x-dusk="lore"')) return base;
      const r = matchRecord(recs, text);
      if (!r) return base;
      t0 = clock();
      const html = pushBox(ctx, loreButtonHtml(r)); if (ctx?.late) return base;
      try { return await boxes.place(base, html); } finally { try { perf.add?.("display:lorelog·상자", clock() - t0); } catch { /* 재기만 */ } }   // 12-09 신고 #119
    } catch {
      return base;
    }
  }

  async function start() {
    await Promise.all([ensure().catch(() => recs = []), conf().catch(() => {})]);   // 12-23: 설정도 미리 — 첫 답을 그릴 때 저장소를 기다리지 않게
    if (typeof api.addRisuReplacer === "function") {
      try {
        await api.addRisuReplacer("beforeRequest", beforeRequest);
      } catch (e) {
        log("프롬프트 훅을 쓸 수 없어 추정으로 기록해요", e?.message ?? e);
      }
    }
    await api.addRisuScriptHandler("output", onOutput);
    onDisplay.duskTag = "lorelog"; await api.addRisuScriptHandler("display", onDisplay);
  }

  return {
    start,
    setSettings(v) {
      settings = { ...(settings ?? {}), ...v };
    },
    async list() {
      return [...await ensure()];
    },
    async clear() {
      recs = [];
      pending = null;
      await clearLoreLog(api);
    },
    // 응답 아래 '모델 호출 표시'가 들어간 로어북 목록을 가져다 쓴다
    recordFor: (text) => (recs ? matchRecord(recs, text) : null),
    last: () => (recs && recs.length ? recs[recs.length - 1] : null),
    // 시험용
    beforeRequest,
    onOutput,
    onDisplay
  };
}
