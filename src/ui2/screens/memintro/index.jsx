/** @jsxRuntime automatic */
// 기억 창 머리를 옛 화면(빛 DOM) 맨 위에 끼우는 다리. 애드온 화면은 ctx.ui2?.memIntro?.(id, {sub}) ?? pageHead(...)로 부른다(옛 코어면 원래 머리).
import { mountKit } from "../../../../ui-kit/index.js";
import { kitLook } from "../../../ui/theme.js";
import { TABS } from "../../../ui/tabs.js";
import { WHEN } from "../memhub/when.js";
import { isMoon } from "../../../ui/moon/look.js";
import { MemIntro } from "./MemIntro.jsx";

// 접은 상태는 플러그인 설정에 기억한다. 플러그인 화면에서는 브라우저 저장소(localStorage)가 막혀 있어 매번 다시 펼쳐졌다(신고 #320-10)
//   처음엔 PC는 펼친 채, 폰은 접은 채(화면 절반을 덮어 정작 볼 것이 밀려났다, #320-16). 접혀 있어도 '이럴 때 열어요' 한 줄은 보인다
const phone = () => (Number(globalThis.innerWidth) || 1024) <= 760;
const fold = (ctx, id) => ({ open: () => { const v = ctx.prefs?.ui?.introFold?.[id]; return typeof v === "boolean" ? !v : !phone(); },
  save: (open) => ctx.prefs?.noteUi?.({ introFold: { ...(ctx.prefs.ui?.introFold ?? {}), [id]: !open } }) });

export function memIntro(ctx, id, { sub, label, when, help, back } = {}) {
  const t = TABS.find((x) => x.id === id);
  const host = document.createElement("div");
  host.className = "rb-memintro"; host.dataset.intro = id;
  host.style.cssText = "display:block;min-width:0";
  // '달': 제목·뒤로는 하늘 머리로 올리고, 여기에는 접힌 '이 화면 설명'만 남긴다
  const moon = isMoon(ctx.prefs?.ui?.theme);
  if (moon) { host.dataset.moon = ""; host.__hero = { title: label ?? t?.label ?? id, sub: sub || (when ?? WHEN[id]) || t?.desc || "", ...(back ? { back } : {}) }; }
  mountKit(host, <MemIntro d={{ id, label: label ?? t?.label ?? id, sub, when: when ?? WHEN[id], help: help ?? t?.help ?? [], back, moon, fold: fold(ctx, id) }} />, kitLook(ctx.prefs?.ui?.theme, ctx.state?.mode));
  return host;
}
