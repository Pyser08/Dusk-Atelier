/** @jsxRuntime automatic */
// 기억 창 머리를 옛 화면(빛 DOM) 맨 위에 끼우는 다리. 애드온 화면은 ctx.ui2?.memIntro?.(id, {sub}) ?? pageHead(...)로 부른다(옛 코어면 원래 머리).
import { mountKit } from "../../../../ui-kit/index.js";
import { kitLook } from "../../../ui/theme.js";
import { TABS } from "../../../ui/tabs.js";
import { WHEN } from "../memhub/when.js";
import { MemIntro } from "./MemIntro.jsx";

export function memIntro(ctx, id, { sub, label, when, help, back } = {}) {
  const t = TABS.find((x) => x.id === id);
  const host = document.createElement("div");
  host.className = "rb-memintro"; host.dataset.intro = id;
  host.style.cssText = "display:block;min-width:0";
  mountKit(host, <MemIntro d={{ id, label: label ?? t?.label ?? id, sub, when: when ?? WHEN[id], help: help ?? t?.help ?? [], back }} />, kitLook(ctx.prefs?.ui?.theme, ctx.state?.mode));
  return host;
}
