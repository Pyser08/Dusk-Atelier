// 시작 안내 (1.8.3 목업 6, 2.0.0 기능 고르기 추가): 0 환영 → 1 기능(애드온) → 2 화면 → 3 꾸미기 → 4 장기 기억 → 5 이야기 도우미 → 6 가져오기 → 7 끝.
// 새로 받은 사람·이미 쓰던 사람 상관없이 이 버전을 처음 열 때 한 번 자동으로 뜬다(지금 설정이 미리 골라진 채, 아무것도 초기화하지 않음).
// 고르는 즉시 적용. 끝내거나 '나중에 하기'를 누르면 다시 자동으로 뜨지 않고, 화면마다 자동으로 뜨던 안내(처음 둘러보기·임베딩·프롬프트·AI 제작 안내)도 띄우지 않는다. 2.5.0: 끝까지 보고 '시작하기'를 누르면 메뉴 둘러보기(tour.js)가 이어서 한 번 뜬다.
import { h, replace } from './dom.js';
import { TOUR_VER } from './tour.js';
import { runeWave, runeFace } from './mascot.js';
import { btn, optionCards, segmented, switchEl, setSwitch, note } from './kit.js';
import { icon } from './icons.js';
import { POINTS, simpleTheme } from './theme.js';
import { lookCards, pickPatch, previewVars, shownTheme } from './moon/pick.js';
import { simpleParts } from './lookparts.js';
import { memoryGlobalOn } from '../engine/memoryswitch.js';
import { LEVELS } from '../engine/trackpreset.js';
import { DEFAULT_EMBED } from '../engine/tokens.js';
import { potInstalled } from '../engine/firstrun.js';
import { loadFairOn, loadDiceOn, DICE_KEY } from '../data/fairplay.js';
import { diceRow } from './dicedetail.js';
import { loadStoryTimeOn } from '../data/storytime.js';
import { readCocoa } from '../engine/cocoamigrate.js';

export var ONBOARD_VER = 4;   // 2.5.7: 새 화면과 이전 화면 고르기. 3을 이미 본 사람에게는 고르는 화면만 띄운다
//   // 2.0.0: 애드온 고르기가 생겨 시작 안내를 본 모든 사람(이전 2.0.0 시험판에서 본 사람 포함)에게 한 번 더 띄운다
var STEPS = ["기능", "화면", "꾸미기", "장기 기억", "이야기 도우미", "가져오기", "끝"];
// 시작 안내를 마치면 화면마다 자동으로 뜨던 안내는 더 띄우지 않는다(각 화면의 ?로는 언제든 볼 수 있다)
var AUTO_KEYS = ["rbm:memoryEmbeddingGuide:shown:v1", "da_aibuild:intro"];

export var onboardPending = (ui) => !(ui?.onboardDone && (ui?.onboardVer ?? 0) >= ONBOARD_VER);

export async function maybeOnboarding(ctx) {
  if (!onboardPending(ctx.prefs.ui)) return false;
  // 이미 시작 안내를 본 사람: 새 화면을 쓰면 '어떤 화면으로 쓸지'만 한 번 묻고, 이전 화면을 쓰면 아무것도 띄우지 않는다
  const ui = ctx.prefs.ui, was = ui?.onboardDone && (ui?.onboardVer ?? 0) >= 3, g = ctx.moonGuide?.on() ? ctx.moonGuide : null;
  if (was && !g) { await markDone(ctx, true); return false; }
  await (g ? g.start({ pick: was }) : openOnboarding(ctx));
  return true;
}

// done: 끝까지 와서 '시작하기'를 눌렀으면 메뉴 둘러보기가 이어서 한 번 뜬다(2.5.0). '나중에 하기'·Esc로 닫으면 둘러보기도 본 것으로 쳐서 더 띄우지 않는다.
export async function markDone(ctx, done = false) {
  const tour = done ? {} : { tourDone: true, tourVer: Math.max(TOUR_VER, ctx.prefs.ui?.tourVer ?? 0) };
  try { await ctx.prefs.saveUi({ onboardDone: true, onboardVer: ONBOARD_VER, ...tour, promptIntroDone: true, simpleNoticeDone: true }); } catch { /* 저장 못 해도 닫는다 */ }
  for (const k of AUTO_KEYS) { try { await ctx.api.pluginStorage.setItem(k, "1"); } catch { /* 무시 */ } }
}

