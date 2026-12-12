// 들어온 버그 신고의 캐시 진단을 버전별로 모아 본다: node tools/cache-reports.mjs [--by-report] [--file 저장한신고.json]
// 환경 변수 DUSK_HUB_TOKEN(읽기 전용)으로 허브를 읽는다. 문제가 있어 신고한 사람의 기록만 모이므로 전체 사용자 평균이 아니다.
import fs from "node:fs";
import { cacheStats, routeKind } from "../src/engine/cachestats.js";
const arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const HUB = (process.env.DUSK_HUB_URL || "https://duskhub.duckdns.org").replace(/\/+$/, "");
async function reports() {
  const f = arg("--file"); if (f) return JSON.parse(fs.readFileSync(f, "utf8"));
  if (!process.env.DUSK_HUB_TOKEN) { console.error("DUSK_HUB_TOKEN이 없어요. 허브 읽기 전용 토큰을 환경 변수로 넣어 주세요."); process.exit(1); }
  const r = await fetch(`${HUB}/api/admin/reports`, { headers: { Authorization: `Bearer ${process.env.DUSK_HUB_TOKEN}` } }); if (!r.ok) { console.error(`허브를 읽지 못했어요 (HTTP ${r.status})`); process.exit(1); }
  return r.json();
}
// 같은 사람이 두 번 신고하면 같은 턴이 겹친다 → 시각·입력·캐시가 모두 같은 턴은 한 번만
const seen = new Set(), turns = [], per = []; let withCache = 0, dup = 0; const all = await reports();
for (const x of all.sort((a, b) => a.no - b.no)) {
  const list = x.diag?.cache; if (!Array.isArray(list) || !list.length) continue; withCache++;
  const mv = x.addons?.find((a) => a.id === "memory")?.v ?? "", mine = [];
  for (const r of list) { const k = `${r.at}|${r.input}|${r.cached}`; if (seen.has(k)) { dup++; continue; } seen.add(k); mine.push({ ...r, mv, vd: r.verdict, route: routeKind(r.info?.host, /^pluginmodel:::/i.test(r.model ?? "")) }); }
  turns.push(...mine); per.push([x.no, mine]);
}
const pct = (o) => (o.i ? `${Math.round((o.c / o.i) * 100)}%` : "-");
const show = (title, rows) => { console.log(`\n${title}`); console.table(rows); };
const line = (x) => ({ 모델: x.model, 연결: x.route, 턴: x.t, 적중률: pct(x), "이어져야 할 턴": x.w.t, "그 적중률": pct(x.w), 깨짐: x.w.t ? `${x.w.m}/${x.w.t}` : "-", "깨진 이유": Object.entries(x.v).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, n]) => `${k} ${n}`).join(", "), "되살린 턴": x.r.t, 못읽음: x.u });
const cmp = (a, b) => b.localeCompare(a, "en", { numeric: true });
console.log(`신고 ${all.length}건 중 캐시 기록이 있는 신고 ${withCache}건 · 턴 ${turns.length}개(겹친 ${dup}개 뺌)\n버전은 신고할 때의 장기기억 버전이라, 막 업데이트한 사람은 앞 버전의 턴이 섞일 수 있어요.`);
show("버전별", cacheStats(turns).sort((a, b) => cmp(a.mv, b.mv)).map((x) => ({ 장기기억: x.mv, ...line(x) })));
if (process.argv.includes("--by-report")) show("신고별", per.flatMap(([no, t]) => cacheStats(t).map((x) => ({ 신고: no, 장기기억: x.mv, ...line(x) }))));
