// 새로 가져온 봇 감지 (RisuTide 기능을 Dusk 방식으로)
// - 메인 화면 접근 권한이 있으면: + 메뉴에 "Dusk Atelier로 업데이트" 버튼을 넣고,
//   "캐릭터 임포트 / RisuRealm / 패키지 임포트"를 누른 뒤 몇 분 동안만 자주 확인한다.
//   파일을 끌어다 놓아 가져오는 경우를 위해 8초마다 가볍게(봇 ID 목록만) 확인한다.
// - 권한이 없으면 4초마다 봇 ID 목록만 비교한다.
// - 캐릭터 전체 읽기는 데이터가 많으면 10초 넘게 걸린다: 처음 설치 때와 새 봇을 살펴볼 때만.
//   평소엔 순서 목록 + 봇 배열 끝자리(getCharacterFromIndex)만 본다. 봇 수는 저장해 둔다.
// - 모듈 목록도 무거워서 평소 5분마다, 가져오기 직후 몇 분만 20초마다 본다. 켠 직후 1분은 안 본다.
//   12-30부터는 id만 받는다. 전체(에셋·로어북까지)를 받으면 데이터가 많은 서버에서 리스가 2.4초씩 멈췄다. 새 모듈이 있을 때만 전체를 읽는다.
// - 화면이 안 보일 때는 멈추고, 다시 보이면 가볍게 확인한다.
// - 확인한 봇 ID를 저장해 두어, 플러그인이 꺼져 있던 동안 생긴 봇도 다음에 켤 때 확인한다.
import { dbLite, isWhole } from "../data/dbcache.js";
import { listen, runOffs } from "../data/domlisten.js";
import { listUpdateCandidates } from '../tide/characterUpdateTargets.ts';
import { charFields } from '../engine/tideplan.js';
import { stableJson } from '../engine/util.js';

// 모듈 목록은 통째로 복사돼 와서 무겁다: 평소엔 가끔, 가져오기 직후(burst)에만 자주
var KNOWN_MOD_KEY = "rbm:watchMod:v1", MOD_EVERY = 3e5, MOD_BURST = 2e4, MOD_FIRST = 6e4, TAIL_MAX = 50;
var KNOWN_KEY = "rbm:watch:v1", UI_KEY = "rbm:ui:v1", TRASH_KEY = "rbm:pendingTrash:v1";
var SLOW = 15e3, FAST = 8e3, BURST = 1500, BURST_FOR = 3 * 6e4, TRASH_EVERY = 3e4;
var MENU_BTN_ID = "dusk-atelier-addchar";

export async function readUi(api) {
  try {
    const raw = await api.pluginStorage.getItem(UI_KEY);
    return (typeof raw === "string" ? JSON.parse(raw) : raw) ?? {};
  } catch {
    return {};
  }
}
export var watchDefaults = (ui) => ({ autoDetect: ui?.autoDetect !== false, trashCopies: ui?.trashCopies !== false, chatBackup: ui?.chatBackup === true, updateNotice: ui?.updateNotice !== false, coreIdle: ui?.coreIdle !== false });

/** 이 앱이 열지 않은 봇에도 저장이 남는지 (PocketRisu·RisuBard = node) */
export async function persistentWrites(api) {
  try {
    const r = await api.getRuntimeInfo?.();
    return r?.platform === "node" && r.supportsPersistentCharacterWrites !== false;
  } catch {
    return false;
  }
}

function flatten(order) {
  const out = [];
  for (const x of order ?? []) {
    if (typeof x === "string") out.push(x);
    else if (Array.isArray(x?.data)) for (const y of x.data) if (typeof y === "string") out.push(y);
  }
  return out;
}

/** 대화가 있었던 봇인지 (받은 사본이 맞는지 볼 때) */
export function hasConversation(ch) {
  const chats = Array.isArray(ch?.chats) ? ch.chats : [];
  return chats.length > 1 || chats.some((c) => Array.isArray(c?.message) && c.message.length > 0);
}

/**
 * 받은 사본을 휴지통으로 옮긴다 (되돌릴 수 있는 trashTime 표시 + 순서에서 빼기).
 * 지금 열려 있거나, 대화가 생겼거나, 확인할 수 없으면 옮기지 않는다.
 */
