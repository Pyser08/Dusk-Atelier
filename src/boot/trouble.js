// 켤 코어가 하나도 없을 때(처음 설치해 받는 중, 받지 못함, 받은 것이 켜지지 않음)만 쓰는 안내. 코어가 켜지면 흔적 없이 치운다.
// 리스 메뉴에 Dusk 자리를 잡아 두고, 누르면 까닭과 '다시 받기'를 보여 준다. 코어가 없으니 여기서만 화면을 직접 그린다.
const HOW = "리스 설정의 플러그인에서 Dusk 옆 + 를 한 번만 눌러 주세요.";
/** 상태 → 보여 줄 말 */
export function troubleText({ phase, error = "", version = "" } = {}) {
  if (phase === "downloading") return { t: "Dusk를 받고 있어요", s: "처음 한 번만 받아요. 다 받으면 저절로 켜져요.", b: "받고 있어요", wait: true };
  if (phase === "reinstall") return { t: "Dusk를 새로 설치해 주세요", s: HOW, b: "다시 확인하기" };
  if (phase === "skipped") return { t: "Dusk가 켜지지 않았어요", s: `새 버전${version ? `(v${version})` : ""}에 문제가 있어요. 고친 버전이 나오면 알아서 받아요.`, b: "그래도 다시 켜기" };
  if (phase === "error") return { t: "Dusk를 받지 못했어요", s: "인터넷 연결을 확인하고 다시 받아 주세요. 그냥 두어도 5분마다 다시 받아 봐요.", d: error, b: "다시 받기" };
  return { t: "Dusk가 켜지지 않았어요", s: "다시 받아 보고, 그래도 안 되면 리스를 새로고침해 주세요.", b: "다시 받기" };
}
const CSS = `#dusk-trouble{position:fixed;inset:0;z-index:9;display:grid;place-items:center;padding:24px;background:#0d1220;color:#f3f5fb;font:400 16px/1.55 system-ui,-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;word-break:keep-all;overflow-wrap:anywhere}
#dusk-trouble>div{width:min(100%,360px)}
#dusk-trouble h1{margin:0 0 8px;font-size:24px;line-height:1.3;font-weight:700}
#dusk-trouble p{margin:0;color:#b9c2d8}
#dusk-trouble .d{margin-top:12px;font-size:14px;color:#98a3bd}
#dusk-trouble .k{margin-top:12px;font-size:14px}
#dusk-trouble nav{display:flex;gap:8px;margin-top:24px}
#dusk-trouble button{flex:1;min-height:48px;padding:0 16px;border:0;border-radius:24px;background:#232c44;color:inherit;font:inherit;font-weight:600;line-height:1.2;cursor:pointer;transition:transform .25s cubic-bezier(.3,1.6,.5,1),opacity .15s}
#dusk-trouble button.go{background:#f3f5fb;color:#0d1220}
#dusk-trouble button:active{transform:scale(.96);transition-duration:.08s}
#dusk-trouble button:disabled{opacity:.6;cursor:default}
#dusk-trouble button:focus-visible{outline:2px solid #8fb0ff;outline-offset:2px}
@media (prefers-reduced-motion:reduce){#dusk-trouble button{transition:none}}`;

export function createTrouble(host, { doc = globalThis.document, name = "Dusk Atelier" } = {}) {
  let parts = null, root = null, now = {}, answer = null;
  const el = (tag, text, cls) => { const e = doc.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  const close = () => { root?.remove(); root = null; return Promise.resolve(host.hideContainer?.()).catch(() => {}); };
  function paint(busy = false) {
    if (!root) return;
    const x = troubleText(now); busy ||= !!x.wait;
    const box = el("div"), nav = el("nav"), go = el("button", busy ? "받고 있어요" : x.b, "go"), out = el("button", "닫기");
    go.disabled = busy; go.onclick = () => { paint(true); answer?.("retry"); }; out.onclick = close;
    nav.append(go, out); box.append(el("h1", x.t), el("p", x.s)); if (x.d) box.append(el("p", x.d, "d")); box.append(el("p", "저장된 기억과 설정은 그대로 있어요.", "k"), nav);
    const style = el("style", CSS); box.setAttribute("role", "status"); root.replaceChildren(style, box);
  }
  async function open() { if (!root) { root = el("div"); root.id = "dusk-trouble"; doc.body.append(root); } paint(); await host.showContainer?.("fullscreen"); }
  return {
    /** 안내를 걸어 두고, 사용자가 '다시 받기'를 누르면 "retry"로 끝난다 */
    show(state) {
      now = state; paint();
      parts ??= Promise.all([host.registerSetting?.(name, open, "!", "html"), host.registerButton?.({ name, icon: "!", iconType: "html", location: "hamburger" }, open)].map((p) => Promise.resolve(p).catch(() => null)));
      return new Promise((r) => { answer = r; });
    },
    /** 코어가 켜졌다: 메뉴에서 빼고 화면을 치운다(코어가 자기 메뉴를 단다) */
    async hide() {
      answer = null; const had = root, p = parts; parts = null; if (had) await close();
      for (const x of (await p) ?? []) if (x?.id) await Promise.resolve(host.unregisterUIPart?.(x.id)).catch(() => {});
    }
  };
}
