// 장기기억 v3 저장소: v2와 같은 메서드 + 채팅별 인물 위키(wiki) + 리수폿 가져오기. 직렬 쓰기 큐.
// v2·v1 원본 키는 지우지 않는다(백업으로 남김). 인덱스를 마지막에 써서 중간에 끊겨도 다시 이전된다.
import { forgetResume } from "./callresume.js";
import { pruneRecords } from "../engine/memorygrade.js";
import { DEFAULT_SETTINGS, INDEX_KEY as V2_INDEX, FOLDER_PREFIX as V2_FOLDER, LEGACY_KEY, folderIdOf, emptyFolder, countsOf, migrateV1 } from "./memorystore.js";
import { markEdited } from "../engine/markedited.js";
import { V3, indexV2toV3, folderV2toV3, parsePotBundle, botPeople } from "../engine/memoryv3.js";
import { migrateIndex } from "../engine/memoryswitch.js";
import { followDefaults, DUSK_FOLLOW } from "../engine/defaultfollow.js";
import { rewindWiki } from "../engine/pot/wiki-rewind.js";
import { reconcile } from "../engine/memoryreconcile.js";
import { logFailure } from "./memlog.js";

export const INDEX_KEY = "dusk.mem.v3.index";
export const FOLDER_PREFIX = "dusk.mem.v3.f.";

const newIndex = () => ({ v: V3, settings: structuredClone(DEFAULT_SETTINGS), bots: {}, folders: {}, status: { hook: "pending", processed: 0, lastSuccessAt: 0, lastError: "" }, pot: { settings: null, importedAt: 0, sources: [] } });
const parse = (raw) => { try { return markEdited(typeof raw === "string" ? JSON.parse(raw) : raw && typeof raw === "object" ? raw : null); } catch { return null; } };   // 직접 고친 기록 표시를 user로 맞춘다(#320-6)
const wikiDocs = (w) => Object.keys(w?.documents ?? {}).length;

// 신고 #362: 본가 리스는 큰 값(256KB부터 따로 저장)을 읽다 실패해도 오류 대신 null을 준다. 그걸 '기억이 없는 채팅'으로 보고 빈 폴더를 덮어써서
//   기록이 통째로 사라지고 위키(런타임이 들고 있던 사본)만 남았다 → null이면 키 목록에 그 키가 있는지 본다.
// 반환: true = 있는데 못 읽음 · false = 정말 없음 · null = 목록을 볼 수 없음
export async function hasKey(ps, k) {
  if (typeof ps?.keys !== "function") return null;
  try { const L = await ps.keys(); return Array.isArray(L) ? L.includes(k) : null; } catch { return null; }
}
export const UNREADABLE = "unreadable";
export const unreadableError = (k) => Object.assign(new Error("저장된 기억이 있는데 지금 읽지 못했어요. 덮어쓰지 않도록 저장을 멈췄어요. 리스를 새로고침해 주세요."), { code: UNREADABLE, key: k });

