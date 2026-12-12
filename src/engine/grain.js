// 이번 판의 결(순수): 같은 봇도 채팅마다 다르게 흐르게, 새 채팅에서 한 번 뽑아 끝까지 고정한다. 저장: folder.grain = { v, seed, level, at }
// 매 턴 무작위가 아니다 — 씨앗 하나에서 계산하므로 리롤·갈래 채팅에서도 같은 결과. 이름·과거·핵심 성격은 안 건드리고, 봇 설정과 부딪치면 무시하라고 적는다.
const nk = (v) => String(v ?? "").normalize("NFKC").toLowerCase().replace(/\s+/g, "");
const hash = (str) => { let h = 2166136261; for (const ch of String(str)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return h >>> 0; };
const pick = (list, s) => list[hash(s) % list.length];
export const hashOf = hash, pickOf = pick;
export const GRAIN_LEVELS = ["off", "weak", "normal", "strong"], GRAIN_NEW = 3, GRAIN_RECENT = 6, OPEN_UNTIL = 40;
export const grainLevel = (v) => (GRAIN_LEVELS.includes(v) ? v : "normal");
// [화면 글, 요청 글]. 어느 세계관에도 맞게 물건·시대를 못박지 않는다
export const LEANS = [["조금 더 경계함", "a little more guarded"], ["조금 더 장난스러움", "a little more playful"], ["조금 더 솔직함", "a little more blunt"], ["조금 더 다정함", "a little warmer"], ["조금 더 조급함", "a little more impatient"], ["조금 더 침착함", "a little calmer"], ["조금 더 호기심 많음", "a little more curious"], ["조금 더 고집스러움", "a little more stubborn"], ["조금 더 지쳐 있음", "a little more worn out"], ["조금 더 자신만만함", "a little more sure of themselves"]];
export const WORRIES = [["미뤄 둔 결정이 있음", "a decision they keep putting off"], ["누군가에게 갚아야 할 것이 있음", "something they owe someone"], ["최근 한 실수를 숨기고 있음", "a recent mistake they are hiding"], ["가까운 사람과 틀어져 있음", "a falling-out with someone close"], ["자리나 역할을 잃을까 불안함", "fear of losing their place or role"], ["혼자 알아보는 일이 있음", "something they are quietly looking into"], ["지키기 힘든 약속을 했음", "a promise that is getting hard to keep"], ["달라지고 싶은 점이 있음", "something about themselves they want to change"], ["믿던 것이 흔들리고 있음", "doubt about something they always believed"], ["오래 바라던 기회가 가까이 옴", "a long-wanted chance coming close"]];
export const OPENERS = [["뜻밖의 손님", "an unexpected visitor"], ["작은 오해", "a small misunderstanding"], ["갑자기 바뀐 일정", "plans that suddenly change"], ["누군가의 부탁", "someone asking for a favor"], ["잃어버린 물건", "something that goes missing"], ["엇갈린 소식", "news that does not add up"], ["뜻밖의 친절", "a kindness from an unlikely person"], ["미뤄 둔 일의 기한", "an overdue matter coming due"], ["우연히 엿들은 말", "words overheard by accident"], ["조용한 하루에 생긴 빈틈", "an unusually quiet moment that lets people talk"]];

export function grainPicks(seed, name) { const k = `${seed}|${nk(name)}`; return { lean: pick(LEANS, `${k}|lean`), worry: pick(WORRIES, `${k}|worry`) }; }
export const grainOpener = (seed) => pick(OPENERS, `${seed}|open`);
// 최근 판에서 나온 조합을 피해 씨앗을 고른다. recent: [{lean, worry, open}](화면 글). 겹침이 가장 적은 씨앗
export function makeGrain(base, name, recent = [], { level = "normal", at = 0 } = {}) {
  let best = null;
  for (let i = 0; i < 24; i++) {
    const seed = `${hash(`${base}|${i}`).toString(36)}${i}`, p = grainPicks(seed, name), o = grainOpener(seed);
    const bad = recent.reduce((n, r) => n + (r.lean === p.lean[0] ? 1 : 0) + (r.worry === p.worry[0] ? 1 : 0) + (r.open === o[0] ? 1 : 0), 0);
    if (!best || bad < best.bad) best = { seed, bad, mark: { lean: p.lean[0], worry: p.worry[0], open: o[0] } };
    if (!bad) break;
  }
  return { grain: { v: 1, seed: best.seed, level, at }, mark: best.mark };
}
// 장면 인물의 위키 문서: 세계관 봇은 봇 이름이 장면 인물로 들어오므로 인물 문서만, 유저 문서는 뺀다(present 순서, 중복 없음)
export function sceneDocs(f, present = []) {
  const docs = Object.values(f?.wiki?.documents ?? {}).filter((d) => d?.type === "Character" && ![d.title, ...(d.aliases ?? [])].some((n) => /^\{\{user\}\}$/i.test(String(n ?? "").trim())));
  return [...new Set(present.map((n) => docs.find((x) => [x.title, ...(x.aliases ?? [])].some((y) => nk(y) === nk(n)))).filter(Boolean))];
}
export const GRAIN_TITLE = "[Dusk This run — private tint for this chat only; the character card, lorebook and established events always win]";
export function grainSection(f, { present = [], turn = 0, level = "normal" } = {}) {
  const g = f?.grain; if (!g?.seed || g.off || level === "off") return "";
  const L = [], max = level === "strong" ? 3 : level === "weak" ? 1 : 2, done = new Set();
  for (const d of sceneDocs(f, present)) {
    done.add(d.title);
    const p = grainPicks(g.seed, d.title);
    L.push(`- ${d.title}: ${p.lean[1]} than usual${level === "weak" ? "" : `; privately carrying ${p.worry[1]} (make it specific to this setting, let it color small choices, reveal it slowly)`}`);
    if (done.size >= max) break;
  }
  if (level !== "weak" && turn - (g.at ?? 0) < OPEN_UNTIL) L.push(`- If the story has room early on, it may turn on ${grainOpener(g.seed)[1]}. Once, and never in place of a required event.`);
  return L.length ? [GRAIN_TITLE, ...L].join("\n") : "";
}
