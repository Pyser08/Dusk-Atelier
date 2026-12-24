// 리스 플러그인 화면(getRootDocument) 흉내. 실제 리스가 막는 것을 똑같이 막는다: 없는 기능을 해 주면 시험은 통과하고 실기기에서만 깨진다(12-24 떠 있는 달).
//   안쪽 글 넣기(setInnerHTML)는 x-* 표시·on*·맨 앞 <style>을 지우고 class 앞에 x-risu-를 붙인다. setAttribute는 x-만. change·input·touch* 듣기는 오류. removeAttribute·getValue·closest는 없다.
const EVENTS = /^(click|dblclick|contextmenu|mouse\w+|pointer\w+|scroll|key(down|up|press))$/;
export function cleanHtml(html) {
  const b = new DOMParser().parseFromString(`<body>${html}`, "text/html").body; while (b.firstElementChild?.tagName === "STYLE" && b.firstChild === b.firstElementChild) b.firstElementChild.remove();
  for (const e of [...b.querySelectorAll("*")]) { if (/^(SCRIPT|IFRAME|OBJECT|LINK|META)$/.test(e.tagName)) { e.remove(); continue; } for (const a of [...e.attributes]) { if (/^(x-|on)/i.test(a.name)) e.removeAttribute(a.name); else if (a.name === "class") e.setAttribute("class", a.value.split(" ").filter(Boolean).map((c) => (c.startsWith("x-risu-") ? c : `x-risu-${c}`)).join(" ")); } }
  return b.innerHTML;
}
const live = new Map(); let n = 0;
class El {
  #e; constructor(e) { this.#e = e; }
  static raw = (x) => x.#e;
  async setInnerHTML(v) { this.#e.innerHTML = cleanHtml(v); } async setInnerText(v) { this.#e.innerText = v; } async setTextContent(v) { this.#e.textContent = v; }
  async setAttribute(k, v) { if (!k.startsWith("x-")) throw new Error(`Can only set attributes starting with "x-": ${k}`); this.#e.setAttribute(k, v); }
  async setStyleAttribute(v) { this.#e.setAttribute("style", v); } async setStyle(k, v) { this.#e.style[k] = v; } async setClassName(v) { this.#e.className = v; }
  async appendChild(c) { this.#e.appendChild(c.#e); } async remove() { this.#e.remove(); } async getParent() { const p = this.#e.parentElement; return p ? new El(p) : null; }
  async querySelector(s) { const x = this.#e.querySelector(s); return x instanceof HTMLElement ? new El(x) : null; } async querySelectorAll(s) { return [...this.#e.querySelectorAll(s)].filter((x) => x instanceof HTMLElement).map((x) => new El(x)); }
  async getBoundingClientRect() { return this.#e.getBoundingClientRect(); }
  async addEventListener(t, fn) { if (!EVENTS.test(t)) throw new Error(`Event listener of type '${t}' is not allowed`); const id = `l${++n}`, h = async (ev) => { if ((await fn({ type: ev.type, clientX: ev.clientX, clientY: ev.clientY, key: ev.key })) instanceof El) throw new Error("화면 요소를 돌려주면 리스가 넘기지 못한다"); }; this.#e.addEventListener(t, h); live.set(id, [t, h]); return id; }
  async removeEventListener(t, id) { const x = live.get(id); if (x) { this.#e.removeEventListener(x[0], x[1]); live.delete(id); } }
}
class Doc extends El { async createElement(t) { return new El(document.createElement(t)); } }
export const strictDoc = () => new Doc(document);
export const listeners = () => live.size;
