// node tools/sim/fuzz-rewind.mjs <시작 seed> <개수> [새로고침 간격] · FUZZ_REST=1이면 60분 넘게 쉬는 턴도 섞는다(SIM_TTL로 캐시 수명)
// 12-26 되감기 안전 시험: 고치기·지우기·되돌아가기가 잦은 무작위 채팅에서 나간 요청을 매 턴 검사한다
//  ① 지운 말·고치기 전 말이 남지 않는다 ② 지금 채팅의 말이 빠지거나 두 번 들어가지 않는다 ③ 캐시 맞춤을 끄고 보냈을 때 있던 줄이 하나도 빠지지 않는다 ④ 줄 값이 바뀌었으면 마지막에 나오는 것이 지금 값이다
import { run } from "./cache-pipeline.mjs";
import { randomScenario } from "./random-1225.mjs";
const mix = (a, b) => { let x = Math.imul(a * 7919 + b, 2654435761) >>> 0; x ^= x >>> 15; return ((Math.imul(x, 1597334677) >>> 0) % 1000) / 1000; };
export function withEdits(sc, seed, reload = 0) {
  sc.at = { ...sc.at }; for (let t = 4; t <= sc.turns; t++) { const x = mix(seed, t), e = x < 0.08 ? { editLastUser: true, reroll: true } : x < 0.14 ? { deleteLast: true } : x < 0.17 ? { deleteMany: 4 } : x < 0.2 ? { swipe: true } : null; if (e && !sc.at[t]) sc.at[t] = e; if (reload && t % reload === 0) sc.at[t] = { ...sc.at[t], reload: true }; }
  if (process.env.FUZZ_REST) for (let t = 5; t <= sc.turns; t++) { const y = mix(seed + 5000, t); if (y < 0.15) sc.at[t] = { ...sc.at[t], gapMin: [75, 200, 500, 900, 1300, 2000][Math.floor(mix(seed + 9000, t) * 6)] }; }   // 12-26 오래 쉬는 턴을 섞는다
  return sc;
}
const flat = (out) => out.map((m) => (typeof m.content === "string" ? m.content : "")).join("\n");
export async function checkSeed(seed, reload = 0) {
  const outs = [], plain = [], bad = [], sc = withEdits(randomScenario(seed), seed, reload), chats = []; if (sc.risuMaxTok) { delete sc.risuMaxTok; delete sc.mcInfo; sc.mcMax = 1000000; }   // 자르기는 따로 본다
  const log = console.log; console.log = () => {}; let rows;
  try { rows = await run({ ...sc, onOut: (o) => outs.push(o.map((m) => ({ ...m }))), rewrite: (l) => { chats.now = l; } });
    await run({ ...withEdits(randomScenario(seed), seed, reload), risuMaxTok: undefined, mcInfo: undefined, mcMax: 1000000, inject: { appendCache: false, autoFit: false, fixedFront: false, liftPost: false }, onOut: (o) => plain.push(flat(o)) }); } finally { console.log = log; }
  const note = (k, t, x) => bad.push(`${k} · ${seed}:${t} ${String(x).slice(0, 160)}`);
  for (let i = 0; i < outs.length; i++) { const t = i + 1, all = flat(outs[i]), said = (s) => [...s.matchAll(/(내 말|(?<!옛 )응답|옛말|옛 응답) (\d+): /g)].map((m) => `${m[1]} ${m[2]}`), want = said(plain[i]), got = said(all);
    for (const x of new Set(got)) if (!want.includes(x)) note("지운 말이 남음", t, x); for (const x of new Set(want)) if (!got.includes(x)) note("말이 빠짐", t, x);
    const cnt = (l) => l.reduce((o, x) => ((o[x] = (o[x] ?? 0) + 1), o), {}), A = cnt(want), G = cnt(got), more = Object.keys(G).filter((x) => A[x] && G[x] > A[x]); if (more.length) note("말이 두 번", t, more.join());
    for (const [re, name] of [[/ \(고침\)/g, "고친 옛 말"], [/ 그리고 웃는다/g, "고친 내 말"], [/이어서 \d+: /g, "이어쓴 글"], [/다른 응답 \d+: /g, "바꿔 뽑은 답"]]) { const a = (plain[i].match(re) ?? []).length, b = (all.match(re) ?? []).length; if (a !== b && !(b > a && /^oldShort/.test(sc.desc?.deco ?? ""))) note(name, t, `${a} → ${b}`); }   // oldShort: 프롬프트가 옛 답을 줄여도 이미 보낸 온전한 답을 지킨다(원래 설계)
    const has = new Set(all.split("\n").map((l) => l.trim())), miss = plain[i].split("\n").map((l) => l.trim()).filter((l) => l.length > 6 && !/^\[(Dusk|System)|^\(§|^<|^(내 말|응답|옛|User: |Char: |유리아|봇)|^\(\d+개 전|RISUPOT|지난 장면|다른 응답|OOC|^\S+ \d{4}-/.test(l) && !has.has(l) && !all.includes(l)); if (miss.length) note("지금 글이 빠짐", t, `${miss.length}줄 ${miss[0]}`);
  }
  return { bad, turns: outs.length, rewinds: rows.filter((r) => r.rw).length };
}
if (process.argv[1]?.endsWith("fuzz-rewind.mjs")) { const [from = 1, n = 20, rl = 0] = process.argv.slice(2).map(Number); let turns = 0, rw = 0; const bad = []; for (let s = from; s < from + n; s++) { const r = await checkSeed(s, rl); turns += r.turns; rw += r.rewinds; bad.push(...r.bad); } console.log(JSON.stringify({ from, turns, rewinds: rw, bad: bad.length, first: bad.slice(0, +(process.env.SHOW ?? 12)) }, null, 1)); }
