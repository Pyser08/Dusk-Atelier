// 턴마다 보기에 쓰는 값: 캐시 기록(cacheView, dusk-cache-log)을 이 채팅 것만 골라 화면 모양으로 바꾼다. 읽기만 한다(저장 모양은 그대로).
//   한 턴 = { t 차례, no 몇 번째 답변, k 까닭 종류, name, why 자세한 말, ago, at, inp 보낸 양, hit 다시 쓴 양, pct, f 칸마다 다시 쓴 만큼, i 끊긴 칸, cost, save, gap, pdf, until 줄거리로 바꾼 데까지 }
import { verdict, pdfSavedTok } from "../../engine/cacheview.js";
import { causeLine, howText, OWNER } from "../../engine/breakcause.js";
import { trimFor } from "../../data/cacheview.js";
import { readChat } from "../../data/apiread.js";
import { TURN_LOG_KEY } from "../../data/turninfo.js";

const CHAT = "채팅 기록", SYS = "시스템·봇 설정·로어북";
const ago = (ms) => { const m = Math.floor((Date.now() - ms) / 6e4), d = new Date(ms), n = new Date(), day = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); return m < 1 ? "방금" : m < 60 ? `${m}분 전` : day <= 0 ? `${Math.floor(m / 60)}시간 전` : day === 1 ? "어제" : day < 7 ? `${day}일 전` : `${d.getMonth() + 1}월 ${d.getDate()}일`; };
// 까닭: 원인을 찾았으면 그것으로, 아니면 판정으로
function kindOf(r, d) {
  if (r.unread || !(r.input > 0)) return ["unread", "", r.why ?? ""];
  const pct = r.cached / r.input; let v = ["", ""]; try { v = verdict(r, d ?? null); } catch { /* 옛 기록 */ }
  const vk = d ? v[0] : r.vd ?? v[0], say = d || vk === "cold" ? v[1] : "";
  if (r.pdf) return ["pdf", "", ""];
  if (r.n <= 1 && pct < .4) return ["first", "", ""];
  if (r.trim && pct < .6) return ["cut", "", ""];
  if (vk === "ok" || vk === "older" || vk === "explicit" || pct >= .6) return ["ok", "", ""];
  const c = r.cause, o = c?.o;
  if (vk === "cold") return ["ttl", "", say];
  if (o && OWNER[o]) { const line = causeLine(c).replace(/^캐시를 깬 것: /, ""), how = howText(c);
    if (/^lore/.test(o)) return ["lore", c.name || OWNER[o], line, how]; if (/^rx/.test(o)) return ["rx", c.name || OWNER[o], line, how]; if (o === "chat") return ["chat", "", line, how]; if (o === "cut") return ["risu", "", line]; return ["etc", OWNER[o] + (c.name ? ` ‘${c.name}’` : ""), line, how]; }
  if (vk === "time" || r.gap >= 3 * 6e4) return ["ttl", "", say]; if (vk === "model") return ["server", "", say]; if (r.n <= 2 || vk === "first") return ["first", "", ""];
  return ["etc", { route: "보낸 주소", provider: "제공자", config: "요청 설정", hoist: "지침", gen4sys: "대화 뒤 지침", gen4tail: "대화 끝부분", packed: "묶은 글", shape: "대화 길이", plugin: "" }[vk] ?? "", say];
}
export function createCacheFeed(ctx, { changed }) {
  let run = 0;
  async function load() {
    const my = ++run, V = ctx.memory?.cacheView; let L = [], cur = null;
    try { L = V?.list?.() ?? []; cur = await ctx.memory?.switches?.currentChat?.(); } catch { /* 준비 전 */ }
    const mine = cur ? L.filter((r) => String(r.key ?? "").includes(cur.chatId ?? "\0")) : [], key = mine.at(-1)?.key ?? L.at(-1)?.key;
    const recs = (mine.length ? mine : cur ? [] : L.filter((r) => r.key === key)).slice(-120);
    let info = [], times = null, trims = [];
    try { const raw = await ctx.api.pluginStorage.getItem(TURN_LOG_KEY); info = (typeof raw === "string" ? JSON.parse(raw) : raw)?.recs ?? []; } catch { /* 없음 */ }
    try { if (cur && recs.length) times = ((await readChat(ctx.api, cur.ci, cur.ti))?.message ?? []).filter((m) => m?.role === "char").map((m) => m.time ?? 0); } catch { /* 못 읽음 */ }
    try { trims = globalThis.__duskTrimDiag?.() ?? []; } catch { /* 없음 */ }
    if (my !== run) return;
    const turns = recs.map((r, i) => {
      const [k, name, why, how] = kindOf(r, V.detail?.(r.id)), hit = Math.min(r.cached || 0, r.input || 0), inp = r.input || 0;
      const I = info.find((x) => !x.aux && Math.abs((x.at ?? 0) - r.at) < 15e3), P = Object.fromEntries((I?.parts ?? []).map((p) => [p.label, p.tok])), sum = Object.values(P).reduce((a, b) => a + b, 0);
      // 칸: 지침과 로어북, 지난 대화, 기억, 내 말. 내역이 있으면 그 비율로, 없으면 어림한 폭으로
      const mineTok = sum ? Math.min(P[CHAT] ?? 0, Math.max(20, Math.round((P[CHAT] ?? 0) * .02))) : 0, part = sum ? [P[SYS] ?? 0, Math.max(0, (P[CHAT] ?? 0) - mineTok), Math.max(0, sum - (P[SYS] ?? 0) - (P[CHAT] ?? 0)), mineTok].map((x) => x / sum * inp) : [.3, .5, .15, .05].map((x) => x * inp);
      let left = hit; const f = part.map((p) => { const x = p > 0 ? Math.min(1, Math.max(0, left / p)) : left > 0 ? 1 : 0; left -= p; return +x.toFixed(3); }), at = f.findIndex((x) => x < 1), T = trimFor(trims, r.at);
      const real = times?.some((x) => x > 0) ? times.filter((x) => x > 0 && x <= r.at).length + 1 : 0;
      return { t: i + 1, no: real || i + 1, k, name, why, how, again: r.cause?.r === "cont", ago: ago(r.at), at: r.at, inp, hit, pct: k === "unread" ? null : Math.round(hit / (inp || 1) * 100), f, i: at < 0 ? 3 : at, known: !!sum, gap: Math.round((r.gap || 0) / 6e4), cost: r.price?.total ?? null, save: r.pdf ? r.pdf.saved ?? null : r.price?.saved ?? null, pdf: !!r.pdf, pdfTok: r.pdf ? pdfSavedTok(r.pdf) : 0, until: T?.until > 0 ? Math.floor((T.until + 1) / 2) : 0, model: r.model ?? "", why2: r.unread ? r.why ?? "" : "" };
    });
    const last = turns.filter((x) => x.pct != null).at(-1);
    changed({ turns, hit: last ? last.pct / 100 : null, ahead: !!(key && V?.aheadOf?.(key)) });
  }
  return { load: () => load().catch((e) => console.log("[Dusk 달] 캐시 기록", e?.message ?? e)) };
}
// engine/keepalive.js에 두지 않는다: 그 파일은 장기기억·캐싱 애드온이 코어에서 빌려 쓴다. 거기에 새 함수를 더하면 코어가 아직 옛 버전인 사람은 두 애드온이 켜지지 않는다
const kaWhen = (at) => new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
// 새 화면(달)에 보일 한 줄(신고 #363: 멈춰 있어도 '지키고 있어요'로만 보였다). ok: 지금 지키는 중인가
const KA_SAY = { idle: "오래 쉬어서 멈췄어요.", chat: "다른 채팅으로 옮겨서 멈췄어요.", miss: "캐시가 이미 식어 있어서 멈췄어요.", late: "화면이 꺼진 동안 지키지 못했어요.", nobody: "보낸 글을 읽지 못해서 멈췄어요.", denied: "리스가 요청 바꾸기를 허락하지 않아서 멈췄어요.", fail: "보내지 못해서 멈췄어요.", noswap: "이 연결에서는 짧게 보낼 수 없어서 멈췄어요.", stopped: "생성 중지를 눌러서 멈췄어요.", costly: "답을 짧게 끊지 못하는 연결이라 멈췄어요.", nocap: "답을 짧게 끊을 수 없는 연결이라 보내지 않아요.", rest: "이 연결에서는 캐시가 지켜지지 않아요." };
export function keepAliveSay(s) {
  if (!s?.on) return null;
  if (s.stopWhy) return { ok: false, t: `${KA_SAY[s.stopWhy] ?? "멈췄어요."} ${s.restUntil ? `${kaWhen(s.restUntil)}까지 쉬어요. 껐다 켜면 바로 다시 해 봐요.` : "다음 메시지부터 다시 지켜요."}` };
  return s.nextAt ? { ok: true, t: `다음은 ${kaWhen(s.nextAt)}에 보내요.${s.n ? ` 지금까지 ${s.n}번 보냈어요.` : ""}` } : { ok: false, t: "다음 메시지부터 지켜요." };
}
