// 게이지 서비스: 정의(idx.gauges[chaId]) · 값/이력(folder.gauge) 저장, AI 설계, 분석에 얹기, 채팅 표시용 보기.
import { pushBox } from "./latebox.js";
import { createBoxPlacer } from "./boxplace.js";
import { runAITask } from "../engine/runai.js";
import { parseJson } from "../engine/memoryprompt.js";
import { knownPeople } from "../engine/memoryapply.js";
import { headKey, tailKey, matchRecord } from "../engine/lorelog.js";
import { gaugeBoxHtml } from "../engine/gaugeview.js";
import * as G from "../engine/gauge.js";

const DESIGN_RULES = [
  "You design ONE trackable gauge for a roleplay memory system. Return ONE JSON object only:",
  '{"name":"","desc":"","min":0,"max":10,"init":0,"step":3,"measure":"what to look at in each response (<=300 chars)","rule":"how the value moves, with examples (<=300 chars)","update":"how to write the per-person change: integer delta, |delta|<=step, evidence required (<=300 chars)","look":{"hue":0-359,"shape":"orb|ring|bar|ticks","icon":"1 emoji","c1":"#hex gradient start","c2":"#hex gradient end","text":"#hex title color","card":"inline CSS for the card: background, border, border-radius, box-shadow...","fill":"inline CSS for the filled part: box-shadow, filter, border...","track":"inline CSS for the empty track"}}',
  "Keep the user's name and description. Pick a range that fits (small integer scale 0-10 or 0-100). The gauge applies to individual people; no formulas that reference other gauges. Design the look yourself so it is original, vivid and fits the meaning (mood, element, season...). `card`/`fill`/`track` are semicolon-separated CSS declarations only (allowed: background, border, border-radius, box-shadow, text-shadow, filter, opacity, outline, clip-path polygon, padding); no url(), var(), or comments. Use dark translucent cards so text stays readable.",
  "If `scope` is \"all\", the gauge is shared by every person: write desc/measure/rule/update generically (\"this person\"), never naming or describing one specific person. Otherwise write them for the listed people only."
].join("\n");

