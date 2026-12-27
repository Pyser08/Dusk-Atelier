// 12-13 신고 #174: 리스 프롬프트 설정 '시스템으로 채팅 보내기'는 대화 칸을 system 역할·"user: …" 글로 바꾸고 표식(memo)·이름을 지운다(리스·리스바드·포켓리스 systemizeChat).
// gpt·claude·openrouter·reverse_proxy는 붙은 system 칸을 "\n\n"으로 한 칸에 합친다(앞 프리셋 지침·뒤 다른 글까지). 이름 붙이기를 켜면 "<이름's Message>" 틀(또는 사용자가 적은 틀)로 감싸고 내 말·답이 모두 같은 역할로 온다.
// 그러면 경계가 턴마다 밀려 같은 말의 역할·글이 바뀌고, 이어붙이기가 지난 턴 내 말을 못 찾아 매 턴 새로 시작했다(Gemini 4 캐시 0).
// → 요청 사본에서 그런 칸(합친 칸은 조각마다)이 어느 말인지 순서대로 맞춰 원래 역할·글·표식으로 되돌린다. 프리셋 지침·예시 대화·못 알아본 조각은 글 그대로 system으로 둔다.
// 12-22 신고 #323-1: 대화 전체를 system으로 보내는 프리셋·합친 칸·바뀐 첫머리·빠진 옛 답도 알아본다(짝 찾기는 신고해 주신 분이 붙여 준 코드를 검토해 썼다). 전에는 알아본 칸이 2개 미만이면 그대로 둬서
//   이어붙이기 블럭 0개(캐시 0%)였고, 지난 답이 '앞에서 옮겨 온 프롬프트 지침' 꼬리표를 달고 나갔다.
//   일부만 system이면 그대로 원래 말로 보낸다(경계가 턴마다 밀려 캐시가 깨지므로). 전체가 system이면 처리하는 동안만 원래 말로 보고 보내기 직전에 dropSystem으로 되돌린다 — 사용자가 켠 설정은 그대로다.
// 장기기억 애드온 전용(data/): 본체 공유 모듈(engine/)에 새 export를 넣으면 옛 본체에서 애드온이 깨진다.
const PRE = /^(user|assistant): /, CUT = /\n\n(?=(?:user|assistant): )/, NAME = /^\s*[^\n:]{1,40}: /, WRAP = /^\s*<([^\n<>]{1,80}'s Message)>\n([\s\S]*?)\n<\/\1>/;
const isCell = (m) => (m?.role === "user" || m?.role === "assistant") && typeof m.memo === "string" && m.memo !== "" && m.memo !== "dusk-lore";
const free = (m) => m?.role === "system" && !m.memo && typeof m.content === "string";
const norm = (t) => String(t ?? "").slice(0, 200).replace(/[\s\p{P}\p{S}]+/gu, "").slice(0, 120);   // 앞부분만 한 번 정규화(긴 글도 빠르게)
const key = (h, t) => (h.length >= 12 ? h.slice(0, 12) : "=" + t.trim());   // 짧은 말·기호뿐인 말은 글 전체가 같아야
const bare = (t) => (t.includes("<Thoughts>") ? t.replace(/<Thoughts>(.+)<\/Thoughts>/gs, "") : t).trim();   // 리스는 답의 생각 부분을 지우고 보낸다
// 원래 글 뒤에 "\n\n"으로 다른 글이 붙은 자리(없으면 -1). 합친 칸 안에서는 글 앞뒤 빈 줄이 남아 있을 수 있다. 가운데가 바뀐 글이면 원래 글의 끝부분을 찾아 그 뒤를 본다
const glued = (b, t) => { const s = b.search(/\S/), g = t && b.length > s + t.length + 2 && b.startsWith(t, s) ? b.slice(s + t.length).match(/^\s*\n\n(?=\S)/) : null; if (g) return s + t.length + g[0].length - 2; const e = t.slice(-16), p = e.length < 8 || b.startsWith(t, s) ? -1 : b.lastIndexOf(e), x = p < 0 ? null : b.slice(p + e.length).match(/^\s*\n\n(?=\S)/); return x ? p + e.length + x[0].length - 2 : -1; };
const lcp = (a, b) => { let n = 0; while (n < a.length && a[n] === b[n]) n++; return n; };
const tail = (t) => t.trimEnd().slice(-80);
const has = (m) => (typeof m?.content === "string" ? !!m.content.trim() : Array.isArray(m?.content) && m.content.length > 0) || !!m?.multimodals?.length;
const endsModel = (l) => { let lead = true, last = ""; for (const m of l) { if (m?.role === "system" && lead) continue; lead = false; if (has(m)) last = m.role === "assistant" || m.role === "model" ? "model" : "user"; } return last === "model"; };   // data/memoryinject.js와 같은 규칙

export function restoreRoles(messages, chat) {
  const list = Array.isArray(messages) ? messages : [], none = { messages: list, n: 0, back: null };
  if (!list.some((m) => free(m) && (PRE.test(m.content) || CUT.test(m.content)))) return none;   // "user: "·"assistant: "로 시작하는 조각이 하나도 없으면 되돌릴 것이 없다(12-28 신고 #368: 보통 프리셋도 매 턴 채팅 전체를 맞춰 봤다)
  let all = Array.isArray(chat?.message) ? chat.message : [];   // 리스가 빼고 보내는 말(끈 말·주석·빈 말)은 세지 않는다
  all = all.slice(all.findLastIndex((m) => m?.disabled === "allBefore") + 1).filter((m) => m && !m.disabled && !m.isComment && (String(m.data ?? "").trim() || m.multimodals?.length));
  const I = all.map((m) => { const t = bare(String(m.data ?? "")); return { r: m.role === "user" ? "user" : "assistant", t, h: norm(t), id: typeof m.chatId === "string" && m.chatId ? m.chatId : null }; });
  const pos = new Map(), byKey = new Map();
  I.forEach((x, k) => { if (x.id && !pos.has(x.id)) pos.set(x.id, k); const y = key(x.h, x.t); byKey.has(y) ? byKey.get(y).push(k) : byKey.set(y, [k]); });
  // 조각: 알아본 칸(a, 단단한 기준점) 또는 system 칸을 "\n\nuser: "·"\n\nassistant: "에서 자른 조각
  const S = [], cuts = [];
  list.forEach((m, i) => {
    if (isCell(m) && pos.has(m.memo)) return S.push({ i, a: 1, k: pos.get(m.memo) });
    if (!free(m)) return;
    const parts = cuts[i] = m.content.includes("\n\n") ? m.content.split(CUT) : [m.content];
    parts.forEach((part, p) => { const r = part.match(PRE)?.[1]; if (r) S.push({ i, p, part, r, body: part.slice(r.length + 2) }); });
  });
  // 견줄 글(core)과 그 자리(off). 이름 틀로 감싼 조각은 속의 글로 견주고 역할은 보지 않는다(any)
  const core = (s, t, off) => { s.off = off; s.core = t; if (/^\s*<Thoughts>/.test(t)) t = bare(t); s.h = norm(t); s.key = key(s.h, t); };
  for (const s of S) if (!s.a) { const w = s.body.match(WRAP); if (w) { s.any = 1; s.end = w[0].length; } core(s, w ? w[2] : s.body, 0); }
  const got = S.map((s) => (s.a ? s.k : null)), eat = [], full = [];   // got: 짝지은 말 번호, eat[x]: 앞 조각 글에 들어간 조각(주인 번호), full: 늘린 글
  // 긴 글은 정규화한 앞 20자(둘 중 짧은 쪽 길이까지)가 같아야 후보
  const fit = (s, k) => I[k].id && (s.any || s.r === I[k].r) && (s.h.length < 12 || lcp(s.h, I[k].h) >= Math.min(20, s.h.length, I[k].h.length));
  // cur 뒤·hi 앞에서 같은 머리 후보를 가까운 순서로 몇 개만 본다. 머리가 겹치면(상태창) 더 긴 앞부분·끝부분으로, 그래도 같으면 가까운 것
  const find = (s, cur, hi) => {
    const a = byKey.get(s.key); if (!a) return null;
    let lo = 0, up = a.length; while (lo < up) { const md = (lo + up) >> 1; if (a[md] <= cur) lo = md + 1; else up = md; }
    let best = null, top = -1;
    for (let j = lo, n = 0; j < a.length && a[j] < hi && n < 16 && j < lo + 64; j++) { const k = a[j]; if (!fit(s, k)) continue; n++; const v = s.h.length < 12 ? 0 : lcp(s.h, I[k].h) * 2 + (tail(s.core) === tail(I[k].t)); if (v > top) { top = v; best = k; } }
    return best;
  };
  // 말 본문 안의 "\n\nuser: "로 잘린 경우: 원래 글과 정확히 이어지는 다음 조각을 붙인다
  const absorb = (s, k) => { if (S[s].any) return; const t = I[k].t; let b = S[s].body, x = s; while (S[x + 1]?.i === S[s].i && !S[x + 1].a && t.length > b.length && t.startsWith((b + "\n\n" + S[x + 1].part).trim())) { b += "\n\n" + S[++x].part; eat[x] = s; } full[s] = b; };
  const pass = (want) => {   // 앞뒤로 짝지은 이웃 사이에서만, 앞으로만 찾는다
    const nx = []; let h = all.length;
    for (let s = S.length - 1; s >= 0; s--) { nx[s] = h; if (got[s] != null) h = got[s]; }
    for (let s = 0, cur = -1; s < S.length; s++) { if (eat[s] != null) continue; if (got[s] != null) { cur = got[s]; continue; } if (!want(S[s])) continue; const k = find(S[s], cur, nx[s]); if (k != null) { got[s] = k; cur = k; absorb(s, k); } }
  };
  pass((s) => s.h.length >= 12); pass((s) => s.h.length < 12);
  // 사용자가 적은 "이름: 글" 틀: 그대로는 못 찾은 긴 글만 이름을 떼고 다시 찾는다
  S.forEach((s, j) => { const n = got[j] == null && eat[j] == null && !s.any ? s.body.match(NAME) : null; if (n && norm(s.body.slice(n[0].length)).length >= 12) { s.any = 2; core(s, s.body.slice(n[0].length), n[0].length); } });
  pass((s) => s.any === 2);
  // 글이 바뀐 조각: 짝지은 이웃(하나는 글로 알아본 조각) 사이 조각 수·역할이 그 사이 말과 똑같을 때만 자리로 맞춘다
  const V = [...S.keys()].filter((s) => eat[s] == null), ord = []; V.forEach((s, o) => { ord[s] = o; });
  const M = V.filter((s) => got[s] != null), txt = (s) => s != null && !S[s].a;
  const gap = M.some((s, j) => j && got[s] - got[M[j - 1]] > ord[s] - ord[M[j - 1]]);   // 사이에 빠진 말이 있다(옛 답 빼기 등)
  const named = S.some((s, j) => s.any === 2 && got[j] != null && s.r !== I[got[j]].r);   // "이름: 글" 틀이면 내 말·답이 같은 역할로 온다
  const alike = (s, k) => { const t = I[k].t, n = Math.min(16, t.length); return n >= 8 && !CUT.test(t) && [0, 0.3, 0.6, 1].some((f) => { const p = Math.floor((t.length - n) * f); return S[s].core.includes(t.slice(p, p + n)); }); };   // 바뀌었어도 원래 글의 한 토막은 남아 있다(본문이 조각난 말은 뒷조각만 맞을 수 있어 뺀다)
  const may = (s, k) => k >= 0 && I[k].id && (S[s].any === 1 || named || S[s].r === I[k].r);
  for (let j = 0; j <= M.length; j++) {
    const a = M[j - 1], b = M[j], run = V.slice(a == null ? 0 : ord[a] + 1, b == null ? V.length : ord[b]);
    if (!run.length) continue;
    if (a == null) {   // 맨 앞: 짝지은 조각에서 거꾸로 하나씩, 칸이 이어지고 글이 비슷할 때까지만(앞이 잘렸으면 그 자리에 첫 인사말·예시 대화가 온다)
      if (b == null || !txt(b) || gap) continue;
      for (let x = run.length - 1, nx = b, k = got[b] - 1; x >= 0 && S[nx].i - S[run[x]].i <= 1 && may(run[x], k) && alike(run[x], k); nx = run[x--]) got[run[x]] = k--;
    } else if (txt(a) || txt(b)) {   // 두 짝 사이는 수·역할이 같으면, 맨 뒤는 글도 비슷해야
      const lo = got[a], hi = b == null ? all.length : got[b];
      if (run.length === hi - lo - 1 && run.every((s, x) => may(s, lo + 1 + x) && (b != null || alike(s, lo + 1 + x)))) run.forEach((s, x) => { got[s] = lo + 1 + x; });
    }
  }
  // 알아본 칸 둘 사이(일부만 system인 프리셋)는 조각 수가 그 사이 말 수와 같아야 한다. 아니면 그 사이는 건드리지 않는다
  let a = null; for (const b of V) if (S[b].a) { if (a != null && ord[b] - ord[a] !== got[b] - got[a]) for (let s = a + 1; s < b; s++) got[s] = null; a = b; }
  const segs = new Map(); S.forEach((s, j) => { if (!s.a) (segs.get(s.i) ?? segs.set(s.i, []).get(s.i)).push(j); });
  const build = () => {
    const out = [], mine = new Map(), back = new Map(); let n = 0;
    list.forEach((m, i) => {
      const js = segs.get(i); if (!js?.some((s) => got[s] != null)) return out.push(m);   // 하나도 못 알아본 칸은 그대로
      const at = new Map(js.map((s) => [S[s].p, s])), parts = cuts[i]; let buf = [];
      const flush = () => { if (buf.length) out.push({ ...m, content: buf.join("\n\n") }); buf = []; };   // 못 알아본 글(프리셋 지침 등)은 원래 글 그대로 한 칸
      parts.forEach((part, p) => {
        const s = at.get(p); if (s != null && eat[s] != null && got[eat[s]] != null) return;
        if (s == null || got[s] == null) return buf.push(part);
        flush(); const x = I[got[s]], z = S[s], b = full[s] ?? z.body, g = z.end ? (b.length > z.end + 2 && b.startsWith("\n\n", z.end) ? z.end : -1) : glued(b.slice(z.off), x.t), cut = g < 0 || z.end ? g : g + z.off;
        const c = { ...m, role: x.r, content: cut < 0 ? b : b.slice(0, cut), memo: x.id }; out.push(c); mine.set(c, s); back.set(x.id, z.r); n++;
        if (cut >= 0) buf.push(b.slice(cut + 2));   // 뒤에 붙은 다른 system 글은 따로
      });
      flush();
    });
    return { out, mine, n, back };
  };
  let r = build();
  const last = r.out.findLast(has);   // 원래 답으로 안 끝나던 요청이 답으로 끝나게 되면 그 마지막 칸만 system으로 둔다
  if (r.mine.has(last) && endsModel(r.out) && !endsModel(list)) { got[r.mine.get(last)] = null; r = build(); }
  return r.n ? { messages: r.out, n: r.n, back: r.back } : none;
}

// 대화 전체(마지막 말 빼고 모두, 또는 마지막 말까지)를 system으로 보내는 프리셋인가 → 처리하는 동안만 원래 말로. back: 표식 → 리스가 적은 역할 머리말
export function liftSystem(messages, chat) {
  const list = Array.isArray(messages) ? messages : [], ids = new Set((Array.isArray(chat?.message) ? chat.message : []).map((m) => m?.chatId));
  if (list.filter((m) => isCell(m) && ids.has(m.memo)).length > 1) return { messages: list, back: null };   // 일부만 system: gemtail이 맡는다
  const r = restoreRoles(list, chat); return { messages: r.messages, back: r.back };
}
// 원래 말로 바꿔 본 칸을 보내기 직전에 리스가 만든 모양(system · "user: 글")으로. 합쳐져 있던 칸은 말마다 한 칸으로 나뉜 채 보낸다(글·순서는 같다)
export function dropSystem(messages, lifted) {
  if (!lifted?.back || !Array.isArray(messages)) return messages;
  return messages.map((m) => { if ((m?.role !== "user" && m?.role !== "assistant") || typeof m.content !== "string" || typeof m.memo !== "string" || !lifted.back.has(m.memo)) return m;
    const { memo, ...c } = m; return { ...c, role: "system", content: `${lifted.back.get(memo)}: ${m.content}` }; });
}
