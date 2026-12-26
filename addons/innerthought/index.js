// 인물 속마음 보기 애드온(id innerthought)
//  · 요청(beforeRequest): 메인 모델에게 본문과 함께 <dusk-thought> 태그로 인물 속마음을 쓰라고 안내(인물당 최소~최대 횟수). 호출은 늘지 않아요.
//    지난 응답의 속마음 태그는 요청 사본에서 뺀다(토큰 절약). 저장된 채팅은 그대로.
//  · 화면(display): 태그 → 반투명 생각 풍선 + 그 감정의 이미지(봇이 이미지를 내보내는 방식대로: 감정 이미지 {{emotion::}}, 에셋은 <img=""> / {{img::}} …)
//  · 장기기억 애드온의 캐릭터 상태창(이름 누르기)에 ‘속마음’ 탭: ext svc "innerthought".tabFor(이름들)
// 설정은 이 애드온 저장소(dusk.storage "settings").
import { buildAssetIndex, resolveTag } from "../../src/engine/imgtagfix.js";
import { normSettings, summary, hintText, assetList, stripThoughts, renderThoughts, pickImage, imageTag, detectStyle, collectFromMessages, thoughtsFor, cardTabHtml, emotionWords, assetEmotions, cleanEmo, HINT_MARK, hasThought, lockIcon, lockedTabHtml } from "../../src/engine/innerthought.js";
import { insertHint } from "../../src/engine/imghint.js";
import { readChar, readChat } from "../../src/data/apiread.js";
import { createMainGate, hasMemo } from "../../src/engine/maincall.js";
import { loadPrimaryUserName } from "../../src/data/usernames.js";

const textOf = (c) => (typeof c === "string" ? c : Array.isArray(c) ? c.map((p) => p?.text ?? "").join("") : "");

