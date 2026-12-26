// '달' 디자인의 메뉴와 머리(12-23). 이전 화면을 고르면 만들어만 두고 CSS로 숨긴다.
//   PC: 밤하늘 위 왼쪽 메뉴(찾기, 홈, 기억, 관리, 작업실, 설정). 지금 묶음은 아래로 펼쳐 안쪽 화면까지 바로 간다. 접으면 아이콘만.
//   폰: 아래에 떠 있는 알약과 둥근 찾기. 묶음을 누르면 그 묶음의 첫 화면으로 간다.
//   머리: 밤하늘 위 큰 제목. 화면이 hero({...})로 제목·버튼·그림을 바꿔 쓴다(다시 그릴 때마다 기본값으로 돌아간다).
import { moonOf, setMoons } from "./phase.js";
import { h, replace } from "../dom.js";
import { icon } from "../icons.js";
import { TABS, SECTION_IDS, SECTION_NAMES } from "../tabs.js";
import { MOONS } from "./art.gen.js";

const SEC = { memory: "brain", manage: "module", work: "tools" };
const SET = new Set(["settings2", "settings", "look"]);
setMoons(MOONS);
export { moonOf };

export function createMoonNav({ go, prefs, state, crail }) {
  const btns = [];
  const mk = (key, ic, label, run, cls = "") => {
    const el = h("button", { type: "button", class: `rb-mn ${cls}`.trim(), dataset: { key }, "aria-label": label, title: null, onClick: run }, h("span", { class: "ci", "aria-hidden": "true" }, icon(ic, 21)), h("span", { class: "t" }, label));
    btns.push({ el, key });
    return el;
  };
  const items = (P) => [["home", "home", "홈", () => go("home")], ...SECTION_IDS.map((s) => [`section:${s}`, SEC[s], SECTION_NAMES[s], () => go(`${s}-home`)])].map((x) => mk(...x, P));

  // PC 왼쪽 메뉴
  const kids = Object.fromEntries(SECTION_IDS.map((s) => [s, h("div", { class: "rb-mn-kids", role: "group", "aria-label": `${SECTION_NAMES[s]} 안쪽 화면`, hidden: true })]));
  const pill = h("i", { class: "rb-mn-pill", "aria-hidden": "true" });
  const [sHome, ...sSec] = items("");
  const side = h("nav", { class: "rb-mside", "aria-label": "메뉴" }, pill,
    mk("find", "search", "찾기", () => crail.open("find"), "find"), sHome,
    ...sSec.flatMap((b, i) => [b, kids[SECTION_IDS[i]]]), mk("settings", "cog", "설정", () => go("settings2")));
  side.querySelector(".find").append(h("kbd", { "aria-hidden": "true" }, "/"));
  const fold = h("button", { type: "button", class: "rb-mfold", "aria-label": "메뉴 접기", onClick: () => { const v = prefs.ui?.moonRail === "n" ? "" : "n"; if (prefs.ui) prefs.ui.moonRail = v; paint(); prefs.saveUi?.({ moonRail: v })?.catch?.(() => {}); } }, h("i", { "aria-hidden": "true" }));

  // 폰 아래 막대
  const bpill = h("i", { class: "rb-mn-pill", "aria-hidden": "true" });
  const bar = h("nav", { class: "rb-mbar", "aria-label": "메뉴" }, h("div", { class: "in" }, bpill, ...items("")), mk("find", "search", "찾기", () => crail.open("find"), "find"));

  let last = "";
  function paint() {
    const win = side.closest(".rb-win"), narrow = prefs.ui?.moonRail === "n";
    win?.classList.toggle("rb-mnarrow", narrow);
    fold.setAttribute("aria-label", narrow ? "메뉴 펼치기" : "메뉴 접기"); fold.setAttribute("aria-expanded", narrow ? "false" : "true");
    const sec = TABS.find((t) => t.id === state.tab)?.section, here = SET.has(state.tab) ? "settings" : state.tab === "home" ? "home" : sec ? `section:${sec}` : "";
    for (const { el, key } of btns) { if (key === here) el.setAttribute("aria-current", "page"); else el.removeAttribute("aria-current"); }
    for (const s of SECTION_IDS) {
      const on = s === sec && !narrow, L = on ? crail.itemsOf(s) : [];
      kids[s].hidden = !L.length;
      if (!on) { replace(kids[s]); continue; }
      const cur = (it) => (it.kind === "tab" && it.id === state.tab) || (it.kind === "mem" && state.tab === "memory" && state.mem?.page === it.jump);
      replace(kids[s], ...L.map((it) => h("button", { type: "button", class: it.get ? "get" : null, "aria-current": cur(it) ? "page" : null, onClick: () => crail.pick(it) }, h("span", null, it.title), it.get ? h("em", null, "받기") : null)));
    }
    const slide = () => { for (const [p, box] of [[pill, side], [bpill, bar.firstChild]]) {
      const on = box.querySelector(".rb-mn[aria-current]"); p.style.opacity = on ? 1 : 0; if (!on || !on.offsetParent) continue;
      p.style.transform = `translate(${on.offsetLeft}px,${on.offsetTop}px)`; p.style.width = `${on.offsetWidth}px`; p.style.height = `${on.offsetHeight}px`;
      if (last !== here) { on.classList.remove("pop"); void on.offsetWidth; on.classList.add("pop"); }
    } last = here; };
    slide(); requestAnimationFrame(slide);
  }
  if (globalThis.ResizeObserver) new ResizeObserver(() => paint()).observe(side);

  // 머리의 달·궤도. 얼굴이 있으면 달 안에 넣는다
  const art = h("div", { class: "rb-mart", "aria-hidden": "true" }), eyebrow = h("button", { type: "button", class: "rb-mback" }), title = h("h1", { class: "rb-mtitle" }), sub = h("p", { class: "rb-msub" }), acts = h("div", { class: "rb-macts" });
  const heroEl = h("div", { class: "rb-mhero" }, h("div", { class: "tx" }, eyebrow, title, sub, acts), art);
  let shown = "";
  // { back:{label,run}|null, eyebrow, title, sub, phase 0~1, face(그림 주소), actions:[{label,icon,run,ghost}] , big }
  function hero(o = {}) {
    eyebrow.hidden = !(o.back || o.eyebrow); eyebrow.disabled = !o.back; eyebrow.onclick = o.back?.run ?? null;
    replace(eyebrow, o.back ? icon("back", 15) : null, o.back?.label ?? o.eyebrow ?? "");
    title.textContent = o.title ?? ""; replace(sub, o.sub ?? ""); sub.hidden = !o.sub;
    replace(acts, ...(o.actions ?? []).map((a) => h("button", { type: "button", id: a.id, class: [a.ghost && "ghost", !a.label && "ic"], title: a.title, "aria-label": a.label ? null : a.title, onClick: a.run }, a.icon ? icon(a.icon, 18) : null, a.label))); acts.hidden = !o.actions?.length;
    heroEl.classList.toggle("big", !!o.big);
    const key = `${o.face ?? ""}|${o.phase ?? 0.75}|${o.mark?.ch ?? ""}${o.mark?.hue ?? ""}`;
    if (key !== shown) { shown = key; replace(art, h("i", { class: "o1" }), h("i", { class: "o2" }), h("img", { class: "m", src: moonOf(o.face ? 1 : o.phase ?? 0.75), alt: "", draggable: "false" }), o.face ? h("img", { class: "f", src: o.face, alt: "", draggable: "false" }) : o.mark ? h("b", { class: "f", style: `background:linear-gradient(160deg,hsl(${o.mark.hue} 46% 40%),hsl(${(o.mark.hue + 24) % 360} 52% 22%))` }, o.mark.ch) : null); }
  }
  // 화면 안에 따로 있던 제목(옛 머리·기억 창 머리)을 하늘 머리 하나로 모은다. 화면이 늦게 그려져도 따라간다
  // 화면 기본 머리(탭 이름과 한 줄). 다시 그릴 때마다 여기로 돌아온 뒤 화면이 바꾼다
  function base(o) { heroEl.__base = o; heroEl.__o = null; hero(o); }
  function absorb(main) {
    const intro = main.querySelector(".rb-memintro"), o = intro?.__hero;
    if (o && o !== heroEl.__o) { heroEl.__o = o; hero({ ...heroEl.__base, ...o }); }
    // 신고 #352: 스위치가 든 머리는 css의 :has() 대신 여기서 표시한다(:has()는 화면이 조금만 바뀌어도 전체를 다시 셈하게 했다). 스위치가 나중에 들어오거나 빠져도 맞춘다
    const dup = (el) => { const d = el.querySelector(".sw") ? "sw" : ""; if (el.dataset.dup !== d) el.dataset.dup = d; };
    main.querySelectorAll(".rb-phead[data-dup]").forEach(dup);
    for (const el of main.querySelectorAll(".rb-phead:not([data-seen])")) {
      el.dataset.seen = "1"; const t = el.querySelector(".rb-h2"), s = el.querySelector(".t>.rb-muted");
      if (!t || t.textContent.trim() !== title.textContent.trim() || el.closest(".rb-modal,.rb-detail")) continue;
      dup(el); if (s) { replace(sub, s.textContent); sub.hidden = false; }
      const b = el.querySelector(":scope>.rb-icon-btn"); if (b) { eyebrow.hidden = false; eyebrow.disabled = false; eyebrow.onclick = () => b.click(); if (!eyebrow.textContent) replace(eyebrow, icon("back", 15), "뒤로"); }
    }
  }
  return { side, bar, fold, heroEl, hero, base, paint, absorb };
}
