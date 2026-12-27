// 캐시 파이프라인 시뮬(12-10): 장기기억 훅 전체(기억 블록·30% 자르기·줄거리·캐시 맞춤·맨 뒤 훅)를 실제 코드로 여러 턴 돌려
// 직전에 보낸 요청이 이번 요청 앞부분으로 얼마나 남는지(prefix of prev) 본다. 시나리오마다 '깨짐'(앞 턴보다 크게 떨어짐)을 찾는다.
// 사용: node tools/sim/cache-pipeline.mjs [시나리오 이름…]   (없으면 전부)
import { viaParts } from "./readparts.mjs";
import { createMemoryInjector } from "../../src/data/memoryinject.js";
import { createMemoryStore } from "../../src/data/memorystore.js";
import { replaceWikiMarker } from "../../src/engine/pot/wiki-retrieval.js";
import { insertTime } from "../../src/engine/storytime.js";
import { insertOutLen } from "../../src/engine/outlen.js";
import { headKey } from "../../src/engine/volatile.js";

// 12-23 실제 본문 모양: 맨 앞 system은 systemInstruction, 나머지 system은 user. hoist면 중간 system도 모두 systemInstruction으로(허브 #3543)
export const geminiBodyOf = (list, hoist = false) => { const n = list.findIndex((m) => m?.role !== "system"), lead = n < 0 ? list : list.slice(0, n), rest = n < 0 ? [] : list.slice(n), P = (m) => (Array.isArray(m.content) ? m.content : [{ text: m.content }]);
  const sys = hoist ? list.filter((m) => m.role === "system") : lead; return JSON.stringify({ ...(sys.length ? { systemInstruction: { parts: sys.flatMap(P) } } : {}), contents: rest.filter((m) => !hoist || m.role !== "system").map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: P(m) })), generationConfig: {} }); };
// Gemini 본문으로 바꿀 때 마지막 칸 역할: 맨 앞 system은 systemInstruction, 나머지 system은 user(리스·컵케이크), hoist면 system 전부 빠짐. 빈 글은 건너뜀
export const endsModel = (list, hoist = false) => { let lead = true; const rs = [];
  for (const m of list) { if (m?.role === "system" && (lead || hoist)) continue; lead = false; const t = typeof m?.content === "string" ? m.content.trim() : Array.isArray(m?.content) ? "x" : ""; if (!t && !m?.multimodals?.length) continue; rs.push(m.role === "assistant" || m.role === "model" ? "model" : "user"); }
  return rs.at(-1) === "model"; };
