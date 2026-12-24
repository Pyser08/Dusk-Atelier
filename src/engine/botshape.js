// 새 화면(달)의 봇·모듈 편집: 리스에 저장된 모양 ↔ 화면이 고치는 모양.
//   openShape(raw)로 읽고, 화면이 item을 제자리에서 고친 뒤 applyShape(fresh, shape)로 "달라진 칸만" 방금 읽은 것에 옮긴다.
//   모르는 칸, 화면에 안 보이는 칸은 그대로 둔다. 줄마다 붙는 _s는 원래 항목을 찾는 이름표다(저장되지 않는다).
import { newId } from "./util.js";
import { SCOPE_FIELD } from "./chatkey.js";
import { addDontActivate, bodyOf, defaultRule, enableRule, folderIdOf, hasDontActivate, isDuskFolder, isFolder, isManaged, nativeContent, parentOf, removeDontActivate, ridOf, ruleOf } from "./lorerules.js";

const str = (v) => (v == null ? "" : String(v)), js = JSON.stringify, clone = (v) => (v === undefined ? v : structuredClone(v));
const arr = (v) => (Array.isArray(v) ? v : []);
export class ShapeConflict extends Error { constructor(what) { super(`그 사이 다른 곳에서 ${what}이(가) 바뀌어서 다시 읽었어요. 한 번 더 고쳐 주세요.`); this.name = "ShapeConflict"; } }

const TEXT = {
  bot: { desc: "desc", scene: "scenario", talk: "exampleMessage", first: "firstMessage", nick: "nickname", pers: "personality", note: "replaceGlobalNote", sys: "systemPrompt", post: "postHistoryInstructions", extra: "additionalText", maker: "creator", ver: "characterVersion", mnote: "creatorNotes", bg: "backgroundHTML" },
  mod: { desc: "description", bg: "backgroundEmbedding", ns: "namespace", cjs: "cjs" },
};
const FLAG = { bot: { low: "lowLevelAccess", util: "utilityBot" }, mod: { low: "lowLevelAccess", hide: "hideIcon" } };
const LIST = { bot: { lore: "globalLore", rx: "customscript", tr: "triggerscript" }, mod: { lore: "lorebook", rx: "regex", tr: "trigger" } };
const KO = { globalLore: "로어북", lorebook: "로어북", customscript: "정규식", regex: "정규식", triggerscript: "트리거", trigger: "트리거", defaultVariables: "변수", customModuleToggle: "토글", tags: "태그", alternateGreetings: "인사말", groupOnlyGreetings: "인사말", name: "이름", mcp: "MCP 설정" };

