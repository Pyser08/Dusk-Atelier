/* ═══ 누를 수 있다는 티: 모양은 tap.css, 여기는 글자와 한 번뿐인 빛 ═══
   규칙 셋 — 줄·카드는 옅은 꺾쇠, 그 자리에서 고치는 값은 점선 밑줄, 움직일 수 있는 막대는 달 손잡이 */
{ let seen = 0; const io = "IntersectionObserver" in window && new IntersectionObserver((L) => L.forEach((e) => { if (!e.isIntersecting) return; io.disconnect(); if (seen++) return; const m = e.target; m.classList.add("mcglow"); setTimeout(() => m.classList.remove("mcglow"), 1700); }), { threshold: .6 });
  const o0 = () => { const m = $(".mc", pan); if (m && io && !seen && !calm.matches) io.observe(m); }; new MutationObserver(() => { if (!seen && pan.classList.contains("qp")) o0(); }).observe(pan, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] }); }
