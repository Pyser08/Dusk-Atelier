// 움직임 기준값 한 곳 (Emil Kowalski 기준). 부품은 여기 값만 쓴다.
// 대부분은 CSS(tokens.css의 dk-press·dk-pop·dk-sheet)로 하고, Motion은 자리 옮김(탭 바탕)처럼 CSS로 못 하는 것만.
// 스프링은 Apple식(duration·bounce). 튀는 정도 0.2 — 직접 누른 것에만.
export const spring = { type: "spring", duration: 0.35, bounce: 0.2 };
export const DUR = { press: 160, popover: 180, dialog: 240, sheet: 400 };