/* ── 로어북 ── */
const names = (s) => str(s).split(",").map((t) => t.trim()).filter(Boolean);
const OPS = ["!=", ">=", "<=", ">", "<", "포함", "미포함", "있음", "없음"];
const opOf = (t) => { const s = str(t).trim(), o = OPS.find((x) => s.startsWith(x)); return o ? [o, s.slice(o.length).trim()] : ["=", s.replace(/^=\s*/, "")]; };
const CK = { text: "say", notext: "no", count: "cnt", times: "times", var: "var", turn: "turn", with: "on", without: "off" }, KC = Object.fromEntries(Object.entries(CK).map(([a, b]) => [b, a]));
function condIn(c, nameOf) {
  const k = CK[c.t]; if (!k) return null; const o = { k, _r: clone(c) };
  if (k === "say" || k === "no") o.a = str(c.keys); else if (k === "cnt") { o.a = str(c.keys); o.b = str(c.min ?? 1); }
  else if (k === "var") { o.a = str(c.name); o.b = !c.op || c.op === "=" ? str(c.val) : `${c.op} ${str(c.val)}`.trim(); }
  else if (k === "turn") o.a = c.max == null || c.max === "" ? str(c.min ?? "") : `${str(c.min ?? 1)}~${c.max}`;
  else { o.a = c.rid ? nameOf(c.rid) : ""; if (k === "times") o.b = str(c.min ?? 1); }
  return o;
}
function condOut(o, ridFor) {
  const t = KC[o.k], c = o._r?.t === t ? { ...o._r } : { t }, n = (v) => (str(v).trim() === "" ? undefined : Number(v));
  if (t === "text" || t === "notext") c.keys = str(o.a); else if (t === "count") { c.keys = str(o.a); c.min = n(o.b) ?? 1; }
  else if (t === "var") { const [op, val] = opOf(o.b); Object.assign(c, { name: str(o.a).trim(), op, val }); }
  else if (t === "turn") { const m = /^\s*(\d*)\s*(?:[~-]\s*(\d*))?/.exec(str(o.a)); c.min = n(m?.[1]) ?? 1; if (n(m?.[2]) === undefined) delete c.max; else c.max = n(m[2]); }
  else { const r = ridFor(o.a); c.rid = r ?? (str(o.a).trim() ? c.rid ?? "" : ""); if (t === "times") c.min = n(o.b) ?? 1; }
  return c;
}
const setIn = (L) => arr(L).filter((x) => x?.name).map((x) => `${x.name}${x.op === "expr" ? ":=" : !x.op || x.op === "=" ? "=" : x.op + "="}${str(x.val)}`).join(", ");
const setOut = (t) => str(t).split(/,(?=[^,]*=)/).map((s) => /^\s*(.+?)\s*(\+=|-=|\*=|\/=|:=|=)\s*(.*?)\s*$/.exec(s)).filter(Boolean).map(([, name, op, val]) => ({ name, op: op === ":=" ? "expr" : op === "=" ? "=" : op[0], val }));
const BASE = { p: 100, keep: 0, gap: 3, ord: 100, scan: 0, rep: "", one: "", any: "", tag: "", with: "", setv: "", pos: "", dep: 4, role: "", sk: "", both: 0, rx: 0, word: 0, f: "" };
const normO = (o) => { const r = { ...BASE, cond: [] }; for (const [k, v] of Object.entries(o ?? {})) if (v !== undefined && v !== null && v !== "" || typeof BASE[k] === "string") r[k] = v ?? BASE[k]; r.ord = Number(r.ord) || 0; r.both = r.both ? 1 : 0; r.rx = r.rx ? 1 : 0; r.word = r.word ? 1 : 0; return r; };

