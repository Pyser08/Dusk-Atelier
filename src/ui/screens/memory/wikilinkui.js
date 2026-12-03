// 2.4.0 위키 연결 상자: 인물·장소·물건·세력·목표·소문이 서로를 가리키는 칩(engine/wikilinks.js). 누르면 그 항목으로 옮겨 간다.
// 인물 위키·세계 문서·관계도가 같이 쓴다. 화면 전용이라 요청(캐시)에는 영향 없음.
import { h } from "../../dom.js";
import { buildLinkIndex, LINK_KINDS } from "../../../engine/wikilinks.js";
import { mem } from "./common.js";

const IC = { person: "👤", place: "📍", item: "🎁", faction: "🛡️" };
const cache = new WeakMap();
export function linkIndexOf(folder) {
  if (!folder || typeof folder !== "object") return buildLinkIndex({});
  let x = cache.get(folder); if (!x) { x = buildLinkIndex(folder); cache.set(folder, x); }
  return x;
}

// 기록 보기(상세) 화면 안에서 항목으로 옮기기. 다른 화면에서는 ctx.go("memory") 뒤 상세로.
export function goLink(ctx, { kind, key, name }, { redraw, cur } = {}) {
  const m = mem(ctx);
  if (cur) { m.botId = cur.chaId; m.chatIndex = cur.ti; }
  if (kind === "person") { m.tab = "people"; m.personKey = key ?? String(name).toLowerCase().replace(/\s+/g, ""); }
  else { m.tab = "world"; m.worldSec = "docs"; m.worldFocus = `${kind}:${key}`; }
  m.page = "detail";
  if (redraw) redraw(); else ctx.go("memory");
}

const chip = (r, onGo) => h("button", { type: "button", class: `rb-lk-chip k-${r.kind}`, title: `${LINK_KINDS[r.kind]} · ${r.why.join(" · ")}`, onClick: () => onGo(r) },
  h("span", { class: "i", "aria-hidden": "true" }, IC[r.kind] ?? "🔗"), h("b", null, r.name), h("small", null, r.why[0]));

// kind·name 항목의 연결 상자. 연결이 하나도 없으면 null.
export function linkBox(folder, kind, name, onGo, { title = "🔗 연결된 항목", max = 24 } = {}) {
  const r = linkIndexOf(folder).of(kind, name);
  if (!r) return null;
  const goalsLine = [...r.goals.map((g) => `🎯 ${g.goal}${g.status === "done" ? " (이룸)" : g.status === "dropped" ? " (접음)" : ` · ${g.prog ?? 0}%`}`), ...r.aboutGoals.map((g) => `🎯 ${g.who}: ${g.goal}`)];
  const rum = r.rumors.map((x) => `💬 ${x.from} → ${x.to}: ${x.info}`);
  if (!r.related.length && !goalsLine.length && !rum.length) return null;
  const groups = Object.keys(LINK_KINDS).map((k) => [k, r.related.filter((x) => x.kind === k).slice(0, max)]).filter(([, l]) => l.length);
  return h("section", { class: "rb-card bordered rb-lk", "data-link": `${r.ent.kind}:${r.ent.key}` },
    h("h4", { class: "rb-lk-h" }, title, h("small", null, ` ${r.related.length}개`)),
    ...groups.map(([k, l]) => h("div", { class: "rb-lk-row" }, h("span", { class: "rb-lk-k" }, LINK_KINDS[k]), h("div", { class: "rb-lk-chips" }, l.map((x) => chip(x, onGo))))),
    goalsLine.length ? h("ul", { class: "rb-lk-list" }, goalsLine.slice(0, 6).map((t) => h("li", null, t))) : null,
    rum.length ? h("ul", { class: "rb-lk-list" }, rum.slice(-4).map((t) => h("li", null, t))) : null);
}

export const LINK_CSS = `
.rb-lk{padding:12px 14px;margin-top:12px;display:flex;flex-direction:column;gap:8px}
.rb-lk-h{margin:0;font-size:14px}.rb-lk-h small{color:var(--rb-mute);font-weight:400}
.rb-lk-row{display:flex;gap:10px;align-items:flex-start}
.rb-lk-k{flex:none;width:34px;font-size:12px;color:var(--rb-mute);padding-top:6px}
.rb-lk-chips{display:flex;flex-wrap:wrap;gap:6px;min-width:0}
.rb-lk-chip{display:inline-flex;align-items:center;gap:5px;padding:5px 10px;border-radius:999px;border:1px solid var(--rb-line2);background:var(--rb-surf2);color:inherit;font:inherit;font-size:13px;cursor:pointer;max-width:100%;transition:transform .2s cubic-bezier(.34,1.56,.64,1),border-color .2s}
.rb-lk-chip:hover{transform:translateY(-1px);border-color:var(--rb-acc)}.rb-lk-chip:active{transform:scale(.96)}
.rb-lk-chip b{font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:12em}
.rb-lk-chip small{color:var(--rb-mute);font-size:11.5px;white-space:nowrap}
.rb-lk-list{margin:0;padding:0 0 0 2px;list-style:none;display:flex;flex-direction:column;gap:4px;font-size:13px;color:var(--rb-sub)}
.rb-lk-list li{overflow-wrap:anywhere}
.rb-world-lk{margin-left:auto;flex:none}
.rb-world .rb-mem-rec{flex-wrap:wrap}.rb-world .rb-mem-rec>.rb-lk{flex:1 1 100%;margin-top:6px}
.rb-mem-rec.is-focus{outline:2px solid var(--rb-acc);outline-offset:2px;border-radius:10px;animation:rb-lk-pulse 1.2s ease 2}
@keyframes rb-lk-pulse{50%{outline-color:transparent}}
@media (prefers-reduced-motion:reduce){.rb-lk-chip{transition:none}.rb-mem-rec.is-focus{animation:none}}
`;
