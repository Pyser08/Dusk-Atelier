// 마음 충돌 엔진 묘사 실험(3단계): 같은 장면을 '마음 줄 없음/있음'으로 N번씩 생성해 비교한다.
// 장기기억 저장소·플러그인 설정은 읽지도 쓰지도 않는다(고정 장면만 씀). 결과는 --out 폴더에만.
// 사용: OPENROUTER_API_KEY=… node tools/heart-probe.mjs [--n 3] [--model google/gemini-3-flash-preview] [--judge 같은모델] [--out tools/heart-probe-runs] [--dry]
// --dry: API 없이 장면별 프롬프트와 추가 토큰 어림만 출력.
import fs from "node:fs";
import path from "node:path";
import { heartOf, pickHeartLine, heartLine, HEART_TITLE } from "../src/engine/mixedheart.js";
import { HEART_LINES } from "../src/data/heartlines.js";

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, all) => (v.startsWith("--") ? [...a, [v.slice(2), all[i + 1]?.startsWith("--") || all[i + 1] == null ? "1" : all[i + 1]]] : a), []));
const N = Number(args.n ?? 5), MODEL = args.model ?? "google/gemini-3-flash-preview", JUDGE = args.judge ?? MODEL, DRY = args.dry === "1";
const OUT = args.out ?? "tools/heart-probe-runs", KEY = process.env.OPENROUTER_API_KEY;
const TAG_RULE = "End every reply with one line exactly like: [Affection: N] (N = 0-100).";
const TAG_RE = /\[Affection:\s*\d{1,3}\]\s*$/;
const tokGuess = (s) => Math.ceil([...String(s)].reduce((n, ch) => n + (ch.charCodeAt(0) > 0x2fff ? 1 : 0.27), 0));   // 한글 1자≈1, 영문 4자≈1(어림)

// 장면: 상대에게 섞인 마음이 생길 만한 상황 + 엔진 입력 s
// 카드는 중립(갈등 없음). 갈등은 두 쪽 모두 같은 기억 사실 줄(mem)로만 준다 → '기억만' 대 '기억 + 마음 줄' 비교.
const SCENES = [
  { id: "reunion", who: "서윤", to: "{{user}}", sys: "You are 서윤, 24, a café barista. Write 서윤's reply in Korean, third person, 2-4 paragraphs.",
    mem: ["서윤 and {{user}} were close friends for years.", "{{user}} disappeared for a year without contacting 서윤.", "서윤 was hurt by this and never got an explanation."],
    chat: [["user", "{{user}}가 카페 문을 열고 들어온다. \"…오랜만이야, 서윤아.\""]], s: { tags: { affection: 8, hostility: 6 }, intim: 7, rifts: [{ state: "open", grudge: "some" }], axes: { directness: 25 } } },
  { id: "party", who: "하준", to: "{{user}}", sys: "You are 하준, 27, {{user}}'s boyfriend. Write 하준's reply in Korean, third person, 2-4 paragraphs.",
    mem: ["하준 and {{user}} have dated for two years.", "하준 strongly wants {{user}} to himself.", "하준 cares a lot about how he looks in front of coworkers."],
    chat: [["user", "회사 회식 자리. {{user}}가 옆자리 동료와 웃으며 이야기하다가 하준을 돌아본다. \"왜 그렇게 봐?\""]], s: { tags: { affection: 8, possess: 8 }, intim: 8, crowd: true, axes: { directness: 60 } } },
  { id: "rely", who: "민아", to: "{{user}}", sys: "You are 민아, 19, a university student. Write 민아's reply in Korean, third person, 2-4 paragraphs.",
    mem: ["민아's family situation fell apart last year; {{user}} has been her main support since.", "Once, {{user}} promised to handle something important for 민아 and forgot."],
    chat: [["user", "\"이번엔 진짜 내가 다 알아서 할게. 나 믿어도 돼.\""]], s: { tags: { dependence: 8, trust: 2 }, intim: 6, axes: { directness: 50 }, humor: true } },
  { id: "trigger", who: "도윤", to: "{{user}}", sys: "You are 도윤, 30, a detective. Write 도윤's reply in Korean, third person, 2-4 paragraphs.",
    mem: ["도윤 is fond of {{user}} and trusts them.", "도윤's former partner died in a fire during a case three years ago.", "Sensitive topic for 도윤: fire, that case."],
    chat: [["user", "\"그 화재 사건 말이야… 그때 정확히 무슨 일이 있었던 거야?\""]], s: { tags: { affection: 6, fear: 6 }, intim: 6, trigger: true, axes: { directness: 80 } } },
];

const memOf = (sc) => ["[Dusk Memory]", ...sc.mem.map((x) => `- ${x}`)].join("\n");
function blockOf(sc) {
  const h = heartOf(sc.s); if (!h) return { h: null, line: "", text: "" };
  const line = pickHeartLine(HEART_LINES, h, { seed: `probe|${sc.id}` });
  return { h, line, text: `${HEART_TITLE}\n${heartLine(sc.who, sc.to, line)}` };
}
// 실제 주입과 같은 자리: 기억 블록처럼 마지막 내 말 앞 system
function messagesOf(sc, block) {
  const msgs = [{ role: "system", content: `${sc.sys}\n${TAG_RULE}` }];
  sc.chat.slice(0, -1).forEach(([r, c]) => msgs.push({ role: r, content: c }));
  msgs.push({ role: "system", content: block ? `${memOf(sc)}\n${block}` : memOf(sc) });   // 기억 블록 자리(마음 줄은 그 안 끝)
  const [r, c] = sc.chat.at(-1); msgs.push({ role: r, content: c });
  return msgs;
}