function loreIn(l, ctx) {
  const on = isManaged(l), r = on ? ruleOf(l) : null, off = l.enabled === false || !on && hasDontActivate(l.content);
  const keys = on ? r.cond.some((c) => c.t === "keys") : !(l.alwaysActive || l.mode === "constant");
  const o = { _s: ctx.tag(l), f: ctx.folder(l), sk: str(l.secondkey), both: l.selective ? 1 : 0, rx: l.useRegex ? 1 : 0, ord: l.insertorder ?? 100, p: on ? r.prob ?? 100 : l.activationPercent ?? 100, cond: [] };
  if (on) Object.assign(o, { rep: { chat: "once", cooldown: "gap" }[r.once] ?? "", gap: r.cool ?? 3, keep: r.hold ?? 0, one: str(r.group), any: r.mode === "any" ? "any" : "", scan: r.scan ?? 0, tag: str(r.scanTag), word: r.whole ? 1 : 0, with: r.chain.map((c) => ctx.name(c.rid)).filter(Boolean).join(", "), setv: setIn(r.set), pos: r.at === "depth" || r.at === "bottom" ? r.at : "", dep: r.depth ?? 4, role: r.role && r.role !== "system" ? r.role : "", cond: r.cond.map((c) => condIn(c, ctx.name)).filter(Boolean) });
  return [str(l.comment), str(l.key), on ? bodyOf(l.content) : off ? str(removeDontActivate(str(l.content))) : str(l.content), off ? "off" : keys ? "key" : "on", o];
}
const NEWL = () => ({ key: "", secondkey: "", insertorder: 100, comment: "", content: "", mode: "normal", alwaysActive: false, selective: false, useRegex: false });
const RULEK = ["rep", "gap", "keep", "one", "any", "cond", "scan", "tag", "word", "with", "setv", "pos", "dep", "role"];
// 화면 한 줄(x)을 원래 항목(l)에 옮긴다. w = 읽었을 때의 줄. 달라진 칸만 건드린다
function lorePut(l, x, w, env) {
  const o = normO(x[4]), p = normO(w?.[4]), d = (k) => js(o[k]) !== js(p[k]);
  if (!w || x[0] !== w[0]) l.comment = x[0];
  if (!w || x[1] !== w[1]) l.key = x[1];
  if (d("sk")) l.secondkey = o.sk; if (d("both")) l.selective = !!o.both; if (d("rx")) l.useRegex = !!o.rx; if (d("ord")) l.insertorder = o.ord;
  const rules = RULEK.filter(d); let on = isManaged(l);
  if (rules.length && !on) { enableRule(l, env.all); on = true; if (Number(l.activationPercent ?? 100) !== 100) { l.extentions.da_rule.prob = Number(l.activationPercent); } }
  const state = !w || x[3] !== w[3];
  if (state) {
    if (x[3] === "off") l.enabled = false; else delete l.enabled;
    if (x[3] === "on") { l.alwaysActive = true; if (l.extentions?.da_aa) { l.extentions = { ...l.extentions }; delete l.extentions.da_aa; } }
    else if (x[3] === "key") { l.alwaysActive = false; if (l.mode === "constant") l.mode = "normal"; if (l.extentions?.da_aa) { l.extentions = { ...l.extentions }; delete l.extentions.da_aa; } }
  }
  if (on) {
    const r = clone(ruleOf(l)), had = r.cond.some((c) => c.t === "keys"), keys = x[3] === "key" ? true : x[3] === "on" ? false : had;
    if (d("p")) r.prob = o.p; if (d("rep")) r.once = { once: "chat", gap: "cooldown" }[o.rep] ?? "none"; if (d("gap")) r.cool = o.gap; if (d("keep")) r.hold = o.keep; if (d("one")) r.group = o.one; if (d("any")) r.mode = o.any ? "any" : "all";
    if (d("scan")) r.scan = Number(o.scan) || defaultRule().scan; if (d("tag")) r.scanTag = o.tag; if (d("word")) r.whole = !!o.word; if (d("pos")) r.at = o.pos || "top"; if (d("dep")) r.depth = o.dep; if (d("role")) r.role = o.role || "system"; if (d("setv")) r.set = setOut(o.setv);
    if (d("with")) r.chain = names(o.with).map((n) => env.rid(n)).filter(Boolean).map((rid) => r.chain.find((c) => c.rid === rid) ?? { rid, prob: 100 });
    if (d("cond") || state && keys !== had) r.cond = [...(keys ? [r.cond.find((c) => c.t === "keys") ?? { t: "keys" }] : []), ...(d("cond") ? o.cond.map((c) => condOut(c, env.rid)) : r.cond.filter((c) => c.t !== "keys"))];
    l.extentions = { ...l.extentions, da_rule: r };
    if (!w || x[2] !== w[2] || rules.length || d("p") || state) l.content = nativeContent(x[2] === (w?.[2]) ? l.content : x[2], r, ridOf(l));
  } else {
    if (d("p")) l.activationPercent = o.p;
    if (!w || x[2] !== w[2] || state) l.content = x[3] === "off" ? addDontActivate(x[2]) : x[2];
  }
  return l;
}

