// 장기기억 주입: 고정 예산으로 [Dusk Memory] 블록을 조립한다. 순수 함수.
import { romanceLines } from "./romancecue.js";
import { pairAllowed, scopeRule } from "./romancescope.js";
import { regressLine } from "./regress.js";
import { GRADE_WEIGHT } from "./memorygrade.js";
import { injectable, trustTag, changeNote, currentState, isGoneState } from "./memorytrust.js";
import { emoLines, hasEmo } from "./memoryemo.js";
import { keyOf, effectiveTags, returnGap, earlierIds, fading, stageLines, talkLines, bondLines, beliefLines, riftLines, faceLines } from "./memoryhuman.js";
import { keyHits, keyBoost } from "./memorykeys.js";
import { semBoost, semHit } from "./embed.js";
import { povLines, innerLines, expLines } from "./memoryinner.js";
import { tieLines as kindLines } from "./ties.js";
import { lastTouch, strength, forgotten, knowLines, openLines, relLines, sourceLines, currentStoryTime, tieLines, settledLines } from "./memoryplus.js";

export const MARKER = "[Dusk Memory";
export const HEADER = "[Dusk Memory — story so far. Newer facts win; recent messages take priority.]";
// 2.0.0 최신 상태 줄: 모든 인물의 지금 상태(사망·실종·떠남 등)를 관련도와 상관없이 맨 앞쪽에 둔다(죽은 인물이 다시 나오는 문제).
export function stateLines(folder, max = 12) {
  const rows = [];
  for (const p of Object.values(folder?.people ?? {})) { if ((p.ctx ?? "auto") === "never") continue; const st = currentState(p); if (st?.v) rows.push({ name: p.name, ...st }); }
  rows.sort((a, b) => Number(isGoneState(b.v)) - Number(isGoneState(a.v)) || (b.at ?? -1) - (a.at ?? -1));
  return rows.slice(0, max).map((r) => `- ${r.name}: ${oneLine(r.v)}${isGoneState(r.v) ? " — cannot appear, act or speak now unless the story explicitly brings them back" : ""}`);
}
import { estimateTokens } from "./tokens.js";
export { estimateTokens };
const norm = (n) => String(n ?? "").toLowerCase().replace(/\s+/g, "");
const oneLine = (t) => String(t ?? "").replace(/\s+/g, " ").trim();

// 정리(reconcile) 뒤에도 살아 있는 기억이 하나라도 있는가. 주입 여부는 cursor가 아니라 이것으로 판단한다
// (마지막으로 분석한 응답을 리롤하면 cursor는 비어도 남은 장면·기록은 그대로 쓸 수 있다).
const live = (x) => !!x && !x.orphan;
export function hasLiveMemory(folder) {
  if (!folder) return false;
  if ((folder.scenes ?? []).some(live)) return true;
  if (hasEmo(folder)) return true;
  if (Object.values(folder.people ?? {}).some((p) => p?.digest || (p?.records ?? []).some(live))) return true;
  if ((folder.open ?? []).some((x) => live(x) && !x.closed)) return true;
  return Object.values(folder.rels ?? {}).some((p) => (p?.items ?? []).some(live));
}
// 주입 판정: {ok, reason}. reason은 주입하지 않는 이유 코드(화면 문구는 injectReasonText).
export function injectVerdict(folder, settings, userTurns) {
  if (settings?.on === false) return { ok: false, reason: "inject-off" };
  if (!folder) return { ok: false, reason: "no-folder" };
  if (userTurns < (settings?.fromTurn ?? 1)) return { ok: false, reason: "before-start-turn" };
  if (!hasLiveMemory(folder)) return { ok: false, reason: "no-memory" };
  return { ok: true, reason: "" };
}
export const shouldInject = (folder, settings, userTurns) => injectVerdict(folder, settings, userTurns).ok;
export { injectReasonText } from "./tokens.js";

