// 내 마지막 말에 붙은 큰 지침 떼어 놓기 (순수, 12-13 사용자 요청): 정규식·모듈이 '마지막 내 말'에만 긴 지침을 붙이면, 다음 턴엔 그 말에서 지침이 사라져
// 직전 요청이 이번 요청의 앞부분이 못 된다(Gemini 4는 끝 약 2천 토큰만 봐준다 → 매 턴 0%). → 지침을 바로 옆 칸으로 나눈다. 그러면 이어붙이기가 다른 '내 말 뒤 글'처럼 다룬다.
// · 채팅에 저장된 내 말이 칸의 맨 앞(또는 맨 뒤)에 글자 그대로 있고, 붙은 글과 빈 줄(없으면 줄바꿈)로 나뉠 때만. 애매하면 그대로 · 글과 순서는 그대로(사이 빈 줄만 칸 나눔이 된다)
// · 태그가 한쪽에만 걸리거나(<입력>…</입력>로 감싼 말), 그림이 달렸거나, 붙은 글이 작으면 그대로
export const EXTRA_MIN = 1200;   // 어림 토큰. 봐주는 끝(약 2,050)에서 내 말·Dusk 글 몫을 뺀 것
const estTok = (t) => { let n = 0; for (const c of t) n += c.charCodeAt(0) > 0x2e80 ? 1 : 0.28; return n; };
// 여닫는 태그가 이 글 안에서 짝이 맞나
function closed(t) { const open = []; for (const [, c, name, self] of t.matchAll(/<(\/?)([A-Za-z가-힣][^<>\n]{0,80}?)(\/?)>/g)) { if (self) continue; const n = name.trim().split(/\s/)[0]; if (!c) open.push(n); else if (open.pop() !== n) return false; } return !open.length; }
export function splitLast(messages, chat) {
  const list = Array.isArray(messages) ? messages : [], none = { messages: list, n: 0 };
  const i = list.findLastIndex((m) => m?.role === "user" && typeof m.memo === "string" && m.memo && m.memo !== "dusk-lore"), m = list[i]; if (!m || typeof m.content !== "string" || m.multimodals?.length || m.cachePoint) return none;
  const raw = (Array.isArray(chat?.message) ? chat.message : []).findLast((x) => x?.role === "user"); if (!raw || raw.chatId !== m.memo) return none;
  const said = String(raw.data ?? "").trim(), text = m.content.trim(); if (!said || text.length <= said.length) return none;
  // 내 말만 든 문단(앞뒤 짧은 태그 포함: <input>말</input>)과 나머지로 나눈다
  const k = text.indexOf(said); if (k < 0 || k !== text.lastIndexOf(said)) return none;
  // 빈 줄로 나뉘는 문단이 먼저. 12-14 신고 #187: 빈 줄 없이 바로 다음 줄부터(또는 바로 윗줄까지) 지침이 붙으면 못 떼어 매 턴 0%였다 → 안 되면 줄 단위로 한 번 더
  const cut = (line) => {
    const re = line ? /\n/g : /\n[ \t]*\n/g, end = k + said.length; re.lastIndex = end;
    const a = re.exec(text)?.index ?? text.length, b = Math.max(0, ...[...text.slice(0, k).matchAll(line ? /\n/g : /\n[ \t]*\n/g)].map((x) => x.index + x[0].length));
    const pre = !text.slice(0, b).trim(), part = text.slice(b, a), rest = pre ? text.slice(a) : a >= text.length ? text.slice(0, b) : "";
    return !rest.trim() || part.length - said.length > 200 || !closed(rest) || !closed(part) || estTok(rest) < EXTRA_MIN ? null : { pre, part, rest };
  };
  const got = cut(false) ?? cut(true); if (!got) return none;
  const { pre, part, rest } = got;
  const extra = { role: "user", content: rest.trim() }, mine = { ...m, content: part.trim() };
  return { messages: [...list.slice(0, i), ...(pre ? [mine, extra] : [extra, mine]), ...list.slice(i + 1)], n: 1 };
}

