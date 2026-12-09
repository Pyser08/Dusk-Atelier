// 12-06 캐시 전체 점검: 실제 훅 함수(이야기 시간·공정·주사위·모듈 안내·기억·위키·이미지 힌트)를 리스 순서대로 엮어 12턴을 보내고,
// "직전 요청이 새 요청 앞부분인가"를 잰다. 호스트(RisuBard Gemini)는 system을 모두 맨 앞으로 모은다고 본다.
import test from "node:test";
import assert from "node:assert/strict";
import { createGemTail } from "../src/data/gemtail.js";
import { insertBlock } from "../src/engine/memoryinject.js";
import { insertTime } from "../src/engine/storytime.js";
import { insertFairness } from "../src/engine/fairplay.js";
import { injectBlock } from "../src/engine/modcompatprompt.js";
import { replaceWikiMarker } from "../src/engine/pot/wiki-retrieval.js";
import { insertHint } from "../src/engine/imghint.js";

const G4 = "https://generativelanguage.googleapis.com/v1beta/models/gemini-4-argon:streamGenerateContent";
const S = (c) => ({ role: "system", content: c });
const chatMsg = (role, i) => ({ role, content: `${role === "user" ? "내 말" : "응답"} ${i} ` + "가나다라마바사 ".repeat(role === "user" ? 5 : 60), memo: `${role[0]}${i}` });
// 리스가 만든 요청: 프리셋 · 대화 · (매 턴 바뀌는 키워드 로어북 묶음 — 마지막 내 말 바로 앞) · 내 말
function risu(n) {
  const hist = []; for (let i = 1; i < n; i++) hist.push(chatMsg("user", i), chatMsg("assistant", i));
  return [S("프리셋 본문 " + "규칙 ".repeat(400)), ...hist, { role: "user", content: `# Additional Information/Rule\n켜진 로어 ${n % 3}: ` + "설정 ".repeat(300) }, chatMsg("user", n)];
}
function hooks(m, n) {
  m = insertTime(m, { date: `2026-05-${10 + n}`, time: "08:00", place: "학교" });
  m = insertFairness(m, { dice: { rolls: [n * 7 % 100], cuts: [], mode: "reinterpret", hint: "", prev: [] } });
  m = injectBlock(m, "[Dusk · module images]\n모듈 이미지 목록(고정)");
  m = insertBlock(m, `[Dusk Memory]\n기억 ${n}: ` + "사건 ".repeat(200), "end");
  m = replaceWikiMarker(m, `[RISUPOT WIKI]\n위키 ${n}`, "end");
  m = insertHint(m, `[Dusk · image hint]\n힌트 ${n}`);
  return m;
}
const host = (m) => m.filter((x) => x.role === "system").map((x) => x.content).join("\n\n") + "\n\n" + m.filter((x) => x.role !== "system").map((x) => `<${x.role}>${x.content}`).join("");
const prefix = (a, b) => { let k = 0; while (k < a.length && a[k] === b[k]) k++; return k; };

async function run(model, turns = 12) {
  let t = 1e6; const outs = [];
  const g = createGemTail({ bardWiki: { getDocuments() {} }, requestPluginPermission: async () => true, getFetchLogs: async () => [{ url: model, body: `{"contents":"[Dusk Memory] x"}`, response: "", timestamp: Date.now() }], pluginStorage: { getItem: async () => null, setItem: async () => {} } });
  let info = null; g.setOnSent((x) => { info = x; });
  for (let n = 1; n <= turns; n++) { t += 10; outs.push(host(await g.apply(hooks(risu(n), n), {}, "sim"))); outs.info = [...(outs.info ?? []), info?.moved]; await new Promise((r) => setTimeout(r, 3)); }
  return outs;
}

test("캐시 시뮬레이션(Gemini 4 이어붙이기): 3턴째부터 직전 요청 전체(끝 2,050토큰 이내 빼고)가 새 요청 앞부분", async () => {
  const o = await run(G4), bad = [];
  for (let i = 3; i < o.length; i++) { const k = prefix(o[i - 1], o[i]), rest = o[i - 1].length - k; if (rest > 3000) bad.push(`${i + 1}턴: 직전 ${o[i - 1].length}자 중 ${k}자만 같음 → “${o[i - 1].slice(k, k + 60)}” / “${o[i].slice(k, k + 60)}”`); }
  assert.deepEqual(bad, []);
});