function sceneLine(s, cap) {
  const place = s.place ? ` (${s.place})` : "", when = s.when ? ` [${oneLine(s.when)}]` : "";
  for (let n = (s.facts ?? []).length; n >= 0; n--) {
    const t = `Current scene${when}: ${oneLine(s.sum)}${place}${n ? " — " + s.facts.slice(0, n).map(oneLine).join("; ") : ""}`;
    if (estimateTokens(t) <= cap) return t;
  }
  return `Current scene${when}: ${oneLine(s.sum)}`.slice(0, Math.max(40, Math.floor(cap * 1.5)));
}


const RECALL_TITLE = "Relevant past moments (dated):";
const wordSet = (s) => new Set(String(s ?? "").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 2));
// 2.2.2 임베딩 점수가 있을 때: 오래된 장면을 의미가 가까운 순으로 예산 안에서 고르고, 날짜와 함께 시간순으로 돌려준다.
export function semScenes(older, sem, semMin, capTokens, { max = 8 } = {}) {
  const scored = older.map((sc, i) => ({ sc, i, v: sem.get(sc.id) })).filter((x) => x.v != null && x.v >= semMin).sort((a, b) => b.v - a.v);
  const out = []; let used = 0;
  for (const x of scored) {
    const t = "- " + (x.sc.when ? `[${oneLine(x.sc.when)}] ` : "") + oneLine(x.sc.sum) + ((x.sc.facts ?? []).length ? " — " + x.sc.facts.map(oneLine).join("; ") : ""), n = estimateTokens(t);
    if (used + n > capTokens) continue;
    out.push({ i: x.i, t }); used += n; if (out.length >= max) break;
  }
  out.sort((a, b) => a.i - b.i);
  return { lines: out.map((x) => x.t), tokens: used };
}
// 오래된 장면 중 지금 글과 겹치는 낱말이 많은 순으로 최대 2개. 겹침이 없으면 넣지 않는다. 시간순으로 돌려준다.
export function pastScenes(older, recentText, capTokens, { max = 2 } = {}) {
  const hay = norm(recentText);
  // 신고 #377: 장면 수천 개에서 같은 낱말을 매번 다듬고 찾았다 → 낱말마다 한 번만(지금 글에 있으면 다듬은 낱말, 없으면 "")
  const memo = new Map(), found = (w) => { let v = memo.get(w); if (v === undefined) { v = norm(w); if (v.length < 2 || !hay.includes(v)) v = ""; memo.set(w, v); } return v; };
  const hits = (sc) => { const s = new Set(); for (const x of [sc.sum, ...(sc.facts ?? []), sc.place, ...(sc.who ?? [])]) for (const w of String(x ?? "").split(/[^\p{L}\p{N}]+/u)) { const v = found(w); if (v) s.add(v); } return s.size; };
  const scored = older.map((sc, i) => ({ sc, i, hit: hits(sc) })).filter((x) => x.hit >= 2).sort((a, b) => b.hit - a.hit || b.i - a.i);
  const out = []; let used = 0;
  for (const x of scored) {
    const t = "- " + oneLine(x.sc.sum) + (x.sc.place ? ` (${x.sc.place})` : ""), n = estimateTokens(t);
    if (used + n > capTokens) continue;
    out.push({ i: x.i, t }); used += n; if (out.length >= max) break;
  }
  out.sort((a, b) => a.i - b.i);
  return { lines: out.map((x) => x.t), tokens: used };
}

