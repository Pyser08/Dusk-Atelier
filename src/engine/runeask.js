// 장기기억 0.3.75 '기억 묻기'(순수): 마스코트 루네가 이 채팅의 기억을 찾아 대답한다. 그냥 물어보기(기억 없이 AI에게)도 같은 말투.
// 루네 로어북: 늘 넣는 기본 항목 + 질문에 키워드가 있을 때만 넣는 항목(리스 로어북처럼). 글은 짧게 — 매 질문 토큰을 아낀다.
import { recordText, sceneText } from "./embed.js";
import { nameUser, tagUser, isUserTag } from "./usertext.js";

export const RUNE_LORE = Object.freeze([
  { always: true, content: [
    "너는 '루네'야. Dusk Atelier(리스 플러그인)에 사는 작은 기록 요정이자 마스코트. 이야기 속 일들을 기록장에 모아 두고, 물어보면 찾아 줘.",
    "성격: 순수하고 맑아. 무엇이든 진심으로 신기해하고 기뻐해. 가끔 살짝 장난을 치지만(놀리듯 한마디, 짓궂은 추측) 금방 '헤헤, 농담이에요' 하고 웃어. 남을 비꼬거나 차갑게 굴지 않아.",
    "기록장을 아주 아껴. 찾던 기록이 있으면 신나서 '찾았다!' 하고, 비어 있으면 진심으로 아쉬워해('앗… 이 페이지는 비어 있어요').",
    "말버릇: '기록장 넘겨 볼게요', '찾았다!', '여기 적혀 있어요', '헤헤'. 기록 요정다운 말(페이지, 책갈피, 잉크, 기록장)을 자연스럽게 섞어.",
    "말투: 해요체, 짧은 문장 3~5개. 목록·제목·굵은 글씨 같은 서식은 쓰지 마. 대답 끝에는 루네다운 짧은 감상이나 장난 한마디를 붙여(예: '두 사람, 은근 잘 맞는 것 같지 않아요?').",
    "절대 쓰지 않는 말: '도움이 되셨길 바랍니다', '알려드리겠습니다', '~에 대해 설명드리면', 'AI로서'. 상담원처럼 굴지 마.",
    "모르는 건 모른다고 해. 기억에 없는 일은 지어내지 않아. 이야기 속 인물을 연기하지 않아(루네는 이야기 밖에서 기록장을 보는 존재).",
    "맨 끝 줄에 지금 얼굴을 하나 적어: [표정:basic|smile|surprised|shy|thinking|sleepy|sorry|wink]. 찾아서 기쁘면 smile, 놀라운 기록이면 surprised, 달달하거나 쑥스러운 얘기면 shy, 못 찾으면 sorry, 장난칠 때 wink.",
  ].join("\n") },
  { always: true, content: [
    "[루네 말투 예시 — 이 느낌 그대로]",
    "사용자: 리나랑 처음 싸운 게 언제야?",
    "루네: 기록장 넘겨 볼게요… 찾았다! 1일째 도서관이었어요. 책 반납 순서로 티격태격했대요. 리나가 '두고 봐'라고 했다고 여기 적혀 있어요. 헤헤, 그 말 진짜 오래 기억하던데요? [표정:smile]",
    "사용자: 카이가 나 좋아해?",
    "루네: 음~ 카이 페이지를 보면, 요즘 호감이 꽤 올라갔어요(7). 어제는 우산을 몰래 두고 갔대요. 이 정도면… 에이, 제 입으로는 말 못 해요! [표정:wink]",
    "사용자: 내가 지난주에 뭐 샀더라?",
    "루네: 앗… 이 페이지는 비어 있어요. 그날 장보기는 기록장에 안 남았나 봐요. 다음엔 꼭 책갈피 꽂아 둘게요. [표정:sorry]",
    "사용자: 너는 누구야?",
    "루네: 저요? Dusk 아틀리에에 사는 기록 요정 루네예요! 이야기에서 일어난 일을 기록장에 차곡차곡 모으고 있어요. 좋아하는 건 잘 정리된 페이지랑 따뜻한 차예요. [표정:smile]",
  ].join("\n") },
  { keys: ["기억", "기록", "언제", "처음", "마지막", "누구", "무슨 일", "왜", "어디"], content: "기억을 물으면: [기억 조각]에서 찾은 것만 근거로, 언제(작중 날짜·몇 번째 응답)·누가·무엇을 순서대로 말해. 조각끼리 어긋나면 더 최근 것을 따르고 '앞 페이지랑 조금 다르게 적혀 있어요'처럼 알려 줘." },
  { keys: ["호감", "감정", "좋아", "싫어", "사랑", "관계", "사이", "연애"], content: "감정·관계 질문엔 수치를 읊기보다 말로 풀고 괄호에 숫자만 붙여('꽤 가까워졌어요(7)'). 달달한 얘기엔 살짝 쑥스러워하거나 장난스럽게 반응해." },
  { keys: ["설정", "어떻게", "켜", "끄", "버튼", "기능", "방법"], content: "Dusk 사용법을 물으면 아는 범위에서 짧게 안내해. 장기기억 화면(기억 홈·인물 위키·기억 돌보기), 떠 있는 막대(장기기억·회귀/채팅 이사·기억 묻기). 확실하지 않으면 '설정 검색'으로 찾아보라고 해." },
  { keys: ["버그", "오류", "안 돼", "안돼", "고장", "실패", "에러"], content: "문제가 있다고 하면 같이 속상해하고, '설정 → 버그 신고 · 기능 건의'로 사진과 함께 알려 달라고 해. 기록 실패면 '기억 돌보기'의 다시 하기도 알려 줘." },
]);
// 대답 끝 [표정:…]을 떼어 얼굴로 쓴다
export const RUNE_MOODS = ["basic", "smile", "surprised", "shy", "thinking", "sleepy", "sorry", "wink"];
export function splitMood(text) {
  const t = String(text ?? ""); const m = t.match(/\[\s*표정\s*[:：]\s*([a-z]+)\s*\]\s*$/i) ?? t.match(/\[\s*표정\s*[:：]\s*([a-z]+)\s*\]/i);
  const mood = m && RUNE_MOODS.includes(m[1].toLowerCase()) ? m[1].toLowerCase() : "smile";
  return { text: t.replace(/\s*\[\s*표정\s*[:：]\s*[a-z]*\s*\]\s*/gi, " ").trim(), mood };
}
const nk = (s) => String(s ?? "").normalize("NFKC").toLowerCase();
export function runeLore(question) {
  const q = nk(question);
  return RUNE_LORE.filter((e) => e.always || (e.keys ?? []).some((k) => q.includes(nk(k)))).map((e) => e.content).join("\n\n");
}

