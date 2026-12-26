// 12-26 하루 모의: 허브 실측(장기기억 1.7.8 이상, 12,135턴)에서 큰 몫이던 것 — 오래 쉰 턴·앱 다시 켜기·옛 대화 자르기·한도로 새로 시작 — 을 한 채팅에 함께 넣고, 토큰으로 적중을 잰다
// 사용: SIM_TTL=<캐시 수명 분> node tools/sim/day-1226.mjs <시작 seed> <개수>   DAY=1이면 놓친 턴마다 출력 · REST_X=4면 60분 넘게 쉬는 턴을 4배로(쉰 턴 판단을 견줄 때)
// 쉬는 시간 비율은 허브의 간격 통계를 따랐다(5분 넘게 쉰 턴 약 30%, 60분 넘게 약 5%). 60분 넘게 쉰 뒤엔 대개 앱을 다시 켠다
import { run } from "./cache-pipeline.mjs";
import { randomScenario } from "./random-1225.mjs";
const mix = (a, b, c = 0) => { let x = Math.imul(a * 7919 + b * 104729 + c, 2654435761) >>> 0; x ^= x >>> 15; x = Math.imul(x, 1597334677) >>> 0; return ((x ^ (x >>> 13)) >>> 0) % 10000 / 10000; };
const REST = [75, 150, 300, 480, 600, 720, 900, 1300];
export function dayScenario(seed, turns = 70) {
  const sc = randomScenario(seed); sc.turns = turns; sc.old = 40 + Math.floor(mix(seed, 1) * 120); sc.limit = [40000, 60000, 90000][seed % 3]; delete sc.risuMaxTok; delete sc.mcInfo; sc.mcMax = 1000000; sc.trimOff = false;
  sc.replyN = [30, 60, 90][Math.floor(mix(seed, 2) * 3)]; sc.at = {};
  for (let t = 2; t <= turns; t++) { const x = mix(seed, t, 11), y = mix(seed, t, 12), z = mix(seed, t, 13), ev = {};
    if (x < 0.05 * (Number(process.env.REST_X) || 1)) { ev.gapMin = REST[Math.floor(y * REST.length)]; if (z < 0.8) ev.reload = true; } else if (x < 0.3) { ev.gapMin = Math.round(4 + y * y * 50); if (z < 0.12) ev.reload = true; } else if (x < 0.55) ev.gapMin = 1 + Math.floor(y * 3);
    const w = mix(seed, t, 14); if (w < 0.07) ev.reroll = true; else if (w < 0.09) { ev.reroll = true; ev.editLastUser = true; } else if (w < 0.1) ev.deleteLast = true;
    if (Object.keys(ev).length) sc.at[t] = ev; }
  if (process.env.MODEL) sc.model = process.env.MODEL;   // 같은 상황을 다른 모델 이름으로(서버는 늘 '직전 요청이 통째로 이어져야 걸림')
  return sc;
}
export async function day(from, n, turns = 70, opt = {}) {
  const T = { all: 0, hit: 0, turns: 0, cost: 0 }, K = {}, ORDER = ["첫 턴", "쉼 60분+", "자름", "한도", "고침", "재시작", "그 밖"], miss = [];
  for (let s = from; s < from + n; s++) { const log = console.log; console.log = () => {}; let rows; try { rows = await run({ ...dayScenario(s, turns), ...opt }); } finally { console.log = log; }
    const by = new Map(rows.map((r) => [r.turn, r]));
    T.cost += rows.cost.reduce((a, b) => a + b, 0);
    for (const x of rows.tok) { const r = by.get(x.turn) ?? {}; T.all += x.all; T.hit += x.hit; T.turns++; const lost = x.all - x.hit, bad = x.hit < x.all * 0.41;
      const k = x.first ? "첫 턴" : x.gap > 60 ? "쉼 60분+" : r.why === "자름" ? "자름" : /full|한도/.test(`${r.af} ${r.ap}`) ? "한도" : r.why === "고침" ? "고침" : x.reload ? "재시작" : "그 밖"; const o = (K[k] ??= { t: 0, bad: 0, lost: 0 }); o.t++; if (bad) { o.bad++; o.lost += lost; if (process.env.DAY) miss.push(`${s}:${x.turn} ${k} 쉼${x.gap}분${x.reload ? " 재시작" : ""} ${Math.round(x.hit / x.all * 100)}% ${x.all} af=${r.af} ${String(r.ap).slice(0, 50)} 끝${r.tailTok} …${String(r.at).slice(20, 80)}`); } } }
  return { T, K: ORDER.filter((k) => K[k]).map((k) => [k, K[k]]), miss };
}
if (process.argv[1]?.endsWith("day-1226.mjs")) { const [from = 1, n = 10, turns = 70] = process.argv.slice(2).map(Number), { T, K, miss } = await day(from, n, turns);
  console.log(JSON.stringify({ seeds: [from, from + n - 1], ttl: +(process.env.SIM_TTL ?? 60), turns: T.turns, avg: Math.round(T.all / T.turns), hit: +(T.hit / T.all * 100).toFixed(2), cost: Math.round(T.cost / T.turns), lost: Object.fromEntries(K.map(([k, o]) => [k, `${o.bad}/${o.t}턴 ${(o.lost / T.all * 100).toFixed(2)}%p`])) }));
  for (const m of miss) console.log("  " + m); }