const estTok = (t) => { let n = 0; for (const c of String(t)) n += c.charCodeAt(0) > 0x2e80 ? 1 : 0.28; return Math.round(n); };
const long = (i, n = 40) => Array.from({ length: n }, (_, k) => `그녀는 ${i}번째 장면에서 ${k}번 고개를 끄덕였다.`).join(" ");
const modProf = (k) => `### Profile: 모듈 인물 ${k}\n` + Array.from({ length: 120 }, (_, i) => `- 모듈 인물 ${k}의 성격과 무공 설명 줄 ${i}번입니다`).join("\n");   // 12-12 #167: 큰 모듈 로어
export async function run(sc) {
  const kv = new Map(), logs = []; let now = 1.8e12; const realNow = Date.now; Date.now = () => now;
  const chats = [{ id: "t", message: [] }, { id: "t2", message: [] }]; let cur = 0, chat = chats[0]; for (let k = 0; k < (sc.old ?? 0); k++) chat.message.push({ role: "user", data: `옛말 ${k}: 번호 ${k}`, chatId: "ou" + k }, { role: "char", data: `옛 응답 ${k}: ${long(1000 + k, sc.replyN)}`, chatId: "oa" + k });
  let sentX = null; const char = { chaId: "c", name: "봇", globalLore: [] };
  const mkApi = () => { const api = { getDatabase: async () => ({ username: "유리아", personas: [{ name: "유리아" }], plugins: [], ...(sc.modLore ? { enabledModules: sc.modLore === "off" ? [] : ["m1"], modules: [{ id: "m1", lorebook: [0, 1, 2].map((k) => ({ key: "인물" + k, content: `{{#if {{? {{getglobalvar::toggle_x}}=1}}}}\n${modProf(k)}\n{{/if}}` })) }] } : {}) }), requestPluginPermission: async () => true, getFetchLogs: async () => logs.slice(),
    pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { kv.set(k, v); }, removeItem: async (k) => { kv.delete(k); } },
    getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => cur, getCharacterFromIndex: async () => char, getChatFromIndex: async (ci, ti) => chats[ti] ?? chat,
    addRisuReplacer: async (n, f) => { api.rep = f; } }; return api; };
  if (sc.seedVolPreset) kv.set("dusk-cache-volatile", JSON.stringify({ c: [headKey("PRESET 시스템 프롬프트 " + "규칙 ".repeat(400))] }));
  let hang = false; const slow = sc.slow ? { composeWait: 40, storyNow: () => (hang ? new Promise(() => {}) : null) } : {};   // 12-13 ev.slow: 그 턴은 기억 블록 만들기가 시간 초과
  let api = mkApi(), store = createMemoryStore(api), inj = createMemoryInjector(api, { store, ...slow }); await inj.start(); inj.setFinal(true); if (sc.fitOff) inj.gemTail.setFit(false);
  const stuck = [], hook = () => inj.gemTail.setOnSent((x) => { sentX = x; if (x.append?.postStuck) stuck.push(x.n); if (x.append) stuck.offWhy = !x.append.on && x.append.why ? x.append.why : undefined; }); hook();
  await store.updateIndex((i) => { Object.assign(i.settings.inject, { trimOld: !sc.trimOff, trimLimit: sc.limit ?? 120000, geminiPdf: !!sc.pdf, appendCache: sc.append !== false, liftPost: sc.liftPost === true || (process.env.LP === "1" && sc.liftPost !== false), ...(process.env.AF === "1" || sc.autoFit ? { autoFit: true } : {}), fixedFront: sc.fixedFront !== false, ...(sc.inject ?? {}), ...(sc.injPos ? { position: sc.injPos } : {}) }); });
  // 12-26 유미 '생각 서명 복원'(sc.signs = 되살리는 최근 개수, 0은 무제한): 답 끝의 표식을 유미가 서명으로 바꿔 보내고, 한도를 넘은 오래된 것은 표식만 지운다
  const SG = /\n\n<!-- pm:think:v1:s:(\w+) -->/g, yumi = (list) => { if (sc.signs == null) return list; const all = list.flatMap((m) => (m.role === "assistant" && typeof m.content === "string" ? [...m.content.matchAll(SG)].map((x) => x[1]) : [])), keep = new Set(sc.signs ? all.slice(-sc.signs) : all); return list.map((m) => (m.role === "assistant" && typeof m.content === "string" ? { ...m, content: m.content.replace(SG, (_, id) => (keep.has(id) ? `[서명 ${id} ${"s".repeat(600)}]` : "")) } : m)); };
  const view = (list0) => { const list = yumi(list0), L = list.map((m) => `${m.role}:${typeof m.content === "string" ? m.content : JSON.stringify(m.content)}${m.multimodals?.length ? JSON.stringify(m.multimodals) : ""}`); if (!sc.hoist) return L.join("\n§\n"); return "SYS:" + list.filter((m) => m.role === "system").map((m) => m.content).join("\n") + "\n§\n" + L.filter((x) => !x.startsWith("system:")).join("\n§\n"); };
  const prevs = [null, null], prevPcts = [null, null]; let prev = null, prevPct = null; const rows = [];
  for (let turn = 1; turn <= (sc.turns ?? 16); turn++) {
    const ev = sc.at?.[turn] ?? {};
    if (sc.alt) { prevs[cur] = prev; prevPcts[cur] = prevPct; cur = turn % 2; chat = chats[cur]; prev = prevs[cur]; prevPct = prevPcts[cur]; }
    if (ev.reload) { await new Promise((r) => setTimeout(r, 1000));   // 저장(0.6~0.8초 뒤)이 끝난 뒤 새로고침
      api = mkApi(); store = createMemoryStore(api); inj = createMemoryInjector(api, { store, ...slow }); await inj.start(); inj.setFinal(true); sentX = null; hook(); }
    if (ev.newChat) { cur = 1; chat = chats[1]; prev = null; prevPct = null; await new Promise((r) => setTimeout(r, 700)); }   // 12-12 새 채팅으로 옮김(저장 지문 시험)
    hang = !!ev.slow;
    if (ev.gapMin) now += ev.gapMin * 60e3;
    if (sc.rewrite) sc.rewrite(chat.message, turn);   // 12-26 #347: 모듈이 저장된 옛 답변을 고쳐 쓰는 채팅
    if (ev.editOld != null) chat.message[ev.editOld] = { ...chat.message[ev.editOld], data: chat.message[ev.editOld].data + " (고침)" };
    if (ev.deleteLast) chat.message.splice(-2, 2);
    if (ev.deleteMany) chat.message.splice(-ev.deleteMany, ev.deleteMany);
    if (ev.injectOff != null) await store.updateIndex((i) => { i.settings.inject.on = !ev.injectOff; });
    if (ev.trimLastAi) { const a = ev.trimLastAi === 2 ? chat.message.findLastIndex((m, i, l) => m.role !== "user" && i < l.findLastIndex((x) => x.role !== "user")) : chat.message.findLastIndex((m) => m.role !== "user"); chat.message[a] = { ...chat.message[a], data: chat.message[a].data.replace(/ 그녀는 \d+번째 장면에서 5번 고개를 끄덕였다\./, "") }; }
    if (ev.swipe) { const a = chat.message.findLastIndex((m) => m.role !== "user"); chat.message[a] = { ...chat.message[a], data: `다른 응답 ${turn}: ` + long(turn + 100) }; }
    if (ev.deleteMid != null) chat.message.splice(ev.deleteMid, 2);
    if (ev.reroll && chat.message.at(-1)?.role === "char") chat.message.pop();   // 12-25 다시 생성: 리스는 마지막 답을 지우고 다시 보낸다(regen은 답이 남은 채 보내는 옛 흉내)
    if (ev.editLastUser) { const u = chat.message.findLastIndex((m) => m.role === "user"); chat.message[u] = { ...chat.message[u], data: chat.message[u].data + " 그리고 웃는다" }; }
    // 12-25 어쩔 수 없는 자리: 직전 요청에 있던 말을 고치거나 지웠으면 그 말부터는 이어질 수 없다
    let must = Infinity; if (prev && rows.chatWas) { const now2 = new Map(chat.message.map((m) => [m.chatId, m.data])); for (const [id, was] of rows.chatWas) { const d = now2.get(id); if (d === was || (typeof d === "string" && d.startsWith(was) && rows.chatLast === id && !/^내 말/.test(was))) continue; let i = prev.indexOf(was.slice(0, 90)); if (i < 0) i = prev.indexOf(was.slice(0, 13)); if (i >= 0) must = Math.min(must, i); } }
    const NL = sc.trailNL ? "\n" : "";
    const userText = ev.same ? "계속" : `내 말 ${turn}: 그녀에게 다가가 오늘 있었던 일을 묻는다. 번호 ${turn}`;
    if (!ev.regen && !ev.cont && !ev.reroll) chat.message.push({ role: "user", data: userText, chatId: "u" + turn });
    // 기록이 따라잡음(정리 위치): 직전 응답까지
    await store.updateFolder("c", chat.id, (f) => { f.cursor = { at: Math.max(-1, chat.message.length - 2 - (sc.lag ?? 0)) };
      f.people ??= {}; f.people["미나"] = { name: "미나", ctx: "always", records: Array.from({ length: sc.churn ? 40 : Math.min(turn, 12) }, (_, k) => ({ id: "r" + k, at: k * 2, kind: "A", text: `미나 기록 ${k} ${sc.memBig ? `턴 ${turn} ` + "실제 크기의 기억 글 ".repeat(sc.memBig) : ""}${ev.memChange && k === 0 ? "고침" : ""}${sc.churn ? ` 상태 ${sc.heavy ? turn : 0}-${k} ` + "세부 ".repeat(30) : ""}`, imp: 3 })) };
      f.scenes = Array.from({ length: Math.floor(chat.message.length / 4) }, (_, k) => ({ id: "s" + k, at: k * 4 + 3, sum: `장면 ${k} 요약${ev.sceneEdit && k === 0 ? " 고침" : ""}`, facts: [], who: ["미나"] })); });
    if (sc.folder) await store.updateFolder("c", chat.id, (f) => sc.folder(f, turn));   // 다른 시뮬이 기억 폴더를 채움(arc-cache.mjs)
    // 리스가 만드는 요청: 프리셋 system + (로어북) + 대화(memo) + 끝 지침
    let req = [{ role: "system", content: "PRESET 시스템 프롬프트 " + "규칙 ".repeat(sc.presetRep ?? 400) + "\n" }];
    if (sc.bigToggle && turn >= sc.bigToggle) req.push({ role: "system", content: "토글 켠 프리셋 모듈 " + "추가 규칙 ".repeat(400) });
    if (sc.frontVar) req.push({ role: "system", content: `현재 시각: ${turn}시 ${turn * 7 % 60}분 · 날씨 정보 ` + "묘사 ".repeat(40) });
    if (sc.group) req.push({ role: "system", content: (turn % 2 ? "캐릭터 미나 설명: " : "캐릭터 하루 설명: ") + "외모와 성격 ".repeat(300) });
    if (sc.hypaV3) { const sums = Array.from({ length: 12 }, (_, k) => ({ text: `하이파 요약 ${k}: 지난 일 ` + "내용 ".repeat(30) })); const sim = [(turn * 3) % 12, (turn * 5 + 1) % 12], rnd = [(turn * 7 + 2) % 12];
      chat.hypaV3Data = { summaries: sums, metrics: { lastImportantSummaries: [0], lastRecentSummaries: [11], lastSimilarSummaries: sim, lastRandomSummaries: rnd } };
      const pick = [...new Set([0, 11, ...sim, ...rnd])].sort((a, b) => a - b); req.push({ role: "system", content: "<Past Events Summary>" + pick.map((i) => sums[i].text).join("\n\n") + "</Past Events Summary>" }); }
    if (sc.hypa) req.push({ role: "system", content: "<Past Events Summary>\n" + Array.from({ length: 1 + Math.floor(turn / 5) }, (_, k) => `요약 ${k}: 지난 일들 ` + "내용 ".repeat(40)).join("\n") + "\n</Past Events Summary>" });
    if (sc.modLore) for (const k of [0, 1, 2]) if (turn >= 4 * (k + 1)) req.push({ role: "system", content: modProf(k) });
    if (sc.frontLore && turn % 4 === 0) req.push({ role: "system", content: "키로 켜진 로어북: 미나의 과거 " + "설정 ".repeat(100) });
    // 12-12 risuMaxTok: 리스가 최대 컨텍스트(토큰)로 옛 대화를 자르는 것 흉내(프리셋 + 끝 지침 몫 sc.risuReserve를 빼고 최근 대화부터 채움) — 신고 #158(43,254)
    const risuTok = (l) => { if (!sc.risuMaxTok) return 0; let room = sc.risuMaxTok - estTok(req.map((m) => m.content).join("\n")) - (sc.risuReserve ?? 4000), i = l.length; while (i > 0 && room - estTok(l[i - 1].data) >= 0) { room -= estTok(l[i - 1].data); i--; } return i; };
    const msgs = sc.riskuCut ? chat.message.slice(Math.max(0, chat.message.length - sc.riskuCut)) : sc.risuMaxTok ? chat.message.slice(risuTok(chat.message)) : chat.message;
    const lastAi = msgs.findLastIndex((m) => m.role !== "user");
    if (sc.somak) { const cm = msgs.map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.data, memo: m.chatId })), last = cm.pop(), U = (content) => ({ role: "user", content });   // 12-12 #162: 소악마 v17 칸 순서(내용은 가짜). 프리필 뒤 큰 지침, 닫는 태그 + 지침, Others Info 안 로어북
      req.push(U("<Past conversations>"), ...cm, U("</Past conversations>"), U("<Others Info>"), { role: "system", content: "페르소나 " + "설정 ".repeat(150) }, { role: "system", content: "로어북 " + "세계 설정 ".repeat(700) + (sc.somak.lore ? ` 상태 ${turn}` : "") },
        U("</Others Info>\n\n**Note:** " + "참고 규칙 ".repeat(120)), U("<Current Input>"), last, U("</Current Input>\n\n" + (sc.somak.date ? `<!-- [Date: 2026-01-01 10:${10 + turn}] -->\n` : "") + "Warning: " + "주의 ".repeat(150)), U("# Feedback\n" + "문체 규칙 ".repeat(500)), U("---\n<toff_and_entity_check>\n# Tags\n" + "작가 태그 ".repeat(200) + "\n</toff_and_entity_check>"),
        { role: "assistant", content: "No harms detected. I will proceed with drafting a response." }, U("system: Now respond to the user input\n" + (sc.somak.vary ? `상태 ${turn * 37 % 100}\n` : "") + "Before writing, check the rules. ".repeat(450))); } else
    if (sc.wrap) { const cm = msgs.map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.data, memo: m.chatId })); const last = cm.pop();
      req.push({ role: "user", content: "<Past conversations>" }, ...cm, { role: "user", content: "</Past conversations>" }, { role: "user", content: "<Current Input>" }, last, { role: "user", content: "</Current Input>" }); } else
    req.push(...msgs.map((m, i) => ({ role: sc.sysChat ? "system" : m.role === "user" ? "user" : "assistant", ...(sc.sysChat ? { content: `${m.role === "user" ? "유리아" : "봇"}: ${m.data}`, memo: m.chatId } : {}), content: sc.sysChat ? `${m.role === "user" ? "유리아" : "봇"}: ${m.data}` : sc.choices && m.role !== "user" ? (i === lastAi ? m.data + "\n<choices>1. 따라간다 2. 거절한다</choices>" : m.data) : m.data, memo: m.chatId })));
    // 신고 #323-1 리스 '시스템으로 채팅 보내기'(systemizeChat): 마지막 말 빼고(sysAll "last"면 그것까지) system·"user: 글"로 바꾸고 표식을 지운다. name이면 '이름 붙이기' 틀까지
    if (sc.sysAll) { const lm = msgs.at(-1)?.chatId; req = req.map((m) => (!m.memo || (m.memo === lm && sc.sysAll !== "last") ? m : { role: "system", content: `${m.role}: ${sc.sysAll === "name" ? `<${m.role === "user" ? "유리아" : "봇"}'s Message>\n${m.content}\n</${m.role === "user" ? "유리아" : "봇"}'s Message>` : m.content}` })); }
    if (sc.sysPart) { const n = req.filter((m) => m.memo).length - sc.sysPart; let k = 0; req = req.map((m) => (!m.memo || k++ >= n ? m : { role: "system", content: `${m.role}: ${m.content}` })); }   // 옛 대화만 system(최근 몇 개는 원래 역할)
    if (sc.depthStatic && !(sc.depthEvery && turn % sc.depthEvery === 0)) { const d = sc.depthStatic; req.splice(Math.max(1, req.length - d), 0, { role: sc.depthRole ?? "system", content: "#Additional Information/Rule for 봇\n" + (sc.depthVar ? `상태 ${turn}: 호감 ${turn * 3} · ` : "") + "고정 규칙 ".repeat(sc.depthSize ?? 150) }); }   // 프리셋 깊이 고정 블록(매 턴 같은 글, 끝에서 d번째)
    if (sc.depthLore && turn % 3 === 0) req.splice(req.length - 3, 0, { role: "system", content: "깊이 로어북 " + "내용 ".repeat(60) });
    if (sc.sys164) { const i = req.findLastIndex((m) => m.role === "user"); const sys = [982, 937, 335, 324, 275, 320, 2587, 557, 531, 345, 526, 115, 16, 117].map((n, k) => ({ role: "system", content: `지침${k} ` + "규".repeat(n) })); req.splice(i, 0, { role: "user", content: "</기록>" }, { role: "user", content: "<설정>" }, ...sys); }   // 12-12 #164: 마지막 대화와 내 말 사이 고정 system 지침 14칸(약 8천 토큰, 크기는 신고 진단 값)
    if (sc.postHistory) req.push({ role: "user", content: sc.postHistory(turn) });
    if (sc.edit) req = sc.edit(req, turn) ?? req;   // 12-15 허브 기록에서 본 모양을 그대로(요청을 직접 고침)
    if (sc.postCells) for (let k = 0; k < sc.postCells; k++) req.push({ role: k % 7 === 6 ? "system" : "user", content: sc.postPlain ? `지침 ${k}: ` + "출력 형식 규칙 ".repeat(sc.postRep ?? 120) : `<지침 ${k}>\n` + "출력 형식 규칙 ".repeat(sc.postRep ?? 120) + `\n</지침 ${k}>` });   // 12-12 #161: 대화 뒤 지침 칸 수십 개(약 1.3만 토큰)
    if (sc.bigDepth0) req.push({ role: "user", content: `현재 장면 로어 ${turn} ` + Array.from({ length: 300 }, (_, k) => `항목${k}-${turn}`).join(" ") });
    if (sc.depth0) req.push({ role: "system", content: `깊이0 로어 ${turn % 2 ? "밤" : "낮"} ` + "묘사 ".repeat(80) });
    if (sc.image && turn % 3 === 0) { const u = req.findLastIndex((m) => m.role === "user"); req[u] = { ...req[u], multimodals: [{ type: "image", base64: "data:image/png;base64,AAAA" }] }; }
    if (sc.merge) req = req.reduce((l, m) => { const p = l.at(-1); if (p?.role === "system" && m.role === "system" && !p.memo && !m.memo) l[l.length - 1] = { ...p, content: p.content + "\n\n" + m.content }; else l.push(m); return l; }, []);   // 리스 pushPrompts: gpt·claude·openrouter·reverse_proxy는 이웃한 system 칸을 합친다
    const hooks = async (req) => {
    // 코어 훅(장기기억보다 먼저): 출력량 · 이야기 시간 · 주사위
    if (sc.prefill) req.push({ role: "assistant", content: "<thinking>" });
    if (sc.afterPrefill) req.push({ role: sc.afterPrefillRole ?? "system", content: sc.afterPrefill(turn) });   // 프리필 뒤에 둔 지침(Gemini에선 user로 들어가 user로 끝남)
    if (sc.outlen !== false && !(sc.outlenOff && turn >= sc.outlenOff)) req = insertOutLen(req, { min: 1500, max: 3000 });
    if (sc.time !== false) req = insertTime(req, { date: `2026-01-${10 + (turn >> 2)}`, time: "10:00", place: "학교" });
    // 장기기억 리스너: 위키 → 기억(장기기억 훅 안에서 자르기·줄거리·기억 블록)
    if (sc.wiki !== false && !(sc.wikiGap && turn % sc.wikiGap === 0)) req = replaceWikiMarker(req, sc.wikiText ? sc.wikiText(turn) : `<!-- RISUPOT_WIKI_REFERENCE_START -->\n미나 위키 v${Math.floor(turn / (sc.wikiEvery ?? 3))}\n` + "인물 ".repeat(150), sc.wikiPos ?? "end", "system");
    // 12-25 훅 순서: early = 다른 플러그인이 훅을 새로 달아 맨 뒤 훅이 먼저 불린 턴 · side = 기억 훅과 맨 뒤 훅 사이에 다른 모듈이 메인 모델을 따로 부름 · mark = 다른 플러그인이 끝에 자기 표식 글을 붙임
    if (ev.early || sc.early?.(turn)) { req = await inj.finalRequest(req, "model"); let o = await api.rep(req, "model"); return o; }
    const sideReq = [{ role: "system", content: "번역 지시 " + "규칙 ".repeat(30) }, { role: "user", content: `이 글을 번역해 ${turn}` }];
    let out;
    if (sc.side?.(turn) === "during") { const a = api.rep(req, "model"), b = (async () => inj.finalRequest(await api.rep(sideReq, "model"), "model"))(); out = await a; await b; }
    else out = await api.rep(req, "model");
    if (sc.side?.(turn) === "between") await inj.finalRequest(await api.rep(sideReq, "model"), "model");
    if (sc.mark) out = [...out, { role: "user", content: "[다른 플러그인] 표식 글", memo: "other-plugin" }];
    // 장기기억 뒤·맨 뒤 훅 앞: 주사위·속마음 같은 다른 애드온
    if (sc.dice !== false) { let u = out.length - 1; while (u > 0 && out[u].role !== "user") u--; out = [...out.slice(0, u), { role: "system", content: `[Dusk Dice]\nRolls: ${turn * 37 % 100}` }, ...out.slice(u)]; }
      return inj.finalRequest(out, "model"); };
    if (sc.aux) { const ax = await api.rep([{ role: "system", content: "기억 분석 지시" }, { role: "user", content: "분석해" }], "submodel"); await inj.finalRequest(ax, "submodel"); }
    if (sc.cachePoint) { req[0] = { ...req[0], cachePoint: true }; const la = req.findLastIndex((m) => m.role === "assistant"); if (la >= 0) req[la] = { ...req[la], cachePoint: true }; }   // 리스 프리셋 캐시 지점(Claude)
    const raw = [...req, ...(sc.prefill ? [{ role: "assistant", content: "<thinking>" }] : []), ...(sc.afterPrefill ? [{ role: sc.afterPrefillRole ?? "system", content: sc.afterPrefill(turn) }] : [])];
    let out = await hooks(req); globalThis.__simOut?.(out);
    { const t = globalThis.__duskTrimDiag?.().at(-1); if (t && (t.moved || (t.learned && t.learned !== rows.lastLearned))) (rows.trimEv ??= []).push(`${turn}${t.moved ? "자름" : ""}${t.learned && t.learned !== rows.lastLearned ? `·배움${t.learned}` : ""}`); if (t?.learned) rows.lastLearned = t.learned; rows.blockTok = inj.lastRequest?.()?.manifest?.tokens ?? rows.blockTok; rows.sentTok = estTok(out.map((m) => typeof m.content === "string" ? m.content : "").join("\n")); (rows.sentArr ??= []).push(rows.sentTok); }
    // 12-10 신고 #148: Gemini로 바꿨을 때 끝이 model이면 400. Dusk 없이 보낸 요청(raw)은 user로 끝나는데 Dusk를 거친 요청이 model로 끝나면 기록
    // 12-11 배치 검사: 대화 말 순서가 원래와 같고, 원래 글(Dusk가 넣은 글 빼고)이 빠지지 않았는지
    { const memoSeq = (l) => l.filter((m) => typeof m.memo === "string" && m.memo && m.memo !== "dusk-lore").map((m) => m.memo).join(",");
      const keepCut = typeof sc.limit === "number" || sc.riskuCut || sc.risuMaxTok;   // 30% 자르기·리스 자르기는 옛 대화를 뺀다
      const idx = new Map(chat.message.map((m, i) => [m.chatId, i])), seqOf = (l) => l.filter((m) => idx.has(m.memo)).map((m) => idx.get(m.memo)).filter((x, i, a) => !i || a[i - 1] !== x), om = seqOf(out), rm = seqOf(req);   // 채팅 순서대로 한 번씩, 요청에 있던 말은 모두(자르기는 앞에서부터만)
      if (!sc.pdf && !sc.sysPart && (om.some((x, i) => i && x <= om[i - 1]) || rm.some((x) => !om.includes(x) && !(keepCut && x < (om[0] ?? 0))))) (rows.orderBad ??= []).push(turn);
      const whole = new Map(); for (const m of out) if (m.memo) whole.set(m.memo, (whole.get(m.memo) ?? "") + String(m.content)); const kept = new Set([...whole].filter(([k, t]) => { const d = String(chat.message[idx.get(k)]?.data ?? "\0"); return t.includes(d.slice(0, 60)) && t.includes(d.slice(Math.floor(d.length * 0.3), Math.floor(d.length * 0.3) + 60)); }).map(([k]) => k));
      const all = out.map((m) => (typeof m.content === "string" ? m.content : JSON.stringify(m.content))).join("\n\u0000\n");
      const part = viaParts(all.split("\n\u0000\n"));   // 바뀐 문장만 보낸 줄은 풀어서 확인한다(신고 #366)
      const lost = (sc.merge ? req.flatMap((m) => (m.role === "system" && !m.memo && typeof m.content === "string" ? m.content.split(/\n\n(?=(?:user|assistant): )/).map((content) => ({ ...m, content })) : [m])) : req).filter((m) => typeof m.content === "string" && m.content.trim() && !kept.has(m.memo) && !/^\s*(\[Dusk|<!-- RISUPOT_)/.test(m.content) && !(keepCut && ((typeof m.memo === "string" && m.memo) || (sc.sysAll && /^(user|assistant): /.test(m.content)))) && m.content.split("\n").map((l) => (sc.sysPart ? l.trim().replace(/^(user|assistant): /, "") : l.trim())).filter((l) => l.length > 3 && !/^<\/?[^<>]+>$/.test(l)).some((l) => !part(l) && !all.includes(l.slice(0, 120)) && !all.includes(l.replace(/^(User|Char): /, "").slice(0, 110)) && !chat.message.some((m) => { const h = String(m.data).slice(0, 13); return l.includes(h) && all.includes(h); })));   // 합친 대화의 이름표(User: )는 앞 턴에 따로 나간 말엔 없다
      if (lost.length && !(sc.pdf)) (rows.lost ??= []).push(`${turn}:${lost.map((m) => m.role + ":" + m.content.slice(0, 20).replace(/\n/g, "⏎")).join("/")}`); }
    if (sc.cachePoint) { const want = req.filter((m) => m.cachePoint).map((m) => String(m.content).slice(0, 40)), got = out.filter((m) => m.cachePoint).map((m) => String(m.content).slice(0, 40)); if (JSON.stringify(want) !== JSON.stringify(got)) (rows.cpLost ??= []).push(turn); }
    for (const hz of [false, true]) if (endsModel(out, hz) && !endsModel(raw, hz)) (rows.endModel ??= []).push(`${turn}${hz ? "h" : ""}`);

    if (ev.retryOut) { const o2 = await hooks(out); if (JSON.stringify(o2.map((m) => [m.role, m.content])) !== JSON.stringify(out.map((m) => [m.role, m.content]))) { const A = out.map((m) => m.role + ":" + String(typeof m.content === "string" ? m.content : "[arr]").slice(0, 60).replace(/\n/g, "⏎")), B = o2.map((m) => m.role + ":" + String(typeof m.content === "string" ? m.content : "[arr]").slice(0, 60).replace(/\n/g, "⏎")); if (process.env.RDIFF) console.log("FIRST\n" + A.join("\n") + "\nRETRY\n" + B.join("\n")); rows.push({ turn, pct: -1, brk: true, at: "재시도 요청이 첫 시도와 다름" }); } out = o2; }
    if (ev.trimLastAi) rows.editLeak = out.filter((m) => typeof m.content === "string" && /^응답 [45]:/.test(m.content)).map((m) => m.content.slice(0, 4) + ":" + /번째 장면에서 5번 고개를/.test(m.content));
    if (process.env.DUMP && String(turn) === process.env.DUMP) console.log('DUMP', turn, out.map((m, i) => i + ' ' + m.role + ' ' + (typeof m.content === 'string' ? m.content : JSON.stringify(m.content)).slice(0, +(process.env.DUMPW ?? 70)).replace(/\n/g, '⏎')).join('\n'));
    if (sc.seedVolPreset) rows.presetFront = [...(rows.presetFront ?? []), out.findIndex((m) => m.role === "system" && String(m.content).startsWith("PRESET")) >= 0 ? 1 : 0];
    sc.onOut?.(out);
    const v = view(out);
    { const mdl = (sc.claudeAt && turn >= sc.claudeAt[0] && turn <= sc.claudeAt[1] ? "claude-sonnet-4.5" : sc.oneOff === turn ? sc.model2 : sc.switchAt && turn >= sc.switchAt ? sc.model2 : sc.model) ?? "gemini-3-pro-preview"; if (sc.logModel || !/\[PM\]|pluginmodel|🧁|^custom-/.test(mdl) || process.env.CUSTOMLOGS) logs.unshift({ url: /claude/.test(mdl) ? "https://api.anthropic.com/v1/messages" : sc.relay ? "https://relay.example/v1/chat/completions" : sc.router ? "https://openrouter.ai/api/v1/chat/completions" : `https://generativelanguage.googleapis.com/v1beta/models/${sc.logModel ?? mdl}:streamGenerateContent`, body: sc.router || sc.relay ? JSON.stringify({ model: `google/${sc.logModel ?? mdl}`, messages: out.map(({ role, content }) => ({ role, content })) }) : geminiBodyOf(out, sc.hoist), response: '{"usageMetadata":{"promptTokenCount":1000,"cachedContentTokenCount":500}}', status: 200, timestamp: now + 5 }); logs.splice(20); }
    // 12-26 답을 못 받은 요청(오류·취소): 서버 캐시에 안 남고 답도 없다. 점수는 다음에 답을 받은 요청이 "마지막으로 답을 받은 요청"과 이어지는지로 낸다
    if (ev.lost) { if (logs[0]?.timestamp === now + 5) { logs[0].response = ""; logs[0].status = 503; } (rows.lostAt ??= []).push(turn); now += (ev.lostGap ?? 8) * 1e3; continue; }
    if (prev) { let k = 0; while (k < prev.length && k < v.length && prev[k] === v[k]) k++; const pct = Math.round(k / prev.length * 100);
      if (process.env.WHERE == turn) console.log('WHERE', turn, pct, '…' + v.slice(Math.max(0, k - 200), k + 200).replace(/\n/g, '⏎') + '…');
      // Gemini 4: 직전 요청 전체가 앞부분이어야(끝 약 2,050토큰만 봐줌) — 넘으면 캐시 0
      const mdlNow = (sc.oneOff === turn - 1 ? sc.model2 : sc.switchAt && turn - 1 >= sc.switchAt ? sc.model2 : sc.model) ?? "";
      const tailTok = estTok(prev.slice(k)), g4miss = (/gemini-4/.test(mdlNow) || sc.g4) && tailTok > 2050 && turn > 2 && !ev.expect;
      const first = out.find((m) => m.memo && m.memo !== "dusk-lore")?.memo, cutNow = !!(rows.first && first && rows.first !== first); rows.raws = chat.message.map((m) => String(m.data).slice(0, 13)); const why = k >= must - 60 || estTok(prev.slice(must)) > 2050 ? "고침" : ev.gapMin ? "쉼" : cutNow ? "자름" : ""; rows.first = first;
      // 12-26 되감기: 서버에는 직전 요청뿐 아니라 그 앞 요청들의 캐시도 남아 있다(허브 'older' 14건) → 앞 요청(SIM_TTL분 안, 기본 60 — 허브에서 5분 넘게 쉰 턴도 64%가 걸린다) 중 아무거나 통째로 앞부분이면 적중. oldTok = 그중 가장 길게 이어진 토큰
      let oldTok = 0; for (const h of rows.sent ?? []) { if (h.v === prev || now - h.at > (+(process.env.SIM_TTL ?? 60)) * 60e3) continue; let q = 0; while (q < h.v.length && q < v.length && h.v[q] === v[q]) q++; if (estTok(h.v.slice(q)) <= 2050) oldTok = Math.max(oldTok, estTok(v.slice(0, q))); }
      const brk = (prevPct != null && pct < prevPct - 12 && !ev.expect) || g4miss; rows.push({ turn, pct, brk, g4miss, why, af: sentX?.append?.af ?? "", ap: sentX?.append?.why ?? "", tailTok, newTok: estTok(v.slice(k)), hitTok: estTok(v.slice(0, k)), allTok: estTok(v), oldTok, rw: sentX?.append?.rewind ?? 0, at: v.slice(Math.max(0, k - 40), k + 60).replace(/\n/g, "⏎") }); prevPct = ev.expect ? null : pct; }
    // 12-26 직전 요청의 캐시도 수명(SIM_TTL분)이 지나면 없다 — 예전엔 90분을 쉬어도 늘 걸린다고 쳐서, 오래 쉰 턴이 실제보다 좋게 나왔다
    // 12-23 서버가 돌려줄 실제 숫자로 답을 적고, 앱처럼 그 턴의 캐시를 읽게 한다(배우는 기능들이 보는 값). srvMiss: n턴마다 서버가 캐시를 못 씀 → 이어짐은 우리 탓이 아니므로 점수(g4miss)엔 넣지 않고 비용에만
    { const x = rows.at(-1), all = estTok(v), srv = !!(sc.srvMiss && turn % sc.srvMiss === 0), g4 = /gemini-4/.test(sc.model ?? "") || sc.g4, dead = now - (rows.sent?.at(-1)?.at ?? now) > (+(process.env.SIM_TTL ?? 60)) * 60e3, hit = !prev || x?.turn !== turn || srv ? 0 : !x.g4miss && !dead ? x.hitTok : g4 ? x.oldTok : 0; (rows.cost ??= []).push((all - hit) + hit * 0.1); (rows.tok ??= []).push({ turn, all, hit, gap: ev.gapMin ?? 0, reload: !!ev.reload, dead, first: !prev, srv }); if (x?.turn === turn) x.srv = srv;
      const l = logs[0]; if (l && l.timestamp === now + 5) l.response = sc.router || sc.relay ? JSON.stringify({ usage: { prompt_tokens: all, completion_tokens: 800, prompt_tokens_details: { cached_tokens: hit } } }) : JSON.stringify({ usageMetadata: { promptTokenCount: all, cachedContentTokenCount: hit, candidatesTokenCount: 800 } });
      if (sentX && process.env.READ !== "0") { const r = await inj.gemTail.read(sentX.key, sentX.sentAt, sentX.needle ?? "", now + 30e3); if (process.env.RD) console.log("READ", turn, r && [r.input, r.cached, r.own?.rest]); } }
    prev = v; (rows.sent ??= []).push({ at: now, v }); if (rows.sent.length > 60) rows.sent.shift(); rows.first ??= out.find((m) => m.memo && m.memo !== "dusk-lore")?.memo; rows.chatWas = chat.message.map((m) => [m.chatId, m.data]); rows.chatLast = chat.message.at(-1)?.chatId;
    const reply = { role: "char", data: `응답 ${turn}: ${long(turn, sc.replyN)}${sc.signs == null ? "" : `\n\n<!-- pm:think:v1:s:t${turn} -->`}${NL}`, chatId: "a" + turn, generationInfo: { ...(sc.mcInfo || sc.mcMax ? { maxContext: sc.risuMaxTok ?? sc.mcMax } : {}), model: (sc.claudeAt && turn >= sc.claudeAt[0] && turn <= sc.claudeAt[1] ? "claude-sonnet-4.5" : sc.oneOff === turn ? sc.model2 : sc.switchAt && turn >= sc.switchAt ? sc.model2 : sc.model) ?? "gemini-3-pro-preview" } };
    if (ev.cont) { const l = chat.message.at(-1); chat.message[chat.message.length - 1] = { ...l, data: l.data + ` 이어서 ${turn}: ` + long(turn, 10) }; }   // 12-10 이어쓰기: 마지막 응답 뒤로 이어 씀
    else if (ev.regen) chat.message.splice(-1, 1, reply); else chat.message.push(reply);
    if (sc.onReply) await sc.onReply({ inj, chat, turn });   // 12-26 #350 답이 온 뒤
    now += 60e3;
  }
  Date.now = realNow; rows.stuck = stuck; return rows;
}
const G3 = "gemini-3-pro-preview", G4 = "gemini-4-pro", G25 = "gemini-2.5-pro";
// 12-15 허브 깨짐 기록에서 본 모양(자동 맞춤 확인용): 프리셋 한 줄 변경(9ea472) · 로어 덩어리 켜고 끔(#324·#335) · 감싼 모듈 칸 크기 바뀜(#343) · 페르소나 설명 고침(#331) · 프리셋 줄이 몇 턴마다 번갈아 바뀜
const HUB_LORE = "<lore>\n" + "무림 설정 문장. ".repeat(1500) + "\n</lore>", HUB_WRAP = (n) => "<illust>\n" + "삽화 지침 ".repeat(n) + "\n</illust>";
const hubEdit = (f) => (req, t) => { const out = req.map((m) => ({ ...m })); f(out, t); return out; };
const firstChat = (req) => req.findIndex((m) => typeof m.memo === "string" && m.memo);
const HUB = {
  hubPresetLine4: { model: G4, turns: 12, edit: hubEdit((r, t) => { r[0].content += `\n- ${t >= 6 ? 900 : 800} words per response.`; }) },
  hubPresetFlip4: { model: G4, turns: 14, edit: hubEdit((r, t) => { r[0].content += `\n- 문체: ${Math.floor(t / 3) % 2 ? "건조하게" : "섬세하게"} 쓴다.`; }) },
  hubLoreOnOff4: { model: G4, turns: 14, edit: hubEdit((r, t) => { if (t >= 6 && t < 10) r.splice(Math.max(1, firstChat(r)), 0, { role: "system", content: HUB_LORE }); }) },
  hubWrapShrink4: { model: G4, turns: 12, edit: hubEdit((r, t) => { r.push({ role: "user", content: HUB_WRAP(t % 3 ? 900 : 700) }); }) },
  // 신고 #329: 내 말 뒤에 system 감싸개 + 매 턴 바뀌는 큰 assistant 상자 + system 감싸개 + 짧은 프리필
  hubBoxMix4: { model: G4, turns: 14, liftPost: true, edit: hubEdit((r, t) => { const S = (c) => ({ role: "system", content: c }); r.push(S("</Past>\n"), S("<Guide>\n지침을 따른다"), { role: "assistant", content: `<State>\n${Array.from({ length: 1300 }, (_, i) => "값" + ((i * 7 + t * 13 + i * t) % 97)).join(" ")}\n</State>` }, S("</Guide>\n끝"), { role: "user", content: "위 상태를 반영한다" }, { role: "assistant", content: "알겠습니다." }, { role: "user", content: "이어서 쓴다" }); }) },
  hubPersona4: { model: G4, turns: 12, edit: hubEdit((r, t) => { r.splice(1, 0, { role: "system", content: `페르소나: ${t >= 7 ? 17 : 24}세 남학생, 상냥하고 내향적. ` + "설명 ".repeat(300) }); }) },
};

