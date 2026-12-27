// 장기기억 0.4.0 원문 근거(애드온 전용, 순수): 기억이 읽지 않는 부분(HTML 태그·생각 글·상태창 꾸밈·줄 배치)만 고친 메시지는 같은 근거로 본다.
// 코어 memoryreconcile은 본문 전체 해시(h)로 대조해서 꾸밈만 바꿔도 기억을 고아로 만들었다.
// rescueAnchors를 reconcile 바로 앞에 부르면, 같은 메시지(같은 chatId 또는 id 없는 같은 자리)의 읽는 글(c)이 그대로일 때 옛 h를 새 h로 바꿔 둔다.
import { extractMessageText, messageIdOf, messageIdentity, fullTextHash } from "./chattext.js";
import { cleanForMemory, plainOf } from "./cleantext.js";

const CH = new Map(), CH_MAX = 20000;
export function contentHash(m) {
  const raw = extractMessageText(m), hit = CH.get(raw); if (hit !== undefined) return hit;
  const out = fullTextHash(cleanForMemory(raw).replace(/\s+/g, ""));
  if (raw.length >= 64) { if (CH.size >= CH_MAX) CH.delete(CH.keys().next().value); CH.set(raw, out); }
  return out;
}
export const anchorOf = (m, at) => ({ at, mid: messageIdOf(m), h: messageIdentity(m), c: contentHash(m) });

const isId = (v) => typeof v === "string" && /^(mid:|body:)/.test(v);
// 반환: 바꾼 옛 식별자 수
// index: 같은 메시지로 만든 indexMessages 결과(있으면 다시 해시하지 않는다)
export function rescueAnchors(folder, messages, index = null) {
  if (!folder || !Array.isArray(messages) || !messages.length) return 0;
  const cur = index?.list ?? messages.map((m) => ({ mid: messageIdOf(m), h: messageIdentity(m) })), byMid = index?.byMid ?? new Map(cur.map((x, i) => [x.mid, i]).filter(([k]) => k));
  const all = index?.byHash ? null : new Set(cur.map((x) => x.h)), present = { has: (h) => (all ? all.has(h) : index.byHash.has(h)) }, moved = new Map();   // 12-28 신고 #368: 목록이 있으면 물어본 말의 지문만 계산한다
  const cOf = (i) => contentHash(messages[i]), cPlain = (i) => fullTextHash(plainOf(cleanForMemory(extractMessageText(messages[i]))).replace(/\s+/g, ""));
  // 1) c를 가진 앵커(기록·장면·커서)로 옛 h → 새 h 짝을 찾는다
  const anchors = [...Object.values(folder.people ?? {}).flatMap((p) => p.records ?? []), ...(folder.scenes ?? []), ...(folder.cursor ? [folder.cursor] : [])];
  for (const a of anchors) {
    if (!a?.c || !isId(a.h) || present.has(a.h) || moved.has(a.h)) continue;
    let i = a.mid && byMid.has(a.mid) ? byMid.get(a.mid) : -1;
    if (i < 0 && !a.mid && Number.isInteger(a.at) && cur[a.at] && !cur[a.at].mid) i = a.at;   // id 없는 옛 메시지는 같은 자리일 때만
    if (i >= 0 && (cOf(i) === a.c || cPlain(i) === a.c)) moved.set(a.h, cur[i].h);
  }
  if (!moved.size) return 0;
  // 2) 같은 옛 h를 쓰는 곳(기록·장면·커서·출처 src.hash·완료 목록)을 모두 새 h로
  const walk = (o, depth) => {
    if (!o || typeof o !== "object" || depth > 8) return;
    if (Array.isArray(o)) { for (let k = 0; k < o.length; k++) { const v = o[k]; if (isId(v) && moved.has(v)) o[k] = moved.get(v); else walk(v, depth + 1); } return; }
    for (const k of Object.keys(o)) { const v = o[k]; if ((k === "h" || k === "hash") && isId(v) && moved.has(v)) o[k] = moved.get(v); else if (v && typeof v === "object") walk(v, depth + 1); }
  };
  walk(folder, 0);
  return moved.size;
}
