// 12-13 캐시를 깬 원인(사용자 결정: 깨졌을 때 무엇이 바꿨는지 받아온다). 순수 함수만 — 모두 이 기기 안에서 견주고, 밖으로는 정해진 이름(causeKey)만 나간다.
// ① 직전 요청과 처음 갈라진 줄을 찾고(켜짐·꺼짐·내용 바뀜·자리 이동) ② 그 줄이 어느 단계에서 달라졌는지 본다
//    raw 리스가 만든 요청 → mid 장기기억이 넣은 뒤 → src 다른 훅이 지나간 뒤 → out 캐시 맞춤 뒤 → 실제로 보낸 글
// ③ 리스 쪽이면 채팅 원문·로어북·정규식·봇 설명과 맞춰 본다. 프리셋 글과 프리셋 정규식은 리스가 플러그인에 안 열어 줘서, 나머지가 다 아닐 때의 추정이다
export const OWNER = Object.freeze({ lorebot: "봇 로어북", lorechat: "채팅 로어북", loremod: "모듈 로어북", rxbot: "봇 정규식", rxmod: "모듈 정규식", rxpreset: "프리셋 정규식(추정)", preset: "프리셋(추정)", card: "봇 설명·페르소나", hypa: "리스 요약·위키", cut: "리스가 옛 대화를 자름", chat: "지난 대화를 고치거나 지움", dusk: "Dusk", plug: "다른 플러그인", packed: "대화가 한 칸으로 합쳐짐", cfg: "요청 설정", prov: "제공자가 바뀜", route: "보낸 주소가 바뀜", explicit: "리스의 명시적 캐시", nofield: "응답에 캐시 수치가 없음", server: "제공자 쪽(추정)", ttl: "시간이 지나 사라짐(추정)", unk: "모름" });
export const HOW = Object.freeze({ on: "새로 켜짐", off: "꺼짐", edit: "내용 바뀜", move: "자리 이동", temp: "온도", think: "생각", maxout: "최대 출력", sample: "샘플링 값", safety: "안전 설정", format: "출력 형식", model: "모델", other: "그 밖의 설정", none: "-" });
export const REP = Object.freeze({ once: "이번만", cont: "연속" }), POS = Object.freeze({ front: "맨 앞", early: "앞쪽", mid: "중간", tail: "끝쪽", none: "-" });
export const ANA = Object.freeze({ ok: "분석 정상", late: "분석 밀림", none: "-" }), CUT = Object.freeze({ on: "자르기 켜짐", off: "자르기 꺼짐", none: "-" });
export const LATE = 16;   // 분석이 이보다 많은 메시지(약 8턴)를 못 따라왔으면 밀린 것으로 본다
import { modelKind } from "./cachestats.js";
import { hoisted } from "./reqdiff.js";
const PARTS = [OWNER, HOW, REP, POS, ANA, CUT];
export const causeKey = (c) => { const k = [c?.o, c?.h ?? "none", c?.r ?? "once", c?.p ?? "none", c?.a ?? "none", c?.t ?? "none"]; return k.every((x, i) => Object.hasOwn(PARTS[i], x)) ? k.join(".") : ""; };
export const causeRows = (recs) => {
  const m = new Map(), mvOk = /^\d+(\.\d+){1,3}(\+\d+(\.\d+){1,3})?$/;
  for (const r of recs) { const k = r?.cause ? causeKey(r.cause) : ""; if (!k) continue; const x = { mv: mvOk.test(String(r.mv ?? "")) ? String(r.mv) : "?", model: modelKind(r.model, r.gemini === true), route: r.route || "unknown", k }, id = `${x.mv}|${x.model}|${x.route}|${k}`; (m.get(id) ?? m.set(id, { ...x, n: 0 }).get(id)).n++; }
  return [...m.values()].sort((a, b) => b.n - a.n).slice(0, 40);
};

