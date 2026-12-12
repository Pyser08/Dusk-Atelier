// 이어붙이기에서 Dusk 꼬리가 매 턴 얼마나 새로 붙는지 칸별로 잰다(모델 호출 없음). LoCoMo 기록(tools/locomo/runs, git 밖)을 턴마다 되감아 실제 compose + appendLedger로 돌린다.
// 사용: node tools/sim/tail-growth.mjs   (LAG=0|2 기록이 밀린 메시지 수, SHOW=<턴> 블록 전체와 붙은 글 보기)
import fs from "node:fs";
import { fileURLToPath } from "node:url";
const R = fileURLToPath(new URL("../../", import.meta.url));
const { createMemoryStore } = await import(R + "src/data/memorystore.js"); const { createMemoryInjector } = await import(R + "src/data/memoryinject.js");
const { createLedger, appendLedger } = await import(R + "src/engine/appendledger.js"); const { TAIL_MARK } = await import(R + "src/engine/gemtail.js"); const { estimateTokens: tok } = await import(R + "src/engine/memoryinject.js");
const CONVS = [[0, "c0-base"], [1, "c1-base"], [8, "c8-base"], [9, "c9-base"]], LAG = Number(process.env.LAG ?? 2);
const load = (c, d) => { const kv = JSON.parse(fs.readFileSync(`${R}tools/locomo/runs/${d}/store-${c}.json`)), ko = `${R}tools/locomo/runs/${d}/ko-${c}.json`;
  const conv = fs.existsSync(ko) ? JSON.parse(fs.readFileSync(ko)).conversation : JSON.parse(fs.readFileSync(R + "../locomo10.json"))[c].conversation, A = conv.speaker_a, ms = [];
  for (let s = 1; conv[`session_${s}`]; s++) conv[`session_${s}`].forEach((t, i) => ms.push({ role: t.speaker === A ? "user" : "char", data: (i ? "" : `(${conv[`session_${s}_date_time`]}) `) + t.text + (t.blip_caption ? ` [shares a photo: ${t.blip_caption}]` : ""), chatId: t.dia_id }));
  return { kv, ms, A, B: conv.speaker_b }; };
const atOf = (x) => Number.isInteger(x?.at) ? x.at : -1;
function rewind(f0, c, ms) { const f = structuredClone(f0), ok = (x) => atOf(x) <= c;
  for (const p of Object.values(f.people)) p.records = p.records.filter(ok); f.scenes = f.scenes.filter(ok); f.open = (f.open ?? []).filter(ok).map((o) => o.closed && (o.closedAt ?? o.closeAt ?? 1e9) > c ? { ...o, closed: false } : o);
  for (const [k, e] of Object.entries(f.emo ?? {})) { e.log = (e.log ?? []).filter(ok); if (!e.log.length) { delete f.emo[k]; continue; } e.tags = Object.assign({}, ...e.log.map((l) => l.t)); if ("at" in e) e.at = e.log.at(-1).at; }
  for (const [k, e] of Object.entries(f.rels ?? {})) { e.items = (e.items ?? []).filter(ok); if (!e.items.length) delete f.rels[k]; }
  for (const k of ["talk", "ties"]) for (const [n, e] of Object.entries(f[k] ?? {})) if (!ok(e)) delete f[k][n];
  f.bonds = (f.bonds ?? []).filter(ok); f.cursor = { at: c, mid: ms[c].chatId, h: f0.cursor.h }; return f; }
