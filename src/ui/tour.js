// 처음 둘러보기: 다시 설치한 사람에게만 자동으로 뜬다. 탭을 하나씩 설명하며 해당 버튼을 강조하고,
// 설명 창은 그 버튼 반대쪽으로 비켜 있다. 건너뛰기 가능, 설정·홈에서 다시 볼 수 있다.
import { h, replace } from './dom.js';
import { icon } from './icons.js';
import { btn } from './kit.js';
import { TABS } from './tabs.js';

export var TOUR = [
  { icon: "home", title: "환영해요!", text: "Dusk Atelier는 봇·모듈을 정리하고, 인물을 기억해 이야기를 이어 가게 도와줘요. 메뉴를 차례로 짚어 드릴게요." },
  { icon: "home", title: "홈", text: "지금 열린 채팅의 상태와 바로가기가 모여 있어요. 봇·모듈 파일은 창 아무 곳에나 끌어 놓으면 바로 가져와요.", target: ['.rb-crail-btn[data-key="home"]'] },
  // 오른쪽 사이드바(빠른 판): 먼저 여는 손잡이를 짚고, 다음 장에서 직접 열어 보여 준다(panel). 새 홈이 떠 있을 때만(ctx.homePanel)
  { icon: "sliders", title: "오른쪽 사이드바", home: true, text: "홈 오른쪽 가장자리의 이 손잡이를 누르거나 끌면 사이드바(빠른 판)가 나와요. 위쪽 ‘빠른 판’ 단추로도 열려요. 다음을 누르면 열어서 보여 드릴게요.",
    narrow: { title: "빠른 판", text: "홈 아래의 이 손잡이를 누르거나 위로 끌면 빠른 판이 올라와요. PC에서는 오른쪽 사이드바로 나와요. 다음을 누르면 열어서 보여 드릴게요." }, target: ["#rb-home-pull", "#rb-home-panel"] },
  { icon: "sliders", title: "사이드바에 있는 것", home: true, panel: true, text: "위쪽 아이콘으로 칸을 바꿔요.\n· 즐겨찾기 — 설정에서 📌로 꽂아 둔 것\n· 빠른 설정 — 자주 켜고 끄는 것\n· 애드온 — 기능 받기·업데이트\n· 캐시·PDF — 비용 아끼기",
    narrow: { title: "빠른 판에 있는 것" }, target: ['.dk-drawer[data-side]'] },
  { icon: "brain", title: "기억", text: "장기 기억·인물 관계도·코코아·기억 카드가 여기 있어요. 장기 기억은 스위치만 켜면 AI 응답마다 인물의 상태와 있었던 일을 기록해요.", target: ['.rb-crail-btn[data-key="section:memory"]'] },
  { icon: "character", title: "관리", text: "캐릭터·모듈·플러그인을 정리해요. 모듈을 켜고 끄고 순서를 바꾸는 것도 여기서 해요.", target: ['.rb-crail-btn[data-key="section:manage"]'] },
  { icon: "tools", title: "작업실", text: "AI로 봇·페르소나 만들기, 플러그인 꾸미기, 프리셋·백업 같은 도구가 모여 있어요.", target: ['.rb-crail-btn[data-key="section:work"]'] },
  { icon: "search", title: "찾기", text: "하고 싶은 일이나 설정 이름을 적으면(예: 위키, 테마, 캐시) 그 화면·설정으로 바로 데려다줘요. 키보드에서는 / 를 눌러도 돼요.", target: ['.rb-crail-btn[data-key="find"]'] },
  { icon: "sliders", title: "설정", text: "설정을 한 화면에 모았어요(폰은 작업실 안에 있어요). 줄마다 📌를 누르면 홈 ‘즐겨찾기’에 꽂혀서 홈에서 바로 바꿀 수 있어요. 이 둘러보기도 설정에서 다시 봐요.", target: ['.rb-crail-btn[data-key="settings"]', '.rb-crail-btn[data-key="section:work"]'] },
  { icon: "help", title: "막히면 ? 버튼", text: "홈 말고 다른 화면에서는 오른쪽 위에 ? 버튼이 있어요. 누르면 지금 화면을 이렇게 하나씩 짚어 드려요. 이제 시작해 볼까요?", target: ["#rb-help-btn"] }
];

// 애드온 탭(tabs.js addon:)인데 그 애드온이 없으면 둘러보기에서 뺀다(2.0.0)
export function visibleTour(ctx, steps = TOUR) {
  return steps.filter((s) => { if (s.home && !ctx?.homePanel) return false; if (!s.tab) return true; const t = TABS.find((x) => x.id === s.tab); return !t?.addon || !!ctx?.ext?.get?.("svc", t.addon); });
}
var shown = (el) => !!el && el.getClientRects().length > 0 && el.getBoundingClientRect().width > 0;

