// '달' 채팅 테마의 데이터 쪽: 이전 화면(screens/chattheme.js, themebuilder.js, themestudio.js)과 같은 저장소와 같은 함수를 쓴다.
import * as T from "../../data/themes.js";
import * as B from "../../data/themebuilder.js";
import { mockDoc } from "../screens/themestudio.js";

export function createThemeFeed(ctx, { changed, ai }) {
  let D = null, doc = null, here = "risu";
  const L = () => D.themes[D.target], save = () => T.saveThemes(ctx.api, D), pal = (c) => B.makePalette(c.accent, c.mode, c.vivid);
  const find = (id) => { for (const k of T.TARGET_IDS) { const t = D.themes[k].find((x) => x.id === id); if (t) return t; } return null; };
  const build = (d) => { const base = d.id ? structuredClone(find(d.id) ?? null) : null, t = d.c ? B.buildTheme(d.c, D.target, base) : { ...structuredClone(d.t) }; if (base) t.id = base.id; t.name = d.n || t.name; return t; };
  const view = (t) => { const c = t.builder ? B.normalizeChoice(t.builder) : null; return { id: t.id, n: t.name, on: D.active[t.target] === t.id, bg: c ? pal(c).bg : t.tokens.bg, a: c?.accent ?? t.tokens.accent, c, t: c ? null : structuredClone(t) }; };
  const out = () => changed({ ct: { L: L().map(view), target: D.target, here, targets: T.TARGET_IDS.map((k) => [k, T.TARGETS[k].label]) } });
  const run = (m) => ai.run("테마 만들기", m);
  return {
    kit: { styles: B.STYLES.map((s) => ({ id: s.id, n: s.name, d: s.desc, deco: s.deco.map((x) => [x.id, x.name]) })), avatars: B.AVATARS, fonts: B.FONTS.map((f) => [f.id, f.name]), widths: B.WIDTHS.map(([k, n]) => [k, n]), dials: B.DIALS, tokens: T.TOKENS },
    load: async () => { D = await T.loadThemes(ctx.api); doc = (await ctx.api.getRootDocument?.().catch(() => null)) ?? null; here = await T.detectTarget(doc, ctx.api); D.target ??= here; out(); },
    fresh: (style = "letter") => { const c = B.defaultChoice(style); return { id: null, n: `${B.styleById(style).name} 테마`, c, t: null }; }, style: (c, id, keep) => { const d = B.defaultChoice(id), { aiCss, ...r } = c; return keep ? { ...r, style: id, deco: d.deco } : { ...d, vivid: c.vivid, round: c.round, space: c.space, avatar: c.avatar, font: c.font }; },
    look: (d) => (d.c ? { bg: pal(d.c).bg, a: d.c.accent } : { bg: d.t.tokens.bg, a: d.t.tokens.accent }), doc: (d) => mockDoc(build(d)), raw: (d) => { const t = build(d); delete t.builder; return t; }, css: (d) => T.compileCss(build(d)),
    lint: (css, html) => [...T.lintCss(css).map((e) => `CSS ${e.line}줄: ${e.msg}`), ...T.lintHtml(html).map((e) => `HTML: ${e.msg}`)],
    put: async (d) => { const t = build(d), A = L(), i = A.findIndex((x) => x.id === t.id); i >= 0 ? (A[i] = t) : A.push(t); await save(); if (D.active[t.target] === t.id) await T.applyToDocument(doc, t).catch(() => {}); out(); return t.id; },
    far: (id) => { const t = find(id); return t && t.target !== here ? [T.TARGETS[here].label, T.TARGETS[t.target].label] : null; },
    use: async (id) => { const t = find(id); if (t.target !== here) D.forceApply = true; D.active[t.target] = t.id; await save(); const ok = await T.applyToDocument(doc, t).catch(() => false); out(); return ok; },
    off: async () => { D.active[D.target] = null; D.forceApply = false; await save(); await T.applyToDocument(doc, null).catch(() => {}); out(); },
    target: async (k) => { D.target = k; await save(); out(); },
    name: async (id, n) => { find(id).name = n; await save(); out(); }, dup: async (id) => { const t = T.duplicateTheme(find(id)); L().push(t); await save(); out(); },
    del: async (id) => { const t = find(id), A = D.themes[t.target], i = A.indexOf(t), on = D.active[t.target] === id; A.splice(i, 1); if (on) { D.active[t.target] = null; await T.applyToDocument(doc, null).catch(() => {}); } await save(); out(); return async () => { A.splice(i, 0, t); if (on) { D.active[t.target] = id; await T.applyToDocument(doc, t).catch(() => {}); } await save(); out(); }; },
    code: (d) => B.shareCode(d.c, d.n), file: (d) => { const t = build(d); return [`${t.name}.${t.target}.dtheme.json`, T.exportTheme(t)]; },
    inCode: async (s) => { const r = B.readShareCode(s), t = B.buildTheme(r.choice, D.target); if (r.name) t.name = r.name; L().push(t); await save(); out(); return t.name; },
    inFile: async (s) => { const r = T.parseThemeFile(s); if (!r.theme) throw new Error(r.error); D.themes[r.theme.target].push(r.theme); D.target = r.theme.target; await save(); out(); return r.theme.name; },
    photo: async (f) => { const b = await createImageBitmap(f), k = Math.min(1, 160 / Math.max(b.width, b.height)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(b.width * k)); c.height = Math.max(1, Math.round(b.height * k)); const g = c.getContext("2d"); g.drawImage(b, 0, 0, c.width, c.height); const a = B.pickAccentFromPixels(g.getImageData(0, 0, c.width, c.height).data); if (!a) throw new Error("뚜렷한 색을 찾지 못했어요"); return a; },
    make: async (want, how, c) => { if (how === "pick") return B.aiChoose(want, run); const r = await B.aiChoose(want, run).catch(() => null), base = r ? { ...r.choice, avatar: "style" } : { ...c }; return { choice: { ...base, aiCss: await B.aiStyle(B.aiStylePrompt(want, base), run) }, name: r?.name ?? "" }; },
    fix: async (want, c) => ({ ...c, aiCss: await B.aiStyle(B.aiEditPrompt(want, B.currentStyleCss(c)), run) }),
    probe: (d) => T.probeSelectors(doc, build(d).selectors), sel0: () => ({ ...T.TARGETS[D.target].selectors }),
    other: async (id) => { const t = find(id), k = T.TARGET_IDS.find((x) => x !== t.target); D.themes[k].push(T.copyTokensTo(t, k)); await save(); out(); return T.TARGETS[k].label; },
    toRisu: async (id) => { const t = find(id), was = await T.writeToDatabase(ctx.api, t); D.dbBackup = { ...D.dbBackup, [t.target]: was }; await save(); return () => T.restoreDatabase(ctx.api, t.target, was); }, risuBack: () => D.dbBackup?.[D.target] ?? null, fromRisu: () => T.restoreDatabase(ctx.api, D.target, D.dbBackup[D.target]),
  };
}
