// 12-09 신고 #119(순수): 응답 아래 Dusk 상자(⚡ 캐시·로어북 버튼·주사위·호출·게이지·일기)를 놓을 자리.
// 리스는 플러그인 표시 훅을 봇 표시 정규식(editdisplay)보다 먼저 돌린다. 봇이 '상태 줄부터 글 끝까지'를 패널로 감싸면
// 끝에 붙인 Dusk 상자가 패널 안으로 들어가 가로로 끼어들고, 봇 글 칸이 한 글자 너비로 눌렸다(한겨울 봇).
// → 끝에 붙인 자리가 정규식에 잡히면, 끝에서부터 줄 경계를 올라가며 잡히지 않는 가장 아래 자리(보통 봇 패널 바로 위)에 넣는다.
// 한 번 중간에 넣었으면 표식(BOX_ANCHOR)을 남겨 다음 상자들도 그 자리에 차례로 쌓는다.
export const BOX_ANCHOR = "<!--dusk-boxes-->";
const PROBE = "DUSKBOX";
const MAX_LINES = 40;
export const END_LINE = -2;   // 끝에 줄을 바꿔 붙임

// 리스 정규식 스크립트 → [{ re, out }]. 표시용(editdisplay)만. CBS가 든 패턴·잘못된 패턴은 뺀다.
export function displayRules(scripts) {
  const rules = [];
  for (const s of Array.isArray(scripts) ? scripts : []) {
    if (!s || s.type !== "editdisplay" || typeof s.in !== "string" || !s.in || s.in.includes("{{")) continue;
    const raw = String(s.ableFlag ? s.flag ?? "" : "g"), letters = (raw.match(/^[a-z]*/)?.[0] ?? "").replace(/[^imsu]/g, "");
    try { rules.push({ re: new RegExp(s.in, `g${[...new Set(letters)].join("")}`), out: String(s.out ?? "") }); } catch { /* 자바스크립트로 못 읽는 패턴 */ }
  }
  return rules;
}

// pos에 표식을 넣었을 때 어떤 정규식이든 표식을 포함해 잡으면 true(그 자리에 넣으면 봇 패널 안으로 들어간다)
export function swallowed(text, pos, rules) {
  let cur = text.slice(0, pos) + PROBE + text.slice(pos);
  for (const { re, out } of rules) {
    const i = cur.indexOf(PROBE); if (i < 0) return true;   // 앞 정규식이 표식을 지움
    re.lastIndex = 0; let hit = false, n = 0;
    for (const m of cur.matchAll(re)) { if (++n > 500) break; if (m[0].length && m.index <= i && i < m.index + m[0].length) { hit = true; break; } }
    if (hit) return true;
    try { re.lastIndex = 0; cur = cur.replace(re, out); } catch { /* 바꾸기 실패는 무시 */ }
  }
  return !cur.includes(PROBE);
}

// 상자를 넣을 자리: -1이면 끝에 붙임, END_LINE(-2)이면 줄을 바꿔 끝에, 아니면 그 줄 경계(p) 앞에 넣는다. 상자 html과 무관해서 글별로 기억해 둘 수 있다(12-11 성능)
export function boxSpot(text, rules) {
  const t = String(text ?? "");
  if (!rules?.length || !swallowed(t, t.length, rules)) return -1;
  // 신고 #232: 마지막 대사 한 줄만 꾸미는 정규식(예: "…"를 줄 끝까지 감쌈)도 끝자리를 잡아, 상자가 마지막 문장 위로 올라갔다
  // → 줄을 바꾼 끝자리가 안 잡히면 거기(줄바꿈 + 상자). 여러 줄을 감싸는 봇 패널은 여기서도 잡히므로 예전처럼 위로 올라간다
  if (!swallowed(`${t}\n`, t.length + 1, rules)) return END_LINE;
  let p = t.length;
  for (let k = 0; k < MAX_LINES; k++) {
    p = t.lastIndexOf("\n", p - 1); if (p < 0) break;
    if (!swallowed(t, p, rules)) return p;
  }
  return -1;   // 어디에 넣어도 잡히면(글 전체를 감싸는 봇) 예전처럼 끝에
}

// text에 html 상자를 넣은 결과. spot을 주면(boxSpot 결과) 다시 계산하지 않는다
export function placeBox(text, html, rules, spot) {
  const t = String(text ?? ""), h = String(html ?? "");
  if (!h) return t;
  // 12-23: 캐시 상자는 늘 알약 줄(로어북·주사위·모델 호출)보다 위에. 먼저 붙은 알약이 있으면 그 앞에 넣는다
  if (h.includes('x-dusk="cache"')) { const i = t.search(/\n\n<details x-dusk="(lore|dice|turn)"/); if (i >= 0) return t.slice(0, i) + h + t.slice(i); }
  if (t.includes(BOX_ANCHOR)) return t.replace(BOX_ANCHOR, () => h + BOX_ANCHOR);   // 신고 #211: 글 안의 $& 등이 바뀌지 않게
  const p = spot ?? boxSpot(t, rules);
  return p === END_LINE ? `${t}\n${h}` : p < 0 ? t + h : t.slice(0, p) + "\n" + h + BOX_ANCHOR + t.slice(p);
}
