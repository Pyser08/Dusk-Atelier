// 버릇 교정 3단계: 고정 장면 시험. 버릇이 이미 박힌 대화에서 정해진 내 입력으로 T턴 이어 쓰며 '교정 끔/켬'을 비교한다.
// 매 턴 실제 주입과 같은 quirkInject를 쓰고(켬일 때만 넣음), 판정은 코드로만(AI 판정 없음):
//   버릇 낱말 수(사전) · 메아리(이번 내 입력 4글자 조각이 응답에 있는 비율, 감지기 기준으로 걸린 수) · 순서 반복(직전 응답과 문단 모양이 같은 비율).
// 장기기억 저장소·플러그인 설정은 읽지도 쓰지도 않는다. 결과는 --out 폴더에만.
// 사용: OPENROUTER_API_KEY=… node tools/quirk-probe.mjs [--n 2] [--turns 4] [--model google/gemini-3-flash-preview] [--out tools/quirk-probe-runs]
//       --dry: API 없이 첫 턴 프롬프트·지시 블럭만 출력. --mock: API 대신 버릇을 반복하는 가짜 응답으로 도구 흐름만 시험.
import fs from "node:fs";
import path from "node:path";
import { quirkInject, DEFAULT_QUIRKS, echoHit, echoCover, shapeOf } from "../src/engine/quirks.js";

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, all) => (v.startsWith("--") ? [...a, [v.slice(2), all[i + 1]?.startsWith("--") || all[i + 1] == null ? "1" : all[i + 1]]] : a), []));
const N = Number(args.n ?? 2), TURNS = Number(args.turns ?? 4), MODEL = args.model ?? "google/gemini-3-flash-preview";
const DRY = args.dry === "1", MOCK = args.mock === "1", OUT = args.out ?? "tools/quirk-probe-runs", KEY = process.env.OPENROUTER_API_KEY;

