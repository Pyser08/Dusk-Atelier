// 신고 #365: 켜진 로어북·카드 글이 모두 합쳐 200만 자를 넘으면 ‘기본 성격 만들기’가 막혔다. 정작 모델에 보내는 것은 그 인물 이름이 나오는 항목뿐인데,
//   리수폿 쪽(pot/people-import.js collectPeopleImportSources)이 고르기 전에 전체 글자 수부터 잰다. 그 파일은 자동 생성이라 고치지 않는다
//   → 그 함수가 로어북을 읽을 때, 넘칠 때만 그 인물과 상관없는 항목의 글을 비워서 준다(자리 번호는 그대로 — 근거 표시가 어긋나지 않게).
const EACH = 100000, FULL = 1900000, ROOM = 1500000;   // people-import.js의 제한은 항목 10만 자·전체 200만 자. 카드 글과 매크로가 풀려 늘어날 몫을 남긴다
const norm = (v) => String(v ?? "").normalize("NFC").toLocaleLowerCase().replace(/[^\p{L}\p{N}_]+/gu, " ").trim();
const textOf = (e) => String(e?.content ?? e?.prompt ?? e?.text ?? (typeof e?.entry === "string" ? e.entry : ""));
const size = (e) => Math.min(EACH, textOf(e).length);

// names: 만들 인물의 이름·별칭. 넘치지 않으면 받은 목록을 그대로 돌려준다
export function slimLore(entries, names) {
  if (!Array.isArray(entries) || entries.reduce((n, e) => n + size(e), 0) <= FULL) return entries;
  const want = names.map(norm).filter((n) => n.length >= 2), hit = (e) => { const all = [e?.comment, e?.name, e?.key, e?.secondkey, ...(Array.isArray(e?.keys) ? e.keys : []), textOf(e)].map(norm); return want.some((n) => all.some((t) => t.includes(n))); };
  const user = names.some((n) => /\{\{user\}\}/i.test(n)), macro = (e) => /\{\{\s*(?:char|bot)\s*\}\}/i.test(textOf(e)) || (user && /\{\{\s*user\s*\}\}/i.test(textOf(e)));
  let left = ROOM; const keep = new Set();
  for (const pick of [hit, macro]) entries.forEach((e, i) => { if (!e || keep.has(i) || !pick(e)) return; const n = size(e); if (n <= left) { left -= n; keep.add(i); } });
  return entries.map((e, i) => (!e || keep.has(i) ? e : { ...e, content: "", prompt: "", text: "", ...(typeof e.entry === "string" ? { entry: "" } : {}) }));
}
// 가져오기 도구에 넘길 api: only(names, fn)이 도는 동안만 로어북을 추린다
export function loreSlimmer(api) {
  const live = new Set();   // 지금 도는 것들의 이름(겹쳐 불려도 끝난 것만 빠지게)
  // 빈 객체를 감싼다: api가 잠겨(freeze) 있으면 그것을 바로 감싼 프록시는 다른 함수를 돌려줄 수 없다. 함수는 늘 원래 api에서 부른다
  const view = new Proxy({}, { has: (_, k) => k in api, get: (_, k) => { const v = api[k]; if (typeof v !== "function") return v; return k === "getCurrentLorebookEntries" ? async (...a) => { const list = await api[k](...a); return live.size ? slimLore(list, [...live].flat()) : list; } : (...a) => api[k](...a); } });
  return { api: view, async only(who, fn) { const one = [...who]; live.add(one); try { return await fn(); } finally { live.delete(one); } } };
}
