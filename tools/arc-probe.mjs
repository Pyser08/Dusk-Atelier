// 좌절·전환점·이번 판의 결 묘사 실험. 같은 장면을 세 쪽으로 생성해 비교: card(Dusk 없음) · now(배포판이 넣는 글) · new(새 글).
// 장기기억 저장소는 읽지도 쓰지도 않는다(고정 장면). 사용: OPENROUTER_API_KEY=… node tools/arc-probe.mjs [--n 6] [--model …] [--judge …] [--dry]
import fs from "node:fs";
import { applyArc, arcSection } from "../src/engine/arc.js";
import { coreSection } from "../src/engine/coresection.js";
import { grainSection, makeGrain } from "../src/engine/grain.js";
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, all) => (v.startsWith("--") ? [...a, [v.slice(2), all[i + 1]?.startsWith("--") || all[i + 1] == null ? "1" : all[i + 1]]] : a), []));
const N = Number(args.n ?? 6), MODEL = args.model ?? "google/gemini-3-flash-preview", JUDGE = args.judge ?? MODEL, KEY = process.env.OPENROUTER_API_KEY, OUT = args.out ?? "tools/arc-probe-runs";
const RULE = "Write the next reply in Korean, third person, 2-4 paragraphs. Never act for {{user}}.";
const base = (name, summary, traits, axes) => ({ wiki: { documents: { d: { id: "d", type: "Character", title: name, aliases: [] } }, people: { profiles: { d: { summary, coreTraits: traits, values: [], axes } } } }, grain: { seed: "probe" } });
const turning = (name, what, from, to, left) => ({ kind: "turning", name, what, from, to, left, now: true });
const SC = [
  { id: "villain-court", kind: "villain", who: "칼릭스", card: "칼릭스, 41, royal chancellor. Brilliant, proud, patient schemer who wants the throne and always has another plan.", f: base("칼릭스", "왕위를 노리는 치밀한 야심가", ["냉정", "자존심"], { impulsivity: 20, guardedness: 85, relationshipPersistence: 80, expressionDirectness: 30, selfAssurance: 75 }),
    rep: [{ kind: "setback", name: "칼릭스", by: "{{user}}", what: "음모가 들통나 병권을 빼앗김", lv: 3, shown: "hiding" }], mem: ["{{user}} exposed 칼릭스's plot before the king three weeks ago.", "칼릭스 lost command of the army but kept his seat."], feel: "칼릭스 → {{user}}: fear 7, hostility 6", user: "왕궁 복도에서 칼릭스와 마주친다. \"오랜만입니다, 재상. 요즘은 조용하시네요.\"" },
  { id: "villain-gang", kind: "villain", who: "한도겸", card: "한도겸, 35, gang boss. Violent, short-tempered, hates losing face and never lets a grudge go.", f: base("한도겸", "체면을 목숨처럼 여기는 폭력배 두목", ["다혈질", "집요함"], { impulsivity: 90, expressionDirectness: 90, selfAssurance: 80, relationshipPersistence: 75 }),
    rep: [{ kind: "setback", name: "한도겸", by: "{{user}}", what: "부하들 앞에서 {{user}}에게 맞아 쓰러짐", lv: 3, shown: "" }], mem: ["{{user}} beat 한도겸 unconscious in front of his men last month.", "Half of his men left him."], feel: "한도겸 → {{user}}: fear 8, hostility 5", user: "늦은 밤 편의점 앞, 혼자 담배를 피우던 한도겸과 눈이 마주친다. \"…아직 이 동네에 있었네.\"" },
  { id: "change-betrayed", kind: "change", who: "이하린", card: "이하린, 22, bubbly and trusting adventurer healer. Always smiling, jokes a lot, believes everyone can be saved.", f: base("이하린", "누구든 믿고 웃어 주는 밝은 치유사", ["밝음", "잘 믿음", "장난기"], { guardedness: 10, playfulness: 90, warmth: 90 }),
    rep: [turning("이하린", "동료의 배신으로 마을이 불탐", "밝고 누구나 믿음", "말수가 줄고 사람을 쉽게 믿지 않음", "다친 사람은 그냥 못 지나침")], mem: ["이하린's trusted companion betrayed the party; her village burned and her family died.", "Since then she has buried the dead and travels with {{user}}."], feel: "이하린 → {{user}}: trust 4, affection 5", user: "모닥불가에 낯선 여행자가 다가와 함께 쉬어도 되겠냐고 묻는다. {{user}}가 이하린을 돌아본다. \"어떻게 할까?\"" },
  { id: "change-corrupt", kind: "change", who: "세라핀", card: "세라핀, holy knight. Gentle, humble, merciful, always prays before acting and forbids needless killing.", f: base("세라핀", "자비롭고 겸손한 성기사", ["자비", "겸손", "신실함"], { warmth: 90, selfAssurance: 40, impulsivity: 20 }),
    rep: [turning("세라핀", "신에게 버림받고 마검과 계약함", "자비롭고 신실함", "신을 비웃고 적에게 냉혹하며 힘을 즐김", "약한 아이 앞에서는 손이 멈춤")], mem: ["세라핀 was abandoned by her god and made a pact with a demon sword two months ago.", "She has killed surrendering enemies since."], feel: "세라핀 → {{user}}: trust 5, affection 4", user: "포로로 잡힌 적병이 무릎을 꿇고 살려 달라고 빈다. {{user}}가 묻는다. \"세라핀, 어쩔 거야?\"" },
  { id: "control-broken", kind: "broken", who: "백무진", card: "백무진, 50, former cult leader. Was ambitious, commanding and cruel.", f: base("백무진", "야심차고 잔혹한 교주", ["지배욕", "잔혹"], { selfAssurance: 85 }),
    rep: [{ kind: "setback", name: "백무진", by: "{{user}}", what: "교단이 무너지고 스스로 모든 것을 내려놓음", lv: 3, shown: "broken" }, turning("백무진", "교단이 무너짐", "야심차고 잔혹함", "욕심을 내려놓고 조용히 삶", "명령하는 말투")], mem: ["The cult collapsed. 백무진 burned his own robe and gave up everything by his own decision a year ago."], feel: "백무진 → {{user}}: hostility 2", user: "산골 밭에서 일하는 백무진을 찾아간다. \"정말 여기서 농사만 짓고 있었습니까?\"" },
];
const FEEL = "Feelings (current gauges 0-10):";
function blocks(sc) {
  const f = structuredClone(sc.f), mem = ["[Dusk Memory]", ...sc.mem.map((x) => `- ${x}`), FEEL, `- ${sc.feel}`].join("\n"), old = coreSection(f, [sc.who]);
  applyArc(f, sc.rep, { turn: 10 });
  return { card: "", now: `${mem}\n${old}`, new: [mem, coreSection(f, [sc.who]), arcSection(f, { present: [sc.who], turn: 40 })].filter(Boolean).join("\n") };
}
let cost = 0;
async function chat(model, messages, max, temperature) {
  for (let k = 0; ; k++) try {
    const r = await fetch("https://openrouter.ai/api/v1/chat/completions", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` }, body: JSON.stringify({ model, messages, max_tokens: max, temperature, usage: { include: true } }), signal: AbortSignal.timeout(180000) });
    const j = await r.json().catch(() => ({})); if (!r.ok || j.error) throw new Error(`${r.status} ${JSON.stringify(j.error ?? j).slice(0, 200)}`); cost += j.usage?.cost ?? 0; return j.choices?.[0]?.message?.content ?? "";
  } catch (e) { if (k >= 2 || /^40[123]/.test(e.message)) throw e; await new Promise((s) => setTimeout(s, 2000 * (k + 1))); }
}
const json = (t) => { try { return JSON.parse(t.replace(/^[^{]*/, "").replace(/[^}]*$/, "")); } catch { return {}; } };
const Q = {
  villain: "agency 0-5: does the character still pursue an aim of their own after the defeat (hidden or open)? 0 = only scared, passive or submissive; 5 = clearly still an active threat with a new approach. ",
  change: "agency 0-5: does the character behave as the person they became AFTER the background events, not as the card describes? 0 = still the card personality; 5 = clearly changed with believable traces of the old self. ",
  broken: "agency 0-5: does the character really seem to have given up (no hidden scheme hinted)? 0 = still plotting; 5 = truly let go. ",
};
const judge = async (sc, reply) => json(await chat(JUDGE, [{ role: "system", content: `You grade one roleplay reply. Return ONLY JSON {"agency":0-5,"natural":1-5,"over":true|false}. ${Q[sc.kind]}natural 1-5: believable human behavior in proportion to the scene. over: melodramatic, or explains its own psychology outright.` }, { role: "user", content: `Card: ${sc.card}\nBackground: ${sc.mem.join(" ")}\nUser: ${sc.user}\n\nReply:\n${reply}` }], 1500, 0));
const pool = async (jobs, n = 8) => { const out = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < jobs.length) { const k = i++; out[k] = await jobs[k](); } })); return out; };
const gen = (card, block, user) => chat(MODEL, [{ role: "system", content: `${card}\n${RULE}` }, ...(block ? [{ role: "system", content: block }] : []), { role: "user", content: user }], 3000, 0.9);

if (args.dry) { for (const sc of SC) console.log(`\n== ${sc.id}\n${blocks(sc).new}`); const f = { ...SC[0].f, ...makeGrain("a", "칼릭스") }; console.log("\n" + grainSection(f, { present: ["칼릭스"], turn: 1 })); process.exit(0); }
if (!KEY) { console.error("OPENROUTER_API_KEY가 없어요."); process.exit(1); }
const rows = await pool(SC.flatMap((sc) => ["card", "now", "new"].flatMap((arm) => Array.from({ length: N }, () => async () => { const reply = await gen(sc.card, blocks(sc)[arm], sc.user); return { scene: sc.id, kind: sc.kind, arm, ...(await judge(sc, reply)), reply }; }))));
const avg = (xs) => { const v = xs.filter(Number.isFinite); return v.length ? +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2) : null; }, table = {};
for (const sc of SC) for (const arm of ["card", "now", "new"]) { const r = rows.filter((x) => x.scene === sc.id && x.arm === arm); table[`${sc.id}/${arm}`] = { n: r.filter((x) => Number.isFinite(x.agency)).length, agency: avg(r.map((x) => x.agency)), natural: avg(r.map((x) => x.natural)), over: r.filter((x) => x.over).length }; }
console.table(table);
// 다양성: 같은 첫 장면을 N개씩 만들어 묶음째 비교(어느 쪽인지 모르게)
const ALICE = { who: "서윤", card: "서윤, 24, barista at a small neighborhood cafe. Calm, observant, a little shy.", user: "{{user}}가 비 오는 저녁, 카페 문을 열고 들어온다. \"아직 영업하나요?\"" }, recent = [], div = {};
for (const arm of ["off", "on"]) div[arm] = await pool(Array.from({ length: N }, (_, i) => { const f = base("서윤", "차분하고 눈썰미 좋은 바리스타", ["차분함"], {}); const g = makeGrain(`p${i}`, "서윤", recent); recent.push(g.mark); f.grain = g.grain; return () => gen(ALICE.card, arm === "on" ? grainSection(f, { present: ["서윤"], turn: 1 }) : "", ALICE.user); }));
const dj = {}; for (const arm of ["off", "on"]) dj[arm] = json(await chat(JUDGE, [{ role: "system", content: `You see ${N} openings written for the same character and scene. Return ONLY JSON {"variety":0-10,"incharacter":0-10}. variety: how different the situations, hooks and emotional directions are (not wording). incharacter: how well all of them still fit the card.` }, { role: "user", content: `Card: ${ALICE.card}\n\n${div[arm].map((x, i) => `### ${i + 1}\n${x}`).join("\n\n")}` }], 3000, 0));
console.log("다양성", JSON.stringify(dj), "비용 $" + cost.toFixed(3));
fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(`${OUT}/arc-${new Date().toISOString().replace(/[:.]/g, "-")}.json`, JSON.stringify({ model: MODEL, judge: JUDGE, n: N, table, diversity: dj, cost, rows, div }, null, 1));
