// 12-21 애드온 화면 머리(새 UI): ctx.ui2.memIntro로 만든 머리를 탭마다 한 번만 만들어 다시 쓴다
//   (화면이 자주 다시 그려져도 머리가 새로 떠오르지 않게). 옛 코어·미리보기 '원래'에서는 null.
export function introOf(ctx, id, o) {
  if (globalThis.__duskOldUI || !ctx.ui2?.memIntro) return null;
  const c = (ctx.state._intro ??= {});
  if (!c[id]) c[id] = ctx.ui2.memIntro(id, o);
  return c[id];
}