export async function trashCopy(api, chaId) {
  if (!await persistentWrites(api)) return { ok: false, reason: "unsupported" };
  const db = await dbLite(api, ["characters", "characterOrder"], { characters: ["chaId"] });
  const idx = (db?.characters ?? []).findIndex((c) => c?.chaId === chaId);
  if (idx < 0) return { ok: true, reason: "missing" };
  let cur = -1;
  try {
    cur = await api.getCurrentCharacterIndex();
  } catch {
  }
  if (cur === idx) return { ok: false, reason: "open" };
  const ch = await api.getCharacterFromIndex(idx);
  if (!ch || ch.chaId !== chaId) return { ok: false, reason: "missing" };
  if (ch.trashTime) return { ok: true, reason: "already" };
  if (hasConversation(ch)) return { ok: false, reason: "conversation" };
  if ((ch.chats ?? []).some((c) => c?._placeholder || c?._stub)) return { ok: false, reason: "unverified" };
  await api.setCharacterToIndex(idx, { ...ch, trashTime: Date.now() });
  const order = (db.characterOrder ?? []).filter((x) => x !== chaId).map((x) => typeof x === "string" || !Array.isArray(x?.data) ? x : { ...x, data: x.data.filter((y) => y !== chaId) });
  await api.setDatabaseLite({ characterOrder: order });
  return { ok: true };
}
async function readJson(api, key, fb) {
  try {
    const raw = await api.pluginStorage.getItem(key);
    return raw ? typeof raw === "string" ? JSON.parse(raw) : raw : fb;
  } catch {
    return fb;
  }
}
// 휴지통 대기 목록: 비어 있으면 매번 저장소를 읽지 않는다 (null = 아직 모름)
var trashPending = null;
export async function queueTrash(api, chaId) {
  trashPending = true;
  const list = await readJson(api, TRASH_KEY, []);
  if (!list.some((x) => x.chaId === chaId)) list.push({ chaId, t: Date.now() });
  await api.pluginStorage.setItem(TRASH_KEY, JSON.stringify(list));
}