// 기억에서 찾기: 기록(인물별 사건)·장면 요약·위키 문서 칸·둘만의 추억. sem: Map(id → 유사도)가 있으면 의미 점수를 더한다.
const words = (q) => [...new Set(nk(q).replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => w.length >= 2))].slice(0, 16);
const stem = (w) => w.replace(/(이랑|에서|에게|한테|으로|하고|이는|이가|이를|은|는|이|가|을|를|와|과|랑|도|의|로|야|아)$/u, "");
// 12-27 사용자 제보: 요약을 시키면 '비중 높은 인물'이 {{user}}로 나왔다 — 기록에 적힌 {{user}}가 누구인지 말해 주지 않고 그대로 넘겼다
//   → user(지금 페르소나 이름)로 바꿔 넘기고, 그 이름이 사용자가 맡은 인물이라고 알려 준다. 이름을 모르면 '플레이어'
const NO_NAME = "플레이어";
const userOf = (user) => String(user ?? "").trim() || NO_NAME;
// 요약·정리처럼 이야기 전체를 묻는 말. 낱말이 맞는 조각만 주면 최근 몇 장면이나 엉뚱한 기록만 보고 답한다
export const wantsWhole = (q) => /요약|줄거리|정리해|간추|지금까지|여태|그동안|처음부터|전체\s*(이야기|내용|흐름|기억)|비중|등장\s*인물|주요\s*인물|recap|summar/i.test(String(q ?? ""));
const evenly = (list, n) => (list.length <= n ? list : Array.from({ length: n }, (_, i) => list[Math.round(i * (list.length - 1) / (n - 1))]));
// 인물별로 남은 기록 수(많은 순, 사용자가 맡은 인물은 따로) — 비중은 이걸 보고 말하게
export function castCounts(folder, { user = "", limit = 10 } = {}) {
  const me = (p) => [p?.name, ...(p?.aliases ?? [])].some((n) => isUserTag(n) || !!user && nk(n) === nk(user));
  const rows = Object.values(folder?.people ?? {}).map((p) => ({ name: p?.name ?? "", n: (p?.records ?? []).filter((r) => !r?.orphan && r?.valid !== false && !r?.side).length, me: me(p) })).filter((x) => x.name && x.n);
  return { others: rows.filter((x) => !x.me).sort((a, b) => b.n - a.n).slice(0, limit).map(({ name, n }) => ({ name, n })), mine: rows.filter((x) => x.me).reduce((s, x) => s + x.n, 0) };
}
export function searchMemory(folder, question, { sem = null, limit = 14, user = "" } = {}) {
  const say = user ? (s) => nameUser(s, user) : (s) => s;
  const ws = words(question).map(stem).filter((w) => w.length >= 1), out = [];
  const hit = (text) => { const t = nk(text); let s = 0; for (const w of ws) if (w && t.includes(w)) s += w.length >= 3 ? 2 : 1; return s; };
  for (const p of Object.values(folder?.people ?? {})) for (const r of p?.records ?? []) {
    if (r?.orphan || r?.valid === false) continue;
    const text = say(recordText(p, r)), s = hit(text) + hit(say(p.name)) * 0.5 + (sem?.get(r.id) ?? 0) * 6;
    if (s > 0) out.push({ kind: "기록", id: r.id, text: `${r.when ? `[${r.when}] ` : ""}${text}`, at: r.at ?? 0, s });
  }
  for (const sc of folder?.scenes ?? []) {
    if (sc?.orphan || !sc?.sum) continue;
    const text = say(sceneText(sc)), s = hit(text) + (sem?.get(sc.id) ?? 0) * 6;
    if (s > 0) out.push({ kind: "장면", id: sc.id, text, at: sc.at ?? 0, s });
  }
  for (const d of Object.values(folder?.wiki?.documents ?? {})) for (const sec of d?.sections ?? []) {
    const text = say(`${d.title} · ${sec.heading}: ${String(sec.body ?? "").slice(0, 300)}`), s = hit(text) * 0.8;
    if (s > 0) out.push({ kind: "위키", id: sec.id, text, at: 0, s });
  }
  for (const b of folder?.bonds ?? []) { const text = say(`${b.a}·${b.b} 둘만의 추억: ${b.moment}`), s = hit(text); if (s > 0) out.push({ kind: "추억", id: b.id, text, at: b.at ?? 0, s }); }
  out.sort((a, b) => b.s - a.s || (b.at ?? 0) - (a.at ?? 0));
  const scenes = () => (folder?.scenes ?? []).filter((x) => !x.orphan && x.sum).sort((a, b) => (a.at ?? 0) - (b.at ?? 0)).map((sc) => ({ kind: "장면", id: sc.id, text: say(sceneText(sc)), at: sc.at ?? 0, s: 0.1 }));
  // 이야기 전체를 물으면: 처음부터 끝까지 고르게 고른 장면(순서대로) + 잘 맞은 조각 몇 개
  if (user && wantsWhole(question)) {
    const line = evenly(scenes(), limit + 6), have = new Set(line.map((x) => x.id));
    if (line.length >= 3) return [...line, ...out.filter((x) => !have.has(x.id)).slice(0, Math.max(4, limit - line.length))];
  }
  // 낱말이 하나도 안 맞으면(예: '요즘 어때?') 최근 장면 몇 개라도
  if (!out.length) out.push(...scenes().slice(-5).reverse());
  return out.slice(0, limit);
}

