// 옆 목록의 왼쪽 위 메뉴: 리스는 플러그인이 등록한 항목을 그림만 그리고 이름은 화면 어디에도 안 적는다(세 리스 모두, 12-25).
// 그림을 보고 어느 플러그인의 버튼인지 찾아 이름을 돌려준다. 확실하지 않으면 "" → 화면에는 "플러그인"이라고만 나온다(틀린 이름보다 낫다).
export const NAME_ATTR = "x-dk-name", POP = ".hamburger-menu,.risu-sidebar-popout";
const flat = (s) => String(s).replace(/&quot;|&#34;|[\s"'`\\]+/g, "").replace(/&amp;/g, "&");
/** 그림 하나를 알아볼 표시들: 선 모양(d·points), 그림 주소, 그림 글자 */
export function marks(html) {
  const s = String(html ?? ""), out = [...s.matchAll(/\s(?:d|points|src)="([^"]{4,})"/g)].map((m) => flat(m[1]).slice(0, 240)), text = flat(s.replace(/<[^>]*>/g, "")).slice(0, 24);
  return [...new Set(text ? [...out, text] : out)];
}
/** 메뉴 안의 항목들: 플러그인이 넣은 것은 그림이 <div>로 한 번 싸여 있다 */
export const entries = (html) => [...String(html ?? "").matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)].filter((m) => /class="[^"]*\bico\b/.test(m[1])).map((m, i) => ({ at: i + 1, plug: /^\s*(?:<!--[\s\S]*?-->\s*)*<div\b/.test(m[2]), marks: marks(m[2]) }));

