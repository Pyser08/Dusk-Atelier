// 12-22 프로바이더 끝단 확인(순수): Dusk가 넘긴 글이 프로바이더(유미 등)를 지나 실제로 나간 본문에 남아 있는지 리스 요청 기록으로 본다.
// 시험(진짜 유미 1.22.0, 옵션 없음): 리스바드는 최종 본문·답·토큰 모두, 원본 리스 웹은 최종 본문만("Streamed Fetch") 기록에 남는다.
// 요청·응답은 바꾸지 않는다. 글은 저장하지 않고 세어 낸 숫자만 돌려준다. 가려낼 수 없으면 추측하지 않고 null(모름).
import { MARKER } from "./memoryinject.js";
import { normLog, usageIn } from "./gemtail.js";
const MAX_LINES = 300, CLIP = 80, MIN = 8;
const norm = (s) => String(s ?? "").replace(/\s+/g, "");   // 프로바이더가 줄바꿈·띄어쓰기를 바꿔도 같은 글로 본다
const textOf = (m) => (typeof m?.content === "string" ? m.content : Array.isArray(m?.content) ? m.content.map((p) => (typeof p?.text === "string" ? p.text : "")).join("\n") : "");
const linesOf = (t) => String(t).split("\n").map((l) => norm(l).slice(0, CLIP)).filter((l) => l.length >= MIN && !l.includes("{{"));   // {{user}} 같은 칸은 리스가 나중에 바꾼다
const longest = (l) => l.reduce((a, b) => (b.length > a.length ? b : a), "");
// 보내기 직전 글 → 나중에 찾을 열쇠. need: 이번 요청임을 가리는 줄(내 마지막 말·맨 앞 지침). 보조 호출(기억 기록·번역)도 내 말을 담으므로 맨 앞 지침까지 있어야 본 요청으로 본다
export function probeKeys(messages) {
  const list = Array.isArray(messages) ? messages : [], user = [...list].reverse().find((m) => m?.role === "user" && !textOf(m).trim().startsWith("[Dusk") && textOf(m).trim());
  const head = list.find((m) => m?.role === "system" && !textOf(m).includes(MARKER) && linesOf(textOf(m)).length);
  const mem = [...new Set(list.filter((m) => textOf(m).includes(MARKER)).flatMap((m) => { const t = textOf(m); return linesOf(t.slice(t.indexOf(MARKER))); }))].slice(0, MAX_LINES);
  const ask = user ? norm(textOf(user).split("\n").sort((a, b) => norm(b).length - norm(a).length)[0]).slice(0, CLIP) : "";
  return { ask: ask.length >= 2 ? ask : "", head: head ? longest(linesOf(textOf(head))) : "", mem };
}
// 본문 JSON 안의 글을 모두 이어 붙인다. 못 읽으면(잘린 기록 등) null
export function bodyText(body) {
  let o; try { o = typeof body === "string" ? JSON.parse(body) : body; } catch { return null; } if (!o || typeof o !== "object") return null;
  const out = [], stack = [o]; let n = 0;
  while (stack.length && n++ < 200000) { const v = stack.pop(); if (typeof v === "string") { if (v.length < 2e6 && !/^data:[^,]{0,80};base64,/.test(v)) out.push(v); } else if (v && typeof v === "object") { const c = Array.isArray(v) ? v : Object.values(v); for (let i = c.length - 1; i >= 0; i--) stack.push(c[i]); } }
  return norm(out.join("\n"));
}
// 본문 전체의 지문(FNV-1a). Gemini 본문은 끝이 늘 같은 안전 설정이라 길이·끝부분만으로는 다른 턴을 못 가린다
export function bodyHash(s) { let h = 0x811c9dc5; s = String(s ?? ""); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return `${s.length}.${(h >>> 0).toString(36)}`; }
// skip(Set): 이번 요청이 아니라고 이미 본 본문의 지문. 답을 기다리며 여러 번 읽을 때 큰 본문을 다시 풀지 않게(폰)
// logs(getFetchLogs) + 열쇠 → { log: 가려낸 기록, mem: { need, got }|null, res: "full"|"hidden"|"none", usage, status, host, sig } | null(이번 요청을 가려낼 수 없음)
export function probeLogs(logs, keys, { since = 0, until = Infinity, skip = null } = {}) {
  if (!Array.isArray(logs) || !keys?.ask || !keys.head) return null;
  const hits = [];
  for (const l0 of logs) {
    const l = normLog(l0); if (!l?.body || /\/cachedContents$/.test(String(l.url ?? ""))) continue;
    const at = Number(l.timestamp), timed = l.timestamp != null && Number.isFinite(at); if (timed && (at < since || at >= until)) continue;
    const id = bodyHash(typeof l.body === "string" ? l.body : JSON.stringify(l.body)); if (skip?.has(id)) continue;
    const t = bodyText(l.body); if (!t || !t.includes(keys.ask) || !t.includes(keys.head)) { skip?.add(id); continue; }
    hits.push({ l, t, id, at: timed ? at : null });
  }
  if (!hits.length) return null;
  // 여러 개면(재시도) 마지막에 나간 것 = 실제 답을 만든 요청. 시각이 없는 기록(원본 리스)은 최신순이라 맨 앞
  const h = hits.every((x) => x.at != null) ? hits.reduce((a, b) => (b.at > a.at ? b : a)) : hits[0];
  const res = String(h.l.response ?? ""), hidden = !res || res === "Streamed Fetch", u = hidden ? null : usageIn(res);
  return { mem: keys.mem.length ? { need: keys.mem.length, got: keys.mem.filter((k) => h.t.includes(k)).length } : null, res: hidden ? (res ? "hidden" : "none") : "full", usage: u?.input > 0 ? { input: u.input, cached: u.cached ?? 0 } : null,
    status: Number(h.l.status) || 0, host: String(h.l.url ?? "").match(/^https?:\/\/([^/:?]+)/)?.[1] ?? "", tries: hits.length, sig: `${h.at ?? ""}|${h.id}`, timed: h.at != null, log: h.l };
}
// 저장·표시용 한 줄: ok(모두 갔음) · part(일부만) · lost(하나도 없음) · nomem(이번엔 넣은 기억 없음) · unknown
export function probeState(p) { if (!p) return "unknown"; if (!p.mem) return "nomem"; return p.mem.got >= p.mem.need * 0.98 ? "ok" : p.mem.got > 0 ? "part" : "lost"; }
const n = (x) => Number(x || 0).toLocaleString("en-US");
export function probeLine(s) {
  if (!s) return "";
  if (s.s === "ok") return `넣은 기억이 AI에게 보낸 글에 들어 있어요 (${n(s.need)}줄 중 ${n(s.got)}줄 확인)`;
  if (s.s === "part") return `넣은 기억 ${n(s.need)}줄 중 ${n(s.need - s.got)}줄을 실제로 보낸 글에서 못 찾았어요. 프로바이더나 다른 플러그인이 글을 줄이거나 바꿨을 수 있어요`;
  if (s.s === "lost") return `넣은 기억을 실제로 보낸 글에서 찾지 못했어요. 프로바이더나 다른 플러그인이 빼고 보냈을 수 있어요. 프로바이더의 글 줄이기·시스템 글 설정을 확인해 주세요`;
  if (s.s === "nomem") return "실제로 보낸 글을 확인했어요. 이번엔 넣은 기억이 없어요";
  return "실제로 보낸 글을 기록에서 찾지 못해, 기억이 갔는지는 몰라요. 안 갔다는 뜻은 아니에요";
}
