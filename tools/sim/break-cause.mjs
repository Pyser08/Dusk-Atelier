// 캐시를 깬 원인 판정이 맞는지 재는 모의실험(12-13): 원인을 하나씩 일부러 넣고, 진짜 주입기·캐시 맞춤·상자 엔진을 지나 나온 판정과 견준다.
// 실행: node tools/sim/break-cause.mjs   (SHOW=1이면 틀린 것의 자세한 줄)
import { createMemoryStore } from "../../src/data/memorystore.js";
import { createMemoryInjector } from "../../src/data/memoryinject.js";
import { createCacheView } from "../../src/data/cacheview.js";
import { noteUsage } from "../../src/engine/providerusage.js";
const para = (tag, t, n = 12) => Array.from({ length: n }, (_, k) => `${tag} ${t}번 글의 ${k + 1}번째 문장이다. 그녀는 ${t * 7 + k}번 길을 따라 ${k * 3 + t}걸음을 걸었다.`).join("\n");
export async function runCase(sc) {
  const kv = new Map(sc.fitOff ? [["dusk-cache-fit", "off"]] : []), logs = [], realNow = Date.now; let now = 1.8e12; Date.now = () => now;
  try {
    const char = { chaId: "c", name: "미나", desc: para("설명", 1, 10), firstMessage: para("첫인사", 1, 6), globalLore: sc.botLore ?? [], customscript: sc.botRx ?? [], chats: [] }, chat = { id: "t", message: [], localLore: sc.chatLore ?? [] }, mods = sc.mods ?? []; char.chats = [chat];
    const api = { getDatabase: async () => ({ username: "유리아", personas: [{ name: "유리아" }], plugins: [], modules: structuredClone(mods), enabledModules: mods.map((m) => m.id) }), requestPluginPermission: async () => true, getFetchLogs: async () => logs.slice(), pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { kv.set(k, v); }, removeItem: async (k) => { kv.delete(k); } },
      getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => structuredClone(char), getChatFromIndex: async () => structuredClone(chat), addRisuReplacer: async (n, f) => { api.rep = f; }, addRisuScriptHandler: async () => {}, removeRisuScriptHandler: async () => {} };
    const store = createMemoryStore(api), inj = createMemoryInjector(api, { store }); await inj.start(); inj.setFinal(true);
    await store.updateIndex((i) => { Object.assign(i.settings.inject, { trimOld: sc.trimOld !== false, trimLimit: sc.limit ?? 120000, appendCache: sc.append !== false }); });
    const view = createCacheView(api, { version: "9.9.9", tail: inj.gemTail, retry: [0], quietMs: 0 }); await view.start(); inj.gemTail.setOnSent((x) => view.sent(x));
    const found = []; let curTurn = 0;
    // 12-15 noStageAt: 그 턴의 단계 기록이 없는 경우(본 대화인지 애매한 요청 등) — 허브 기록 9ea472
    if (sc.noStageAt) { const o = inj.gemTail.noteStages; inj.gemTail.noteStages = (k, st) => (curTurn === sc.noStageAt ? undefined : o(k, st)); }
    for (let turn = 1; turn <= sc.turns; turn++) { curTurn = turn;
      chat.message.push({ role: "user", data: `내 말 ${turn}: 다음 장소로 가자고 말한다. 번호 ${turn}`, chatId: "u" + turn }); sc.before?.({ turn, chat, char, mods });
      await store.updateFolder("c", "t", (f) => { f.cursor = { at: Math.max(-1, chat.message.length - 2 - (sc.lag ?? 0)) }; f.people ??= {}; f.people["미나"] = { name: "미나", ctx: "always", records: Array.from({ length: sc.mem ?? 1 }, (_, k) => ({ id: "r" + k, at: 0, kind: "A", text: `미나는 ${k}번째 바다를 좋아하고 그곳에서 있었던 일을 자주 떠올린다`, imp: 3 })) }; f.scenes = Array.from({ length: Math.floor(chat.message.length / 4) }, (_, k) => ({ id: "s" + k, at: k * 4 + 3, sum: `장면 ${k} 요약`, facts: [], who: ["미나"] })); });
      const sys = [{ role: "system", content: sc.preset?.(turn) ?? para("프리셋", 1, 60) }, { role: "system", content: char.desc }];
      const loreOn = (sc.lore?.(turn) ?? []).map((t) => ({ role: "system", content: t })), list = chat.message.map((m, i) => ({ role: m.role === "user" ? "user" : "assistant", content: sc.rx ? sc.rx(m.data, chat.message.length - 1 - i, m, turn) : m.data, memo: m.chatId }));
      const cut = sc.cut?.(turn, chat) ?? 0; if (sc.mid?.(turn)) list.splice(4, 0, { role: "system", content: sc.mid(turn) }); let req = [...sys, ...loreOn, ...(cut ? [] : [{ role: "assistant", content: char.firstMessage }]), ...list.slice(cut), ...(sc.post?.(turn) ?? [])];
      let out = await api.rep(req, "model"); if (sc.other) out = sc.other(out, turn); out = await inj.finalRequest(out, "model"); if (sc.after) out = sc.after(out, turn);
      const tok = 30000, broke = turn === sc.at || (sc.every && turn >= sc.at);
      logs.unshift(sc.router ? { url: "https://openrouter.ai/api/v1/chat/completions", timestamp: now, success: true, status: 200, body: JSON.stringify({ model: "google/gemini-4-pro", messages: out.map((m) => ({ role: m.role, content: m.content })), temperature: 1 }), response: JSON.stringify({ model: "google/gemini-4-pro", provider: "Google", usage: { prompt_tokens: tok, completion_tokens: 500, prompt_tokens_details: { cached_tokens: broke ? 0 : 28000 } } }) } : { url: "https://aiplatform.googleapis.com/v1/models/gemini-4-pro:streamGenerateContent", timestamp: now, success: true, status: 200, body: JSON.stringify({ contents: out.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })), generationConfig: sc.cfg?.(turn) ?? { temperature: 1 } }), response: JSON.stringify({ usageMetadata: { promptTokenCount: tok, candidatesTokenCount: 500, ...(broke ? {} : { cachedContentTokenCount: 28000 }) }, modelVersion: "gemini-4-pro" }) }); sc.log?.(logs, turn, now); logs.length = Math.min(logs.length, 20);
      if (sc.hook) { logs.length = 0; noteUsage({ requestId: "r" + turn + now, step: 1, attempt: 0, ok: true, mode: "model", model: "gemini-4-pro", sender: "provider-manager", startedAt: now, endedAt: now + 900, input: tok, cached: broke ? 0 : 28000, out: 500 }); }   // 12-25 프로바이더 플러그인 경로: 요청 기록에 안 남고 사용량만 온다
      now += 1000; const reply = `응답 ${turn}: ` + para("응답", turn); chat.message.push({ role: "char", data: reply, chatId: "a" + turn, ...(sc.max || sc.hook ? { generationInfo: { ...(sc.max ? { maxContext: sc.max } : {}), ...(sc.hook ? { model: "pluginmodel:::[PM] gemini-4-pro (Vertex AI)" } : {}) } } : {}), ...(sc.info ? { promptInfo: sc.info(turn) } : {}) }); await view.onOutput(reply); await new Promise((r) => setTimeout(r, 25)); now += 50e3;
      const rec = view.list().at(-1); if (broke && rec?.n === turn) found.push({ turn, cause: rec.cause ?? null, vd: rec.vd, d: view.detail(rec.id) });
    }
    const rows = globalThis.__duskCacheCauses(), proofs = globalThis.__duskCacheBreaks(0, { proof: true }); await view.stop?.(); await inj.stop?.(); return { found, rows, proofs };
  } finally { Date.now = realNow; }
}
const L = (tag) => para(tag, 1, 5), rxCut = [{ comment: "상태창 지우기", type: "editprocess", in: "<status>[\\s\\S]*?</status>", out: "", flag: "g", ableFlag: true }];
const withStatus = ({ chat }) => { const m = chat.message.at(-2); if (m && m.role !== "user" && !m.data.includes("<status>")) m.data += `\n<status>\n체력 수치는 ${m.chatId} 기준으로 정상이다\n</status>`; }, dropOld = (t, age) => (age > 3 ? t.replace(/\n?<status>[\s\S]*?<\/status>/g, "") : t);
const base = { turns: 10, at: 8 };
// want: 맞는 원인(여럿이면 어느 것이든)
export const CASES = {
  "봇 로어북 켜짐": { ...base, fitOff: true, botLore: [{ key: "항구", comment: "항구", content: L("항구 설정") }], lore: (t) => (t >= 8 ? [L("항구 설정")] : []), want: "lorebot.on" },
  "봇 로어북 꺼짐": { ...base, fitOff: true, botLore: [{ key: "항구", comment: "항구", content: L("항구 설정") }], lore: (t) => (t < 8 ? [L("항구 설정")] : []), want: "lorebot.off" },
  "채팅 로어북 켜짐": { ...base, fitOff: true, chatLore: [{ key: "등대", content: L("등대 설정") }], lore: (t) => (t >= 8 ? [L("등대 설정")] : []), want: "lorechat.on" },
  "모듈 로어북 켜짐": { ...base, fitOff: true, mods: [{ id: "m1", name: "모듈1", lorebook: [{ key: "숲", content: L("숲 설정") }] }], lore: (t) => (t >= 8 ? [L("숲 설정")] : []), want: "loremod.on" },
  "모듈 로어북 값이 매 턴 바뀜": { ...base, every: true, fitOff: true, mods: [{ id: "m1", name: "모듈1", lorebook: [{ key: "", content: "지금 항구의 바람 세기는 {{getvar::wind}}이고 파도는 잔잔하다\n" + L("숲 설정") }] }], lore: (t) => [`지금 항구의 바람 세기는 ${t}이고 파도는 잔잔하다\n` + L("숲 설정")], want: "loremod.edit" },
  "봇 정규식": { ...base, every: true, fitOff: true, botRx: rxCut, before: withStatus, rx: dropOld, want: "rxbot.*" },
  "모듈 정규식": { ...base, every: true, fitOff: true, mods: [{ id: "m1", name: "모듈1", regex: rxCut }], before: withStatus, rx: dropOld, want: "rxmod.*" },
  "프리셋 정규식": { ...base, every: true, fitOff: true, before: withStatus, rx: dropOld, want: "rxpreset.*" },
  "프리셋 글이 매 턴 바뀜": { ...base, every: true, fitOff: true, preset: (t) => `현재 시각은 ${t}시 ${t * 7}분이고 날씨는 맑다\n` + para("프리셋", 1, 60), want: "preset.edit" },
  "프리셋 글이 바뀜(앞 턴 단계 기록 없음)": { ...base, fitOff: true, noStageAt: 7, preset: (t) => para("프리셋", 1, 60) + `\n${t >= 8 ? 900 : 800} words per response.`, want: "preset.*" },
  "프리셋 토글 켜짐": { ...base, fitOff: true, preset: (t) => para("프리셋", 1, 60) + (t >= 8 ? "\n" + para("추가 규칙", 1, 10) : ""), want: "preset.on" },
  "대화 뒤 프리셋 지침": { ...base, every: true, fitOff: true, post: () => [{ role: "user", content: para("출력 규칙", 1, 30) }], want: "preset.move" },
  // 12-16: 분석이 밀려도 리스가 이미 자르고 있으면 Dusk가 대신 한꺼번에 자른다 → 첫 자름 턴만 깨지고 그 뒤로는 이어진다(every 없음)
  "리스가 매 턴 자름(분석 밀림)": { turns: 16, at: 13, lag: 40, cut: (t) => (t >= 12 ? (t - 11) * 2 : 0), want: "cut.off", a: "late" },
  "리스가 매 턴 자름(자르기 끔)": { turns: 16, at: 13, every: true, trimOld: false, cut: (t) => (t >= 12 ? (t - 11) * 2 : 0), want: "cut.off", t: "off" },
  "지난 대화 고침": { ...base, fitOff: true, before: ({ turn, chat }) => { if (turn === 8) chat.message[3].data = "고친 글: " + para("고침", 9); }, want: "chat.edit" },
  "지난 대화 지움": { ...base, fitOff: true, before: ({ turn, chat }) => { if (turn === 8) chat.message.splice(3, 2); }, want: "chat.off" },
  "봇 설명 바뀜": { ...base, fitOff: true, before: ({ turn, char }) => { if (turn === 8) char.desc = "새로 고친 설명이다. 미나는 이제 등대지기다\n" + char.desc; }, want: "card.*" },
  "다른 플러그인이 중간에 넣음": { ...base, every: true, other: (l, t) => [{ role: "user", content: `번역 도구 상태 값은 ${t * 31}이다\n` + L("번역 지침") }, ...l], fitOff: true, want: "plug.*" },
  "다른 플러그인이 마지막에 넣음": { ...base, every: true, after: (l, t) => [{ role: "user", content: `프록시 안내 번호는 ${t * 31}이다` }, ...l], want: "plug.*" },
  "Dusk 기억 블록이 매 턴 밀림(맞춤 끔)": { ...base, mem: 80, fitOff: true, want: "dusk.*" },
  "봇 정규식(켜진 프리셋 정규식도 있음)": { ...base, every: true, fitOff: true, botRx: [{ comment: "무관", type: "editprocess", in: "없는글자열", out: "" }, ...rxCut], before: withStatus, rx: dropOld, want: "rxbot.*" },
  "표시용 정규식은 범인이 아님": { ...base, every: true, fitOff: true, botRx: [{ ...rxCut[0], type: "editdisplay" }], before: withStatus, rx: dropOld, want: "rxpreset.*" },
  "로어북이 대화 중간에 켜짐": { ...base, fitOff: true, botLore: [{ key: "항구", comment: "항구", content: L("항구 설정") }], mid: (t) => (t >= 8 ? L("항구 설정") : ""), want: "lorebot.on" },
  "로어북과 대화가 같이 늘어남(끝 로어북 꺼짐)": { ...base, fitOff: true, botLore: [{ key: "시장", content: para("시장 설정", 1, 60) }], post: (t) => (t < 8 ? [{ role: "system", content: para("시장 설정", 1, 60) }] : []), want: "lorebot.off" },
  "하이파 요약 바뀜": { ...base, every: true, fitOff: true, lore: (t) => [`<Past Events Summary>\n요약 ${t}: 둘은 ${t}번째 항구에 닿았다\n</Past Events Summary>`], want: "hypa.edit" },
  "{{user}} 든 로어북 켜짐": { ...base, fitOff: true, botLore: [{ key: "a", content: "{{user}}는 항구의 관리인으로 일한다\n" + L("관리인") }], lore: (t) => (t >= 8 ? ["유리아는 항구의 관리인으로 일한다\n" + L("관리인")] : []), want: "lorebot.on" },
  "원문에 무작위 값": { ...base, every: true, fitOff: true, before: ({ turn, chat }) => { if (turn === 3) chat.message[1].data += "\n오늘의 운세 숫자는 {{random::1::2::3}} 이다"; }, rx: (t) => t.replace(/\{\{random[^}]*\}\}/, () => String(1000 + (globalThis.__n = (globalThis.__n ?? 0) + 1))), want: "unk.*" },
  "OpenRouter: 뒤쪽 로어북 켜짐": { ...base, router: true, fitOff: true, botLore: [{ key: "항구", comment: "항구", content: L("항구 설정") }], post: (t) => (t >= 8 ? [{ role: "system", content: L("항구 설정") }] : []), want: "lorebot.on" },
  "온도 바뀜": { ...base, cfg: (t) => ({ temperature: t >= 8 ? 0.7 : 1 }), want: "cfg.temp" },
  "생각 설정 바뀜": { ...base, cfg: (t) => ({ temperature: 1, thinkingConfig: { thinkingBudget: t >= 8 ? 1000 : 2000 } }), want: "cfg.think" },
  "글이 같은데 안 됨(서버)": { ...base, want: "server.none" },
};
export const ok = (sc, f) => { const k = f.cause ? `${f.cause.o}.${f.cause.h}` : "", [o, h] = sc.want.split("."); return k.split(".")[0] === o && (h === "*" || k.split(".")[1] === h) && (!sc.a || f.cause.a === sc.a) && (!sc.t || f.cause.t === sc.t); };
if (import.meta.url === `file://${process.argv[1]}`) {
  let hit = 0, all = 0; const L0 = console.log;
  for (const [name, sc] of Object.entries(CASES)) { console.log = () => {}; let r; try { r = await runCase(sc); } finally { console.log = L0; } const g = r.found.filter((f) => ok(sc, f)).length; hit += g; all += r.found.length;
    L0(`${g === r.found.length && g ? "○" : "✕"} ${name}: ${g}/${r.found.length}  바랐던 ${sc.want}  나온 ${[...new Set(r.found.map((f) => (f.cause ? `${f.cause.o}.${f.cause.h}.${f.cause.r}.${f.cause.p}.${f.cause.a}.${f.cause.t}` : `없음(${f.vd})`)))].join(" , ")}`);
    if (process.env.SHOW && g !== r.found.length) L0(JSON.stringify(r.found.find((f) => !ok(sc, f))?.d?.brk?.line, null, 1)?.slice(0, 1200)); }
  L0(`맞음 ${hit}/${all}턴`); process.exit(0);
}