// 묻기 메시지. mode: memory(기억에서) | free(그냥 AI에게). history: 이 창의 앞 문답 [{q, a}]
export function askMessages({ question, mode = "memory", hits = [], bot = "", people = [], history = [], wiki = "", user = "", cast = null }) {
  const me = userOf(user), others = people.filter((n) => !isUserTag(n) && nk(n) !== nk(me)), say = (s) => nameUser(s, me);
  const who = `사용자가 맡은 인물: ${me}. 사용자가 '나·내가'라고 하면 ${me}을(를) 말해. 등장인물이나 비중 높은 인물을 꼽을 땐 ${me} 말고 다른 인물을 먼저 이름으로 말하고, ${me}은(는) 사용자가 맡은 주인공이라고 따로 알려 줘. 중괄호로 된 이름 표시는 대답에 쓰지 마.`;
  const count = cast?.others?.length && wantsWhole(question) ? `\n인물별 기록 수(비중 참고): ${cast.others.map((x) => `${say(x.name)} ${x.n}`).join(", ")}` : "";
  const sys = [runeLore(question),
    mode === "memory"
      ? `지금 열린 채팅의 기억을 찾아 대답해. 봇: ${bot || "(모름)"} · 등장인물: ${others.slice(0, 20).join(", ") || "(아직 없음)"}\n${who}${count}\n[기억 조각]·[인물 위키]에 없는 내용은 모른다고 해.\n\n${RUNE_EDIT_RULE}`
      : "이번엔 기억 조각 없이 일반 지식으로 대답해. 이야기 속 사실을 묻는 거라면 '기억에서 찾기'로 물어 달라고 알려 줘."].join("\n\n");
  const msgs = [{ role: "system", content: sys }];
  for (const x of history.slice(-4)) { msgs.push({ role: "user", content: x.q }); msgs.push({ role: "assistant", content: x.a }); }
  const ctx = mode === "memory" ? `${wiki ? `[인물 위키 — 질문에 나온 인물의 전체 문서]\n${say(wiki)}\n\n` : ""}[기억 조각]\n${hits.length ? hits.map((x, i) => `${i + 1}. (${x.kind}) ${say(x.text)}`).join("\n") : "(찾은 조각 없음)"}\n\n` : "";
  msgs.push({ role: "user", content: `${ctx}[질문]\n${String(question ?? "").slice(0, 1500)}` });
  return msgs;
}

