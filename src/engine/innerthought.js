// 인물 속마음 보기 애드온(innerthought) 순수 함수. 메인 모델이 본문과 함께 <dusk-thought> 태그로 속마음을 쓰고,
// 화면(display)에서 반투명 생각 풍선 + 그 감정의 이미지로 바꾼다. 저장된 채팅 글은 태그 그대로(원본이 기준 — 리롤해도 안전).
export const TAG = "dusk-thought";
export const HINT_MARK = "[Dusk 속마음]";
export const DEFAULTS = Object.freeze({ on: false, min: 0, max: 1, image: true, lock: false });
export const GENERIC_EMOS = Object.freeze(["기쁨", "슬픔", "화남", "놀람", "부끄러움", "불안", "평온", "설렘", "당황", "질투"]);

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// 12-12: 리스는 이 화면 훅 뒤에 봇 정규식을 돌린다 → 속성에 따옴표·괄호·빈칸·이름이 그대로 있으면 따옴표·이름 꾸미기 정규식이 풍선을 깨뜨린다.
// 그래서 속성 값은 따옴표 없이, 글자·숫자와 몇 기호만 남기고 모두 문자 참조(&#32; …)로 쓴다(브라우저가 원래 값으로 읽음).
const at = (v) => [...String(v ?? "")].map((c) => (/[a-z0-9\-:;.,%]/i.test(c) ? c : `&#${c.codePointAt(0)};`)).join("");
const clampInt = (v, lo, hi, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
export function normSettings(raw) {
  const s = { ...DEFAULTS, ...(raw && typeof raw === "object" ? raw : {}) };
  const min = clampInt(s.min, 0, 5, 0), max = Math.max(min, clampInt(s.max, 0, 5, 1));
  return { on: s.on === true, min, max, image: s.image !== false, lock: s.lock === true };
}
export const summary = (s) => (s.on ? `켜짐 · 인물당 ${s.min === s.max ? s.max : `${s.min}~${s.max}`}번${s.lock ? " · 잠김" : ""}` : s.lock ? "꺼짐 · 잠김" : "꺼짐");

// 모델에게 주는 안내(요청 사본에만, 응답마다). emos: 쓸 수 있는 감정 이름(봇 감정 이미지에서 뽑음)
// assets: [{ char, kws:[…], names:[…] }] — 이 봇·켜진 모듈의 실제 이미지(인물별). 있으면 모델이 img=에 그대로 골라 쓴다
export function assetList(idx, { maxPer = 40, maxAll = 2400 } = {}) {
  if (!idx?.chars?.size) return "";
  const lines = []; let len = 0;
  for (const c of idx.chars.values()) {
    const names = [...new Set(c.entries.map((e) => e.name))].slice(0, maxPer);
    if (!names.length) continue;
    const line = `- ${c.name || "(이름 없음)"}: ${names.join(", ")}`;
    if (len + line.length > maxAll) break;
    lines.push(line); len += line.length;
  }
  return lines.join("\n");
}
export function hintText(s, { emos = [], user = "", assets = "" } = {}) {
  if (!s.on || s.max < 1) return "";
  const list = (emos.length ? emos : GENERIC_EMOS).slice(0, 30).join(", ");
  const times = s.min === s.max ? `정확히 ${s.max}번` : s.min > 0 ? `${s.min}~${s.max}번` : `0~${s.max}번(어울릴 때만)`;
  const img = s.image && assets ? ` img="이미지 이름"` : "";
  return `${HINT_MARK} 이번 응답에서 장면에 나온 인물${user ? `(${user} 제외)` : "({{user}} 제외)"}의 속마음을 인물마다 ${times} 넣어요.\n`
    + `그 인물의 행동이나 대사 바로 뒤(같은 줄 끝)에 붙여요: <${TAG} name="인물 이름" emo="감정"${img}>겉으로 말하지 않은 솔직한 생각 1~2문장</${TAG}>\n`
    + `emo는 다음 중 하나: ${list}\n`
    + (img ? `img는 아래 목록에서 그 인물·그 감정에 맞는 이미지 이름을 글자 그대로 골라요(그 인물 이미지가 없으면 img를 빼요):\n${assets}\n` : "")
    + `이 태그 밖 본문은 평소대로 쓰고, 태그 안 글을 본문에 다시 쓰지 않아요.`;
}

// 신고 #18: 모델이 태그를 조금 다르게 써도 읽는다 — 값 안의 <img="…">·'>', 굽은 따옴표, &lt; &gt;, dusk_thought, 빠진 닫는 태그.
// fix: 여는 태그를 다듬고, 안 닫힌 태그는 그 줄 끝(또는 다음 속마음 앞)에서 닫는다. 멀쩡한 글은 그대로.
const ATTRS = `(?:"[^"]*"|'[^']*'|[^>"'])*`;
const RE = new RegExp(`<${TAG}\\b(${ATTRS})>([\\s\\S]*?)<\\/${TAG}\\s*>`, "gi");
const LOOSE = /dusk[-_]thought/i;
function fix(text) {
  let s = String(text ?? "");
  if (!LOOSE.test(s)) return s;
  s = s.replace(/&lt;(\/?\s*dusk[-_]thought\b)([\s\S]{0,400}?)&gt;/gi, (_, a, b) => `<${a}${b.replace(/&quot;/gi, '"').replace(/&#39;/g, "'")}>`)
    .replace(/<\s*(\/?)\s*dusk[-_]thought\b/gi, `<$1${TAG}`);
  // 여는 태그 안의 이미지 태그: img="<img="x">" · <img="x"> → img="x"
  s = s.replace(new RegExp(`(<${TAG}\\b[^<>\\n]*?)(?:\\bimg\\s*=\\s*["'“”]?\\s*)?<img\\s*(?:src\\s*)?=\\s*["'“”]?([^"'“”<>\\n]+)["'“”]?\\s*\\/?>["'“”]?`, "gi"), '$1 img="$2"');
  s = s.replace(new RegExp(`<${TAG}\\b[^<>\\n]*>`, "gi"), (t) => t.replace(/[“”]/g, '"').replace(/[‘’]/g, "'"));
  // 따옴표가 안 맞는 여는 태그(안 닫음·홑겹 섞임·이름 속 '): name·emo·img 칸으로 나눠 다시 쓴다
  s = s.replace(new RegExp(`<${TAG}\\b([^<>\\n]*)>`, "gi"), (t, a, pos, all) => {
    if (new RegExp(`^<${TAG}\\b(?:"[^"\\n]*"|'[^'\\n]*'|[^>"'\\n])*>`, "i").test(all.slice(pos, pos + 400).split(`</${TAG}`)[0])) return t;
    const vals = [...a.matchAll(/(?:^|[\s"'])(name|emo|img)\s*=\s*([\s\S]*?)(?=[\s"'](?:name|emo|img)\s*=|$)/gi)].map((m) => `${m[1]}="${m[2].replace(/"/g, "").trim().replace(/^'+|'+$/g, "").trim()}"`);
    return `<${TAG}${vals.length ? " " + vals.join(" ") : ""}>`;
  });
  // 닫는 태그: '>'가 빠졌거나(줄 끝) 이름을 줄여 </thought>로 닫은 것
  s = s.replace(new RegExp(`<\\/${TAG}(?![\\w-])(?!\\s*>)`, "gi"), `</${TAG}>`);
  s = s.replace(new RegExp(`(<${TAG}\\b(?=[^>\\n]*=)${ATTRS}>(?:(?!<\\/?${TAG}\\b)[^\\n])*?)<\\/(?:thought|dusk)\\s*>`, "gi"), `$1</${TAG}>`);
  const open = new RegExp(`<${TAG}\\b${ATTRS}>`, "gi"), close = new RegExp(`<\\/${TAG}\\s*>`, "i");
  let out = "", i = 0, m;
  while ((m = open.exec(s))) {
    const end = open.lastIndex, rest = s.slice(end), c = close.exec(rest), n = new RegExp(`<${TAG}\\b`, "i").exec(rest);
    out += s.slice(i, end); i = end;
    if (c && (!n || c.index < n.index)) continue;
    const nl = rest.search(/\n|$/), cut = Math.min(nl < 0 ? rest.length : nl, n ? n.index : rest.length);
    if (!/=/.test(m[0])) { out = out.slice(0, -m[0].length); open.lastIndex = i; continue; }   // 이름·감정 없이 안 닫힌 것은 태그 이름을 말한 글(생각 칸 등) → 태그만 뺀다
    // 글 끝까지 안 닫혀도 보여 준다(12-12: 마지막 태그의 닫기를 빠뜨리면 영영 안 보였다. 스트리밍 중엔 접힌 아이콘이 먼저 뜬다). 쓰다 만 닫는 태그는 뺀다
    out += `${rest.slice(0, cut).replace(/<\/?[\w-]*$/, "")}</${TAG}>`; i = end + cut; open.lastIndex = i;
  }
  return out + s.slice(i);
}
const attrOf = (attrs, k) => (new RegExp(`(?:^|\\s)${k}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(attrs) ?? []).slice(1).find((x) => x != null) ?? "";
export function parseThoughts(text) {
  const out = [];
  for (const m of fix(text).matchAll(RE)) {
    const name = attrOf(m[1], "name").trim(), body = m[2].replace(/<[^>]+>/g, "").trim();
    if (name && body) { const t = { name: name.slice(0, 40), emo: attrOf(m[1], "emo").trim().slice(0, 30), text: body.slice(0, 400) }; const img = attrOf(m[1], "img").trim(); if (img) t.img = img.slice(0, 120); out.push(t); }
  }
  return out;
}
// 요청 사본: 지난 응답의 속마음 태그는 빼서 보낸다(토큰 절약·횟수 흉내 방지)
export const stripThoughts = (text) => fix(text).replace(RE, "").replace(/[ \t]+\n/g, "\n");
export const hasThought = (text) => typeof text === "string" && LOOSE.test(text);

// 감정 이미지 고르기. emotions = 봇 감정 이미지 이름, assets = 추가 에셋 이름
const nz = (s) => String(s ?? "").normalize("NFKC").toLowerCase().replace(/[\s_\-.()\[\]]+/g, "");
const SYN = [["기쁨", "happy", "joy", "smile", "웃음", "행복"], ["슬픔", "sad", "cry", "울음"], ["화남", "angry", "anger", "mad", "분노"], ["놀람", "surprise", "surprised", "shock"],
  ["부끄러움", "shy", "blush", "embarrassed", "수줍"], ["불안", "anxious", "worry", "nervous", "걱정"], ["평온", "calm", "neutral", "normal", "default", "기본"], ["설렘", "excited", "love", "heart", "두근"],
  ["당황", "confused", "panic", "flustered"], ["질투", "jealous", "pout", "삐짐"]];
const isEmo = (w) => { const k = nz(w); return !!k && SYN.some((g) => g.some((x) => nz(x) === k)); };
const TOK = /[\s_\-.]+/;
// 신고 #25: 해시·UUID 조각(764ac8fb, f2b6)·번호는 감정 낱말이 아니다
const junk = (t) => /^\d+$/.test(t) || (/^[0-9a-f]{4,}$/i.test(t) && /\d/.test(t));
// 신고 #41: UUID처럼 해시 조각이 섞인 이름이면 숫자 없는 조각(bfab, bada)도 해시다
const hexy = (t) => /^[0-9a-f]{4,}$/i.test(t);
const words = (s) => { const t = String(s ?? "").split(TOK).filter(Boolean), hashy = t.some((x) => hexy(x) && /\d/.test(x)); return t.filter((x) => !junk(x) && !(hashy && hexy(x))); };
const synOf = (e) => { const k = nz(e); return SYN.find((g) => g.some((w) => nz(w) === k)) ?? [e]; };
export function pickImage({ emotions = [], assets = [] } = {}, name, emo, { botName = "" } = {}) {
  const words = synOf(emo).map(nz).filter(Boolean), who = nz(name), bot = nz(botName);
  const score = (n) => {
    const k = nz(n); let sc = 0;
    if (words.some((w) => k.includes(w))) sc += 4; else return -1;
    if (who && k.includes(who)) sc += 3;
    else if (who && who === bot) sc += 1;   // 봇 본인 감정 이미지는 이름 없이 감정만 있는 경우가 많다
    else if (/[a-z가-힣]/.test(k.replace(new RegExp(words.join("|"), "g"), ""))) sc -= 2;   // 다른 인물 이름이 붙은 이미지
    return sc;
  };
  let best = null;
  for (const [kind, list] of [["emotion", emotions], ["asset", assets]]) for (const n of list) { const sc = score(n); if (sc > 0 && (!best || sc > best.sc)) best = { kind, name: n, sc }; }
  return best ? { kind: best.kind, name: best.name } : null;
}
// 봇이 이미지를 내보내는 방식대로 태그를 만든다(최근 응답에서 본 방식). 감정 이미지는 {{emotion::}}
export function detectStyle(texts = []) {
  const all = texts.join("\n");
  if (/<img\s*=\s*["']?[^>]+>/i.test(all)) return "imgeq";
  if (/\{\{asset::/i.test(all)) return "asset";
  if (/\{\{image::/i.test(all)) return "image";
  if (/\{\{img::/i.test(all)) return "img";
  return "imgeq";   // 리스 기본 에셋 태그(모듈 이미지도 찾음)
}
export function imageTag(pick, style = "img") {
  if (!pick) return "";
  const n = String(pick.name).replace(/[{}<>"]/g, "");
  if (pick.kind === "emotion") return `{{emotion::${n}}}`;
  return style === "imgeq" ? `<img="${n}">` : style === "asset" ? `{{asset::${n}}}` : style === "image" ? `{{image::${n}}}` : `{{img::${n}}}`;
}

// 반투명 생각 풍선(스크립트 없음, 인라인 스타일만 — 리스 소독기를 지나도 모양 유지)
const BUBBLE = "display:flex;gap:12px;align-items:center;margin:10px 0 18px;padding:12px 16px;border-radius:24px;background:rgba(255,255,255,.10);border:1px solid rgba(255,255,255,.22);box-shadow:0 8px 24px rgba(0,0,0,.12),inset 0 1px 0 rgba(255,255,255,.18);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);position:relative;max-width:min(560px,100%);box-sizing:border-box";
const DOT = (l, b, s) => `<span style=${at(`position:absolute;left:${l}px;bottom:${b}px;width:${s}px;height:${s}px;border-radius:50%;background:rgba(255,255,255,.10);border:1px solid rgba(255,255,255,.22)`)}></span>`;
// side=true: 본문 옆(같은 줄)에 붙는 풍선 — 꼬리가 왼쪽(본문 쪽)
// 신고 #20: 화면 이름표의 감정에서 에셋·인물 이름을 떼어 낸다(저장된 글은 그대로). 감정이 안 남으면 빈 글.
export function cleanEmo(emo, name = "", { idx = null, emos = [] } = {}) {
  const raw = String(emo ?? "").trim(); if (!raw) return "";
  const all = words(raw), dirty = all.length !== raw.split(TOK).filter(Boolean).length;
  if (emos.some((e) => nz(e) === nz(raw)) && !dirty) return raw;
  if (!all.length) return "";
  const people = new Set([nz(name)].filter(Boolean));
  for (const c of idx?.chars?.values?.() ?? []) if (nz(c.name)) people.add(nz(c.name));
  const known = all.find(isEmo);
  if (known && all.length > 1 && (people.has(nz(all[0])) || people.has(nz(all.at(-1))))) return known;
  const rest = all.filter((t) => !people.has(nz(t)) || isEmo(t));
  if (rest.length === all.length && !people.has(nz(raw))) return dirty ? rest.join(" ") : raw;
  return rest.every((t) => /^\d+$/.test(t)) || (people.has(nz(raw)) && !isEmo(raw)) ? "" : rest.join(" ");
}
export function bubbleHtml(t, img = "", side = false) {
  return `<span x-dusk=thought data-dusk=thought style=${at(side ? BUBBLE.replace("margin:10px 0 18px", "margin:4px 0;text-align:left;width:100%") : BUBBLE)}>`
    + (img ? `<span style=${at("flex:none;width:72px;max-height:96px;overflow:hidden;border-radius:16px;line-height:1.2;font-size:11px;opacity:.95")}>${img}</span>` : "")
    + `<span style=${at("display:block;flex:1 1 auto;min-width:0")}><b style=${at("display:block;font-size:11.5px;letter-spacing:.04em;opacity:.7;margin-bottom:2px")}>💭 ${esc(t.name)}${t.emo ? ` · ${esc(t.emo)}` : ""}</b>`
    + `<i style=${at("display:block;font-size:13.5px;line-height:1.6;opacity:.92")}>${esc(t.text)}</i></span>`
    + (side ? DOT(-9, 10, 8) + DOT(-16, 4, 5) : DOT(26, -9, 10) + DOT(14, -18, 6)) + `</span>`;
}
// 화면 글: 본문의 속마음 태그는 빼고, 본문 옆에 생각풍선 모양 아이콘(💭+꼬리 점)을 붙인다. 누르면 속마음 풍선이 본문 옆(같은 줄)에 펼쳐진다
// (<details> — 스크립트 없이 리스 소독기를 지나도 열고 닫힘). 스트리밍 중 아직 안 닫힌 태그는 숨긴다(날글이 보이지 않게)
const ICON = "list-style:none;display:inline-block;position:relative;cursor:pointer;margin:0 2px 0 12px;padding:2px 9px;vertical-align:middle;border-radius:14px 14px 14px 14px/12px 12px 12px 12px;font-size:12px;line-height:1.3;letter-spacing:1px;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.28);box-shadow:inset 0 1px 0 rgba(255,255,255,.18);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);user-select:none";
// 생각풍선 꼬리(본문 쪽 왼쪽 아래로 작은 동그라미 둘)
const TAILDOT = (l, b, s) => `<span style=${at(`position:absolute;left:${l}px;bottom:${b}px;width:${s}px;height:${s}px;border-radius:50%;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.28)`)}></span>`;
// 태그가 있던 자리(그 인물의 행동·대사 끝)에 💭 아이콘 하나. 누르면 그 속마음 풍선이 펼쳐진다
// lock: 켜져 있으면 💭 대신 자물쇠만(글·그림은 화면 HTML에 넣지 않는다). keep(만들기) → 표시 이름: 잠금을 풀 때 그 자리에 되살릴 수 있게 애드온이 맡아 둔다
export function renderThoughts(text, imgFor = () => "", emoFor = (t) => t.emo, { lock = false, keep = null } = {}) {
  if (!hasThought(text)) return text;
  let out = fix(text).replace(new RegExp(`[ \\t]*\\n?[ \\t]*<${TAG}\\b(${ATTRS})>([\\s\\S]*?)<\\/${TAG}\\s*>`, "gi"), (all, attrs, body) => {
    const t = { name: attrOf(attrs, "name").trim(), emo: attrOf(attrs, "emo").trim(), img: attrOf(attrs, "img").trim(), text: body.replace(/<[^>]+>/g, "").replace(/\s*\n\s*/g, " ").trim() };   // 빈 줄이 있으면 마크다운이 풍선을 둘로 가른다
    if (!t.text) return "";
    t.name ||= "속마음";   // 이름을 빠뜨려도 보여 준다
    return " " + (lock ? lockIcon(keep?.(() => thoughtIcon(t, () => "", emoFor)) ?? "") : thoughtIcon(t, imgFor, emoFor));
  });
  // 쓰다 만 여는 태그는 그 줄만 숨긴다(뒤 본문은 남김)
  out = out.replace(new RegExp(`\\s*<${TAG}\\b[^\\n]*`, "gi"), "").replace(new RegExp(`<\\/${TAG}\\s*>`, "gi"), "");
  return out;
}
export function thoughtIcon(t, imgFor = () => "", emoFor = (x) => x.emo) {
  let img = ""; try { img = imgFor(t) || ""; } catch { img = ""; }
  try { t = { ...t, emo: emoFor(t) ?? "" }; } catch { /* 그대로 */ }
  // 12-07(찌그러짐): <details> 안은 브라우저가 따로 감싸(::details-content) flex가 안 먹는다 → 풍선은 아이콘 아래 한 줄을 통째로(block, 폭 고정)
  return `<details x-dusk=thoughts data-dusk=thoughts style=${at("display:inline-block;vertical-align:middle;max-width:100%;margin:0")}><summary aria-label=${at(`${t.name} 속마음 보기`)} title=${at(`${t.name} 속마음`)} style=${at(ICON)}>💭${TAILDOT(-6, 1, 6)}${TAILDOT(-11, -2, 3)}</summary>`
    + `<span style=${at("display:block;width:min(480px,calc(100vw - 64px));max-width:100%;margin:4px 0 6px;white-space:normal;overflow-wrap:break-word;word-break:keep-all;text-align:left")}>${bubbleHtml(t, img, true)}</span></details>`;
}

// 속마음 잠금(12-26 요청): 여는 상자(<details>)가 아니라서 눌러도 펼쳐지지 않는다. 채팅에 저장된 글은 그대로라 잠금을 풀면 다시 보인다
// pop: 떠 있던 속마음을 바로 잠글 때만 자물쇠가 튀며 나타난다(채팅을 열 때마다 움직이면 어지럽다)
export function lockIcon(id = "", { pop = false } = {}) {
  const say = at("속마음이 잠겨 있어요"), gray = (x) => x.replace(/255,255,255,\.12/g, "127,127,127,.16").replace(/255,255,255,\.28/g, "127,127,127,.38");   // 밝은 바탕에서도 테두리가 보이게
  return `<span data-dusk=thought-lock${id ? ` class=${id}` : ""} role=img aria-label=${say} title=${say} style=${at(`${gray(ICON).replace("cursor:pointer", "cursor:default")};transition:transform .5s cubic-bezier(.3,2.4,.5,1)${pop ? ";animation:dkTlk .5s cubic-bezier(.34,1.56,.64,1)" : ""}`)}>🔒${gray(TAILDOT(-6, 1, 6) + TAILDOT(-11, -2, 3))}</span>`;
}
// 누르면 움찔했다가 튕겨 돌아온다. 리스 화면에 CSS를 넣는 쪽(장기기억 상태창)이 함께 넣는다. 없어도 잠기는 것은 같다
export const LOCK_CSS = "[data-dusk=thought-lock]:active{transform:scale(.86) rotate(-9deg);transition-duration:.08s!important}@keyframes dkTlk{from{opacity:0;transform:scale(.4) rotate(-24deg)}to{opacity:1;transform:none}}@media (prefers-reduced-motion:reduce){[data-dusk=thought-lock]{transition:none!important;animation:none!important}[data-dusk=thought-lock]:active{transform:none}}";
export const lockedTabHtml = (n) => (n ? `<span style="display:flex;flex-direction:column;align-items:center;gap:6px;padding:26px 16px;border-radius:16px;text-align:center;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.16)"><span style="font-size:24px;line-height:1.2">🔒</span><b style="font-size:13.5px">속마음이 잠겨 있어요</b><span style="font-size:12px;line-height:1.55;opacity:.7">모아 둔 속마음 ${n}개는 그대로 있어요. 인물 속마음 보기 설정에서 잠금을 끄면 보여요.</span></span>` : "");

// 상태창 ‘속마음’ 탭: 채팅 글 전체에서 그 인물의 속마음을 모은다(최근 것이 위)
export function collectFromMessages(messages = []) {
  const by = new Map();
  messages.forEach((m, i) => {
    if (m?.role === "user") return;
    for (const t of parseThoughts(m?.data ?? m?.content ?? "")) { const k = nz(t.name); if (!by.has(k)) by.set(k, []); by.get(k).push({ ...t, turn: i + 1 }); }
  });
  return by;
}
export function thoughtsFor(by, names = []) {
  for (const n of names) { const l = by?.get?.(nz(n)); if (l?.length) return l; }
  return [];
}
export function cardTabHtml(list, { limit = 30 } = {}) {
  if (!list?.length) return "";
  return [...list].reverse().slice(0, limit).map((t) => `<span style="display:block;margin:0 0 8px;padding:9px 12px;border-radius:16px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.16)">`
    + `<b style="display:block;font-size:10.5px;opacity:.6;margin-bottom:2px">💭 ${t.turn ? `${t.turn}번째 메시지` : ""}${t.emo ? ` · ${esc(t.emo)}` : ""}</b><i style="font-size:12.5px;line-height:1.55">${esc(t.text)}</i></span>`).join("");
}
// 봇 감정 이미지 이름 → 모델에게 줄 감정 낱말(인물 이름 부분 빼고, 겹침 없이)
export function emotionWords(emotions = [], names = []) {
  const strip = names.map(nz).filter(Boolean), seen = new Set(), out = [];
  for (const e of emotions) {
    let k = String(e ?? "").trim(); for (const n of strip) k = k.replace(new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "ig"), "");
    k = words(k).join(" ").trim();
    if (k && !seen.has(k.toLowerCase())) { seen.add(k.toLowerCase()); out.push(k); }
  }
  return out;
}
// 신고 #20: 추가 에셋(NPC 이름_감정)에서 감정 낱말만. 아는 감정이면 그 낱말, 아니면 인물 이름을 뗀 키워드. 이름뿐인 그림·번호는 뺀다
export function assetEmotions(idx, names = []) {
  const people = new Set([...(idx?.chars?.values?.() ?? [])].map((c) => nz(c.name)).concat(names.map(nz)).filter(Boolean)), out = [], seen = new Set();
  for (const e of idx?.entries ?? []) {
    const known = String(e.bare ?? e.name).replace(/\.(?:png|apng|jpe?g|webp|gif|avif)$/i, "").split(TOK).find(isEmo);
    const kw = known ?? words(e.kw).filter((t) => !people.has(nz(t))).join(" ");
    const k = kw.toLowerCase(); if (kw && !seen.has(k)) { seen.add(k); out.push(kw); }
  }
  return out;
}