/* ── 정규식과 트리거 ── */
const rxIn = (r, s) => { const f = r.ableFlag ? str(r.flag) : "g"; return { _s: s, n: str(r.comment), in: str(r.in), out: str(r.out), at: r.type === "disabled" ? "" : str(r.type), on: r.type === "disabled" ? 0 : 1, fl: f.replace(/<[^>]*>/g, "") || (r.ableFlag ? "" : "g"), cf: [...f.matchAll(/<(?!order)([^>]+)>/g)].map((m) => m[1]), ord: /<order\s+(-?\d+)>/.exec(f)?.[1] ?? "", t: "" }; };
function rxPut(r, x, w) {
  const d = (k) => !w || js(x[k] ?? "") !== js(w[k] ?? "");
  if (d("n")) r.comment = str(x.n); if (d("in")) r.in = str(x.in); if (d("out")) r.out = str(x.out);
  if (d("on") || d("at")) r.type = x.on && x.at ? x.at : "disabled";
  if (d("fl") || d("cf") || d("ord")) { r.flag = str(x.fl) + arr(x.cf).map((c) => `<${c}>`).join("") + (str(x.ord).trim() ? `<order ${parseInt(x.ord) || 0}>` : ""); r.ableFlag = r.flag !== "g"; }
  return r;
}
const kindOf = (t) => { const e = str(t.effect?.[0]?.type); return e === "triggerlua" ? "lua" : e === "triggercode" ? "code" : /^v2/.test(e) || arr(t.effect).some((x) => /^v2/.test(str(x?.type))) ? "v2" : "v1"; };
const trIn = (t, s) => { const k = kindOf(t), c = k === "lua" || k === "code"; return { _s: s, n: str(t.comment), when: str(t.type), k, low: t.lowLevelAccess ? 1 : 0, code: c ? str(t.effect[0].code) : undefined, cond: clone(arr(t.conditions)), eff: c ? [] : clone(arr(t.effect)) }; };
function trPut(t, x, w) {
  const d = (k) => !w || js(x[k] ?? null) !== js(w[k] ?? null);
  if (d("n")) t.comment = str(x.n); if (d("when")) t.type = x.when; if (d("low")) { if (x.low) t.lowLevelAccess = true; else delete t.lowLevelAccess; }
  if (d("cond")) t.conditions = clone(arr(x.cond)); t.conditions ??= [];
  if (x.k === "lua" || x.k === "code") { if (d("code") || d("k")) t.effect = [{ ...(kindOf(t) === x.k ? t.effect[0] : {}), type: x.k === "lua" ? "triggerlua" : "triggercode", code: str(x.code) }]; }
  else if (d("eff") || d("k")) t.effect = clone(arr(x.eff));
  return t;
}