/** 여는 괄호 자리부터 짝이 맞는 데까지(따옴표 안은 건너뛴다). 너무 길면 자른다 */
function span(s, i, max = 20000) { let d = 0, q = ""; for (let j = i; j < s.length && j < i + max; j++) { const c = s[j]; if (q) { if (c === "\\") j++; else if (c === q) q = ""; continue; } if (c === '"' || c === "'" || c === "`") q = c; else if (c === "(" || c === "{" || c === "[") d++; else if ((c === ")" || c === "}" || c === "]") && !--d) return s.slice(i, j + 1); } return s.slice(i, i + max); }
const TEXT = /^(["'`])((?:\\.|(?!\1)[\s\S])*)\1/, ID = /^[A-Za-z_$][\w$]*(?=\s*[,})])/;
/** 코드에서 key: 값. 글자 그대로면 그 글, 이름표면 그 이름표에 넣은 글을 찾아본다 */
function valueOf(arg, key, code) {
  const m = new RegExp(`[{,]\\s*["']?${key}["']?\\s*(:|(?=[,}]))\\s*`).exec(arg); if (!m) return ""; const rest = m[1] ? arg.slice(m.index + m[0].length) : `${key},`, t = TEXT.exec(rest); if (t) return t[2].includes("${") ? "" : t[2];
  const id = ID.exec(rest)?.[0]; if (!id) return ""; const d = new RegExp(`(?:^|[^\\w$.])${id.replace(/\$/g, "\\$")}\\s*=\\s*(?=["'\`])`, "g"); let x; const all = new Set(); while ((x = d.exec(code)) && all.size < 4) { const v = TEXT.exec(code.slice(x.index + x[0].length, x.index + x[0].length + 20000)); if (v && !v[2].includes("${")) all.add(v[2]); } return all.size === 1 ? [...all][0] : "";
}
/** 플러그인 하나가 메뉴에 넣는 버튼들 */
export function buttonsOf(p) {
  const code = String(p?.script ?? ""), out = []; if (p?.enabled === false || !code.includes("hamburger")) return out; const name = String(p.displayName || p.name || "").trim();
  for (const m of code.matchAll(/\.registerButton(?:\?\.)?\s*\(\s*(?=\{)/g)) { const arg = span(code, m.index + m[0].length); if (!/["'`]?location["'`]?\s*:\s*["'`]hamburger/.test(arg)) continue; out.push({ plugin: name, name: valueOf(arg, "name", code).trim(), icon: flat(valueOf(arg, "icon", code)) }); }
  return out.length ? out : [{ plugin: name, name: "", icon: "" }];
}
/** items: entries()의 plug인 것들, plugins: 리스의 플러그인 목록, own: 이미 아는 버튼 [{name, icon}] → 항목마다 이름(모르면 "") */
export function nameThem(items, plugins, own = []) {
  const out = items.map(() => ""), hit = (icon, ms) => ms.length > 0 && !!icon && ms.every((x) => icon.includes(x)), put = (i, b) => { out[i] = [...(b.name || b.plugin)].slice(0, 28).join(""); };
  const mine = own.map((o) => ({ ...o, icon: flat(o.icon) })); items.forEach((it, i) => { const o = mine.find((x) => hit(x.icon, it.marks)); if (o) put(i, o); });
  const list = (plugins ?? []).map((p) => ({ code: null, p, left: buttonsOf(p) })).map((x) => (own.some((o) => x.left.some((b) => b.name === o.name || b.plugin === o.name)) ? { ...x, left: x.left.filter((b) => b.icon && !own.some((o) => o.name === b.name)) } : x)).filter((x) => x.left.length);   // Dusk 코드에는 온갖 그림이 들어 있어서 그림이 있다는 것만으로는 Dusk 것이라 하지 않는다
  const one = (i, found) => { if (found.length !== 1) return false; const [x, b] = found[0]; put(i, b); x.left = x.left.filter((y) => y !== b); return true; }, open = () => items.map((_, i) => i).filter((i) => !out[i]);
  // 1) 등록할 때 쓴 그림과 똑같은 것  2) 그 플러그인 코드에만 있는 그림  3) 하나씩만 남은 것
  for (const i of open()) one(i, list.flatMap((x) => x.left.filter((b) => hit(b.icon, items[i].marks)).map((b) => [x, b])));
  for (const i of open()) { const ms = items[i].marks; if (ms.length) one(i, list.filter((x) => x.left.some((b) => !b.icon) && hit((x.code ??= flat(x.p.script)), ms)).map((x) => { const b = x.left.filter((y) => !y.icon); return [x, b.length === 1 ? b[0] : { ...b[0], name: "" }]; })); }
  const last = open(), rest = list.flatMap((x) => x.left.map((b) => [x, b])); if (last.length === 1) one(last[0], rest); return out;
}

/** 메뉴가 열릴 때마다 이름을 붙인다. 한 번 찾은 그림은 기억해 두고, 처음 보는 그림이 있을 때만 플러그인 목록을 읽는다 */
export function createNamer({ page, plugins, own = [], log = () => {} }) {
  const known = new Map(), tried = new Map(); let busy = false;
  return async function name() {
    if (busy) return 0; busy = true;
    try {
      const menu = await (await page())?.querySelector(POP); if (!menu) return 0; const all = entries(await menu.getInnerHTML()).filter((x) => x.plug); if (!all.length) return 0; const key = (x) => x.marks.join("|") || `#${x.at}`; let n = 0;
      const put = async () => { for (const x of all) { const v = known.get(key(x)); if (!v || x.done) continue; const e = await menu.querySelector(`.ico:nth-of-type(${x.at})`); if (!e) continue; await e.setAttribute(NAME_ATTR, v); x.done = true; n++; } };
      await put(); const miss = all.filter((x) => !known.has(key(x)) && Date.now() - (tried.get(key(x)) ?? 0) > 60000); if (!miss.length) return n;
      const got = nameThem(all, await plugins(), own); all.forEach((x, i) => { tried.set(key(x), Date.now()); if (got[i] && x.marks.length) known.set(key(x), got[i]); }); await put(); return n;
    } catch (e) { log("메뉴 이름", e?.message ?? e); return 0; } finally { busy = false; }
  };
}
