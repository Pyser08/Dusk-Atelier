// node tools/sim/fuzz-autofit.mjs <seed> <판 수>
// 자동 맞춤 안전 시험 2: 채팅 원문 지문(talk)·겉모양 바꾸는 정규식·숨김·요청에서만 빠짐·이어쓰기·깊이 지침·저장 줄이기·나간 요청에 맞추기까지. 모델이 받아 읽는 '지금 켜진 지침'이 실제와 같은지도 본다
import { createAutoFit, autoFit, autoFitToJSON, autoFitFromJSON, packSaved, syncSent, bareCells, printOf, AF_MARK } from "../../src/engine/autofit.js";
export function fuzz(seed = 1, games = 300) {
const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, R = (n) => Math.floor(rnd() * n), bad = {}, whys = {}; const cnt = {}; let turns = 0, runs = 0;
const OK = new Set(["role", "content", "memo"]);
function perceive(out) { const st = new Map(), on = (t) => { for (const m of t.matchAll(/(로어|깊이|뒤)(\d)번 값(\d+)/g)) st.set(m[1] + m[2], +m[3]); }, off = (t) => { for (const m of t.matchAll(/(로어|깊이|뒤)(\d)번 값(\d+)/g)) if (st.get(m[1] + m[2]) === +m[3]) st.delete(m[1] + m[2]); };
  for (const m of out) { if (m.memo) continue; if (!m.content.startsWith(AF_MARK)) { on(m.content); continue; }
    for (const sec of m.content.split(/\n\n(?=### )/).slice(1)) { const [h, ...b] = sec.split("\n"), body = b.join("\n"); if (/^### Updated/.test(h)) { off(h); on(body); } else if (/^### No longer/.test(h)) off(body); else on(body); } }
  return st; }
while (runs < games) { runs++; let S = createAutoFit(); const chat = []; let id = 0, ver = 0; const gone = new Set(), items = {}; const whole = rnd() < 0.75, once = rnd() < 0.7, deco = R(4), talkOn = rnd() < 0.85, big = rnd() < 0.5 ? 40 : 500, hist = [], room = rnd() < 0.3 ? 0 : rnd() < 0.5 ? 400 : 1e6;
  const note = (k, x) => { cnt[k] = (cnt[k] ?? 0) + 1; bad[k] ??= []; if (bad[k].length < 2) bad[k].push(x); }; const mk = (role) => { id++; return { chatId: "m" + id, role, data: `${role === "user" ? "말" : "답"}#${id}# ` + "글월 ".repeat(R(role === "user" ? 10 : 300)) }; }; let learned = null; const learnAt = R(8);
  for (let t = 0; t < 14; t++) { turns++; const op = rnd(); let tag = ""; if (t >= learnAt && learned == null) learned = false;
    const pick = () => R(chat.length);
    if (op < 0.1 && chat.length > 2) { const i = pick(); gone.add(chat[i].data.match(/#\d+#/)[0]); chat[i] = { ...chat[i], data: `고침#${++id}# ` + "새글 ".repeat(R(60)) }; tag = "edit" + i; }
    else if (op < 0.18 && chat.length > 3) { const i = pick(); for (const m of chat.splice(i, 1 + R(2))) gone.add(m.data.match(/#\d+#/)[0]); tag = "del" + i; }
    else if (op < 0.25 && chat.length > 3) { const i = pick(); chat[i] = { ...chat[i], disabled: true }; gone.add(chat[i].data.match(/#\d+#/)[0]); tag = "hide" + i; }
    else if (op < 0.32 && chat.at(-1)?.role === "char") { gone.add(chat.pop().data.match(/#\d+#/)[0]); tag = "reroll"; }
    else if (op < 0.4 && chat.at(-1)?.role === "char") { chat[chat.length - 1] = { ...chat.at(-1), data: chat.at(-1).data + " 이어진 글 ".repeat(1 + R(40)) }; tag = "cont"; }
    for (const k of ["로어1", "로어2", "깊이1", "깊이2", "뒤1"]) if (rnd() < 0.18) { if (items[k] && rnd() < 0.55) { items[k] = { ...items[k], on: !items[k].on }; } else items[k] = { on: true, v: rnd() < 0.3 && items[k]?.old ? items[k].old : ++ver, old: items[k]?.v }; }
    if (chat.at(-1)?.role !== "user" || chat.at(-1)?.disabled) chat.push(mk("user"));
    const txt = (k) => `${k.slice(0, 2 - (k[0] === "뒤" ? 1 : 0))}${k.at(-1)}번 값${items[k].v} ` + "설정 ".repeat(big + 3 * k.length), live = (p) => Object.keys(items).filter((k) => k.startsWith(p) && items[k].on);
    const vis = chat.filter((m) => !m.disabled), omit = deco === 3 && rnd() < 0.4 ? vis.slice(0, -4).filter(() => rnd() < 0.2).map((m) => m.chatId) : [];
    const show = (m, i) => { const ago = vis.length - 1 - i, d = m.data.trim(); return deco === 1 && ago ? `(${ago}개 전) ${d}` : deco === 2 && ago > 2 ? `<old>${d}</old>` : d; };
    const sent = vis.map((m, i) => ({ role: m.role === "user" ? "user" : "assistant", content: show(m, i), memo: m.chatId })).filter((m) => !omit.includes(m.memo));
    const sys = (k) => ({ role: "system", content: txt(k) }), list = [{ role: "system", content: "기본 규칙 ".repeat(150) }, ...live("로어").map(sys), ...sent.slice(0, -1), { role: "user", content: `[Dusk Memory]\n- 기억 ${t}` }, ...live("깊이").map(sys), sent.at(-1), ...live("뒤").map(sys)];
    hist.push([tag, Object.entries(items).filter(([, x]) => x.on).map(([k, x]) => k + "=" + x.v).join(" "), omit.join()]);
    const at = new Map(chat.map((m) => [m.chatId, m])), print = (i) => (at.has(i) ? printOf(at.get(i).data) : null), talk = talkOn ? { print, room, pos: (i) => chat.findIndex((m) => m.chatId === i), added: (i, was) => { const m = at.get(i), s = String(m?.data ?? ""), n = parseInt(was, 10); return m && m.role !== "user" && s.length > n && printOf(s.slice(0, n)) === was ? s.slice(n) : ""; }, alive: (i, was) => at.has(i) && !at.get(i).disabled && print(i) === was } : null;
    const P0 = S.prev ? S.prev.map((m) => ({ ...m })) : null, r = autoFit(S, list, { whole, once, talk, sysMaybe: learned == null, cold: rnd() < 0.05 }), out = bareCells(r.messages); whys[r.info.why] = (whys[r.info.why] ?? 0) + 1; const X = () => JSON.stringify({ hist: hist.slice(-6), why: r.info.why, whole, once, deco, talkOn, t });
    if (out.some((m) => Object.keys(m).some((k) => !OK.has(k)))) note("모르는 속성", X());
    const all = out.map((m) => m.content).join("\n"); for (const g of gone) if (all.includes(g)) { note("고치거나 지우거나 숨긴 말이 남음", g + X()); break; }
    const nums = [...all.matchAll(/(?:말|답|고침)(#\d+#)/g)].map((m) => m[1]), want = vis.map((m) => m.data.match(/#\d+#/)[0]); if (nums.filter((x) => want.includes(x)).join() !== want.filter((x) => nums.includes(x)).join() || want.some((x, i) => !nums.includes(x) && !omit.includes(vis[i].chatId))) note("대화 순서·개수", "나간 " + nums.join("") + " 채팅 " + want.join("") + " 빠짐허용 " + omit.join() + X());
    for (const m of vis) if (nums.includes(m.data.match(/#\d+#/)[0]) && m.role === "char" && !all.replace(/\n/g, "").includes(m.data.trim())) { note("이어쓴 글이 빠짐", X()); break; }
    { const kept = out.filter((m) => m.memo && omit.includes(m.memo)).reduce((n, m) => n + [...m.content].reduce((x, c) => x + (c.charCodeAt(0) > 0x2e80 ? 1 : 0.28), 0), 0); if (kept > (talkOn ? room : 0)) note("빠진 말을 한도 넘게 붙듦", `${kept} > ${room}` + X()); }
    const last = out.findLast((m) => m.memo); if (last?.memo !== vis.at(-1).chatId) note("마지막 말", X()); if (out.at(-1).role === "assistant") note("답으로 끝남", X()); if (!all.includes(`기억 ${t}`)) note("이번 기억이 없음", X());
    const st = perceive(out); for (const k of Object.keys(items)) { const key = k, w = items[k].on ? items[k].v : undefined; if (st.get(key) !== w) note(items[k].on ? "켜진 지침을 모델이 모르거나 옛 것으로 앎" : "꺼진 지침을 모델이 켜진 줄 앎", `${k} 모델 ${st.get(key)} 실제 ${w} ` + X()); }
    if (P0 && whole && ["seal", "frozen", "update", "post"].includes(r.info.why)) { let k = 0; while (k < P0.length && k < out.length && P0[k].content === out[k].content) k++; const left = P0.slice(k).reduce((n, m) => n + m.content.length, 0); if (left > 7000) note("맞췄다면서 앞부분이 깨짐", left + X()); }
    if (rnd() < 0.2) { const extra = [...out, { role: "user", content: "[Dusk · 끝 글]" }]; syncSent(S, extra); } else syncSent(S, out);
    if (rnd() < 0.15) { const f = (i) => at.get(i)?.data ?? null, a = JSON.stringify(S.prev.map((m) => [m.role, m.content])), j = JSON.parse(JSON.stringify(packSaved(autoFitToJSON(S, f)))); S = autoFitFromJSON(j, f); if (JSON.stringify(S?.prev?.map((m) => [m.role, m.content])) !== a) note("저장·복원", X()); }
    if (rnd() < 0.92) chat.push(mk("char")); } }
return { runs, turns, whys, cnt, bad };
}
if (process.argv[1]?.endsWith("fuzz-autofit.mjs")) { const r = fuzz(+process.argv[2] || 1, +process.argv[3] || 2000); console.log(r.runs, "판", r.turns, "턴", JSON.stringify(r.whys)); for (const [k, v] of Object.entries(r.bad)) console.log("✖", k, r.cnt[k] + "번", v.map((x) => x.slice(0, 700)).join("\n   ")); }