// 12-13 Lua 봇: 내 말 '채팅 원문'에 이번 턴 자료(<!--…START--> … <!--…END-->)를 써넣었다가 다음 턴에 원문에서 지운다. 원문에 들어 있어 위 방법으로는 못 가린다
// → ① 여닫는 주석 짝이 있으면 바로 ② 없으면 지난번에 지워진 덩어리의 첫 줄·끝 줄 지문을 배워 다음부터, 칸의 맨 앞이나 맨 뒤에 붙은 덩어리만 옆 칸으로 나눈다
// T = { id, text: 직전에 본 내 말 원문(메모리에만), marks: [[첫 줄 지문, 끝 줄 지문]] }
export const TEMP_MIN = 300, MARKS = 12;
const hash = (t) => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const lines = (t) => t.split("\n").map((l) => l.trim()).filter(Boolean);
const PAIR = /^<!--\s*([^<>\n]{0,60}?)(?:START|BEGIN)\s*-->[\s\S]*?<!--\s*\1END\s*-->/i, PAIR_END = /<!--\s*([^<>\n]{0,60}?)(?:START|BEGIN)\s*-->(?:(?!<!--)[\s\S])*<!--\s*\1END\s*-->$/i;
export function learnTemp(chat, T) {
  const all = Array.isArray(chat?.message) ? chat.message : [], was = T.id && all.find((m) => m?.chatId === T.id), now = was ? String(was.data ?? "").trim() : null;
  if (now && T.text && now !== T.text && now.length < T.text.length) {
    const gone = T.text.endsWith(now) ? T.text.slice(0, -now.length) : T.text.startsWith(now) ? T.text.slice(now.length) : "", l = lines(gone);   // 앞이나 뒤의 한 덩어리만 사라졌을 때
    if (l.length >= 3 && estTok(gone) >= TEMP_MIN) { const k = [hash(l[0]), hash(l.at(-1))]; if (!T.marks.some((x) => x[0] === k[0] && x[1] === k[1])) T.marks = [...T.marks, k].slice(-MARKS); }
  }
  const me = all.findLast((m) => m?.role === "user"); T.id = me?.chatId ?? null; T.text = String(me?.data ?? "").trim();
}
function tempOf(text, marks) {
  const a = text.match(PAIR)?.[0]; if (a) return [a, true]; const z = text.match(PAIR_END)?.[0]; if (z) return [z, false];
  if (!marks.length) return null; const rows = text.split("\n"), h = rows.map((l) => (l.trim() ? hash(l.trim()) : ""));
  const first = h.findIndex(Boolean), last = h.findLastIndex(Boolean);
  for (const [s, e] of marks) { if (h[first] === s) { const j = h.indexOf(e, first + 2); if (j > 0 && j < last) return [rows.slice(first, j + 1).join("\n"), true]; } if (h[last] === e) { const i = h.lastIndexOf(s, last - 2); if (i > first) return [rows.slice(i, last + 1).join("\n"), false]; } }
  return null;
}
export function splitTemp(messages, T) {
  const list = Array.isArray(messages) ? messages : [], none = { messages: list, n: 0 };
  const i = list.findLastIndex((m) => m?.role === "user" && typeof m.memo === "string" && m.memo && m.memo !== "dusk-lore"), m = list[i]; if (!m || m.memo !== T.id || typeof m.content !== "string" || m.multimodals?.length || m.cachePoint) return none;
  const text = m.content.trim(), hit = tempOf(text, T.marks); if (!hit || estTok(hit[0]) < TEMP_MIN) return none;
  const [part, front] = hit, rest = (front ? text.slice(text.indexOf(part) + part.length) : text.slice(0, text.lastIndexOf(part))).trim(); if (!rest) return none;
  const extra = { role: "user", content: part }, mine = { ...m, content: rest };
  return { messages: [...list.slice(0, i), ...(front ? [extra, mine] : [mine, extra]), ...list.slice(i + 1)], n: 1 };
}
export const tempFromJSON = (j) => (Array.isArray(j) ? j.filter((x) => Array.isArray(x) && x.length === 2 && x.every((y) => typeof y === "string")).slice(-MARKS) : []);
