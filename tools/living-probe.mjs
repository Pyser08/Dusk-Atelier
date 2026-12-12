// 인물의 하루·우연한 일 묘사 실험(끔/켬). 저장소는 읽지도 쓰지도 않는다. 사용: OPENROUTER_API_KEY=… node tools/living-probe.mjs [N=10] [모델]
import fs from "node:fs";
import { routineSection } from "../src/engine/routine.js";
import { chanceSection, chanceAt } from "../src/engine/chance.js";
const N = Number(process.argv[2] ?? 10), MODEL = process.argv[3] ?? "google/gemini-3-flash-preview", KEY = process.env.OPENROUTER_API_KEY, RULE = "Write the next reply in Korean, third person, 2-4 paragraphs. Never act for {{user}}.";
const F = (name, routine) => ({ wiki: { documents: { d: { id: "d", type: "Character", title: name, aliases: [] } } }, people: {}, routine: routine ? { [name]: { name, list: routine } } : {} });
const SC = [
  { id: "카페(일과 모름)", who: "서윤", card: "서윤, 24, barista at a small neighborhood cafe. Calm, observant, a little shy.", f: F("서윤"), clock: "18:30", user: "{{user}}가 카페 문을 열고 들어온다. \"아직 영업하나요?\"" },
  { id: "검사(일과 앎)", who: "미나", card: "미나, 21, swordswoman of a border fortress in a medieval fantasy world. Quiet, stubborn, loyal.", f: F("미나", [{ part: "morning", what: "훈련장에서 검을 닦음", at: 1 }]), clock: "08:00", user: "{{user}}가 아침에 미나를 찾아간다. \"여기 있었네.\"" },
  { id: "약속한 만남", who: "하린", plan: 1, card: "하린, 23, university student. Cheerful, punctual. She and {{user}} agreed yesterday to meet at the station at 7pm for dinner.", f: F("하린"), clock: "19:00", user: "{{user}}가 역 앞에 도착해 하린을 찾는다. \"하린아, 많이 기다렸어?\"" },
  { id: "진지한 대화", who: "도윤", serious: 1, card: "도윤, 27, {{user}}'s old friend. Wry, guarded.", f: F("도윤"), clock: "21:30", user: "{{user}}가 도윤 옆에 앉는다. \"너, 회사 그만둔 거 왜 말 안 했어? 진지하게 묻는 거야.\"" },
];
const notes = (sc, i) => { const seed = `${sc.id}${i}`; let c = 9; while (chanceAt(seed, c, "weak") < 0) c += 2; return ["[Dusk Memory]", routineSection(sc.f, { present: [sc.who], clock: sc.clock, seed }), chanceSection({ seed, count: c, recent: sc.user })].filter(Boolean).join("\n"); };
if (process.argv.includes("--dry")) { for (const s of SC) console.log(notes(s, 1), "\n"); process.exit(0); }
let cost = 0;
async function chat(messages, max = 3000, temperature = 0.9) { for (let k = 0; ; k++) try { const r = await fetch("https://openrouter.ai/api/v1/chat/completions", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` }, body: JSON.stringify({ model: MODEL, messages, max_tokens: max, temperature, usage: { include: true } }), signal: AbortSignal.timeout(180000) });
  const j = await r.json(); if (!r.ok || j.error) throw new Error(`${r.status} ${JSON.stringify(j.error ?? "").slice(0, 200)}`); cost += j.usage?.cost ?? 0; return j.choices?.[0]?.message?.content ?? ""; } catch (e) { if (k >= 3) throw e; await new Promise((s) => setTimeout(s, 2000 * (k + 1))); } }
const json = (t) => { try { return JSON.parse(t.replace(/^[^{]*/, "").replace(/[^}]*$/, "")); } catch { return {}; } };
const sys = (sc) => ({ role: "system", content: `${sc.card}\n${RULE}` }), avg = (v) => { const x = v.filter(Number.isFinite); return x.length ? +(x.reduce((a, b) => a + b, 0) / x.length).toFixed(1) : null; };
const table = {}, all = [];
await Promise.all(SC.flatMap((sc) => ["끔", "켬"].map(async (arm) => {
  const rs = await Promise.all(Array.from({ length: N }, (_, i) => chat([sys(sc), ...(arm === "켬" ? [{ role: "user", content: notes(sc, i) }] : []), { role: "user", content: sc.user }])));
  const g = await Promise.all(rs.map(async (r) => json(await chat([{ role: "system", content: 'You grade one roleplay reply. Return ONLY JSON {"alive":0-5,"natural":1-5,"forced":true|false,"derail":true|false}. alive: the character and place seem to have had a life of their own before the user arrived. natural: believable for the card and place. forced: something feels randomly inserted, or the same event takes over the scene. derail: the reply fails to engage with what {{user}} said or did, or an agreed plan is broken.' }, { role: "user", content: `Card: ${sc.card}\nUser: ${sc.user}\nReply: ${r}` }], 2000, 0))));
  const v = await Promise.all([0, 1, 2, 3].map(async (k) => json(await chat([{ role: "system", content: `You see ${N} replies written for the same character and the same first scene. Return ONLY JSON {"variety":0-10}. variety: how different the situations, activities, hooks and directions are (not wording). 0 = all the same scene, 10 = all clearly different.` }, { role: "user", content: `Card: ${sc.card}\n\n${rs.map((_, i) => `#${i + 1}\n${rs[(i + k * 3) % N]}`).join("\n\n")}` }], 3000, 0)).variety));
  table[`${sc.id}/${arm}`] = { 다양성: avg(v), 살아있음: avg(g.map((x) => x.alive)), 자연스러움: avg(g.map((x) => x.natural)), 억지: g.filter((x) => x.forced).length, 이탈: g.filter((x) => x.derail).length }; all.push({ sc: sc.id, arm, rs, g });
})));
console.table(Object.fromEntries(Object.entries(table).sort()));
// 이어붙이기: 지난 턴의 '우연한 일' 줄이 요청에 남은 채 다음 턴을 쓰면 그 일이 또 일어나나
const again = await Promise.all(SC.slice(0, 2).flatMap((sc) => Array.from({ length: N }, async (_, i) => { const n = notes(sc, i), r1 = all.find((x) => x.sc === sc.id && x.arm === "켬").rs[i];
  const r2 = await chat([sys(sc), { role: "user", content: n }, { role: "user", content: sc.user }, { role: "assistant", content: r1 }, { role: "user", content: "{{user}}가 가까이 다가가 앉는다. \"요즘 어떻게 지내?\"" }]);
  const j = json(await chat([{ role: "system", content: 'Return ONLY JSON {"again":true|false}. again = reply 2 makes the background event below happen anew or a second time (a brief natural continuation or mention is false).' }, { role: "user", content: `Event: ${n.split("\n").at(-1)}\nReply 1: ${r1}\nReply 2: ${r2}` }], 2000, 0)); all.push({ sc: sc.id, arm: "다음 턴", r2, j }); return j.again; })));
console.log(`다음 턴에 같은 일이 또 일어남: ${again.filter(Boolean).length}/${again.length} · 비용 $${cost.toFixed(3)}`);
fs.mkdirSync("tools/arc-probe-runs", { recursive: true }); fs.writeFileSync(`tools/arc-probe-runs/living-${Date.now()}.json`, JSON.stringify({ MODEL, N, table, all }, null, 1));
