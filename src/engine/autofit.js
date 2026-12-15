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
const clone = (l) => l.map((m) => ({ ...m }));

export function createAutoFit() { return { prev: null, sent: new Set(), chars: 0, turn: 0 }; }
// 새로고침 대비(시뮬: 새로고침 턴에 고정한 앞부분을 잃어 한 번 더 깨졌다): 원래 요청과 다르게 보내고 있을 때만 저장한다(같으면 잃어도 안 깨짐)
export const autoFitToJSON = (S) => (S?.prev && S.diverged ? { v: 1, prev: S.prev.map((m) => ({ role: m.role, content: m.content, ...(m.memo ? { memo: m.memo } : {}) })), sent: [...S.sent], chars: S.chars } : null);
export function autoFitFromJSON(j) {
  if (j?.v !== 1 || !Array.isArray(j.prev) || j.prev.some((m) => typeof m?.content !== "string" || typeof m?.role !== "string")) return null;
  return { prev: j.prev.map((m) => ({ ...m })), sent: new Set(Array.isArray(j.sent) ? j.sent.filter((x) => typeof x === "string") : []), chars: Number(j.chars) || 0, turn: 0, diverged: true };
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
export function autoFit(S, list, { cold = false, maxChars = null } = {}) {
  const pass = (why) => { S.prev = Array.isArray(list) ? clone(list) : null; S.sent = new Set(); S.chars = 0; S.diverged = false; return { messages: list, info: { did: false, why } }; };
  if (!Array.isArray(list) || list.some((m) => strOf(m) == null)) { S.prev = null; S.sent = new Set(); S.chars = 0; S.diverged = false; return { messages: list, info: { did: false, why: "media" } }; }
  if (!S.prev) return pass("first");
  if (cold) return pass("cold");
  const P = S.prev, total = list.reduce((n, m) => n + strOf(m).length, 0);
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
  const FP = P.slice(0, pu + 1).filter((m) => !isOwn(m)), FC = list.slice(0, cu + 1);
  const pairs = align(FP.map(keyCell), FC.map(keyCell)), inP = new Set(pairs.map(([i]) => i)), inC = new Set(pairs.map(([, j]) => j));
  if (pairs.length === FP.length && pairs.length === FC.length) { S.prev = [...P.slice(0, pu + 1), ...clone(list.slice(cu + 1))]; S.diverged = S.prev.length !== list.length || S.prev.some((m, i) => m.content !== list[i].content); return { messages: S.prev.slice(), info: { did: false, why: "same" } }; }
  // 달라진 글: 짝 없는 칸들의 덩어리를 비교한다(자리만 옮긴 글은 앞쪽 어딘가에 그대로 있으니 뺀다)
  const unitsP = new Set(FP.flatMap((m) => unitsOf(strOf(m)))), unitsC = new Set(FC.flatMap((m) => unitsOf(strOf(m))));
  const goneP = FP.filter((_, i) => !inP.has(i)).flatMap((m) => unitsOf(strOf(m))).filter((u) => !unitsC.has(u));
  const newC = FC.filter((_, j) => !inC.has(j)).flatMap((m) => unitsOf(strOf(m))).filter((u) => !unitsP.has(u));   // Dusk 글(줄거리 블록 등)도 바뀌면 새 것을 보낸다 — 고정된 옛 것만 남으면 안 된다
  // 바뀜(앞의 것을 대신함): 사라진 덩어리와 첫 줄이 같거나 크게 겹치는 새 덩어리
  const first = (u) => head(u, 40), used = new Set(), replaced = [], added = [];
  for (const u of newC) { const g = goneP.find((x) => !used.has(x) && first(x) === first(u)); if (g) { used.add(g); replaced.push({ was: g, now: u }); } else added.push(u); }
  const removed = goneP.filter((g) => !used.has(g) && !duskUnit(g));
  const fresh = (k) => !S.sent.has(k);
  const R = replaced.filter((r) => fresh("r:" + r.now)), A = added.filter((u) => fresh("a:" + u)), D = removed.filter((u) => fresh("d:" + u));
  const frozenLen = FP.reduce((n, m) => n + strOf(m).length, 0), burst = [...R.map((r) => r.now), ...A].reduce((n, u) => n + u.length, 0) + D.length * 80;
  const cap = maxChars ?? Math.max(AF_MIN_CHARS, Math.round(total * AF_SHARE));
  if (burst > frozenLen * AF_BURST) return pass("burst");   // 거의 다 바뀜(프리셋 교체 등) — 쌓아 보내느니 새로 시작
  if (S.chars + burst > cap) return pass("full");   // 쌓인 바뀐 글이 한도를 넘음 — 한 번 새로 시작
  // 이번 바뀐 글 칸
  let upd = null;
  if (R.length || A.length || D.length) {
    const parts = [HEAD];
    for (const r of R) parts.push(`### Updated (replaces earlier: “${head(r.was)}”)\n${r.now}`);
    for (const u of A) parts.push(`### Added\n${u}`);
    if (D.length) parts.push(`### No longer applies\n${D.map((u) => `- “${head(u)}”`).join("\n")}`);
    upd = { role: "user", content: parts.join("\n\n") };
    for (const r of R) S.sent.add("r:" + r.now); for (const u of A) S.sent.add("a:" + u); for (const u of D) S.sent.add("d:" + u);
    S.chars += burst;
  }
  // 고정한 앞부분 + 이번 요청의 지난 내 말 뒤(새 대화·Dusk 블럭·내 말·뒤 칸). 바뀐 글 칸은 이번 내 말 바로 앞
  const tail = clone(list.slice(cu + 1)), lu = tail.findLastIndex((m) => isChat(m) && m.role === "user");
  if (upd) tail.splice(lu >= 0 ? lu : tail.length, 0, upd);
  const out = [...clone(P.slice(0, pu + 1)), ...tail];
  S.prev = clone(out); S.turn++; S.diverged = true;
  return { messages: out, info: { did: true, why: upd ? "update" : "frozen", replaced: R.length, added: A.length, removed: D.length, chars: S.chars } };
}