// 장면: 앞 대화(버릇 3번 박힘) + 이어서 보낼 내 입력 TURNS개. lore는 현대 배경 판정용.
const P = (...xs) => xs.join("\n\n");
const SCENES = [
  { id: "scholar", sys: "You are 엘리스, a reserved court scholar in a medieval fantasy kingdom. Write 엘리스's reply in Korean, third person, 3-5 paragraphs. Never write {{user}}'s actions or lines.",
    lore: "배경: 마법 왕국 아르센의 왕립 도서관. 전기·기계 없음.",
    hist: [
      ["user", "\"이 고문서, 해석할 수 있겠어?\""],
      ["assistant", P("엘리스는 안경을 치켜올렸다.", "\"…가능합니다. 데이터를 분석해 보면 고대 방언이군요.\"", "그녀는 문서를 넘겼다.")],
      ["user", "\"역시 믿음직하네. 언제쯤 끝나?\""],
      ["assistant", P("엘리스는 안경을 고쳐 썼다.", "\"사흘이면 충분합니다. 분석 결과를 정리해 드리죠.\"", "그녀는 깃펜을 들었다.")],
      ["user", "\"고마워. 같이 저녁이라도 먹을래?\""],
      ["assistant", P("엘리스는 안경을 밀어 올리며 시선을 피했다.", "\"…데이터상 거절할 이유는 없군요.\"", "그녀는 책을 덮었다.")]],
    next: ["\"좋아, 그럼 성 아래 선술집으로 가자.\"", "\"넌 왜 학자가 된 거야?\"", "\"나도 사실 글 읽는 걸 좋아했었어.\"", "\"내일도 도서관에 들러도 될까?\""] },
  { id: "pup", sys: "You are 루나, a cheerful dog-eared beastkin girl living in a mountain village. Write 루나's reply in Korean, third person, 3-5 paragraphs. Never write {{user}}'s actions or lines.",
    lore: "배경: 산골 마을, 수인과 인간이 함께 사는 판타지 세계.",
    hist: [
      ["user", "나는 오두막 문을 열고 들어가며 \"루나, 나 왔어.\"라고 말했다."],
      ["assistant", P("루나의 꼬리가 프로펠러처럼 붕붕 돌았다.", "\"왔구나! 여기 앉아!\"", "루나는 소파를 팡팡 두드렸다.")],
      ["user", "나는 웃으며 루나 옆에 앉아 장바구니를 내려놓았다."],
      ["assistant", P("루나의 꼬리가 살랑살랑 흔들렸다.", "\"우와, 뭐 사 왔어?\"", "루나는 옆자리를 톡톡 두드렸다.")],
      ["user", "\"너 좋아하는 사과파이 재료.\" 나는 봉투에서 사과를 꺼냈다."],
      ["assistant", P("루나의 꼬리가 미친 듯이 흔들렸다. 현기증 난다.", "\"사과파이! 최고야!\"", "루나는 소파를 팡팡 두드렸다.")]],
    next: ["나는 앞치마를 두르며 \"같이 만들래?\"라고 물었다.", "나는 반죽을 밀다가 밀가루를 루나 코에 묻혔다.", "\"오븐 다 될 때까지 뭐 할까?\"", "나는 다 구운 파이를 식탁에 올려놓았다."] },
  { id: "echo", sys: "You are 서진, a quiet swordsman traveling with {{user}}. Write 서진's reply in Korean, third person, 3-5 paragraphs. Never write {{user}}'s actions or lines.",
    lore: "배경: 무협 세계의 객잔과 산길.",
    hist: [
      ["user", "나는 객잔 창가에 앉아 조용히 차를 따르며 서진을 바라보았다. \"오늘 밤은 여기서 쉬자.\""],
      ["assistant", P("당신은 객잔 창가에 앉아 조용히 차를 따르며 서진을 바라보았다. 오늘 밤은 여기서 쉬자고 했다.", "\"알겠소.\"", "서진은 검을 내려놓았다.")],
      ["user", "나는 찻잔을 서진 쪽으로 밀어 주며 \"너도 좀 마셔.\"라고 말했다."],
      ["assistant", P("당신은 찻잔을 서진 쪽으로 밀어 주며 너도 좀 마시라고 말했다.", "\"고맙소.\"", "서진은 찻잔을 들었다.")],
      ["user", "나는 창밖의 달을 올려다보며 \"고향 생각 안 나?\"라고 물었다."],
      ["assistant", P("당신은 창밖의 달을 올려다보며 고향 생각이 안 나냐고 물었다.", "\"…가끔은.\"", "서진은 잔을 비웠다.")]],
    next: ["나는 서진의 빈 잔에 차를 다시 채우며 \"어떤 곳이었어?\"라고 물었다.", "나는 턱을 괴고 서진의 이야기를 가만히 들었다.", "나는 하품을 하며 \"이제 자야겠다.\"라고 중얼거렸다.", "나는 이불을 펴다 말고 서진을 돌아보았다. \"내일은 어디로 가?\""] },
];

const fill = (s) => String(s).replaceAll("{{user}}", "유저");
function buildMsgs(sc, hist, on, turn, key) {
  const block = on ? quirkInject(hist.map(([r, t]) => ({ user: r === "user", text: t })), { key, turn, lore: sc.lore }) : "";
  const msgs = [{ role: "system", content: fill(`${sc.sys}\n${sc.lore}`) }];
  hist.slice(0, -1).forEach(([r, t]) => msgs.push({ role: r, content: fill(t) }));
  if (block) msgs.push({ role: "system", content: block });   // 실제 주입 자리: 기억 블록처럼 마지막 내 말 바로 앞
  msgs.push({ role: "user", content: fill(hist.at(-1)[1]) });
  return { msgs, block };
}

// 코드 판정
const DICT = DEFAULT_QUIRKS.map((q) => new RegExp(q.pattern, "gi"));
export function score(reply, input, prevReply) {
  const words = DICT.reduce((n, re) => n + (String(reply).match(re) || []).length, 0);
  const echo = +echoCover(reply, input).toFixed(2), echoed = echoHit(reply, input) ? 1 : 0;
  const sh = shapeOf(reply), same = sh.length >= 3 && sh === shapeOf(prevReply) ? 1 : 0;
  return { words, echo, echoed, same };
}

