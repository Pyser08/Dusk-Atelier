// '달' 그림 만들기의 데이터 쪽: 에셋 제작 애드온(sdstudio)의 스튜디오를 화면 없이 켜고, 그 자료와 그리기를 그대로 쓴다.
import { loadCharacters } from "../../data/modules.js";
export function createPixFeed(ctx, { changed, ai }) {
  let L = null, T = null, list = [], q = 0, seen = new Map(), opening = null;
  const V = () => ctx.ext?.get("svc", "sdstudio") ?? null, S = () => L.S, P = () => L.S.P, pr = () => L.S.proj, set = (p, o) => { S().set(p, o); };
  const words = (sc) => sc.slots.map((s) => s.filter((x) => x.on !== false).map((x) => x.prompt).filter(Boolean).join(" / ")).filter(Boolean).join(" + ");
  const out = () => {
    if (!V()) return changed({ sd: { has: false } });
    if (!L) return changed({ sd: { has: true, list, t: T } });
    const p = pr(), s = p.settings, sets = P().setsOf(p);
    changed({ sd: { has: true, ready: true, list, t: T,
      ch: p.chars.map((c) => ({ id: c.id, n: c.name, p: c.prompt, sc: c.scenes.map((x) => ({ id: x.id, n: x.name, w: words(x), k: x.slots.length, z: x.size, r: x.reserve, im: P().sortedImages(x).map((i) => ({ p: i.path, f: i.fav, s: i.seed, w: i.w, h: i.h, d: i.sent, q: i.prompt })) })) })),
      top: s.top, back: s.back, neg: s.neg, seed: s.seed, size: s.size, model: s.sampling.model, steps: s.sampling.steps, scale: s.sampling.scale, n: s.reserveDefault,
      lib: p.pieces.map((l) => ({ n: l.name, L: l.pieces.map((x) => ({ n: x.name, p: x.prompt })) })), sets: sets.list.map((x) => [x.id, x.name]), set: sets.active,
      job: L.q.running ? { d: L.q.done, t: L.q.total, r: L.q.retry, e: L.q.lastErr } : L.q.stopping ? { stop: 1 } : null, put: S().prefs.putSlot, fmt: S().prefs.putFormat } });
  };
  const later = () => { if (!q) q = setTimeout(() => { q = 0; out(); }, 60); };
  const open = async (t) => { if (L && T?.id === t.id) return out(); L?.end(); L = null; T = t; out(); const idx = t.kind === "character" ? (await loadCharacters(ctx.api)).list.findIndex((c) => c?.chaId === t.id) : undefined; if (idx === -1) throw new Error("봇을 찾지 못했어요"); const l = await V().open(ctx, { kind: t.kind, id: t.id, index: idx }, { quiet: true, onChange: later }); if (T !== t) { l.end(); return; } L = l; out(); };
  const at = (cid, sid) => P().sceneOf(pr(), cid, sid);
  return {
    kit: () => V() ?? {}, open, out,
    load: () => (opening ??= (async () => {
      if (!V()) return out();
      if (!list.length) { const [{ list: C }, M, now] = await Promise.all([loadCharacters(ctx.api), ctx.svc.load({ fresh: false }).then((r) => r.entries, () => []), ctx.api.getCurrentCharacterIndex().catch(() => -1)]); list = [...C.filter((c) => c?.chaId && !c.trashTime && c.type !== "group").map((c) => ({ kind: "character", id: c.chaId, n: c.name })), ...M.map((e) => ({ kind: "module", id: e.module.id, n: e.module.name }))]; T ??= list.find((x) => x.id === C[now]?.chaId) ?? list[0] ?? null; }
      if (T && !L) await open(T); else out();
    })().finally(() => { opening = null; })),
    pic: async (p) => { if (seen.has(p)) return seen.get(p); const u = await ctx.assets.thumb(p, "png").catch(() => null); if (u) seen.set(p, u); return u; }, big: (p) => S().url(p),
    char: (n) => { set(P().addChar(pr(), { name: n })); return pr().chars.at(-1).id; }, charSet: (id, o) => set(P().updateChar(pr(), id, o)), charDel: (id) => { const w = pr(); set(P().removeChar(w, id)); return () => set(w); },
    scene: (cid, n, prompt) => { set(P().addScene(pr(), cid, { name: P().uniqueSceneName(P().charOf(pr(), cid), n), prompt })); return P().charOf(pr(), cid).scenes.at(-1).id; },
    sceneSet: (cid, sid, o) => set(P().updateScene(pr(), cid, sid, o)), words: (cid, sid, t) => set(P().setSlots(pr(), cid, sid, String(t).split("+").map((s) => s.split("/").map((x) => ({ prompt: x.trim() })).filter((x) => x.prompt)).filter((s) => s.length))),
    copy: (cid, sid) => set(P().duplicateScene(pr(), cid, sid)), del: (cid, sid) => { const w = pr(); set(P().removeScenes(w, cid, [sid])); return () => set(w); },
    more: (L2, t) => { let p = pr(); for (const [c, s] of L2) p = P().setSlots(p, c, s, [...P().sceneOf(p, c, s).slots, [{ prompt: t }]]); const w = pr(); set(p); return () => set(w); },
    emo: (cid) => { const have = new Set(P().charOf(pr(), cid).scenes.map((s) => s.name.toLowerCase())); let p = pr(), n = 0; for (const [a, b] of V().EMOTIONS) if (!have.has(a)) { p = P().addScene(p, cid, { name: a, prompt: b }); n++; } set(p); return n; },
    need: async () => !(await V().sd.getToken()), token: (t) => V().sd.setToken(t),
    draw: (cid, sid, n) => { let p = pr(); if (sid) p = P().setReserve(p, cid, sid, Math.max(1, n)); else for (const c of p.chars) if (!cid || c.id === cid) for (const s of c.scenes) if (!s.reserve) p = P().setReserve(p, c.id, s.id, p.settings.reserveDefault); set(p); if (!L.q.running) L.run(); }, stop: () => L.stop(),
    count: () => P().planJobs(pr()).length, img: (cid, sid, p, o) => set(P().setImage(pr(), cid, sid, p, o)), imgDel: (cid, sid, p) => { const w = pr(); set(P().removeImages(w, cid, sid, [p])); return () => set(w); },
    again: (it) => L.derive({ cid: it.c, sid: it.s, path: it.p }, "img2img", { strength: .5, noise: 0 }), put: (I) => L.put(I.map((x) => ({ path: x.p, name: x.n, cid: x.c, sid: x.s }))),
    cfg: (o) => set(P().setSettings(pr(), o)), samp: (o) => set(P().setSettings(pr(), { sampling: { ...pr().settings.sampling, ...o } })), pref: async (o) => { Object.assign(S().prefs, o); await V().sd.setPrefs(o); out(); }, setGo: (id) => set(P().switchSet(pr(), id)),
    lib: (n, L2, was) => { const p = pr(), A = p.pieces.filter((x) => x.name !== was && x.name !== n), old = p.pieces.find((x) => x.name === was); set({ ...p, pieces: L2 ? [...A, { ...(old ?? {}), name: n, pieces: L2.map((x) => ({ ...(old?.pieces.find((y) => y.name === x.name) ?? {}), ...x })) }] : A }); return () => set(p); },
    test: (cid, sid) => { const p = pr(), s = p.settings, c = P().charOf(p, cid); return [V().buildPrompt({ top: s.top, own: P().ownPrompt(p, c), middle: P().middleFor(at(cid, sid), 0), back: s.back }, p.pieces), V().buildNegative(s.neg, p.pieces)]; },
    plan: async (want) => { const t = await ai.run("그림 장면 짜기", [{ role: "system", content: 'You plan image scenes (expressions, poses, situations) for one character. Reply with ONE JSON array only, no prose: [{"name":"short Korean or English scene name","prompt":"comma separated danbooru style English tags for expression, pose, place"}]. Do not describe the character\'s looks. 1 to 24 items, exactly as many as asked. Keep every scene suitable for all ages.' }, { role: "user", content: String(want).slice(0, 1500) }]), a = t.indexOf("["), b = t.lastIndexOf("]"); let A; try { A = JSON.parse(t.slice(a, b + 1)); } catch { throw new Error("답을 읽지 못했어요. 다시 해 보세요"); } A = A.filter((x) => x?.name && x?.prompt).slice(0, 24); if (!A.length) throw new Error("장면을 받지 못했어요"); return A.map((x) => ({ n: String(x.name).slice(0, 60), p: String(x.prompt).slice(0, 600) })); },
    full: () => { L.reopen(); },
  };
}