// opts.storage: getItem/setItem/removeItem을 가진 저장소(기본 api.pluginStorage). Dusk Cellar가 있으면 memoryremote.js가
// 채팅 기억 폴더(dusk.mem.v3.f.*)만 서버로 보낸다(1.8.3).
export function createMemoryStoreV3(api, { storage, deferMs = 0, timers = globalThis, onPrune = null, policyOf = null } = {}) {
  const ps = storage ?? api.pluginStorage;
  // 12-19 신고 #291: 1MB 가까운 폴더를 쓰는 호출이 끝나지 않자(호스트가 답을 안 줌) 직렬 쓰기 줄 전체가 멈추고, 그걸 기다리던 기억 넣기 훅 때문에 본 요청도 안 나갔다
  //   → 저장소 호출에 상한을 둔다. 넘기면 실패로 보고(모인 쓰기는 남겨 두어 다음에 다시 쓴다) 줄을 풀어 준다
  const IO_WAIT = 30000;
  // 신고 #311: Dusk Cellar 모드는 큰 폴더(수 MB)를 올리는 데만 10초 넘게 걸린다 → 쓰기 상한은 크기에 맞춰 늘린다(1MB마다 10초, 최대 2분)
  const timed = (p, what, wait = IO_WAIT) => { let t = null; const late = new Promise((_, rej) => { t = (timers.setTimeout ?? setTimeout)(() => rej(new Error(`${what}: 저장소가 ${Math.round(wait / 1000)}초 동안 답하지 않았어요`)), wait); t?.unref?.(); }); return Promise.race([Promise.resolve(p), late]).finally(() => (timers.clearTimeout ?? clearTimeout)(t)); };
  // 웹 리스는 막 켰을 때 'Failed to load plugin storage index'로 읽기가 잠깐 실패할 수 있다. 잠깐 쉬고 두 번 더 읽어 본다.
  // 신고 #362: null인데 저장소에는 있는 키면 '없음'이 아니라 '못 읽음'이다 → 다시 읽어 보고, 그래도 안 되면 오류(부른 쪽이 빈 폴더로 덮어쓰지 않게)
  const UNREAD_MS = 15000, unread = new Map();   // key → 마지막으로 못 읽은 때(그 뒤 잠깐은 기다리지 않고 한 번만 읽어 본다)
  const listed = async (k) => {
    const has = await (typeof storage?.has === "function" ? storage.has(k) : hasKey(ps, k));
    if (has !== null || !k.startsWith(FOLDER_PREFIX)) return !!has;
    const meta = parse(pend.has(INDEX_KEY) ? pend.get(INDEX_KEY) : await ps.getItem(INDEX_KEY))?.folders?.[k.slice(FOLDER_PREFIX.length)];   // 키 목록이 없는 곳: 우리 목록에 내용이 있다고 적혀 있나
    return Object.values(meta?.counts ?? {}).some((n) => n > 0);
  };
  const readRetry = async (k) => {
    const once = Date.now() - (unread.get(k) ?? -Infinity) < UNREAD_MS;
    for (let n = 0; ; n++) {
      try {
        const raw = await timed(ps.getItem(k), `읽기 ${k}`);
        if (raw == null && await timed(listed(k), `키 목록 ${k}`)) throw unreadableError(k);
        unread.delete(k); return raw;
      } catch (e) {
        const lost = e?.code === UNREADABLE;
        if (n >= 2 || (lost && once)) { if (lost) unread.set(k, Date.now()); throw e; }
        await new Promise((r) => setTimeout(r, n ? 1200 : 400));
      }
    }
  };
  let chain = Promise.resolve();
  const serial = (fn) => { const run = chain.then(fn, fn); chain = run.then(() => {}, () => {}); return run; };
  // 원문(문자열) 짧은 캐시(v1.8.3, 홈·기억 탭 속도): 인덱스와 채팅 기억 폴더를 같은 화면에서 여러 번 읽던 것을 한 번으로.
  // 문자열만 캐시하고 읽을 때마다 새로 파싱하므로 받은 쪽이 고쳐도 새지 않는다. 이 저장소만 쓰는 키이고,
  // 쓰기·삭제 때 비우며 실패하면 캐시하지 않는다. 시간 제한(5초)은 다른 기기에서 바뀐 값을 늦게라도 보게 하는 안전장치.
  const RAW_TTL = 5000, RAW_MAX = 6, RAW_HANG = 60000;   // 신고 #5: 5초는 다 읽은 때부터 센다. 읽는 중이면 같이 기다린다(응답 없는 읽기는 60초 뒤 새로)
  const raws = new Map();   // key → { t, p: Promise<raw> }
  const rawGet = (k) => {
    const hit = raws.get(k);
    if (hit && Date.now() - hit.t < (hit.done ? RAW_TTL : RAW_HANG)) return hit.p;
    const ent = { t: Date.now(), done: false, p: null };
    // 12-19 OOM: 다 읽은 원문(폴더는 수 MB)을 TTL 뒤에도 붙잡지 않게 TTL이 지나면 놓는다
    ent.p = readRetry(k).then((r) => { ent.done = true; ent.t = Date.now(); if (typeof r !== "string" && raws.get(k) === ent) raws.delete(k); else { const d = (timers.setTimeout ?? setTimeout)(() => { if (raws.get(k) === ent) raws.delete(k); }, RAW_TTL + 50); d?.unref?.(); } return r; }, (e) => { if (raws.get(k) === ent) raws.delete(k); throw e; });
    raws.delete(k); raws.set(k, ent);
    while (raws.size > RAW_MAX) raws.delete(raws.keys().next().value);
    return ent.p;
  };
  const get = async (k) => (pend.has(k) ? ownPend(k) : parse(await rawGet(k)));
  // 11-24 성능: 읽기 전용 공유 파싱(같은 원문이면 다시 파싱하지 않음). 받은 값은 여럿이 같이 쓰므로 고치면 안 된다
  const parsed = new Map(), PARSED_MS = 60e3; let parsedT = null;   // key → { raw, v }
  const peek = async (k) => {
    if (pend.has(k)) return pend.get(k);   // 읽기 전용 약속(고치지 말 것)
    const raw = await rawGet(k), hit = parsed.get(k);
    if (hit && hit.raw === raw) return hit.v;
    const v = parse(raw); parsed.delete(k); if (typeof raw === "string") parsed.set(k, { raw, v });
    while (parsed.size > 2) parsed.delete(parsed.keys().next().value);   // 12-19 OOM: 해석한 폴더 사본은 둘까지
    if (deferMs > 0) { (timers.clearTimeout ?? clearTimeout)(parsedT); parsedT = (timers.setTimeout ?? setTimeout)(() => parsed.clear(), PARSED_MS); parsedT?.unref?.(); }   // 신고 #323-13: 안 쓰는 동안 붙잡지 않는다
    return v;
  };
  // 점검 보고(#83) 2-1: 한 턴에 여러 기능이 각자 updateFolder를 불러 폴더(수 MB)와 인덱스를 통째로 8번씩 썼다.
  // deferMs > 0이면 폴더·인덱스 쓰기를 메모리에 모았다가 잠시 뒤 키마다 한 번만 쓴다. 모이는 동안 읽기는 모인 값을 본다.
  // 쓰기 실패는 다음 updateFolder/updateIndex에서 한 번 알린다(예전처럼 용량 부족을 사용자에게 보이게).
  const pend = new Map();   // key → 저장할 값(저장소가 가진 객체)
  // 12-21 가볍게: 모인 값의 JSON 글을 처음 필요할 때 한 번만 만들어 둔다 → 모인 값을 읽을 때 통째 복사(structuredClone, 수 MB면 수십 ms) 대신 글을 풀고,
  //   저장할 때 다시 글로 바꾸지 않는다. 모인 값은 고치지 않는다(고칠 사본은 늘 이 글에서 새로 푼다).
  const pendBody = new Map();   // key → JSON 글
  const bodyOf = (k) => { let b = pendBody.get(k); if (typeof b !== "string") { b = JSON.stringify(pend.get(k)); pendBody.set(k, b); } return b; };
  const ownPend = (k) => JSON.parse(bodyOf(k));
  let flushT = null, flushing = null, lastErr = null;
  const own = (v) => (v && typeof v === "object" ? structuredClone(v) : v);
  // 신고 #323-6: 지우는 동안(hold)엔 새로 쓰지 않는다. 느린 저장소에서 이미 쓰던 것이 지우기보다 늦게 끝나 지운 기억이 되살아났다
  let hold = null, retryT = null, retryN = 0; const RETRY = [5e3, 20e3, 60e3];
  async function flush() {
    if (flushT) { (timers.clearTimeout ?? clearTimeout)(flushT); flushT = null; }
    while (hold || flushing) await (hold ?? flushing);
    if (!pend.size) return;
    let failed = false;
    flushing = (async () => {
      const keys = [...pend.keys()].sort((a, b) => (a === INDEX_KEY) - (b === INDEX_KEY));   // 인덱스는 마지막에(중간에 끊겨도 폴더가 먼저)
      for (const k of keys) {
        if (!pend.has(k)) continue;
        if (k === INDEX_KEY && failed) continue;   // 신고 #323-6: 폴더를 못 썼으면 목록도 미룬다(목록에만 있고 내용이 없는 기억이 생기지 않게)
        // 신고 #211 3-6: 다 쓸 때까지 pend에 남겨 둔다(쓰는 사이 읽기가 디스크의 옛 값을 보지 않게). 그 사이 새 값이 들어왔으면 그대로 둔다.
        const v = pend.get(k), body = bodyOf(k);
        try { await setNow(k, v, body); if (pend.get(k) === v) { pend.delete(k); pendBody.delete(k); } } catch (e) { lastErr = e; failed = true; }
      }
    })().finally(() => { flushing = null; });
    await flushing;
    if (!failed) { retryN = 0; return; }
    if (retryT || !deferMs || retryN >= RETRY.length) return;   // 못 쓴 것은 잠시 뒤 다시(세 번까지. 그 뒤엔 다음에 쓸 때)
    retryT = (timers.setTimeout ?? setTimeout)(() => { retryT = null; flush().catch(() => {}); }, RETRY[retryN++]); retryT?.unref?.();
  }
  // 지우기: 지울 폴더의 모아 둔 쓰기를 먼저 버리고, 이미 쓰는 중인 것이 끝난 다음에 지운다
  const removing = (keys, fn) => serial(async () => {
    let done; hold = new Promise((r) => { done = r; });
    try {
      const drop = async () => { for (const k of await keys()) { pend.delete(k); pendBody.delete(k); touches.delete(k); } };
      await drop(); while (flushing) await flushing; await drop();
      return await fn();
    } finally { hold = null; done(); if (pend.size) schedule(); }
  });
  // 신고 #320-25: 보낼 때마다 '쓴 기록 횟수'만 올리려고 폴더(수 MB)를 통째로 한 번 더 저장했다 → 가벼운 고치기는 모아 두었다가 다음에 그 폴더를 저장할 때 함께 넣는다.
  // 저장할 일이 없으면(기록 끔) TOUCH_MAX번 모이거나 TOUCH_MS가 지났을 때, 다른 채팅 것이 들어올 때, 화면을 숨기거나 flush할 때 저장한다. 읽을 때는 overlay로 겹쳐 본다.
  const TOUCH_MAX = 6, TOUCH_MS = 180e3, touches = new Map();   // 폴더 키 → { chaId, chatId, fns }
  let touchT = null;
  const applyTouches = (fk, folder) => { const t = touches.get(fk); if (!t) return false; for (const f of t.fns) { try { f(folder); } catch { /* 하나 실패해도 나머지는 */ } } return true; };
  const saveTouches = (only = null) => serial(async () => {
    if (touchT) { (timers.clearTimeout ?? clearTimeout)(touchT); touchT = null; }
    for (const [fk, t] of [...touches]) {
      if (only && !only(fk)) continue;
      try {
        const folder = pend.has(fk) ? ownPend(fk) : await readFolder(t.chaId, t.chatId);
        if (folder) { applyTouches(fk, folder); await set(fk, folder, { defer: true }); }   // 횟수만 바뀌므로 인덱스는 쓰지 않는다
      } catch (e) { if (e?.code !== UNREADABLE) throw e; }   // 신고 #362: 못 읽는 폴더의 횟수는 버린다(다른 폴더의 저장까지 막지 않게)
      touches.delete(fk);
    }
  });
  const schedule = () => { if (flushT || !deferMs) return; flushT = (timers.setTimeout ?? setTimeout)(() => { flushT = null; flush().catch(() => {}); }, deferMs); flushT?.unref?.(); };
  try { globalThis.document?.addEventListener?.("visibilitychange", () => { if (globalThis.document.visibilityState === "hidden") (touches.size ? saveTouches() : Promise.resolve()).then(flush).catch(() => {}); }); } catch { /* 문서 없음 */ }
  const takeErr = () => { const e = lastErr; lastErr = null; if (e) throw e; };
  // 신고 #311: 글자 수×2(UTF-16)로 적어 실제(7.6MB)보다 크게(12.15MB) 보였다 → 알림엔 실제 바이트(UTF-8). 실패할 때만 센다
  const sizeMB = (str) => { try { return (new TextEncoder().encode(str).length / 1048576).toFixed(2); } catch { return (str.length * 2 / 1048576).toFixed(2); } };
  const writeWait = (body) => Math.min(120e3, IO_WAIT + Math.floor(String(body ?? "").length * 2 / 1048576) * 10e3);
  const set = async (k, v, { defer = false } = {}) => {
    if (defer && deferMs > 0) { raws.delete(k); parsed.delete(k); pendBody.delete(k); pend.set(k, v); schedule(); return true; }
    pend.delete(k); pendBody.delete(k);
    return setNow(k, v);
  };
  const setNow = async (k, v, pre = null) => {
    raws.delete(k); parsed.delete(k);
    // 일부 호스트는 실패를 throw 대신 false로 알린다 → 저장 실패로 처리(버그 1: 실패를 성공으로 보고 계속 진행하던 문제)
    // 실패하면 어떤 키가 얼마나 컸는지 같이 알린다(장편에서 용량 한도 제보를 바로 판단하려고).
    const body = typeof pre === "string" ? pre : JSON.stringify(v);
    const sized = (why) => Object.assign(new Error(`${why} — ${k} 약 ${sizeMB(body)}MB`), { key: k, bytes: body.length * 2 });
    try {
      let r; try { r = await timed(ps.setItem(k, body), "쓰기", writeWait(body)); } catch (e) { throw sized(`저장소에 쓰지 못했어요: ${e?.message ?? e}`); }
      if (r === false) throw sized("저장소에 쓰지 못했어요(용량 부족 또는 권한)");
      return r;
    } finally { raws.delete(k); }
  };
  const forget = (hit) => forgetResume(api, hit).catch(() => {});   // 신고 #365에서 만든 '읽은 데까지' 칸도 같이 지운다
  const rm = (k) => { pend.delete(k); pendBody.delete(k); raws.delete(k); parsed.delete(k); unread.delete(k); return ps.removeItem(k); };

  // 직접 바꾸지 않은 기억 넣기 토큰은 기본값을 따라간다(settings.edited = 직접 바꾼 키)
  const withFollow = (idx) => { idx.settings.edited = followDefaults(idx.settings, DEFAULT_SETTINGS, idx.settings.edited, DUSK_FOLLOW); return idx; };
  let idxPeek = null;
  const readIndex = async () => indexOf(await get(INDEX_KEY));
  const readIndexOwn = async () => (pend.has(INDEX_KEY) ? ownPend(INDEX_KEY) : readIndex());   // 모인 값의 사본(fn이 중간에 실패해도 모인 값은 그대로)
  const indexOf = (raw) => {
    if (!raw || raw.v !== V3) return withFollow(migrateIndex(newIndex()));
    const base = newIndex();
    // v3.1(rev 1): 리수폿 설정·봇별/인물별 끄기 칸을 채운다. 켜져 있던 것은 그대로다(memoryswitch.js)
    return withFollow(migrateIndex({ ...base, ...raw, settings: { ...base.settings, ...raw.settings, inject: { ...base.settings.inject, ...raw.settings?.inject }, loreRef: { ...base.settings.loreRef, ...raw.settings?.loreRef }, model: { ...base.settings.model, ...raw.settings?.model }, flow: { ...base.settings.flow, ...raw.settings?.flow } }, bots: raw.bots ?? {}, folders: raw.folders ?? {}, status: { ...base.status, ...raw.status }, pot: { ...base.pot, ...raw.pot } }));
  };
  const writeFolder = async (idx, folder, defer = false) => {
    for (const p of Object.values(folder.people)) {
      const had = p.records ?? []; p.records = pruneRecords(had, idx.settings.personCap);
      // 12-27: 말없이 지워지지 않게 알린다(속성 기록과 사라진 응답의 기록은 빼고 센다)
      const gone = onPrune && p.records.length < had.length ? had.filter((r) => !r.side && !r.orphan).length - p.records.filter((r) => !r.side && !r.orphan).length : 0;
      if (gone > 0) try { onPrune({ folder, name: p.name, gone, cap: idx.settings.personCap }); } catch { /* 알림 실패는 저장에 영향 없음 */ }
    }
    const id = folderIdOf(folder.chaId, folder.chatId);
    await set(FOLDER_PREFIX + id, folder, { defer });
    idx.folders[id] = { chaId: folder.chaId, chatId: folder.chatId, updatedAt: Date.now(), counts: { ...countsOf(folder), wiki: wikiDocs(folder.wiki) } };
    await set(INDEX_KEY, idx, { defer });
    return id;
  };
  const readFolder = async (chaId, chatId) => { const f = await get(FOLDER_PREFIX + folderIdOf(chaId, chatId)); return f?.v === V3 ? f : null; };
  const softFolder = (chaId, chatId) => readFolder(chaId, chatId).catch((e) => { if (e?.code !== UNREADABLE) throw e; return null; });   // 여럿을 모아 볼 때: 못 읽는 것 하나 때문에 전부 막지 않는다
  // 모두 지우기는 목록을 못 읽어도 된다(그때는 저장소의 키로 폴더를 찾는다) — 못 읽는 상태에서 빠져나올 길
  const indexToWipe = () => readIndex().catch(async (e) => {
    if (e?.code !== UNREADABLE) throw e;
    const idx = indexOf(null); for (const k of (await api.pluginStorage?.keys?.()) ?? []) if (String(k).startsWith(FOLDER_PREFIX)) idx.folders[k.slice(FOLDER_PREFIX.length)] = {};
    return idx;
  });
  const blank = (chaId, chatId, extra) => ({ ...emptyFolder(chaId, chatId, extra), v: V3, wiki: null });

  // 인물 위키가 '런타임(리수폿 컨트롤러) 밖'에서 바뀌었을 때 알리는 구독자. 화면이 저장소에 직접 쓴 위키를
  // 기억 흐름 런타임의 사본이 모르면 방금 만든 문서를 AI 도구가 못 찾는다(v1.7.0).
  const wikiListeners = new Set();
  return {
    serial: (fn) => serial(async () => { await flush(); return fn(); }),   // 밖(memoryremote 등)에서 저장소를 직접 만지기 전에 모인 쓰기부터
    // 원문 캐시 비우기(저장 위치가 바뀌었을 때)
    dropCache: () => { raws.clear(); parsed.clear(); idxPeek = null; },
    getIndex: () => readIndex(),
    // 신고 #11: 읽기 전용 인덱스(같은 원문이면 해석·변환을 다시 하지 않음). 받은 값을 고치면 안 된다
    flush: async () => { if (touches.size) await saveTouches(); return serial(flush); },
    // 가벼운 고치기 모으기(위 applyTouches 설명). 저장소가 모아 쓰기를 안 하면 예전처럼 바로 저장한다
    touchFolder: async (chaId, chatId, fn) => {
      const fk = FOLDER_PREFIX + folderIdOf(chaId, chatId), other = [...touches.keys()].some((k) => k !== fk);
      let t = touches.get(fk); if (!t) touches.set(fk, t = { chaId, chatId, fns: [] }); t.fns.push(fn);
      if (!deferMs || t.fns.length >= TOUCH_MAX) return saveTouches((k) => k === fk);
      if (other) await saveTouches((k) => k !== fk);
      if (!touchT) { touchT = (timers.setTimeout ?? setTimeout)(() => { touchT = null; saveTouches().catch(() => {}); }, TOUCH_MS); touchT?.unref?.(); }
    },
    overlay: (chaId, chatId, folder) => { if (folder) applyTouches(FOLDER_PREFIX + folderIdOf(chaId, chatId), folder); return folder; },   // 아직 저장 안 한 횟수까지 겹쳐 본다(사본에만)
    peekIndex: async () => { if (pend.has(INDEX_KEY)) return pend.get(INDEX_KEY); const raw = await rawGet(INDEX_KEY); if (typeof raw !== "string") return readIndex(); if (idxPeek?.raw !== raw) idxPeek = { raw, v: indexOf(parse(raw)) }; return idxPeek.v; },
    updateIndex: (fn) => serial(async () => { takeErr(); const idx = await readIndexOwn(); const r = await fn(idx); await set(INDEX_KEY, idx, { defer: true }); return r; }),
    getFolder: readFolder,
    peekFolder: async (chaId, chatId) => { const f = await peek(FOLDER_PREFIX + folderIdOf(chaId, chatId)); return f?.v === V3 ? f : null; },   // 읽기 전용(고치지 말 것)
    onWikiWritten: (fn) => { wikiListeners.add(fn); return () => wikiListeners.delete(fn); },
    // 임계구역 안에서 읽고-수정-쓰기. LLM 호출은 이 밖에서 할 것. opts.fromRuntime: 런타임이 자기 사본을 저장하는 쓰기(알리지 않음)
    updateFolder: (chaId, chatId, fn, init = {}, opts = {}) => serial(async () => {
      takeErr();
      const idx = await readIndexOwn(), fk = FOLDER_PREFIX + folderIdOf(chaId, chatId);
      const folder = (pend.has(fk) ? ownPend(fk) : await readFolder(chaId, chatId)) ?? blank(chaId, chatId, init);
      if (applyTouches(fk, folder)) touches.delete(fk);
      const wiki0 = folder.wiki, rev0 = wiki0?.revision;
      const r = await fn(folder, idx);
      await writeFolder(idx, folder, true);
      if (!opts.fromRuntime && folder.wiki && (folder.wiki !== wiki0 || folder.wiki.revision !== rev0)) for (const l of wikiListeners) { try { l(String(chaId), String(chatId)); } catch { /* 알림 실패는 저장에 영향 없음 */ } }
      return r;
    }),
    // 12-21 가볍게: 위키 런타임이 위키만 바꿔 저장할 때(턴마다 2~3번) 폴더 전체(수 MB)를 풀어 사본을 만들지 않는다.
    //   모인 값·읽기 전용 값을 얕게 복사해 wiki만 바꿔 끼운다(다른 칸은 그대로 공유 — 모인 값은 고치지 않으므로 안전). 기록 정리(prune)는 저장된 값이 이미 정리돼 있어 건너뛴다.
    updateWiki: (chaId, chatId, wiki, init = {}) => serial(async () => {
      takeErr();
      const idx = await readIndexOwn(), fk = FOLDER_PREFIX + folderIdOf(chaId, chatId);
      const cur = pend.has(fk) ? pend.get(fk) : await peek(fk);
      const folder = cur?.v === V3 ? { ...cur, wiki } : { ...blank(chaId, chatId, init), wiki };
      if (wiki?.scope?.characterName) folder.botName ||= wiki.scope.characterName;
      if (wiki?.scope?.chatName) folder.chatName ||= wiki.scope.chatName;
      const id = folderIdOf(folder.chaId, folder.chatId);
      await set(fk, folder, { defer: true });
      idx.folders[id] = { chaId: folder.chaId, chatId: folder.chatId, updatedAt: Date.now(), counts: { ...countsOf(folder), wiki: wikiDocs(folder.wiki) } };
      await set(INDEX_KEY, idx, { defer: true });
    }),
    // 예전 키(chat.id)로 쌓인 기억을 지금 범위 키 폴더로 옮긴다(engine/chatkey.js). 비어 있는 칸만 채우고 원래 폴더는 둔다.
    // 예전 키(chat.id)로 쌓인 기억을 지금 범위 키 폴더로 옮긴다(engine/chatkey.js). 모든 칸을 보고, 비어 있는 칸·없는 항목만 채운다.
    // 위키는 지금 폴더에 이미 있으면(런타임이 쓴 것) 그대로 둔다. 원래 폴더는 지우지 않는다. 한 번 옮기면 adoptedFrom으로 다시 안 함.
    // 신고 #378·#379: messages(옮겨 받는 채팅의 글)를 주면 그 글까지의 상태로 되돌려 담는다 — 분기점 뒤의 관계·사건이 새 분기에 들어가지 않게
    adoptFolder: (chaId, fromChatId, toChatId, { messages = null } = {}) => serial(async () => {
      if (!fromChatId || String(fromChatId) === String(toChatId)) return false;
      const existing = await readFolder(chaId, toChatId);
      if (existing?.adoptedFrom === String(fromChatId)) return false;
      const old = await readFolder(chaId, fromChatId); if (!old) return false;
      const idx = await readIndex();
      if (idx.noInherit?.[`${chaId}|${toChatId}`]) return false;   // 신고 #379: 사용자가 지운 채팅에는 어느 길로도 다시 담지 않는다
      if (messages?.length) {
        try { reconcile(old, messages); } catch { /* 읽을 때 다시 대조한다 */ }
        if (old.wiki) try { old.wiki = rewindWiki(old.wiki, messages, { policyOf }).scope; }
        catch (e) { old.wiki = null; logFailure({ area: "분기 기억 이어받기", title: "분기한 시점의 인물 위키를 되살리지 못했어요", error: e, fallback: "뒤의 일이 섞이지 않게 위키는 비운 채 시작해요", ctx: { 채팅: String(toChatId) } }); }
      }
      const cur = existing ?? blank(chaId, toChatId, { botName: old.botName, chatName: old.chatName });
      const empty = (v) => v == null || v === "" || (Array.isArray(v) ? !v.length : typeof v === "object" && !Object.keys(v).length);
      const plain = (v) => v && typeof v === "object" && !Array.isArray(v);
      let moved = false;
      for (const [k, ov] of Object.entries(old)) {
        if (["v", "chaId", "chatId", "adoptedFrom"].includes(k) || empty(ov)) continue;
        const cv = cur[k];
        if (empty(cv)) { cur[k] = k === "wiki" && ov.scope ? { ...ov, scope: { ...ov.scope, chatKey: String(toChatId) } } : ov; moved = true; continue; }   // 위키 범위 정보도 새 키로(안 맞으면 쓰기가 잠긴다)
        if (k === "wiki") continue;
        if (plain(cv) && plain(ov)) for (const [sk, sv] of Object.entries(ov)) if (!(sk in cv)) { cv[sk] = sv; moved = true; }
      }
      cur.adoptedFrom = String(fromChatId);
      await writeFolder(idx, cur);
      return moved;
    }),
    deleteFolder: (chaId, chatId) => removing(() => [FOLDER_PREFIX + folderIdOf(chaId, chatId)], async () => {
      const idx = await readIndex(); const id = folderIdOf(chaId, chatId);
      touches.delete(FOLDER_PREFIX + id); await rm(FOLDER_PREFIX + id); delete idx.folders[id]; await forget((k) => k === `${chaId}::${chatId}`);
      idx.noInherit = { ...(idx.noInherit ?? {}), [`${chaId}|${chatId}`]: true };   // 2.2.4 사용자가 지운 채팅 기억은 분기 원본에서 다시 가져오지 않는다
      await set(INDEX_KEY, idx);
    }),
    deleteBot: (chaId) => removing(async () => Object.entries((await readIndex()).folders).filter(([, f]) => f.chaId === String(chaId)).map(([id]) => FOLDER_PREFIX + id), async () => {
      const idx = await readIndex();
      for (const [id, f] of Object.entries(idx.folders)) if (f.chaId === String(chaId)) { touches.delete(FOLDER_PREFIX + id); await rm(FOLDER_PREFIX + id); delete idx.folders[id]; }
      delete idx.bots[String(chaId)]; await set(INDEX_KEY, idx); await forget((k) => k.startsWith(`${chaId}::`));
    }),
    resetAll: () => removing(async () => Object.keys((await indexToWipe()).folders).map((id) => FOLDER_PREFIX + id), async () => {
      const idx = await indexToWipe();
      touches.clear();
      for (const id of Object.keys(idx.folders)) await rm(FOLDER_PREFIX + id);
      await forget(() => true);
      await set(INDEX_KEY, { ...newIndex(), settings: idx.settings, pot: idx.pot, rev: idx.rev, potBots: idx.potBots, potChars: idx.potChars });
    }),

    // 인물 위키(채팅별)
    getWiki: async (chaId, chatId) => (await readFolder(chaId, chatId))?.wiki ?? null,
    // 12-21 가볍게: 읽기 전용 위키(같은 원문이면 다시 풀지 않음, 모인 값이면 그 객체). 고치면 안 된다
    peekWiki: async (chaId, chatId) => { const f = await peek(FOLDER_PREFIX + folderIdOf(chaId, chatId)); return f?.v === V3 ? f.wiki ?? null : null; },
    // 봇 전체 보기: 채팅 폴더 목록 / 인물 합치기(기록마다 chatId 포함)
    botFolders: async (chaId) => Object.values((await readIndex()).folders).filter((f) => f.chaId === String(chaId)),
    botPeople: async (chaId) => {
      const list = Object.values((await readIndex()).folders).filter((f) => f.chaId === String(chaId));
      return botPeople(await Promise.all(list.map((f) => softFolder(f.chaId, f.chatId))));
    },

    // 리수폿 가져오기. bundle = 파일 내용(문자열·객체). 더 새 위키(revision)만 덮어쓰고, 인증 키는 받지 않는다.
    // 반환: { scopes, skipped, settings, keysIgnored, errors }
    importPot: async (bundle, { force = false } = {}) => {
      const p = parsePotBundle(bundle);
      let scopes = 0, skipped = 0;
      for (const w of p.scopes) {
        const { characterId, chatKey, characterName, chatName } = w.scope;
        const took = await serial(async () => {
          const idx = await readIndex();
          const folder = (await readFolder(characterId, chatKey)) ?? blank(characterId, chatKey, { botName: characterName, chatName });
          if (folder.wiki && !force && folder.wiki.revision >= w.revision) return false;
          folder.wiki = w; folder.botName ||= characterName; folder.chatName ||= chatName;
          await writeFolder(idx, folder);
          return true;
        });
        took ? scopes++ : skipped++;
      }
      let settings = false;
      if (p.settings) await serial(async () => {
        const idx = await readIndex();
        if (!idx.pot.settings || force) { idx.pot.settings = p.settings; settings = true; }
        idx.pot.importedAt = Date.now(); idx.pot.sources = [...new Set([...(idx.pot.sources ?? []), "risupot"])];
        await set(INDEX_KEY, idx);
      });
      return { scopes, skipped, settings, keysIgnored: p.keysIgnored, errors: p.errors };
    },

    // v3 인덱스가 없을 때 한 번만 v2(없으면 v1)에서 이전. 반환: 이전한 폴더 수.
    migrate: () => serial(async () => {
      if ((await get(INDEX_KEY))?.v === V3) return 0;
      const v2 = await get(V2_INDEX);
      let idx, n = 0;
      if (v2?.v === 2) {
        idx = indexV2toV3(v2); idx.migratedFrom = 2; idx.folders = {};
        for (const [id, meta] of Object.entries(v2.folders ?? {})) {
          const f = await get(V2_FOLDER + id).catch((e) => { if (e?.code !== UNREADABLE) throw e; return null; });
          if (f?.v !== 2) continue;
          await writeFolder(idx, folderV2toV3(f)); n++; void meta;
        }
      } else {
        idx = newIndex();
        const old = await get(LEGACY_KEY);
        const folders = migrateV1(old);
        for (const f of folders) await writeFolder(idx, { ...f, v: V3, wiki: null });
        idx.migratedFrom = folders.length ? 1 : 0; n = folders.length;
      }
      await set(INDEX_KEY, idx);
      return n;
    })
  };
}