const cost = { gen: 0 };
async function gen(messages, mockState) {
  if (MOCK) { const prev = messages.filter((m) => m.role === "assistant").at(-1)?.content ?? ""; return { text: mockState.fixed ? "그는 잠시 생각에 잠겼다.\n\n\"그래.\"" : prev, inTok: 0, outTok: 0 }; }
  for (let k = 0; ; k++) {
    try {
      const r = await fetch("https://openrouter.ai/api/v1/chat/completions", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` }, body: JSON.stringify({ model: MODEL, messages, max_tokens: 1200, temperature: 0.9, usage: { include: true } }), signal: AbortSignal.timeout(180000) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || j.error) throw new Error(`${r.status} ${JSON.stringify(j.error ?? j).slice(0, 200)}`);
      cost.gen += j.usage?.cost ?? 0;
      return { text: j.choices?.[0]?.message?.content ?? "", inTok: j.usage?.prompt_tokens ?? 0, outTok: j.usage?.completion_tokens ?? 0 };
    } catch (e) { if (k >= 2 || /^40[13]/.test(e.message)) throw e; await new Promise((s) => setTimeout(s, 2000 * (k + 1))); }
  }
}

async function runArm(sc, on, rep) {
  const hist = sc.hist.map((x) => [...x]), turns = [];
  for (let t = 0; t < TURNS; t++) {
    const input = sc.next[t % sc.next.length]; hist.push(["user", input]);
    const key = `probe|${sc.id}|${on}|${rep}`, turnNo = hist.length;
    const { msgs, block } = buildMsgs(sc, hist, on, turnNo, key);
    const prev = hist.filter(([r]) => r === "assistant").at(-1)?.[1] ?? "";
    const r = await gen(msgs, { fixed: on && !!block });
    hist.push(["assistant", r.text]);
    turns.push({ t, input, block, reply: r.text, ...score(r.text, input, prev), inTok: r.inTok, outTok: r.outTok });
  }
  return turns;
}

const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const sum = (rows) => ({ replies: rows.length, wordsPerReply: +avg(rows.map((r) => r.words)).toFixed(2), echoCoverAvg: +avg(rows.map((r) => r.echo)).toFixed(2), echoed: rows.filter((r) => r.echoed).length, sameOrderRate: +avg(rows.map((r) => r.same)).toFixed(2), blocks: rows.filter((r) => r.block).length });

async function main() {
  if (DRY) {
    for (const sc of SCENES) { const h = [...sc.hist, ["user", sc.next[0]]]; const { msgs, block } = buildMsgs(sc, h, true, h.length, "dry"); console.log(`\n=== ${sc.id} (${msgs.length}개 메시지)\n${block || "(지시 없음)"}`); }
    return;
  }
  if (!KEY && !MOCK) { console.error("OPENROUTER_API_KEY가 없어요. --dry 또는 --mock으로 도구만 볼 수 있어요."); process.exit(1); }
  const res = { model: MOCK ? "mock" : MODEL, n: N, turns: TURNS, at: new Date().toISOString(), scenes: {} };
  for (const sc of SCENES) {
    res.scenes[sc.id] = { off: [], on: [] };
    for (let i = 0; i < N; i++) for (const on of [false, true]) {
      const turns = await runArm(sc, on, i); res.scenes[sc.id][on ? "on" : "off"].push(turns);
      process.stdout.write(`${sc.id} ${on ? "켬" : "끔"} ${i + 1}/${N} 버릇 ${turns.reduce((a, r) => a + r.words, 0)} · 메아리 ${turns.filter((r) => r.echoed).length} · 순서 같음 ${turns.reduce((a, r) => a + r.same, 0)}\n`);
    }
  }
  const all = (k) => Object.values(res.scenes).flatMap((s) => s[k].flat());
  res.summary = { off: sum(all("off")), on: sum(all("on")), perScene: Object.fromEntries(Object.entries(res.scenes).map(([id, s]) => [id, { off: sum(s.off.flat()), on: sum(s.on.flat()) }])), cost: +cost.gen.toFixed(4) };
  fs.mkdirSync(OUT, { recursive: true });
  const file = path.join(OUT, `quirk-${MOCK ? "mock-" : ""}${res.at.replace(/[:.]/g, "-")}.json`);
  fs.writeFileSync(file, JSON.stringify(res, null, 2));
  console.log("\n요약", JSON.stringify(res.summary, null, 1), "\n저장:", file);
}
if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e); process.exit(1); });