const G3 = G4.replace("gemini-4-argon", "gemini-3.8-flash");
test("캐시 시뮬레이션(Gemini 3): 매 턴 앞부분이 직전 요청의 대화 끝 근처까지 같다(제자리 되돌리기 1번 빼고)", async () => {
  const o = await run(G3), bad = [];
  for (let i = 3; i < o.length; i++) { const k = prefix(o[i - 1], o[i]), last = o[i - 1].lastIndexOf("<assistant>"); if (k < last) bad.push(`${i + 1}턴: ${k}자에서 갈라짐(직전 마지막 응답은 ${last}자) “${o[i].slice(k, k + 50)}”`); }
  // 12-09: 안 바뀌는 모듈 안내를 제자리로 되돌리는 건 캐시가 식은 턴에만 → 이어지는 동안엔 한 번도 안 깨진다
  assert.deepEqual(bad, []);
});
test("캐시 시뮬레이션(다른 모델·맞춤 없음, system을 제자리에 두는 호스트): 앞부분이 직전 대화 끝까지 같다", async () => {
  const inline = (m) => m.map((x) => `<${x.role}>${x.content}`).join("");
  const o = []; for (let n = 1; n <= 12; n++) o.push(inline(hooks(risu(n), n))); const bad = [];
  for (let i = 1; i < o.length; i++) { const k = prefix(o[i - 1], o[i]), last = o[i - 1].lastIndexOf("<assistant>"); if (k < last) bad.push(`${i + 1}턴: ${k}자 “${o[i].slice(k, k + 50)}”`); }
  assert.deepEqual(bad, []);
});
test("오래 쉬면(10분 넘게) 이어붙이기 장부를 새로 시작해 쌓인 글을 다시 보내지 않는다", async () => {
  let clock = Date.now(), info = null;
  const g = createGemTail({ requestPluginPermission: async () => true, getFetchLogs: async () => [{ url: G4, body: `{"contents":"[Dusk Memory] x"}`, response: "", timestamp: clock }], pluginStorage: { getItem: async () => null, setItem: async () => {} } }, { now: () => clock });
  g.setOnSent((x) => { info = x; });
  const lens = [];
  for (let n = 1; n <= 6; n++) { clock += n === 6 ? 11 * 60e3 : 30e3; const o = await g.apply(hooks(risu(n), n), {}, "cold"); lens.push(o.reduce((a, m) => a + String(m.content).length, 0)); }
  assert.equal(info.append.reset, true); assert.match(info.append.why, /쉬어/);
  assert.ok(lens[5] < lens[4], `쉬고 난 턴이 더 짧아야: ${lens.join(",")}`);
});
import { stickyUntil, trimUntil } from "../src/engine/historytrim.js";
test("쉬고 온 턴엔 옛 대화를 남길 턴 수에 딱 맞춰 뺀다(묶음 단위로 남기지 않음), 쉬지 않으면 경계 그대로", () => {
  const msgs = []; for (let i = 0; i < 38; i++) msgs.push({ role: i % 2 ? "char" : "user", data: `m${i}` });   // 내 말 19개
  const o = { keepTurns: 10, coveredAt: 99 }, ideal = trimUntil(msgs, { ...o, step: 10 }), tight = trimUntil(msgs, { ...o, step: 1 });
  assert.ok(tight > ideal);
  const first = stickyUntil(msgs, { ideal, tight, held: null, keep: 10 }); assert.equal(first.until, ideal, "첫 요청은 예전처럼");
  assert.equal(stickyUntil(msgs, { ideal, tight, held: ideal, gapMs: 60e3, keep: 10 }).why, "hold");
  const cold = stickyUntil(msgs, { ideal, tight, held: ideal, gapMs: 11 * 60e3, keep: 10 }); assert.deepEqual([cold.until, cold.why], [tight, "cold"]);
  assert.equal(stickyUntil(msgs, { ideal, tight, held: tight, gapMs: 60e3, keep: 10 }).why, "same", "딱 맞춘 뒤엔 그대로");
});

// 12-09 사용자 결정: Gemini 3도 이어붙이기. 단 PDF 모드로 보낼 턴은 빼서 지난 턴 메모가 PDF에 들어가지 않게(쪽 수·값이 안 늘게)
test("Gemini 3: 이어붙이기 켜짐, PDF 모드 켠 채팅은 이어붙이기 안 함", async () => {
  const mk = () => { let t = 1e6; const g = createGemTail({ bardWiki: { getDocuments() {} }, requestPluginPermission: async () => true, getFetchLogs: async () => [{ url: G3, body: `{"contents":"[Dusk Memory] x"}`, response: "", timestamp: Date.now() }], pluginStorage: { getItem: async () => null, setItem: async () => {} } }, { now: () => (t += 1000) }); const seen = []; g.setOnSent((x) => seen.push(x?.append?.on ?? null)); return { g, seen }; };
  const a = mk(); for (let n = 1; n <= 5; n++) { await a.g.apply(hooks(risu(n), n), {}, "g3"); await new Promise((r) => setTimeout(r, 3)); }
  assert.equal(a.seen.at(-1), true, `글 모드: ${a.seen}`);
  const b = mk(); for (let n = 1; n <= 5; n++) { await b.g.apply(hooks(risu(n), n), {}, "g3pdf", { pdf: true }); await new Promise((r) => setTimeout(r, 3)); }
  assert.deepEqual(b.seen.slice(1, 3), [false, false], `PDF 모드: ${b.seen}`);   // 그 뒤는 시험 기록에 PDF가 안 남아 이 채팅이 글로 바뀐(pdfBlocked) 턴 — 그땐 이어붙이기가 맞다
});