// 이 단계에서 강조할 버튼 찾기: 지금 보이는 메뉴(왼쪽·위쪽·아래 탭) → 홈 카드 → 더보기 순
// 새 화면(React, Shadow DOM) 안까지 찾는다(12-20 새 홈이 홈이 됨 — 바로가기·꾸미기 버튼이 그림자 안에 있다)
function qsa(win, q) {
  const out = [...win.querySelectorAll(q)];
  for (const host of win.querySelectorAll("[data-dusk-kit]")) { try { out.push(...(host.shadowRoot?.querySelectorAll(q) ?? [])); } catch { /* 잘못된 선택자 */ } }
  return out;
}
export function findTarget(win, s) {
  if (s.el && shown(s.el)) return s.el;   // 호출한 쪽이 직접 넘긴 요소(예: ? 버튼이 있는 카드)
  const cands = [];
  if (s.tab) cands.push(...qsa(win, `[data-tab="${s.tab}"]`), ...qsa(win, `#rb-home-${s.tab}`), ...(win.querySelector("#rb-more") ? [win.querySelector("#rb-more")] : []));
  for (const q of s.target ?? []) cands.push(...qsa(win, q));
  return cands.find(shown) ?? null;
}

// 처음 둘러보기와 화면별 둘러보기가 같이 쓰는 하이라이트 안내. steps: [{icon,title,text,target:[css],tab,el,action:{label,onClick}}]
// 목표(target/tab/el)가 없거나 안 보이면 설명 창이 가운데에 뜬다(skipMissing이면 그 단계를 건너뜀).
// opts: { label, doneLabel, skipMissing }  skipMissing: 목표가 지금 없으면 건너뜀(첫 단계는 항상 둠). 아니면 가운데에 띄움.
export async function runTour(ctx, steps, opts = {}) {
  const win = ctx.win, doc = win.ownerDocument, label = opts.label ?? "둘러보기";
  const TOUR = opts.skipMissing ? steps.filter((s, k) => k === 0 || !(s.target || s.tab || s.el) || findTarget(win, s)) : steps;
  if (!TOUR.length) return;
  let i = 0, hl = null, tick = 0;
  await new Promise((resolve) => {
    const card = h("div", { class: "rb-tour-card", role: "dialog", "aria-label": label });
    // 강조 테두리는 버튼에 클래스를 붙이지 않고 창 위에 따로 그린다(2.5.0): 새 화면(React)은 그림자 뿌리 안이라 바깥 CSS가 안 닿는다
    const ring = h("div", { class: "rb-tour-ring", "aria-hidden": "true", hidden: true });
    const clear = () => {
      hl?.classList.remove("rb-tour-hl");   // 표시만(모양은 rb-tour-ring이 그림)
      hl = null;
      ring.hidden = true;
    };
    const fit = () => {
      if (!hl || !shown(hl)) { ring.hidden = true; return; }
      const wr = win.getBoundingClientRect(), r = hl.getBoundingClientRect();
      Object.assign(ring.style, { left: `${r.left - wr.left - 4}px`, top: `${r.top - wr.top - 4}px`, width: `${r.width + 8}px`, height: `${r.height + 8}px` });
      ring.hidden = false;
    };
    // 직접 열어 보여 주는 장(panel): 들어갈 때 열고 떠날 때 닫는다. 판은 움직이며 나오므로 자리를 잡을 때까지 잠깐 따라간다
    const panel = (s) => { if (!ctx.homePanel) return; const want = !!s?.panel; if (want !== opened) { opened = want; ctx.homePanel(want); } };
    let opened = false;
    const follow = (s, left = 14) => {
      clearTimeout(tick);
      tick = setTimeout(() => {
        const el = findTarget(win, s);
        if (el && el !== hl) { hl?.classList.remove("rb-tour-hl"); hl = el; el.classList.add("rb-tour-hl"); }
        place();
        if (left > 0) follow(s, left - 1); else card.querySelector("button.primary")?.focus({ preventScroll: true });
      }, 60);
    };
    const finish = () => {
      clearTimeout(tick);
      panel(null);
      clear();
      card.remove();
      ring.remove();
      doc.removeEventListener("keydown", onKey, true);
      win.removeEventListener("resize", place);
      doc.defaultView?.removeEventListener("resize", place);
      doc.removeEventListener("scroll", fit, true);
      resolve();
    };
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        finish();
      }
    };
    // 강조한 버튼과 겹치지 않게, 버튼이 있는 쪽의 반대편 아래(또는 위)로 비킨다
    const place = () => {
      const wr = win.getBoundingClientRect();
      card.style.left = card.style.right = card.style.top = card.style.bottom = "";
      card.classList.remove("center");
      fit();
      if (!hl) return card.classList.add("center");
      const r = hl.getBoundingClientRect();
      const narrow = wr.width < 640;
      const cx = (r.left + r.right) / 2 - wr.left, cy = (r.top + r.bottom) / 2 - wr.top;
      if (narrow) {
        card.style.left = "12px";
        card.style.right = "12px";
        if (cy > wr.height / 2 && !opened) card.style.top = "12px";   // 판을 연 장은 판 위쪽 아이콘이 보이게 아래에 둔다
        else card.style.bottom = "12px";
        return;
      }
      if (cx > wr.width / 2) card.style.left = "24px";
      else card.style.right = "24px";
      if (cy > wr.height / 2) card.style.top = "24px";
      else card.style.bottom = "24px";
    };
    const paint = () => {
      const raw = TOUR[i], s = raw.narrow && win.getBoundingClientRect().width < 640 ? { ...raw, ...raw.narrow } : raw, last = i === TOUR.length - 1;
      clear();
      clearTimeout(tick);
      const wasOpen = opened;
      panel(s);
      hl = findTarget(win, s);
      if (hl) {
        hl.classList.add("rb-tour-hl");
        hl.scrollIntoView?.({ block: "nearest", inline: "nearest" });
      }
      replace(
        card,
        h("div", { class: "head" }, h("span", { class: "ico", "aria-hidden": "true" }, icon(s.icon, 22)), h("h2", null, s.title)),
        h("p", { style: "white-space:pre-line" }, s.text),
        h("div", { class: "dots", "aria-label": `${i + 1} / ${TOUR.length}` }, ...TOUR.map((_, k) => h("i", { class: k === i ? "on" : "" }))),
        h(
          "div",
          { class: "acts" },
          last ? h("span") : btn("건너뛰기", { kind: "ghost", onClick: finish }),
          h("div", { class: "r" }, i > 0 ? btn("이전", { onClick: () => { i--; paint(); } }) : null,
            s.action ? btn(s.action.label, { onClick: () => { finish(); Promise.resolve(s.action.onClick?.()).catch(() => {}); } }) : null,
            btn(last ? (opts.doneLabel ?? "시작하기") : "다음", { kind: "primary", onClick: () => (last ? finish() : (i++, paint())) }))
        )
      );
      place();
      (win.ownerDocument.defaultView?.requestAnimationFrame ?? setTimeout)(() => place());   // 스크롤이 끝난 자리로 다시 맞춤
      card.querySelector("button.primary")?.focus();
      if (s.panel || wasOpen) follow(s);
    };
    doc.addEventListener("keydown", onKey, true);
    win.addEventListener("resize", place);
    doc.defaultView?.addEventListener("resize", place);
    doc.addEventListener("scroll", fit, true);   // 안쪽 칸이 스크롤되면 테두리도 따라간다
    win.append(ring, card);
    paint();
  });
}