// 12-16 문의(기억 1만여 개인데 7개만 들어감): 인물당 핵심 기억 5개·의미 기억 16개/700토큰이 예산과 따로 고정이라, 예산을 키워도 늘지 않았다.
// 기본값(목표 2,000·상한 8,000)에서는 예전과 같고, 키우면 같이 는다(인물당 최대 15개 · 의미 기억 최대 8,000토큰·80개)
export const perPersonOf = (target) => Math.max(5, Math.min(15, 5 + Math.floor((Number(target) - 2000) / 3000)));
export const recallCapOf = (cap) => Math.min(8000, 700 + Math.max(0, Math.round((Number(cap) - 8000) * 0.1)));
export const recallMaxOf = (capR) => Math.min(80, 16 + Math.max(0, Math.floor((capR - 700) / 50)));
// ctx: {messageCount, recentText, settings:{targetTokens,capTokens,sceneTokens,recentSkip}}
export function buildBlock(folder, { messageCount = 0, recentText = "", settings = {}, messages = null, focus = null, storyNow = "", sem = null, semMin = 0.32, dateAt = null } = {}) {
  const target = settings.targetTokens ?? 2000, cap = settings.capTokens ?? 8000, sceneCap = settings.sceneTokens ?? 300, skip = settings.recentSkip ?? 8;
  const manifest = { included: [], excluded: [], tokens: 0, recordIds: [], trimmedIds: [] }, plus = settings.plus !== false, perPerson = perPersonOf(target);
  const scopeAllow = (a, b) => pairAllowed(folder, a, b, settings.romance);   // 연애 범위(기본 BL 끔): 막힌 쌍은 끌림·썸 줄을 빼고 보낸다
  const human = plus && settings.human !== false, cool = settings.cool !== false;   // v1.8.3 사람다운 기억(관계 진도·재등장·이전·흐려짐·호칭·추억) · 감정 식기
  const scenes = (folder.scenes ?? []).filter((s) => !s.orphan);
  const cur = scenes.at(-1);
  const lines = [HEADER];
  if (folder.regress?.person) lines.push(regressLine(folder));   // 회귀: 이 인물만 이전 타임라인을 기억한다
  if (cur) lines.push(sceneLine(cur, sceneCap));
  { const st = stateLines(folder); if (st.length) { const cap = settings.stateTokens ?? 200, keep = []; let n = 0; for (const t of st) { const k = estimateTokens(t); if (n + k > cap) break; keep.push(t); n += k; } if (keep.length) { lines.push("Current facts (latest state, overrides older lines):", ...keep); manifest.included.push({ kind: "state", tokens: n, count: keep.length }); } } }
  if (storyNow) lines.push(`Story time (now): ${oneLine(storyNow)}`); // 이야기 시간 설정이 켜져 있으면 그 값이 기준
  else if (plus && cur && !cur.when && currentStoryTime(folder)) lines.push(`Story time (last known): ${oneLine(currentStoryTime(folder))}`);
  // Story so far: 이전 장면을 최신부터 이벤트 예산 안에서 채우고 시간순으로 출력(통째로만 포함)
  // 2.2.2: 임베딩 점수가 있으면 같은 예산을 나눠 쓴다 — 최근 장면은 흐름을 이을 만큼(recentEventTokens)만, 나머지는 지금 글과 의미가 가까운 옛 장면.
  const evCap = settings.eventTokens ?? 2000, evRows = []; let evUsed = 0;
  const lineOf = (s, withFacts) => "- " + (s.when ? `[${oneLine(s.when)}] ` : "") + oneLine(s.sum) + (withFacts && (s.facts ?? []).length ? " — " + s.facts.map(oneLine).join("; ") : "") + (s.place ? ` (${s.place})` : "");
  const prev = scenes.slice(0, -1), recentCap = sem ? Math.min(evCap, settings.recentEventTokens ?? 700) : evCap;
  let k = prev.length - 1;
  for (; k >= 0; k--) {
    const t = lineOf(prev[k], false), n = estimateTokens(t);
    if (evUsed + n > recentCap) { if (!sem) manifest.excluded.push({ kind: "event", name: oneLine(prev[k].sum).slice(0, 20), tokens: n, reason: "budget" }); break; }
    evRows.push({ i: k, t }); evUsed += n;
  }
  let semCount = 0;
  if (sem && k >= 0) {
    const older = prev.slice(0, k + 1).map((sc, i) => ({ sc, i, v: sem.get(sc.id) })).filter((x) => x.v != null && x.v >= semMin).sort((x, y) => y.v - x.v);
    for (const x of older) { const t = lineOf(x.sc, true), n = estimateTokens(t); if (evUsed + n > evCap) continue; evRows.push({ i: x.i, t }); evUsed += n; semCount++; }
  }
  evRows.sort((x, y) => x.i - y.i);
  const evLines = evRows.map((x) => x.t);
  if (evLines.length) { lines.push("Story so far:", ...evLines); manifest.included.push({ kind: "events", tokens: evUsed, count: evLines.length, ...(semCount ? { relevant: semCount } : {}) }); }
  // 예산 때문에 빠진 오래된 장면 중, 지금 대화와 관련 있는 것만 골라 짧게 넣는다(질문에 따라 과거 사건을 불러오는 BardWiki 방식의 가벼운 판). 임베딩이 있으면 위에서 이미 골랐다.
  const pastCap = settings.pastTokens ?? 200;
  if (!sem && pastCap > 0 && recentText) {
    const older = scenes.slice(0, Math.max(0, scenes.length - 1 - evLines.length)), picked = pastScenes(older, recentText, pastCap);
    if (picked.lines.length) { lines.push("Earlier, relevant to now:", ...picked.lines); manifest.included.push({ kind: "past", tokens: picked.tokens, count: picked.lines.length }); }
  }
  let used = estimateTokens(lines.join("\n")); manifest.included.push(...(cur ? [{ kind: "scene", id: cur.id, tokens: used }] : []));

  const whenById = new Map(scenes.map((s) => [s.id, s.when]));
  const isoIn = (t) => String(t ?? "").match(/(?<!\d)\d{4}-\d{2}-\d{2}(?!\d)/)?.[0] ?? "";
  const toldOf = (r) => { const w = r.sit && whenById.get(r.sit), d = dateAt && Number.isInteger(r.at) ? dateAt(r.at) : ""; return isoIn(w) && isoIn(d) && isoIn(d) > isoIn(w) ? d : w; };
  const dateOf = (r) => { const w = toldOf(r); if (r.when) return `[${oneLine(r.when)}${w ? `; told ${oneLine(w)}` : ""}] `; return w ? `[${oneLine(w)}] ` : ""; };   // 2.2.2: 일어난 때가 따로 있으면 그것과 말한 날을 함께   // 2.2.2: 기록이 속한 장면의 날짜
  const recent = norm(recentText), inScene = new Set((cur?.who ?? []).map(norm));
  const focused = new Set((focus ?? []).map(norm));  // v1.6.4: 리수폿이 이번 턴에 고른 인물은 장면에 있는 것처럼 다룬다
  const cands = [];
  for (const p of Object.values(folder.people ?? {})) {
    const names = [p.name, ...(p.aliases ?? [])].map(norm).filter(Boolean);
    // 컨텍스트 모드(BardWiki 방식): never=제외, always=항상(고정 포함), auto=장면/최근 언급 등 관련 있을 때만
    const mode = p.ctx ?? (p.pinned ? "always" : "auto");
    if (mode === "never") { manifest.excluded.push({ kind: "person", name: p.name, tokens: 0, reason: "never" }); continue; }
    const keyRel = plus && (p.records ?? []).some((r) => injectable(r) && keyHits(r, folder, recent) > 0 || semHit(sem?.get(r.id), semMin));  // 검색 키·의미 유사가 현재 장면 글에 나오면 관련 있는 인물로 본다
    const rel = names.some((n) => inScene.has(n) || focused.has(n)) ? 1 : names.some((n) => recent.includes(n)) || keyRel ? 2 : 0;
    if (mode === "auto" && !rel) { manifest.excluded.push({ kind: "person", name: p.name, tokens: 0, reason: "not-relevant" }); continue; }
    const group = mode === "always" ? 0 : rel;
    const age = (r) => r.at == null ? 50 : Math.max(0, messageCount - (plus ? lastTouch(r) : r.at));
    const recs = (p.records ?? []).filter((r) => injectable(r) && (r.at == null || r.at < messageCount - skip) && !(p.digest && !p.digestStale && r.digested && (r.g === "D" || r.g === "C")) && !(plus && forgotten(r, messageCount, 150)));
    const scored = recs.map((r) => ({ r, s: (GRADE_WEIGHT[r.g] ?? 1) * Math.pow(0.97, age(r)) * (plus ? strength(r) : 1) * (plus ? keyBoost(keyHits(r, folder, recent)) * semBoost(sem?.get(r.id), semMin) : 1) + (r.pin ? 50 : 0) })).sort((a, b) => b.s - a.s);
    const top = scored.slice(0, perPerson);
    if (plus && sem) {  // 의미가 아주 비슷한 기록은 등급이 낮아도 자리를 얻는다(인물당 최대 2개, 고정 기록은 밀어내지 않음)
      const rescue = scored.slice(perPerson).filter((x) => (sem.get(x.r.id) ?? 0) >= semMin + 0.15).sort((a, b) => sem.get(b.r.id) - sem.get(a.r.id)).slice(0, 2);
      for (const x of rescue) { let i = top.length - 1; while (i >= 0 && top[i].r.pin) i--; if (i < 0) break; top.splice(i, 1, x); top.sort((a, b) => b.s - a.s); }
    }
    const dg = p.digest && !p.digestStale ? p.digest : "";  // 재요약 대기 중인 digest는 넣지 않음
    if (!top.length && !dg) continue;
    const earlier = human ? earlierIds(p) : null, fadeAt = 150;
    const tag = (r) => (earlier?.has(r.id) ? "(earlier) " : "") + (human && fading(r, messageCount, fadeAt) ? "(vague) " : "");   // 변화 이전 기록 · 흐릿해진 사소한 기록
    const moments = top.sort((a, b) => (a.r.at ?? -1) - (b.r.at ?? -1)).map((x) => `(${x.r.g}) ${tag(x.r)}${dateOf(x.r)}${oneLine(x.r.act)}${trustTag(x.r)}${changeNote(x.r)}`);
    const gap = human && rel ? returnGap(p, scenes, messageCount) : 0;   // 오랜만에 다시 나온 인물
    const stNow = currentState(p), stTag = stNow?.v ? ` [${oneLine(stNow.v)}]` : "";
    const mk = (ms, withDg) => `- ${p.name}${stTag}${gap ? ` (back after ~${gap} messages away)` : ""}: ${[withDg && dg ? oneLine(dg) : "", ms.length ? "Key moments: " + ms.join(", ") : ""].filter(Boolean).join(" / ")}`;
    const text = mk(moments, true);
    // 예산이 모자라면 사람을 통째로 빼기 전에 덜 중요한 순간부터 줄여 본다(문장은 자르지 않고 순간 단위로만 줄임).
    const items = top.map((x, i) => ({ id: x.r.id, s: x.s, m: moments[i] }));   // top은 위에서 시간순으로 정렬돼 moments와 같은 순서
    cands.push({ name: p.name, ids: top.map((x) => x.r.id), group, best: (top[0]?.s ?? 0) + (p.pinned ? 50 : 0), text, tokens: estimateTokens(text), mk, items, hasDg: !!dg });
  }
  cands.sort((a, b) => a.group - b.group || b.best - a.best);
  const chars = [], included = new Set();
  const headTok = estimateTokens("Characters (current state):");
  for (const c of cands) {
    const limit = (c.group === 0 ? cap : target) - (chars.length ? 0 : headTok);   // 첫 인물은 제목 줄 몫도 예산에서 뺀다
    let text = c.text, tokens = c.tokens, ids = c.ids;
    if (used + tokens + 4 > limit) {
      // 덜 중요한 순간부터 하나씩 빼며 맞는 가장 큰 모양을 찾는다. 요약(digest)만 남기는 것도 마지막에 시도한다.
      const drop = [...c.items].sort((a, b) => a.s - b.s).map((x) => x.id); let fit = null;
      for (let n = 1; n <= c.items.length; n++) {
        const gone = new Set(drop.slice(0, n)), rest = c.items.filter((x) => !gone.has(x.id));
        if (!rest.length && !c.hasDg) break;
        const t = c.mk(rest.map((x) => x.m), true), k = estimateTokens(t);
        if (used + k + 4 <= limit) { fit = { text: t, tokens: k, ids: rest.map((x) => x.id) }; break; }
      }
      if (!fit) { manifest.excluded.push({ kind: "person", name: c.name, tokens: c.tokens, reason: "budget" }); continue; }
      for (const id of c.ids) if (!fit.ids.includes(id)) manifest.trimmedIds.push(id);   // 예산에 맞추려고 뺀 기록(기억 화면 '예산 제한'으로 센다)
      ({ text, tokens, ids } = fit);
    }
    if (!chars.length) used += headTok;   // 제목 줄도 전체 상한에 센다(뒤 칸들이 상한을 넘지 않게)
    chars.push(text); used += tokens; manifest.included.push({ kind: "person", name: c.name, tokens, group: c.group }); manifest.recordIds.push(...ids); included.add(norm(c.name));
  }
  if (chars.length) lines.push("Characters (current state):", ...chars);
  if (plus && sem) {   // 2.2.2: 지금 글과 의미가 가까운 기록을 인물 구분 없이 날짜와 함께(인물당 5개 제한에 걸려 빠지던 사실)
    const shown = new Set(manifest.recordIds), rows = [];
    for (const p of Object.values(folder.people ?? {})) { if ((p.ctx ?? "auto") === "never") continue; for (const r of p.records ?? []) { const v = sem.get(r.id); if (v != null && v >= semMin && injectable(r) && !shown.has(r.id)) rows.push({ p, r, v }); } }
    const qWords = wordSet(recentText), kw = settings.recallKeyword ?? 0.04;   // 2.2.2: 의미 점수에 낱말 일치를 조금 더한다(이름·장소·물건은 낱말이 더 정확)
    if (kw > 0 && qWords.size) for (const x of rows) { let hit = 0; for (const w of wordSet(x.r.act)) if (w.length >= 2 && qWords.has(w)) hit++; x.v += kw * Math.min(3, hit); }
    rows.sort((a, b) => b.v - a.v);
    const capR = settings.recallTokens ?? recallCapOf(cap), keep = []; let n = estimateTokens(RECALL_TITLE);
    for (const x of rows) { const t = `- ${dateOf(x.r)}${x.p.name}: ${oneLine(x.r.act)}`, k = estimateTokens(t); if (n + k > capR || used + n + k + 4 > cap) continue; keep.push({ t, at: x.r.at ?? 0, id: x.r.id }); n += k; if (keep.length >= (settings.recallMax ?? recallMaxOf(capR))) break; }
    if (keep.length) { keep.sort((a, b) => a.at - b.at); lines.push(RECALL_TITLE, ...keep.map((x) => x.t)); used += n; manifest.included.push({ kind: "recall", tokens: n, count: keep.length }); manifest.recordIds.push(...keep.map((x) => x.id)); }
  }
  if (plus) {  // v1.6.2: 열린 항목 · 관계 변화량 · 지식 경계 · 원문 발췌. 각각 자기 예산 안에서 줄 단위로, 전체 상한을 넘으면 통째로 뺀다.
    const rel = new Set([...included, ...inScene]);
    const add = (kind, title, rows, capTokens) => {
      const keep = []; let n = estimateTokens(title);
      for (const r of rows) { const t = estimateTokens(r); if (n + t > capTokens || used + n + t + 4 > cap) break; keep.push(r); n += t; }
      if (keep.length) { lines.push(title, ...keep); used += n; manifest.included.push({ kind, tokens: n, count: keep.length }); }
    };
    add("open", "Open threads (unresolved; do not resolve them early):", openLines(folder), settings.openTokens ?? 160);
    add("settled", "Promises settled recently (kept / broken — characters remember this):", settledLines(folder, { now: messageCount }), settings.settledTokens ?? 90);   // 2.2.4
    add("emo", "Feelings (current gauges 0-10):", emoLines(folder, { allow: scopeAllow, relevant: rel.size ? rel : null, ...(cool ? { now: messageCount, eff: effectiveTags } : {}) }), settings.emoTokens ?? 160);
    add("romance", "Romantic pull (how each shows it now):", romanceLines(folder, { allow: scopeAllow, relevant: rel.size ? rel : null, contra: settings.contra ?? null, messageCount, ...(cool ? { now: messageCount, eff: effectiveTags } : {}) }), settings.romanceTokens ?? (settings.contra?.on === false ? 200 : 520));   // 12-04 모순 엔진 줄이 붙어 기본 예산 200 → 520(규칙 3줄 ≈190 + 쌍 하나 세부 ≈300)   // 2.2.6 썸 행동 지침
    if (human) {
      add("stage", "Relationship stage (closeness should change gradually):", stageLines(folder, cur?.who ?? [], messageCount), settings.stageTokens ?? 120);
      if (rel.size) {   // 장면에 관련 인물이 있을 때만
        add("talk", "How they address each other (keep it unless it changes):", talkLines(folder, rel), settings.talkTokens ?? 100);
        add("bond", "Shared memories they might bring up (only if natural):", bondLines(folder, rel, messageCount), settings.bondTokens ?? 80);
        add("rift", "Conflicts between them (an apology or making up does not erase hurt at once):", riftLines(folder, rel, messageCount), settings.riftTokens ?? 100);
        add("face", "How they act depending on who is around:", faceLines(folder, rel), settings.faceTokens ?? 90);
      }
    }
    if (settings.beliefs === true && rel.size) add("belief", "False beliefs (each acts on them until learning the truth):", beliefLines(folder, rel), settings.beliefTokens ?? 120);
    if (settings.stage3 !== false) {  // 3단계: 현재 장면의 인물별 인식 · 자기 해석 · 기대 불일치(각자 작은 예산)
      add("pov", "Perspectives on the current event (each character sees it differently):", povLines(cur), settings.povTokens ?? 120);
      add("self", "Inner states (own view vs likely real reason; the reason is only inferred):", innerLines(Object.values(folder.people ?? {}).filter((p) => (p.ctx ?? "auto") !== "never"), { relevant: rel.size ? rel : null }), settings.selfTokens ?? 140);
      add("exp", "Expectation gaps between characters:", expLines(folder, { relevant: rel.size ? rel : null }), settings.expTokens ?? 140);
    }
    // 2.2.30 관계 종류(extra.ties): 장면 인물 + 유저 사이만(장면 인물이 없으면 전체 일부)
    const kinds = kindLines(folder?.extra?.ties, rel.size ? [...rel, "{{user}}", ...(settings.userNames ?? [])] : Object.values(folder?.extra?.ties ?? {}).flatMap((x) => [x.a, x.b]), keyOf(folder), 8);
    add("ties", "Relationships (who is what to whom):", [...kinds, ...tieLines(folder, rel.size ? rel : null)], settings.tieTokens ?? 160);
    add("rel", "Relationship shifts (recent):", relLines(folder, { relevant: rel.size ? rel : null }), settings.relTokens ?? 140);
    add("know", "Knowledge limits (who knows what):", knowLines(Object.values(folder.people ?? {}).filter((p) => (p.ctx ?? "auto") !== "never")), settings.knowTokens ?? 160);
    if (messages) { const src = sourceLines(folder, messages, { limit: settings.srcCount ?? 2 }); add("src", "Source lines (verbatim from the story):", src.map((x) => x.line), settings.srcTokens ?? 300); manifest.recordIds.push(...src.map((x) => x.id)); }
  }
  if (!cur && !chars.length) return { text: "", manifest };
  const text = lines.join("\n"); manifest.tokens = estimateTokens(text);
  return { text, manifest };
}

