// 12-15 자동 맞춤(시험, 설정 inject.autoFit · 기본 꺼짐) — 사용자 결정: 외부 모델 없이, 지금 규칙(로어북 칸·고정 글·바뀌는 큰 글·Dusk 블럭)이
// 못 잡는 깨짐에도 대처한다. 다른 캐시 맞춤을 다 거친 마지막 단계.
//  · 직전에 보낸 요청의 '지난 내 말'까지는 글자 그대로 다시 보낸다(앞부분 고정). 그 안에서 이번에 달라진 글은 고정된 쪽을 그대로 두고,
//    새 글만 이번 내 말 바로 앞의 '바뀐 글' 칸에 모아 보낸다(앞의 것을 대신함 · 새로 생김 · 이제 적용 안 됨 — 사용자 결정: 모두 허용)
//  · 달라진 글을 어디까지 묶을지: 칸 안을 문단으로 나누되, 태그(<x>…</x>)와 제목(#) 아래 문단은 한 덩어리로 — 맥락이 잘리지 않게
//  · 이미 보낸 바뀐 글은 다시 보내지 않는다(고정된 앞부분과 계속 다르게 보여도). 자리만 옮긴 글은 이미 앞에 있으니 보내지 않는다
//  · 새로 시작: 앞 요청이 없거나 캐시가 식었을 때(공짜), 대화 말을 고치거나 지웠을 때(옛 말을 남기면 안 됨), 쌓인 바뀐 글이 한도를 넘거나
//    한 번에 너무 많이 바뀌었을 때(그만큼 쌓아 보내느니 한 번 새로 시작하는 게 싸다)
// 순수 함수: 상태 S는 이 기기 메모리에만(새로고침하면 첫 턴은 그대로 보내고 다음부터 다시 맞춘다).
export const AF_MARK = "[Dusk · prompt updates";
const HEAD = `${AF_MARK} — earlier text above was kept unchanged so the prompt stays cached. Entries here REPLACE the matching earlier text; entries under "No longer applies" must be ignored from now on. Not the user's words.]`;
export const AF_MIN_CHARS = 30000, AF_SHARE = 0.25, AF_BURST = 0.5;
const strOf = (m) => (typeof m?.content === "string" ? m.content : null);
const isChat = (m) => typeof m?.memo === "string" && m.memo !== "" && (m.role === "user" || m.role === "assistant" || m.role === "model");
const isOwn = (m) => typeof m?.content === "string" && m.content.startsWith(AF_MARK);
const duskUnit = (u) => /^\s*\[(?:Dusk|System · Dusk)/.test(u);   // 사라진 Dusk 칸은 '이제 적용 안 됨'으로 알리지 않는다(지난 턴 기억 칸은 장부가 맡고, 새 기억은 뒤에 따로 온다)
const keyCell = (m) => `${m?.role}\u0001${strOf(m)}`;
const head = (t, n = 70) => { const l = String(t).split("\n").map((x) => x.trim()).find((x) => x.length >= 4) ?? String(t).trim(); return l.length > n ? l.slice(0, n) + "…" : l; };
// 12-18 알림에 쓰는 첫머리: 태그만 있는 줄(<lore> 등)은 건너뛰고 그 태그를 앞에 붙인다 — 예전엔 “<lore>”만 적혀 어느 글인지 몰랐다
const label = (t, n = 70) => { const ls = String(t).split("\n").map((x) => x.trim()).filter(Boolean), tags = [];
  for (const l of ls) { if (/^<[A-Za-z][^<>]{0,60}>$/.test(l)) { tags.push(l); continue; } if (l.length < 4) continue; return head(tags.join(" ") + (tags.length ? " " : "") + l, n); }
  return head(t, n); };
const clone = (l) => l.map((m) => ({ ...m }));

export function createAutoFit() { return { prev: null, sent: new Set(), chars: 0, turn: 0, carry: new Set() }; }
// 12-15 지난 내 말 뒤 칸(감싼 모듈 지침 등): 이번에 바뀌었고 크기가 중간(Gemini 4가 봐주는 끝 약 2천 토큰을 넘고, 매 턴 다시 보내도 될 만큼)이면
// 지난번 것을 그 자리(지난 내 말 바로 뒤)에 그대로 둔다(허브 #343). 감싸개 태그 칸이 있거나 이미 이번 요청에 그대로 있으면 하지 않는다. 큰 고정 칸은 다른 맞춤(앞으로 옮기기)이 맡는다
export const AF_POST_MIN = 4000, AF_POST_MAX = 40000;
function keepPostOf(P, pu, list, cu) {
  const post = P.slice(pu + 1).filter((m) => !isOwn(m)), len = post.reduce((n, m) => n + strOf(m).length, 0);
  if (!post.length || len < AF_POST_MIN || len > AF_POST_MAX) return [];
  if (post.some((m) => /^\s*<\/?[A-Za-z][^>]{0,60}>\s*$/.test(strOf(m)) )) return [];   // 감싸개(<Past conversations> 같은 태그만 있는 칸)
  const rest = list.slice(cu + 1), r = rest.findIndex(isChat); if (r < 0) return [];   // 다시 생성 — 답이 없다
  const now = new Set(rest.map(keyCell)); if (post.every((m) => now.has(keyCell(m)))) return [];   // 이미 그대로 다시 들어 있음(장부)
  const curPost = rest.slice(rest.findLastIndex((m) => isChat(m) && m.role === "user") + 1);
  if (post.length === curPost.length && post.every((m, i) => keyCell(m) === keyCell(curPost[i]))) return [];   // 바뀌지 않은 뒤 칸 — 다른 맞춤에 맡긴다
  return post;
}
// 새로고침 대비(시뮬: 새로고침 턴에 고정한 앞부분을 잃어 한 번 더 깨졌다): 원래 요청과 다르게 보내고 있을 때만 저장한다(같으면 잃어도 안 깨짐)
export const autoFitToJSON = (S) => (S?.prev && S.diverged ? { v: 1, prev: S.prev.map((m) => ({ role: m.role, content: m.content, ...(m.memo ? { memo: m.memo } : {}) })), sent: [...S.sent], chars: S.chars, age: S.age ?? 0, carry: [...(S.carry ?? [])], gone: [...(S.gone ?? [])], repl: [...(S.repl ?? new Map())] } : null);
export function autoFitFromJSON(j) {
  if (j?.v !== 1 || !Array.isArray(j.prev) || j.prev.some((m) => typeof m?.content !== "string" || typeof m?.role !== "string")) return null;
  return { prev: j.prev.map((m) => ({ ...m })), sent: new Set(Array.isArray(j.sent) ? j.sent.filter((x) => typeof x === "string") : []), chars: Number(j.chars) || 0, age: Number(j.age) || 0, turn: 0, diverged: true, carry: new Set(Array.isArray(j.carry) ? j.carry.filter((x) => typeof x === "string") : []), gone: new Set(Array.isArray(j.gone) ? j.gone.filter((x) => typeof x === "string") : []), repl: new Map(Array.isArray(j.repl) ? j.repl.filter((x) => Array.isArray(x) && x.length === 2 && x.every((y) => typeof y === "string")) : []) };
}

// 칸 글 → 덩어리: 빈 줄 문단, 단 열린 태그가 닫힐 때까지와 제목 아래 다음 제목 전까지는 한 덩어리
export function unitsOf(text) {
  const paras = String(text ?? "").split(/\n[ \t]*\n/), out = [];
  let cur = null, open = [];
  const opens = (p) => { for (const m of p.matchAll(/<\/?([A-Za-z][\w:.-]{0,40})(?:\s[^<>]*)?>/g)) { const tag = m[1].toLowerCase(); if (m[0].startsWith("</")) { const i = open.lastIndexOf(tag); if (i >= 0) open.splice(i); } else if (!m[0].endsWith("/>")) open.push(tag); } };
  for (const p of paras) {
    if (!p.trim()) { if (cur != null) cur += "\n\n" + p; continue; }
    const startHeader = /^\s{0,3}#{1,6}\s/.test(p) && !open.length;
    if (cur == null || (!open.length && (startHeader || !/^\s{0,3}#{1,6}\s/.test(cur.split("\n")[0])))) { if (cur != null) out.push(cur); cur = p; }
    else cur += "\n\n" + p;
    opens(p);
  }
  if (cur != null) out.push(cur);
  return out.map((u) => u.replace(/\s+$/, "")).filter((u) => u.trim());
}

// 두 칸 목록의 같은 칸 짝(최장 공통 부분열, 칸이 많으면 앞뒤 같은 부분만 맞추고 가운데는 짝 없음)
function align(A, B) {
  let s = 0; while (s < A.length && s < B.length && A[s] === B[s]) s++;
  let e = 0; while (e < A.length - s && e < B.length - s && A[A.length - 1 - e] === B[B.length - 1 - e]) e++;
  const a = A.slice(s, A.length - e), b = B.slice(s, B.length - e), pairs = [];
  if (a.length * b.length <= 250000) {
    const L = Array.from({ length: a.length + 1 }, () => new Int32Array(b.length + 1));
    for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    let i = 0, j = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { pairs.push([s + i, s + j]); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++; }
  }
  const all = []; for (let k = 0; k < s; k++) all.push([k, k]); all.push(...pairs); for (let k = 0; k < e; k++) all.push([A.length - e + k, B.length - e + k]);
  return all;
}

// list: 이번에 보낼 요청(다른 캐시 맞춤을 다 거친 것). 반환 { messages, info: { did, why, added, replaced, removed, chars } }
export function autoFit(S, list, o = {}) { const P0 = S.prev, r = autoFit0(S, list, o);
  if (globalThis.process?.env?.AF_DEBUG && P0) { const A = P0.map(keyCell), B = r.messages.map(keyCell); let k = 0; while (k < A.length && k < B.length && A[k] === B[k]) k++; if (k < A.length) console.log(`[AF] ${r.info.why} 갈라짐 칸 ${k}/${A.length}: 이전 ${JSON.stringify(String(A[k]).slice(0, 70))} | 지금 ${JSON.stringify(String(B[k] ?? "").slice(0, 70))}`); }   // 시뮬 진단(AF_DEBUG=1)
  return r; }
function autoFit0(S, list, { cold = false, maxChars = null, capOf = null } = {}) {
  S.carry ??= new Set(); S.sent ??= new Set();
  const pass = (why) => { S.prev = Array.isArray(list) ? clone(list) : null; S.sent = new Set(); S.chars = 0; S.diverged = false; S.carry = new Set(); S.gone = new Set(); S.repl = new Map(); S.age = 0; return { messages: list, info: { did: false, why } }; };
  if (!Array.isArray(list) || list.some((m) => strOf(m) == null)) { S.prev = null; S.sent = new Set(); S.chars = 0; S.diverged = false; S.carry = new Set(); S.gone = new Set(); S.repl = new Map(); return { messages: list, info: { did: false, why: "media" } }; }
  if (!S.prev) return pass("first");
  if (cold) return pass("cold");
  const P = S.prev, total = list.reduce((n, m) => n + strOf(m).length, 0); S.age = (S.age ?? 0) + 1;
  // 12-23 학습기(engine/cachelearn.js): 더 쌓는 게 싼지 이 채팅에서 잰 값으로 본다. 서버가 캐시를 자주 못 쓰는 채팅은 옛 한도(요청의 25%)보다 일찍 비우는 게 싸다
  const capFor = (n) => (maxChars != null || !capOf || n <= AF_MIN_CHARS ? maxChars ?? Math.max(AF_MIN_CHARS, Math.round(total * AF_SHARE)) : Math.max(AF_MIN_CHARS, Number(capOf({ base: total, grown: n, turns: S.age, min: AF_MIN_CHARS })) || 0));
  // 지난 내 말(직전 요청의 마지막 내 말) — 이번 요청에서 같은 말을 찾는다. 그 앞의 대화 말은 같은 순서·같은 글이어야 한다
  const pu = P.findLastIndex((m) => isChat(m) && m.role === "user"); if (pu < 0) return pass("nochat");
  // 대화 말을 앞에서부터 맞춰 본다. 지난 말을 고치거나 지웠으면(옛 대화 자르기 포함) 그 말 바로 앞까지만 고정하고 나머지는 이번 요청 그대로
  // (예전 시뮬: 통째로 손을 떼면 고정해 보내던 앞부분과 달라져 그 턴에 한 번 더 깨졌다). 이미 보낸 '바뀐 글' 칸은 함께 가져간다(앞의 옛 글과 짝)
  const chatP = P.slice(0, pu + 1).filter(isChat), chatsC = list.filter(isChat);
  let i0 = 0; while (i0 < chatP.length && i0 < chatsC.length && chatP[i0].memo === chatsC[i0].memo && strOf(chatP[i0]) === strOf(chatsC[i0])) i0++;
  if (i0 < chatP.length) {
    if (i0 === 0) return pass("chat-moved");
    const aP = P.indexOf(chatP[i0 - 1]), aC = list.indexOf(chatsC[i0 - 1]);
    const out = [...clone(P.slice(0, aP + 1)), ...clone(P.slice(aP + 1).filter(isOwn)), ...clone(list.slice(aC + 1))];
    S.prev = clone(out); S.diverged = JSON.stringify(out) !== JSON.stringify(list); return { messages: out, info: { did: true, why: "partial" } };
  }
  const cu = list.indexOf(chatsC[chatP.length - 1]);   // 다시 생성처럼 같은 턴을 다시 보내도 같은 고정 앞부분을 쓴다
  const FP = P.slice(0, pu + 1).filter((m) => !isOwn(m) && !S.carry.has(keyCell(m))), FC = list.slice(0, cu + 1);
  const pairs = align(FP.map(keyCell), FC.map(keyCell)), inP = new Set(pairs.map(([i]) => i)), inC = new Set(pairs.map(([, j]) => j));
  if (pairs.length === FP.length && pairs.length === FC.length && !S.gone?.size && !S.repl?.size && ![...S.sent].some((k) => k.startsWith("a:"))) {   // 알린 꺼짐·대신함이 남아 있으면 되돌아갔는지 아래에서 본다
    const tail = clone(list.slice(cu + 1)), keep = keepPostOf(P, pu, list, cu);
    if (keep.length) { const r = tail.findIndex(isChat), drop = new Set(keep.map(keyCell)); for (let i = Math.max(r, 0) - 1; i >= 0; i--) if (drop.has(keyCell(tail[i]))) tail.splice(i, 1); tail.splice(0, 0, ...clone(keep)); for (const m of keep) S.carry.add(keyCell(m)); S.chars += keep.reduce((n, m) => n + strOf(m).length, 0); }
    if (S.chars > capFor(S.chars)) return pass("full");
    S.prev = [...P.slice(0, pu + 1), ...tail]; S.diverged = S.prev.length !== list.length || S.prev.some((m, i) => m.content !== list[i].content);
    return { messages: S.prev.slice(), info: { did: S.diverged, why: keep.length ? "post" : S.diverged ? "frozen" : "same" } }; }
  // 달라진 글: 짝 없는 칸들의 덩어리를 비교한다(자리만 옮긴 글은 앞쪽 어딘가에 그대로 있으니 뺀다)
  const unitsP = new Set(FP.flatMap((m) => unitsOf(strOf(m)))), unitsC = new Set(FC.flatMap((m) => unitsOf(strOf(m))));
  // 줄 단위로도 본다: 다른 맞춤이 칸을 합치거나 나눠 옮기면(고정 글 앞으로 옮기기 등) 덩어리 모양만 달라지고 글은 그대로다
  const linesOf = (l) => new Set(l.flatMap((m) => strOf(m).split("\n").map((x) => x.trim()).filter(Boolean))), LP = linesOf(P.slice(0, pu + 1)), LC = linesOf(FC);
  const within = (u, L) => u.split("\n").map((x) => x.trim()).filter(Boolean).every((x) => L.has(x));
  const goneP = FP.filter((_, i) => !inP.has(i)).flatMap((m) => unitsOf(strOf(m))).filter((u) => !unitsC.has(u) && !within(u, LC));
  const LT = linesOf(list.slice(cu + 1));   // 이번 요청 뒤쪽(내 말 뒤 지침 등)에 이미 있는 글을 장부가 옛 자리에 다시 넣은 것은 새 소식이 아니다
  const newC = FC.filter((_, j) => !inC.has(j)).flatMap((m) => unitsOf(strOf(m))).filter((u) => !unitsP.has(u) && !within(u, LP) && !within(u, LT));
  // 바뀜(앞의 것을 대신함): 사라진 덩어리와 첫 줄이 같거나 크게 겹치는 새 덩어리
  // 12-25: '새로 생김·대신함'으로 알린 글은 고정한 앞부분(FP)에 없어, 나중에 꺼져도 아무 말 없이 계속 켜진 것으로 남았다 → 알린 글도 사라졌는지 본다
  const here = (u) => unitsC.has(u) || within(u, LC);
  S.gone ??= new Set(); S.repl ??= new Map();
  const ownOff = [...new Set([...[...S.sent].filter((k) => k.startsWith("a:")).map((k) => k.slice(2)), ...[...S.repl].filter(([, was]) => !here(was)).map(([now]) => now)])].filter((u) => !here(u) && !within(u, LT) && !duskUnit(u) && !S.gone.has(u));
  const first = (u) => head(u, 40), used = new Set(), replaced = [], added = [];
  for (const u of newC) { const g = [...ownOff, ...goneP].find((x) => !used.has(x) && first(x) === first(u)); if (g) { used.add(g); replaced.push({ was: g, now: u }); } else added.push(u); }
  const removed = goneP.filter((g) => !used.has(g) && !duskUnit(g) && !S.sent.has("w:" + g));   // 이미 '대신함'으로 알린 옛 글은 사라진 것으로 다시 알리지 않는다
  const fresh = (k) => !S.sent.has(k);
  const R = replaced.filter((r) => fresh("r:" + r.now)), A = added.filter((u) => fresh("a:" + u)), D = [...removed.filter((u) => fresh("d:" + u)), ...ownOff.filter((u) => !used.has(u))];
  // 12-15 되돌아감(A→B→A): '이제 적용 안 됨'으로 알린 글이 다시 들어왔거나(로어북 켬→끔→켬), '대신함'으로 바꾼 글이 예전 글로 돌아갔으면(800→900→800)
  // 고정된 앞부분과 같아 보여도 다시 알린다 — 안 그러면 모델은 지난 알림(꺼짐·900)을 계속 따른다
  const back = [...S.gone].filter((u) => here(u) && !D.includes(u));
  // 12-18 다시 켜짐은 앞에 본문이 그대로 남아 있으면 첫머리만 다시 가리킨다(Jevcache 로어북 보관소 참고 — 다시 켤 때마다 본문을 또 붙여 쌓이던 것).
  // 고정해 보내는 앞부분(지난 바뀐 글 칸 포함)에 줄이 다 있고, 같은 첫머리를 가진 다른 덩어리가 없을 때만. 아니면(자르기로 사라짐 등) 예전처럼 본문째
  const backRef = new Set(back.filter((u) => within(u, LP) && ![...unitsP].some((x) => x !== u && label(x) === label(u))));
  const rev = [...S.repl].filter(([now, was]) => here(was) && !here(now)).map(([now, was]) => ({ was: now, now: was }));
  for (const r of rev) R.push(r);
  // 한 번에 거의 다 바뀜 판정은 앞에 남는 옛 글(대신함·사라짐)로만 — 새로 생긴 글은 어차피 한 번은 보내야 해서 새로 시작해도 싸지 않다(허브 #324·#335 큰 로어 켜짐)
  const frozenLen = FP.reduce((n, m) => n + strOf(m).length, 0), stale = R.reduce((n, r) => n + r.was.length, 0) + D.reduce((n, u) => n + (ownOff.includes(u) ? 0 : u.length), 0), burst = [...R.map((r) => r.now), ...A, ...back.filter((u) => !backRef.has(u))].reduce((n, u) => n + u.length, 0) + (D.length + backRef.size) * 80;
  const cap = capFor(S.chars + burst);
  if (globalThis.process?.env?.AF_DEBUG && burst > frozenLen * AF_BURST) console.log("[AF burst]", frozenLen, burst, JSON.stringify({ R: R.map((r) => [head(r.was, 50), head(r.now, 50), r.now.length]), A: A.map((u) => [head(u, 60), u.length]), D: D.map((u) => head(u, 60)) }).slice(0, 1500));
  if (stale > frozenLen * AF_BURST) return pass("burst");   // 거의 다 바뀜(프리셋 교체 등) — 쌓아 보내느니 새로 시작
  if (S.chars + burst > cap) return pass("full");   // 쌓인 바뀐 글이 한도를 넘음 — 한 번 새로 시작
  // 이번 바뀐 글 칸
  let upd = null;
  if (R.length || A.length || D.length || back.length) {
    const parts = [HEAD];
    for (const r of R) parts.push(`### Updated (replaces earlier: “${head(r.was)}”)\n${r.now}`);
    for (const u of A) parts.push(`### Added\n${u}`);
    for (const u of back) if (!backRef.has(u)) parts.push(`### Applies again (cancels the earlier “No longer applies”)\n${u}`);
    if (backRef.size) parts.push(`### Applies again (cancels the earlier “No longer applies” — the full text is still above)\n${[...backRef].map((u) => `- “${label(u)}”`).join("\n")}`);
    if (D.length) parts.push(`### No longer applies\n${D.map((u) => `- “${label(u)}”`).join("\n")}`);
    upd = { role: "user", content: parts.join("\n\n") };
    for (const r of R) { S.sent.add("r:" + r.now); S.sent.add("w:" + r.was); S.sent.delete("r:" + r.was); S.sent.delete("a:" + r.was); S.repl.delete(r.was); for (const [k, w] of S.repl) if (w === r.was) S.repl.delete(k); S.repl.set(r.now, r.was); }
    for (const u of A) { S.sent.add("a:" + u); S.gone.delete(u); } for (const u of D) { S.sent.add("d:" + u); S.sent.delete("a:" + u); S.sent.delete("r:" + u); S.gone.add(u); const w = S.repl.get(u); if (w != null) { S.repl.delete(u); S.gone.add(w); } }
    for (const u of back) { S.sent.delete("d:" + u); S.sent.delete("w:" + u); S.gone.delete(u); if (!unitsP.has(u)) S.sent.add("a:" + u); }
    S.chars += burst;
  }
  // 고정한 앞부분 + 이번 요청의 지난 내 말 뒤(새 대화·Dusk 블럭·내 말·뒤 칸). 바뀐 글 칸은 이번 내 말 바로 앞
  const tail = clone(list.slice(cu + 1)), lu = tail.findLastIndex((m) => isChat(m) && m.role === "user");
  if (upd) tail.splice(lu >= 0 ? lu : tail.length, 0, upd);
  const keep = keepPostOf(P, pu, list, cu); if (keep.length) { const r = tail.findIndex(isChat), drop = new Set(keep.map(keyCell)); for (let i = Math.max(r, 0) - 1; i >= 0; i--) if (drop.has(keyCell(tail[i]))) tail.splice(i, 1); tail.splice(0, 0, ...clone(keep)); for (const m of keep) S.carry.add(keyCell(m)); S.chars += keep.reduce((n, m) => n + strOf(m).length, 0); }
  const out = [...clone(P.slice(0, pu + 1)), ...tail];
  S.prev = clone(out); S.turn++; S.diverged = true;
  return { messages: out, info: { did: true, why: upd ? "update" : "frozen", replaced: R.length, added: A.length, removed: D.length, chars: S.chars } };
}
