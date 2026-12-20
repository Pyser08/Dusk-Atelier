// 2.4.0 장기기억 설정 칸: 흩어진 설정 줄을 9개 묶음 상자로 다시 놓는다(HandOff/NEWUI-2.4.0.md 7).
// 줄 자체(저장·스위치)는 mhome.js settingsCards가 그대로 만들고, 여기서는 제목·id로 골라 옮기기만 한다.
import { h } from "../../dom.js";

// [id, 아이콘, 제목, 쉬운 설명]
export const SET_GROUPS = [
  ["rec", "📝", "기록", "무엇을 어떻게 적을지 (자동 기록)"],
  ["goal", "🎯", "목표·전개", "세계·목표·묘사 지침"],
  ["mem", "🧠", "기억할 것", "사람다움·상태·옷차림·종족"],
  ["view", "👀", "보이는 것", "상태창·화면 표시"],
  ["rel", "💞", "관계·감정", "감정 식음·연애 범위·게이지"],
  ["adult", "🔞", "성인", "NSFW·성인 항목"],
  ["cost", "💸", "비용·속도", "넣는 양·옛 대화 빼기·캐시"],
  ["find", "🔎", "찾기·임베딩", "의미 검색·재정렬"],
  ["store", "🗄️", "저장·관리", "저장소·고급 세부 설정"],
];

// 줄 → 묶음. id가 있으면 id로, 없으면 제목 앞부분으로 고른다. 못 찾으면 '기록'.
const BY_ID = {
  "rb-mem-go-pot": "rec", "rb-mem-writer-row": "rec", "rb-mem-bfspeed": "rec", "rb-mem-wbudget": "cost", "rb-mem-cycle-row": "adult",
  "rb-mem-tokens": "cost", "rb-mem-trimkeep": "cost", "rb-mem-trimcold": "cost",
  "rb-mem-jev-row": "find", "rb-mem-go-erosync": "adult", "rb-mem-contra": "rel",
};
const BY_TITLE = [
  ["기록은 한국어로", "rec"], ["지난 대화 분석", "rec"], ["분기한 채팅", "rec"], ["자동 기록", "rec"],
  ["세계 탭", "goal"], ["이야기 뒤에서", "goal"], ["뒷이야기를", "goal"], ["목표", "goal"], ["주사위", "goal"], ["이야기 모순", "goal"], ["좌절과 전환점", "goal"], ["화면 밖 계획", "goal"], ["사건의 여파", "goal"], ["인물의 하루", "goal"], ["우연한 일", "goal"], ["이번 판의 결", "goal"], ["사람다움 더하기", "mem"], ["묘사 지침", "goal"], ["버릇 교정", "goal"], ["기억·인물 위키 프롬프트", "goal"],
  ["사람다운 기억", "mem"], ["거짓말·오해", "mem"], ["섞인 마음", "mem"], ["나 위키 문서", "mem"], ["바꾼 페르소나", "mem"], ["상태이상", "mem"], ["옷차림", "mem"], ["종족", "mem"],
  ["캐릭터 상태창", "view"], ["장면 상태창", "view"],
  ["감정이 시간이", "rel"], ["연애 범위", "rel"], ["게이지 배수", "rel"],
  ["처음 등장 때 성인", "adult"], ["월경·임신", "adult"], ["성적 취향", "adult"], ["성욕이 가득", "adult"], ["NSFW", "adult"],
  ["캐시·비용", "cost"], ["기억 넣기 토큰", "cost"], ["옛 대화 30%", "cost"], ["대화 기록 한도", "cost"], ["자른 자리에", "cost"], ["Gemini", "cost"],
  ["임베딩", "find"], ["Jev", "find"],
];
export function groupOf(id, title) {
  if (id && BY_ID[id]) return BY_ID[id];
  const t = String(title ?? "").trim();
  return BY_TITLE.find(([p]) => t.startsWith(p))?.[1] ?? "rec";
}

const titleOf = (el) => (el.querySelector(".t")?.firstChild?.textContent ?? el.querySelector(".t")?.textContent ?? el.textContent ?? "").trim();

// rows: 옮길 줄(설정 줄·카드) 목록, legend: AI 비용 범례, adv: 고급 묶음
export function settingsGroups(rows, { legend = null, adv = null } = {}) {
  const box = Object.fromEntries(SET_GROUPS.map(([id]) => [id, []]));
  for (const el of rows.filter(Boolean)) box[groupOf(el.id, titleOf(el))].push(el);
  if (adv) box.store.push(adv);
  const boxes = SET_GROUPS.filter(([id]) => box[id].length).map(([id, ic, title, sub]) =>
    h("section", { class: "rb-card bordered rb-scard rb-sg-box", id: `rb-sg-${id}`, "data-sg": id },
      h("header", { class: "rb-sg-head" }, h("span", { class: "i", "aria-hidden": "true" }, ic), h("div", null, h("h4", null, title), h("p", null, sub))),
      ...box[id]));
  const jump = h("nav", { class: "rb-sg-jump", "aria-label": "설정 묶음 바로가기" }, boxes.map((b) => {
    const g = SET_GROUPS.find(([id]) => id === b.dataset.sg);
    return h("button", { type: "button", class: "rb-chip", onClick: () => b.scrollIntoView({ behavior: "smooth", block: "start" }) }, `${g[1]} ${g[2]}`);
  }));
  // .rb-mem-options는 예전 e2e·도움말이 찾는 자리라 감싸는 상자에 남긴다
  return h("div", { class: "rb-mem-options rb-sg" }, jump, legend, h("div", { class: "rb-sg-grid" }, ...boxes));
}
