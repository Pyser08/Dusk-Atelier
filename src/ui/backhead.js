// 뒤로 가기(2.5.7): 새 화면의 BackLink와 같은 모양 — 왼쪽 위 '‹ 돌아갈 화면', 그 아래 큰 제목
// kit.js에 넣지 않는다: 애드온은 kit.js의 이름이 하나라도 늘면 새 본체를 요구하게 되어, 바뀐 게 없는 애드온까지 업데이트해야 한다
import { h } from './dom.js';
import { icon } from './icons.js';
export function backHead(label, title, onBack) {
  return h("div", { class: "rb-backhead" },
    h("button", { type: "button", class: "rb-backlink", "aria-label": `${label}${/[가-힣]$/.test(label) && (label.charCodeAt(label.length - 1) - 0xac00) % 28 % 8 ? "으" : ""}로 돌아가기`, onClick: onBack }, icon("back", 20), label),
    h("h2", { class: "rb-h2" }, title));
}
