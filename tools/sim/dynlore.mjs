// 동적 로어북 봇 모의실험(12-13): 진짜 봇 카드의 로어북을 리스 규칙(최근 5개 말에서 키 찾기, 순서값 큰 것부터, 대화보다 앞)으로 켜고 끄며 여러 턴 돌려
// 직전 요청이 이번 요청 앞부분으로 얼마나 남는지 잰다. 실행: node tools/sim/dynlore.mjs <module.json> [턴]   (봇 글은 저장소에 넣지 않는다)
import fs from "node:fs";
import { createMemoryStore } from "../../src/data/memorystore.js";
import { createMemoryInjector } from "../../src/data/memoryinject.js";
import { viaParts } from "./readparts.mjs";
const estTok = (t) => { let n = 0; for (const c of String(t)) n += c.charCodeAt(0) > 0x2e80 ? 1 : 0.28; return Math.round(n); };
const rng = (s) => () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
// {{#if {{equal::{{getvar::X}}::v}}}} … {{/if}} 와 변수·이름만 푼다
export function cbs(t, vars) { let s = String(t).replace(/^@@.*\n?/gm, "").replace(/\{\{getvar:{1,2}([^{}:]+)\}\}/g, (_, k) => vars[k] ?? "null").replace(/\{\{user\}\}/g, "유리아").replace(/\{\{equal::([^{}]*?)::([^{}]*?)\}\}/g, (_, a, b) => (a === b ? "1" : "0"));
  for (let p = ""; p !== s;) { p = s; s = s.replace(/\{\{#if ([^{}]*)\}\}((?:(?!\{\{#if)[\s\S])*?)\{\{\/if\}\}/g, (_, c, b) => (c.trim() === "1" ? b : "")); } return s.trim(); }
export async function run({ lore, vars, turns = 40, merged = false, fit = true, model = "gemini-4-pro", hoist = false, churn = 0.5, inject = {}, presetLen = 6000, seed = 7, plain = false, edit = null, reloadAt = 0, play = null }) {
  const R = rng(seed), kv = new Map(fit ? [] : [["dusk-cache-fit", "off"]]), logs = [], realNow = Date.now; let now = 1.8e12; Date.now = () => now; const L0 = console.log; console.log = () => {};
  try {
    const real = lore.filter((l) => l.content?.trim() && l.mode !== "folder" && !String(l.key).includes("folder") && (l.alwaysActive || String(l.key).trim()));
    const npcs = real.filter((l) => !l.alwaysActive && l.insertorder === 500 && l.content.length > 2000), chat = { id: "t", message: [], localLore: [] }, char = { chaId: "c", name: "봇", globalLore: structuredClone(lore), customscript: [], chats: [chat] };
    const api = { getDatabase: async () => ({ username: "유리아", personas: [{ name: "유리아" }], plugins: [], modules: [], enabledModules: [] }), requestPluginPermission: async () => true, getFetchLogs: async () => logs.slice(), pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { kv.set(k, v); }, removeItem: async (k) => { kv.delete(k); } },
      getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => char, getChatFromIndex: async () => chat, addRisuReplacer: async (n, f) => { api.rep = f; } };
    let store = createMemoryStore(api), inj = createMemoryInjector(api, { store }); if (!plain) { await inj.start(); inj.setFinal(true); await store.updateIndex((i) => { Object.assign(i.settings.inject, { trimOld: true, trimLimit: 200000, appendCache: true, ...inject }); }); }
    if (!fit) inj.gemTail.setFit(false); let append = null; inj.gemTail.setOnSent((x) => { append = x.append; });
    let cast = [npcs[3], npcs[4]], prev = null; const rows = [], names = (n) => String(n.key).split(",").map((x) => x.trim()).find((x) => /[가-힣]{2}/.test(x)) ?? String(n.key).split(",")[0];
    const preset = "PRESET\n" + Array.from({ length: Math.round(presetLen / 30) }, (_, k) => `작성 규칙 ${k}: 장면을 자연스럽게 잇고 인물을 살린다.`).join("\n");
    run.lost = []; run.order = [];
    for (let turn = 1; turn <= turns; turn++) {
      if (reloadAt === turn) { await new Promise((r) => setTimeout(r, 1000)); await inj.stop?.(); store = createMemoryStore(api); inj = createMemoryInjector(api, { store }); await inj.start(); inj.setFinal(true); inj.gemTail.setOnSent((x) => { append = x.append; }); }
      if (play) { const p = play[turn - 1]; if (!p) break; chat.message = structuredClone(p.msgs); chat.localLore = structuredClone(p.lore ?? []); }   // 봇 Lua를 실제로 돌려 기록한 채팅(원문이 턴마다 바뀐다)
      else chat.message.push({ role: "user", data: `나는 ${names(cast[0])}에게 다가가 ${turn}번째 이야기를 꺼낸다.`, chatId: "u" + turn });
      const scan = chat.message.slice(-5).map((m) => m.data).join("\n").toLowerCase();
      const on = [...real, ...chat.localLore.filter((l) => l.content?.trim())].filter((l) => l.alwaysActive || String(l.key).split(",").map((k) => k.trim().toLowerCase()).filter(Boolean).some((k) => scan.includes(k))).sort((a, b) => b.insertorder - a.insertorder);
      const main = [], post = []; for (const l of on) { const t = cbs(l.content, vars); if (!t) continue; (/^@@depth 0/m.test(l.content) ? post : main).push({ role: "system", content: t }); }
      const keyed = on.filter((l) => !l.alwaysActive);
      let front = [{ role: "system", content: preset }, { role: "system", content: "봇 설명 " + "설정 문장이 이어진다. ".repeat(120) }, ...main];
      let cells = chat.message.map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.data, memo: m.chatId })), tail = post;
      if (edit) { const e = { turn, front, cells, post, char, chat, R }; edit(e); front = e.front; cells = e.cells; tail = e.post; }   // 다른 원인 하나씩 넣기(tools/sim/other-causes.mjs)
      if (merged) { const z = []; for (const m of front) { const l = z.at(-1); if (l && l.role === "system" && m.role === "system" && l.memo === m.memo) l.content += "\n\n" + m.content; else z.push({ ...m }); } front = z; }
      const req = [...front, ...cells, ...(merged && tail.every((m) => m.role === "system") ? [{ role: "system", content: tail.map((m) => m.content).join("\n\n") }] : tail)];
      await store.updateFolder("c", "t", (f) => { f.cursor = { at: Math.max(-1, chat.message.length - 2) }; f.people ??= {}; f.people["미나"] = { name: "미나", ctx: "always", records: [{ id: "r", at: 0, kind: "A", text: "미나는 바다를 좋아한다", imp: 3 }] }; f.scenes = Array.from({ length: Math.floor(chat.message.length / 4) }, (_, k) => ({ id: "s" + k, at: k * 4 + 3, sum: `장면 ${k} 요약`, facts: [], who: ["미나"] })); });
      let out = plain ? req : await inj.finalRequest(await api.rep(req, "model"), "model");
      // 글 보존: 리스가 보낸 줄이 모두 남았는지, 대화 말 순서가 그대로인지
      const norm = (t) => t.replace(/\s+/g, ""), all0 = new Set(out.flatMap((m) => String(m.content).split("\n")).map(norm)), part = viaParts(out.map((m) => String(m.content))), miss = req.flatMap((m) => m.content.split("\n")).filter((l) => norm(l) && !all0.has(norm(l)) && !/^\[Dusk/.test(norm(l)) && !part(l)).map(norm);   // 바뀐 문장만 보낸 줄은 풀어서 확인한다(신고 #366)
      const ids = (l) => l.filter((m) => m.memo && !/Memory$/.test(m.memo)).map((m) => m.memo).join(); if (miss.length) (run.lost ??= []).push([turn, miss[0].slice(0, 60), miss.length]); if (ids(req) !== ids(out)) (run.order ??= []).push(turn);
      const sysJ = (l) => hoist ? [...l.filter((m) => m.role === "system"), ...l.filter((m) => m.role !== "system")] : l;
      const v = sysJ(out).map((m) => `${m.role === "assistant" ? "model" : m.role}:${m.content}`).join("\n§\n"), all = estTok(v), base = estTok(req.map((m) => m.content).join("\n"));
      if (prev != null) { let k = 0; while (k < prev.length && k < v.length && prev[k] === v[k]) k++; const tail = estTok(prev.slice(k)), head = estTok(v.slice(0, k)), g4 = /gemini-4/.test(model), hit = g4 ? (tail <= 2050 ? head : 0) : head; rows.push({ turn, all, base, hit, pct: Math.round(hit / all * 100), tail, keyed: keyed.length, ch: keyed.reduce((n, l) => n + l.content.length, 0), reset: append?.reset ? append.why : "", at: v.slice(k, k + 50).replace(/\n/g, "⏎") }); }
      prev = v;
      logs.unshift({ url: `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent`, body: JSON.stringify({ contents: out.map((m) => ({ role: m.role, parts: [{ text: m.content }] })) }), response: JSON.stringify({ usageMetadata: { promptTokenCount: all, cachedContentTokenCount: rows.at(-1)?.hit ?? 0 } }), status: 200, timestamp: now + 5 }); logs.splice(20);
      if (R() < churn) { const nx = npcs[Math.floor(R() * npcs.length)]; cast = [...cast.slice(cast.length > 2 ? 1 : 0), nx]; }
      if (play) { const a = play[turn]?.msgs.findLast((m) => m.role === "char"); if (a) chat.message.push({ ...structuredClone(a), generationInfo: { model } }); now += 60e3; await new Promise((r) => setTimeout(r, 2)); continue; }
      chat.message.push({ role: "char", chatId: "a" + turn, data: Array.from({ length: 22 }, (_, k) => `${turn}장 ${k}번째 문장. ${names(cast[k % cast.length])}은 창밖을 보며 ${k * 7 + turn}번째 생각을 이어 갔다.`).join("\n") + `\n📚Lorebook|${cast.map(names).join(", ")}📚`, generationInfo: { model } }); now += 60e3;
      await new Promise((r) => setTimeout(r, 2));
    }
    await inj.stop?.(); return rows;
  } finally { Date.now = realNow; console.log = L0; }
}
export const sum = (rows) => { const r = rows.slice(2), S = (f) => r.reduce((n, x) => n + f(x), 0); return { 깨진턴: `${r.filter((x) => x.pct < 30).length}/${r.length}`, 적중률: Math.round(S((x) => x.hit) / S((x) => x.all) * 100) + "%", 평균입력: Math.round(S((x) => x.all) / r.length), 원래입력: Math.round(S((x) => x.base) / r.length), 정가환산: Math.round(S((x) => x.all - x.hit * 0.9) / r.length), 새로시작: r.filter((x) => x.reset).length, 켜진키워드: `${(S((x) => x.keyed) / r.length).toFixed(1)}개 ${Math.round(S((x) => x.ch) / r.length)}자` }; };
if (import.meta.url === `file://${process.argv[1]}`) {
  const d = JSON.parse(fs.readFileSync(process.argv[2])), vars = Object.fromEntries(String(d.vars ?? "").split("\n").map((l) => l.split("=")).filter((x) => x.length > 1)), turns = +(process.argv[3] ?? 40);
  for (const model of ["gemini-4-pro", "gemini-3-pro-preview"]) for (const merged of [false, true]) for (const mode of ["Dusk 없음", "맞춤 끔", "맞춤 켬"]) {
    const rows = await run({ lore: d.lorebook, vars, turns, merged, model, plain: mode === "Dusk 없음", fit: mode === "맞춤 켬" }); console.log(model, merged ? "합쳐 보냄" : "따로 보냄", mode, JSON.stringify(sum(rows)));
    if (process.env.SHOW && mode === "맞춤 켬") for (const r of rows) console.log("  ", r.turn, r.pct + "%", "입력", r.all, "(원래", r.base + ")", "남은끝", r.tail, "키워드", r.keyed, r.reset, "|", r.at);
  }
  process.exit(0);
}
