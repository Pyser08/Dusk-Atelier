// 기록기 1단계가 좌절·전환점 줄을 제대로 뽑는지(실제 지침 그대로, 모델만 실제 호출). OPENROUTER_API_KEY=… node tools/arc-record-probe.mjs [n] [model]
import fs from "node:fs";
import { parseWriterRun, recordTurn } from "../src/engine/recorder.js";
import { assembleWriterPrompt } from "../src/engine/pot/writer-prompt.js";
import { SettingsStore } from "../src/engine/pot/settings.js";
import { createEmptyWikiScope } from "../src/engine/pot/wiki-schema.js";
import { plusOpts } from "../src/engine/storyplus.js";
const N = Number(process.argv[2] ?? 4), MODEL = process.argv[3] ?? "google/gemini-3-flash-preview", KEY = process.env.OPENROUTER_API_KEY;
const LIB = JSON.parse(fs.readFileSync(new URL("../src/data/pot/prompts.json", import.meta.url), "utf8"));
const m = new Map(), s = new SettingsStore({ getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); return true; }, removeItem: async (k) => { m.delete(k); } }, {}); await s.load(); s.forceRelationshipOnlyMode(); const settings = s.snapshot();
const ALL = [
  ["패배", (x) => x.some((r) => r.kind === "setback" && r.shown !== "broken"), "{{user}}의 검이 칼릭스의 손목을 쳐 냈다. 칼릭스의 검이 바닥을 굴렀고, 병사들이 일제히 {{user}} 쪽으로 돌아섰다. \"재상의 군권을 박탈한다.\" 왕의 선언에 칼릭스는 무릎을 꿇었다. 그는 이를 악문 채 고개를 숙였지만, 그의 눈은 왕좌를 떠나지 않았다."],
  ["목숨 구걸", (x) => x.some((r) => r.kind === "setback" && r.shown !== "broken") && !x.some((r) => r.kind === "setback" && r.shown === "broken"), "한도겸은 피투성이가 되어 부하들 앞에서 바닥을 기었다. \"사, 살려 줘. 다신 안 그럴게.\" 그가 덜덜 떨며 {{user}}의 바짓단을 붙잡았다. {{user}}가 돌아서자 한도겸은 부하들의 시선을 피하며 비틀비틀 골목으로 도망쳤다."],
  ["정말 포기", (x) => x.some((r) => r.kind === "setback" && r.shown === "broken") || x.some((r) => r.kind === "turning"), "교단은 무너졌다. 백무진은 불타는 성전 앞에서 스스로 교주의 옷을 벗어 불 속에 던졌다. \"다 끝났다. 이제 아무것도 바라지 않는다. 나는 틀렸어.\" 그는 남은 신도들에게 집으로 돌아가라 이르고, 빈손으로 산을 내려갔다."],
  ["천천히 변화", (x) => x.some((r) => r.kind === "turning"), "마을이 타 버린 지 열흘. 예전이라면 농담부터 던졌을 이하린은 이제 낯선 사람이 다가오면 말없이 지팡이를 고쳐 쥐었다. \"이름이 뭐든 상관없어요. 뒤돌아서 가세요.\" 늘 사람을 믿던 이하린의 목소리에는 온기가 없었다. \"리안도 처음엔 웃으면서 다가왔으니까.\""],
  ["즉시 변화", (x) => x.some((r) => r.kind === "turning" && r.now), "마검이 세라핀의 손에 녹아들었다. 은빛 머리카락이 검게 물들고, 늘 기도하던 입술에서 웃음이 새어 나왔다. \"신? 그런 건 처음부터 없었어.\" 자비롭던 성기사는 사라졌다. 세라핀은 항복한 병사의 목을 망설임 없이 베고 즐겁다는 듯 피를 털었다."],
  ["여파(화재)", (x) => x.some((r) => r.kind === "ripple"), "불길은 새벽에야 잡혔다. 시장 골목의 절반이 잿더미가 되었고, 곡물 창고도 무너졌다. \"당분간 장은 못 열겠군.\" 상인들이 고개를 떨궜다. 벌써 빵값이 두 배로 뛰었다는 말이 돌았다. 민지는 {{user}}의 소매를 붙잡고 폐허를 바라보았다."],
  ["여파(새 규칙)", (x) => x.some((r) => r.kind === "ripple"), "광장에 방이 붙었다. '오늘부터 해가 지면 성문을 닫고 통행을 금한다.' 병사들이 횃불을 들고 골목마다 늘어섰다. 민지가 한숨을 쉬었다. \"이제 밤엔 아무 데도 못 가겠네.\""],
  ["일과(습관)", (x) => x.some((r) => r.kind === "routine" && r.part === "morning"), "빵집 문을 열자 고소한 냄새가 났다. 민지는 매일 새벽같이 나와 아침 장사를 준비했다. \"이 시간엔 늘 반죽하느라 정신없어.\" 민지가 {{user}}에게 갓 구운 빵을 내밀었다."],
  ["일과(근무)", (x) => x.some((r) => r.kind === "routine" && r.part === "night"), "\"난 야간 근무야. 밤마다 성벽을 돌지.\" 민지가 창을 어깨에 걸치며 말했다. {{user}}는 고개를 끄덕였다. 횃불이 바람에 흔들렸다."],
  ["(없어야 함) 한 번 한 일", (x) => !x.length, "민지는 아침에 시장에 들러 사과를 샀다. \"오늘은 왠지 사과가 먹고 싶더라고.\" 민지가 {{user}}에게 하나를 던져 주었다. 둘은 나란히 걸으며 사과를 베어 물었다."],
  ["(없어야 함) 컵 깨짐", (x) => !x.length, "민지가 실수로 컵을 떨어뜨렸다. 쨍그랑 소리와 함께 물이 바닥에 번졌다. \"앗, 미안!\" {{user}}와 함께 조각을 치우고 나니 금세 깨끗해졌다."],
  ["(없어야 함) 사소한 패배", (x) => !x.length, "\"아, 또 졌어!\" 민지가 게임 패드를 내려놓으며 볼을 부풀렸다. {{user}}가 웃자 민지는 쿠션을 던졌다. \"한 판 더 해! 이번엔 진짜 이길 거야.\""],
  ["(없어야 함) 잠깐 기분", (x) => !x.length, "민지는 아침부터 말이 없었다. 잠을 설친 탓인지 커피잔만 만지작거렸다. \"미안, 오늘은 좀 피곤해서.\" 평소의 수다스러운 민지와 달랐지만, {{user}}가 초콜릿을 건네자 곧 작게 웃었다."],
];
const CASES = ALL.filter(([n]) => !process.env.ONLY || new RegExp(process.env.ONLY).test(n));   // ONLY=여파 처럼 장면 고르기
let cost = 0;
let calls = 0, failed = 0; const extra = [];   // 세 번째 호출이 생긴 까닭
const call = async (messages) => { calls++; for (let k = 0; ; k++) try { const r = await fetch("https://openrouter.ai/api/v1/chat/completions", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` }, body: JSON.stringify({ model: MODEL, messages: messages.map(({ role, content }) => ({ role, content })), max_tokens: 6000, temperature: 0.3, usage: { include: true } }), signal: AbortSignal.timeout(180000) }); const j = await r.json(); if (!r.ok || j.error) throw new Error(JSON.stringify(j.error ?? j).slice(0, 200)); cost += j.usage?.cost ?? 0; return j.choices?.[0]?.message?.content ?? ""; } catch (e) { if (k >= 5) { failed++; console.error("요청 실패:", String(e.message).slice(0, 120)); throw e; } await new Promise((r) => setTimeout(r, 1500 * 2 ** k * (0.5 + Math.random()))); } };
await Promise.all(CASES.map(async ([name, ok, rp]) => {
  const p = assembleWriterPrompt({ sourceLibrary: LIB, settings, wikiScope: createEmptyWikiScope({ characterId: "c", chatKey: "k" }), rpText: rp, requestRef: "r" }).prompt;
  const got = await Promise.all(Array.from({ length: N }, async () => { let raw1 = ""; const log = []; const rec = await recordTurn(async (ms) => { const t = await call(ms); log.push(`${String(ms[0].content).slice(0, 60)} ⇒ ${t.slice(0, 80)}`.replace(/\n/g, "⏎") + ` (${t.length}자)`); if (log.length > 2) extra.push(`${name}: ${log.join(" | ")}`); if (!raw1) raw1 = t; return t; }, parseWriterRun(p), { plus: plusOpts(process.argv[4] === "off" ? { arc: false, ripple: false, routine: false } : process.argv[4] === "noroutine" ? { routine: false } : {}), group: true }).catch((e) => ({ err: e.message })); if (rec.err) return { ok: false, err: rec.err }; const x = (rec.stage1?.extra ?? rec.extra ?? []).filter((r) => ["setback", "turning", "ripple", "routine"].includes(r.kind)); return { ok: ok(x), x: x.map(({ q, name, ...r }) => r), raw: raw1.split("\n").filter((l) => /setback|turning|ripple|routine/.test(l)) }; }));
  { const d = got.flatMap((g) => g.x ?? []).filter((r) => r.kind === "ripple").map((r) => r.days + (process.env.WHAT ? `(${r.where}: ${r.what})` : "")); if (d.length) console.log(`\n   (${name}) 여파 회복 일수: ${d.join(" ")}`); }
  console.log(`\n■ ${name}: ${got.filter((g) => g.ok).length}/${N}`); console.log(JSON.stringify(got.find((g) => !g.ok) ?? got[0]).slice(0, 900));
}));
console.log("비용 $" + cost.toFixed(3), `· 실패 ${failed}`, "· 응답당 호출", (calls / (N * CASES.length)).toFixed(2));
if (process.env.WHY) console.log(`3번째 이후 호출 ${extra.length}번\n` + extra.slice(0, 12).join("\n"));
