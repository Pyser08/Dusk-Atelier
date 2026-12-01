// 장기기억 0.4.0 성적 취향 장르 로어(애드온 전용, 순수).
// 인물의 성적 욕망·이상성향(위키 프로필 글 + 후보 항목)에 맞는 '장르'를 골라, 친밀한 장면을 그 장르 방향으로 풀어 가도록 짧은 안내를 기억 블록에 넣는다.
// 기본 장르는 adultseed의 성향 분류(DESIRE_CATS·KINK_CATS)와 1:1. 사용자는 글·키워드를 고치거나 끄고, 새 장르를 직접/AI로 만든다. 모두 합의된 성인 사이의 취향만 다룬다.
import { DESIRE_CATS, KINK_CATS } from "./adultseed.js";
import { estimateTokens } from "./tokens.js";

export const GENRE_KEY = "dusk.genreLore";
const cat = (list, id) => (list.find((c) => c[0] === id)?.[2] ?? []);
const B = (id, kind, label, keys, text) => ({ id, kind, label, items: cat(kind === "desire" ? DESIRE_CATS : KINK_CATS, id), keys, text, builtin: true });
export const BUILTIN_GENRES = Object.freeze([
  B("lead", "desire", "주도 · 지배", ["주도", "이끌", "애태", "밀고 당기", "리드"], "Let this character steer intimacy: they set the pace, tease, hold back on purpose and enjoy watching the partner lose composure. Build tension through control of timing and words, not force."),
  B("follow", "desire", "순응 · 헌신", ["순응", "헌신", "이끌려", "만족시키", "따르"], "Let this character yield the lead: they respond to the partner's cues, seek to please and find joy in being guided. Show eagerness and trust, with small signs of asking for direction."),
  B("romance", "desire", "감성 · 로맨스", ["로맨", "분위기", "다정", "속삭", "설레", "눈을 맞"], "Develop intimacy as romance: mood, lighting, slow touches, eye contact, whispered words and reassurance come first. Keep the pacing gentle and emotional; desire grows out of affection."),
  B("sense", "desire", "감각", ["스킨십", "칭찬", "목소리", "향기", "감각", "민감"], "Focus on the senses: describe touch, warmth, scent, voice and breath in detail. Praise and skin contact should visibly heighten this character's arousal."),
  B("thrill", "desire", "스릴 · 강도", ["들킬", "긴장", "격렬", "거친", "스릴"], "Lean into thrill and intensity: risk of being noticed, hurried urgency, and a rougher, more passionate rhythm the partner welcomes. Keep it consensual and let adrenaline drive the scene."),
  B("bond", "desire", "관계 방식", ["질투", "집착", "가벼운 관계", "수줍", "대담", "마음이 먼저"], "Let the relationship dynamic shape intimacy: jealousy or longing feeds desire, shyness gives way to boldness as comfort grows, and emotional opening comes before physical escalation where the character needs it."),
  B("age", "desire", "끌리는 상대", ["연상", "연하", "챙기"], "Play the age dynamic between adults: an older partner's composure and guidance, or caring for a younger adult partner. Show it in how they speak, lead and look after each other."),
  B("ds", "kink", "지배 · 복종", ["지배", "복종", "명령", "말로 하는", "D/s", "돔", "섭"], "Develop a negotiated dominance/submission dynamic: clear roles, commands and praise, checking in, and respect for limits. Power exchange shows in tone, permission and rewards."),
  B("fetish", "kink", "페티시", ["발에", "발가락", "다리", "목덜미", "손가락", "부위", "제복", "스타킹", "옷차림", "향기", "페티"], "Give this character's fetish a clear place: linger on the body part, outfit or scent they fixate on, let it trigger their arousal, and weave it naturally into foreplay."),
  B("expo", "kink", "노출 · 관음", ["노출", "관음", "지켜보", "엿보", "들킬 듯한 장소"], "Explore exhibition or voyeur fantasy safely: semi-public settings, the thrill of being seen or of watching, without involving non-consenting onlookers. Tension comes from the risk, not from actually exposing others."),
  B("play", "kink", "놀이", ["구속", "묶", "역할극", "롤플", "키스 마크", "자국"], "Bring playful kinks in: light restraint, role-play scenarios, or leaving and receiving marks. Keep it lighthearted, agreed upon and easy to stop.")
]);

