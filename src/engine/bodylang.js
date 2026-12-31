// 영출·일출(순수 함수): 본문 언어와 내 말의 언어가 다를 때도 원문을 찾는다.
// 기억 기록은 본문이 영어·일본어여도 한국어로 쌓이고(recordlang.js), 기록마다 어느 메시지에서 나왔는지(at)가 있다.
// → 내 말(한국어)로 한국어 기록을 찾고, 그 기록이 나온 자리의 원문 조각에 점수를 준다. AI 호출도 임베딩도 쓰지 않는다.
import { lexScores } from "./rawrecall.js";
import { injectable } from "./memorytrust.js";

// 글의 언어(글자 모양으로만): ko 한글 · ja 가나가 섞인 글 · zh 한자만 · en 로마자 · "" 모름
export function langOf(text) {
  let ko = 0, kana = 0, han = 0, en = 0;
  for (const ch of String(text ?? "")) {
    const c = ch.codePointAt(0);
    if ((c >= 0xac00 && c <= 0xd7af) || (c >= 0x1100 && c <= 0x11ff) || (c >= 0x3130 && c <= 0x318f)) ko++;
    else if ((c >= 0x3041 && c <= 0x30ff && c !== 0x30fb && c !== 0x30fc) || (c >= 0xff66 && c <= 0xff9d)) kana++;
    else if (c >= 0x4e00 && c <= 0x9fff) han++;
    else if ((c >= 0x41 && c <= 0x5a) || (c >= 0x61 && c <= 0x7a)) en++;
  }
  // 한글·한자는 한 글자가 로마자 서너 글자 몫을 한다(영어 이름 몇 개 섞인 한국어 글을 영어로 보지 않게)
  const rows = [["ko", ko * 3], [kana > 0 && kana * 5 >= han ? "ja" : "zh", (kana + han) * 3], ["en", en]].sort((a, b) => b[1] - a[1]);
  return rows[0][1] > 0 ? rows[0][0] : "";
}
// 여러 글의 언어: 글마다 하나씩 뽑아 과반인 것. 과반이 없으면 ""
export function bodyLang(texts) {
  const n = {}; let all = 0;
  for (const t of texts ?? []) { const l = langOf(t); if (l) { n[l] = (n[l] ?? 0) + 1; all++; } }
  const top = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
  return top && top[1] * 2 > all ? top[0] : "";
}

// 다리를 놓을지: 원문 조각 가운데 내 말과 언어가 다른 것이 20%를 넘을 때만. 같은 언어인 채팅은 예전과 똑같이 고른다.
// 긴 채팅에서 가볍게: 60개만 보고, 조각마다 앞 160자만 센다. 일정한 간격으로 뽑으면 번갈아 나오는 채팅에서 내 말만 뽑혀(120개 넘는 채팅의 25~45%) 안 켜졌다 → 늘 같은 난수로 흩어 뽑는다(같은 채팅이면 늘 같은 답)
export function isForeignBody(chunks, query, { sample = 60, share = 0.2 } = {}) {
  const q = langOf(query), n = chunks?.length ?? 0; if (!q || !n) return false;
  let all = 0, other = 0, r = 12345;
  for (let k = 0; k < Math.min(n, sample); k++) { r = (Math.imul(r, 1103515245) + 12345) >>> 0; const c = chunks[n <= sample ? k : Math.floor(((r >>> 8) / 0x1000000) * n)], l = langOf(String(c.t ?? "").replace(/^[^:]{0,40}: /, "").slice(0, 160)); if (l) { all++; if (l !== q) other++; } }
  return all > 0 && other / all > share;
}
// 답변 언어 설정 → 안내할 언어(en·ja·""). auto는 최근 응답 다섯 개의 과반 언어, 응답이 둘보다 적으면 안내하지 않는다
export function replyLang(setting, replies) {
  if (setting === "en" || setting === "ja") return setting;
  if (setting !== "auto") return "";
  const last = (replies ?? []).slice(-5); if (last.length < 2) return "";
  const l = bodyLang(last); return l === "en" || l === "ja" ? l : "";
}

const nk = (s) => String(s ?? "").toLowerCase().replace(/\s+/g, "");
const USER = "{{user}}";
// 기록·장면을 찾기용 줄로. user: 유저 쪽 기록인지(그 기록은 응답 바로 앞의 내 말에서 나왔을 때가 많다)
export function recordRows(folder, { userNames = [] } = {}) {
  const rows = [], me = String(userNames[0] ?? ""), named = (t) => (me ? String(t ?? "").replaceAll(USER, me) : String(t ?? "")), mine = new Set([USER, ...userNames].map(nk));
  for (const p of Object.values(folder?.people ?? {})) {
    if ((p.ctx ?? "auto") === "never") continue;
    const user = [p.name, ...(p.aliases ?? [])].some((n) => mine.has(nk(n)));
    for (const r of p.records ?? []) if (injectable(r) && Number.isInteger(r.at) && r.act) rows.push({ id: rows.length, at: r.at, user, t: named(`${p.name}: ${r.act}`) });
  }
  for (const s of folder?.scenes ?? []) if (!s.orphan && Number.isInteger(s.at) && s.sum) rows.push({ id: rows.length, at: s.at, scene: true, t: named([s.sum, ...(s.facts ?? []), s.place].filter(Boolean).join(" ")) });
  return rows;
}
// 내 말 → 기록 → 원문 조각 점수. chunks는 rawrecall.buildChunks의 것({id, mi, t}). 반환 Map(조각 id → 점수)
export function bridgeScores(folder, chunks, query, { userNames = [], top = 60 } = {}) {
  const rows = recordRows(folder, { userNames }), out = new Map();
  if (!rows.length || !chunks.length) return out;
  const hits = [...lexScores(rows, query)].sort((a, b) => b[1] - a[1]).slice(0, top);
  const byMi = new Map(); for (const c of chunks) { if (!byMi.has(c.mi)) byMi.set(c.mi, []); byMi.get(c.mi).push(c); }
  const isUser = (mi) => String(byMi.get(mi)?.[0]?.t ?? "").startsWith(USER + ":");
  for (const [id, score] of hits) {
    const r = rows[id];
    const give = (mi, w) => { for (const c of byMi.get(mi) ?? []) out.set(c.id, Math.max(out.get(c.id) ?? 0, score * w)); };
    give(r.at, r.user ? 0.9 : 1);
    // 응답 하나를 기록할 때 그 앞의 내 말도 함께 읽는다 → 앞 응답이 나올 때까지의 내 말
    for (let mi = r.at - 1; mi >= 0 && r.at - mi <= 3 && isUser(mi); mi--) give(mi, r.user ? 1 : 0.8);
  }
  return out;
}