// 블록 줄 → 칸 이름
function sections(text) { const m = new Map(); let cur = "머리말"; for (const l of text.split("\n")) { const t = l.trim(); if (!t) continue;
  if (t.startsWith("Recorded through")) { m.set(t, "기록 위치 줄"); continue; } if (t.startsWith("Current scene")) { m.set(t, "현재 장면"); continue; } if (t.startsWith("Story time")) { m.set(t, "이야기 시간"); continue; }
  if (!t.startsWith("- ") && /:\s*$/.test(t)) { cur = t.replace(/\(.*/, "").replace(/:$/, "").trim(); m.set(t, cur); continue; } m.set(t, cur); } return m; }
const V = {
  "지금": (t) => t,
  "기록 위치 줄 뺌": (t) => t.split("\n").filter((l) => !l.startsWith("Recorded through")).join("\n"),
  "인물 줄 쪼갬": (t) => { let on = false; return t.split("\n").flatMap((l) => { if (/^Characters \(current state\):/.test(l)) { on = true; return [l]; } if (on && !l.startsWith("- ")) on = false; if (!on) return [l];
    const m = l.match(/^- (.*?)(?:: )(.*?)(?:^|(?: \/ )?)Key moments: (.*)$/); if (!m) return [l]; const name = m[1].replace(/ \[.*/, ""), dg = m[2].replace(/ \/ $/, ""); return [`- ${m[1]}:${dg ? " " + dg : ""}`, ...m[3].split(/, (?=\([SABCDE][+-]?\) )/).map((x) => `- ${name} ${x}`)]; }).join("\n"); } };
V["둘 다"] = (t) => V["인물 줄 쪼갬"](V["기록 위치 줄 뺌"](t));
const total = {}, perSec = {}, full = [];
for (const [c, d] of CONVS) { const { kv, ms, A, B } = load(c, d), fk = Object.keys(kv).find((k) => k.includes(".mem.v2.f.")), f0 = typeof kv[fk] === "string" ? JSON.parse(kv[fk]) : kv[fk];
  const Ls = Object.fromEntries(Object.keys(V).map((k) => [k, createLedger()])), N = ms.length; let n = 0; const st = {};
  for (let t = 40; t < N; t++) { if (ms[t].role !== "user" || ms[t - 1].role !== "char") continue;
    const kv2 = new Map(Object.entries(kv).filter(([k]) => !k.includes("embed"))); const f = rewind(f0, t - 1 - LAG, ms); kv2.set(fk, typeof kv[fk] === "string" ? JSON.stringify(f) : f);
    const chat = { id: `locomo-${c}`, name: `LoCoMo ${c}`, message: ms.slice(0, t + 1) }, ch = { chaId: `locomo-${c}`, name: B, chats: [chat] };
    const api = { pluginStorage: { getItem: async (k) => kv2.get(k) ?? null, setItem: async (k, v) => { kv2.set(k, v); }, removeItem: async (k) => { kv2.delete(k); } }, getCurrentCharacterIndex: async () => 0, getCurrentChatIndex: async () => 0, getCharacterFromIndex: async () => ch, getChatFromIndex: async () => chat, getDatabase: async () => ({ username: A, personas: [{ name: A }] }) }; api.getLocalPluginStorage = async () => api.pluginStorage;
    const inj = createMemoryInjector(api, { store: createMemoryStore(api), log: () => {} }), r = await inj.compose({ character: ch, chat }, { mark: false }); if (!r.text) { st.none = (st.none ?? 0) + 1; st.why = r.reason; continue; }
    n++; full.push(tok(r.text));
    for (const [k, fn] of Object.entries(V)) { const text = fn(r.text), L = Ls[k]; const req = [{ role: "system", content: "P" }, ...chat.message.slice(0, -1).map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.data, memo: m.chatId })), { role: "user", content: TAIL_MARK + "\n" + text }, { role: "user", content: ms[t].data, memo: ms[t].chatId }];
      const a = appendLedger(req, L), add = L.blocks.get(L.order.at(-1)) ?? ""; if (n === 1) continue; (total[k] ??= []).push(tok(add)); if (a.reset) st["reset " + k] = (st["reset " + k] ?? 0) + 1;
      if (k === "지금") { const sec = sections(text); for (const l of add.split("\n")) { const s = sec.get(l.trim()) ?? "블록 안내·제목"; perSec[s] = (perSec[s] ?? 0) + tok(l); } if (process.env.SHOW && n === +process.env.SHOW && c === 0) console.log("=== 전체\n" + text + "\n=== 붙은 것\n" + add); } } }
  console.log(`대화 ${c}: ${n}턴`, JSON.stringify(st)); }
const q = (v) => { const s = [...v].sort((a, b) => a - b); return `평균 ${Math.round(v.reduce((a, b) => a + b, 0) / v.length)} 중앙 ${s[s.length >> 1]} p90 ${s[Math.floor(s.length * .9)]}`; };
console.log("블록 전체:", q(full)); for (const [k, v] of Object.entries(total)) console.log(k.padEnd(12), q(v)); const n = total["지금"].length, sum = Object.values(perSec).reduce((a, b) => a + b, 0);
for (const [k, v] of Object.entries(perSec).sort((a, b) => b[1] - a[1])) console.log("  ", k.padEnd(42), (v / n).toFixed(1), Math.round(v / sum * 100) + "%");
process.exit(0);
