// 12-25 처음 보는 상황에서도 캐시가 이어지는지: 프리셋 칸·로어북·정규식·연결·사건을 씨앗(seed)으로 무작위로 섞은 상황을 만든다. 본 적 있는 모양에만 맞추지 않으려고 쓴다
// 사용: tools/sim/cache-pipeline.mjs run(randomScenario(seed))
const hash = (...a) => { let h = 2166136261; for (const c of a.join("|")) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; return (h >>> 0) / 4294967296; };
const VOC = "바다 항구 등불 규칙 문장 감정 묘사 호흡 침묵 기사 마법 왕국 골목 비밀 약속 시선 그림자 계절 음식 상처 웃음 편지 무기 지도 노래 새벽 연회 학교 숲길 거울 the story should keep tone scene detail focus reply never always user character world".split(" ");
const words = (key, n) => Array.from({ length: n }, (_, i) => VOC[Math.floor(hash(key, i) * VOC.length)]).join(" ");
const lines = (key, n, w = 12) => Array.from({ length: n }, (_, i) => `- ${words(`${key}:${i}`, w)}`);
const KINDS = ["static", "static", "static", "digits", "line", "flip", "full", "toggle", "once", "grow", "roll", "keyed", "keyed", "reorder"];
const POS = ["front", "front", "front", "front", "depth", "preuser", "post", "post", "top"];
const TAG = ["lore", "규칙", "Guide", "status", "char_info", "NSFW-rule"];
function cellText(c, t) {
  const k = c.key, n = c.rows, every = c.every, body = () => {
    switch (c.kind) {
      case "digits": return [`현재 상태: 턴 ${t * 3 + c.id} · 호감 ${(t * 7) % 100} · 시각 ${t % 24}:${(t * 13) % 60}`, ...lines(k, n)];
      case "line": { const l = lines(k, n), i = Math.floor(hash(k, "at") * n); l[i] = `- 바뀌는 줄 ${words(`${k}~${Math.floor(t / every)}`, 14)}`; return l; }
      case "flip": return lines(k + (Math.floor(t / every) % 2), n);
      case "full": return lines(`${k}@${t}`, n);
      case "toggle": return Math.floor(t / every) % 2 ? null : lines(k, n);
      case "once": return t >= c.from ? lines(k, n) : null;
      case "grow": return lines(k, Math.min(n, 2 + t * 2));
      case "roll": return Array.from({ length: Math.min(n, 12) }, (_, i) => `- 기록 ${t + i}: ${words(`${k}r${t + i}`, 14)}`);
      case "keyed": { const on = Array.from({ length: 6 }, (_, i) => i).filter((i) => hash(k, i, Math.floor((t + i) / every)) < c.p); return on.length ? on.flatMap((i) => [`## 항목 ${i} ${words(k + "h" + i, 3)}`, ...lines(k + "e" + i, Math.max(1, Math.round(n / 4))), ""]) : null; }
      case "reorder": { const l = lines(k, n); return l.map((x, i) => [hash(k, Math.floor(t / every), Math.floor(i / 5)), i, x]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]); }
      default: return lines(k, n);
    } };
  const l = body(); if (!l) return null; const text = l.join(c.para ? "\n\n" : "\n").trim();
  return c.tag ? `<${c.tag}>\n${text}${c.open ? "" : `\n</${c.tag}>`}` : c.head ? `# ${words(k + "t", 3)}\n${text}` : text;
}
export function randomScenario(seed) {
  let n = 0; const r = () => hash("s", seed, n++), int = (a, b) => a + Math.floor(r() * (b - a + 1)), pick = (l) => l[Math.floor(r() * l.length)], on = (p) => r() < p;
  const cells = Array.from({ length: int(2, 12) }, (_, i) => { const size = Math.round(Math.exp(1.2 + r() * 4.2)); return { id: i, key: `${seed}.${i}`, role: pick(["system", "system", "system", "user", "user", "assistant"]), pos: pick(POS), kind: pick(KINDS), rows: Math.max(2, size), every: int(1, 5), from: int(2, 9), p: 0.2 + r() * 0.6, depth: int(1, 6), tag: on(0.35) ? pick(TAG) : "", open: on(0.12), head: on(0.3), para: on(0.3) }; });
  const last = cells.filter((c) => c.pos === "post").at(-1); if (last?.role === "assistant" && on(0.7)) last.role = "user";
  const deco = pick(["", "", "", "", "tag", "name", "lastBlock", "oldShort", "oldSwap", "ago", "lastNote"]), decoN = int(1, 4), pack = on(0.06), wrap = on(0.15), img = on(0.12) ? 0.25 : 0, nomemo = on(0.05), mergeSys = on(0.2);
  const edit = (req, t) => {
    const chat = req.filter((m) => m.memo), other = req.filter((m) => !m.memo), N = chat.length, ais = chat.filter((m) => m.role === "assistant");
    let talk = chat.map((m, i) => { let c = m.content; const ai = ais.indexOf(m), old = ai >= 0 && ai < ais.length - decoN;
      if (deco === "tag") c = `<${m.role}>\n${c}\n</${m.role}>`; else if (deco === "name") c = `${m.role === "user" ? "유리아" : "봇"}: ${c}`;
      else if (deco === "lastBlock" && ai === ais.length - 1) c += `\n<status>${words("st" + m.memo, 60)}</status>`; else if (deco === "oldShort" && old) c = "[지난 장면] " + c.slice(0, Math.floor(c.length * 0.4)); else if (deco === "oldSwap" && old) c = c.replace(/고개를/g, "머리를");
      else if (deco === "ago" && i < N - 1) c = `(${N - 1 - i}개 전) ${c}`; else if (deco === "lastNote" && i === N - 1) c += `\n\n(OOC: ${words(seed + "ooc", 40)})`;
      return { ...m, content: c, ...(img && hash(seed, m.memo) < img ? { multimodals: [{ type: "image", base64: "data:image/png;base64,A" + m.memo }] } : {}) }; });
    if (pack && talk.length > 6) { const l = talk.at(-1); talk = [{ role: "user", content: talk.slice(0, -1).map((m) => `${m.role === "user" ? "User" : "Char"}: ${m.content}`).join("\n\n") }, l]; }
    if (nomemo) talk = talk.map(({ memo, ...m }, i) => (i === talk.length - 1 ? { ...m, memo } : m));
    const made = cells.map((c) => ({ c, m: ((x) => (x ? { role: c.role, content: x } : null))(cellText(c, t)) })).filter((x) => x.m), at = (p) => made.filter((x) => x.c.pos === p).map((x) => x.m);
    const mine = talk.pop(); for (const x of made.filter((y) => y.c.pos === "depth")) talk.splice(Math.max(0, talk.length - x.c.depth), 0, x.m);
    let out = [...at("top"), ...other, ...at("front"), ...(wrap ? [{ role: "user", content: "<Past conversations>" }] : []), ...talk, ...(wrap ? [{ role: "user", content: "</Past conversations>" }] : []), ...at("preuser"), ...(wrap ? [{ role: "user", content: "<Current Input>" }] : []), mine, ...(wrap ? [{ role: "user", content: "</Current Input>" }] : []), ...at("post")];
    if (mergeSys) out = out.reduce((l, m) => { const p = l.at(-1); if (p?.role === "system" && m.role === "system" && !p.memo && !m.memo) l[l.length - 1] = { ...p, content: p.content + "\n\n" + m.content }; else l.push(m); return l; }, []);
    return out;
  };
  const turns = 16, ats = {}; for (let t = 2; t <= turns; t++) { const x = r(); const e = x < 0.08 ? { reroll: true } : x < 0.1 ? { editOld: int(0, 6) } : x < 0.12 ? { editLastUser: true, reroll: true } : x < 0.14 ? { deleteLast: true } : x < 0.16 ? { swipe: true } : x < 0.2 ? { reload: true } : x < 0.215 ? { gapMin: 9 } : x < 0.235 ? { cont: true } : x < 0.255 ? { memChange: true } : null; if (e) ats[t] = e; }
  const model = pick(["gemini-4-pro", "gemini-4-pro", "gemini-4-pro", "[PM] gemini-4-pro", "google/gemini-4-neon", "krypton-2-pro", "[PM] 내 모델"]), hoist = on(0.3), big = on(0.3);
  const conn = pick(["", "", "", "router"]), max = on(0.2) ? int(24, 60) * 1000 : 0;
  return { seed, model, g4: true, turns, old: int(3, 30), at: ats, edit, hoist, router: hoist && conn === "router", outlen: on(0.6) ? undefined : false, time: on(0.6) ? undefined : false, dice: on(0.4) ? undefined : false, wiki: on(0.7) ? undefined : false, wikiPos: pick(["end", "end", "front"]), injPos: on(0.1) ? pick(["start", "end"]) : undefined,
    ...(big ? { memBig: int(1, 12) } : {}), churn: on(0.15), ...(max ? { risuMaxTok: max, mcInfo: true, trimOff: on(0.3) } : { mcMax: [200000, 1000000, 2000000][seed % 3] }), side: on(0.1) ? (t) => (t % 3 === 0 ? "during" : t % 5 === 0 ? "between" : "") : undefined,
    desc: { cells: cells.map((c) => `${c.pos}${c.pos === "depth" ? c.depth : ""}/${c.kind}${["static", "digits", "full", "grow", "roll"].includes(c.kind) ? "" : c.every}/${c.role[0]}/${c.rows}${c.tag ? "<" + c.tag + (c.open ? "…" : "") + ">" : ""}`), deco: deco + (deco.startsWith("old") ? decoN : ""), pack, wrap, img, nomemo, mergeSys, hoist, conn, model, max, big, at: ats } };
}
