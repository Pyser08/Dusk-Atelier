// 12-25 캐시가 깨진 까닭을 '확정'할 근거(사용자 결정: 확정에 필요한 것을 한 번에 동의받고, 글은 따로 묻는다). 순수 함수만
// 추정으로 남던 것(제공자 쪽·프리셋·프리셋 정규식)을 가릴 수 있게, 앞 요청과 '같음/다름'을 이 기기에서 견준 결과와 숫자, 정해진 이름만 남긴다.
// 주소·프리셋 이름·토글 이름·글은 견주는 데만 쓰고 담지 않는다. 리스는 요청 머리말을 플러그인에 안 주므로 API 키가 바뀌었는지는 알 수 없다
export const SURE = Object.freeze({ cause: "원인 판정 그대로", same: "보낸 글·주소·설정이 모두 같음(제공자 쪽이나 키 바뀜)", prov: "처리한 제공자가 바뀜", path: "보낸 주소나 지역이 바뀜", mver: "모델 버전이 바뀜", cfg: "요청 설정이 바뀜", rest: "앞 요청과 3분 넘게 떨어짐", nofield: "응답에 캐시 칸이 없음", preset: "프리셋을 바꿈", toggle: "프리셋 토글을 바꿈", ptext: "프리셋 글이 바뀜", left: "다른 것은 모두 아님(프리셋 글)", look: "말은 그대로인데 프리셋 정규식이 바꿈", below: "Dusk가 낸 글은 그대로(프로바이더부터 그 뒤)", none: "아직 확정 못 함" });
export const CHG = Object.freeze({ num: "숫자만", time: "날짜·시각", space: "빈칸만", grow: "늘어남", shrink: "줄어듦", word: "단어", swap: "통째로", add: "새로 생김", del: "사라짐", none: "-" });
const GUESS = new Set(["preset", "rxpreset", "server", "ttl", "nofield", "unk", "plug", ""]), SLACK = 2050, REST = 180e3;
// 같음·다름·모름. 한쪽이라도 비면 모름
export const eq3 = (a, b) => (a == null || b == null || a === "" || b === "" ? "unk" : a === b ? "same" : "diff");
// 견줄 주소: 물음표 뒤(키가 있을 수 있다)와 모델 이름·호출 방식은 뺀다. 기기 안에서만 쓰고 담지 않는다
export const urlKey = (url) => String(url ?? "").replace(/[?#][\s\S]*$/, "").replace(/\/models\/[^/:]+/, "/models/*").replace(/:[A-Za-z]+$/, "").replace(/\/+$/, "").toLowerCase();
export const modelVer = (res) => { const s = String(res ?? ""); return (s.match(/"modelVersion"\s*:\s*"([^"\\]{2,120})"/) ?? s.match(/"model"\s*:\s*"([^"\\]{2,120})"/))?.[1] ?? ""; };
// 응답 사용량 묶음의 칸 이름만(캐시 숫자를 다른 이름으로 주는 곳을 찾는다)
export function usageKeys(res) {
  const s = String(res ?? ""), i = Math.max(s.lastIndexOf('"usageMetadata"'), s.lastIndexOf('"usage"')); if (i < 0) return [];
  const a = s.indexOf("{", i); if (a < 0 || a - i > 24) return []; let n = 0, e = a; for (; e < s.length && e < a + 3000; e++) { if (s[e] === "{") n++; else if (s[e] === "}" && !--n) break; }
  return [...new Set([...s.slice(a, e + 1).matchAll(/"([A-Za-z_]{2,40})"\s*:/g)].map((m) => m[1]))].slice(0, 16);
}
export const netOf = (l) => ({ path: urlKey(l?.url), mver: modelVer(l?.response), use: usageKeys(l?.response) });
// 요청 기록에서: 같은 글을 몇 번 보냈나(다시 보내기), 앞 요청과 이번 요청 사이에 다른 요청이 몇 번 끼었나. 시각이 없는 기록이면 사이 수는 모름
export function logTrail(logs, { from = null, at = null, body = "", path = "" } = {}) {
  const L = (Array.isArray(logs) ? logs : []).filter((l) => l?.body), b = String(body ?? ""), o = { tries: b ? L.filter((l) => String(l.body) === b).length : 0 };
  if (Number.isFinite(from) && Number.isFinite(at) && from < at && L.every((l) => Number.isFinite(Number(l.timestamp)))) { const M = L.filter((l) => Number(l.timestamp) > from && Number(l.timestamp) < at && String(l.body) !== b); o.mid = M.length; o.midSame = path ? M.filter((l) => urlKey(l.url) === path).length : 0; }
  return o;
}
const TIME = /\d{1,2}:\d{2}|\d{2,4}\s*[-./년]\s*\d{1,2}|\d\s*(시|분|초|월|일|요일)|\b(am|pm)\b|오전|오후/i;
// 갈라진 줄이 어떻게 달라졌나(글은 안 남긴다)
// 갈라진 줄이 같으면(뒤에 줄이 더 붙거나 빠짐) 그 칸의 길이 차이 d로 본다
export function changeKind(was, now, d = 0) {
  const a = String(was ?? "").trim(), b = String(now ?? "").trim(); if (a === b) return d > 0 ? "grow" : d < 0 ? "shrink" : a ? "space" : "none"; if (!a) return "add"; if (!b) return "del";
  if (a.replace(/\s+/g, "") === b.replace(/\s+/g, "")) return "space";
  if (a.replace(/\d+/g, "#") === b.replace(/\d+/g, "#")) return TIME.test(a) && TIME.test(b) ? "time" : "num";
  if (b.includes(a)) return "grow"; if (a.includes(b)) return "shrink";
  let i = 0, j = 0; const m = Math.min(a.length, b.length); while (i < m && a[i] === b[i]) i++; while (j < m - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  return (i + j) * 2 >= Math.max(a.length, b.length) ? "word" : "swap";
}
// 채팅에 적힌 말은 그대로인데 리스가 만든 요청에서 겉모양만 달라진 지난 말: 몇 개, 끝에서 몇 번째(가까운 쪽·먼 쪽), 줄었나 늘었나. val = 원문에 {{…}}가 있어 값이 바뀔 수 있음
export function lookOf(P, N) {
  if (!P || !N || P.empty || !P.raw?.length || !N.raw?.length) return null;
  const at = new Map(N.chat.map((m, i) => [m.id, i])), was = new Map(P.chat.map((m) => [m.id, m.data])), old = new Map(P.raw.filter((c) => c.memo).map((c) => [c.memo, c.t])); let n = 0, near = Infinity, far = 0, less = 0, more = 0, val = false;
  for (const c of N.raw) { if (!c.memo || !at.has(c.memo) || !old.has(c.memo) || old.get(c.memo) === c.t) continue; const m = N.chat[at.get(c.memo)]; if (was.get(m.id) !== m.data) continue; const d = N.chat.length - 1 - at.get(c.memo); n++; near = Math.min(near, d); far = Math.max(far, d); const k = c.t.length - old.get(c.memo).length; if (k < 0) less++; else if (k > 0) more++; if (m.data.includes("{{")) val = true; }
  return n ? { n, near, far, how: less && !more ? "cut" : more && !less ? "add" : "edit", ...(val ? { val } : {}) } : null;
}
// 단계 기록의 마지막 글을 요청 비교(reqdiff)와 같은 모양으로. 프로바이더 플러그인으로 나간 요청은 실제 본문을 못 보므로 Dusk가 낸 글끼리 견준다
export const segsOf = (S) => (S?.out?.length ? { segs: S.out.map((c, i) => ({ k: `대화 ${i + 1}번째(${c.r ?? "?"})`, t: String(c.t ?? "") })), cfg: "", explicit: false } : null);
// 리스가 답변에 적어 두는 프롬프트 정보(리스 설정 '채팅에 프롬프트 정보 추가하기'를 켠 사람만 있음)를 앞 답변과 견준다. 이름과 글은 담지 않는다
export function promptDiff(chat) {
  const L = (Array.isArray(chat?.message) ? chat.message : []).filter((m) => m && !m.disabled), o = { preset: "unk", toggle: "unk", ptext: "unk" }, z = L.at(-1); if (!z || z.role === "user") return { ...o, wait: !!L.findLast((m) => m.role !== "user")?.promptInfo };
  const max = Number(z.generationInfo?.maxContext) || 0; if (max > 0) o.max = Math.round(max);
  const y = L.slice(0, -1).findLast((m) => m.role !== "user"), a = y?.promptInfo, b = z.promptInfo; if (!a || !b) return o;
  o.preset = eq3(a.promptName, b.promptName);
  if (Array.isArray(a.promptToggles) && Array.isArray(b.promptToggles)) { const T = (l) => new Map(l.map((x) => [String(x?.key), String(x?.value)])), p = T(a.promptToggles), q = T(b.promptToggles), n = [...new Set([...p.keys(), ...q.keys()])].filter((k) => p.get(k) !== q.get(k)).length; o.toggle = n ? "diff" : "same"; if (n) o.togN = n; }
  if (Array.isArray(a.promptText) && Array.isArray(b.promptText) && a.promptText.length && b.promptText.length) o.ptext = JSON.stringify(a.promptText) === JSON.stringify(b.promptText) ? "same" : "diff";
  return o;
}
// 근거로 까닭을 확정한다. owner = 원인 판정(breakcause OWNER). 추정이 아닌 원인은 그대로 확정
export function sureOf(p, owner = "", gap = 0) {
  if (!p) return "none"; if (!GUESS.has(owner)) return "cause"; if (owner === "nofield") return "nofield";
  if (p.whole) { if (p.prov === "diff") return "prov"; if (p.path === "diff") return "path"; if (p.mver === "diff") return "mver"; if (p.cfg === "diff") return "cfg"; if (gap > REST) return "rest"; if (p.seen === "dusk") return "below";   /* 12-26 유미 경로도 모델·설정이 바뀌었는지, 오래 쉬었는지를 먼저 본다(예전엔 모델을 바꾼 턴도 below) */ return p.path === "same" && p.cfg === "same" ? "same" : "none"; }
  if (owner === "plug" || owner === "server" || owner === "ttl") return "none";
  if (p.preset === "diff") return "preset"; if (p.toggle === "diff") return "toggle"; if (p.ptext === "diff" && owner !== "rxpreset") return "ptext";
  if (owner === "rxpreset") return p.alone && p.look && !p.look.val ? "look" : "none";
  return owner === "preset" && p.alone ? "left" : "none";
}
// 앞 요청(A)과 이번 요청(B)을 견준 근거. A·B: { path, mver, prov, cfg } · P·N 단계 기록 · line 갈라진 줄 { prev, cur } · older 더 전 요청들과의 비교
export function proofOf({ seen = "wire", A = null, B = null, P = null, N = null, line = null, d = 0, ratio = null, older = [], alone = false, trail = null, status = null, use = [] } = {}) {
  const mods = P && N && !P.empty ? [P.mods ?? [], N.mods ?? []] : null, modN = mods ? mods[0].filter((x) => !mods[1].includes(x)).length + mods[1].filter((x) => !mods[0].includes(x)).length : 0, look = lookOf(P, N);
  return { seen, path: eq3(A?.path, B?.path), prov: eq3(A?.prov, B?.prov), mver: eq3(A?.mver, B?.mver), cfg: eq3(A?.cfg, B?.cfg), alone: !!alone, mods: mods ? (modN ? "diff" : "same") : "unk", ...(modN ? { modN } : {}), chg: line ? changeKind(line.prev, line.cur, d) : "none",
    ...(ratio != null && older.some((o) => o.ratio > ratio + 0.1) ? { back: true } : {}), ...(look ? { look } : {}), ...(trail ?? {}), ...(Number(status) > 0 ? { status: Number(status) } : {}), ...(use.length ? { use } : {}) };
}
// 기록할 때 마저 채운다: 앞 요청에서 이어지지 않은 양·프롬프트 정보·Dusk가 낸 글의 비교
export function proofDone(p, { rest = null, own = null, sent = null, prompt = null, owner = "", gap = 0 } = {}) {
  if (!p) return null; const { wait, ...pr } = prompt ?? {}, o = { ...p, ...pr }; if (rest != null) { o.rest = Math.round(rest); o.whole = rest <= SLACK; }
  if (own) o.own = { at: own.at, same: own.same, rest: own.rest }; if (sent > 0) o.sent = Math.round(sent); o.sure = sureOf(o, owner, gap); return o;
}
