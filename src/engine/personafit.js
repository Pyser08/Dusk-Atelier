// 봇 맞춤 페르소나 (코어). 페르소나 하나를 봇마다 그 봇 세계에 맞게 살짝 고친 설명을 기억해 두고,
// 그 봇의 요청 사본에서 페르소나 설명만 바꿔 넣는다. 이름·성격 같은 핵심은 그대로, 용어·직업·장소·배경만 그 세계 말로.
// 저장된 리스 페르소나·채팅·봇은 바꾸지 않는다(리스 플러그인은 전역 페르소나 설명 db.personaPrompt를 쓸 수 없고,
// 고쳐 쓰면 다른 봇에서 되돌려야 해서 꺼지거나 오류가 나면 원래 설명을 잃는다).
//
// 리스가 페르소나를 넣는 방식(RisuAI src/ts/process/index.svelte.ts): 페르소나 설명(채팅에 연결된 페르소나가 있으면 그것, 없으면 전역)을
// CBS({{user}}·{{char}} 등)를 풀어 system 메시지 하나로 넣고, 프롬프트 양식의 '페르소나' 칸 innerFormat이 있으면 {{slot}}에 끼운다.
// 다른 system 메시지와 합쳐질 수도 있으므로 메시지 전체가 아니라 '그 글이 들어 있는 부분'을 찾아 바꾼다.
// 못 찾으면(설명에 다른 CBS가 있어 글이 달라진 경우 등) 채팅 기록 앞에 '이 설명이 다른 설명보다 우선'이라는 블록으로 넣는다.

export const FIT_MARK = "[Dusk · persona for this bot]";

// 원래 설명이 바뀌었는지 알아보는 짧은 지문(공백 차이는 무시)
export function textHash(s) {
  const t = String(s ?? "").replace(/\s+/g, " ").trim();
  let h = 5381;
  for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0;
  return `${t.length}:${(h >>> 0).toString(36)}`;
}

// 리스가 실제로 넣었을 법한 글 후보(긴 것부터). {{user}}·{{char}}·<user>·<char>만 직접 푼다(그 밖의 CBS는 못 맞춤 → 블록으로 넣기).
export function personaVariants(raw, { user = "", char = "", parsed = "" } = {}) {
  const t = String(raw ?? "").replace(/\r\n/g, "\n").trim();
  if (!t) return [];
  const sub = (s) => s
    .replace(/\{\{\s*user\s*\}\}|<user>/gi, user || "$&")
    .replace(/\{\{\s*char\s*\}\}|<char>/gi, char || "$&");
  const out = new Set([String(parsed ?? "").replace(/\r\n/g, "\n").trim(), sub(t), t].filter((s) => s.length >= 8));
  return [...out].sort((a, b) => b.length - a.length);
}

// 같은 사람인데 이름이 다를 때(봇에 할당한 페르소나 ≠ 리스가 넣은 페르소나) 앞에 붙이는 한 줄
export const nameNote = (name) => name ? `(The user's character in this chat is named "${name}". Earlier text may use another name for the same person; "${name}" is correct.)\n` : "";

/**
 * messages: 리스 요청 사본. from: 리스가 넣은 페르소나 글 후보(personaVariants). to: 넣을 설명. note: 앞에 붙일 말(nameNote).
 * 돌려줌 { messages, how: "swap" | "inject" | "none" }. 원래 배열은 건드리지 않는다.
 */
export function swapPersona(messages, { from = [], to = "", note = "" } = {}) {
  const out = (messages ?? []).filter((m) => !(m && m.role === "system" && String(m.content ?? "").startsWith(FIT_MARK)));
  const text = String(to ?? "").trim();
  if (!text) return { messages: out, how: "none" };
  const put = `${note}${text}`;
  for (const cand of from) {
    if (!cand) continue;
    const i = out.findIndex((m) => m && typeof m.content === "string" && m.content.includes(cand));
    if (i < 0) continue;
    const c = out[i].content, at = c.indexOf(cand);
    out[i] = { ...out[i], content: c.slice(0, at) + put + c.slice(at + cand.length) };   // split·replace 대신: 설명에 $가 있어도 그대로
    return { messages: out, how: "swap" };
  }
  const block = `${FIT_MARK}\nThe user's character for this chat is described below. It replaces any other description of the user's character in this request.\n${put}`;
  const at = out.findIndex((m) => m && typeof m.memo === "string" && m.memo && (m.role === "user" || m.role === "assistant"));
  out.splice(at < 0 ? out.length : at, 0, { role: "system", content: block });
  return { messages: out, how: "inject" };
}

const cut = (s, n) => { const t = String(s ?? "").trim(); return t.length > n ? `${t.slice(0, n)}…` : t; };

// 봇 정보 요약: 설명·성격·시나리오 + 로어북 일부(세계 용어가 로어북에 많아서). 리스 카드 그대로 받는다.
export function botBrief(char) {
  if (!char) return "";
  const lore = (Array.isArray(char.globalLore) ? char.globalLore : [])
    .filter((e) => e && String(e.content ?? "").trim())
    .slice(0, 24)
    .map((e) => `- ${cut(e.comment || e.key || "", 40)}: ${cut(String(e.content).replace(/\s+/g, " "), 220)}`);
  let loreText = "", n = 0;
  for (const l of lore) { if (n + l.length > 3200) break; loreText += `${l}\n`; n += l.length; }
  return [
    `Bot name: ${char.name ?? ""}`,
    char.desc ? `Description:\n${cut(char.desc, 6000)}` : "",
    char.personality ? `Personality:\n${cut(char.personality, 1000)}` : "",
    char.scenario ? `Scenario:\n${cut(char.scenario, 1500)}` : "",
    loreText ? `Lorebook (excerpt):\n${loreText.trim()}` : ""
  ].filter(Boolean).join("\n\n");
}

