/** @jsxRuntime automatic */
// 빠른 판(12-23 '달'): 즐겨찾기, 빠른 설정, 애드온, 캐시·PDF. 홈에만 있던 것을 머리 버튼으로 어느 화면에서나 연다. 안의 칸은 이전 홈과 같은 것.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { FileText, Package, Pin, SlidersHorizontal } from "lucide-react";
import { Drawer, TabPanel, Tabs, mountKit } from "../../../ui-kit/index.js";
import { kitLook } from "../../ui/theme.js";
import { QuickSettings } from "../screens/home2/QuickSettings.jsx";
import { CacheBox } from "../screens/home2/CacheBox.jsx";
import { AddonBox } from "../screens/home2/AddonBox.jsx";
import { PinnedSettings } from "../settings/PinnedSettings.jsx";
import { getPins } from "../settings/useSettings.jsx";

function Panel({ ctx, act, tab: first, bind, onGone }) {
  const [open, setOpen] = useState(false), [tab, setTab] = useState(first ?? (getPins(ctx).length ? "pin" : "qs"));
  const box = useRef(null), [narrow, setNarrow] = useState(false);
  useLayoutEffect(() => { setNarrow((box.current?.getRootNode().host?.clientWidth ?? 1000) < 640); }, []);
  useEffect(() => { bind.set = (o, t) => { if (t) setTab(t); setOpen(o); }; setOpen(true); }, []);   // eslint-disable-line
  useEffect(() => { if (open) { bind.was = true; return; } if (!bind.was) return; const t = setTimeout(onGone, 320); return () => clearTimeout(t); }, [open]);   // eslint-disable-line
  const tabs = [
    ...(act.settings ? [{ value: "pin", label: "즐겨찾기", icon: <Pin />, node: <PinnedSettings ctx={ctx} actions={act.settings} /> }] : []),
    { value: "qs", label: "빠른 설정", icon: <SlidersHorizontal />, node: <QuickSettings ctx={ctx} q={act.quick} bare /> },
    ...(act.addons ? [{ value: "add", label: "애드온", icon: <Package />, node: <AddonBox ctx={ctx} x={act.addons} /> }] : []),
    ...(act.cache ? [{ value: "cache", label: "캐시·PDF", icon: <FileText />, node: <CacheBox api={act.cache} /> }] : []),
  ];
  return <div ref={box}><Drawer side={narrow ? "bottom" : "right"} open={open} onOpenChange={setOpen} title={tabs.find((t) => t.value === tab)?.label ?? "빠른 설정"}>
    <Tabs value={tab} onValueChange={setTab} className="flex flex-col [&>[role=tablist]]:sticky [&>[role=tablist]]:top-0 [&>[role=tablist]]:z-10"
      items={tabs.map((t) => ({ value: t.value, title: t.label, label: <span className="flex items-center justify-center gap-1.5 [&_svg]:size-[18px]">{t.icon}{tab === t.value ? t.label : <span className="sr-only">{t.label}</span>}</span> }))}>
      {tabs.map((t) => <TabPanel key={t.value} value={t.value}>{t.node}</TabPanel>)}
    </Tabs></Drawer></div>;
}
// open=false면 닫는다. 이미 떠 있으면 칸만 바꾼다
export function quickPanel(ctx, act, open, tab) {
  const now = ctx.state.quickPanel;
  if (now?.host.isConnected) { now.bind.set?.(open, tab); return; }
  if (!open || !ctx.win) return;
  const host = document.createElement("div"), bind = {}; host.className = "rb-mquick";
  host.style.cssText = "position:absolute;inset:0;z-index:70";
  ctx.win.append(host);
  const stop = mountKit(host, <Panel ctx={ctx} act={act()} tab={tab} bind={bind} onGone={() => { stop(); host.remove(); if (ctx.state.quickPanel?.host === host) ctx.state.quickPanel = null; ctx.quickClosed?.(); }} />, { ...kitLook(ctx.prefs?.ui?.theme, ctx.state?.mode), fill: true });
  ctx.state.quickPanel = { host, bind };
}