export function openOnboarding(ctx, { step = 0 } = {}) {
  if (ctx.moonGuide?.on()) return ctx.moonGuide.start({});   // 새 화면은 자기 첫 설정을 쓴다(moonui/parts/start.js)
  ctx.win.querySelector(":scope > .rb-onb")?.remove();
  return new Promise((resolve) => {
    const s = { step, mem: null, story: null, found: null, saving: Promise.resolve() };
    let M = ctx.memory;   // 기능 단계에서 장기기억 애드온을 받으면 생긴다(그릴 때마다 다시 읽음)
    const host = h("div", { class: "rb-onb", role: "dialog", "aria-modal": "true", "aria-label": "시작 안내" });
    const close = async (done = false) => {
      await s.saving.catch(() => {});
      await markDone(ctx, done === true);
      host.remove();
      ctx.win.ownerDocument.removeEventListener("keydown", onKey, true);
      try { ctx.refresh?.(); } catch { /* 화면 다시 그리기는 선택 */ }
      resolve(true);
    };
    const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); close(); } };
    ctx.win.ownerDocument.addEventListener("keydown", onKey, true);
    ctx.win.appendChild(host);
    const fail = (e) => ctx.toast?.(`저장하지 못했어요: ${e?.message ?? e}`, { error: true });
    const wide = () => (ctx.win.ownerDocument.defaultView?.innerWidth ?? 1280) >= 1000;

    // ── 테마: 꾸미기 화면과 같은 저장 방식(즉시 적용, 잠깐 뒤 저장) ──
    let theme = simpleTheme(ctx.prefs.ui?.theme), tTimer = null;
    const setTheme = (patch) => {
      theme = simpleTheme({ ...theme, ...pickPatch(patch) });
      ctx.prefs.ui.theme = theme;
      ctx.applyTheme?.();
      clearTimeout(tTimer);
      tTimer = setTimeout(() => { s.saving = ctx.prefs.saveUi({ theme }).catch(fail); }, 250);
      parts?.paint();
      paintPreview();
    };
    let parts = null;
    const preview = h("div", { class: "rb-card bordered rb-look-prev rb-onb-prev", "aria-label": "미리보기" }, h("span", { class: "cap" }, "미리보기"), h("div", { class: "rb-bub o" }, "오늘 회의 자료는 준비됐어요."), h("div", { class: "rb-bub m" }, "고마워요, 바로 확인할게요."),
      h("div", { class: "rb-prev-sample" }, h("span", { class: "rb-prev-btn" }, "버튼"), h("span", { class: "rb-prev-chip" }, "칩"), h("span", { class: "rb-prev-sw", "aria-hidden": "true" })));
    const paintPreview = () => { const m = ctx.state?.mode ?? "light", r = previewVars(theme, m); for (const [k, v] of Object.entries(r.vars)) preview.style.setProperty(k, v); preview.classList.add("is-scoped"); };

    // ── 지금 값 읽기(이미 쓰던 사람은 지금 설정이 미리 골라진다) ──
    async function loadMem() {
      if (s.mem || !M) return s.mem;
      // 웹 리스는 장기기억 준비(저장소 읽기)가 늦다. 준비 전에 읽으면 멈출 수 있어 앱과 같이 잠깐 기다린다.
      if (M.isReady && !M.isReady()) await Promise.race([M.ready().catch(() => {}), sleep(20000)]);
      const idx = await M.store.getIndex();
      const { readMemorySetup } = await import('./screens/memory/setup.js');
      const base = await readMemorySetup(ctx).catch(() => ({ kind: "risuai", provider: "openai", model: "", baseUrl: "", key: "", level: "basic" }));
      let emb = { ...DEFAULT_EMBED, hasKey: false };
      try { if (M.embedder) { await M.embedder.load(); emb = M.embedder.status(); } } catch { /* 기본값 */ }
      s.mem = { on: memoryGlobalOn(idx), ...base, touched: false, emb: { on: !!emb.on, url: emb.url || DEFAULT_EMBED.url, model: emb.model || DEFAULT_EMBED.model, key: "", hasKey: !!emb.hasKey }, inject: { ...idx.settings?.inject } };
      return s.mem;
    }
    async function loadStory() {
      if (s.story) return s.story;
      const [fair, dice, time] = await Promise.all([loadFairOn(ctx.api).catch(() => false), loadDiceOn(ctx.api).catch(() => false), loadStoryTimeOn(ctx.api).catch(() => false)]);
      s.story = { fair: !!fair, dice: !!dice, time: !!time, img: !!ctx.imgFix?.isOn?.() };
      return s.story;
    }
    async function loadFound() {
      if (s.found) return s.found;
      const out = { hypa: null, cocoa: null, pot: false };
      try { if (M?.hypa) { const d = await M.hypa.detect(); if (d?.found) out.hypa = d; } } catch { /* 없음 */ }
      try { if (ctx.skills) { const r = readCocoa(await ctx.skills.readCocoaRaw()); if (r.library.sets.length) out.cocoa = r; } } catch { /* 없음 */ }
      try { const db = await ctx.api.getDatabase(["plugins"], { include: { plugins: ["name", "displayName", "enabled"] } }); out.pot = potInstalled(db?.plugins); } catch { /* 없음 */ }
      s.found = out;
      return out;
    }
    // 장기 기억 단계에서 고른 것을 저장한다(다음으로 넘어갈 때). 바꾼 게 없으면 아무것도 하지 않는다.
    async function saveMem() {
      const m = s.mem;
      if (!m || !M) return;
      const tasks = [];
      if (m.onTouched) tasks.push(M.switches.setMemoryEverywhere(m.on));
      if (m.on && m.touched) tasks.push(import('./screens/memory/setup.js').then((x) => x.applyMemorySetup(ctx, m)));
      if (m.embTouched && M.embedder) tasks.push(M.embedder.save({ on: m.emb.on, url: m.emb.url.trim() || DEFAULT_EMBED.url, model: m.emb.model.trim() || DEFAULT_EMBED.model, ...(m.emb.key.trim() ? { key: m.emb.key.trim() } : {}) }));
      await Promise.all(tasks);
      m.onTouched = m.touched = m.embTouched = false;
    }

    const field = (label, el, hint) => h("label", { class: "rb-mem-field rb-onb-field" }, h("span", null, label), el, hint ? h("small", { class: "rb-muted" }, hint) : null);
    const srow = (title, text, on, onChange) => { const sw = switchEl(on, { label: title, onChange: (v, el) => { setSwitch(el, v); onChange(v, el); } }); return h("div", { class: "rb-srow" }, h("span", { class: "t" }, title, text ? h("small", null, text) : null), sw); };
    const sec = (title, ...kids) => h("section", { class: "rb-card bordered rb-scard rb-onb-sec" }, title ? h("span", { class: "h" }, title) : null, ...kids);

    // ── 1단계: 기능(애드온) 고르기. 켜면 바로 받아서 켠다(필요한 애드온도 같이), 끄면 꺼 두기만 한다(지우지 않음). ──
    const ADDON_TIPS = { memory: "추천", manage: "추천", cards: "장기기억 필요", erosync: "장기기억 필요 · 성인용" };
    async function addonState() {
      const A = ctx.addons; if (!A) return null;
      const [list, idx] = await Promise.all([A.loadManifest().catch(() => null), A.getIndex().catch(() => ({}))]);
      return { list: (list ?? []).filter((a) => a.id !== "hello" && (!a.retired || idx[a.id])), idx, offline: !list };
    }
    async function addonSummary() {
      try { const st = await addonState(); if (!st) return "애드온을 쓸 수 없는 환경이에요"; const on = Object.entries(st.idx).filter(([id, v]) => v.on !== false && id !== "hello").map(([id]) => st.list.find((a) => a.id === id)?.name ?? id); return on.length ? on.join(" · ") : "고른 기능 없음"; } catch { return "확인하지 못했어요"; }
    }
    const RECOMMENDED = ["memory", "manage"];
    const nextLabel = () => (s.step === 1 && s.pick?.size ? "받고 다음" : "다음");
    const paintNext = () => { const b = host.querySelector("#rb-onb-next"); if (b) b.textContent = nextLabel(); };
    // 고른 기능을 받는다. 못 받은 것이 있으면 false(까닭을 보여 주고 이 단계에 머문다. 다시 누르면 다시 받고, '건너뛰기'로 넘어갈 수 있다)
    async function getPicked() {
      if (!s.pick?.size) return true;
      const A = ctx.addons, ids = [...s.pick], bad = [];
      if (s.pickMsg) s.pickMsg.textContent = "고른 기능을 받는 중이에요. 조금만 기다려 주세요…";
      for (const id of ids) { try { if (!(await A.getIndex())[id]) await A.install(id); s.pick.delete(id); } catch (e) { bad.push(e?.message ?? String(e)); } }
      if (bad.length) { if (s.pickMsg) s.pickMsg.textContent = `받지 못했어요: ${bad[0]} — ‘받고 다음’을 다시 누르거나 ‘건너뛰기’로 넘어가 주세요.`; return false; }
      return true;
    }
    async function onNext(i) {
      if (i !== 1 || !s.pick?.size) return go(i + 1);
      const b = host.querySelector("#rb-onb-next"); if (b) { b.disabled = true; b.textContent = "받는 중…"; }
      const ok = await getPicked();
      if (!host.isConnected || s.step !== i) return;
      if (ok) return go(i + 1);
      if (b) b.disabled = false; paintNext();
    }
    async function addonStep() {
      const A = ctx.addons;
      if (!A) return [note("info", "이 환경에서는 애드온을 받을 수 없어요. 이 단계는 건너뛰어요.")];
      const st = await addonState();
      if (st.offline && !Object.keys(st.idx).length) return [note("err", "애드온 목록을 받지 못했어요. 인터넷 연결을 확인하고 ‘이전’→‘다음’으로 다시 열거나, 나중에 설정 → 애드온에서 받아 주세요.")];
      const list = st.list.length ? st.list : Object.entries(st.idx).map(([id, v]) => ({ id, name: id, version: v.version, desc: "", requires: v.requires ?? [] }));
      const msg = h("small", { class: "rb-muted", "aria-live": "polite", id: "rb-onb-addon-msg" }, "");
      const sws = new Map();
      const isOn = (id, idx) => !!idx[id] && idx[id].on !== false;
      const repaint = async () => { const idx = await A.getIndex().catch(() => ({})); for (const [id, el] of sws) setSwitch(el, isOn(id, idx)); };
      let busyN = 0;
      // 12-22 처음 온 사람(받은 애드온 없음): 추천 기능을 미리 골라 두고 '받고 다음'에서 받는다. 전에는 '다음'만 누르면 아무 기능도 없이 끝나 메뉴가 비었다
      const fresh = !Object.keys(st.idx).some((id) => id !== "hello");
      if (fresh) s.pick ??= new Set(list.filter((a) => RECOMMENDED.includes(a.id)).map((a) => a.id)); else s.pick = null;
      s.pickMsg = msg;
      const toggle = async (a, v) => {
        if (s.pick) { if (v) { s.pick.add(a.id); for (const r of a.requires ?? []) s.pick.add(r); } else { s.pick.delete(a.id); for (const o of list) if (o.requires?.includes(a.id)) s.pick.delete(o.id); } for (const [id, el] of sws) setSwitch(el, s.pick.has(id)); paintNext(); return; }
        busyN++; msg.textContent = v ? `${a.name} 받는 중…` : `${a.name} 끄는 중…`;
        try {
          const idx = await A.getIndex();
          if (v) { if (!idx[a.id]) await A.install(a.id); else await A.setOn(a.id, true); }
          else await A.setOn(a.id, false);
          msg.textContent = v ? `${a.name}을(를) 켰어요.${a.requires?.length ? " 필요한 기능도 같이 켰어요." : ""}` : `${a.name}을(를) 껐어요. 데이터는 그대로예요.`;
        } catch (e) { msg.textContent = `${a.name}: ${e?.message ?? e}`; }
        finally { busyN--; await repaint(); }
      };
      const rowOf = (a) => {
        const sw = switchEl(s.pick ? s.pick.has(a.id) : isOn(a.id, st.idx), { label: a.name, onChange: (v, el) => { setSwitch(el, v); toggle(a, v); } });
        sws.set(a.id, sw);
        const tip = ADDON_TIPS[a.id];
        return h("div", { class: "rb-srow rb-onb-addon", "data-addon": a.id }, h("span", { class: "t" }, h("b", null, a.name, tip ? h("small", { class: "rb-chip", style: "margin-left:6px" }, tip) : null), a.desc ? h("small", null, a.desc) : null), sw);
      };
      // 추천을 위에, 나머지는 접어 둔다(이미 켠 것은 위에)
      const main = list.filter((a) => RECOMMENDED.includes(a.id) || isOn(a.id, st.idx)), more = list.filter((a) => !main.includes(a));
      const fold = more.length ? h("details", { class: "rb-mem-fold", id: "rb-onb-more" }, h("summary", null, `다른 기능 ${more.length}개 더 보기`), h("div", { class: "rb-mem-foldbody" }, ...more.map(rowOf))) : null;
      s.addonBusy = () => busyN > 0;
      return [sec(main.length ? "추천 기능" : null, ...main.map(rowOf)), fold, msg, note("info", s.pick ? "잘 모르겠으면 그대로 ‘받고 다음’을 누르면 돼요. 안 받은 기능도 나중에 메뉴에서 바로 받을 수 있어요." : "애드온을 꺼도 쌓아 둔 기억·카드·설정은 지워지지 않아요. 다시 켜면 이어서 써요.")];
    }

    // ── 단계별 내용 ──
    async function stepBody(i) {
      if (i === 1) return addonStep();
      if (i === 2) {
        const size = simpleParts({ get: () => shownTheme(theme), set: setTheme, risuMode: () => (ctx.state?.risuScheme === "light" ? "light" : "dark") });
        parts = size;
        return [
          sec("화면 모양", lookCards(() => theme, (v) => setTheme({ look: v === "classic" ? "classic" : "moon" }))),
          sec("화면 모드", optionCards([{ value: "simple", label: "간단 (추천)", text: "꼭 필요한 것만 보여요. 처음이라면 이걸로." }, { value: "advanced", label: "고급", text: "세부 설정과 개발 도구까지 모두 보여요." }], ctx.prefs.uiMode, (v) => { s.saving = Promise.resolve(ctx.setUiMode?.(v)).catch(fail); }, "화면 모드")),
          sec("글자 크기", size.sizeSeg)
        ];
      }
      if (i === 3) {
        parts = simpleParts({ get: () => shownTheme(theme), set: setTheme, risuMode: () => (ctx.state?.risuScheme === "light" ? "light" : "dark") });
        paintPreview();
        // 12-20: 새 홈과 같은 모습 — 밝기(라이트·다크)와 포인트 색만 고른다
        const center = [sec("밝기", parts.modeSeg, parts.modeNote), sec("포인트 색 · 주요 버튼과 고른 것에만 써요", parts.points)];
        return wide() ? { center, side: [preview] } : [preview, ...center];
      }
      if (i === 4) {
        if (!M) return [note("info", "장기 기억을 아직 받지 않았어요. 쓰려면 ‘이전’으로 돌아가 받고, 아니면 ‘다음’을 눌러 주세요.")];
        const m = await loadMem();
        const apiBox = h("div", { class: "rb-onb-api" });
        const drawApi = async () => {
          if (m.kind !== "api") return replace(apiBox);
          const { PROVIDERS, NEEDS_URL } = await import('./screens/memory/setup.js');
          replace(apiBox,
            field("공급자", h("select", { class: "rb-input", "aria-label": "공급자", onChange: (e) => { m.provider = e.target.value; m.touched = true; drawApi(); } }, PROVIDERS.map(([v, l]) => h("option", { value: v, selected: m.provider === v }, l)))),
            field("모델", h("input", { class: "rb-input", placeholder: "예: gpt-4o-mini", value: m.model, "aria-label": "모델", onInput: (e) => { m.model = e.target.value; m.touched = true; } })),
            NEEDS_URL.has(m.provider) ? field("주소", h("input", { class: "rb-input", placeholder: "https://api.example.com/v1", value: m.baseUrl, onInput: (e) => { m.baseUrl = e.target.value; m.touched = true; } })) : null,
            field("API 키", h("input", { class: "rb-input", type: "password", autocomplete: "off", placeholder: "API 키 (이 기기에만 저장)", "aria-label": "API 키", onInput: (e) => { m.key = e.target.value; m.touched = true; } })));
        };
        drawApi();
        const embMsg = h("small", { class: "rb-muted", "aria-live": "polite" }, "모르면 꺼 두세요. 나중에 장기 기억 → 설정에서 켤 수 있어요.");
        const embIn = (label, key, extra = {}) => field(label, h("input", { class: "rb-input", value: m.emb[key], "aria-label": `임베딩 ${label}`, onInput: (e) => { m.emb[key] = e.target.value; m.embTouched = true; }, ...extra }));
        const test = btn("연결 테스트", { size: "sm", onClick: async () => {
          embMsg.textContent = "확인 중…";
          try { m.embTouched = true; await saveMem(); const r = await M.embedder.test(); embMsg.textContent = `연결됐어요 · ${r.dim}차원 · ${r.ms}ms`; } catch (e) { embMsg.textContent = e?.message ?? String(e); }
        } });
        const lvNote = h("small", { class: "rb-muted" }, LEVELS.find((l) => l.id === m.level)?.text ?? "");
        return [
          sec(null, srow("장기 기억 켜기", "모든 채팅에서 켜요. 봇마다 끌 수도 있어요.", m.on, (v) => { m.on = v; m.onTouched = true; if (v) m.touched = true; })),
          sec("기록을 맡길 AI", optionCards([{ value: "risuai", label: "리스 보조 모델 (추천)", text: "RisuAI에 정해 둔 보조 모델을 그대로 써요." }, { value: "api", label: "내 API", text: "주소·키·모델을 직접 넣어요(이 기기에만 저장)." }], m.kind, (v) => { m.kind = v; m.touched = true; drawApi(); }, "기록을 맡길 AI"), apiBox),
          sec("무엇을 기억할까요", segmented(LEVELS.map((l) => [l.id, l.label]), m.level, (v) => { m.level = v; m.touched = true; lvNote.textContent = LEVELS.find((l) => l.id === v)?.text ?? ""; }, "무엇을 기억할까요"), lvNote),
          h("details", { class: "rb-mem-fold" }, h("summary", null, "고급: 임베딩 (뜻이 비슷한 기억 찾기) · 몰라도 돼요"), h("div", { class: "rb-mem-foldbody" },
            srow("임베딩 쓰기", "단어가 달라도 뜻이 비슷한 기억까지 찾아요. 키를 넣으면 켤 수 있어요.", m.emb.on, (v) => { m.emb.on = v; m.embTouched = true; }),
            embIn("API 주소", "url", { placeholder: DEFAULT_EMBED.url }), embIn("모델", "model", { placeholder: DEFAULT_EMBED.model }),
            field("키", h("input", { class: "rb-input", type: "password", autocomplete: "off", placeholder: m.emb.hasKey ? "저장된 키가 있어요" : "비어 있음 · 이 기기에만 저장", "aria-label": "임베딩 키", onInput: (e) => { m.emb.key = e.target.value; m.embTouched = true; } })),
            h("div", { class: "rb-onb-row" }, test), embMsg))
        ];
      }
      if (i === 5) {
        const st = await loadStory();
        const idx = M ? await M.store.getIndex() : null, inj = idx?.settings?.inject ?? {};
        const setInj = (key, v) => { if (!M) return; s.saving = M.store.updateIndex((x) => { x.settings.inject ??= {}; x.settings.inject[key] = v; }).catch(fail); };
        let fairSw = null;
        const fairRow = srow("공정한 전개", "내 뜻대로만 흐르지 않게 해요", st.fair, (v) => { st.fair = v; s.saving = (ctx.fairPlay ? ctx.fairPlay.set(v) : ctx.api.pluginStorage.setItem("dusk.ui.fairPlay", v ? "on" : "off")).catch(fail); });
        fairSw = fairRow.querySelector("[role=switch]");
        return [
          M ? sec("기억 옵션",
            srow("사람다운 기억", "관계 진도·호칭·둘만의 추억 등", inj.human !== false, (v) => setInj("human", v)),
            srow("감정이 시간이 지나면 식어요", "적대·두려움은 빨리, 애정은 천천히", inj.cool !== false, (v) => setInj("cool", v)),
            srow("거짓말·오해 추적", "추리·드라마 봇에 알맞아요", inj.beliefs === true, (v) => setInj("beliefs", v))) : null,
          sec("이야기 도우미",
            fairRow,
            diceRow(ctx, { on: st.dice, fail, setOn: async (v) => {
              st.dice = v;
              if (ctx.fairPlay) await ctx.fairPlay.setDice(v); else await ctx.api.pluginStorage.setItem(DICE_KEY, v ? "on" : "off");
              if (v && !st.fair) { st.fair = true; if (ctx.fairPlay) await ctx.fairPlay.set(true); else await ctx.api.pluginStorage.setItem("dusk.ui.fairPlay", "on"); if (fairSw) setSwitch(fairSw, true); }
            } }),
            srow("이야기 시간 자동 삽입", "이야기 속 시각을 AI에게 알려줘요", st.time, (v) => { st.time = v; s.saving = (ctx.storyTime ? ctx.storyTime.set(v) : ctx.api.pluginStorage.setItem("dusk.ui.storyTime", v ? "on" : "off")).catch(fail); }),
            ctx.imgFix ? srow("이미지 태그 자동 교정", "틀린 에셋 태그를 실제 이름으로", st.img, (v) => { st.img = v; s.saving = Promise.resolve(ctx.imgFix.set(v)).catch(fail); }) : null)
        ];
      }
      if (i === 6) {
        const f = await loadFound();
        const rows = [];
        if (f.hypa) rows.push(sec(null, h("div", { class: "rb-onb-found" }, h("span", { class: "t" }, h("b", null, "HypaPlus 기억"), h("small", null, f.hypa.chats ? `채팅 ${f.hypa.chats}개에서 찾았어요` : "이 기기에서 찾았어요")),
          btn("가져오기", { size: "sm", kind: "primary", onClick: async () => { const { openHypaModal } = await import('./screens/memory/hypamodal.js'); await openHypaModal(ctx, { det: f.hypa }); } }))));
        if (f.cocoa) rows.push(sec(null, h("div", { class: "rb-onb-found" }, h("span", { class: "t" }, h("b", null, "코코아전트 스킬"), h("small", null, `스킬 세트 ${f.cocoa.library.sets.length}개`)),
          btn("옮겨오기", { size: "sm", kind: "primary", onClick: async () => {
            try {
              const lib = await ctx.skills.getLibrary(), have = new Set(lib.sets.map((x) => x.name.toLowerCase())); let n = 0;
              for (const set of f.cocoa.library.sets) if (!have.has(set.name.toLowerCase())) { const r = await ctx.skills.importSet(set, "new"); if (r.changed) n++; }
              ctx.toast(n ? `스킬 세트 ${n}개를 옮겼어요. 코코아 화면에서 켜 주세요.` : "이미 다 옮겨 왔어요.");
            } catch (e) { fail(e); }
          } }))));
        if (f.pot) rows.push(sec(null, h("div", { class: "rb-onb-found warn" }, h("span", { class: "t" }, h("b", null, "RisuPot 플러그인이 켜져 있어요"), h("small", null, "같은 기능이 Dusk에 있어서 두 번 기록될 수 있어요. 끄기를 권해요.")))));
        return rows;
      }
      return [];
    }
    const TITLES = [
      null,
      ["1단계 · 기능", "쓸 기능을 골라요", "처음이라면 추천만으로 충분해요."],
      ["2단계 · 화면", "화면을 골라요", "언제든 설정에서 바꿀 수 있어요."],
      ["3단계 · 꾸미기", "밝기와 포인트 색을 골라요", "누르면 바로 바뀌어요."],
      ["4단계 · 장기 기억", "장기 기억을 켤까요?", "지난 일을 기억했다가 다음 대화에서 알아서 떠올려요."],
      ["5단계 · 이야기 도우미", "이야기를 어떻게 이어 갈까요", "잘 모르겠으면 그대로 두세요. 나중에 설정에서 바꿀 수 있어요."],
      ["6단계 · 가져오기", "이미 쓰던 게 있나요?", "이 기기에서 찾은 것만 보여요."],
      ["7단계 · 끝", "준비됐어요!", "이대로 시작하면 돼요."]
    ];
    async function summary() {
      const m = s.mem ?? (M ? await loadMem().catch(() => null) : null), st = s.story ?? await loadStory(), f = s.found ?? await loadFound();
      const setName = POINTS.find((x) => x[2] === shownTheme(theme).point)?.[1] ?? "직접 고른 색";
      const modeName = { auto: "RisuAI 따라", light: "라이트", dark: "다크", time: "시간 따라" }[theme.mode];
      const sizeName = theme.zoom >= 125 ? "아주 크게" : theme.zoom >= 105 ? "크게" : theme.zoom <= 92 ? "작게" : "보통";
      const story = [st.fair && "공정한 전개", st.dice && "유저 편향 없애기", st.time && "이야기 시간", st.img && "태그 교정"].filter(Boolean);
      const imp = [f.hypa && "HypaPlus", f.cocoa && `스킬 ${f.cocoa.library.sets.length}`].filter(Boolean);
      const row = (label, text, step) => h("div", { class: "rb-srow rb-onb-sum" }, h("span", { class: "t" }, label, h("small", null, text)), btn("바꾸기", { size: "sm", onClick: () => go(step) }));
      return [
        sec(null,
          row("기능", await addonSummary(), 1),
          row("화면", `${ctx.prefs.uiMode === "advanced" ? "고급" : "간단"} · 글자 ${sizeName}`, 2),
          row("꾸미기", `${modeName} · 포인트 색 ${setName}`, 3),
          m ? row("장기 기억", m.on ? `켜짐 · ${m.kind === "api" ? "내 API" : "리스 보조 모델"} · ${LEVELS.find((l) => l.id === m.level)?.label ?? "기본"} · 임베딩 ${m.emb.on ? "켜짐" : "꺼짐"}` : "꺼짐", 4) : null,
          row("이야기", story.length ? story.join(" · ") : "모두 꺼짐", 5),
          row("가져오기", imp.length ? imp.join(" · ") : "찾은 것 없음", 6)),
        h("div", { class: "rb-onb-tip" }, icon("help", 18), h("div", null, h("b", null, "막히면 ? 버튼"), h("small", null, "화면마다 오른쪽 위 ?를 누르면 그 화면만 짚어 드려요. 이 안내는 설정 → ‘시작 안내 다시 보기’에서 다시 볼 수 있어요.")))
      ];
    }

    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const timeout = (p, ms) => Promise.race([p, sleep(ms).then(() => { throw new Error("응답이 없어요"); })]);
    let drawTok = 0;
    async function go(i) {
      if (s.step === 4 && i !== 4) { try { await saveMem(); } catch (e) { fail(e); } }
      // 6단계(가져오기)에 찾은 게 없으면 자동으로 넘어간다
      if (i === 6) { const f = await loadFound(); if (!f.hypa && !f.cocoa && !f.pot) i = s.step > 6 ? 5 : 7; }
      s.step = i;
      const nx = host.querySelector("#rb-onb-next");
      if (nx) { nx.disabled = true; nx.textContent = "불러오는 중…"; }
      await draw();
    }
    // 12-22 '아예 모르는 사람': 버튼 하나로 끝. 받은 기능이 없으면 추천만 받고, 이미 쓰던 사람은 아무것도 바꾸지 않는다
    const autoMsg = h("p", { class: "rb-muted", role: "status" }, "장기 기억은 대화를 적을 때 리스의 보조 모델을 써요. 유료 모델이면 요금이 조금 들 수 있고, 홈에서 언제든 끌 수 있어요.");
    async function autoStart() {
      const b = host.querySelector("#rb-onb-auto"); if (b) { b.disabled = true; b.textContent = "준비하는 중…"; }
      const A = ctx.addons; let err = "";
      if (A) try {
        if (!Object.keys(await A.getIndex()).some((id) => id !== "hello")) { const man = await A.loadManifest(); for (const id of RECOMMENDED) if (man.some((a) => a.id === id) && !(await A.getIndex())[id]) await A.install(id); }
      } catch (e) { err = e?.message ?? String(e); }
      if (!host.isConnected || s.step !== 0) return;
      if (!err) return close(true);
      autoMsg.textContent = `기능을 받지 못했어요: ${err} 인터넷을 확인하고 다시 눌러 주세요. 급하면 오른쪽 위 ‘나중에 하기’로 닫아도 돼요.`;
      if (b) { b.disabled = false; b.textContent = "다시 하기"; }
    }
    async function draw() {
      const tok = ++drawTok, i = s.step;
      parts = null; M = ctx.memory;
      if (i === 0) {
        return replace(host, h("div", { class: "rb-onb-welcome" },
          h("div", { class: "rb-onb-top" }, h("span", null), btn("나중에 하기", { kind: "ghost", size: "sm", id: "rb-onb-later", onClick: close })),
          h("div", { class: "rb-onb-hero" },
            h("div", { class: "rb-onb-rune" }, runeWave(), h("div", { class: "rb-rune-bubble" }, "안녕하세요, 저는 루네예요! 제가 다 준비해 둘게요.")),
            h("h2", null, "Dusk Atelier에 오신 걸 환영해요"),
            h("p", null, "잘 몰라도 괜찮아요. ‘바로 시작하기’만 누르면 필요한 것을 알아서 준비해요. 쓰던 설정은 그대로예요."),
            h("div", { class: "rb-onb-feats" },
              h("div", null, icon("brain", 20), h("span", null, h("b", null, "장기 기억"), h("small", null, "인물마다 있었던 일·관계를 기억해요"))),
              h("div", null, icon("module", 20), h("span", null, h("b", null, "봇·모듈 정리"), h("small", null, "폴더·연결·가져오기를 한곳에서"))),
              ctx.ext?.get("svc", "aibuild") ? h("div", null, icon("sparkle", 20), h("span", null, h("b", null, "AI로 만들기"), h("small", null, "봇·페르소나를 말로 만들어요"))) : null),   // AI 제작 애드온이 있을 때만
            autoMsg,
            h("div", { class: "rb-onb-row", style: "justify-content:center" },
              btn("바로 시작하기", { kind: "primary", id: "rb-onb-auto", onClick: autoStart }),
              btn("하나씩 고르기", { kind: "ghost", id: "rb-onb-start", onClick: () => go(1) })))));
      }
      const [kicker, title, sub] = TITLES[i];
      // 단계 내용을 못 그리면(웹에서 저장소 읽기 실패·지연 등) 예전엔 조용히 멈춰 ‘다음’이 안 먹었다. 이제 알림을 띄우고 넘어갈 수 있게 한다.
      let body;
      try { body = await timeout(i === 7 ? summary() : stepBody(i), 25000); }
      catch (e) { body = [note("err", `이 단계를 불러오지 못했어요 (${e?.message ?? e}). ‘다음’이나 ‘건너뛰기’로 넘어가고, 나중에 설정에서 다시 고를 수 있어요.`)]; }
      if (tok !== drawTok) return;
      const split = body && !Array.isArray(body);
      const steps = h("ol", { class: "rb-onb-steps", "aria-label": "단계" }, STEPS.map((t, k) => h("li", { class: k + 1 < i ? "done" : k + 1 === i ? "on" : "", "aria-current": k + 1 === i ? "step" : null },
        h("button", { type: "button", onClick: () => (i === 1 && k > 0 ? onNext(1) : go(k + 1)) }, h("i", { "aria-hidden": "true" }, k + 1 < i ? "✓" : String(k + 1)), t))));
      const nav = h("div", { class: "rb-onb-nav" },
        btn("이전", { onClick: () => go(i - 1), id: "rb-onb-prev" }),
        i < 7 ? btn(nextLabel(), { kind: "primary", onClick: () => onNext(i), id: "rb-onb-next" }) : btn("시작하기", { kind: "primary", icon: "check", onClick: () => close(true), id: "rb-onb-done" }));
      const head = h("div", { class: ["rb-onb-head", i === 7 && "has-rune"] }, i === 7 ? runeFace("wink", 64) : null, h("div", null, h("small", { class: "kicker" }, kicker), h("h2", null, title), h("p", null, sub)));
      replace(host, h("div", { class: ["rb-onb-frame", split && "has-side"] },
        h("div", { class: "rb-onb-top" }, h("b", { class: "brand" }, "Dusk Atelier · 시작 안내"), h("span", { class: "count" }, `${i}/7`), i < 7 ? btn("건너뛰기", { kind: "ghost", size: "sm", id: "rb-onb-skip", title: "이 단계는 지금 설정 그대로 두고 넘어가요", onClick: () => go(i + 1) }) : null, btn("나중에 하기", { kind: "ghost", size: "sm", id: "rb-onb-later", onClick: close })),
        h("div", { class: "rb-onb-main" },
          steps,
          h("div", { class: "rb-onb-center rb-scroll" }, head, ...(split ? body.center : body), nav),
          split ? h("aside", { class: "rb-onb-side rb-scroll" }, ...body.side) : null)));
      parts?.paint();
      host.querySelector(".rb-onb-center")?.scrollTo?.(0, 0);
    }
    draw();
  });
}
