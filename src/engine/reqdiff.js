// 실제로 보낸 요청 본문 비교·요약 (순수, 12-01): 모델이 읽는 순서(서버 캐시 → 도구 → 시스템 → 대화)로 펴서 처음 달라지는 자리를 찾는다.
const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
// 12-19 OOM: 글이 아닌 칸(PDF·그림 inlineData, 최대 15MB)을 통째 문자열로 남기면 채팅마다 지난 요청 몇 개분이 메모리에 쌓였다 → 길면 길이·지문만 남긴다
const blob = (x) => { const s = JSON.stringify(x) ?? ""; return s.length > 4096 ? `[blob ${s.length}:${hash(s)}]` : s; };
// 2.5.0 '서버 쪽' 다시 가리기: 글 칸의 글 말고 다른 값(Gemini thoughtSignature 같은 것)이 바뀌면 화면엔 안 보여도 서버 입장에선 앞부분이 달라진다
//   → 글 뒤에 짧은 지문을 붙여 비교에 넣는다(type·cache_control은 모양 표시라 뺌)
const PART_PLAIN = new Set(["text", "type", "cache_control"]);
const partMark = (x) => { const keys = Object.keys(x).filter((k) => !PART_PLAIN.has(k)); if (!keys.length) return ""; const o = {}; for (const k of keys) o[k] = x[k]; return `⟨${keys.join(",")}:${hash(JSON.stringify(o))}⟩`; };
const txt = (p) => (Array.isArray(p) ? p.map((x) => (typeof x === "string" ? x : x?.text != null ? x.text + partMark(x) : blob(x))).join("") : String(p ?? ""));
const est = (s) => { let n = 0; for (const c of s) n += c.charCodeAt(0) > 0x2e80 ? 1 : 0.28; return n; };   // 비율만 쓴다(실제 입력 토큰에 맞춰 나눔)
// 어느 글이 어디에 들어갔나. 로어북·프리셋은 표식이 없어 못 가린다
export const MARKS = [["기억", "[Dusk Memory"], ["이야기 시간", "[Dusk Time]"], ["주사위", "[Dusk Dice]\nDice (1-100)"], ["공정한 전개", "[Dusk Fairness]"], ["이미지 태그 알림", "[Dusk · image tag"], ["모듈 호환 안내", "[Dusk · module images]"], ["봇 기본 페르소나", "[Dusk · bot default persona"], ["인물 위키", "<!-- RISUPOT_WIKI_REFERENCE_START"], ["정리 노트", "<!-- RISUPOT_DIRECTOR_NOTE_START"], ["리스바드 BardWiki", "Narrative continuity:"], ["하이파 요약", "<Past Events Summary>"], ["줄거리", "[Dusk Story So Far]"]];
export function segmentsOf(body) {
  let b; try { b = typeof body === "string" ? JSON.parse(body) : body; } catch { return null; }
  if (!b || typeof b !== "object") return null;
  const out = [];
  if (b.cachedContent) out.push({ k: "서버 캐시 이름", t: String(b.cachedContent) });
  if (b.tools) out.push({ k: "도구", t: JSON.stringify(b.tools) });
  const sys = b.systemInstruction ?? b.system_instruction ?? b.system; if (sys) out.push({ k: "시스템 글", t: txt(sys.parts ?? sys) });
  const list = b.contents ?? b.messages; if (!Array.isArray(list)) return null;
  list.forEach((m, i) => out.push({ k: `대화 ${i + 1}번째(${m?.role ?? "?"})`, t: txt(m?.parts ?? m?.content) }));
  return out;
}
// 비교에 쓸 모양으로 한 번만 편다. cfg = 글 말고 나머지 설정(온도·생각·안전 등)
export function parseRequest(body) {
  const segs = segmentsOf(body); if (!segs) return null;
  let cfg = ""; try { const { contents, messages, systemInstruction, system_instruction, system, cachedContent, tools, stream, ...rest } = JSON.parse(body); cfg = JSON.stringify(rest); } catch { /* 비교만 빠짐 */ }
  return { segs, cfg, explicit: segs.some((s) => s.k === "서버 캐시 이름"), total: segs.reduce((n, s) => n + est(s.t), 0) };
}
export function diffParsed(a, b) {
  if (!a || !b) return null;
  const A = a.segs, B = b.segs, total = B.reduce((n, s) => n + s.t.length, 0), find = (l) => l.find((s) => s.k === "시스템 글")?.t ?? ""; let same = 0, tok = 0;
  const base = { sysLen: find(B).length, sysSame: find(A) === find(B), cfgSame: a.cfg === b.cfg, msgs: [A.length, B.length] };
  for (let i = 0; i < B.length; i++) {
    const x = A[i], y = B[i]; if (x && x.k === y.k && x.t === y.t) { same += y.t.length; tok += est(y.t); continue; }
    let k = 0; if (x && x.k === y.k) while (k < x.t.length && k < y.t.length && x.t[k] === y.t[k]) k++;
    tok += est(y.t.slice(0, k)); const cut = (t) => String(t ?? "").slice(Math.max(0, k - 20), k + 60).replace(/\s+/g, " ");
    return { ...base, ratio: total ? (same + k) / total : 1, tokRatio: b.total ? tok / b.total : 1, restRatio: b.total ? Math.max(0, (a.total ?? 0) - tok) / b.total : 0, where: y.k, at: k, len: y.t.length, prev: x ? cut(x.t) : "(없음)", cur: cut(y.t) };   // restRatio(12-09): 직전 요청 중 같은 앞부분 뒤에 남은 양(이번 입력 대비) — Gemini 4는 이게 작아야 캐시
  }
  return { ...base, ratio: 1, tokRatio: 1, restRatio: b.total ? Math.max(0, (a.total ?? 0) - tok) / b.total : 0, where: "", at: 0, len: 0, prev: "", cur: "" };
}
// 중간 업체가 system을 모두 앞으로 모아 보낸다고 치고 다시 비교(Gemini는 대화 중간 system이 없다). OpenAI 형식일 때만
export function hoisted(p) {
  if (!p) return null; const sys = p.segs.filter((s) => /\((system|developer)\)$/.test(s.k)); if (!sys.length) return null;
  const rest = p.segs.filter((s) => !sys.includes(s)), segs = [...sys.map((s, i) => ({ k: `모은 system ${i + 1}번째`, t: s.t, from: s.k })), ...rest.map((s, i) => ({ k: `모은 뒤 대화 ${i + 1}번째`, t: s.t, from: s.k }))];
  return { ...p, segs, sysN: sys.length, sysTok: sys.reduce((n, s) => n + est(s.t), 0) };
}
export function diffHoisted(a, b) {
  const A = hoisted(a), B = hoisted(b); if (!A || !B) return null; const d = diffParsed(A, B);
  // 12-01: 직전 요청에서 갈라진 뒤 남아 있던 글(Gemini 4는 직전 요청 전체가 이어져야 캐시) — 칸·크기·첫머리
  const at = d.where ? A.segs.findIndex((s) => s.k === d.where) : -1, rest = at >= 0 ? A.segs.slice(at) : [];
  const tail = rest.map((s, j) => ({ from: s.from ?? s.k, tok: B.total ? est(j === 0 ? s.t.slice(d.at) : s.t) / B.total : 0, head: String(j === 0 ? s.t.slice(d.at) : s.t).slice(0, 24).replace(/\s+/g, " ") }));
  return { tokRatio: d.tokRatio, where: B.segs.find((s) => s.k === d.where)?.from ?? "", kind: d.where, at: d.at, prev: d.prev, cur: d.cur, sysN: [A.sysN, B.sysN], sysRatio: B.total ? B.sysTok / B.total : 0, tail };
}
export const diffRequests = (a, b) => diffParsed(parseRequest(a), parseRequest(b));
// 요청 모양 요약(글 없음): 칸 수·길이·지문, 표식이 있는 글의 자리
export function layoutOf(p) {
  if (!p) return null;
  const sys = p.segs.find((s) => s.k === "시스템 글"), chat = p.segs.filter((s) => s.k.startsWith("대화"));
  const marks = []; for (const [name, m] of MARKS) for (const s of p.segs) { const at = s.t.indexOf(m); if (at >= 0) marks.push(`${name}: ${s.k.startsWith("대화") ? `${s.k}, 끝에서 ${chat.length - chat.indexOf(s)}번째` : `${s.k} ${Math.round((at / Math.max(1, s.t.length)) * 100)}% 자리`}`); }
  return { sysLen: sys?.t.length ?? 0, sysHash: sys ? hash(sys.t) : "-", sysHead: sys ? hash(sys.t.slice(0, 4000)) : "-", chat: chat.length, first: chat[0] ? hash(chat[0].t) : "-", cfg: hash(p.cfg), explicit: p.explicit, marks };
}
