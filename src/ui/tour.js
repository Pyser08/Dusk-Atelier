// 처음 둘러보기: 다시 설치한 사람에게만 자동으로 뜬다. 탭을 하나씩 설명하며 해당 버튼을 강조하고,
// 설명 창은 그 버튼 반대쪽으로 비켜 있다. 건너뛰기 가능, 설정·홈에서 다시 볼 수 있다.
import { h, replace } from './dom.js';
import { icon } from './icons.js';
import { btn } from './kit.js';
import { TABS } from './tabs.js';

export var TOUR = [
  { icon: "home", title: "환영해요!", text: "Dusk Atelier는 봇과 모듈을 가져오고, 정리하고, 이어 쓰게 도와줘요. 버튼을 하나씩 짚어 드릴게요." },
  { icon: "upload", title: "가져오기는 끌어 놓기로", text: "봇·모듈 파일을 창 아무 곳에나 끌어 놓으면 바로 가져와요. 같은 봇이면 알아서 합쳐 줘요.", target: ["#rb-home-import", ".rb-home-import"] },
  { icon: "brain", title: "기억", text: "스위치만 켜면 AI 응답마다 인물의 상태와 있었던 일이 기록돼요. 지난 대화도 한 번에 분석할 수 있어요.", tab: "memory" },
  { icon: "character", title: "캐릭터 (더보기)", text: "캐릭터를 폴더로 정리하고, 에셋과 로어북을 다듬어요.", tab: "characters" },
  { icon: "module", title: "모듈 (더보기)", text: "모듈을 켜고 끄고 순서를 바꿔요. 줄의 ‘연결’ 버튼으로 페르소나·캐릭터·지금 채팅에 이어요.", tab: "modules" },
  { icon: "sliders", title: "코코아 (더보기)", text: "코코아 스킬로 AI 응답의 방향을 잡아요. 켜기만 하면 되고, ‘AI로 스킬 만들기’로 대화하며 만들 수도 있어요.", tab: "cocoa" },
  { icon: "sparkle", title: "기억 카드 (더보기)", text: "마음에 드는 인물은 카드로 만들어 새 봇으로 이어 갈 수 있어요.", tab: "cards" },
  { icon: "tools", title: "도구 · 플러그인 (더보기)", text: "프리셋·페르소나 빌더·로어북 로그·백업은 도구에, 설치된 플러그인의 새 버전 확인은 플러그인에 있어요.", tab: "tools" },
  { icon: "palette", title: "꾸미기 (작업실 → 도구)", text: "밝기·포인트 색·글자 크기를 누르면 바로 바뀌어요.", tab: "look" },
  { icon: "sliders", title: "설정 (더보기)", text: "화면 모드를 ‘간단’과 ‘고급’ 중에서 골라요. 세부 설정과 개발자 모드는 고급에서 볼 수 있어요. 이 둘러보기도 여기서 다시 봐요.", tab: "settings" },
  { icon: "help", title: "막히면 ? 버튼", text: "화면 위쪽의 ? 버튼을 누르면 지금 화면을 이렇게 하나씩 짚어 드려요. 이제 시작해 볼까요?", target: ["#rb-help-btn"] }
];

// 애드온 탭(tabs.js addon:)인데 그 애드온이 없으면 둘러보기에서 뺀다(2.0.0)
export function visibleTour(ctx, steps = TOUR) {
  return steps.filter((s) => { if (!s.tab) return true; const t = TABS.find((x) => x.id === s.tab); return !t?.addon || !!ctx?.ext?.get?.("svc", t.addon); });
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
  let i = 0, hl = null;
  await new Promise((resolve) => {
    const card = h("div", { class: "rb-tour-card", role: "dialog", "aria-label": label });
    const clear = () => {
      hl?.classList.remove("rb-tour-hl");
      hl = null;
    };
    const finish = () => {
      clear();
      card.remove();
      doc.removeEventListener("keydown", onKey, true);
      win.removeEventListener("resize", place);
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
      if (!hl) return card.classList.add("center");
      const r = hl.getBoundingClientRect();
      const narrow = wr.width < 640;
      const cx = (r.left + r.right) / 2 - wr.left, cy = (r.top + r.bottom) / 2 - wr.top;
      if (narrow) {
        card.style.left = "12px";
        card.style.right = "12px";
        if (cy > wr.height / 2) card.style.top = "12px";
        else card.style.bottom = "12px";
        return;
      }
      if (cx > wr.width / 2) card.style.left = "24px";
      else card.style.right = "24px";
      if (cy > wr.height / 2) card.style.top = "24px";
      else card.style.bottom = "24px";
    };
    const paint = () => {
      const s = TOUR[i], last = i === TOUR.length - 1;
      clear();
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
      card.querySelector("button.primary")?.focus();
    };
    doc.addEventListener("keydown", onKey, true);
    win.addEventListener("resize", place);
    win.appendChild(card);
    paint();
  });
}

export async function openTour(ctx) {
  await runTour(ctx, visibleTour(ctx), { label: "처음 둘러보기" });
  // 끝까지 봤든 건너뛰었든 한 번 보여 줬으면 다시 자동으로 띄우지 않는다.
  ctx.prefs.saveUi({ tourDone: true, tourVer: TOUR_VER }).catch(() => {});
}

// 둘러보기를 새로 짠 버전(1.7.0)이면 TOUR_VER를 올려 두었다: 이전 버전에서 업데이트한 사람도 한 번은 자동으로 본다.
export var TOUR_VER = 3;
export async function maybeShowTour(ctx) {
  if (ctx.prefs.ui?.tourDone && (ctx.prefs.ui?.tourVer ?? 0) >= TOUR_VER) return;
  await openTour(ctx);
}