const textOf = (c) => typeof c === "string" ? c : Array.isArray(c) ? c.map((p) => typeof p === "string" ? p : p?.text ?? "").join("\n") : String(c ?? "");
// messages 사본에 블록을 삽입(이미 있으면 교체). position: "end" | "beforeLastUser" | "afterSystem"
// end(2.2.0 기본): 최종 프롬프트 맨 뒤. 끝에 어시스턴트 미리 채우기(prefill)가 있으면 그 앞에 넣어 이어 쓰기를 깨지 않는다.
// v1.8.1 자리표시자: 프롬프트(프리셋·로어북 등)에 [Dusk.memory]를 적어 두면 그 자리에 블록이 들어간다.
// 첫 번째로 찾은 곳만 채우고 나머지는 지운다. 블록이 비어도 글자가 새지 않게 지운다. 원본 요청은 바꾸지 않는다.
export const PLACEHOLDER = "[Dusk.memory]";
function fillPlaceholder(list, text) {
  let filled = false, found = false;
  const sub = (s) => { if (typeof s !== "string" || !s.includes(PLACEHOLDER)) return s; found = true; const put = !filled && text ? text : ""; if (put) filled = true; return s.split(PLACEHOLDER).map((part, i) => (i === 0 ? part : (put && i === 1 ? put : "") + part)).join(""); };
  const out = list.map((m) => {
    if (!m) return m;
    if (typeof m.content === "string") { const c = sub(m.content); return c === m.content ? m : { ...m, content: c }; }
    if (Array.isArray(m.content)) { let ch = false; const parts = m.content.map((p) => { if (typeof p === "string") { const c = sub(p); ch ||= c !== p; return c; } if (p && typeof p.text === "string") { const c = sub(p.text); if (c !== p.text) { ch = true; return { ...p, text: c }; } } return p; }); return ch ? { ...m, content: parts } : m; }
    return m;
  });
  return { out, found, filled };
}
export const USER_FIRST = "[Priority] The memory above is background only. {{user}}'s latest message (the last user turn before this note) is what happens NOW: every action, word and event in it has already happened. Continue directly from it — show its result and the characters' reactions to it first (including during sexual scenes). Never skip, undo or ignore it, and never let memory, plans or gauges override it.";
export function insertBlock(messages, text, position = "end") {
  const list = (Array.isArray(messages) ? messages : []).filter((m) => !(m?.role === "system" && textOf(m.content).startsWith(MARKER)));
  const ph = fillPlaceholder(list, text);
  if (ph.found) return ph.out;  // 자리표시자가 있으면 위치 설정보다 우선
  let block = { role: "system", content: text };
  let at;
  if (position === "end") { at = list.length; while (at > 0 && list[at - 1]?.role === "assistant") at--; if (at === 0) at = list.length;
    // 기억 블록이 유저의 최신 입력 뒤에 오면 모델이 그 입력을 건너뛰고 기억·계획만 따라가는 일이 있다 → 입력이 먼저라고 못박는다
    if (list.slice(0, at).some((m) => m?.role === "user")) block = { role: "system", content: `${text}\n\n${USER_FIRST}` }; }
  else if (position === "afterSystem") { at = 0; while (at < list.length && list[at]?.role === "system") at++; }
  else { at = -1; for (let i = list.length - 1; i >= 0; i--) if (list[i]?.role === "user") { at = i; break; } if (at < 0) at = list.length; }
  return [...list.slice(0, at), block, ...list.slice(at)];
}

// 훅이 없는 환경: 채팅 localLore의 관리 항목. 있으면 갱신, 없으면 추가(멱등). 반환: 새 localLore 배열
export const LORE_MARK = "da_mem";
export function upsertLoreEntry(localLore, text) {
  const list = Array.isArray(localLore) ? [...localLore] : [];
  const i = list.findIndex((e) => e?.extentions?.[LORE_MARK]);
  const entry = { key: "", secondkey: "", insertorder: 100, comment: "[Dusk 기억]", content: text, mode: "normal", alwaysActive: true, selective: false, useRegex: false, extentions: { [LORE_MARK]: true } };
  if (!text) return i < 0 ? list : list.filter((_, k) => k !== i);
  if (i >= 0) list[i] = { ...list[i], content: text, alwaysActive: true }; else list.push(entry);
  return list;
}