// 모듈 이름 비교용 (버전 표시·기호 빼고)
function modKey(name) {
  return String(name ?? "").normalize("NFKC").toLowerCase().replace(/(?:\s*[-–—:]?\s*(?:v(?:er(?:sion)?)?\.?\s*)?\d+(?:\.\d+)+|\s*[([]\s*v?\d+(?:\.\d+)*\s*[)\]])\s*$/u, "").replace(/[^\p{L}\p{N}]/gu, "");
}
export function createWatcher(api, { onDetected, onModules, onOpenUpdater, onNew, isBusy, onModChanged }) {
  let knownMods = null, lastMod = Date.now() - MOD_EVERY + MOD_FIRST, charCount = null, lastOrder = null;  // lastOrder: 직전 순서 목록(Set)
  let known = null, timer = null, burstUntil = 0, mode = "fast", running = false, checking = false, enabled = true;
  let doc = null, menuTimer = null, lastMenuAt = 0;
  const visible = () => typeof document === "undefined" || document.visibilityState !== "hidden";
  const ids = async () => flatten((await api.getDatabase(["characterOrder"]))?.characterOrder);
  const saveKnown = () => api.pluginStorage.setItem(KNOWN_KEY, JSON.stringify({ v: 1, ids: [...known], n: charCount })).catch(() => {
  });

  let lastTrash = 0;
  async function processTrash() {
    if (trashPending === false) return;
    if (trashPending && Date.now() - lastTrash < TRASH_EVERY) return;
    lastTrash = Date.now();
    const list = await readJson(api, TRASH_KEY, []);
    if (!list.length) {
      trashPending = false;
      return;
    }
    const keep = [];
    for (const it of list) {
      if (Date.now() - it.t > 7 * 864e5) continue;
      const r = await trashCopy(api, it.chaId).catch(() => ({ ok: false, reason: "error" }));
      if (!r.ok && (r.reason === "open" || r.reason === "error" || r.reason === "unverified")) keep.push(it);
    }
    await api.pluginStorage.setItem(TRASH_KEY, JSON.stringify(keep)).catch(() => {
    });
    trashPending = keep.length > 0;
  }

  // 상태 (업데이트 설정 화면에서 보여 줌)
  const stat = { lastAt: 0, lastError: "", chars: 0, mods: 0, found: 0 };
  async function check(force = false) {
    if (checking || !enabled || !visible()) return;
    checking = true;
    try {
      const orderDb = await api.getDatabase(["characterOrder"]);
      // 권한 거부·읽기 실패: 기준(본 봇 목록)을 건드리지 않고 다음에 다시
      if (!orderDb || !Array.isArray(orderDb.characterOrder)) throw new Error("캐릭터 순서를 읽지 못했어요 (데이터베이스 접근 권한을 확인해 주세요)");
      let cur = flatten(orderDb.characterOrder);
      if (!known) {
        const saved = await readJson(api, KNOWN_KEY, null);
        if (saved?.ids) {
          known = new Set(saved.ids);
          if (charCount === null && Number.isInteger(saved.n) && saved.n >= 0) charCount = saved.n;
        }
      }
      let countMoved = false;
      if (!known || charCount === null) {
        // 처음 한 번만 전체를 읽어 기준(봇 수·지금 있는 봇)을 잡는다
        const db = await (api.getDatabaseWarm ?? api.getDatabase).call(api, ["characters"]);
        if (!db || !Array.isArray(db.characters)) throw new Error("봇 목록을 읽지 못했어요");
        charCount = db.characters.length;
        countMoved = true;
        const live = db.characters.filter((c) => c?.chaId && !c.trashTime && c.type !== "group").map((c) => c.chaId);
        cur = [.../* @__PURE__ */ new Set([...cur, ...live])];
        if (!known) {
          // 처음 켰을 때: 지금 있는 봇은 모두 "본 것"으로
          known = new Set(cur);
          await saveKnown();
          stat.chars = cur.length;
          stat.lastAt = Date.now();
          stat.lastError = "";
          return;
        }
      } else {
        // 끝자리 확인: 리스가 순서 목록에 늦게 넣어도 봇 배열 끝에 새 봇이 생겼는지 직접 본다 (없으면 null 하나만 오간다)
        const extra = [];
        for (let k = 0; k < TAIL_MAX; k++) {
          let ch = null;
          try {
            ch = await api.getCharacterFromIndex(charCount);
          } catch {
          }
          if (!ch) break;
          charCount++;
          countMoved = true;
          if (ch.chaId && !ch.trashTime && ch.type !== "group") extra.push(ch.chaId);
        }
        if (extra.length) cur = [.../* @__PURE__ */ new Set([...cur, ...extra])];
      }
      stat.chars = cur.length;
      const added = cur.filter((id) => !known.has(id));
      // 본 봇은 순서에서 빠져도 기억해 둔다 (리스가 순서에 늦게 넣는 봇을 '새 봇'으로 오해하지 않게)
      const orderSet = new Set(flatten(orderDb.characterOrder));
      const removed = !!lastOrder && [...lastOrder].some((id) => !orderSet.has(id));
      lastOrder = orderSet;
      if (removed) {
        // 봇을 지우면 배열이 줄어든다: 끝자리 위치를 맞춘다 (지울 때만 봇 하나씩 읽음)
        while (charCount > 0) {
          let ch = null;
          try {
            ch = await api.getCharacterFromIndex(charCount - 1);
          } catch {
          }
          if (ch) break;
          charCount--;
          countMoved = true;
        }
      }
      if (added.length || countMoved) {
        for (const id of added) known.add(id);
        await saveKnown();
      }
      if (added.length) {
        burstUntil = 0;
        await inspect(added);
      }
      if (Date.now() - lastMod >= (Date.now() < burstUntil ? MOD_BURST : MOD_EVERY)) await checkModules();
      await processTrash();
      stat.lastAt = Date.now();
      stat.lastError = "";
    } catch (e) {
      stat.lastError = e?.message ?? String(e);
    } finally {
      checking = false;
    }
  }

  // 모듈: 리스에 .risum을 끌어다 놓거나 가져오면 새 id의 모듈이 생긴다 → 이름이 같은 기존 모듈이 있으면 묻는다
  async function checkModules() {
    lastMod = Date.now();
    const lite = await dbLite(api, ["modules"], { modules: ["id"] });
    if (!lite || !Array.isArray(lite.modules)) return;
    const ids = lite.modules.map((m) => m?.id).filter(Boolean);
    stat.mods = ids.length;
    if (!knownMods) {
      const saved = await readJson(api, KNOWN_MOD_KEY, null);
      if (!saved?.ids) {
        knownMods = new Set(ids);
        await api.pluginStorage.setItem(KNOWN_MOD_KEY, JSON.stringify({ v: 1, ids })).catch(() => {
        });
        return;
      }
      knownMods = new Set(saved.ids);
    }
    const idSet = new Set(ids), before = knownMods, isNew = ids.some((id) => !before.has(id));
    if (!isNew && ![...before].some((id) => !idSet.has(id))) return;
    // 새 모듈이 있을 때만 이름·내용을 견줘야 하니 전체를 읽는다(옛 리스는 칸을 골라 달라고 해도 전부 준다 → 다시 읽지 않는다).
    // 못 읽으면 '본 것'으로 적지 않고 다음에 다시 본다
    let mods = [];
    if (isNew) {
      mods = isWhole(lite, "modules", ["id"]) ? lite.modules : (await (api.getDatabaseWarm ?? api.getDatabase).call(api, ["modules"]))?.modules;
      if (!Array.isArray(mods)) return;
    }
    const added = mods.filter((m) => m?.id && idSet.has(m.id) && !before.has(m.id));
    onModChanged?.();
    knownMods = new Set(ids);
    await api.pluginStorage.setItem(KNOWN_MOD_KEY, JSON.stringify({ v: 1, ids })).catch(() => {
    });
    const items = [];
    for (const m of added) {
      const k = modKey(m.name);
      if (!k) continue;
      const targets = mods.filter((x) => x?.id && x.id !== m.id && !added.includes(x) && (modKey(x.name) === k || m.namespace && x.namespace === m.namespace));
      if (!targets.length) continue;
      // 똑같은 모듈을 또 넣은 경우는 묻지 않는다
      const strip = ({ id, ...rest }) => stableJson(rest);
      if (targets.some((t) => strip(t) === strip(m))) continue;
      items.push({ copyId: m.id, copyName: m.name ?? "", targets: targets.slice(0, 6).map((t) => ({ id: t.id, name: t.name, reason: modKey(t.name) === k ? "name" : "namespace" })) });
    }
    if (items.length) {
      stat.found += items.length;
      onModules?.(items);
    }
  }
  // 새 봇 중 "기존 봇의 새 버전"으로 보이는 것만 골라 알린다
  async function inspect(added) {
    const chars = (await (api.getDatabaseWarm ?? api.getDatabase).call(api, ["characters"]))?.characters ?? [];
    const items = [], fresh = [];
    for (const id of added) {
      const copy = chars.find((c) => c?.chaId === id);
      if (!copy || copy.type === "group" || copy.trashTime) continue;
      const cands = listUpdateCandidates(chars.filter(Boolean), copy).filter((t) => t.reason !== "other");
      if (!cands.length) {
        // 기존 봇의 새 버전으로는 안 보이지만, 다른 봇과 합칠 만한 새 봇일 수 있다
        if (chars.some((c) => c?.chaId && c.chaId !== id && c.type !== "group" && !c.trashTime)) fresh.push({ copyId: id, copyName: copy.name ?? "" });
        continue;
      }
      // 리스의 "복사"로 생긴 똑같은 봇은 묻지 않는다
      const twin = chars.find((c) => c?.chaId === cands[0].chaId);
      if (twin && stableJson(charFields(twin)) === stableJson(charFields(copy))) continue;
      items.push({ copyId: id, copyName: copy.name ?? "", targets: cands.slice(0, 6).map((t) => ({ chaId: t.chaId, name: t.name, reason: t.reason })) });
    }
    if (items.length) {
      stat.found += items.length;
      onDetected(items);
    }
    if (fresh.length) onNew?.(fresh);
  }

  function schedule() {
    clearTimeout(timer);
    if (!running || !enabled) return;
    const delay = Date.now() < burstUntil ? BURST : mode === "dom" ? SLOW : FAST;
    timer = setTimeout(async () => {
      await check();
      schedule();
    }, delay);
  }
  function burst() {
    burstUntil = Date.now() + BURST_FOR;
    // 가져오기는 몇 초 걸리니 모듈은 10초 뒤부터 본다 (누르자마자 무거운 읽기를 하지 않게)
    lastMod = Math.max(lastMod, Date.now() - MOD_BURST + 1e4);
    schedule();
  }

  // ---- + 메뉴(새 캐릭터 추가 창)에 버튼 넣기 ----
  // 신고 #31: 창을 열 때마다 붙인 click 4개를, 창이 닫혀 우리 버튼이 사라지면 뗀다
  const menuOffs = [];
  let docOffs = [];
  async function decorateMenu() {
    if (!doc) return;
    try {
      if (menuOffs.length && !(await doc.querySelector(`[x-dusk="${MENU_BTN_ID}"]`))) await runOffs(menuOffs);
      const boxes = await doc.querySelectorAll("div.w-2xl.flex.flex-col.max-w-full");
      const n = await boxes.length();
      for (let i = 0; i < n; i++) {
        const box = await boxes.at(i);
        const kids = await box.getChildren();
        const count = await kids.length();
        if (count < 4 || count > 8) continue;
        if (await box.querySelector(`[x-dusk="${MENU_BTN_ID}"]`)) return;
        // 가져오기 버튼들(RisuRealm·캐릭터 임포트·패키지 임포트)을 누르면 잠깐 자주 확인
        for (const j of [0, 1, count - 2]) {
          const b = await kids.at(j);
          if (b) await listen(b, "click", () => burst(), menuOffs);
        }
        const cancel = await kids.at(count - 1);
        const ref = await kids.at(1);
        const cls = await ref.getClassName();
        const btn = await doc.createElement("button");
        // 리스 샌드박스는 x- 로 시작하는 속성만 허락한다 (id 는 막힘)
        await btn.setAttribute("x-dusk", MENU_BTN_ID);
        await btn.setClassName(cls);
        // setInnerHTML은 class 이름 앞에 x-risu-를 붙여 리스 모양이 안 먹는다 → 요소를 만들어 setClassName으로(12-24)
        const part = async (tag, c, text) => { const e = await doc.createElement(tag); await e.setClassName(c); if (text) await e.setTextContent(text); return e; };
        const col = await part("div", "flex flex-col justify-start items-start");
        await col.appendChild(await part("span", "", "Dusk Atelier로 업데이트"));
        await col.appendChild(await part("span", "text-textcolor2 text-sm", "새 버전 파일로 기존 봇·모듈을 업데이트해요 (채팅·내 수정 유지)"));
        await btn.appendChild(col);
        await listen(btn, "click", () => onOpenUpdater(), menuOffs);
        await cancel.remove();
        await box.appendChild(btn);
        await box.appendChild(cancel);
        return;
      }
    } catch {
    }
  }

  async function startDom() {
    try {
      doc = await api.getRootDocument();
      if (!doc) throw new Error("no doc");
      // 리스 화면 아무 곳이나 눌러도 불리므로(호스트에 질의 여러 번) 눌러 둔 뒤 잠깐 기다렸다 한 번만, 2초에 한 번 이하로 확인한다
      await listen(doc, "click", () => {
        clearTimeout(menuTimer);
        menuTimer = setTimeout(() => {   // 간격이 모자라면 남은 만큼 늦춰서 마지막 클릭 뒤에는 꼭 한 번 확인한다
          lastMenuAt = Date.now();
          decorateMenu();
        }, Math.max(250, 2e3 - (Date.now() - lastMenuAt)));
      }, docOffs, { capture: true });
      return true;
    } catch {
      doc = null;
      return false;
    }
  }

  return {
    async start() {
      const ui = watchDefaults(await readUi(api));
      enabled = ui.autoDetect;
      if (!enabled) return;
      running = true;
      // 메인 화면 접근 허락 창을 기다리느라 감지가 멈추지 않게, 감지부터 시작하고 버튼은 뒤에서
      mode = "fast";
      startDom().then((ok) => {
        if (ok) mode = "dom";
      });
      if (typeof document !== "undefined") document.addEventListener("visibilitychange", () => {
        if (visible()) check();
      });
      // 리스는 DB를 다 읽은 뒤 플러그인을 켜므로 곧바로 첫 확인을 한다 (예전 2.5초 대기 제거)
      setTimeout(() => check(true), 300);
      schedule();
    },
    async setEnabled(on) {
      enabled = on;
      if (on && !running) return this.start();
      schedule();
    },
    check,
    burst,
    get status() {
      return { ...stat, enabled, running, mode };
    },
    /** Dusk가 모듈 목록을 바꾼 뒤: 지금 목록을 "본 것"으로 */
    async snapshotModules() {
      try {
        const ids = ((await dbLite(api, ["modules"], { modules: ["id"] }))?.modules ?? []).map((m) => m?.id).filter(Boolean);
        knownMods = new Set(ids);
        await api.pluginStorage.setItem(KNOWN_MOD_KEY, JSON.stringify({ v: 1, ids }));
      } catch {
      }
    },
    /** Dusk가 직접 만든 봇은 "새로 가져온 봇"으로 보지 않는다 */
    async markKnown(id) {
      try {
        if (!known) {
          const saved = await readJson(api, KNOWN_KEY, null);
          known = new Set(saved?.ids ?? await ids());
        }
        known.add(id);
        await saveKnown();
      } catch {
      }
    },
    get mode() {
      return mode;
    },
    /** 메인 화면 문서 (권한이 있을 때만) */
    get doc() {
      return doc;
    }
  };
}