const MARK = /\[Dusk|RISUPOT_|§\d · /, HYPA = /<Past Events Summary>|Narrative continuity:/;
const textOf = (c) => (typeof c === "string" ? c : Array.isArray(c) ? c.map((p) => (typeof p === "string" ? p : p?.text ?? "")).join("\n") : String(c ?? ""));
export const cellsOf = (list) => (Array.isArray(list) ? list : []).map((m) => ({ memo: typeof m?.memo === "string" ? m.memo : "", t: textOf(m?.content), r: m?.role }));
const joined = (cells) => cells.map((c) => c.t).join("\n");
const has = (hay, line) => !!line && hay.includes(line);
// 갈라진 자리부터 가릴 만한 줄(짧은 기호 줄은 건너뜀). 이미 양쪽에 다 있는 줄뿐이면 첫 줄
function linesFrom(segs, brk, at, max = 40) {
  const out = []; let cut = at;
  for (let i = brk; i < segs.length && out.length < max; i++) {
    const t = segs[i].t, from = i === brk ? t.lastIndexOf("\n", Math.max(0, cut - 1)) + 1 : 0;
    for (const raw of t.slice(from).split("\n")) { const l = raw.trim(); if (l) out.push(l); if (out.length >= max) break; }
  }
  return out;
}
const NEAR = 8;
const good = (l) => l.length >= 8 && /[\p{L}\p{N}]/u.test(l);

// 글 원본(로어북·설명)에 이 줄이 들어 있나. {{...}}가 있으면 값이 바뀌므로 앞뒤 고정된 글이 차례로 나오는지 본다
export function inSource(text, line) {
  text = String(text ?? ""); if (!text || !line) return false; if (text.includes(line)) return true; if (!text.includes("{{")) return false;
  return text.split("\n").some((raw) => {
    if (!raw.includes("{{")) return false;
    const parts = raw.split(/\{\{[^{}]*\}\}/).map((p) => p.trim()).filter(Boolean); if (parts.reduce((n, p) => n + p.length, 0) < 6) return false;
    let at = 0; for (const p of parts) { const i = line.indexOf(p, at); if (i < 0) return false; at = i + p.length; } return true;
  });
}
const firstDiff = (a, b) => { let k = 0; while (k < a.length && k < b.length && a[k] === b[k]) k++; return k; };
// 정규식 규칙이 이 말에서 그 줄을 지우거나 만드나(리스의 요청용 editprocess만). 'cbs' 조건이 든 찾기 식은 여기서 못 푼다
export function ruleTouches(rule, data, { gone = "", made = "" } = {}) {
  if (rule?.type !== "editprocess" || !rule.in || String(rule.in).includes("{{")) return false;
  let flag = rule.ableFlag ? String(rule.flag || "g").replace(/<[^>]*>/g, "").replace(/[^dgimsuvy]/g, "") : "g"; flag = [...new Set(flag)].join("") || "u";
  let res; try { const re = new RegExp(rule.in, flag); if (!re.test(data)) return false; re.lastIndex = 0; const out = String(rule.out ?? "").replaceAll("$n", "\n"); res = /^@@/.test(out) ? data.replace(re, "") : data.replace(re, out); } catch { return false; }
  if (gone && data.includes(gone) && !res.includes(gone)) return true;
  if (made && !data.includes(made) && (res.includes(made) || inSource(rule.out, made))) return true;
  return false;
}

// 한 턴에 남기는 것: { raw, mid, src, out: 칸 목록, chat: [{id, data}], lore: {bot, chat, mod}, rx: {bot, mod}, card: [글] }
export function stageOf({ raw, mid, src, out, character, chat, mods = [] }) {
  const c = character ?? {}, L = (l, name) => (Array.isArray(l) ? l : []).filter((e) => e && typeof e.content === "string" && e.content).map((e) => ({ t: e.content, name: String(e.comment || e.key || name || "").slice(0, 40) })), R = (l, name = "") => (Array.isArray(l) ? l : []).filter((r) => r?.type === "editprocess").map((r) => ({ ...r, name: String(r.comment || name).slice(0, 40) }));
  const greet = [c.firstMessage, ...(Array.isArray(c.alternateGreetings) ? c.alternateGreetings : [])].filter((t) => typeof t === "string" && t);
  return { raw: cellsOf(raw), mid: cellsOf(mid), src: cellsOf(src), out: cellsOf(out), greet, mods: mods.map((m) => String(m?.name ?? "")),
    chat: (Array.isArray(chat?.message) ? chat.message : []).filter((m) => m && !m.disabled).map((m) => ({ id: String(m.chatId ?? ""), data: String(m.data ?? ""), role: m.role })),
    lore: { lorebot: L(c.globalLore), lorechat: L(chat?.localLore), loremod: mods.flatMap((m) => L(m?.lorebook, m?.name)) },
    rx: { rxbot: R(c.customscript), rxmod: mods.flatMap((m) => R(m?.regex, m?.name)) },
    card: [c.desc, c.personality, c.scenario, c.exampleMessage, c.systemPrompt, c.replaceGlobalNote, c.notes, c.postHistoryInstructions, chat?.note].filter((t) => typeof t === "string" && t) };
}
const chatOf = (S, cells, line) => {
  const cell = cells.find((c) => has(c.t, line)); if (!cell) return null;
  let m = cell.memo ? S.chat.find((x) => x.id && x.id === cell.memo) : null;
  m ??= line.length >= 12 ? S.chat.find((x) => has(x.data, line)) : null; if (m) return { cell, m };
  if (S.greet.some((g) => inSource(g, line))) return { cell, first: true };
  return cell.memo && cell.memo !== "dusk-lore" ? { cell, memo: cell.memo } : { cell };
};
const byId = (S, m) => (m.id ? S.chat.find((x) => x.id === m.id) : S.chat.find((x) => x.data === m.data));

// 리스 쪽에서 바뀐 줄의 임자. P·N 직전·이번 stage, line 기준 줄, how, gone·made 사라진·생긴 줄
function risuOwner(P, N, line, how, { gone, made }) {
  const S = how === "off" ? P : N, hit = chatOf(S, S.raw, line), cell = hit?.cell;
  if (cell && MARK.test(cell.t) && !hit.m) return { o: "dusk" };
  if (hit?.m || hit?.first || hit?.memo) {
    if (hit.first) { const g = S.greet.find((t) => inSource(t, line)), still = (T) => T.raw.some((c) => c.t.slice(0, 40) === cell.t.slice(0, 40)); if (!still(how === "off" ? N : P)) return { o: "cut" }; return regexOwner(N, g, { gone, made }); }
    const m = hit.m, p = m ? byId(P, m) : P.chat.find((x) => x.id === hit.memo), q = m ? byId(N, m) : N.chat.find((x) => x.id === hit.memo);
    if (how === "off" && !q) return { o: "chat" };
    if (how === "on" && !p) return { o: "grow" };   // 새로 생긴 대화(정상)
    if (p && q && p.data !== q.data) return { o: "chat" };
    const there = (T, x) => T.raw.some((c) => (x.id && c.memo ? c.memo === x.id : x.data && c.t.includes(x.data.trim().split("\n")[0].slice(0, 60))));
    if (p && q && there(P, p) !== there(N, q)) return { o: "cut" };
    return regexOwner(N, (q ?? p)?.data ?? "", { gone, made });
  }
  for (const [o, list] of Object.entries(S.lore)) { const e = list.find((x) => inSource(x.t, line)); if (e) return { o, name: e.name }; }
  { const T = how === "edit" ? P : null; if (T && gone) for (const [o, list] of Object.entries(T.lore)) { const e = list.find((x) => inSource(x.t, gone)); if (e) return { o, name: e.name }; } }
  if (S.card.some((t) => inSource(t, line))) return { o: "card" };
  if (cell && HYPA.test(cell.t)) return { o: "hypa" };
  return cell ? { o: "preset" } : { o: "unk" };
}
function regexOwner(N, data, { gone, made }) {
  for (const [o, list] of Object.entries(N.rx)) { const r = list.slice(0, 200).find((x) => ruleTouches(x, data, { gone, made })); if (r) return { o, name: r.name }; }
  // 원문에 {{random}} 같은 바뀌는 값이 있으면 정규식 탓이라고 못 한다
  return String(data).includes("{{") ? { o: "unk" } : { o: "rxpreset" };
}
// 어느 단계에서 생겼나(on) / 사라졌나(off). "risu"면 리스가 만든 요청부터 달랐다
// alone(12-14): 켜진 플러그인이 Dusk뿐이면 mid→src 사이에 생긴 글도 Dusk가 넣은 것이다(표식 없는 칸에 붙이는 훅). 어느 단계에도 없는 글은 리스가 나중에 바꾼 것이라 모름
function stageHit(P, N, line, how, alone = false) {
  const mine = alone ? "dusk" : "plug", none = alone ? "unk" : "plug";
  const T = (S) => (S.txt ??= { raw: joined(S.raw), mid: joined(S.mid), src: joined(S.src), out: joined(S.out) }), p = T(P), n = T(N), duskCell = (S) => [...S.out, ...S.src].some((c) => MARK.test(c.t) && has(c.t, line));
  if (P.empty && how !== "on") { if (!has(n.raw, line)) return "risu"; if (!has(n.mid, line)) return "dusk"; if (!has(n.src, line)) return mine; return has(n.out, line) ? none : "dusk"; }   // 12-15 앞 단계 기록 없음: 사라진 줄은 이번 리스 요청에 없으면 리스 쪽
  if (how === "on") {
    if (has(n.raw, line)) return has(p.raw, line) ? "dusk" : "risu";
    if (has(n.mid, line)) return "dusk"; if (has(n.src, line)) return duskCell(N) ? "dusk" : mine; return has(n.out, line) ? "dusk" : none;
  }
  if (has(p.raw, line)) { if (!has(n.raw, line)) return "risu"; if (!has(n.mid, line)) return "dusk"; if (!has(n.src, line)) return mine; return has(n.out, line) ? none : "dusk"; }
  if (has(p.mid, line)) return "dusk"; if (has(p.src, line)) return duskCell(P) ? "dusk" : mine; return has(p.out, line) ? "dusk" : none;
}
// a·b: 직전·이번에 실제로 보낸 글(reqdiff.parseRequest), P·N: 직전·이번 stageOf. 반환 { o, h, name? } 또는 null(끝까지 같음·재료 없음)
export function textCause(a, b, P, N, alone = false) {
  // 12-15 허브 기록(9ea472 등 원인 없음 11건): 앞 요청의 단계 기록이 없으면(본 대화인지 애매한 요청·앱 재시작 등) 원인을 아예 못 냈다
  // → 이번 요청의 단계로 대신 본다(갈라진 줄이 이번 리스 요청·로어북·정규식 어디서 왔는지는 이번 것만으로도 가린다)
  if (!P && N) P = { ...N, raw: [], mid: [], src: [], out: [], txt: undefined, empty: true };   // 앞 단계는 비워 두고(stageHit가 한쪽만으로 가림) 봇·로어북 자료는 이번 것
  if (!a?.segs || !b?.segs || !P || !N) return null;
  const A = a.segs, B = b.segs, n = Math.max(A.length, B.length); let k = 0; while (k < n && A[k] && B[k] && A[k].k === B[k].k && A[k].t === B[k].t) k++;
  if (k >= B.length && k >= A.length) return null;
  const at = A[k] && B[k] && A[k].k === B[k].k ? firstDiff(A[k].t, B[k].t) : 0, was = linesFrom(A, k, at), now = linesFrom(B, k, at), rest = (S) => S.slice(k).map((s) => s.t).join("\n"), ra = rest(A), rb = rest(B);
  // <status> 같은 줄은 여러 말에 똑같이 나온다 → 갈라진 자리 근처(NEAR줄)에서 정말로 사라진·생긴 줄을 먼저 찾고, 없으면 처음 다른 줄
  const pickLine = (l, o, other) => l.slice(0, NEAR).find((x, i) => good(x) && o[i] !== x && !has(other, x)) ?? l.find((x, i) => good(x) && o[i] !== x) ?? l[0] ?? "", pl = pickLine(was, now, rb), cl = pickLine(now, was, ra);
  const gone = !!pl && !has(rb, pl), made = !!cl && !has(ra, cl), opt = { gone: gone ? pl : "", made: made ? cl : "" };
  const solve = (line, how) => { const s = stageHit(P, N, line, how, alone); return s === "risu" ? risuOwner(P, N, line, how, opt) : { o: s }; };
  let res;
  if (made && !gone) { res = { ...solve(cl, "on"), h: "on" }; if (res.o === "grow") res = { ...tailOwner(P, N, pl, "", alone), h: "move" }; }
  else if (gone && !made) res = { ...solve(pl, "off"), h: "off" };
  else if (gone && made) { const on = solve(cl, "on"); if (on.o === "grow") res = { ...solve(pl, "off"), h: "off" }; else { const r = on.o === "unk" ? solve(pl, "off") : on, s = stageHit(P, N, cl, "on", alone); res = { ...(s === "risu" ? risuOwner(P, N, cl, "edit", opt) : r), h: "edit" }; if (res.o === "unk" || res.o === "grow") res = { ...solve(pl, "off"), h: "edit" }; } }
  else res = { ...tailOwner(P, N, pl, cl, alone), h: "move" };
  if (res.o === "grow") res.o = "unk"; return res;
}
// 글은 그대로인데 자리만 달라짐: 대화가 아닌 쪽이 옮겨진 것. 리스 요청에서도 순서가 바뀌었으면 리스 쪽, 아니면 그 글의 임자
function tailOwner(P, N, pl, cl = "", alone = false) {
  const pick = (line) => { if (!line) return null; const hit = chatOf(N, N.raw, line) ?? chatOf(P, P.raw, line); if (!hit) { const S = [...N.out, ...P.out, ...N.src, ...P.src].find((c) => has(c.t, line)); return S ? { o: MARK.test(S.t) || has(joined(N.mid), line) || has(joined(P.mid), line) || alone ? "dusk" : "plug" } : { o: alone ? "unk" : "plug" }; } if (hit.m || hit.first || hit.memo) return null; return risuOwner(P, N, line, has(joined(N.raw), line) ? "on" : "off", {}); };
  return pick(pl) ?? pick(cl) ?? { o: "unk" };
}
// 요청 설정 가운데 무엇이 달라졌나(정해진 이름만)
const CFG = [["think", /think|reason/i], ["temp", /^temperature$/i], ["maxout", /max.*(tokens|output)/i], ["sample", /top_?[pka]|min_?p|penalty|seed|repetition/i], ["safety", /safety/i], ["format", /response|schema|format|mime|modalit/i], ["model", /^model$/i]];
export function cfgChange(a, b) {
  const flat = (v, k = "", path = "", out = {}) => { if (v && typeof v === "object") for (const [x, y] of Object.entries(v)) flat(y, /^\d+$/.test(x) ? k : x, `${path}.${x}`, out); else out[path] = v; return out; };
  let x, y; try { x = flat(JSON.parse(a || "{}")); y = flat(JSON.parse(b || "{}")); } catch { return "other"; }
  const keys = [...new Set([...Object.keys(x), ...Object.keys(y)])].filter((k) => x[k] !== y[k]); if (!keys.length) return "none";
  for (const [name, re] of CFG) if (keys.some((k) => k.split(".").some((p) => re.test(p)))) return name; return "other";
}
const chatCells = (S) => (S?.raw ?? []).filter((c) => c?.memo && c.memo !== "dusk-lore");
export function risuCut(P, N) {
  if (!P || !N || P.empty || N.empty) return false;
  const a = chatCells(P), b = chatCells(N); if (a.length < 2 || !b.length) return false;
  if (a[0].memo === b[0].memo || b.some((c) => c.memo === a[0].memo)) return false;
  // 12-22 허브 95건: Dusk가 앞을 이미 잘라 둔 채팅은 리스가 그 앞쪽을 더 빼도 실제로 보낸 글은 그대로다. 실제로 보낸 글(out)의 첫 대화 말이 이번에도 나갔으면 리스 자르기가 깬 게 아니다
  const sent = (S) => (S.out ?? []).filter((c) => c?.memo && c.memo !== "dusk-lore"), x = sent(P), y = sent(N);
  return !(x.length && y.some((c) => c.memo === x[0].memo));
}
// 판정(vd)까지 합쳐 최종 원인. info: 응답 정보, keep: 이어진 비율 0~1
export function causeOf({ vd, a, b, P, N, info = null, keep = null, brk = -1, hoist = false, alone = false }) {
  const pos = brk < 0 || keep == null ? "none" : keep < 0.1 ? "front" : keep < 0.5 ? "early" : keep < 0.85 ? "mid" : "tail", plain = (o, h = "none") => ({ o, h, p: "none" });
  if (vd === "explicit") return plain("explicit"); if (vd === "provider") return plain("prov"); if (vd === "route") return plain("route"); if (vd === "config") return plain("cfg", cfgChange(a?.cfg, b?.cfg));
  // 2.5.0 '서버 쪽' 다시 가리기: 앞 요청과 3분 넘게 떨어진 턴(time)은 자동 캐시가 시간이 지나 사라진 것으로 본다(허브 깨짐 표본 대부분이 3~5분 간격)
  if (vd === "model" || vd === "time") return plain(info && !info.hasCacheField && !info.geminiUsage ? "nofield" : vd === "time" ? "ttl" : "server");
  if (vd === "packed") return { o: "packed", h: "none", p: pos };
  // 12-16 허브 #632·#647·#658·#573·#628: 리스가 컨텍스트 한도로 매 턴 앞 대화를 잘라 원본(raw)의 첫 대화 말부터 달라졌는데,
  //   Dusk가 그 뒤에 글을 옮겨 갈라진 줄이 Dusk 칸에서 보이면 'Dusk'로 잘못 나왔다 → 직전 원본의 첫 대화 말이 이번 원본에 아예 없으면 리스 자르기
  if (risuCut(P, N)) return { o: "cut", h: "off", p: pos };
  // system을 앞으로 모으는 곳(OpenRouter·Copilot)은 판정과 같은 순서로 본다. gen4sys는 보낸 순서로 남은 글이 문제인 경우
  const H = (hoist || vd === "hoist") && vd !== "gen4sys" ? [hoisted(a), hoisted(b)] : [], t = (H[0] && H[1] ? textCause(H[0], H[1], P, N, alone) : null) ?? textCause(a, b, P, N, alone); for (const S of [P, N]) if (S) delete S.txt; return t ? { ...t, p: pos } : null;
}
// 장기기억 상태(memoryinject noteTrim 줄) → 분석·자르기 이름
export const memState = (t) => (!t ? { a: "none", t: "none" } : { a: Number.isFinite(t.msgs) && Number.isFinite(t.covered) ? (t.msgs - 1 - t.covered > LATE ? "late" : "ok") : "none", t: t.on ? "on" : "off" });
// 2.5.0 사용자가 고칠 수 있는 원인은 그 자리에서 무엇을 바꾸면 되는지까지(캐시 알림·상자에 같이 나옴)
const TIP = Object.freeze({
  ttl: () => " → 앞 요청과 3분 넘게 떨어지면 자동 캐시가 사라지곤 해요. 쉬는 동안엔 ‘캐시 유지 핑’을 3분 간격으로 켜 두면 이어져요",
  route: () => " → 프로바이더(유미 등)의 여러 경로 돌려 쓰기·자동 전환을 끄고 한 곳으로 고정하면 이어져요. 캐시는 주소마다 따로예요",
  prov: () => " → 제공자를 하나로 고정해 주세요. 캐시는 제공자끼리 안 이어져요",
  preset: () => " → 프리셋이 매 턴 앞쪽 글을 바꾸거나 옮겨요. 매 턴 바뀌는 칸(날짜·랜덤·입력 자리 등)을 대화 뒤로 옮기면 이어져요",
  rxpreset: () => " → 요청을 고치는 프리셋 정규식이 지난 대화를 매 턴 바꿔요. 그 정규식을 끄거나 화면 표시용으로 바꾸면 이어져요",
  cfg: (c) => c.h === "think" ? " → 생각(추론) 설정이 앞 요청과 달라졌어요. 생각 켜기·길이를 바꾼 턴은 캐시가 새로 시작돼요" : " → 요청 설정(온도·최대 출력 등)을 바꾼 턴은 캐시가 새로 시작돼요",
  packed: () => " → 프리셋이나 다른 플러그인의 ‘대화 합치기’가 옛 대화를 한 칸으로 묶어요. Gemini 4는 이 모양에서 매 턴 깨지니 합치기를 꺼 주세요",
  nofield: () => " → 이 연결은 응답에 캐시 숫자를 안 보내 줘서 0%로 보여요. 실제로는 캐시됐을 수 있어요"
});
// 신고 #329: 'Dusk · 새로 켜짐'이 'Dusk 플러그인이 새로 켜졌다'로 읽혔다. 켜진 것은 플러그인이 아니라 글이다 → 임자가 플러그인이면 글이 어떻게 됐는지로 쓴다
const PLUG_HOW = Object.freeze({ on: "이번에 새 글을 넣음", off: "넣던 글이 이번엔 빠짐", edit: "넣은 글의 내용이 바뀜", move: "글 자리가 바뀜" });
export const howText = (c) => (!c?.h || c.h === "none" ? "" : ((c.o === "dusk" || c.o === "plug") && PLUG_HOW[c.h]) || HOW[c.h] || "");
// 상자에 보여 줄 한 줄(이름은 이 기기에서만)
export function causeLine(c) {
  if (!c || !OWNER[c.o]) return "";
  const h = howText(c) ? ` · ${howText(c)}` : "", name = c.name ? ` ‘${c.name}’` : "";
  const tip = c.o === "cut" ? (c.t === "off" ? " → ‘옛 대화 자르기’가 꺼져 있어 리스가 매 턴 조금씩 잘라요. 장기 기억 설정에서 켜 주세요" : c.a === "late" ? " → 기억 분석이 밀려 있어 Dusk가 옛 대화를 한꺼번에 자르지 못해요. 장기 기억에서 ‘지난 대화 분석’을 눌러 주세요" : " → 최대 컨텍스트를 넘어 리스가 옛 대화를 뺐어요") : (TIP[c.o] ? TIP[c.o](c) : "");
  return `캐시를 깬 것: ${OWNER[c.o]}${name}${h}${c.r === "cont" ? " · 앞 턴에 이어 또" : ""}${tip}`;
}
