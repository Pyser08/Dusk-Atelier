// 12-23 기록 AI에게 ‘이야기가 어떻게 시작됐는지’를 알려 준다(순수, 호출 없음).
// 리스는 첫 인사를 대화 목록이 아니라 봇 칸에 두고, 기록 쪽은 봇 이름과 대화만 읽었다 → ‘소꿉친구로 시작’ 같은 설정을 알 길이 없어 처음 만난 사이로 적었다.
// 첫 인사는 채팅에서 한 번만, 봇 설명·페르소나·로어북은 관계를 적은 줄만, 이미 보낸 줄은 다시 보내지 않는다(보낸 줄의 지문을 folder.setup에 남긴다 — 글은 남기지 않는다).
import { cleanForMemory } from "./cleantext.js";

export const SETUP_GREET = 2400, SETUP_FIRST = 2400, SETUP_LATER = 900, SENT_MAX = 400;
const REL_RE = /부모|아버지|어머니|엄마|아빠|형제|자매|남매|오빠|언니|누나|동생|쌍둥이|가족|친척|사촌|삼촌|이모|고모|조카|부부|아내|남편|약혼|정략|연인|애인|여자 ?친구|남자 ?친구|여친|남친|사귀|사귄|짝사랑|첫사랑|소꿉|절친|단짝|친구|동료|동창|동급생|같은 반|동아리|선배|후배|상사|부하|주인|하인|메이드|집사|스승|제자|선생|담당|보호자|후견|룸메|동거|(?:함께|같이) (?:살|자라|지내)|이웃|옆집|라이벌|원수|숙적|적대|호위|알고 지|아는 사이|어릴 때|어린 시절|어렸을|년째|년 전|년간|처음 만|첫 만남|초면|모르는 사이|\b(?:parents?|father|mother|sister|brother|siblings?|twins?|family|cousin|uncle|aunt|wife|husband|married|fianc\w+|lovers?|girlfriend|boyfriend|dating|crush|childhood|best friend|friends?|colleague|coworker|classmate|senior|junior|boss|subordinate|master|servant|maid|butler|mentor|teacher|student|disciple|guardian|roommate|neighbou?r|rivals?|enem(?:y|ies)|bodyguard|known (?:each other|him|her|them)|knows? (?:each other|\{\{user\}\})|grew up|lives? together|met (?:at|in|when|\{\{user\}\})|strangers?|years ago)\b/i;
// 등장인물도 모르는 비밀은 위키에 드러내지 않는다
const SECRET_RE = /비밀|숨기|숨긴|숨겨|정체를|모르고 있|모른다|눈치채지|secret|hidden|hides|unaware|doesn'?t know|does not know/i;
const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const nk = (s) => String(s ?? "").toLowerCase().replace(/\s+/g, "");