export function normalizeGenreOpt(v) {
  const o = v && typeof v === "object" ? v : {};
  const str = (x, n) => String(x ?? "").trim().slice(0, n);
  const keys = (x) => (Array.isArray(x) ? x : String(x ?? "").split(/[,，\n]/)).map((k) => str(k, 40)).filter(Boolean).slice(0, 24);
  const edits = {}; for (const [id, e] of Object.entries(o.edits ?? {})) if (e && typeof e === "object") edits[id] = { ...(typeof e.text === "string" ? { text: str(e.text, 1200) } : {}), ...(e.keys != null ? { keys: keys(e.keys) } : {}) };
  return {
    on: o.on !== false,   // 기본 켜짐: 인물에게 맞는 성적 욕망·이상성향이 있을 때만 들어간다
    model: o.model === "model" ? "model" : "submodel",   // AI로 쓰기: 메인(model) · 보조(submodel)
    maxPer: Math.max(1, Math.min(4, Number(o.maxPer) || 2)),
    tokens: Math.max(80, Math.min(1500, Number(o.tokens) || 400)),
    off: [...new Set((o.off ?? []).map(String))],
    edits,
    custom: (o.custom ?? []).filter((c) => c && str(c.label, 40)).map((c, i) => ({ id: str(c.id, 60) || `g_${i}`, kind: c.kind === "kink" ? "kink" : "desire", label: str(c.label, 40), keys: keys(c.keys), text: str(c.text, 1200), builtin: false })).slice(0, 40)
  };
}
// 지금 쓰는 장르 목록(기본 + 고친 글 + 내가 만든 것). on: 끈 것 표시
export function genreList(opt) {
  const o = normalizeGenreOpt(opt);
  return [...BUILTIN_GENRES.map((g) => ({ ...g, ...(o.edits[g.id] ?? {}), edited: !!o.edits[g.id] })), ...o.custom].map((g) => ({ ...g, on: !o.off.includes(g.id) }));
}
const low = (s) => String(s ?? "").normalize("NFKC").toLowerCase();
// 글 묶음(그 인물의 성적 욕망·이상성향)에 맞는 장르. 기본 항목 문장이 그대로 있거나 키워드가 나오면 맞음. 점수 높은 순
export function matchGenres(opt, texts) {
  const all = low((texts ?? []).join("\n")); if (!all.trim()) return [];
  return genreList(opt).filter((g) => g.on && g.text).map((g) => ({ g, n: (g.items ?? []).filter((t) => all.includes(low(t))).length * 3 + (g.keys ?? []).filter((k) => k.length >= 2 && all.includes(low(k))).length }))
    .filter((x) => x.n > 0).sort((a, b) => b.n - a.n).map((x) => x.g);
}
// 인물 위키의 성적 욕망·이상성향 글(프로필 + 뺀 것·되돌린 것 말고 후보)
export function desireTexts(wiki, docId) {
  const pr = wiki?.people?.profiles?.[docId], out = [pr?.sexualDesire?.text, pr?.paraphilia?.text];
  for (const c of Object.values(wiki?.people?.candidates ?? {})) if (c?.documentId === docId && (c.axis === "sexual_desire" || c.axis === "paraphilia") && !["rejected", "reverted"].includes(c.status)) out.push(c.pattern);
  return out.filter((t) => typeof t === "string" && t.trim());
}
// 기억 블록 조각. names: 장면 인물 이름. 반환: 글 또는 ""
export function genreSection(folder, names, opt, { maxPeople = 4 } = {}) {
  const o = normalizeGenreOpt(opt); if (!o.on) return "";
  const docs = Object.values(folder?.wiki?.documents ?? {}).filter((d) => d?.type === "Character");
  const want = [...new Set((names ?? []).map(low).filter(Boolean))], seen = new Set(), lines = [];
  let used = 0;
  for (const n of want) {
    if (seen.size >= maxPeople) break;
    const d = docs.find((x) => [x.title, ...(x.aliases ?? [])].some((a) => low(a) === n)); if (!d || seen.has(d.id)) continue; seen.add(d.id);
    for (const g of matchGenres(o, desireTexts(folder.wiki, d.id)).slice(0, o.maxPer)) {
      const t = `- ${d.title} · ${g.label}: ${String(g.text).replace(/\s+/g, " ").trim()}`, k = estimateTokens(t);
      if (used + k > o.tokens) break; lines.push(t); used += k;
    }
  }
  return lines.length ? ["Genre direction (use only when the scene turns intimate between consenting adults; follow the latest user message first):", ...lines].join("\n") : "";
}
// AI로 장르 로어 쓰기: 이름·종류·메모 → 요청 메시지. 답은 JSON {keys:[...], text:"..."}
export function genrePrompt({ label, kind, hint = "", items = [] }) {
  return [
    { role: "system", content: "You write short genre direction notes for an adult roleplay memory plugin. All participants are consenting adults. Reply with JSON only: {\"keys\": [5-10 short Korean keywords that would appear in a character's sexual desire or kink description for this genre], \"text\": \"2-3 English sentences telling the roleplay model how to develop intimate scenes in this genre: pacing, focus, dynamic, and how consent and limits show.\"}" },
    { role: "user", content: `Genre: ${label}\nType: ${kind === "kink" ? "paraphilia / kink" : "sexual desire"}${items.length ? `\nExamples: ${items.join(" / ")}` : ""}${hint ? `\nNotes from the user: ${hint}` : ""}` }
  ];
}
export function parseGenre(text) {
  const s = String(text ?? ""), m = s.match(/\{[\s\S]*\}/); if (!m) throw new Error("AI 답에서 로어를 찾지 못했어요.");
  let j; try { j = JSON.parse(m[0]); } catch { throw new Error("AI 답을 읽지 못했어요."); }
  const out = { keys: (Array.isArray(j.keys) ? j.keys : []).map((k) => String(k).trim()).filter(Boolean).slice(0, 12), text: String(j.text ?? "").trim().slice(0, 1200) };
  if (!out.text) throw new Error("AI 답에 로어 글이 없어요.");
  return out;
}