export async function openTour(ctx) {
  // 홈의 단추(오른쪽 사이드바)도 짚으므로 다른 화면(설정 등)에서 열었으면 홈으로 먼저 간다
  if (ctx.go && ctx.state && ctx.state.tab !== "home") ctx.go("home");
  for (let k = 0; k < 25 && !(ctx.homePanel && findTarget(ctx.win, { target: ["#rb-home-pull"] })); k++) await new Promise((r) => setTimeout(r, 60));
  await runTour(ctx, visibleTour(ctx), { label: "처음 둘러보기" });
  // 끝까지 봤든 건너뛰었든 한 번 보여 줬으면 다시 자동으로 띄우지 않는다.
  ctx.prefs.saveUi({ tourDone: true, tourVer: TOUR_VER }).catch(() => {});
}

// 둘러보기를 새로 짠 버전(1.7.0)이면 TOUR_VER를 올려 두었다: 이전 버전에서 업데이트한 사람도 한 번은 자동으로 본다.
export var TOUR_VER = 4;   // 2.5.0: 새 메뉴(왼쪽 아이콘 줄·폰 아래 탭) 순서로 다시 짬 — 이미 본 사람도 한 번 더 본다
export async function maybeShowTour(ctx) {
  if (ctx.prefs.ui?.tourDone && (ctx.prefs.ui?.tourVer ?? 0) >= TOUR_VER) return;
  await openTour(ctx);
}
