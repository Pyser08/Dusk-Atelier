// 신고 #168: 바드위키(리스바드) 설정별 Gemini 4 이어붙이기 시뮬. 대화 자르기·위키 자리는 리스바드 실제 코드, 글은 만든 것. 실제 모델 적중은 아님
// 실행: node tools/sim/bardwiki-cache.mjs  (시험판은 HandOff/reports/168-bardwiki-anchor.patch를 적용한 뒤 다시 실행해 비교)
let LORE = 0;
import { createRequire } from "node:module";
import { createGemTail as now } from "../../src/data/gemtail.js";
const { build } = createRequire("/opt/npm-tools/node_modules/")("esbuild");
const RB = process.env.RISUBARD ?? new URL("../../../RisuBard", import.meta.url).pathname;
const b = await build({ entryPoints: [`${RB}/src/ts/risubard/narrativeContext.ts`], bundle: true, write: false, format: "esm", platform: "node", logLevel: "error" });
const { selectNarrativeWorkingMessages: pick, cacheStableWorkingMessageStep: step, insertBeforeLatestUserMessage: ins } = await import("data:text/javascript;base64," + Buffer.from(b.outputFiles[0].text).toString("base64"));
const rnd = (s) => () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
const W = "하늘 바다 검은 문장 걸음 약속 노을 창문 기억 편지 조용한 시선 골목 겨울 손끝 이야기 흔들리는 대답 천천히 숨결".split(" ");
const txt = (seed, chars) => { const r = rnd(seed + 7); let o = ""; while (o.length < chars) o += W[Math.floor(r() * W.length)] + (r() < .08 ? ".\n" : " "); return o; };
const tok = (n) => Math.round(n / 2);
const wire = (l) => { const o = [["sys", l.filter((m) => m.role === "system").map((m) => m.content).join("\n\n")]]; for (const m of l) { if (m.role === "system") continue; const p = o.at(-1); if (p[0] === m.role) p[1] += "\n\n" + m.content; else o.push([m.role, m.content]); } return o.map(([r, t]) => `<${r}>${t}`).join(""); };
const common = (a, b) => { let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++; return i; };
async function run(make, { user, stable, wiki }) {
  const kv = new Map(), g = make?.({ pluginStorage: { getItem: async (k) => kv.get(k) ?? null, setItem: async (k, v) => { kv.set(k, v); } }, getDatabase: async () => ({}) }, {});
  let info; g?.setOnSent?.((x) => { info = x; });
  const all = [], add = (t) => all.push({ role: "char", data: txt(t * 2, 2600), chatId: "a" + t, generationInfo: { model: "gemini-4-carbon" } }, { role: "user", data: `(${t}) ` + txt(t * 2 + 1, 120), chatId: "u" + t });
  for (let i = 0; i < 13; i++) add(i);
  let prev = null, hit = 0, inp = 0, fresh = 0, max = 0; const N = 40, rests = [];
  for (let t = 13; t < 13 + N; t++) {
    add(t); const win = pick(all, 12, user, true, false, stable ? step(12) : 1);
    const hist = win.map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.data, memo: m.chatId }));
    const docs = [0, 1, 2, 3, Math.floor(t / 3) % 9 + 4, t % 11 + 13].map((d) => `## 문서 ${d}\n` + txt(7000 + d, wiki / 6)).join("\n\n"), w = { role: "system", content: "[바드위키 기억]\n" + docs }, L0 = LORE ? [{ role: "system", content: txt(90000 + t, LORE) }] : [];
    let req = [{ role: "system", content: txt(9999, 24000) }, ...(wiki && !stable ? [w] : []),  { role: "user", content: "[Start]" }, ...hist, { role: "system", content: "짧은 지침" }]; req = ins(req, [...(wiki && stable ? [w] : []), ...L0]);
    let list = req; if (g) { const out = await g.apply(req, { message: [...all] }, "c|t", {}); list = Array.isArray(out) ? out : out?.messages ?? req; }
    const s = wire(list), L = tok(s.length); let c = 0; if (prev) { const k = common(prev, s), rest = tok(prev.length - k); rests.push(rest); if (rest <= 2050) { hit++; c = tok(k); } } prev = s; inp += L; fresh += L - c; max = Math.max(max, L);
  }
  return `${hit}/${N - 1} · 입력 ${Math.round(inp / N)} (최대 ${max}) · 새로 읽는 양 ${Math.round(fresh / N)} · 블럭 ${info?.append?.blocks ?? "-"} · 남은 끝 ${rests.slice(0, 8)}`;
}
const MODES = [["내 말 끔·친화 켬(168 추정)", { user: false, stable: true }], ["내 말 켬·친화 켬", { user: true, stable: true }], ["내 말 끔·친화 끔", { user: false, stable: false }]];
// wiki 0 = 위키 끔. 위키 자리: 친화 켬 = 마지막 내 말 앞, 친화 끔 = 대화 앞
for (const [tag, wiki, l] of [["위키 6000자", 6000, 0], ["위키 20000자", 20000, 0], ["위키 끔", 0, 0], ["위키 끔 + 바뀌는 글 8000자", 0, 8000]]) { LORE = l; for (const [nm, o] of MODES) console.log(`[${tag}] ${nm}: ${await run(now, { ...o, wiki })}`); }
