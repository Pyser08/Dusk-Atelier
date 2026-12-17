/** @jsxRuntime automatic */
import { useState } from "react";
import { mountKit } from "../../../../ui-kit/index.js";
import { KitView } from "./KitView.jsx";

function Root({ initial }) {
  const [theme, setTheme] = useState(initial);
  // 밝기 바꾸기는 Shell의 data-theme까지 다시 그려야 해서 다시 띄운다
  return <KitView theme={theme} onTheme={() => { const t = theme === "dark" ? "light" : "dark"; setTheme(t); window.__duskKitRemount?.(t); }} />;
}

// 옛 화면 틀(app.js) 안에 새 화면을 띄우는 다리. ctx.main에 host 하나를 넣고 그 안 Shadow DOM에 그린다.
export function renderKitView(ctx) {
  const host = document.createElement("div");
  host.style.cssText = "display:block;min-height:100%;border-radius:14px;overflow:hidden";
  ctx.main.replaceChildren(host);
  let stop;
  const go = (theme) => { stop?.(); stop = mountKit(host, <Root initial={theme} />, { theme }); };
  window.__duskKitRemount = go;
  go("dark");
}