// 매크로: {{user}}는 그대로, {{char}}는 봇 이름으로, 조건 묶음({{#…}}…{{/…}})은 지금 참인지 몰라 뺀다(conditional=false일 때), 나머지는 지운다
export function plainCard(text, bot = "", { conditional = false } = {}) {
  let t = String(text ?? ""); if (!t.trim()) return "";
  if (!conditional) for (let i = 0; i < 4 && /\{\{#/.test(t); i++) { const n = t.replace(/\{\{#[^{}]*\}\}(?:(?!\{\{#)[\s\S])*?\{\{\/[^{}]*\}\}/g, " "); if (n === t) break; t = n; }
  t = t.replace(/\{\{\s*user\s*\}\}|<user>/gi, "\uE001").replace(/\{\{\s*(?:char|bot)\s*\}\}|<(?:char|bot)>/gi, bot || "{{char}}").replace(/\{\{(?!char\}\})[^{}]*\}\}/g, "");
  return cleanForMemory(t).replaceAll("\uE001", "{{user}}").replace(/!\[[^\]\n]*\]\([^)\n]*\)/g, "").trim();
}
// 이 채팅의 첫 인사(고른 다른 인사 포함)
export function greetingOf(ch, chat) {
  const i = Number(chat?.fmIndex ?? -1), alt = Array.isArray(ch?.alternateGreetings) ? ch.alternateGreetings : [];
  return String((i >= 0 ? alt[i] : null) ?? ch?.firstMessage ?? "");
}
const sentences = (t) => String(t ?? "").split(/\n+|(?<=[.!?。…])\s+/).map((x) => x.replace(/^[\s\-*•#>|]+/, "").replace(/\s+/g, " ").trim()).filter((x) => x.length >= 6);
const relLines = (t, max = 4) => { const out = []; for (const x of sentences(t)) { if (!REL_RE.test(x) || SECRET_RE.test(x)) continue; out.push(x.slice(0, 180)); if (out.length >= max) break; } return out; };
// 긴 첫 인사: 앞부분 + 관계를 적은 문장
export function greetText(t, cap = SETUP_GREET) {
  if (t.length <= cap) return t;
  const head = t.slice(0, Math.round(cap * 0.5)), rest = []; let n = head.length;
  for (const x of sentences(t.slice(head.length))) { if (!REL_RE.test(x)) continue; if (n + x.length + 1 > cap) break; rest.push(x); n += x.length + 1; }
  return [head + "…", ...rest].join("\n");
}
const keysOf = (e) => [e?.key, e?.secondkey].flatMap((k) => String(k ?? "").split(",")).concat(String(e?.comment ?? "")).map(nk).filter((k) => k.length >= 2 && !/[\\^$[\](){}|]/.test(k));
/**
 * text: 이번 글(새 응답 + 내 말). had: folder.setup = { g, sent: [지문] }
 * 반환 { g, greet, text, sent } — 새로 알려 줄 것이 없으면 text가 "" (sent·g는 그대로 남겨 다시 계산하지 않게)
 */
export function setupFor({ ch, chat = null, persona = "", entries = [], text = "", had = null } = {}) {
  if (!ch) return null;
  const bot = String(ch.name ?? "").trim(), raw = plainCard(greetingOf(ch, chat), bot, { conditional: true }), g = hash(raw);
  const greet = had?.g !== g, sent = new Set(greet ? [] : had?.sent ?? []), fresh = [], cap = greet ? SETUP_FIRST : SETUP_LATER;
  let used = 0;
  const take = (label, t, max) => {
    for (const x of relLines(t, max)) { const row = `[${label}] ${x}`, h = hash(row); if (sent.has(h)) continue; if (used + row.length + 1 > cap) return; fresh.push(row); used += row.length + 1; sent.add(h); }
  };
  if (greet) { take("{{user}}", plainCard(persona, bot), 6); take(bot || "bot", plainCard([ch.desc, ch.personality, ch.scenario].filter(Boolean).join("\n"), bot), 10); }
  const hay = nk([text, greet ? raw : ""].join("\n"));
  for (const e of entries ?? []) {
    if (used >= cap) break;
    if (!e || typeof e !== "object" || e.mode === "folder" || !String(e.content ?? "").trim()) continue;
    const ks = keysOf(e), hit = ks.find((k) => hay.includes(k)); if (!hit) continue;   // 이번 글에 나온 인물·장소의 항목만
    take(String(e.comment || e.key || "lore").split(",")[0].trim().slice(0, 40), plainCard(e.content, bot), 4);
  }
  const parts = [greet && raw ? `# Opening message\n${greetText(raw)}` : "", fresh.length ? `# Character notes (relationship lines)\n${fresh.join("\n")}` : ""].filter(Boolean);
  return { g, greet, text: parts.join("\n\n"), sent: [...sent].slice(-SENT_MAX) };
}
// 1단계 지침 뒤에 붙는 글(설정을 보낸 턴에만)
export const SETUP_STAGE1 = [
  "", "",
  "`setup` = how things stood BEFORE the story (opening message, character notes). It is background, not something that happened in newest: write no scene, who or state line from it. Use it only for:",
  "- tie lines: every lasting relationship setup states between two named people or {{user}}, even if newest does not mention it. Skip secrets the characters do not know, and anything recent, newest or a card shows has since changed.",
  "- knew|Name|Other|close or friendly or known or strangers|exact quote (4-40 chars) copied from setup, recent, userInput or newest",
  "   whether these two already knew each other BEFORE the first scene. close = warm and long (family, lovers, best friends, years together); friendly = acquainted; known = know each other but on bad or cold terms; strangers = ONLY if the text says they meet for the first time.",
  "- If a stored `card` says they just met but setup shows otherwise, correct it with a now line.",
].join("\n");
export const SETUP_JSON = '`setup` = background from BEFORE the story, not something that happened in newest. Use it only for `start` (max 6): {"a","b","level":"close|friendly|known|strangers","q":"4-40 chars copied exactly from setup"} — whether two people already knew each other before the first scene (known = on bad terms; strangers only if the text says they meet for the first time).';
// 늘 붙는 한 줄: 근거 없이 ‘처음 만난 사이’라고 쓰지 않기
export const NO_STRANGER_RULE = "\nNever write that two people just met, are strangers or met today unless the text itself says so.";
// 폴더에 남기기: 첫 인사가 바뀌면(다른 인사로 새로 시작) 옛 설정에서 나온 시작 관계를 지운다
export function noteSetup(folder, s) {
  if (!folder || !s?.g) return;
  if (folder.setup?.g && folder.setup.g !== s.g) for (const [k, x] of Object.entries(folder.start ?? {})) if (x?.by === "setup" && !x.lock) delete folder.start[k];
  folder.setup = { g: s.g, sent: [...new Set([...(folder.setup?.g === s.g ? folder.setup.sent ?? [] : []), ...(s.sent ?? [])])].slice(-SENT_MAX) };
}
