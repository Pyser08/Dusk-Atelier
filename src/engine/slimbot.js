// 봇 하나를 읽으면 딸린 채팅이 전부 따라온다(큰 봇은 수십 MB). 대부분은 지금 채팅의 글과 다른 채팅의 이름표만 본다
// → 지금 채팅만 그대로 두고 나머지 채팅은 이름표만 남긴 얇은 사본을 만든다(순수, 받은 것은 고치지 않는다). 신고 #320-19
// 되돌려 쓰면 안 된다: 다른 채팅의 글이 빠져 있다. 고쳐서 저장하는 곳은 api.getCharacterFromIndex를 직접 부른다.
import { SCOPE_FIELD } from "./chatkey.js";
const KEEP = ["id", "name", "title", SCOPE_FIELD, "modules", "folderId", "bindedPersona", "lastDate", "fmIndex"];
const live = (c) => c?.isStreaming === true || c?.message?.at?.(-1)?.isStreaming === true || c?.message?.at?.(-1)?.streaming === true;
const FORK = /\{\{specialcomment::branchedfrom::[^}]*\}\}/;
// 분기 표식(어느 채팅에서 갈라졌나)은 복사본 가리기에 쓰인다. 모든 글을 훑으면 느리므로 기억 범위를 나눠 쓰는 채팅만 찾는다
function forkMark(c) { const l = Array.isArray(c?.message) ? c.message : []; for (let i = l.length - 1; i >= 0; i--) { const d = l[i]?.data; if (typeof d === "string" && d.includes("branchedfrom::")) { const m = FORK.exec(d); if (m) return m[0]; } } return ""; }
export function slimBot(char, keep = []) {
  if (!char || !Array.isArray(char.chats)) return char;
  const full = new Set([Number.isInteger(char.chatPage) ? char.chatPage : 0, ...keep].map(Number)), seen = new Map();
  for (const c of char.chats) for (const id of new Set([c?.id, c?.[SCOPE_FIELD]].map((x) => String(x ?? "").trim()).filter(Boolean))) seen.set(id, (seen.get(id) ?? 0) + 1);
  return { ...char, chats: char.chats.map((c, i) => {
    if (!c || typeof c !== "object" || full.has(i)) return c;
    const o = { slim: true }; for (const k of KEEP) if (c[k] !== undefined) o[k] = c[k];
    if (live(c)) o.isStreaming = true;
    const shared = [c.id, c[SCOPE_FIELD]].some((x) => (seen.get(String(x ?? "").trim()) ?? 0) > 1), mark = shared ? forkMark(c) : "";
    // 개수는 그대로 보이게 길이만 같은 빈 배열로 둔다(ui chatload의 목록이 개수를 센다)
    if (Array.isArray(c.message)) { o.message = new Array(c.message.length); if (mark) o.message[c.message.length - 1] = { role: "char", data: mark }; }
    return o;
  }) };
}
