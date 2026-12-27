// node tools/sim/fuzz-parts.mjs <seed> <판 수>
// 12-27 신고 #366 안전 시험: 큰 글 묶음(로어북 여럿)이 앞·내 말 앞·내 말 뒤에 한 칸이나 여러 칸으로 매 턴 다시 들어올 때, 바뀐 문장만 보내도
// 모델이 앞에서부터 읽어 아는 '지금 켜진 글과 값'이 실제와 같은지 본다. 값 바뀜·되돌아옴·꺼짐·켜짐·다시 생성·고침·지움·이어쓰기·새로고침을 섞는다
import { createAutoFit, autoFit, autoFitToJSON, autoFitFromJSON, packSaved, syncSent, bareCells, printOf, AF_MARK } from "../../src/engine/autofit.js";
import { applyItems, codeOf, partsIn, segsOf, PART_HEAD } from "../../src/engine/partdiff.js";
const FIELD = /인물(\d+)의 (값|곳)은 ([A-Z]\d+)이다/g;
// 모델처럼 읽기: 칸 순서대로. 돌려주는 것 { id: { 값, 곳 } } (꺼진 것으로 읽히면 없음)
export function perceive(cells) {
  const st = new Map(), full = new Map(), bad = [], ids = (t) => [...new Set([...t.matchAll(FIELD)].map((m) => m[1]))];
  const learn = (t) => { for (const x of [t, t.replace(/<\/?World Info>\n?/g, "")]) for (const u of [x, ...x.split("\n\n"), ...x.split("\n"), ...x.split(/\n\n(?=#)/)]) { full.delete(codeOf(u)); full.set(codeOf(u), u); } }, on = (t) => { for (const m of t.matchAll(FIELD)) { if (!st.has(m[1])) st.set(m[1], {}); st.get(m[1])[m[2]] = m[3]; } };
  const part = (sec) => { const [h, ...items] = sec.split("\n"), p = partsIn(h)[0], base = p && full.get(p.base); if (!base) { bad.push("기준 글이 앞에 없음"); return; } const now = p.now === p.base ? segsOf(base) : applyItems(base, items.filter((x) => x.startsWith("- "))); if (!now) { bad.push("풀 수 없음"); return; } const t = now.join("\n"); for (const id of ids(base)) st.delete(id); on(t); };
  for (const m of cells) { const t = m.content; if (m.memo && !FIELD.test(t)) continue; FIELD.lastIndex = 0; if (!t.startsWith(AF_MARK)) { const L = t.split("\n"), keep = []; for (let i = 0; i < L.length; i++) { if (!L[i].startsWith(PART_HEAD)) { keep.push(L[i]); continue; } let j = i + 1; while (j < L.length && L[j].startsWith("- ")) j++; part(L.slice(i, j).join("\n")); i = j - 1; } const k = keep.join("\n"); learn(k); on(k); continue; }
    for (const sec of t.split(/\n\n(?=### )/).slice(1)) { const [h, ...b] = sec.split("\n"), body = b.join("\n"), named = (x) => [...[...x.matchAll(/“(?:<[^<>]*> )*# 인물(\d+)(?: |…|”)/g)].map((m) => m[1]), ...(/“<World Info> # 규칙0/.test(x) ? [...st.keys()] : [])];   // 태그로 감싼 묶음은 이름이 첫 항목 것이다
      if (/^### Changed parts/.test(h)) part(body); else if (/^### No longer/.test(h)) for (const id of named(body)) st.delete(id); else if (/still above\)$/.test(h)) { for (const id of named(body)) { const u = [...full.values()].findLast((x) => x.startsWith(`# 인물${id}\n`)); if (u) on(u); } } else { if (/^### Updated/.test(h)) for (const id of named(h)) st.delete(id); learn(body); on(body); } } }
  return { st, bad };
}
export function fuzz(seed = 1, games = 200, only = null) {
  const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, R = (n) => Math.floor(rnd() * n), word = () => Array.from({ length: 2 + R(3) }, () => String.fromCharCode(0xac00 + R(9000))).join("");
  const cnt = {}, bad = {}, whys = {}; let turns = 0, partsN = 0, sent = 0, base = 0; const note = (k, x) => { cnt[k] = (cnt[k] ?? 0) + 1; (bad[k] ??= []).length < 2 && bad[k].push(x); };
  for (let g = 0; g < games; g++) {
    const mode = only ?? ["앞", "앞 여러 칸", "내 말 앞", "내 말 앞 태그", "내 말 앞 여러 칸", "내 말 뒤"][g % 6], para = rnd() < 0.5, whole = rnd() < 0.8, once = rnd() < 0.8, live = !process.env.NORAW, role = rnd() < 0.5 ? "user" : "system";
    const E = Array.from({ length: 6 + R(8) }, (_, i) => ({ id: i + 1, on: rnd() < 0.7, 값: "V" + R(4), 곳: "P" + R(4), body: Array.from({ length: 6 + R(g % 2 ? 10 : 45) }, () => `${word()} ${word()} ${word()} ${word()} ${word()}다.`) })), fixed = Array.from({ length: 3 }, (_, i) => `# 규칙${i}\n` + Array.from({ length: 12 }, () => `${word()} ${word()} ${word()} ${word()}한다.`).join(para ? " " : "\n"));
    const txt = (e) => { const L = e.body.slice(); L.splice(2, 0, `인물${e.id}의 값은 ${e.값}이다.`); L.push(`인물${e.id}의 곳은 ${e.곳}이다.`); return `# 인물${e.id}\n` + L.join(para ? " " : "\n"); };
    let S = createAutoFit(), id = 0; const chat = [], mk = (role) => ({ chatId: "m" + ++id, role, data: `${role === "user" ? "말" : "답"}${id} ` + Array.from({ length: R(role === "user" ? 6 : 60) }, word).join(" ") }); if (rnd() < 0.5) chat.push(mk("char")); const hist = [];
    for (let t = 0; t < 12; t++) { turns++; const op = rnd(); let tag = "";
      if (op < 0.08 && chat.at(-1)?.role === "char" && chat.length > 1) { chat.pop(); tag = "다시"; } else if (op < 0.14 && chat.length > 3) { const i = R(chat.length); chat[i] = { ...chat[i], data: "고침" + ++id + " " + word() }; tag = "고침" + i; } else if (op < 0.19 && chat.length > 4) { chat.splice(R(chat.length), 1 + R(2)); tag = "지움"; } else if (op < 0.24 && chat.at(-1)?.role === "char") { chat[chat.length - 1] = { ...chat.at(-1), data: chat.at(-1).data + " " + word() + " 이어진 글" }; tag = "이어"; }
      if (chat.at(-1)?.role !== "user") chat.push(mk("user"));
      for (const e of E) { if (rnd() < 0.1) e.on = !e.on; if (rnd() < 0.2) e.값 = "V" + R(4); if (rnd() < 0.12) e.곳 = "P" + R(4); }
      const on = E.filter((e) => e.on), units = [...fixed, ...on.map(txt)], one = (r) => [{ role: r, content: units.join("\n\n") }], many = (r) => units.map((content) => ({ role: r, content })), talkCells = chat.map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.data.trim(), memo: m.chatId })), preset = { role: "system", content: "기본 규칙이다. ".repeat(120) };
      const lump = mode === "앞" ? one("system") : mode === "내 말 앞" || mode === "내 말 뒤" ? one(role) : mode === "내 말 앞 태그" ? [{ role, content: `<World Info>\n${units.join("\n\n")}\n</World Info>` }] : many(mode === "앞 여러 칸" ? "system" : role), lu = talkCells.length - 1;
      const list = /^앞/.test(mode) ? [preset, ...lump, ...talkCells] : mode === "내 말 뒤" ? [preset, ...talkCells, ...lump] : [preset, ...talkCells.slice(0, lu), ...lump, talkCells[lu]];
      const at = new Map(chat.map((m) => [m.chatId, m])), print = (i) => (at.has(i) ? printOf(at.get(i).data) : null), talk = { mine: chat.findLast((m) => m.role === "user")?.chatId ?? null, print, room: 1e6, pos: (i) => chat.findIndex((m) => m.chatId === i), added: (i, was) => { const m = at.get(i), s = String(m?.data ?? ""), n = parseInt(was, 10); return m && m.role !== "user" && s.length > n && printOf(s.slice(0, n)) === was ? s.slice(n) : ""; }, alive: (i, was) => at.has(i) && print(i) === was };
      const P0 = S.prev ? S.prev.map((m) => ({ ...m })) : null, r = autoFit(S, list, { whole, once, talk, cold: rnd() < 0.03, ...(live ? { raw: structuredClone(list) } : {}) }), out = bareCells(r.messages); whys[r.info.why] = (whys[r.info.why] ?? 0) + 1; hist.push([tag, r.info.why, on.map((e) => `${e.id}${e.값}${e.곳}`).join(" ")]);
      const { st, bad: B } = perceive(out), X = () => JSON.stringify({ mode, para, whole, once, live, role, g, t, hist: hist.slice(-5) }); for (const b of B) note(b, X()); partsN += out.reduce((n, m) => n + partsIn(m.content).length, 0) - (P0 ?? []).reduce((n, m) => n + partsIn(m.content).length, 0);
      for (const e of E) { const w = st.get(String(e.id)); if (e.on && (!w || w.값 !== e.값 || w.곳 !== e.곳)) note(w ? "켜진 글의 값을 옛 것으로 앎" : "켜진 글을 모름", `인물${e.id} 모델 ${JSON.stringify(w ?? null)} 실제 ${e.값} ${e.곳} ${X()}`); if (!e.on && w) note("꺼진 글을 켜진 줄 앎", `인물${e.id} ${X()}`); }
      for (const m of chat) if (!out.some((c) => c.content.includes(m.data.trim()))) { note("대화 말이 빠짐", X()); break; } if (out.filter((c) => c.content.includes(chat.at(-1).data.trim())).length !== 1) note("이번 내 말이 한 번이 아님", X());
      const len = (l) => l.reduce((n, m) => n + m.content.length, 0); sent += len(out); base += len(list);
      if (P0 && whole && ["seal", "frozen", "update", "post"].includes(r.info.why)) { let k = 0; while (k < P0.length && k < out.length && P0[k].content === out[k].content) k++; if (len(P0.slice(k)) > 7000) note("맞췄다면서 앞부분이 깨짐", X()); }
      syncSent(S, out); if (rnd() < 0.15) { const f = (i) => at.get(i)?.data ?? null; S = autoFitFromJSON(JSON.parse(JSON.stringify(packSaved(autoFitToJSON(S, f)))), f); }
      if (rnd() < 0.94) chat.push(mk("char")); } }
  return { turns, whys, cnt, bad, 부분수정: partsN, 배수: +(sent / base).toFixed(2) };
}
if (process.argv[1]?.endsWith("fuzz-parts.mjs")) { const r = fuzz(+process.argv[2] || 1, +process.argv[3] || 200, process.argv[4] ?? null); console.log(r.turns, "턴", JSON.stringify(r.whys), "부분 수정", r.부분수정, "원본의", r.배수 + "배"); for (const [k, v] of Object.entries(r.bad)) console.log("✖", k, r.cnt[k] + "번\n   " + v.map((x) => x.slice(0, 800)).join("\n   ")); }
