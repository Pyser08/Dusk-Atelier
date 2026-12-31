// 영출·일출 검색 시험: 본문(영어) ≠ 묻는 말(한국어)일 때 정답 근거가 원문 칸에 들어오는지. 네트워크를 쓰지 않는다(0원).
// 예전 시험의 한국어 기록(store-N.json)과 한국어 질문(ko-N.json)을 영어 원문(locomo10.json)과 메시지 번호로 잇는다.
// --mixed: 내 말은 한국어, 봇 말만 영어(영출에서 가장 흔한 모양) · --conv 0,1: 대화 고르기(방법은 0·1에서 고르고 8·9로 확인)
// 사용: node tools/locomo/crosslang.mjs --runs <예전 runs 폴더> --data <locomo10.json> [--long 20] [--noName]
//   --long N: N줄씩 묶어 한 메시지로(롤플레이의 긴 지문 흉내) · --noName: 묻는 말의 로마자(이름)를 지운다(본문 Sera ↔ 내 말 세라 흉내)
import fs from "node:fs";
import path from "node:path";
import { buildChunks, lexScores, rrf, assemble } from "../../src/engine/rawrecall.js";
import { bridgeScores } from "../../src/engine/bodylang.js";
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, all) => (v.startsWith("--") ? [...a, [v.slice(2), all[i + 1] == null || all[i + 1].startsWith("--") ? "1" : all[i + 1]]] : a), []));
const RUNS = args.runs, DATA = JSON.parse(fs.readFileSync(args.data, "utf8")), LONG = Number(args.long ?? 1), TOK = Number(args.tokens ?? 2200);
const SRC = { 0: "c0-q-v3rank", 1: "c1-q-v3rank", 8: "c8-q-v6base", 9: "c9-q-v6base" };
const flat = (conv) => { const out = []; for (let s = 1; conv[`session_${s}`]; s++) for (const t of conv[`session_${s}`]) out.push({ id: t.dia_id, sp: t.speaker, text: t.text + (t.blip_caption ? ` [shares a photo: ${t.blip_caption}]` : "") }); return out; };
const folderOf = (file) => { const kv = JSON.parse(fs.readFileSync(file, "utf8")), k = Object.keys(kv).find((x) => x.startsWith("dusk.mem.v2.f.")); return typeof kv[k] === "string" ? JSON.parse(kv[k]) : kv[k]; };
const sum = {};
const add = (name, full, part) => { const s = (sum[name] ??= { n: 0, full: 0, part: 0 }); s.n++; s.full += full; s.part += part; };
for (const c of String(args.conv ?? "0,1,8,9").split(",").map(Number)) {
  const dir = path.join(RUNS, SRC[c]), ko = JSON.parse(fs.readFileSync(path.join(dir, `ko-${c}.json`), "utf8")), folder = folderOf(path.join(dir, `store-${c}.json`));
  const A = DATA[c].conversation.speaker_a, B = DATA[c].conversation.speaker_b;
  const shape = (list) => { const msgs = []; list.forEach((m, i) => { const g = Math.floor(i / LONG); (msgs[g] ??= { parts: [], sp: m.sp }).parts.push(m); });
    return msgs.map((m, mi) => ({ mi, who: LONG > 1 ? B : m.sp === A ? "{{user}}" : B, text: m.parts.map((x) => (LONG > 1 ? `${x.sp}: ` : "") + x.text).join(" ") })); };
  const en = flat(DATA[c].conversation), koL = flat(ko.conversation), at = new Map(en.map((m, i) => [m.id, i]));
  const mk = (list) => buildChunks(shape(list), () => "", { userName: A });
  const body = args.mixed ? en.map((m, i) => (m.sp === A ? koL[i] : m)) : en, cEn = mk(body), cKo = mk(koL);
  const view = LONG > 1 ? JSON.parse(JSON.stringify(folder), (k, v) => (k === "at" && Number.isInteger(v) ? Math.floor(v / LONG) : v)) : folder;
  for (const q of ko.qa.filter((x) => x.category !== 5)) {
    const ev = [...new Set((q.evidence ?? []).flatMap((e) => String(e).split(/[;\s,]+/)).filter((e) => at.has(e)))]; if (!ev.length) continue;
    const query = args.noName ? q.question.replace(/[A-Za-z]+/g, " ") : q.question;
    const run = (name, chunks, list, scores) => {
      const fused = rrf(scores.map((x) => x[0]), { k: 20, weights: scores.map((x) => x[1]) });
      const ranked = [...fused].sort((a, b) => b[1] - a[1]).map(([id]) => id);
      const out = assemble(chunks, ranked, { tokens: TOK, neighbor: 1, maxPicks: 60, neighborTop: 2 });
      const got = new Map(); for (const id of out.ids) { const ch = chunks[id]; got.set(ch.mi, (got.get(ch.mi) ?? "") + " " + ch.t.replace(/^[^:]*: /, "")); }
      const norm = (t) => t.replace(/\s+/g, " ").trim();
      const ok = ev.map((e) => { const i = at.get(e), body = norm(list[i].text), h = norm(got.get(Math.floor(i / LONG)) ?? ""); return h.includes(body.slice(0, 40)) || h.includes(body.slice(-40)); });
      add(name, ok.every(Boolean) ? 1 : 0, ok.some(Boolean) ? 1 : 0);
    };
    run("한국어 본문 · 낱말만(지금, 기준)", cKo, koL, [[lexScores(cKo, query), 1]]);
    const lex = lexScores(cEn, query), br = bridgeScores(view, cEn, query, { userNames: [A] });
    run("영어 본문 · 낱말만(지금)", cEn, body, [[lex, 0.3]]);
    for (const [b, l] of [[1, 0], [1, 0.3], [1, 0.6], [1, 1], [0.6, 1]]) run(`영어 본문 · 기록 다리 ${b} + 낱말 ${l}`, cEn, body, [[br, b], ...(l ? [[lex, l]] : [])]);
  }
}
console.log(`대화 ${args.conv ?? "0,1,8,9"}${args.mixed ? " · 내 말 한국어/봇 영어" : ""} · 한 메시지 ${LONG}줄 · 원문 칸 ${TOK}토큰${args.noName ? " · 묻는 말에서 로마자 이름 지움" : ""}`);
for (const [k, s] of Object.entries(sum)) console.log(`${k}: 근거 전부 ${(100 * s.full / s.n).toFixed(1)}% · 하나라도 ${(100 * s.part / s.n).toFixed(1)}% (n ${s.n})`);