const RULES = `You adapt a roleplay USER persona (the user's own character, {{user}}) so it fits the world of one specific bot.
Keep the core untouched: name, gender, age range, key appearance, personality, values, habits, speech style and how the person treats others. The reader must still recognise the same person.
Change only what depends on the world: job, title or rank, school or workplace, place names, organisations, era and technology level, currency, magic or tech terms, and background details that clash with the bot's setting, so the persona reads like someone who naturally lives in that world.
Do not give the persona a relationship with the bot's characters, and do not write the bot's characters, lines or story.
Keep the same language as the original persona and the same structure (headers, "Label: value" lines, bullet style). Keep macros such as {{user}} and {{char}} exactly as written.
Keep the length close to the original (within about 20%).`;

/**
 * mode "ask": 견본 count개(서로 다른 방향) / "order": 사용자 지시대로 하나.
 * persona: { name, text }, bot: botBrief 결과(글), instruction: 사용자 지시(order), base: 지금 맞춤 설명(있으면 그걸 고쳐 달라는 뜻)
 */
export function fitPrompt({ persona, bot, mode = "ask", instruction = "", count = 3, base = "" }) {
  const ask = mode === "ask";
  const sys = `${RULES}\n${ask
    ? `Write ${count} different versions. Each takes a different approach, for example: (1) minimal — only swap terms and details that clash; (2) native — the person grew up in this world; (3) placed — the person belongs to a place, group or role that exists in this world.
Output format, nothing else (no commentary, no code fences):
=== SAMPLE 1 | <short title in Korean, under 20 characters, naming the approach> ===
<the full adapted persona>
=== SAMPLE 2 | <title> ===
<the full adapted persona>
(and so on)`
    : `Follow the user's request below. If the request explicitly asks to change something in the core, the request wins.
Output only the full adapted persona. No commentary, no code fences.`}`;
  const user = [
    `## Bot\n${bot || "(no bot information)"}`,
    `## Original persona${persona?.name ? ` (name: ${persona.name})` : ""}\n${String(persona?.text ?? "").trim() || "(empty)"}`,
    base && base.trim() !== String(persona?.text ?? "").trim() ? `## Current adapted version (revise this one)\n${base.trim()}` : "",
    !ask && instruction ? `## Request\n${instruction}` : ""
  ].filter(Boolean).join("\n\n");
  return [{ role: "system", content: sys }, { role: "user", content: user }];
}

const unfence = (s) => String(s ?? "").replace(/^\s*```[a-z]*\s*\n?/i, "").replace(/\n?```\s*$/i, "").trim();

// 견본 읽기 → [{ title, text }]. 머리줄이 없으면 글 전체를 견본 하나로.
export function readSamples(raw) {
  const s = unfence(raw);
  const re = /^\s*=+\s*SAMPLE\s*(\d+)\s*(?:[|:\-–]\s*(.*?))?\s*=*\s*$/gim;
  const heads = [...s.matchAll(re)];
  if (!heads.length) return s ? [{ title: "", text: s }] : [];
  const out = [];
  heads.forEach((m, i) => {
    const body = unfence(s.slice(m.index + m[0].length, i + 1 < heads.length ? heads[i + 1].index : s.length));
    if (body) out.push({ title: String(m[2] ?? "").trim(), text: body });
  });
  return out;
}

// 시키기 결과(하나). 견본 머리줄을 붙여 오면 첫 견본만.
export function readOne(raw) {
  const list = readSamples(raw);
  return list[0]?.text ?? "";
}

/**
 * 이 요청에서 넣을 것 정하기(순수 함수).
 * personas: 리스 페르소나 목록, selected: 전역 페르소나 번호, bound: 채팅에 연결된 페르소나 id, assigned: 이 봇에 할당한 페르소나 id,
 * fits: 이 봇의 맞춤 { [pid]: { text, on } }.
 * 돌려줌 { inserted, wanted, source, text, fit } — text가 없으면 바꿀 것 없음.
 */
export function planFit({ personas = [], selected = 0, bound = "", assigned = "", fits = {} }) {
  const byId = (id) => personas.find((p) => p?.id === id) ?? null;
  const inserted = bound ? byId(bound) : personas[selected] ?? null;   // 리스가 넣은 페르소나
  let wanted = inserted, source = bound ? "bound" : "global";
  if (!bound && assigned && byId(assigned)) { wanted = byId(assigned); source = "bot"; }
  if (!wanted) return { inserted, wanted: null, source, text: "", fit: null };
  const f = wanted.id ? fits?.[wanted.id] : null;
  const fit = f && f.on !== false && String(f.text ?? "").trim() ? f : null;
  const text = fit ? String(fit.text) : wanted !== inserted ? String(wanted.personaPrompt ?? "") : "";
  return { inserted, wanted, source, text: text.trim(), fit };
}