const zEdit = ({ ratio = 0, sum = false, tint = false, depth = 2 }) => (req, t) => { const ai = req.map((m, i) => (m.memo && m.role === "assistant" ? i : -1)).filter((i) => i >= 0), old = new Set(ai.slice(0, Math.max(0, ai.length - depth)));
  return req.map((m, i) => { if (!m.memo || m.role !== "assistant") return m; const s = m.content;
    if (sum) return old.has(i) ? { ...m, content: "[지난 장면] " + s.slice(0, Math.floor(s.length * 0.3)) } : m;
    if (tint) return old.has(i) ? { ...m, content: s.replace(/고개를/g, "머리를") } : m;
    return old.has(i) ? m : { ...m, content: s + "\n<status>\n" + `체력 ${s.length % 97} 기분 좋음 위치 골목 `.repeat(400).slice(0, Math.floor(s.length * ratio)) + "\n</status>" }; }); };
export const SCENARIOS = { ...HUB,
  // 12-23 허브 #460c·#b518·#9d9c: 새 로어북이 계속 켜져 쌓인 글이 한도를 넘을 때마다 통째로 새로 시작(대화 30만 토큰인데 14턴마다). old: 이미 있던 대화 턴, srvMiss: 서버가 n턴마다 캐시를 못 씀
  ...Object.fromEntries([["S", 6], ["M", 40], ["L", 250]].flatMap(([sz, old]) => [["", 0], ["m10", 10], ["m3", 3]].flatMap(([mn, srvMiss]) => [["", {}], ["off", { inject: { autoFit: false } }]].map(([an, o]) => [`led${sz}${mn}${an}`,
    { model: "gemini-4-carbon", turns: 60, old, limit: 1e6, srvMiss, ...o, edit: hubEdit((r, t) => { for (let k = t * 2 + 1; k > t * 2 - 5; k--) if (k > 0) r.splice(1, 0, { role: "system", content: `로어북 ${k}번 장소\n` + `장소 ${k}의 자세한 설명 `.repeat(200) }); }) }])))),
  ...Object.fromEntries([["M", 60], ["L", 250]].flatMap(([sz, old]) => [["", 0], ["m10", 10], ["m3", 3]].flatMap(([mn, srvMiss]) => [["", {}], ["off", { inject: { autoFit: false } }]].map(([an, o]) => [`fat${sz}${mn}${an}`,
    { model: "gemini-4-carbon", turns: 60, old, limit: 1e6, srvMiss, ...o, edit: hubEdit((r, t) => { for (let k = t * 5 + 1; k > t * 5 - 9; k--) if (k > 0) r.splice(1, 0, { role: "system", content: `로어북 ${k}번 장소\n` + `장소 ${k}의 자세한 설명 `.repeat(200) }); }) }])))),
  // 12-23 사용자 제보: 프리셋 칸 안의 안 보이는 빈 줄이 턴마다 있다 없다 해서(조건문이 남긴 줄) 바로 뒤 [Dusk Fairness]부터 한 글자 밀려 깨짐. n: 몇 턴에 한 번씩 붙나
  ...Object.fromEntries([["", 2], ["Rare", 4]].flatMap(([nn, n]) => [["4", "gemini-4-carbon"], ["3", "gemini-3.8-flash"], ["C", "claude-sonnet-4.5"]].flatMap(([mn, model]) => [["", {}], ["off", { inject: { autoFit: false } }]].map(([an, o]) => [`ws${nn}${mn}${an}`,
    { model, turns: 20, ...o, edit: hubEdit((r, t) => { const i = r.findIndex((m) => m.role === "system"); if (i >= 0) r[i] = { ...r[i], content: r[i].content + (t % n ? "\n" : "\n\n") + "</binder>" }; const k = r.findIndex((m) => m.role !== "system"); r.splice(k < 0 ? r.length : k, 0, { role: "system", content: "[Dusk Fairness]\nResolve events by the logic of the world, not by what favors the user's character." }); }) }])))),
  // 12-23 허브 #3543·#3619(d147)·#3449(7076): 닫히지 않은 태그로 시작하는 고정 system 칸이 내 말 앞에 있고, 나가는 길에서 system을 모두 앞으로 모음 → 턴마다 +8,164자
  ...Object.fromEntries([["", {}], ["h", { hoist: true }], ["r", { hoist: true, router: true }]].flatMap(([w, o]) => [
    [`hzTag4${w}`, { model: "gemini-4-carbon", turns: 14, ...o, edit: hubEdit((r) => { r.splice(r.findLastIndex((m) => m.memo), 0, { role: "system", content: "<MONSTER ECOSYSTEM>\n" + "생물 규칙 ".repeat(1500) }); }) }],
    [`hzVar4${w}`, { model: "gemini-4-carbon", turns: 14, ...o, edit: hubEdit((r, t) => { r.splice(r.findLastIndex((m) => m.memo), 0, { role: "system", content: "<MONSTER ECOSYSTEM>\n" + "생물 규칙 ".repeat(1500) }); if (t % 5 > 2) r.splice(1, 0, { role: "system", content: "로어북 숲 마을 " + "설명 ".repeat(900) }); }) }],
    [`hzSys164${w}`, { model: "gemini-4-carbon", turns: 12, sys164: true, ...o }], [`hzSomak${w}`, { model: "gemini-4-hydrogen", turns: 12, somak: { vary: true, date: true, lore: true }, liftPost: true, ...o }], [`hzPost${w}`, { model: "gemini-4-carbon", postCells: 30, turns: 12, postPlain: true, ...o }], [`hzFront${w}`, { model: G4, frontLore: true, ...o }], [`hzBase${w}`, { model: G4, ...o }]])),
  sys164: { model: "gemini-4-carbon", turns: 12, sys164: true }, sys164h: { model: "gemini-4-carbon", turns: 12, sys164: true, hoist: true },
  new164off: { model: "gemini-4-carbon", turns: 14, sys164: true, fixedFront: false, at: { 7: { newChat: true } } }, new164: { model: "gemini-4-carbon", turns: 14, sys164: true, at: { 7: { newChat: true } } }, newSomak: { model: "gemini-4-hydrogen", turns: 14, somak: {}, at: { 7: { newChat: true } } }, newSomakH: { model: "gemini-4-hydrogen", turns: 14, somak: {}, hoist: true, at: { 7: { newChat: true } } }, newPost161: { model: "gemini-4-carbon", postCells: 30, turns: 14, postPlain: true, at: { 7: { newChat: true } } }, newReload: { model: "gemini-4-carbon", turns: 14, sys164: true, at: { 7: { reload: true, newChat: true } } },
  somak162hs: { model: "gemini-4-hydrogen", turns: 12, somak: {}, hoist: true }, somak162hv: { model: "gemini-4-hydrogen", turns: 12, somak: { vary: true }, hoist: true },
  somak162: { model: "gemini-4-hydrogen", turns: 12, somak: {} }, somak162v: { model: "gemini-4-hydrogen", turns: 12, somak: { vary: true } }, somak162vl: { model: "gemini-4-hydrogen", turns: 12, somak: { vary: true, date: true, lore: true }, liftPost: true }, somak162d: { model: "gemini-4-hydrogen", turns: 12, somak: { date: true }, liftPost: true }, somak162h: { model: "gemini-4-hydrogen", turns: 12, somak: { vary: true }, liftPost: true, hoist: true },
  base3: { model: G3 }, base4: { model: G4 }, base25: { model: G25 },
  hoist3: { model: G3, hoist: true }, hoist4: { model: G4, hoist: true }, hoist25: { model: G25, hoist: true },
  cut3: { model: G3, limit: 8000, turns: 30 }, cut4: { model: G4, limit: 8000, turns: 30 }, cut25h: { model: G25, limit: 8000, turns: 30, hoist: true },
  reload3: { model: G3, limit: 8000, turns: 24, at: { 14: { reload: true }, 18: { reload: true, sceneEdit: true } } },
  reload4: { model: G4, turns: 16, at: { 8: { reload: true } } },
  gap4: { model: G4, at: { 8: { gapMin: 20 } } }, gap3: { model: G3, at: { 8: { gapMin: 20 } } },
  regen4: { model: G4, at: { 6: { regen: true }, 7: { regen: true } } }, regen3: { model: G3, at: { 6: { regen: true } } },
  same4: { model: G4, at: { 5: { same: true }, 6: { same: true } } },
  frontLore3: { model: G3, frontLore: true }, frontLore4h: { model: G4, frontLore: true, hoist: true },
  depthLore3: { model: G3, depthLore: true }, depthLore4: { model: G4, depthLore: true },
  post4: { model: G4, postHistory: (t) => "<Rules>\n" + "출력 규칙 ".repeat(120) + "\n</Rules>" },
  postVar4: { model: G4, postHistory: (t) => "출력 규칙 " + (t % 5 === 0 ? "특별 " : "") + "지침 ".repeat(150) },
  postVar3: { model: G3, postHistory: (t) => "출력 규칙 " + (t % 5 === 0 ? "특별 " : "") + "지침 ".repeat(150) },
  wikiFront3: { model: G3, wikiPos: "afterSystem", wikiEvery: 7 }, wikiFront25h: { model: G25, wikiPos: "afterSystem", wikiEvery: 7, hoist: true },
  editOld4: { model: G4, at: { 9: { editOld: 2, expect: true } } },
  del4: { model: G4, at: { 9: { deleteLast: true } } }, del3: { model: G3, at: { 9: { deleteLast: true } } },
  lag3: { model: G3, limit: 8000, turns: 30, lag: 6 },
  risuCut3: { model: G3, riskuCut: 14, turns: 24 }, risuCut4: { model: G4, riskuCut: 14, turns: 24 },
  // 12-16 리스가 매 턴 자르는데 기억 분석이 그보다 밀림(정리된 곳이 리스가 남긴 첫 말보다 앞) — Dusk가 대신 자르는지
  risuLag3: { model: G3, riskuCut: 14, turns: 24, lag: 20 }, risuLag4: { model: G4, riskuCut: 14, turns: 24, lag: 20 },
  // 12-16 리스 최대 컨텍스트를 크게(리스가 안 자름) + 기억 분석이 크게 밀림 — Dusk가 한도를 크게 넘기 전에 잘라 주는지(대화 토큰 최대도 본다)
  sole4: { model: G4, limit: 8000, turns: 40, lag: 30 }, sole3: { model: G3, limit: 8000, turns: 40, lag: 30 }, soleNoLag4: { model: G4, limit: 8000, turns: 40 },
  // 12-12 Gemini 4 회귀 조사: 리스 최대 컨텍스트 4만 토큰·큰 프리셋(약 1.5만)·긴 대화·기억 블록 큼(churn). 30% 자르기 켬/끔 비교(끔 = 리스가 매 턴 밀어 자름)
  small40k4: { model: G4, risuMaxTok: 43254, presetRep: 6500, churn: true, turns: 70 }, small40k4off: { model: G4, risuMaxTok: 43254, presetRep: 6500, churn: true, turns: 70, trimOff: true },
  small40k3: { model: G3, risuMaxTok: 43254, presetRep: 6500, churn: true, turns: 70 },
  // 12-16 응답에 리스 최대 컨텍스트가 적혀 있으면(실제 리스) Dusk가 그에 맞춰 한도를 낮춰, 리스가 먼저 자르지 않게
  small40k4mc: { model: G4, risuMaxTok: 43254, presetRep: 6500, churn: true, turns: 70, mcInfo: true }, small40k3mc: { model: G3, risuMaxTok: 43254, presetRep: 6500, churn: true, turns: 70, mcInfo: true },
  // 12-23 지난 말이 매 턴 바뀌는 봇: 상태창(전체의 몇 %)을 depth턴 뒤 지움 · 요약으로 바꿈 · 내용이 바뀜 · 한 번만 바뀜
  ...Object.fromEntries([["Dir", G4], ["Plug", "pluginmodel:::🧁 [그룹] gemini-4-pro"], ["Cop", "copilot:gemini-4-pro"]].flatMap(([w, model]) => [
    ["strip20", { ratio: 0.25 }], ["strip45", { ratio: 0.8 }], ["strip70", { ratio: 2.3 }], ["sum", { sum: true }], ["tint", { tint: true }]].map(([n, o]) => [`z_${n}${w}`, { model, g4: true, turns: 26, edit: zEdit(o) }]))),
  winRoomy4: { model: G4, riskuCut: 14, risuMaxTok: 300000, mcInfo: true, turns: 40 }, unk90k: { model: "krypton-2-pro", g4: true, risuMaxTok: 20000, presetRep: 3000, turns: 60, mcInfo: true }, helium90k: { model: "gemini-helium", g4: true, risuMaxTok: 20000, presetRep: 3000, turns: 60, mcInfo: true },
  greet295: { model: G4, risuMaxTok: 60000, mcInfo: true, turns: 30, edit: (req, t) => { const i = req.findIndex((m) => m.memo); return req.map((m, k) => k === i ? { ...m, content: `오늘의 인사 ${t}번째 ` + "다른 글 ".repeat(20 + t) } : m); } },
  mid90k4mc: { model: G4, risuMaxTok: 20000, presetRep: 3000, turns: 60, mcInfo: true }, mid90k4: { model: G4, risuMaxTok: 20000, presetRep: 3000, turns: 60 },
  post161h: { model: "gemini-4-carbon", postCells: 30, turns: 12, postPlain: true, hoist: true }, post161hOff: { model: "gemini-4-carbon", postCells: 30, turns: 12, postPlain: true, hoist: true, fitOff: true },
  post161hOL: { model: "gemini-4-carbon", postCells: 30, turns: 12, postPlain: true, hoist: true, outlenOn: true },
    plug161: { model: "pluginmodel:::🧁 [GPT] 메인", g4: true, postCells: 30, turns: 12, postPlain: true }, plug161g: { model: "pluginmodel:::🧁 [GPT] gemini-4-carbon", g4: true, postCells: 30, turns: 12, postPlain: true },
  plug161L: { model: "pluginmodel:::🧁 [GPT] 메인", logModel: "gemini-4-carbon", g4: true, postCells: 30, turns: 12, postPlain: true }, plug161Lh: { model: "pluginmodel:::🧁 [GPT] 메인", logModel: "gemini-4-carbon", g4: true, postCells: 30, turns: 12, postPlain: true, hoist: true },
  plug161h: { model: "pluginmodel:::🧁 [GPT] 메인", g4: true, postCells: 30, turns: 12, postPlain: true, hoist: true },
    post161p: { model: "gemini-4-carbon", postCells: 30, turns: 12, postPlain: true }, post161pNoApp: { model: "gemini-4-carbon", postCells: 30, turns: 12, postPlain: true, append: false },
    post161: { model: "gemini-4-carbon", postCells: 30, turns: 12 }, post161noApp: { model: "gemini-4-carbon", postCells: 30, turns: 12, append: false }, post161lift: { model: "gemini-4-carbon", postCells: 30, turns: 12, liftPost: true }, post161off: { model: "gemini-4-carbon", postCells: 30, turns: 12, fitOff: true },
    small40k4fitOff: { model: G4, risuMaxTok: 43254, presetRep: 6500, churn: true, turns: 70, fitOff: true },   // 신고 #156·#158은 캐시 맞춤 꺼짐
  pdf3: { model: G3, pdf: true }, pdf3long: { model: G3, pdf: true, turns: 40 }, noAppend3: { model: G3, append: false },
  memChange4: { model: G4, at: { 7: { memChange: true } } },
  switch34: { model: G3, model2: G4, switchAt: 8, at: { 9: { expect: true } } },
  plugin3: { model: "[PM] gemini-3-pro-preview (Vertex AI)" }, plugin4: { model: "pluginmodel:::🧁 [그룹] gemini-4-pro" },
  churn3: { model: G3, churn: true, turns: 60 }, churn4: { model: G4, churn: true, turns: 60 },
  depth0_3: { model: G3, depth0: true }, depth0_4: { model: G4, depth0: true }, depth0_4h: { model: G4, depth0: true, hoist: true },
  outlenOff4: { model: G4, outlenOff: 8, at: { 8: { expect: true } } }, image4: { model: G4, image: true }, image3: { model: G3, image: true },
  long3: { model: G3, turns: 50 },
  custom3h: { model: "custom-gemini-3-pro-preview", hoist: true }, custom4h: { model: "custom-gemini-4-pro", hoist: true }, custom25h: { model: "custom-gemini-2.5-pro", hoist: true },
  hypaV3_4: { model: G4, hypaV3: true, turns: 16 }, hypaV3_3: { model: G3, hypaV3: true, turns: 16 }, hypaV3_4h: { model: G4, hypaV3: true, hoist: true, turns: 16 },
  group4: { model: G4, group: true }, group3h: { model: G3, group: true, hoist: true },
  claude4: { model: G4, claudeAt: [6, 8], turns: 14, at: { 7: { expect: true }, 10: { expect: true } } },
  delOldCut3: { model: G3, limit: 8000, turns: 24, at: { 18: { deleteMid: 2, expect: true } } },
  hypa4: { model: G4, hypa: true, turns: 16 }, hypa3: { model: G3, hypa: true, turns: 16 },
  swipe4: { model: G4, at: { 6: { swipe: true } } },
  editAi4: { model: G4, turns: 10, at: { 6: { trimLastAi: true } } }, editPrevAi4: { model: G4, turns: 10, at: { 6: { trimLastAi: 2, expect: true } } }, editPrevAi3: { model: G3, turns: 10, at: { 6: { trimLastAi: 2, expect: true } } }, editAi3: { model: G3, turns: 10, at: { 6: { trimLastAi: true } } },
  regenPost4off: { model: G4, liftPost: false, postHistory: () => "<Rules>\n" + "출력 규칙 ".repeat(120) + "\n</Rules>", turns: 12, at: { 8: { regen: true } } },
  regenPost4noOL: { model: G4, outlen: false, postHistory: () => "<Rules>\n" + "출력 규칙 ".repeat(120) + "\n</Rules>", turns: 12, at: { 8: { regen: true } } },
  regenPost4: { model: G4, postHistory: () => "<Rules>\n" + "출력 규칙 ".repeat(120) + "\n</Rules>", turns: 12, at: { 8: { regen: true } } },
  contD0_4: { model: G4, depth0: true, turns: 12, at: { 8: { cont: true } } }, contD0_3: { model: G3, depth0: true, turns: 12, at: { 8: { cont: true } } }, contD0_4h: { model: G4, depth0: true, hoist: true, turns: 12, at: { 8: { cont: true } } },
  contWiki4: { model: G4, wikiPos: "end", turns: 12, at: { 8: { cont: true } } }, contPost4: { model: G4, turns: 12, postHistory: () => "<Rules>\n" + "출력 규칙 ".repeat(120) + "\n</Rules>", at: { 8: { cont: true } } },
  preSys4: { model: G4, prefill: true, afterPrefill: () => "프리필 뒤 지침: " + "형식 ".repeat(60) }, preSys3: { model: G3, prefill: true, afterPrefill: () => "프리필 뒤 지침: " + "형식 ".repeat(60) },
  preSysVar4: { model: G4, prefill: true, afterPrefill: (t) => `프리필 뒤 상태 ${t}: ` + "형식 ".repeat(60) }, preSysVar3h: { model: G3, hoist: true, prefill: true, afterPrefill: (t) => `프리필 뒤 상태 ${t}: ` + "형식 ".repeat(60) },
  claudeCP: { model: "claude-sonnet-4.5", cachePoint: true }, claudeCPwiki: { model: "claude-sonnet-4.5", cachePoint: true, wikiPos: "afterSystem", wikiEvery: 2 }, claudeCPpost: { model: "claude-sonnet-4.5", cachePoint: true, depth0: true, postHistory: (t) => `상태 ${t} ` + "값 ".repeat(200) },
  gptCP: { model: "gpt-5", cachePoint: true, frontVar: true }, claudeCPcut: { model: "claude-sonnet-4.5", cachePoint: true, limit: 8000, turns: 30 },
  depthS4_3: { model: G3, depthStatic: 4 }, depthS4_4: { model: G4, depthStatic: 4 }, depthS4_4u: { model: G4, depthStatic: 4, depthRole: "user" }, depthS8_3: { model: G3, depthStatic: 8 }, depthS4_3h: { model: G3, depthStatic: 4, hoist: true },
  depthS4_25: { model: G25, depthStatic: 4 }, depthS4_claude: { model: "claude-sonnet-4.5", depthStatic: 4 }, depthS2_4big: { model: G4, depthStatic: 2, depthSize: 800 },
  depthV4_4: { model: G4, depthStatic: 4, depthVar: true }, depthV4_4u: { model: G4, depthStatic: 4, depthVar: true, depthRole: "user" }, depthV4_4a: { model: G4, depthStatic: 4, depthVar: true, depthRole: "assistant" },
  depthV4_3u: { model: G3, depthStatic: 4, depthVar: true, depthRole: "user" }, depthS4_4a: { model: G4, depthStatic: 4, depthRole: "assistant" },
  depthS1_claude: { model: "claude-sonnet-4.5", depthStatic: 1 }, depthS1_25: { model: G25, depthStatic: 1 }, depthS1_4: { model: G4, depthStatic: 1 }, depthS1_3pdf: { model: G3, depthStatic: 1, pdf: true },
  depthOn3_4: { model: G4, depthStatic: 4, depthEvery: 3 },
  regenD0_4: { model: G4, depth0: true, turns: 12, at: { 8: { regen: true } } },
  regenVar4: { model: G4, frontVar: true, choices: true, turns: 12, at: { 8: { regen: true } } },
  wrapBigVar4off: { model: G4, wrap: true, postHistory: (t) => `현재 상태 ${t} ` + Array.from({ length: 900 }, (_, k) => `값${k}-${t}`).join(" ") },
  wrapBigVar4long: { model: G4, wrap: true, liftPost: true, turns: 70, at: { 30: { reload: true } }, postHistory: (t) => `현재 상태 ${t} ` + Array.from({ length: 900 }, (_, k) => `값${k}-${t}`).join(" ") },
  wrapBigVar4cut: { model: G4, wrap: true, liftPost: true, limit: 12000, turns: 30, postHistory: (t) => `현재 상태 ${t} ` + Array.from({ length: 900 }, (_, k) => `값${k}-${t}`).join(" ") },
  wrapBigVarPre4: { model: G4, wrap: true, liftPost: true, prefill: true, postHistory: (t) => `현재 상태 ${t} ` + Array.from({ length: 900 }, (_, k) => `값${k}-${t}`).join(" ") },
  wrapBigVar3: { model: G3, wrap: true, postHistory: (t) => `현재 상태 ${t} ` + Array.from({ length: 900 }, (_, k) => `값${k}-${t}`).join(" ") },
  wrap4: { model: G4, wrap: true }, wrap3: { model: G3, wrap: true }, wrap4cut: { model: G4, wrap: true, limit: 8000, turns: 30, at: { 18: { reload: true } } },
  wrapPost4: { model: G4, wrap: true, postHistory: () => "<Rules>\n" + "출력 규칙 ".repeat(120) + "\n</Rules>" }, wrapRegen4: { model: G4, wrap: true, at: { 6: { regen: true } } },
  wrapBigVar4: { model: G4, wrap: true, liftPost: true, postHistory: (t) => `현재 상태 ${t} ` + Array.from({ length: 900 }, (_, k) => `값${k}-${t}`).join(" ") },
  modLore4: { model: "gemini-4-carbon", turns: 16, modLore: "on" }, modLore4off: { model: "gemini-4-carbon", turns: 16, modLore: "off" }, modLoreC: { model: "claude-sonnet-4.5", turns: 16, modLore: "on" },
  bigPostVar4: { model: G4, turns: 20, postHistory: (t) => `현재 상태 ${t} ` + Array.from({ length: 900 }, (_, k) => `값${k}-${t}`).join(" "), at: { 12: { reload: true } } },
  smallPost4: { model: G4, turns: 16, postHistory: () => "짧은 출력 지침: 대사는 따옴표로." },
  bigPostVar4cut: { model: G4, turns: 30, limit: 12000, postHistory: (t) => `현재 상태 ${t} ` + Array.from({ length: 900 }, (_, k) => `값${k}-${t}`).join(" ") },
  oneOff4: { model: G4, model2: G25, oneOff: 7 }, oneOff3: { model: G3, model2: G25, oneOff: 7 }, oneOff43: { model: G4, model2: G3, oneOff: 7 },
  heavyChurn4: { model: G4, churn: true, heavy: true, turns: 80 }, heavyChurn3: { model: G3, churn: true, heavy: true, turns: 80 },
  bigDepth0_4: { model: G4, bigDepth0: true, turns: 80 }, bigDepth0_3: { model: G3, bigDepth0: true, turns: 80 },
  trailNL4: { model: G4, trailNL: true, wikiGap: 3 }, trailNL3h: { model: G3, trailNL: true, wikiGap: 4, hoist: true },
  aux4: { model: G4, aux: true }, aux3cut: { model: G3, aux: true, limit: 8000, turns: 30 },
  seedVol4: { model: G4, seedVolPreset: true, turns: 30, at: { 25: { gapMin: 31 * 60, expect: true } } },   // 12-26 61분 → 31시간: 이제 60분 쉬었다고 비우지 않는다(engine/cachelearn.js coldOdds)
  coldStatic4: { model: G4, postHistory: () => "<Rules>\n" + "출력 규칙 ".repeat(120) + "\n</Rules>", turns: 18, at: { 10: { gapMin: 61, expect: true } } },
  prefill4: { model: G4, prefill: true, postHistory: () => "<Rules>\n" + "출력 규칙 ".repeat(120) + "\n</Rules>" }, prefill3: { model: G3, prefill: true },
  alt4: { model: G4, alt: true, turns: 20 }, alt3cut: { model: G3, alt: true, turns: 40, limit: 8000 },
  retry4: { model: G4, at: { 5: { retryOut: true }, 9: { retryOut: true } } }, retry3: { model: G3, limit: 8000, turns: 20, at: { 15: { retryOut: true } } },
  sysAll4: { model: G4, sysAll: true, turns: 20 }, sysAll3: { model: G3, sysAll: true, turns: 20 }, sysAllName4: { model: G4, sysAll: "name", turns: 20 }, sysAllLast4: { model: G4, sysAll: "last", turns: 20 }, sysAllPlug4: { model: "pluginmodel:::Yumi Provider Manager:::gemini-4-neon", g4: true, sysAll: true, turns: 20 },
  sysAllMerge4: { model: G4, sysAll: true, merge: true, turns: 20 }, sysAllMergeName4: { model: G4, sysAll: "name", merge: true, turns: 20 }, sysAllMergeLast4: { model: G4, sysAll: "last", merge: true, turns: 20 }, sysAllMergeGpt: { model: "openai/gpt-5.6", sysAll: true, merge: true, turns: 20 }, sysAllMergeClaude: { model: "claude-sonnet-4.5", sysAll: true, merge: true, turns: 20 }, sysAllMergeDepth4: { model: G4, sysAll: true, merge: true, depthStatic: 4, turns: 20 },
  sysPart4: { model: G4, sysPart: 4, turns: 20 }, sysPartMerge4: { model: G4, sysPart: 4, merge: true, turns: 20 }, sysPartMerge3: { model: G3, sysPart: 4, merge: true, turns: 20 }, sysAllMergeCut4: { model: G4, sysAll: true, merge: true, turns: 30, limit: 9000 },
  memBig4: { model: G4, memBig: 60, turns: 20 }, memBigSys4: { model: G4, memBig: 60, sysAll: true, turns: 20 }, memBigMerge4: { model: G4, memBig: 60, sysAll: true, merge: true, turns: 20 }, memBigPart4: { model: G4, memBig: 60, sysPart: 4, merge: true, turns: 20 }, memBig3: { model: G3, memBig: 60, turns: 20 }, memBigClaude: { model: "claude-sonnet-4.5", memBig: 60, sysAll: true, merge: true, turns: 20 },
  sysAllCut4: { model: G4, sysAll: true, turns: 30, limit: 9000 }, sysAllClaude: { model: "claude-sonnet-4.5", sysAll: true, turns: 20 }, sysAllReload4: { model: G4, sysAll: true, turns: 20, at: { 9: { reload: true } } }, sysAllRegen4: { model: G4, sysAll: true, turns: 20, at: { 8: { regen: true }, 12: { swipe: true } } },
  sysChat3: { model: G3 , sysChat: true }, sysChat4: { model: G4, sysChat: true }, noMemo3: { model: G3, noMemo: true }, noMemo4: { model: G4, noMemo: true },
  wikiGap4: { model: G4, wikiGap: 3 }, wikiGap3h: { model: G3, wikiGap: 3, hoist: true },
  injOff4: { model: G4, at: { 8: { injectOff: true }, 11: { injectOff: false } } },
  slideReload3: { model: G3, riskuCut: 14, turns: 24, at: { 12: { reload: true }, 17: { reload: true, gapMin: 5 } } },
  delMany3: { model: G3, limit: 8000, turns: 30, at: { 20: { deleteMany: 12, expect: true } } },
  wikiStay3h: { model: G3, hoist: true, append: false, wikiEvery: 10, turns: 16, at: { 8: { gapMin: 61, expect: true } } },
  combo3: { model: G3, limit: 8000, turns: 40, depth0: true, frontVar: true, choices: true, postHistory: (t) => "<Rules>\n" + "출력 규칙 ".repeat(120) + "\n</Rules>", at: { 12: { reload: true }, 20: { regen: true }, 27: { reload: true, sceneEdit: true, gapMin: 30 } } },
  combo4: { model: G4, limit: 8000, turns: 40, depth0: true, frontVar: true, choices: true, postHistory: (t) => "<Rules>\n" + "출력 규칙 ".repeat(120) + "\n</Rules>", at: { 12: { reload: true }, 20: { regen: true }, 27: { reload: true, sceneEdit: true, gapMin: 30 } } },
  combo4h: { model: G4, hoist: true, limit: 8000, turns: 40, depth0: true, frontLore: true, depthLore: true, at: { 12: { reload: true }, 33: { same: true } } },
  bigToggle3: { model: G3, bigToggle: 6, at: { 6: { expect: true } } }, bigToggle4: { model: G4, bigToggle: 6, at: { 6: { expect: true } } },
  frontVar3: { model: G3, frontVar: true }, frontVar4: { model: G4, frontVar: true }, frontVar4h: { model: G4, frontVar: true, hoist: true },
  choices3: { model: G3, choices: true }, choices4: { model: G4, choices: true },
  editRegen4: { model: G4, at: { 6: { regen: true, editLastUser: true } } }, editRegen3: { model: G3, at: { 6: { regen: true, editLastUser: true } } },
  delMid4: { model: G4, at: { 9: { deleteMid: 6, expect: true } } }, delMid3: { model: G3, at: { 9: { deleteMid: 6, expect: true } } }, long4: { model: G4, turns: 50 },
};
if (import.meta.url === `file://${process.argv[1]}`) {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SCENARIOS);
  for (const n of names) { const rows = await run(SCENARIOS[n]); const bad = rows.filter((r) => r.brk);
    console.log(`${bad.length ? "✖" : "✔"} ${n.padEnd(12)} ${rows.map((r) => (r.brk ? `[${r.pct}]` : r.pct)).join(" ")}`);
    if (process.env.MAXTOK) console.log(`    요청 최대 ${Math.max(...rows.map((r) => r.allTok ?? 0)).toLocaleString()}토큰, 끝 ${(rows.at(-1)?.allTok ?? 0).toLocaleString()}토큰, 끊긴 턴 ${bad.length}/${rows.length}`);
    if (rows.orderBad?.length) console.log(`    ✖ 대화 순서 바뀜: 턴 ${rows.orderBad.join(", ")}`);
    if (rows.lost?.length) console.log(`    ✖ 원래 글 빠짐: ${rows.lost.slice(0, 3).join(" | ")}`);
    if (rows.cpLost?.length) console.log(`    ✖ 캐시 지점(cachePoint) 사라짐: 턴 ${rows.cpLost.join(", ")}`);
    if (rows.endModel?.length) console.log(`    ✖ 끝이 model(Gemini 400): 턴 ${rows.endModel.join(", ")}`);
    if (rows.stuck?.offWhy) console.log(`    이어붙이기 꺼짐: ${rows.stuck.offWhy}`);
    if (rows.trimEv?.length) console.log(`    30% 자르기: ${rows.trimEv.join(" ")} (기억 블록 약 ${rows.blockTok}토큰 · 마지막 요청 약 ${rows.sentTok}토큰)`);
    for (const r of bad) console.log(`    턴 ${r.turn} ${r.pct}%${r.g4miss ? ` (Gemini 4: 갈라진 뒤 ${r.tailTok}토큰 > 2050)` : ""}  …${r.at}…`); }
}