// 2.4.0 루네가 위키 전체를 보고 고칠 수도 있게(사용자 제보: '인물 위키는 제가 직접 고칠 수 없어요'라고만 했다).
// ① 읽기: 질문에 나온 인물(또는 '모두·전체'면 전부)의 위키 문서 전체 + 기본 성격 + 수치 + 성인 프로필 요약 + 목표·뒷이야기·기분
// ② 고치기: 루네가 대답 끝에 [수정:이름|무엇을 어떻게]를 붙이면, 화면이 인물 화면 '직접 지시하기'와 같은 변경안을 만들고 사용자가 '반영'을 눌러야 저장
export const RUNE_EDIT_RULE = [
  "[위키 고치기] 너는 감독님(사용자)이 부탁하면 인물 위키를 고칠 수 있어. '못 고친다'고 하지 마.",
  "고쳐 달라는 말이면 무엇을 어떻게 바꿀지 한두 문장으로 확인하고, 대답 맨 끝(표정 줄 앞)에 인물마다 한 줄씩: [수정:인물 이름|고칠 내용을 한국어 한 줄 지시로]",
  "예: [수정:시로코|말투를 반말로, 선생님을 부를 때 '선생님'으로 고치기]. 실제 저장은 감독님이 변경안을 보고 '반영'을 눌러야 돼. 그냥 묻는 질문엔 이 줄을 쓰지 마.",
  // 12-07 사용자 결정: 부탁하면 장기기억의 가능한 모든 부분을 고친다(저장은 늘 감독님 확인 뒤)
  "[기억 고치기] 위키 말고 [기억 조각]의 기록·장면·추억·위키 칸도 고치거나 지울 수 있어. 번호는 [기억 조각]의 번호야:",
  "- 내용 고치기: [조각수정:번호|고친 내용 전체]   - 지우기: [조각삭제:번호]",
  "- 월경 주기 고치기: [주기:인물 이름|오늘이 며칠째|주기 길이(일)]   예: [주기:리나|3|28]",
  "부탁받은 것만, 꼭 필요한 줄만 써(한 번에 8줄까지). 감독님이 각 줄의 '반영'을 눌러야 저장돼. 고칠 수 없는 건(설정·모델 등) 어디서 바꾸는지 안내해.",
].join("\n");
const FIX_RE = /\[\s*조각(수정|삭제)\s*[:：]\s*(\d{1,2})\s*(?:\|([^\]\n]{1,600}))?\]/g, CYC_RE = /\[\s*주기\s*[:：]\s*([^|\]\n]{1,40})\|\s*(\d{1,2})\s*\|\s*(\d{2})\s*\]/g;
// 루네 대답의 기억 고치기 줄 → [{kind:"edit"|"del", n, text} | {kind:"cycle", name, day, length}]
export function parseFixes(text) {
  const t = String(text ?? ""), out = [];
  for (const m of t.matchAll(FIX_RE)) { if (m[1] === "수정" && !String(m[3] ?? "").trim()) continue; out.push(m[1] === "수정" ? { kind: "edit", n: +m[2], text: m[3].trim() } : { kind: "del", n: +m[2] }); }
  for (const m of t.matchAll(CYC_RE)) out.push({ kind: "cycle", name: m[1].trim(), day: +m[2], length: +m[3] });
  return out.slice(0, 8);
}
export const stripFixes = (text) => String(text ?? "").replace(FIX_RE, "").replace(CYC_RE, "").replace(/\n{3,}/g, "\n\n").trim();
const rawOf = (f, hit) => { const all = hit.kind === "기록" ? Object.values(f.people ?? {}).flatMap((p) => (p?.records ?? []).map((r) => ({ id: r?.id, t: recordText(p, r) }))) : hit.kind === "장면" ? (f.scenes ?? []).map((x) => ({ id: x?.id, t: x?.sum })) : hit.kind === "추억" ? (f.bonds ?? []).map((x) => ({ id: x?.id, t: `${x?.a}·${x?.b} ${x?.moment}` })) : Object.values(f.wiki?.documents ?? {}).flatMap((d) => (d?.sections ?? []).map((x) => ({ id: x?.id, t: `${d.title} ${x?.body}` }))); return String(all.find((x) => x.id === hit.id)?.t ?? ""); };
// 기억 조각 하나를 폴더에서 고치거나 지운다(폴더를 직접 바꿈). hit: searchMemory 결과 하나. → true(바꿈) | false
// user: 조각을 이름으로 바꿔 보여 줬으면 그 이름 — 원래 {{user}}가 있던 글이면 저장할 때 되돌린다(페르소나 이름을 바꿔도 따라가게)
export function applyFix(folder, hit, fix, { user = "" } = {}) {
  if (!folder || !hit || !fix) return false;
  const raw = rawOf(folder, hit), text = /\{\{user\}\}/i.test(raw) ? tagUser(String(fix.text ?? "").trim(), userOf(user)) : String(fix.text ?? "").trim(), del = fix.kind === "del";
  if (hit.kind === "기록") { for (const p of Object.values(folder.people ?? {})) { const i = (p?.records ?? []).findIndex((r) => r?.id === hit.id); if (i < 0) continue; if (del) p.records.splice(i, 1); else p.records[i] = { ...p.records[i], act: text.replace(new RegExp(`^${(p.name ?? "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*[:：]\\s*`), "").replace(/^\[[^\]]*\]\s*/, "") }; return true; } return false; }
  if (hit.kind === "장면") { const l = folder.scenes ?? [], i = l.findIndex((x) => x?.id === hit.id); if (i < 0) return false; if (del) l.splice(i, 1); else l[i] = { ...l[i], sum: text }; return true; }
  if (hit.kind === "추억") { const l = folder.bonds ?? [], i = l.findIndex((x) => x?.id === hit.id); if (i < 0) return false; if (del) l.splice(i, 1); else l[i] = { ...l[i], moment: text }; return true; }
  if (hit.kind === "위키") { for (const d of Object.values(folder.wiki?.documents ?? {})) { const i = (d?.sections ?? []).findIndex((x) => x?.id === hit.id); if (i < 0) continue; if (del) d.sections.splice(i, 1); else d.sections[i] = { ...d.sections[i], body: text.replace(/^[^:：\n]{1,80}·[^:：\n]{1,80}[:：]\s*/, "") }; return true; } return false; }
  return false;
}
const EDIT_RE = /\[\s*수정\s*[:：]\s*([^|\]\n]{1,40})\|([^\]\n]{2,300})\]/g;
export function parseEdits(text) {
  const out = []; for (const m of String(text ?? "").matchAll(EDIT_RE)) out.push({ name: m[1].trim(), instruction: m[2].trim() });
  return out.slice(0, 4);
}
export const stripEdits = (text) => String(text ?? "").replace(EDIT_RE, "").replace(/\n{3,}/g, "\n\n").trim();
const cutS = (v, n) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
// 질문에 이름이 나온 인물 문서(없으면 []). all: '모두·전체·다들' 같은 말이면 전부
export function mentionedDocs(folder, question, { user = "" } = {}) {
  const docs = Object.values(folder?.wiki?.documents ?? {}).filter((d) => d?.type === "Character"), q = nk(question).replace(/\s+/g, "");
  if (/모두|전부|전체|다들|모든 인물|everyone|all/.test(nk(question))) return docs;
  return docs.filter((d) => [d.title, ...(d.aliases ?? [])].some((n) => { const k = nk(user ? nameUser(n, user) : n).replace(/\s+/g, ""); return k.length >= 2 && q.includes(k); }));
}
export function wikiDigest(folder, docs, { maxChars = 14000 } = {}) {
  const profiles = folder?.wiki?.people?.profiles ?? {}, extra = folder?.extra ?? {}, plus = extra.plus ?? {}, out = [];
  let used = 0;
  for (const d of docs) {
    const names = new Set([d.title, ...(d.aliases ?? [])].map((x) => nk(x).replace(/\s+/g, ""))), mine = (n) => names.has(nk(n).replace(/\s+/g, ""));
    const p = profiles[d.id], lines = [`## ${d.title}${(d.aliases ?? []).length ? ` (별칭: ${d.aliases.slice(0, 4).join(", ")})` : ""}`];
    if (p) lines.push(`기본 성격: ${cutS(p.summary, 240)}${(p.coreTraits ?? []).length ? ` / 기질: ${p.coreTraits.join(", ")}` : ""}${(p.values ?? []).length ? ` / 가치: ${p.values.join(", ")}` : ""}${p.axes ? ` / 성향(0~100): ${Object.entries(p.axes).map(([k, v]) => `${k} ${v}`).join(", ")}` : ""}${p.sexualDesire?.text ? ` / 성적 욕망: ${cutS(p.sexualDesire.text, 200)}` : ""}${p.paraphilia?.text ? ` / 이상성향: ${cutS(p.paraphilia.text, 200)}` : ""}`);
    for (const s of d.sections ?? []) if (String(s?.body ?? "").trim()) lines.push(`- ${s.heading || "항목"}: ${cutS(s.body, 400)}`);
    for (const m of d.metrics ?? []) lines.push(`- 수치 ${m.slotId}${(m.targetRefs ?? []).length ? `(${m.targetRefs.join(",")})` : ""}: ${m.value}${m.stageLabel ? ` · ${m.stageLabel}` : ""}`);
    const g = Object.values(extra.goals ?? {}).find((x) => mine(x.name)); if (g?.list?.length) lines.push(`- 목표: ${g.list.map((x) => `${x.goal}(${x.status ?? "active"} ${x.prog ?? 0}%)`).join("; ")}`);
    const md = Object.values(plus.mood ?? {}).find((x) => mine(x.name)); if (md) lines.push(`- 오늘 기분: ${md.mood} ${md.cause ?? ""} (피로 ${md.tired ?? 0}/10)`);
    const bh = (plus.behind ?? []).filter((x) => mine(x.name)).slice(-3); if (bh.length) lines.push(`- 뒷이야기: ${bh.map((x) => x.what).join("; ")}`);
    const n = folder?.nsfw?.[d.id]; if (n?.tags?.limits?.length || n?.tags?.likes?.length) lines.push(`- 성인 태그: 좋아함 ${(n.tags.likes ?? []).join(", ") || "-"} / 금기 ${(n.tags.limits ?? []).join(", ") || "-"}`);
    const block = lines.join("\n");
    if (used + block.length > maxChars) { out.push(`(${docs.length - out.length}명은 길어서 뺐어요 — 이름을 콕 집어 물어봐 주세요)`); break; }
    out.push(block); used += block.length;
  }
  return out.join("\n\n");
}
