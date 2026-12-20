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
  async function embed(texts, { timeoutMs, groups = null, type = "document", onBatch = null } = {}) {
    await load(); if (!isReady(cfg, !!key)) throw new Error("임베딩 설정이 비어 있어요.");
    const out = [], ctxMode = isContextual(cfg), isCtxModel = /^voyage-context/i.test(cfg.model);
    if (ctxMode !== isCtxModel && /voyageai\.com/i.test(cfg.url)) throw new Error(ctxMode ? "컨텍스트 주소(/contextualizedembeddings)에는 voyage-context-* 모델만 쓸 수 있어요. 주소를 …/v1/embeddings로 바꾸거나 모델을 voyage-context-4로 바꾸세요." : "voyage-context-* 모델은 주소를 …/v1/contextualizedembeddings로 바꿔야 해요.");
    const units = groups ? groups.map((g) => g.slice(0, BATCH)) : texts.map((t) => [t]);
    const flat = units.flat(), reqs = ctxMode ? [units] : Array.from({ length: Math.ceil(flat.length / BATCH) }, (_, i) => flat.slice(i * BATCH, (i + 1) * BATCH));
    for (const part of reqs) {
      const count = ctxMode ? part.reduce((n, g) => n + g.length, 0) : part.length;
      const wf = (t) => (typeof t === "string" && typeof t.toWellFormed === "function" ? t.toWellFormed() : String(t ?? "").replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "\uFFFD"));   // 12-10 신고 #143(옛 본체에서도)
      const req = buildRequest(cfg, key, ctxMode ? { groups: part.map((g) => g.map(wf)), type } : { texts: part.map(wf), type }), ac = new AbortController(), t0 = Date.now();
      const timer = setTimeout(() => ac.abort(), timeoutMs ?? cfg.timeoutMs);
      try {
        // 신고 #50 B2: 호스트가 AbortSignal을 무시해도 묶음마다 끝나게
        const res = await Promise.race([api.nativeFetch(req.url, { method: "POST", headers: req.headers, body: req.body, signal: ac.signal }), new Promise((_, rej) => ac.signal.addEventListener("abort", () => rej(new Error("시간 초과")), { once: true }))]);
        if (!res?.ok) { let d = ""; try { const j = await res.json(); d = String(j?.detail ?? j?.error?.message ?? j?.message ?? "").slice(0, 160); } catch { /* 본문이 없으면 코드만 */ } if (d) throw new Error(`HTTP ${res?.status}: ${d}`); }
        if (!res?.ok) throw new Error(res?.status === 401 || res?.status === 403 ? `키가 거절됐어요 (HTTP ${res.status}) — 키·주소가 같은 서비스 것인지 확인하세요` : `HTTP ${res?.status ?? "?"}`);
        const rows = parseResponse(await res.json(), count, ctxMode); if (!rows) throw new Error("응답 모양이 달라요");
        const at = out.length; out.push(...rows); lastMs = Date.now() - t0; lastError = "";
        try { onBatch?.(rows, at); } catch { /* 반영 실패는 다음에 다시 */ }   // 신고 #50 B2: 뒤 묶음이 실패해도 앞 묶음 결과는 남긴다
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
  // 신고 #50 B2: 한 덩어리(10MB) 대신 해시 앞 두 글자로 256조각. 바뀐 조각만, 진행 중인 임베딩이 끝난 뒤 하나씩 쓴다.
  // 목록 키(<폴더>.m)에 모델·쓰인 조각을 적어 두고, 읽을 때는 그 조각만 한꺼번에 읽는다. 예전 한 덩어리 키는 다 옮겨 쓴 뒤 지운다.
  const shardOf = (h) => String(h).slice(0, 2), META = (fid) => VEC_PREFIX + fid + ".m", SHARD = (fid, x) => VEC_PREFIX + fid + "." + x;
  const busy = (fid) => [...pending.entries()].filter(([k]) => k.startsWith(fid + ":")).map(([, p]) => p);
  const del = async (k) => { const st = await store(); if (typeof st.removeItem === "function") await st.removeItem(k); else await st.setItem(k, ""); };
  function persist(fid, b) {
    const cur = saving.get(fid); if (cur) { cur.again = true; return cur.p; }
    const job = { again: false };
    job.p = (async () => {
      await new Promise((r) => setTimeout(r, 1500));
      do {
        job.again = false;
        let w; while ((w = busy(fid)).length) await Promise.allSettled(w);   // 임베딩 묶음 사이에 끼어들지 않게
        const dirty = [...(b.dirty ?? [])]; b.dirty = new Set();
        let ok = true;
        // 12-19 이슈 #20: 조각마다 벡터 전체(수천 개)를 Object.entries로 다시 펼쳤다 → 한 번만 훑어 조각별로 나눈다
        const want = new Set(dirty), parts = new Map();
        for (const h in b.v) { const x = shardOf(h); if (!want.has(x)) continue; let p = parts.get(x); if (!p) parts.set(x, p = {}); p[h] = b.v[h]; }
        for (const x of dirty) {
          if (!(await wr(SHARD(fid, x), parts.get(x) ?? {}))) { ok = false; b.dirty.add(x); }
        }
        const shards = [...new Set(Object.keys(b.v).map(shardOf))].sort();
        if (ok && (await wr(META(fid), { model: b.model, shards }))) { if (b.legacy) { try { await del(VEC_PREFIX + fid); b.legacy = false; } catch (e) { log("예전 캐시 지우기 실패", e?.message ?? e); } } }
        else { log("벡터 저장 실패 — 다음에 다시 써요"); job.again = false; }
      } while (job.again);
    })().finally(() => saving.delete(fid));
    saving.set(fid, job); return job.p;
  }
  const mark = (b, hs) => { b.dirty ??= new Set(); for (const h of hs) b.dirty.add(shardOf(h)); };
  const loadingB = new Map();
  async function bucket(fid) {
    let b = vecs.get(fid); if (b && b.model === cfg.model) return b;
    if (loadingB.has(fid)) return loadingB.get(fid);   // 처음 읽기를 두 번 만들지 않게
    const p = (async () => {
      const meta = await rd(META(fid));
      if (meta && meta.model === cfg.model && Array.isArray(meta.shards)) {
        const v = {}; const parts = [];   // 점검 보고(#83) 2-5: 조각 최대 256개를 한꺼번에 읽지 않고 16개씩
        for (let i = 0; i < meta.shards.length; i += 16) parts.push(...await Promise.all(meta.shards.slice(i, i + 16).map((x) => rd(SHARD(fid, x)))));
        for (const part of parts) if (part && typeof part === "object") Object.assign(v, part);
        return { model: cfg.model, v };
      }
      const r = await rd(VEC_PREFIX + fid);   // 예전 한 덩어리
      if (r && r.model === cfg.model && r.v) { const nb = { model: cfg.model, v: r.v, legacy: true }; mark(nb, Object.keys(r.v)); persist(fid, nb); return nb; }
      return { model: cfg.model, v: {} };
    })();
    loadingB.set(fid, p);
    // 점검 보고(#83) 2-5: 채팅을 바꿔도 벡터를 계속 들고 있었다 → 최근 3개 채팅만 메모리에
    try { b = await p; vecs.delete(fid); vecs.set(fid, b); while (vecs.size > 3) vecs.delete(vecs.keys().next().value); return b; } finally { loadingB.delete(fid); }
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
    const jobKey = fid + ":" + qh;
    let work = pending.get(jobKey);
    if (!work && (need.length || !qv)) {
      work = (async () => {
        // 기록은 인물별 묶음(같은 문서의 조각)으로, 장면 글은 따로 query로 보낸다. 두 요청은 동시에 보낸다.
        const byP = new Map(); for (const x of need) { if (!byP.has(x.pk)) byP.set(x.pk, []); byP.get(x.pk).push(x); }
        const gs = [...byP.values()].flatMap((g) => Array.from({ length: Math.ceil(g.length / BATCH) }, (_, i) => g.slice(i * BATCH, (i + 1) * BATCH))), order = gs.flat();
        const put = (rows, at) => { rows.forEach((v, i) => { const x = order[at + i]; if (x && v) b.v[x.h] = pack(v); }); mark(b, order.slice(at, at + rows.length).map((x) => x.h)); persist(fid, b); };
        const qp = qv ? Promise.resolve() : embed([q], { type: "query" }).then((qs) => { qcache.set(qh, unpack(pack(qs[0]))); if (qcache.size > 20) qcache.delete(qcache.keys().next().value); });
        await Promise.all([qp, order.length ? embed(order.map((x) => x.t), { groups: gs.map((g) => g.map((x) => x.t)), type: "document", onBatch: put }) : null]);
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
    const jobKey = fid + ":raw:" + qh;
    let work = pending.get(jobKey);
    if (!work && (need.length || !qv)) {
      work = (async () => {
        const put = (rows, at) => { rows.forEach((v, i) => { const x = need[at + i]; if (x && v) b.v[x.h] = pack(v); }); mark(b, need.slice(at, at + rows.length).map((x) => x.h)); persist(fid, b); };
        const qp = qv ? Promise.resolve() : embed([q], { type: "query" }).then((qs) => { qcache.set(qh, unpack(pack(qs[0]))); if (qcache.size > 20) qcache.delete(qcache.keys().next().value); });   // 질문 벡터는 받는 즉시(문서 묶음을 기다리지 않음)
        await Promise.all([qp, need.length ? embed(need.map((x) => x.find ?? x.t), { type: "document", onBatch: put }) : null]);
      })().catch((e) => log("원문 임베딩 건너뜀:", e?.message ?? e)).finally(() => pending.delete(jobKey));
      pending.set(jobKey, work);
    }
    if (work) { const ms = budgetMs ?? cfg.timeoutMs; await Promise.race([work, new Promise((r) => setTimeout(r, ms))]); }
    const qvec = qcache.get(qh); if (!qvec) return null;
    const m = new Map(); for (const x of items) { const v = vecOf(b, x.h) ?? (x.h0 ? vecOf(b, x.h0) : null); if (v) m.set(x.id, cosine(qvec, v)); }   // 이름 통일로 글이 바뀐 조각은 새 벡터가 생길 때까지 예전 벡터
    return m.size ? m : null;
  }
  // 조각·예전 키를 먼저, 목록 키(.m)는 마지막에 지운다
  async function clear() { vecs.clear(); qcache.clear(); const s = await store(); try { const ks = (await (s.keys?.() ?? [])).map(String).filter((k) => k.startsWith(VEC_PREFIX)); for (const k of ks.filter((k) => !k.endsWith(".m"))) await del(k); for (const k of ks.filter((k) => k.endsWith(".m"))) await del(k); } catch { /* 일부만 지워져도 모델이 바뀌면 자동 무시 */ } }
  // 화면 표시용: 이 폴더 캐시 크기(조각 + 예전 키)
  async function bytes(fid) { let n = 0; const len = async (k) => { try { const v = await (await store()).getItem(k); return typeof v === "string" ? v.length : 0; } catch { return 0; } };
    n += await len(VEC_PREFIX + fid); const meta = await rd(META(fid)); for (const x of meta?.shards ?? []) n += await len(SHARD(fid, x)); return n; }
  return { load, status, keyValue: () => key, save, test, embed, scores, rawScores, clear, bytes, cfg: () => cfg };
}