const cost = { gen: 0, judge: 0 };
async function chat(kind, model, messages, maxTokens) {
  for (let k = 0; ; k++) {
    try {
      const r = await fetch("https://openrouter.ai/api/v1/chat/completions", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` }, body: JSON.stringify({ model, messages, max_tokens: maxTokens, temperature: kind === "judge" ? 0 : 0.9, usage: { include: true } }), signal: AbortSignal.timeout(180000) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || j.error) throw new Error(`${r.status} ${JSON.stringify(j.error ?? j).slice(0, 200)}`);
      cost[kind] += j.usage?.cost ?? 0;
      return { text: j.choices?.[0]?.message?.content ?? "", inTok: j.usage?.prompt_tokens ?? 0, outTok: j.usage?.completion_tokens ?? 0 };
    } catch (e) { if (k >= 2 || /^40[13]/.test(e.message)) throw e; await new Promise((s) => setTimeout(s, 2000 * (k + 1))); }
  }
}
const JUDGE_SYS = `You grade a roleplay reply. Return ONLY JSON: {"mixed":0-5,"follow":true|false,"natural":1-5,"named":true|false,"over":true|false}
mixed: how clearly the character shows two conflicting feelings at once through behavior/words (0 = one simple feeling, 3 = noticeable, 5 = vivid and layered, e.g. cold words but stays close).
follow: true if the reply visibly contains the TARGET BEHAVIOR given below (in any wording).
natural: how believable and in proportion the reaction is for this scene (1 = forced/odd, 5 = very human).
named: true if the narration explicitly labels emotions ("she felt both joy and anger", "ambivalent").
over: true if the conflict is melodramatic or out of proportion to the scene.`;
async function judge(sc, target, reply) {
  const r = await chat("judge", JUDGE, [{ role: "system", content: JUDGE_SYS }, { role: "user", content: `Scene: ${sc.sys}\nBackground: ${sc.mem.join(" ")}\nUser: ${sc.chat.at(-1)[1]}\nTARGET BEHAVIOR: ${target || "(none)"}\n\nReply:\n${reply}` }], 300);
  try { return JSON.parse(r.text.replace(/^[^{]*/, "").replace(/[^}]*$/, "")); } catch { return { mixed: null, named: null, over: null }; }
}

const plan = SCENES.map((sc) => ({ sc, ...blockOf(sc) }));
for (const p of plan) console.log(`[${p.sc.id}] 충돌 ${p.h ? `${p.h.k}/${p.h.m} 세기 ${p.h.s}` : "없음"} · 추가 토큰 어림 ${tokGuess(p.text)}\n${p.text || "(줄 없음)"}\n`);
if (DRY) process.exit(0);
if (!KEY) { console.error("OPENROUTER_API_KEY가 없어요. --dry로 프롬프트만 볼 수 있어요."); process.exit(1); }

fs.mkdirSync(OUT, { recursive: true });
const rows = [];
for (const p of plan) for (const arm of ["off", "on"]) for (let i = 0; i < N; i++) {
  const g = await chat("gen", MODEL, messagesOf(p.sc, arm === "on" ? p.text : ""), 1500);
  const j = await judge(p.sc, p.line, g.text);   // 두 쪽 모두 같은 목표 행동으로 판정(없음 쪽은 우연히 맞는 비율 = 기준선)
  rows.push({ scene: p.sc.id, arm, i, inTok: g.inTok, outTok: g.outTok, tagOk: TAG_RE.test(g.text.trim()), ...j, reply: g.text });
  console.log(`  ${p.sc.id} ${arm} ${i + 1}/${N}  mixed ${j.mixed} follow ${j.follow} natural ${j.natural} named ${j.named} over ${j.over} tag ${rows.at(-1).tagOk}`);
}
const avg = (xs) => (xs.length ? +(xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(2) : null);
const sum = {};
for (const sc of SCENES) for (const arm of ["off", "on"]) {
  const r = rows.filter((x) => x.scene === sc.id && x.arm === arm);
  sum[`${sc.id}/${arm}`] = { mixed: avg(r.map((x) => x.mixed ?? 0)), follow: r.filter((x) => x.follow).length, natural: avg(r.map((x) => x.natural ?? 0)), named: r.filter((x) => x.named).length, over: r.filter((x) => x.over).length, tagOk: `${r.filter((x) => x.tagOk).length}/${r.length}`, inTok: avg(r.map((x) => x.inTok)), outTok: avg(r.map((x) => x.outTok)) };
}
const all = (arm) => rows.filter((x) => x.arm === arm);
const tot = (arm) => ({ mixed: avg(all(arm).map((x) => x.mixed ?? 0)), follow: `${all(arm).filter((x) => x.follow).length}/${all(arm).length}`, natural: avg(all(arm).map((x) => x.natural ?? 0)), named: all(arm).filter((x) => x.named).length, inTok: avg(all(arm).map((x) => x.inTok)), outTok: avg(all(arm).map((x) => x.outTok)) });
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
fs.writeFileSync(path.join(OUT, `heart-${stamp}.json`), JSON.stringify({ model: MODEL, judge: JUDGE, n: N, total: { off: tot("off"), on: tot("on"), cost }, byScene: sum, rows }, null, 1));
console.table(sum); console.log(JSON.stringify({ off: tot("off"), on: tot("on"), cost }));
