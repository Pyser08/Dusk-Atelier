// 캐시 턴 시뮬(12-10): 실제 캐시 맞춤(data/gemtail)에 위키·기억·이야기 시간·주사위·출력량을 넣은 요청을 여러 턴 보내고, 직전 요청이 이번 요청 앞부분으로 얼마나 남는지 본다.
// 사용: node tools/sim/cache-turns.mjs <모델> [plain|hoist] [nohead]   hoist = system 글을 맨 앞으로 모으는 연결
// 환경 변수: WEVERY=위키 바뀌는 주기 GAP=쉰 턴 GAPMIN=쉰 분 REROLL=리롤 턴 CUT=30% 자른 턴 STORYCHG=줄거리 바뀐 턴 DUMP=요청을 찍을 턴
import { createGemTail } from "../../src/data/gemtail.js";
import { insertBlock, HEADER } from "../../src/engine/memoryinject.js";
import { replaceWikiMarker } from "../../src/engine/pot/wiki-retrieval.js";
import { insertTime } from "../../src/engine/storytime.js";
import { insertOutLen } from "../../src/engine/outlen.js";
const WEVERY = Number(process.env.WEVERY || 3), GAP = Number(process.env.GAP || 0), GAPMIN = Number(process.env.GAPMIN || 15), REROLL = Number(process.env.REROLL || 0);
const MODEL = process.argv[2] || "gemini-2.5-pro", HOIST = process.argv[3] === "hoist", VARIANT = process.argv[4] || "";
const kv = new Map(); let t = 1e12;
const api = { requestPluginPermission: async () => true, getFetchLogs: async () => [], pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { kv.set(k, v); } }, getDatabase: async () => ({}) };
const g = createGemTail(api, { now: () => t });
const chatMsgs = []; let wikiSig = 0;
const view = (list) => { if (!HOIST) return list.map((m) => `${m.role}:${m.content}`).join("\n§\n"); const sys = list.filter((m) => m.role === "system").map((m) => m.content).join("\n"); return "SYS:" + sys + "\n§\n" + list.filter((m) => m.role !== "system").map((m) => `${m.role}:${m.content}`).join("\n§\n"); };
let prev = null;
for (let turn = 1; turn <= 14; turn++) {
  chatMsgs.push({ role: "user", memo: "u" + turn, content: `내 말 ${turn}: 그녀에게 다가가 말을 건다. 오늘은 무슨 일이 있었는지 묻는다 ${turn}` });
  const CUT = Number(process.env.CUT || 0), kept = CUT && turn >= CUT ? chatMsgs.slice(6) : chatMsgs;
  let req = [{ role: "system", content: "PRESET 시스템 프롬프트 ".repeat(200) }, ...(CUT && turn >= CUT ? [{ role: "system", content: "[Dusk Story So Far]\nEarlier events...\n- 장면 요약 " + (process.env.STORYCHG && turn >= Number(process.env.STORYCHG) ? "v2" : "v1") }] : []), ...kept.map((m) => ({ ...m }))];
  // 위키(바뀌는 주기: 3턴마다)
  if (turn % WEVERY === 1) wikiSig++;
  req = replaceWikiMarker(req, `<!-- RISUPOT_WIKI_REFERENCE_START -->\n위키 문서 v${wikiSig}\n` + "인물 설명 ".repeat(80), "end", "system");
  // 기억 블록(매 턴 바뀜). VARIANT=nohead: 기억 본문이 비어 섹션만(첫 줄이 [Dusk 아님)
  const mem = (VARIANT === "nohead" && turn % 2 === 0) ? `[Scene plan — hidden direction]\n계획 ${turn}` : `${HEADER}\n- 미나: 기록 ${turn}\n` + "기억 줄 ".repeat(100);
  req = insertBlock(req, mem, "end");
  req = insertTime(req, { date: "2026-01-0" + (turn % 9 + 1), time: "10:00", place: "학교" });
  req = [...req.slice(0, -1), { role: "system", content: `[Dusk Dice]\nRolls: ${turn * 7 % 100}` }, ...req.slice(-1)];
  req = insertOutLen(req, { min: 1500, max: 3000 });
  const chat = { message: [...chatMsgs.map((m) => ({ role: m.role === "user" ? "user" : "char", data: m.content, generationInfo: m.role === "user" ? undefined : { model: MODEL } }))] };
  if (turn === 1) chat.message.unshift({ role: "char", data: "첫 인사", generationInfo: { model: MODEL } });
  if (turn === GAP) t += GAPMIN * 60e3;
  if (turn === REROLL) { await g.apply(req, chat, "c|t", { append: true }); t += 30e3; }
  const out = await g.apply(req, chat, "c|t", { append: true });
  const v = view(out);
  if (prev) { let k = 0; while (k < prev.length && prev[k] === v[k]) k++; const pct = Math.round(k / v.length * 100); const at = v.slice(Math.max(0, k - 30), k + 50).replace(/\n/g, "⏎");
    console.log(`turn ${turn}: prefix ${pct}% of new · ${Math.round(k / prev.length * 100)}% of prev  …${at}…`); }
  if (process.env.DUMP && turn === Number(process.env.DUMP)) console.log(out.map((m,i)=>i+' '+m.role+' '+String(m.content).slice(0,50).replace(/\n/g,'⏎')).join('\n'));
  prev = v; t += 60e3;
  chatMsgs.push({ role: "assistant", memo: "a" + turn, content: `응답 ${turn}: ` + `그녀는 ${turn}번째로 대답했다. `.repeat(60) });
}
