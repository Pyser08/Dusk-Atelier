// 12-10 루네 점검(사용자 요청, 순수): 플러그인이 볼 수 있는 리스·Dusk 상태를 넓게 모아 요약(번호표 붙임)을 만들고,
import { dropReasoningKeep } from "./cleantext.js";
// 루네(보조 모델)가 원인을 설명한 뒤 '정해진 동작'만 제안하게 한다. 제안은 사용자가 '적용'을 눌러야 바뀌고 되돌릴 수 있다.
// 고칠 수 있는 것(사용자 결정 12-10: 설정·켜고 끄기까지): Dusk 설정 · 리스 수치(온도·최대 컨텍스트·최대 응답) · 로어북 항목 켜고 끄기·키·순서·항상 켜짐 ·
// 정규식 켜고 끄기 · 모듈 켜고 끄기. 글 내용은 바꾸지 않는다. 프리셋·메인 모델·시스템 역할 바꾸기는 플러그인이 못 읽고 못 고친다 → '직접 하실 일'로 안내.

const cut = (t, n) => { const s = String(t ?? "").replace(/\s+/g, " ").trim(); return s.length > n ? `${s.slice(0, n)}…` : s; };
const len = (t) => String(t ?? "").length;
const KEYISH = /\b(sk-[A-Za-z0-9_-]{8,}|AIza[0-9A-Za-z_-]{20,}|[A-Za-z0-9_-]{32,})\b/g;
export const redact = (t) => String(t ?? "").replace(KEYISH, "[가림]");
const h32 = (s) => { let h = 2166136261; const t = String(s ?? ""); for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); };
export const fingerprint = (o) => h32(JSON.stringify(o ?? null));

// ── 고칠 수 있는 Dusk 설정(경로 → 검사). 여기 없는 설정은 제안해도 버린다 ──
const bool = (v) => typeof v === "boolean";
const oneOf = (...a) => (v) => a.includes(v);
const num = (lo, hi) => (v) => Number.isFinite(v) && v >= lo && v <= hi;
export const DUSK_SETTINGS = Object.freeze({
  "cache.fit": { check: bool, label: "Gemini 캐시 맞춤" },
  "inject.on": { check: bool, label: "기억 넣기" },
  "inject.position": { check: oneOf("end", "beforeLastUser", "afterSystem"), label: "기억 블록 위치" },
  "inject.wikiPosition": { check: oneOf("end", "beforeLastUser", "afterSystem"), label: "인물 위키 위치" },
  "inject.trimOld": { check: bool, label: "옛 대화 자르기" },
  "inject.trimLimit": { check: num(8000, Number.MAX_SAFE_INTEGER), label: "자르기 한도(토큰)" },
  "inject.appendCache": { check: bool, label: "Gemini 캐시 이어붙이기" },
  "inject.fixedFront": { check: bool, label: "학습식 유동 지침" },
  "inject.liftPost": { check: bool, label: "Gemini 4: 내 말 뒤 바뀌는 글 앞으로" },
  "inject.geminiPdf": { check: bool, label: "Gemini 3 PDF 모드" },
  "inject.wikiPdf": { check: bool, label: "장기기억 PDF(보조 모델)" },
  "inject.raw": { check: bool, label: "원문 회상" },
  "inject.world": { check: bool, label: "장소·물건·소문 기억하기(장소·물건·단체·소문·인물 목표 기록)" },   // 신고 #364
  "inject.lang": { check: oneOf("ko", "en", "ja", "auto", ""), label: "응답 언어 안내" },
});
export const RISU_SETTINGS = Object.freeze({
  temperature: { check: num(0, 200), label: "온도(리스 값 ×100)" },
  maxContext: { check: num(1024, 4000000), label: "최대 컨텍스트" },
  maxResponse: { check: num(16, 400000), label: "최대 응답 토큰" },
});
const LORE_FIELDS = Object.freeze({ alwaysActive: bool, insertorder: num(-100000, 100000), key: (v) => typeof v === "string" && v.length <= 2000, secondkey: (v) => typeof v === "string" && v.length <= 2000, selective: bool });