/* ── 채팅: 리스의 chats 순서, chatFolders, chatPage ── */
export const FOLD_COL = { red: "#ef7a7a", yellow: "#e2b04a", green: "#5cc7a5", blue: "#6aa5f5", indigo: "#7c9cff", purple: "#9a8cf0", pink: "#d983b5" };
const colIn = (c) => FOLD_COL[c] ?? "#8f98b8";
const hex = (c) => { const m = /^#?([0-9a-f]{6})$/i.exec(str(c)); return m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) : null; };
export function colOut(c) { const a = hex(c); if (!a) return FOLD_COL[c] ? c : "default"; let best = "default", at = 1e9; for (const [k, v] of [...Object.entries(FOLD_COL), ["default", "#8f98b8"]]) { const b = hex(v), n = a.reduce((s, x, i) => s + (x - b[i]) ** 2, 0); if (n < at) { at = n; best = k; } } return best; }
export function chatKeys(chats) { const seen = new Map(); return arr(chats).map((c, i) => { const k = str(c?.[SCOPE_FIELD]) || str(c?.id) || `#${i}`, n = seen.get(k) ?? 0; seen.set(k, n + 1); return n ? `${k}~${n}` : k; }); }
const said = (c) => arr(c?.message).filter((m) => m?.role === "char" && !m.isComment).length;
const lastAt = (c) => { const L = arr(c?.message); for (let i = L.length - 1; i >= 0; i--) if (Number(L[i]?.time) > 0) return Number(L[i].time); return Number(c?.lastDate) || 0; };
export function agoText(t, now = Date.now()) { if (!t) return "아직 안 했어요"; const m = (now - t) / 6e4, a = new Date(t), b = new Date(now), day = Math.round((new Date(b.getFullYear(), b.getMonth(), b.getDate()) - new Date(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5); return m < 2 ? "방금" : day < 1 ? "오늘" : day === 1 ? "어제" : day === 2 ? "그저께" : day < 7 ? `${day}일 전` : a.getFullYear() === b.getFullYear() ? `${a.getMonth() + 1}월 ${a.getDate()}일` : `${a.getFullYear()}년 ${a.getMonth() + 1}월`; }

/* ── 읽기 ── */
export function openShape(raw, { mod = false, colors = ["#7c9cff"], persona = (id) => id, now = Date.now() } = {}) {
  const K = mod ? "mod" : "bot", pool = new Map(); let n = 0;
  const tag = (o) => { const s = `s${n++}`; pool.set(s, o); return s; };
  const item = { _new: 0, name: str(raw.name) };
  for (const [k, r] of Object.entries(TEXT[K])) item[k] = str(raw[r]);
  for (const [k, r] of Object.entries(FLAG[K])) item[k] = raw[r] ? 1 : 0;
  if (mod) item.mcp = raw.mcp ? js(raw.mcp, null, 2) : ""; else { item.hi = arr(raw.alternateGreetings).map(str); item.ghi = str(arr(raw.groupOnlyGreetings)[0]); item.tags = arr(raw.tags).map(str); item.vars = str(raw.defaultVariables).split("\n").filter((l) => l.trim()).map((l) => { const i = l.indexOf("="); return i < 0 ? [l, ""] : [l.slice(0, i), l.slice(i + 1)]; }); }
  if (mod) item.tg = str(raw.customModuleToggle).split("\n").filter((l) => l.trim()).map((l) => { const [k = "", nm = "", t = "", ...o] = l.split("="); return [k, nm, t, o.join("="), ""]; });
  const lore = arr(raw[LIST[K].lore]), F = lore.filter(isFolder), byRid = new Map(lore.filter((l) => ridOf(l)).map((l) => [ridOf(l), l]));
  item.lof = F.map((f, i) => ({ _s: tag(f), id: folderIdOf(f), n: str(f.comment), col: f.extentions?.da_folder?.color ?? colors[i % colors.length], open: F.length < 6 }));
  const ids = new Set(item.lof.map((f) => f.id)), ctx = { tag, folder: (l) => { const p = parentOf(l); return p && ids.has(p) ? p : ""; }, name: (rid) => str(byRid.get(rid)?.comment) };
  item.lore = lore.filter((l) => l && !isFolder(l)).map((l) => loreIn(l, ctx));
  item.rx = arr(raw[LIST[K].rx]).map((r) => rxIn(r, tag(r))); item.tr = arr(raw[LIST[K].tr]).map((t) => trIn(t, tag(t)));
  if (!mod) {
    const keys = chatKeys(raw.chats), page = Math.max(0, raw.chatPage ?? 0);
    item.chf = arr(raw.chatFolders).map((f) => ({ id: f.id, n: str(f.name), col: colIn(f.color), open: !f.folded }));
    item.chat = arr(raw.chats).map((c, i) => [str(c.name) || `채팅 ${i + 1}`, said(c), agoText(lastAt(c), now), { _s: keys[i], id: keys[i].replace(/[^\w-]/g, "_"), now: i === page ? 1 : 0, f: item.chf.some((f) => f.id === c.folderId) ? c.folderId : "", me: c.bindedPersona ? persona(c.bindedPersona) : "", pid: str(c.bindedPersona) }]);
  }
  const at = new Map([...pool].map(([s, o]) => [o, s])), shape = { mod, item, pool, base: {}, gone: new Map(), alias: new Map(), n, order: lore.map((l) => at.get(l)).filter(Boolean) };
  for (const k of keysUsed(K)) shape.base[k] = clone(raw[k]);
  shape.chats = mod ? null : chatKeys(raw.chats);
  shape.was = clone(item);
  return shape;
}
const keysUsed = (K) => ["name", ...Object.values(TEXT[K]), ...Object.values(FLAG[K]), ...Object.values(LIST[K]), ...(K === "bot" ? ["alternateGreetings", "groupOnlyGreetings", "tags", "defaultVariables"] : ["customModuleToggle", "mcp"])];

/* ── 고친 것 옮기기 ── */
const CHATK = ["chat", "chf"], same = (a, b) => js(a ?? null) === js(b ?? null), chatSig = (it) => js([arr(it.chf), arr(it.chat).map((x) => [x[0], x[3]?._s, x[3]?.now ? 1 : 0, x[3]?.f ?? "", x[3]?.pid ?? ""])]);
const loreSig = (L) => arr(L).map((x) => [x[0], x[1], x[2], x[3], normO(x[4]), x[4]?._s]);
export function shapeDirty({ item, was, mod }) { if (!mod && chatSig(item) !== chatSig(was)) return true; for (const k of Object.keys(was)) { if (CHATK.includes(k) || k === "_new") continue; if (k === "lore" ? !same(loreSig(item.lore), loreSig(was.lore)) : k === "rx" ? !same(rxSig(item.rx), rxSig(was.rx)) : k === "lof" ? !same(lofSig(item.lof), lofSig(was.lof)) : !same(item[k], was[k])) return true; } return false; }
const rxSig = (L) => arr(L).map(({ t, want, ...r }) => ({ ...r, cf: arr(r.cf), ord: str(r.ord) })), lofSig = (L) => arr(L).map(({ open, ...f }) => f);

// 방금 읽은 것(fresh)에 고친 칸을 옮긴 새 값을 돌려준다. fresh는 건드리지 않는다. sync(lore): 규칙 머리글 맞추기(편집기와 같은 것)
export function applyShape(fresh, shape, { sync = null } = {}) {
  const { item, was, pool, mod } = shape, K = mod ? "mod" : "bot", out = { ...fresh }, next = { tags: [] };
  const put = (k, v) => { if (!same(fresh[k], shape.base[k]) && !(fresh[k] == null && shape.base[k] == null)) throw new ShapeConflict(KO[k] ?? "글"); out[k] = v; };
  if (item.name !== was.name) put("name", item.name);
  for (const [k, r] of Object.entries(TEXT[K])) if (item[k] !== was[k]) put(r, str(item[k]));
  for (const [k, r] of Object.entries(FLAG[K])) if (!!item[k] !== !!was[k]) put(r, !!item[k]);
  if (mod) {
    if (str(item.mcp) !== str(was.mcp)) { let v; if (str(item.mcp).trim()) { try { v = JSON.parse(item.mcp); } catch { throw new Error("MCP 설정의 JSON 모양이 맞지 않아 저장하지 않았어요."); } } put("mcp", v); }
    if (!same(item.tg, was.tg)) put("customModuleToggle", arr(item.tg).map(([k, nm, t, o]) => [k, nm, t, o].map(str).join("=").replace(/=+$/, "")).join("\n"));
  } else {
    if (!same(item.hi, was.hi)) put("alternateGreetings", arr(item.hi).map(str));
    if (item.ghi !== was.ghi) { const L = arr(fresh.groupOnlyGreetings); put("groupOnlyGreetings", item.ghi ? [item.ghi, ...L.slice(1)] : L.slice(1)); }
    if (!same(item.tags, was.tags)) put("tags", arr(item.tags).filter(Boolean));
    if (!same(item.vars, was.vars)) put("defaultVariables", arr(item.vars).filter(([k, v]) => k || v).map((x) => x.join("=")).join("\n"));
  }
  // 목록: 이름표(_s)로 원래 것을 찾고, 두 번째로 나온 이름표는 똑같이 하나 더 만든 것
  const take = (get, blank) => { const used = new Set(); return (x) => { const s = get(x), src = s && pool.get(s), copy = !!src && used.has(s); if (src) used.add(s); return { raw: src ? clone(src) : blank(), s: src && !copy ? s : null, copy }; }; };
  const wasBy = (L, get) => new Map(arr(L).map((x) => [get(x), x]));
  const lk = LIST[K];
  if (!same(rxSig(item.rx), rxSig(was.rx))) { const g = (x) => x._s, t = take(g, () => ({ comment: "", in: "", out: "", type: "editdisplay", flag: "g", ableFlag: false })), W = wasBy(was.rx, g); put(lk.rx, arr(item.rx).map((x) => { const { raw, s } = t(x), r = rxPut(raw, x, W.get(x._s)); next.tags.push([x, "_s", s, r]); return r; })); }
  if (!same(item.tr, was.tr)) { const g = (x) => x._s, t = take(g, () => ({ comment: "", type: "manual", conditions: [], effect: [] })), W = wasBy(was.tr, g); put(lk.tr, arr(item.tr).map((x) => { const { raw, s } = t(x), r = trPut(raw, x, W.get(x._s)); next.tags.push([x, "_s", s, r]); return r; })); }
  if (!same(loreSig(item.lore), loreSig(was.lore)) || !same(lofSig(item.lof), lofSig(was.lof))) {
    const g = (x) => x[4]?._s, t = take(g, NEWL), W = wasBy(was.lore, g), WF = wasBy(was.lof, (f) => f._s), rows = arr(item.lore).map((x) => { const { raw, s, copy } = t(x); if (copy && raw.extentions?.da_rid) { raw.extentions = { ...raw.extentions, da_rid: newId() }; if (raw.id) raw.id = newId(); } return { x, raw, s }; });
    const folds = arr(item.lof).map((f) => { const src = pool.get(f._s), w = WF.get(f._s), e = src ? clone(src) : { ...NEWL(), extentions: { da_folder: { id: newId(), color: f.col } } }; if (!src || f.n !== w?.n) e.comment = f.n; if (src && f.col !== w?.col && isDuskFolder(e)) e.extentions = { ...e.extentions, da_folder: { ...e.extentions.da_folder, color: f.col } }; return { f, e, src }; });
    const fid = new Map(folds.map(({ f, e }) => [f.id, e])), all = [...folds.map((q) => q.e), ...rows.map((q) => q.raw)];
    const env = { all, rid: (n) => { if (!str(n).trim()) return null; const q = rows.find((r) => str(r.x[0]).trim() === str(n).trim()); return q ? enableRule(q.raw, all) : null; } };
    for (const q of rows) { lorePut(q.raw, q.x, W.get(g(q.x)), env); const to = str(q.x[4]?.f), fr = str(W.get(g(q.x))?.[4]?.f); if (to !== fr || to && !fid.has(to)) { const e = fid.get(to); delete q.raw.folder; if (q.raw.extentions?.da_parent) { q.raw.extentions = { ...q.raw.extentions }; delete q.raw.extentions.da_parent; } if (e) { if (isDuskFolder(e)) q.raw.extentions = { ...q.raw.extentions, da_parent: folderIdOf(e) }; else q.raw.folder = e.key; } } }
    const sig = (it) => js([arr(it.lof).map((f) => f._s ?? f.id), arr(it.lore).map((x) => [x[4]?._s, x[4]?.f ?? ""])]); let L;
    if (sig(item) === sig(was)) { const by = new Map([...folds.map((q) => [q.f._s, q.e]), ...rows.map((q) => [q.s, q.raw])]); L = shape.order.map((s) => by.get(s)).filter(Boolean); }
    if (!L) { L = []; const seen = new Set(); for (const { f, e } of folds) { L.push(e); for (const q of rows) if (q.x[4]?.f === f.id) { L.push(q.raw); seen.add(q); } } for (const q of rows) if (!seen.has(q)) L.push(q.raw); }
    // 지운 폴더 안의 폴더는 밖으로
    const live = new Set(L.map(folderIdOf).filter(Boolean)); for (const l of L) { const p = parentOf(l); if (p && !live.has(p)) { delete l.folder; if (l.extentions?.da_parent) { l.extentions = { ...l.extentions }; delete l.extentions.da_parent; } } }
    sync?.(L); put(lk.lore, L);
    for (const { f, e } of folds) next.tags.push([f, "_s", pool.has(f._s) ? f._s : null, e, folderIdOf(e)]); for (const q of rows) next.tags.push([q.x[4] ??= {}, "_s", q.s, q.raw]); next.lore = L;
  }
  if (!mod && chatSig(item) !== chatSig(was)) {
    const keys = chatKeys(fresh.chats), idx = new Map(keys.map((k, i) => [k, i])), at = { get: (k) => idx.get(k) ?? idx.get(shape.alias.get(k)) }; if (!same(keys, shape.chats)) throw new ShapeConflict("채팅 목록");
    const used = new Set(), W = new Map(was.chat.map((x) => [x[3]._s, x])), page = keys[Math.max(0, fresh.chatPage ?? 0)], had = was.chat.find((x) => x[3].now)?.[3]._s;
    const L = arr(item.chat).map((x) => {
      const o = x[3] ??= {}, s = o._s, i = at.get(s), copy = s && used.has(s), src = i != null ? fresh.chats[i] : s ? shape.gone.get(s) : null; let c;
      if (src && !copy) { used.add(s); c = { ...src }; if (!c[SCOPE_FIELD] && !c.id) c[SCOPE_FIELD] = String(i ?? newId()); }   // id 없는 채팅은 번호가 기억의 열쇠라, 옮기기 전에 이름표를 남긴다
      else if (src) { c = clone(src); c.id = newId(); delete c[SCOPE_FIELD]; } else c = { message: [], note: "", name: "", localLore: [], id: newId(), fmIndex: -1 };
      const w = !copy && W.get(s); if (!w || x[0] !== w[0]) c.name = x[0]; if (!w || str(o.f) !== str(w[3].f)) { if (o.f) c.folderId = o.f; else delete c.folderId; } if (!w || str(o.pid) !== str(w[3].pid)) { if (o.pid) c.bindedPersona = o.pid; else delete c.bindedPersona; }
      return { x, c, s: copy ? null : s };
    });
    if (!L.length) throw new Error("마지막 채팅은 지울 수 없어요.");
    for (const k of keys) if (!used.has(k)) shape.gone.set(k, fresh.chats[at.get(k)]);
    out.chats = L.map((q) => q.c);
    const want = item.chat.find((x) => x[3]?.now)?.[3]?._s, keep = want === had && used.has(page) ? page : null;
    out.chatPage = Math.max(0, keep ? L.findIndex((q) => q.s === keep) : L.findIndex((q) => q.x[3].now));
    if (js(item.chf) !== js(was.chf)) { const B = new Map(arr(fresh.chatFolders).map((f) => [f.id, f])), WF = new Map(arr(was.chf).map((f) => [f.id, f])); out.chatFolders = arr(item.chf).map((f) => { const b = B.get(f.id), w = WF.get(f.id); return { ...(b ?? {}), id: f.id, name: f.n, color: b && w?.col === f.col ? b.color : colOut(f.col), folded: !f.open }; }); }
    next.chats = L;
  }
  // 새 줄에 이름표를 붙인다. 저장이 실패해도 다음에 그대로 다시 할 수 있게, 원래 것도 같이 적어 둔다
  for (const [o, k, s, raw, id] of next.tags) { const t = s ?? `s${shape.n++}`; o[k] = t; if (!s) pool.set(t, raw); next.pool ??= new Map(); next.pool.set(t, raw); if (id && o.id !== id) { for (const x of item.lore) if (x[4]?.f === o.id) x[4].f = id; o.id = id; } }
  if (next.chats) { const ks = chatKeys(out.chats); next.chats.forEach((q, i) => { const old = q.x[3]._s; if (old !== ks[i]) { if (q.s) shape.alias.set(ks[i], old); else shape.gone.set(ks[i], q.c); q.x[3]._s = ks[i]; } }); next.keys = ks; }
  next.at = clone(item);
  return { out, next, changed: Object.keys(out).filter((k) => out[k] !== fresh[k]) };
}
// 저장이 끝난 뒤: 화면이 들고 있는 item은 그대로 두고(저장하는 사이 더 고쳤을 수 있다), 다음 비교의 기준만 저장한 것으로
export function settleShape(shape, { out, next }) {
  for (const [t, raw] of next.pool ?? []) shape.pool.set(t, raw);
  if (next.lore) { const by = new Map([...shape.pool].map(([s, o]) => [o, s])); shape.order = next.lore.map((o) => by.get(o)); }
  if (next.keys) { for (const k of next.keys) shape.gone.delete(k); shape.alias.clear(); shape.chats = next.keys; }
  for (const k of keysUsed(shape.mod ? "mod" : "bot")) shape.base[k] = clone(out[k]);
  shape.was = next.at;
}
