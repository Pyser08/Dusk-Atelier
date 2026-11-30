// 세 채점(3-flash 원래 판정·4o-mini·3.8 flash) 다수결. rejudge.mjs --save 로 만든 rejudge-4omini.json·rejudge-38.json 이 폴더에 있어야 한다.
// 사용: node tools/locomo/majority.mjs [--field noPlugin] <결과 폴더>...   여러 폴더면 문항을 합쳐 한 줄 더 낸다
import fs from "node:fs";
import path from "node:path";
const argv = process.argv.slice(2), fi = argv.indexOf("--field"), key = (fi >= 0 ? argv.splice(fi, 2)[1] : "plugin") === "noPlugin" ? "okNo" : "okMem";
const C = { 1: "multi-hop", 2: "temporal", 3: "open-domain", 4: "single-hop" }, pct = (rs, f) => rs.length ? +(100 * rs.filter(f).length / rs.length).toFixed(1) : null;
const out = (name, rows) => console.log(JSON.stringify({ name, n: rows.length, "3flash": pct(rows, (r) => r.v[0]), "4omini": pct(rows, (r) => r.v[1]), "38flash": pct(rows, (r) => r.v[2]), majority: pct(rows, (r) => r.ok), byCategory: Object.fromEntries(Object.entries(C).map(([k, n]) => [n, pct(rows.filter((r) => String(r.c) === k), (r) => r.ok)])) }));
const all = [];
for (const d of argv) {
  const qa = fs.readdirSync(d).find((x) => /^qa-\d+\.json$/.test(x)), R = JSON.parse(fs.readFileSync(path.join(d, qa), "utf8"));
  const [m, p] = ["4omini", "38"].map((n) => JSON.parse(fs.readFileSync(path.join(d, `rejudge-${n}.json`), "utf8")));
  if (m.length !== R.length || p.length !== R.length) throw new Error(`${d}: 문항 수가 다름`);
  const rows = R.map((r, i) => { const v = [!!r[key], m[i].ok, p[i].ok]; return { c: r.category, v, ok: v.filter(Boolean).length >= 2 }; });
  out(path.basename(d), rows); all.push(...rows);
}
if (argv.length > 1) out("합침", all);