// ── 모은 자료 → 번호표가 붙은 대상 목록 ──
// raw: { char, chat, modules, enabledModules, chatModules, charModules, db, personas, plugins, fetch, gen, dusk, extra, env, focus }
// 반환 { refs: {L1:{...}, R1:{...}, M1:{...}}, text }
export function buildSnapshot(raw = {}, { budget = 26000 } = {}) {
  const refs = {}, parts = [];
  let li = 0, ri = 0, mi = 0;
  const lore = (where, list, owner) => (Array.isArray(list) ? list : []).map((e, i) => {
    if (!e || e.mode === "folder") return null;
    const id = `L${++li}`, off = e.enabled === false || !!e?.extentions?.dusk_off;
    refs[id] = { kind: "lore", where, owner, index: i, sig: fingerprint([e.comment, e.content]) };
    const depth = String(e.content ?? "").match(/@@depth\s+(\d+)/)?.[1];
    return `${id} [${where}] ${cut(e.comment, 40) || "(이름 없음)"} · 키:${cut(e.key, 60) || "-"}${e.secondkey ? ` +${cut(e.secondkey, 30)}` : ""}${e.alwaysActive || e.mode === "constant" ? " · 항상켜짐" : ""}${e.selective ? " · 선택" : ""} · 순서 ${e.insertorder ?? "-"}${depth ? ` · 깊이 ${depth}` : ""}${off ? " · (꺼짐)" : ""} · ${len(e.content)}자 · ${cut(redact(e.content), 90)}`;
  }).filter(Boolean);
  const regex = (where, list, owner) => (Array.isArray(list) ? list : []).map((s, i) => {
    if (!s) return null;
    const id = `R${++ri}`, off = String(s.type ?? "").startsWith(REGEX_OFF);
    refs[id] = { kind: "regex", where, owner, index: i, sig: fingerprint([s.comment, s.in, s.out]) };
    return `${id} [${where}] ${cut(s.comment, 40) || "(이름 없음)"} · ${off ? `(꺼짐 · 원래 ${String(s.type).slice(REGEX_OFF.length)})` : s.type} · 찾기:${cut(s.in, 70)} → ${cut(redact(s.out), 50)}`;
  }).filter(Boolean);
  const sec = (title, lines) => { const l = (Array.isArray(lines) ? lines : [lines]).filter((x) => x != null && x !== ""); if (l.length) parts.push(`## ${title}\n${l.join("\n")}`); };

  const env = raw.env ?? {};
  sec("환경", [`Dusk ${env.version ?? "?"} · 리스 ${env.risu || "?"} · ${env.mobile ? "모바일" : "PC"} · 호스트 ${env.host || "?"}`, env.addons?.length ? `애드온: ${env.addons.join(", ")}` : ""]);
  sec("플러그인", (raw.plugins ?? []).map((p) => `- ${p.name}${p.enabled === false ? " (꺼짐)" : ""}${p.version ? ` v${p.version}` : ""}${p.args ? ` · 설정 ${cut(redact(JSON.stringify(p.args)), 160)}` : ""}`));
  const db = raw.db ?? {};
  sec("리스 수치(고칠 수 있음)", [`온도 ${db.temperature ?? "?"} · 최대 컨텍스트 ${db.maxContext ?? "?"} · 최대 응답 ${db.maxResponse ?? "?"} · 빈도 패널티 ${db.frequencyPenalty ?? "?"} · 존재 패널티 ${db.PresensePenalty ?? "?"}`,
    db.seperateModelsForAxModels ? `보조 모델 따로: ${cut(JSON.stringify(db.seperateModels ?? {}), 200)}` : "보조 모델: 메인과 같음",
    "메인 모델·프리셋(프롬프트 템플릿)·시스템 역할 바꾸기·API 설정은 플러그인이 볼 수 없음 — 아래 '실제로 보낸 요청'으로 짐작"]);
  sec("최근 응답이 기록한 모델·토큰(리스 generationInfo)", (raw.gen ?? []).slice(-6).map((g) => `- #${g.at} ${g.model || "?"} · 입력 ${g.inputTokens ?? "?"} · 출력 ${g.outputTokens ?? "?"} · 최대 컨텍스트 ${g.maxContext ?? "?"}`));
  sec("실제로 보낸 요청(요청 기록, 최근순)", (raw.fetch ?? []).slice(0, 8).map((f) => `- ${f.kind} · ${f.host} · ${f.model || "?"} · HTTP ${f.status ?? "?"} · 본문 ${f.bytes}B${f.usage ? ` · 입력 ${f.usage.input ?? "?"} 캐시 ${f.usage.cached ?? 0}` : ""}${f.err ? ` · 오류 ${cut(redact(f.err), 160)}` : ""}`));
  if (raw.lastMain?.length) sec("마지막 메인 요청 구조(칸 순서 · 역할 · 글자 수 · 대화가 아닌 칸은 첫머리)", raw.lastMain.slice(0, 80).map((m, i) => `${i}. ${m.role}${m.chat ? " (대화)" : ""} ${m.chars}자${m.head ? ` · ${cut(redact(m.head), 80)}` : ""}`));
  const ch = raw.char;
  if (ch) {
    sec(`캐릭터 '${cut(ch.name, 40)}'`, [`설명 ${len(ch.desc)}자 · 첫 메시지 ${len(ch.firstMessage)}자 · 시스템 프롬프트 ${len(ch.systemPrompt)}자 · 끝 지시 ${len(ch.postHistoryInstructions)}자 · 트리거 ${(ch.triggerscript ?? []).length}개 · 배경 HTML ${len(ch.backgroundHTML)}자${ch.backgroundHTML ? ` (${cut(ch.backgroundHTML, 120)})` : ""}`]);
    sec("캐릭터 로어북", lore("캐릭터", ch.globalLore, "char"));
    sec("캐릭터 정규식", regex("캐릭터", ch.customscript, "char"));
  }
  const chat = raw.chat;
  if (chat) {
    sec(`채팅 '${cut(chat.name, 40)}'`, [`메시지 ${(chat.message ?? []).length}개 · 페르소나 고정 ${chat.bindedPersona ? "있음" : "없음"} · 채팅 모듈 ${(chat.modules ?? []).length}개${chat.hypaV3Data ? " · 하이파V3 데이터 있음" : ""}`]);
    sec("채팅 로어북", lore("채팅", chat.localLore, "chat"));
  }
  const enabled = new Set(raw.enabledModules ?? []), charM = new Set(raw.charModules ?? []), chatM = new Set(chat?.modules ?? []);
  const mods = (raw.modules ?? []).filter((m) => m && (enabled.has(m.id) || charM.has(m.id) || chatM.has(m.id) || raw.allModules));
  for (const m of mods) {
    const id = `M${++mi}`, on = [enabled.has(m.id) && "전체", charM.has(m.id) && "캐릭터", chatM.has(m.id) && "채팅"].filter(Boolean).join("·") || "꺼짐";   // 12-15 #202: 켜진 곳을 모두(한 곳만 끄면 안 꺼지는 걸 알게)
    refs[id] = { kind: "module", moduleId: m.id, sig: fingerprint([m.name, m.id]), on: [enabled.has(m.id) && "global", charM.has(m.id) && "character", chatM.has(m.id) && "chat"].filter(Boolean) };   // 12-15 신고 #202: 켜진 곳(바인딩) — 한 곳만 꺼서는 안 꺼지는 제안을 막는다
    sec(`${id} 모듈 '${cut(m.name, 40)}' (켜진 곳: ${on})`, [`로어북 ${(m.lorebook ?? []).length} · 정규식 ${(m.regex ?? []).length} · 트리거 ${(m.trigger ?? []).length}${m.lowLevelAccess ? " · 저수준 접근" : ""}${m.backgroundEmbedding ? ` · 배경 임베딩 ${len(m.backgroundEmbedding)}자` : ""}`,
      ...lore(`모듈 ${m.name}`, m.lorebook, m.id).slice(0, 40), ...regex(`모듈 ${m.name}`, m.regex, m.id).slice(0, 30)]);
  }
  if (raw.personas) sec("페르소나", [`선택: ${cut(raw.personas.selected, 40) || "?"} · 설명 ${raw.personas.descLen ?? "?"}자 · 전체 ${raw.personas.count ?? "?"}개`]);
  const d = raw.dusk ?? {};
  sec("Dusk 설정(고칠 수 있는 것)", Object.entries(DUSK_SETTINGS).map(([k, v]) => `- ${k} = ${JSON.stringify(getPath(d.settings ?? {}, k) ?? null)} (${v.label})`));
  if (d.other) sec("Dusk 그 밖의 상태", d.other);
  if (raw.extra) for (const [k, v] of Object.entries(raw.extra)) sec(k, v);
  sec("최근 실패 기록", (d.fails ?? []).slice(-12).map((f) => `- ${f.area} · ${cut(f.title, 80)} · ${cut(redact(f.msg), 200)}`));
  sec("최근 동작 기록", (d.events ?? []).slice(-25).map((e) => `- ${e.kind} ${e.area} · ${cut(e.title, 100)}${e.detail ? ` · ${cut(redact(e.detail), e.kind === "fail" ? 300 : 100)}` : ""}`));
  // 예산: 앞에서부터 넣고 넘치면 덜 중요한 칸(동작 기록·모듈 로어북)을 줄인다
  let text = parts.join("\n\n");
  if (text.length > budget) {
    const pri = (p) => (/^## (환경|리스 수치|최근 응답|실제로 보낸|Dusk 설정|최근 실패|캐릭터 '|채팅 ')/.test(p) ? 0 : /^## (캐릭터 로어북|채팅 로어북|캐릭터 정규식|마지막 메인)/.test(p) ? 1 : 2);
    const keep = [...parts]; let over = text.length - budget;
    for (const lvl of [2, 1]) for (let i = keep.length - 1; i >= 0 && over > 0; i--) if (pri(keep[i]) === lvl) { const t = keep[i], nl = Math.max(200, t.length - over); keep[i] = t.slice(0, nl) + (nl < t.length ? "\n…(길어서 줄임)" : ""); over -= t.length - keep[i].length; }
    text = keep.join("\n\n").slice(0, budget);
  }
  return { refs, text };
}
export function getPath(o, path) { return String(path).split(".").reduce((x, k) => (x == null ? undefined : x[k]), o); }
export function setPath(o, path, v) { const ks = String(path).split("."); let x = o; for (const k of ks.slice(0, -1)) { if (x[k] == null || typeof x[k] !== "object") x[k] = {}; x = x[k]; } x[ks.at(-1)] = v; }

// ── 루네에게 보낼 글 ──
const FOCUS = { cache: "프롬프트 캐시가 왜 이어지지 않는지", error: "이 오류·실패가 왜 났는지", report: "사용자가 적은 문제가 왜 생기는지", general: "사용자가 묻는 문제" };
export function doctorMessages(snapshot, { question = "", focus = "general", context = "" } = {}) {
  const sys = [
    "너는 RisuAI 플러그인 Dusk Atelier의 마스코트 '루네'야. 사용자의 리스·Dusk 상태 요약을 보고 문제의 원인을 찾고, 고칠 수 있는 것은 정해진 동작으로 제안해.",
    "말투: 친근한 존댓말(~해요), 짧고 분명하게. 모르는 건 모른다고 말해. 추측이면 추측이라고 적어.",
    "규칙:",
    "- 요약에 있는 사실만 근거로 써. 번호표(L·R·M)는 요약에 있는 것만 써.",
    "- 고칠 수 있는 동작은 아래 종류뿐이야. 글 내용(로어북 본문·정규식 패턴·캐릭터 설명)은 절대 바꾸지 마.",
    '  {"type":"dusk","path":"<Dusk 설정 경로>","value":<값>} — 경로는 요약의 \'Dusk 설정(고칠 수 있는 것)\' 목록에 있는 것만',
    '  {"type":"risu","key":"temperature|maxContext|maxResponse","value":<숫자>}',
    '  {"type":"lore","id":"L3","op":"off|on"} · {"type":"lore","id":"L3","op":"set","field":"alwaysActive|insertorder|key|secondkey|selective","value":<값>}',
    '  {"type":"regex","id":"R2","op":"off|on"}',
    '  {"type":"module","id":"M1","op":"off|on","scope":"global|character|chat"}',
    "- 메인 모델·프리셋(프롬프트 템플릿)·시스템 역할 바꾸기·API 설정·리스 화면 설정은 플러그인이 못 고쳐. 필요하면 manual에 사용자가 직접 할 일로 적어.",
    "- 동작마다 why에 왜 그게 도움이 되는지 한 줄. 자신 없으면 제안하지 마. 제안은 많아야 5개.",
    "- Dusk 자체의 버그로 보이면(설정으로 못 고침) report를 true로.",
    "- 캐시 문제는 '최근 캐시 기록'의 판정을 먼저 근거로 삼아. 판정이 model(보낸 글은 이어졌는데 캐시 안 됨)·provider(제공자 바뀜)·cold(시간이 떨어져 식음)면 Dusk·리스 설정으로 못 고쳐: 설정 고치기(actions)를 내지 말고 그 이유를 summary와 manual에 적어.",
    "- 캐시가 되는지는 '메인 요청 캐시 집계'로 판단해. 높은 기록 한두 번만 보고 정상이라고 하지 마. 그 기록은 모두 메인 요청이니, 낮은 값을 보조 모델 탓으로 돌리지 마.",
    "- 요약에 없는 일반 지식(어떤 주소·업체는 캐시가 안 된다 등)은 sure를 high로 하지 마. 캐시 기록에 그 연결로 캐시된 적(캐시 % > 0)이 있으면 '그 연결은 캐시가 안 된다'고 말하지 마.",
    "- 기억·인물 위키 기록이 안 되는 문제는 '최근 실패 기록'과 '최근 동작 기록'의 fail에 적힌 이유를 먼저 근거로 삼아. 요청 기록의 '기타'나 'Cellar 저장' 실패를 보조 모델 실패라고 하지 마.",   // 신고 #333
    "- 장소·물건·단체·소문이 기록되지 않는다는 문제: Dusk는 인물만이 아니라 이것들도 기록할 수 있어. '장소·물건·소문 기억하기'(inject.world, 처음엔 꺼짐)를 켜면 다음 답변부터 모여서 인물위키의 장소·물건·단체·소문 칸에 보여. 꺼져 있으면 그게 원인이니 켜기를 제안해. '위키는 인물만 된다'고 말하지 마. 켜져 있는데도 비면 '최근 실패 기록'을 봐.",   // 신고 #364
    "- PDF: Dusk의 'Gemini 3 PDF 모드'는 리스가 직접 보내는 채팅에만 쓰여. 프로바이더 플러그인(유미 등)으로 보내는 채팅은 그 플러그인의 PDF 설정을 따르는데, 그 설정이 켜졌는지는 이 요약에 없어. 꺼져 있다고 말하거나 켜라고 하지 말고, '프로바이더에서 이미 켰다면 그대로 두면 된다'고만 알려 줘.",   // 신고 #332
    '답은 JSON 하나만: {"summary":"한두 문장","causes":[{"text":"원인","sure":"high|mid|low"}],"actions":[{...,"why":"..."}],"manual":["사용자가 직접 할 일"],"report":false}',
  ].join("\n");
  const user = [`[무엇을 볼지] ${FOCUS[focus] ?? FOCUS.general}`, question ? `[사용자 질문]\n${cut(question, 1500)}` : "", context ? `[이번 일의 자세한 정보]\n${String(context).slice(0, 6000)}` : "", `[리스·Dusk 상태 요약]\n${snapshot}`].filter(Boolean).join("\n\n");
  return [{ role: "system", content: sys }, { role: "user", content: user }];
}

// ── 답 읽기 · 동작 검증 ──
export function parseDoctor(raw, refs = {}) {
  const s = dropReasoningKeep(raw);
  let j = null;
  const tryJ = (t) => { try { return JSON.parse(t); } catch { return null; } };
  j = tryJ(s) ?? tryJ(s.replace(/^```(?:json)?\s*|\s*```$/g, "")) ?? (() => { const a = s.indexOf("{"), b = s.lastIndexOf("}"); return a >= 0 && b > a ? tryJ(s.slice(a, b + 1)) : null; })();
  if (!j || typeof j !== "object") return { summary: cut(s, 600) || "루네가 정리된 답을 주지 못했어요.", causes: [], actions: [], dropped: [], manual: [], report: false, raw: s };
  const actions = [], dropped = [];
  for (const a of Array.isArray(j.actions) ? j.actions.slice(0, 8) : []) { const v = checkAction(a, refs); if (v.ok) actions.push({ ...v.action, why: cut(a?.why, 200) }); else dropped.push({ action: a, why: v.why }); }
  return {
    summary: cut(j.summary, 600),
    causes: (Array.isArray(j.causes) ? j.causes : []).slice(0, 6).map((c) => ({ text: cut(typeof c === "string" ? c : c?.text, 300), sure: ["high", "mid", "low"].includes(c?.sure) ? c.sure : "mid" })).filter((c) => c.text),
    actions: actions.slice(0, 5), dropped,
    manual: (Array.isArray(j.manual) ? j.manual : []).slice(0, 6).map((m) => cut(m, 300)).filter(Boolean),
    report: j.report === true,
  };
}
export function checkAction(a, refs = {}) {
  if (!a || typeof a !== "object") return { ok: false, why: "모양이 아님" };
  if (a.type === "dusk") { const d = DUSK_SETTINGS[a.path]; if (!d) return { ok: false, why: `고칠 수 없는 설정(${a.path})` }; if (!d.check(a.value)) return { ok: false, why: `값이 맞지 않음(${JSON.stringify(a.value)})` }; return { ok: true, action: { type: "dusk", path: a.path, value: a.value } }; }
  if (a.type === "risu") { const d = RISU_SETTINGS[a.key]; const v = Number(a.value); if (!d || !d.check(v)) return { ok: false, why: "고칠 수 없는 리스 수치" }; return { ok: true, action: { type: "risu", key: a.key, value: v } }; }
  const r = refs[a.id];
  if (a.type === "lore") { if (r?.kind !== "lore") return { ok: false, why: `없는 로어북 번호(${a.id})` };
    if (a.op === "on" || a.op === "off") return { ok: true, action: { type: "lore", id: a.id, op: a.op } };
    if (a.op === "set" && LORE_FIELDS[a.field]?.(a.value)) return { ok: true, action: { type: "lore", id: a.id, op: "set", field: a.field, value: a.value } };
    return { ok: false, why: "로어북 동작이 맞지 않음" }; }
  if (a.type === "regex") { if (r?.kind !== "regex" || !["on", "off"].includes(a.op)) return { ok: false, why: `없는 정규식 번호(${a.id})` }; return { ok: true, action: { type: "regex", id: a.id, op: a.op } }; }
  if (a.type === "module" && r?.kind === "module" && a.op === "off" && Array.isArray(r.on)) {   // 12-15 신고 #202: 바인딩으로도 켜진 모듈을 '전체'만 끄면 그대로 켜져 있다
    const left = r.on.filter((x) => x !== a.scope), NAME = { global: "전체", character: "캐릭터 연결", chat: "채팅 연결" };
    if (!r.on.includes(a.scope)) return { ok: false, why: `그 범위(${NAME[a.scope] ?? a.scope})에서는 켜져 있지 않은 모듈` };
    if (left.length) return { ok: false, why: `${left.map((x) => NAME[x]).join("·")}에서도 켜져 있어 이 범위만 꺼서는 꺼지지 않음` };
  }
  if (a.type === "module") { if (r?.kind !== "module" || !["on", "off"].includes(a.op) || !["global", "character", "chat"].includes(a.scope)) return { ok: false, why: `없는 모듈 번호(${a.id})` }; return { ok: true, action: { type: "module", id: a.id, op: a.op, scope: a.scope } }; }
  return { ok: false, why: `모르는 동작(${a.type})` };
}
// 사람이 읽는 동작 설명
export function describeAction(a, refs = {}, labels = {}) {
  const name = labels[a.id] ?? a.id;
  if (a.type === "dusk") return `Dusk 설정 '${DUSK_SETTINGS[a.path]?.label ?? a.path}'을(를) ${JSON.stringify(a.value)}(으)로`;
  if (a.type === "risu") return `리스 '${RISU_SETTINGS[a.key]?.label ?? a.key}'을(를) ${a.value}(으)로`;
  if (a.type === "lore") return a.op === "set" ? `로어북 ${name}의 ${a.field}을(를) ${JSON.stringify(a.value)}(으)로` : `로어북 ${name} ${a.op === "off" ? "끄기" : "켜기"}`;
  if (a.type === "regex") return `정규식 ${name} ${a.op === "off" ? "끄기" : "켜기"}`;
  if (a.type === "module") return `모듈 ${name} ${a.op === "off" ? "끄기" : "켜기"}(${{ global: "전체", character: "이 캐릭터", chat: "이 채팅" }[a.scope]})`;
  return JSON.stringify(a);
}

// ── 리스 데이터에 동작 적용(순수: 새 객체를 돌려줌) ──
// 로어북 끄기: RisuBard는 enabled:false를 보고, 원본 리스는 이 칸이 없을 수 있어 키·항상 켜짐을 비우고 원래 값을 extentions.dusk_off에 적어 둔다(켜면 되돌림)
export function loreToggle(e, on) {
  const x = { ...e, extentions: { ...(e?.extentions ?? {}) } };
  if (!on) { if (x.extentions.dusk_off) return x; x.extentions.dusk_off = { key: x.key ?? "", secondkey: x.secondkey ?? "", alwaysActive: !!x.alwaysActive, mode: x.mode ?? "normal", enabled: x.enabled }; x.enabled = false; x.key = ""; x.secondkey = ""; x.alwaysActive = false; if (x.mode === "constant") x.mode = "normal"; return x; }
  const o = x.extentions.dusk_off; if (!o) { x.enabled = true; return x; }
  x.key = o.key; x.secondkey = o.secondkey; x.alwaysActive = o.alwaysActive; x.mode = o.mode; if (o.enabled === undefined) delete x.enabled; else x.enabled = o.enabled; delete x.extentions.dusk_off; if (!Object.keys(x.extentions).length) delete x.extentions; return x;
}
// 정규식 끄기: 켜짐 칸이 없어 종류(type)를 쓰지 않는 값으로 바꿔 둔다(원래 종류는 앞에 붙은 표시 뒤에 남김)
export const REGEX_OFF = "dusk_off:";
export function regexToggle(s, on) { const t = String(s?.type ?? ""); if (!on) return t.startsWith(REGEX_OFF) ? { ...s } : { ...s, type: REGEX_OFF + t }; return t.startsWith(REGEX_OFF) ? { ...s, type: t.slice(REGEX_OFF.length) } : { ...s }; }
export function loreApply(e, a) { if (a.op === "on" || a.op === "off") return loreToggle(e, a.op === "on"); return { ...e, [a.field]: a.value }; }
