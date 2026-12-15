// 12-15 사용자 결정: 요청 정리 정규식(editprocess, 예: '작업 노트 제거' <prewriting>…</prewriting>|$)이 로어북에 든 태그 글자까지
// 작업 노트로 알고 잘라 내면(프롬프트 로어북에 여는 태그·닫는 태그가 따로 든 경우가 많다) 원래 로어북 글로 되돌린다(순수 함수).
// · 리스 순서: 요청 정규식 → … → 플러그인 beforeRequest. 그래서 정규식을 막지는 못하고, 잘린 것을 채운다
// · 원본은 '지금 토글 값으로 계산한' 로어북 글(호출하는 쪽이 계산해 넘김, 무작위·함수가 든 글은 넘기지 않음)
// · 대화 말(memo가 있는 칸 = AI 응답·내 말)은 건드리지 않는다 — 원래 지우려던 응답 속 작업 노트는 그대로 지워진다
// · 확인된 것만: 잘린 자리 앞 글이 원본과 같고, 되돌린 뒤 원본이 통째로 들어 있을 때만 바꾼다
export const NOTE_OPEN = /<(?:prewriting|reasoning|reason|thoughts?)\b[^>]*>/gi;
const NOTE_CLOSE = /<\/(?:prewriting|reasoning|reason|thoughts?)\s*>\r?\n*/i;
export const hasNoteTag = (t) => /<\/?(?:prewriting|reasoning|reason|thoughts?)\b/i.test(String(t ?? ""));
const ANCHOR = 8, PROBE = 30;
const isChat = (m) => typeof m?.memo === "string" && m.memo !== "";

// 원본 S 안의 i번째 여는 태그부터 정규식이 지운 범위(같은 원본 안의 닫는 태그와 뒤 줄바꿈까지). 닫는 태그가 없으면 끝까지(null)
function cutEnd(S, i) {
  const open = new RegExp(NOTE_OPEN.source, "i").exec(S.slice(i)); if (!open || open.index !== 0) return null;
  const from = i + open[0].length, close = NOTE_CLOSE.exec(S.slice(from));
  return close ? from + close.index + close[0].length : null;
}

// sources: [{ text, name }] (계산된 로어북 글, 작업 노트 태그가 든 것). 반환 { messages, fixed: [{ name, cell, how }] }
export function restoreCuts(messages, sources) {
  const list = Array.isArray(messages) ? messages : [], fixed = [];
  const srcs = (Array.isArray(sources) ? sources : []).filter((s) => typeof s?.text === "string" && hasNoteTag(s.text));
  if (!srcs.length) return { messages: list, fixed };
  const out = list.map((m, idx) => {
    if (isChat(m) || typeof m?.content !== "string" || !m.content) return m;
    let C = m.content, changed = false;
    for (const s of srcs) {
      const S = s.text; if (C.includes(S)) continue;
      for (const op of S.matchAll(new RegExp(NOTE_OPEN.source, "gi"))) {
        const i = op.index, j = cutEnd(S, i);
        const pre = S.slice(0, i).slice(-200), anchor = pre.trimEnd();
        if (anchor.length >= ANCHOR) {
          // 잘린 자리 앞 글로 자리를 찾는다. Dusk가 칸 끝 공백을 지우므로(trimAll) 태그 앞 공백이 남았는지에 따라 넣을 시작점을 고른다
          const k = C.indexOf(anchor); if (k < 0) continue;
          const ws = pre.slice(anchor.length); let pos = k + anchor.length, from = i - ws.length;
          if (ws && C.startsWith(ws, pos)) { pos += ws.length; from = i; }
          if (C.slice(pos, pos + PROBE) === S.slice(from, from + PROBE)) continue;   // 안 잘림
          if (j != null) {   // 같은 원본 안에서 닫힘: 지운 자리 뒤가 원본의 나머지와 이어져야 한다
            const tail = S.slice(j); if (tail && !C.slice(pos).startsWith(tail.slice(0, PROBE))) continue;
            C = C.slice(0, pos) + S.slice(from, j) + C.slice(pos); changed = true; fixed.push({ name: s.name, cell: idx, how: "inside" }); continue;
          }
          // 닫는 태그가 이 원본에 없음: 칸 끝까지 지워졌거나, 다른 로어북의 닫는 태그까지 지워졌다
          const after = C.slice(pos);
          if (!after.trim()) { C = C.slice(0, pos) + S.slice(from) + after; changed = true; fixed.push({ name: s.name, cell: idx, how: "end" }); continue; }
          const b = srcs.find((x) => x !== s && [...x.text.matchAll(/<\/(?:prewriting|reasoning|reason|thoughts?)\s*>\r?\n*/gi)].some((c) => { const e = c.index + c[0].length; return x.text.slice(e) && after.startsWith(x.text.slice(e, e + PROBE)); }));
          if (b) {
            const c = [...b.text.matchAll(/<\/(?:prewriting|reasoning|reason|thoughts?)\s*>\r?\n*/gi)].find((c) => after.startsWith(b.text.slice(c.index + c[0].length, c.index + c[0].length + PROBE)));
            const e = c.index + c[0].length;
            C = C.slice(0, pos) + S.slice(from) + "\n\n" + b.text.slice(0, e) + after; changed = true; fixed.push({ name: `${s.name} … ${b.name}`, cell: idx, how: "span" });   // 사이에 다른 로어북이 있었으면 그건 알 수 없다
          }
        } else if (i === 0 && j != null) {   // 원본이 태그로 시작: 지운 자리 뒤(원본의 나머지)로 자리를 찾는다
          const tail = S.slice(j), probe = tail.slice(0, Math.max(PROBE, ANCHOR)); if (probe.trim().length < ANCHOR) continue;
          const k = C.indexOf(probe); if (k < 0 || C.slice(Math.max(0, k - (j - i)), k) === S.slice(i, j)) continue;
          C = C.slice(0, k) + S.slice(0, j) + C.slice(k); changed = true; fixed.push({ name: s.name, cell: idx, how: "head" });
        }
      }
    }
    return changed ? { ...m, content: C } : m;
  });
  return { messages: fixed.length ? out : list, fixed };
}
