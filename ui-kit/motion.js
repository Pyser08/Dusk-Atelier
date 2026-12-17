// 움직임 기준값 한 곳. 부품은 여기 값만 쓴다(찰진 느낌: 살짝 튀고 빨리 멈춤).
export const spring = { type: "spring", stiffness: 520, damping: 30, mass: 0.8 };
export const springSoft = { type: "spring", stiffness: 300, damping: 28 };
export const press = { whileTap: { scale: 0.96 }, transition: spring };
export const popIn = { initial: { opacity: 0, scale: 0.94, y: 6 }, animate: { opacity: 1, scale: 1, y: 0 }, exit: { opacity: 0, scale: 0.97, y: 4 }, transition: spring };
export const rise = (i = 0) => ({ initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, transition: { ...springSoft, delay: i * 0.03 } });