export function createGaugeService(api, { store, log = () => {}, call = null, current = null } = {}) {
  const run = call ?? ((msgs, pick, signal) => runAITask("인물 게이지", api, msgs, pick, signal));
  const gx = (idx, chaId) => idx.gauges?.[chaId] ?? { defs: [], sug: G.newSuggestState(), chats: {} };
  const ensure = (idx, chaId) => { idx.gauges ??= {}; const g = (idx.gauges[chaId] ??= { defs: [], sug: G.newSuggestState(), chats: {} }); g.sug ??= G.newSuggestState(); g.chats ??= {}; return g; };

  const getDefs = async (chaId) => gx(await store.getIndex(), chaId).defs;
  const getSuggest = async (chaId) => gx(await store.getIndex(), chaId).sug;
  const setDefs = (chaId, fn) => store.updateIndex((idx) => { const g = ensure(idx, chaId); g.defs = fn(g.defs) ?? g.defs; view = null; defsAny = null; return g.defs; });

  async function addDef(chaId, raw) {
    return setDefs(chaId, (defs) => {
      if (defs.length >= 30) throw new Error("게이지는 봇마다 30개까지 만들 수 있어요.");
      const d = G.normalizeDef(raw);
      if (G.isDuplicateName(defs, d.name)) throw new Error("비슷한 이름의 게이지가 이미 있어요.");
      return [...defs, d];
    });
  }
  const updateDef = (chaId, id, raw) => setDefs(chaId, (defs) => {
    const old = defs.find((d) => d.id === id); if (!old) throw new Error("게이지를 찾을 수 없어요.");
    const d = G.normalizeDef({ ...old, ...raw }, { id });
    if (G.isDuplicateName(defs, d.name, id)) throw new Error("비슷한 이름의 게이지가 이미 있어요.");
    return defs.map((x) => x.id === id ? d : x);
  });
  async function removeDef(chaId, id) {
    const chats = Object.keys(gx(await store.getIndex(), chaId).chats);
    await setDefs(chaId, (defs) => defs.filter((d) => d.id !== id));
    for (const chatId of chats) await store.updateFolder(chaId, chatId, (f) => { G.removeFromFolder(f, id); }).catch(() => {});
    view = null;
  }

  // AI가 이름+설명으로 설계 → 검증 → (저장 안 함) 초안 반환
  async function design({ bot = "", name, desc, scope = "all" }, model, signal) {
    const n = String(name ?? "").trim(); if (!n) throw new Error("게이지 이름을 적어 주세요.");
    const msgs = [{ role: "system", content: DESIGN_RULES }, { role: "user", content: JSON.stringify({ bot: String(bot).slice(0, 120), name: n.slice(0, 24), desc: String(desc ?? "").slice(0, 200), scope: Array.isArray(scope) ? scope.slice(0, 12) : "all" }) }];
    let raw = await run(msgs, model, signal), obj;
    try { obj = parseJson(raw); } catch {
      raw = await run([...msgs, { role: "assistant", content: String(raw ?? "").slice(0, 2000) }, { role: "user", content: "Return only the JSON object." }], model, signal);
      obj = parseJson(raw);
    }
    return G.validateDesign(obj, { name: n, desc });
  }

  // ── 분석에 얹기 ───────────────────────────────
  // 반환: null(얹을 것 없음) | { input:{gauges,suggestGauge}, due }
  function prepare(idx, existing, chaId, ordinal) {
    const { defs, sug } = gx(idx, chaId);
    const st = existing?.gauge, run0 = Math.min(st?.run ?? 0, ordinal);
    if (ordinal - run0 < G.EVERY_TURNS) return null;
    const known = existing ? knownPeople(existing, 60).map((p) => p.name) : [];
    const gauges = G.gaugesForPrompt(existing ?? {}, defs, known);
    const suggestGauge = G.canSuggest(sug);
    if (!gauges.length && !suggestGauge) return null;
    return { input: { ...(gauges.length ? { gauges } : {}), ...(suggestGauge ? { suggestGauge: true } : {}) }, due: true };
  }
  // updateFolder 안에서 부른다. 반환: 새로 생긴 제안 후보(없으면 null)
  function apply(folder, idx, chaId, result, anchor, { ordinal, text }) {
    const { defs } = gx(idx, chaId);
    const known = knownPeople(folder, 60).map((p) => p.name);
    const head = headKey(text), tail = tailKey(text);
    const r = G.applyGauge(folder, defs, result?.gauge, anchor, { known, head, tail, ordinal });
    if (r.bundle) {
      const touched = new Set(r.bundle.items.map((i) => i.g));
      const snap = [];
      for (const d of defs.filter((x) => touched.has(x.id))) for (const n of G.targetsOf(d, known)) { if (snap.length < 24) snap.push({ g: d.id, who: n, v: G.valueOf(folder, d, n) }); }
      r.bundle.snap = snap;
    }
    return { idea: result?.gaugeIdea ?? null, bundle: r.bundle };
  }
  async function afterAnalyze(chaId, chatId, out) {
    if (!out) return;
    const { idea, bundle } = out;
    if (!idea && !bundle) return;
    await store.updateIndex((idx) => {
      const g = ensure(idx, chaId); g.chats[chatId] = 1;
      if (idea) G.addSuggestion(g.sug, idea, g.defs);
    });
    view = null;
  }
  const resolveSuggestion = (chaId, id, action) => store.updateIndex((idx) => G.resolveSuggestion(ensure(idx, chaId).sug, id, action));
  const setSuggestOn = (chaId, on) => store.updateIndex((idx) => { ensure(idx, chaId).sug.on = !!on; });

  // 수락: 설계를 받아 모든 인물용 게이지로 만든다(꺼진 채 초안은 호출 쪽에서 확인 뒤 addDef)
  // targets: "all" 또는 인물 이름 목록(2.2.9 요청: 특정 인물에게만)
  const acceptSuggestion = async (chaId, id, model, bot, targets = "all") => {
    const sug = await getSuggest(chaId), x = sug.list.find((s) => s.id === id); if (!x) throw new Error("제안을 찾을 수 없어요.");
    // 신고 #38: 한 인물에게서 나온 제안을 모두에게 쓸 때 그 인물 이야기가 다른 인물 게이지에 들어가지 않게 scope를 준다
    const d = await design({ bot, name: x.name, desc: x.desc, scope: targets }, model);
    await addDef(chaId, { ...d, on: true, src: "suggest", targets });
    await resolveSuggestion(chaId, id, "accept");
  };

  // ── 채팅 표시용 보기 ──────────────────────────
  // 11-24 성능: 읽는 중인 promise를 같이 기다리고(메시지마다 불려도 한 번), 폴더는 읽기 전용 공유 파싱(peekFolder)으로
  let view = null, viewP = null, viewGen = 0;   // {entries, defs}
  function ensureView() {
    if (view) return Promise.resolve(view);
    if (viewP) return viewP;
    const gen = viewGen;
    const p = (async () => {
      const idx = await (store.peekIndex ?? store.getIndex)(), entries = [], defs = [];
      const read = (a, b) => (store.peekFolder ? store.peekFolder(a, b) : store.getFolder(a, b));
      for (const [chaId, g] of Object.entries(idx.gauges ?? {})) {
        if (!g.defs?.length) continue;   // 신고 #11: 게이지가 없는 봇의 폴더는 읽지 않는다
        defs.push(...g.defs);
        const fs = await Promise.all(Object.keys(g.chats ?? {}).map((chatId) => read(chaId, chatId).catch(() => null)));
        for (const f of fs) for (const b of f?.gauge?.log ?? []) if (b.head && b.snap?.length) entries.push({ head: b.head, tail: b.tail, snap: b.snap, items: b.items });
      }
      const v = { entries: entries.slice(-300), defs };
      if (gen === viewGen) view = v;
      return v;
    })().finally(() => { if (viewP === p) viewP = null; });
    return viewP = p;
  }
  // 신고 #11: 전체 보기가 준비되기 전에는 지금 채팅 폴더만 읽어 먼저 그린다(나머지는 뒤에서). 지금 채팅을 모르면 null → 전체를 기다린다
  let firstP = null, firstKey = "";
  async function firstView() {
    const cur = await Promise.resolve(current()).catch(() => null); if (!cur?.chaId || !cur.chatId) return null;
    const k = `${cur.chaId}|${cur.chatId}`;
    if (k !== firstKey || !firstP) {
      firstKey = k;
      firstP = (async () => {
        const idx = await (store.peekIndex ?? store.getIndex)(), g = idx.gauges?.[cur.chaId];
        if (!g?.defs?.length || !g.chats?.[cur.chatId]) return { defs: [], entries: [] };
        const f = await (store.peekFolder ? store.peekFolder(cur.chaId, cur.chatId) : store.getFolder(cur.chaId, cur.chatId));
        return { defs: g.defs, entries: (f?.gauge?.log ?? []).filter((b) => b.head && b.snap?.length).map((b) => ({ head: b.head, tail: b.tail, snap: b.snap, items: b.items })) };
      })().catch(() => { firstP = null; return null; });
    }
    return firstP;
  }
  const invalidate = () => { view = null; viewP = null; viewGen++; firstP = null; defsAny = null; };
  // 게이지 정의가 어느 봇에든 있는가(5초 기억, 정의를 바꾸면 바로 버림 — 인덱스가 아직 없을 때 메시지마다 저장소를 읽지 않게)
  let defsAny = null;
  // 12-23 신고 #327: 5초가 지나면 보이는 답이 모두 저장소를 다시 기다렸다 → 알던 답으로 바로 그리고 뒤에서 다시 확인한다(게이지를 만들거나 기록이 바뀌면 예전처럼 버리고 새로 읽는다)
  const anyDefs = () => {
    if (defsAny && Date.now() - defsAny.at < 5000) return defsAny.p;
    const was = defsAny, ent = { at: Date.now(), p: Promise.resolve(store.peekIndex()).then((idx) => Object.values(idx?.gauges ?? {}).some((g) => g?.defs?.length > 0), () => { if (defsAny === ent) defsAny = null; return true; }) };
    defsAny = ent; return was ? was.p : ent.p;
  };
  const boxes = createBoxPlacer(api);
  const put = (text, html, ctx) => { pushBox(ctx, html); return ctx?.late ? text : boxes.place(text, html); };   // 12-23 신고 #327: 늦었으면 글은 이미 나갔다
  async function onDisplay(text, ctx = null) {
    try {
      if (typeof text !== "string" || text.includes('x-dusk="gauge"')) return text;
      // 12-21 가볍게: 게이지를 만든 봇이 하나도 없으면 지금 채팅을 묻지 않는다(메시지마다 리스에 번호 두 번 → 0번). 결과는 예전과 같다(정의가 없으면 그대로)
      if (store.peekIndex && !(await anyDefs())) return text;
      // 12-17 OOM 신고: 전엔 지금 채팅을 그린 뒤 뒤에서 게이지 있는 봇의 '모든 채팅 폴더'를 읽었다(턴마다 비워 다시). 화면엔 지금 채팅만 보이므로 지금 채팅 폴더만 읽는다
      if (current) {
        const fv = await firstView();
        if (fv) { if (!fv.defs.length) return text; const hit = fv.entries.length ? matchRecord(fv.entries, text) : null; return hit ? put(text, gaugeBoxHtml(hit, fv.defs), ctx) : text; }
      }
      const v = await ensureView();   // 메시지마다 불리므로 저장소는 처음 한 번만 읽는다(캐시). 게이지가 없으면 바로 돌려준다
      if (!v.defs.length) return text;
      const r = matchRecord(v.entries, text);
      return r ? put(text, gaugeBoxHtml(r, v.defs), ctx) : text;   // 12-09 신고 #119
    } catch { return text; }
  }

  // 되돌리기 / 직접 수정 (채팅 폴더 기준)
  async function undo(chaId, chatId) {
    const defs = await getDefs(chaId); let res = null;
    await store.updateFolder(chaId, chatId, (f) => { res = G.undoLast(f, defs); });
    view = null; return res;
  }
  async function setValue(chaId, chatId, defId, person, value) {
    const def = (await getDefs(chaId)).find((d) => d.id === defId); if (!def) throw new Error("게이지를 찾을 수 없어요.");
    await store.updateFolder(chaId, chatId, (f) => { G.manualSet(f, def, person, value); });
  }
  return { getDefs, getSuggest, addDef, updateDef, removeDef, design, prepare, apply, afterAnalyze, resolveSuggestion, setSuggestOn, acceptSuggestion, onDisplay, invalidate, undo, setValue };
}
