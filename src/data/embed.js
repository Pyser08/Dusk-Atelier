// v1.7.1 임베딩 호출·저장. 설정과 키는 이 기기의 로컬 저장소에만 둔다(백업·공유 내보내기에 안 들어감).
// 실패·지연은 조용히 건너뛰고 기존 검색키 방식으로 이어 간다(채팅을 막지 않는다).
import { hashText } from "../engine/chattext.js";
import { DEFAULT_EMBED, normCfg, buildRequest, parseResponse, pack, unpack, cosine, isReady, recordText, sceneText, isContextual } from "../engine/embed.js";

const CFG_KEY = "dusk.embed.cfg.v1", VEC_PREFIX = "dusk.embed.vec.v1.", BATCH = 32, MAX_NEW = 96;

export function createEmbedder(api, { log = (...a) => console.log("[Dusk 임베딩]", ...a) } = {}) {
  let cfg = normCfg(null), key = "", loaded = null, lastError = "", lastMs = 0;
  const vecs = new Map(), qcache = new Map(), pending = new Map();  // vecs: 폴더키 → {model, v:{해시:int8}}
  let local = null;
  const store = async () => local ??= (typeof api.getLocalPluginStorage === "function" ? await api.getLocalPluginStorage() : api.safeLocalStorage);
  const rd = async (k) => { try { const v = await (await store()).getItem(k); return typeof v === "string" ? JSON.parse(v) : v; } catch { return null; } };
  const wr = async (k, v) => { try { await (await store()).setItem(k, JSON.stringify(v)); return true; } catch (e) { log("저장 실패", e?.message ?? e); return false; } };

  const load = () => loaded ??= (async () => { const r = await rd(CFG_KEY); cfg = normCfg(r?.cfg); key = typeof r?.key === "string" ? r.key : "";
    // 보야지 주소와 모델 종류가 어긋난 저장값(예: 예전 기본 voyage-context-4 + /embeddings)은 새 기본값으로 바로잡는다.
    if (/voyageai\.com/i.test(cfg.url) && isContextual(cfg) !== /^voyage-context/i.test(cfg.model)) { cfg = normCfg({ ...cfg, url: DEFAULT_EMBED.url, model: DEFAULT_EMBED.model }); await wr(CFG_KEY, { cfg, key }); }
    return status(); })();
  const status = () => ({ ...cfg, hasKey: !!key, keyTail: key.slice(-4), ready: isReady(cfg, !!key), lastError, lastMs });
  async function save(patch) {
    await load(); const next = { ...cfg, ...patch }; delete next.key;
    const modelChanged = next.model !== cfg.model || next.url !== cfg.url;
    cfg = normCfg(next); if (typeof patch?.key === "string") key = patch.key.trim();
    if (modelChanged) { vecs.clear(); qcache.clear(); }
    const ok = await wr(CFG_KEY, { cfg, key }), back = ok ? await rd(CFG_KEY) : null;  // 저장 뒤 다시 읽어 실제로 남았는지 확인
    return { ...status(), persisted: !!back && back.key === key };
  }
  // texts: 글 배열. opts.groups: 같은 문서(인물)의 글 묶음들(컨텍스트 모드가 묶음 단위로 맥락을 반영). opts.type: document | query.
  async function embed(texts, { timeoutMs, groups = null, type = "document" } = {}) {
    await load(); if (!isReady(cfg, !!key)) throw new Error("임베딩 설정이 비어 있어요.");
    const out = [], ctxMode = isContextual(cfg), isCtxModel = /^voyage-context/i.test(cfg.model);
    if (ctxMode !== isCtxModel && /voyageai\.com/i.test(cfg.url)) throw new Error(ctxMode ? "컨텍스트 주소(/contextualizedembeddings)에는 voyage-context-* 모델만 쓸 수 있어요. 주소를 …/v1/embeddings로 바꾸거나 모델을 voyage-context-4로 바꾸세요." : "voyage-context-* 모델은 주소를 …/v1/contextualizedembeddings로 바꿔야 해요.");
    const units = groups ? groups.map((g) => g.slice(0, BATCH)) : texts.map((t) => [t]);
    const flat = units.flat(), reqs = ctxMode ? [units] : Array.from({ length: Math.ceil(flat.length / BATCH) }, (_, i) => flat.slice(i * BATCH, (i + 1) * BATCH));
    for (const part of reqs) {
      const count = ctxMode ? part.reduce((n, g) => n + g.length, 0) : part.length;
      const req = buildRequest(cfg, key, ctxMode ? { groups: part, type } : { texts: part, type }), ac = new AbortController(), t0 = Date.now();
      const timer = setTimeout(() => ac.abort(), timeoutMs ?? cfg.timeoutMs);
      try {
        const res = await api.nativeFetch(req.url, { method: "POST", headers: req.headers, body: req.body, signal: ac.signal });
        if (!res?.ok) { let d = ""; try { const j = await res.json(); d = String(j?.detail ?? j?.error?.message ?? j?.message ?? "").slice(0, 160); } catch { /* 본문이 없으면 코드만 */ } if (d) throw new Error(`HTTP ${res?.status}: ${d}`); }
        if (!res?.ok) throw new Error(res?.status === 401 || res?.status === 403 ? `키가 거절됐어요 (HTTP ${res.status}) — 키·주소가 같은 서비스 것인지 확인하세요` : `HTTP ${res?.status ?? "?"}`);
        const rows = parseResponse(await res.json(), count, ctxMode); if (!rows) throw new Error("응답 모양이 달라요");
        out.push(...rows); lastMs = Date.now() - t0; lastError = "";
      } catch (e) { lastError = ac.signal.aborted ? "시간 초과" : String(e?.message ?? e).slice(0, 120); throw new Error(lastError); } finally { clearTimeout(timer); }
    }
    return out;
  }
  async function test() {
    const t0 = Date.now(); const [v] = await embed(["연결 테스트"], { timeoutMs: 10000 });
    return { dim: v.length, ms: Date.now() - t0 };
  }
  // 이슈 #20: 풀어 둔 벡터를 기억하고(매 턴 수천 개 atob 반복 방지), 저장은 한 폴더에 하나씩만 모아서(8MB JSON을 턴마다 두 번 쓰던 문제)
  const unpacked = new WeakMap(), saving = new Map();
  const vecOf = (b, h) => { const s = b.v[h]; if (!s) return null; let m = unpacked.get(b); if (!m) unpacked.set(b, m = new Map()); let e = m.get(h); if (!e || e.s !== s) m.set(h, e = { s, a: unpack(s) }); return e.a; };
  function persist(fid, b) {
    const cur = saving.get(fid); if (cur) { cur.again = true; return cur.p; }
    const job = { again: false };
    job.p = (async () => { await new Promise((r) => setTimeout(r, 1500)); do { job.again = false; await wr(VEC_PREFIX + fid, b); } while (job.again); })().finally(() => saving.delete(fid));
    saving.set(fid, job); return job.p;
  }
  async function bucket(fid) {
    let b = vecs.get(fid); if (b && b.model === cfg.model) return b;
    const r = await rd(VEC_PREFIX + fid); b = r && r.model === cfg.model && r.v ? r : { model: cfg.model, v: {} }; vecs.set(fid, b); return b;
  }
  // 현재 장면 글과 기록들의 유사도: Map(기록 id → 0~1). 설정이 꺼져 있거나 실패하면 null.
  // 새로 필요한 벡터는 한 번에 모아 요청하고, 시간이 모자라면 뒤에서 계속해 저장한다(다음 요청부터 반영).
  async function scores(fid, folder, queryText, { budgetMs = null } = {}) {
    await load(); if (!isReady(cfg, !!key) || !String(queryText ?? "").trim()) return null;
    const q = String(queryText).slice(-1200), qh = hashText(q), b = await bucket(fid);
    const items = []; for (const p of Object.values(folder?.people ?? {})) for (const r of p.records ?? []) if (!r.orphan && r.valid !== false && !r.side) { const t = recordText(p, r); items.push({ id: r.id, h: hashText(t), t, pk: p.name }); }
    for (const sc of folder?.scenes ?? []) if (!sc.orphan && sc.id && sc.sum) { const t = sceneText(sc); items.push({ id: sc.id, h: hashText(t), t, pk: "\u0000scenes" }); }   // 2.2.2: 장면도 의미로 고른다
    const need = [...new Map(items.filter((x) => !b.v[x.h]).map((x) => [x.h, x])).values()].slice(0, MAX_NEW);
    const qv = qcache.get(qh);
    const jobKey = fid + ":" + qh + ":" + need.length;
    let work = pending.get(jobKey);
    if (!work && (need.length || !qv)) {
      work = (async () => {
        // 기록은 인물별 묶음(같은 문서의 조각)으로, 장면 글은 따로 query로 보낸다. 두 요청은 동시에 보낸다.
        const byP = new Map(); for (const x of need) { if (!byP.has(x.pk)) byP.set(x.pk, []); byP.get(x.pk).push(x); }
        const gs = [...byP.values()].flatMap((g) => Array.from({ length: Math.ceil(g.length / BATCH) }, (_, i) => g.slice(i * BATCH, (i + 1) * BATCH))), order = gs.flat();
        const [qs, ds] = await Promise.all([qv ? [] : embed([q], { type: "query" }), order.length ? embed(order.map((x) => x.t), { groups: gs.map((g) => g.map((x) => x.t)), type: "document" }) : []]);
        if (!qv) { qcache.set(qh, unpack(pack(qs[0]))); if (qcache.size > 20) qcache.delete(qcache.keys().next().value); }
        order.forEach((x, i) => { b.v[x.h] = pack(ds[i]); });
        if (need.length) persist(fid, b);
      })().catch((e) => log("임베딩 건너뜀:", e?.message ?? e)).finally(() => pending.delete(jobKey));
      pending.set(jobKey, work);
    }
    if (work) { const ms = budgetMs ?? cfg.timeoutMs; await Promise.race([work, new Promise((r) => setTimeout(r, ms))]); }
    const qvec = qcache.get(qh); if (!qvec) return null;
    const m = new Map(); for (const x of items) { const v = vecOf(b, x.h); if (v) m.set(x.id, cosine(qvec, v)); }
    return m.size ? m : null;
  }
  // 2.2.2 원문 조각 의미 점수: items [{id, h, t}]. 없는 벡터는 한 번에 최대 256개까지 만들고(나머지는 다음 요청에), 있는 것만 점수를 돌려준다.
  async function rawScores(fid, items, queryText, { budgetMs = null } = {}) {
    await load(); if (!isReady(cfg, !!key) || !items?.length || !String(queryText ?? "").trim()) return null;
    const q = String(queryText).slice(-1200), qh = hashText(q), b = await bucket(fid);
    const need = [...new Map(items.filter((x) => !b.v[x.h]).map((x) => [x.h, x])).values()].slice(0, 256), qv = qcache.get(qh);
    const jobKey = fid + ":raw:" + qh + ":" + need.length;
    let work = pending.get(jobKey);
    if (!work && (need.length || !qv)) {
      work = (async () => {
        const [qs, ds] = await Promise.all([qv ? [] : embed([q], { type: "query" }), need.length ? embed(need.map((x) => x.find ?? x.t), { type: "document" }) : []]);
        if (!qv) { qcache.set(qh, unpack(pack(qs[0]))); if (qcache.size > 20) qcache.delete(qcache.keys().next().value); }
        need.forEach((x, i) => { b.v[x.h] = pack(ds[i]); });
        if (need.length) persist(fid, b);
      })().catch((e) => log("원문 임베딩 건너뜀:", e?.message ?? e)).finally(() => pending.delete(jobKey));
      pending.set(jobKey, work);
    }
    if (work) { const ms = budgetMs ?? cfg.timeoutMs; await Promise.race([work, new Promise((r) => setTimeout(r, ms))]); }
    const qvec = qcache.get(qh); if (!qvec) return null;
    const m = new Map(); for (const x of items) { const v = vecOf(b, x.h) ?? (x.h0 ? vecOf(b, x.h0) : null); if (v) m.set(x.id, cosine(qvec, v)); }   // 이름 통일로 글이 바뀐 조각은 새 벡터가 생길 때까지 예전 벡터
    return m.size ? m : null;
  }
  async function clear() { vecs.clear(); qcache.clear(); const s = await store(); try { for (const k of await (s.keys?.() ?? [])) if (String(k).startsWith(VEC_PREFIX)) await s.removeItem(k); } catch { /* 일부만 지워져도 모델이 바뀌면 자동 무시 */ } }
  return { load, status, keyValue: () => key, save, test, embed, scores, rawScores, clear, cfg: () => cfg };
}