export async function activate(api, ctx) {
  const dusk = ctx.dusk, ext = dusk.ext ?? ctx.ext ?? ctx.app?.ext, { h } = dusk.ui;
  const log = (...a) => console.log("[Dusk 속마음]", ...a);
  let st = normSettings(await dusk.storage.get("settings", null));
  const save = async (patch) => { st = normSettings({ ...st, ...patch }); await dusk.storage.set("settings", st); rev++; };
  let rev = 0;

  // 속마음 잠금: 잠근 자리마다 되살릴 방법을 맡아 둔다(채팅 글이 아니라 화면에서만 가린다). 오래된 것부터 버린다
  const kept = new Map(); let seq = 0;
  const keep = (make) => { const id = `dusk-tlk-${Date.now().toString(36)}${(seq++).toString(36)}`; kept.set(id, make); if (kept.size > 400) kept.delete(kept.keys().next().value); return id; };
  // 리스는 이미 그린 메시지를 다시 그리지 않는다 → 켜고 끌 때 떠 있는 것도 그 자리에서 바꾼다. 화면에 닿지 못하면 false(채팅을 다시 열면 바뀐다)
  async function repaint(lock) {
    try {
      if (typeof api.getRootDocument !== "function" || (typeof api.requestPluginPermission === "function" && !(await api.requestPluginPermission("mainDom")))) return false;
      const d = await api.getRootDocument(); if (!d) return false;
      const list = await d.querySelectorAll(lock ? "[data-dusk=thoughts]" : "[data-dusk=thought-lock]"), els = [];
      const n = typeof list?.length === "function" ? await list.length() : list?.length ?? 0;
      for (let i = 0; i < n; i++) els.push(await (typeof list.at === "function" ? list.at(i) : list[i]));
      let missed = false;
      for (const el of els) {
        if (st.lock !== lock) return true;   // 바꾸는 사이에 다시 눌렀다
        if (lock) { const html = String(await el.getOuterHTML()).replace(/^(<details\b[^>]*?) open(?:="")?/, "$1"); await el.setOuterHTML(lockIcon(keep(() => html), { pop: true })); continue; }
        const make = kept.get(/dusk-tlk-\w+/.exec(String(await el.getClassName?.() ?? ""))?.[0]);
        if (make) await el.setOuterHTML(make()); else missed = true;
      }
      return !missed;
    } catch (e) { log("떠 있는 속마음을 바꾸지 못했어요", e?.message ?? e); return false; }
  }
  const setLock = async (v) => { await save({ lock: v }); const ok = await repaint(v); return `${v ? "속마음을 잠갔어요." : "속마음 잠금을 풀었어요."}${ok ? "" : " 이미 떠 있는 것은 채팅을 다시 열면 바뀌어요."}`; };

  // 지금 봇의 이미지 목록·출력 방식·속마음 모음(봇·채팅·메시지 수가 같으면 그대로)
  let view = null, loading = null, at = 0;
  async function load(force = false) {
    if (!force && view && Date.now() - at < 3000) return view;
    return (loading ??= (async () => {
      try {
        // 0.1.2: 열린 채팅이 없으면 리스가 "reading 'chatPage'" 오류를 던진다 → 채팅 없음으로 본다
        const ci = await Promise.resolve().then(() => api.getCurrentCharacterIndex?.()).catch(() => -1), ti = await Promise.resolve().then(() => api.getCurrentChatIndex?.()).catch(() => -1);
        if (!(ci >= 0) || !(ti >= 0)) return (view = null);
        const ch = await readChar(api, ci, `${ti}`).catch(() => null), chat = await readChat(api, ci, ti).catch(() => null) ?? ch?.chats?.[ti];
        const msgs = chat?.message ?? [];
        const key = `${ch?.chaId}|${ti}|${msgs.length}|${String(msgs.at(-1)?.data ?? "").length}`;
        if (view?.key === key) { at = Date.now(); view.chat = chat; return view; }
        const emotions = (ch?.emotionImages ?? []).map((a) => a?.[0]).filter(Boolean).map(String);
        const assets = (ch?.additionalAssets ?? []).map((a) => a?.[0]).filter(Boolean).map(String);
        // 켜진 모듈 이미지까지(봇·채팅에 고정한 모듈 + 전역 켜짐) — 이미지 태그 교정과 같은 범위
        const groups = [[...assets, ...emotions]], scripts = [...(Array.isArray(ch?.customscript) ? ch.customscript : [])];
        try {
          const db = await api.getDatabase?.(["modules", "enabledModules"]);
          const on = new Set([...(db?.enabledModules ?? []), ...(ch?.modules ?? []), ...(chat?.modules ?? [])]);
          for (const m of db?.modules ?? []) { if (!on.has(m?.id)) continue; const l = (m?.assets ?? []).map((a) => a?.[0]).filter(Boolean).map(String); if (l.length) groups.push(l); if (Array.isArray(m?.regex)) scripts.push(...m.regex); }
        } catch { /* 봇 이미지만 */ }
        const idx = buildAssetIndex(groups);
        const recent = msgs.filter((m) => m?.role !== "user").slice(-12).map((m) => String(m?.data ?? ""));
        // 신고 #20: 추가 에셋은 인물 이름을 떼고 감정만(NPC 에셋 이름이 감정으로 나오던 문제)
        const who = [ch?.name ?? ""], emos = emotionWords([...assetEmotions(buildAssetIndex([emotions]), who), ...assetEmotions(buildAssetIndex([assets]), who)], who);
        for (const w of emotions) if (!/[\s_\-.]/.test(w) && !emos.includes(w) && w !== who[0]) emos.push(w);   // 감정 이름만 있는 감정 이미지(smug)
        view = { key, chat, chatKey: `${ch?.chaId}|${chat?.id ?? ti}`, botName: ch?.name ?? "", emotions, assets, idx, list: assetList(idx), style: detectStyle(recent), by: collectFromMessages(msgs), emos };
        at = Date.now(); rev++;
        return view;
      } catch (e) { log("읽기 실패", e?.message ?? e); return view; } finally { loading = null; }
    })());
  }
  // 모델이 고른 img= 이름을 이 봇·모듈의 실제 이미지로 맞춘다(이미지 태그 교정과 같은 해석). 없으면 감정 낱말로 짐작
  const imgFor = (v) => (t) => {
    if (!st.image || !v) return "";
    let pick = null;
    if (t.img && v.idx?.size) { const r = resolveTag(v.idx, t.img, null); if (r?.name) pick = { kind: v.emotions.includes(r.name) && !v.assets.includes(r.name) ? "emotion" : "asset", name: r.name }; }
    pick ??= pickImage(v, t.name, t.emo, { botName: v.botName });
    // 12-07: 풍선 안에서는 늘 리스 에셋 문법({{img::실제 이름}}). <img="…">는 봇 정규식이 바꿔 줘야 하는데,
    // 플러그인 화면 훅이 봇 정규식보다 먼저 돌아 풍선 style="…" 따옴표와 짝이 어긋나면 둥근따옴표로 바뀌어 글자로 남았다.
    // 리스는 화면 정규식 뒤에 {{img::}}를 다시 풀고(모듈 이미지 포함), 이름이 실제 에셋 그대로라 확장자도 안 뗀다.
    return imageTag(pick, "img");
  };

  const freshChat = async () => { try { return await api.getChatFromIndex(await api.getCurrentCharacterIndex(), await api.getCurrentChatIndex()); } catch { return null; } };
  const gate = createMainGate();   // 12-14 모듈이 메인 모델을 부른 요청(게시판·상태창 등)에 속마음 안내가 들어가던 문제
  async function beforeRequest(messages, type) {
    try {
      if (!st.on || (type && type !== "model") || !Array.isArray(messages)) return messages;
      const v = await load();
      const user = await loadPrimaryUserName(api).catch(() => "");
      const list = messages.filter((m) => !(m?.role === "system" && textOf(m.content).startsWith(HINT_MARK)))
        .map((m) => (typeof m?.content === "string" && hasThought(m.content) ? { ...m, content: stripThoughts(m.content) } : m));
      if (v?.chat && gate(list, (hasMemo(list) ? null : await freshChat()) ?? v.chat, v.chatKey) === "side") return list;
      return insertHint(list, hintText(st, { emos: v?.emos ?? [], user, assets: v?.list ?? "" }));
    } catch (e) { log("요청 안내 실패", e?.message ?? e); return messages; }
  }
  async function onDisplay(text) {
    try {
      if (!hasThought(text)) return text;
      const v = await load().catch(() => null);
      return renderThoughts(text, imgFor(v), (t) => cleanEmo(t.emo, t.name, v ?? {}), { lock: st.lock, keep });
    } catch { return text; }
  }
  const hook = async (fn, what) => { try { await fn(); } catch (e) { log(`${what} 훅 등록 실패`, e?.message ?? e); } };
  await hook(() => api.addRisuReplacer("beforeRequest", beforeRequest), "요청");
  await hook(() => api.addRisuScriptHandler("display", onDisplay), "화면");

  // 장기기억 상태창 ‘속마음’ 탭(동기 호출 — 모음은 미리 읽어 둔 것). rev가 바뀌면 상태창을 다시 만든다
  const svc = {
    rev: () => rev,
    tabFor(names = []) { if (!view) { load().catch(() => {}); return ""; } const l = thoughtsFor(view.by, names); return st.lock ? lockedTabHtml(l.length) : cardTabHtml(l.map((t) => ({ ...t, emo: cleanEmo(t.emo, t.name, view) }))); },
    refresh: () => load(true),
    settings: () => st
  };
  const offSvc = ext?.add?.("svc", "innerthought", svc);
  if (offSvc) dusk.onCleanup(offSvc);
  load().catch(() => {});

  const num = (label, key, desc) => {
    const out = h("b", { style: "min-width:2em;text-align:center;font-variant-numeric:tabular-nums" }, String(st[key]));
    const set = async (d) => { await save({ [key]: st[key] + d }); out.textContent = String(st[key]); paintNums(); };
    const pm = (t, d, aria) => h("button", { type: "button", class: "rb-btn sm", "aria-label": aria, onClick: () => set(d) }, t);
    const row = h("div", { class: "rb-srow", dataset: { k: key } }, h("span", { class: "t" }, label, h("small", null, desc)),
      h("span", { style: "display:inline-flex;align-items:center;gap:8px" }, pm("−", -1, `${label} 줄이기`), out, pm("+", 1, `${label} 늘리기`)));
    row._out = out; return row;
  };
  let nums = [];
  const paintNums = () => { for (const r of nums) r._out.textContent = String(st[r.dataset.k]); };
  const sw = (title, desc, key) => h("div", { class: "rb-srow" }, h("span", { class: "t" }, title, h("small", null, desc)),
    dusk.ui.switchEl(st[key], { label: title, onChange: async (v, el) => { dusk.ui.setSwitch?.(el, v) ?? el.setAttribute("aria-checked", v ? "true" : "false"); await save({ [key]: v }); } }));
  const lockRow = () => h("div", { class: "rb-srow" }, h("span", { class: "t" }, "속마음 잠금", h("small", null, "속마음을 자물쇠로 잠가 열 수 없게 해요. 끄면 다시 보여요.")),
    dusk.ui.switchEl(st.lock, { label: "속마음 잠금", onChange: async (v, el) => { dusk.ui.setSwitch?.(el, v) ?? el.setAttribute("aria-checked", v ? "true" : "false"); const t = await setLock(v); (dusk.toast ?? dusk.ui.toast)?.(t); } }));
  const body = () => {
    nums = [num("인물당 최소", "min", "한 응답에서 인물마다 적어도 이만큼(0이면 어울릴 때만)."), num("인물당 최대", "max", "한 응답에서 인물마다 많아도 이만큼(0~5).")];
    return h("div", { class: "rb-it-set", style: "display:flex;flex-direction:column" },
      sw("사용하기", "메인 모델이 본문과 함께 인물의 속마음을 써요. 본문 사이에 반투명 생각 풍선으로 보여요.", "on"),
      ...nums,
      sw("감정 이미지 함께", "속마음의 감정에 맞는 봇 이미지를 풍선 안에 봇이 이미지를 내보내는 방식대로 넣어요.", "image"),
      lockRow(),
      h("small", { class: "rb-muted", style: "padding:8px 0;white-space:normal" }, "모은 속마음은 본문 인물 이름을 눌러 여는 캐릭터 상태창의 ‘속마음’ 탭에서 봐요(장기기억·관계도 애드온)."));
  };
  if (typeof dusk.addQuickSetting === "function") dusk.addQuickSetting({ id: "rb-qs-innerthought", title: "인물 속마음 보기", desc: "본문 사이에 인물 속마음을 생각 풍선으로", value: () => summary(st), settings: (el) => el.append(body()) });
  if (!ctx.app?.ui2 && typeof dusk.addSettingsCard === "function") dusk.addSettingsCard({ title: "인물 속마음 보기", render: (el) => el.append(body()) });
  // 12-20 새 설정 모양(사용자 '애드온 설정도 메인 설정처럼'): 칸을 데이터로 내놓아 설정 › 애드온 묶음과 이 화면이 같은 모양(📌 포함)으로 그린다
  const ID = "innerthought", n05 = [0, 1, 2, 3, 4, 5].map((v) => ({ value: String(v), label: v ? `${v}번` : "0 (어울릴 때만)" }));
  const offDefs = ext?.add?.("data", "settings.defs", () => ({ id: ID, addon: "인물 속마음 보기", rows: [
    { key: "on", type: "switch", title: "사용하기", desc: "메인 모델이 본문과 함께 인물 속마음을 써요. 생각 풍선으로 보여요.", load: () => !!st.on, save: (v) => save({ on: v }).then(() => "") },
    { key: "min", type: "select", title: "인물당 최소", desc: "한 응답에서 인물마다 적어도 이만큼.", options: n05, load: () => String(st.min), save: (v) => save({ min: Number(v) }).then(() => "") },
    { key: "max", type: "select", title: "인물당 최대", desc: "한 응답에서 인물마다 많아도 이만큼.", options: n05.map((o) => (o.value === "0" ? { ...o, label: "0" } : o)), load: () => String(st.max), save: (v) => save({ max: Number(v) }).then(() => "") },
    { key: "image", type: "switch", title: "감정 이미지 함께", desc: "속마음 감정에 맞는 봇 이미지를 풍선에 넣어요.", load: () => !!st.image, save: (v) => save({ image: v }).then(() => "") },
    { key: "lock", type: "switch", title: "속마음 잠금", desc: "속마음을 자물쇠로 잠가 열 수 없게 해요. 끄면 다시 보여요.", def: false, load: () => !!st.lock, save: setLock },
  ] }));
  if (offDefs) dusk.onCleanup(offDefs);
  dusk.addPage({ title: "인물 속마음 보기", render(el) {
    const a = ctx.app;
    if (a?.ui2?.settingsPanel) { try { const host = h("div", { style: "display:block" }); dusk.ui.replace(el, host); a.ui2.settingsPanel(host, { groups: ["addons"], only: a.ui2.addonOnly(ID) }); return; } catch { /* 옛 카드로 */ } }
    dusk.ui.replace(el, dusk.ui.card("인물 속마음 보기", body()));
  } });
  return { deactivate() {} };
}
