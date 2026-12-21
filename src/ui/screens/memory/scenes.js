import { h, replace } from "../../dom.js";
import { icon } from "../../icons.js";
import { btn, badge } from "../../kit.js";
import { mem, avatar, gradeBadge, at, visibleRecords } from "./common.js";
import { GRADES } from "../../../engine/memorygrade.js";
import { newChatFrom } from "./people.js";
import { editSceneWhen } from "./ledger.js";
import { wikiNote } from "../../../engine/personview.js";
import { shownWhen } from "../../../engine/storydate.js";

export async function renderScenes(env, host) {
  const m = mem(env.ctx), { folder, caps } = env;
  const scenes = (folder.scenes ?? []).filter((s) => !s.orphan);
  // 빈 구역: 한 줄 안내 + 분석 버튼 하나. 분석은 장기 기억 메인의 '지난 대화 분석'에서 한다(예전 settingsOpen은 1.7.0부터 안 쓰여 눌러도 아무 일이 없었다).
  if (!scenes.length) return replace(host, h("p", { class: "rb-mem-empty1" }, icon("list", 16), "아직 기록된 상황이 없어요. 대화하면 AI 응답마다 쌓여요."),
    caps.analyze ? btn("지난 대화 분석하기", { size: "sm", kind: "primary", id: "rb-mem-scenes-analyze", onClick: () => { m.page = "home"; env.redraw(); } }) : null);
  const latest = scenes.at(-1)?.id;
  const ordered = m.sceneDesc ? [...scenes].reverse() : scenes;
  // 신고 #11: 장면마다 모든 기록을 훑지 않고 한 번에 묶는다(순서는 예전과 같음: 인물 순 → 기록 순)
  const bySit = new Map();
  for (const p of Object.values(folder.people)) for (const r of visibleRecords(p)) { const l = bySit.get(r.sit); if (l) l.push(r); else bySit.set(r.sit, [r]); }
  const recsOf = (s) => bySit.get(s.id) ?? [];
  const goPerson = (name) => { const k = Object.keys(folder.people).find((x) => folder.people[x].name === name); if (k) { m.personKey = k; m.tab = "people"; env.redraw(); } };
  const cards = ordered.map((s) => {
    const rs = recsOf(s), top = rs.reduce((b, r) => GRADES.indexOf(r.g) > GRADES.indexOf(b) ? r.g : b, "");
    const card = h("article", { class: ["rb-card", "rb-mem-scene", m.focusScene === s.id && "is-focus"], id: "scene-" + s.id },
      h("div", { class: "rb-mem-shead" }, h("b", null, `${s.at != null ? at(s.at) : "—"}${s.place ? " · " + s.place : ""}`), s.when ? h("span", { class: "rb-muted" }, ` ${shownWhen(s.when)}`) : null, s.id === latest ? badge("현재 상황", "acc") : null, s.wiki ? badge("위키", "mute") : null, h("span", { style: "flex:1" }), rs.length ? h("span", { class: "rb-muted" }, `기록 ${rs.length} `, gradeBadge(top)) : null),
      h("p", null, s.sum), (s.facts ?? []).length ? h("ul", { class: "rb-mem-facts" }, s.facts.slice(0, 3).map((f) => h("li", null, f))) : null,
      s.id === latest ? h("ul", { class: "rb-mem-facts rb-mem-wikinow" }, (s.who ?? []).map((n) => [n, wikiNote(folder.wiki, n, "core.current_state", 90)]).filter(([, t]) => t).map(([n, t]) => h("li", null, h("b", null, `${n} `), t))) : null,
      (s.who ?? []).length ? h("div", { class: "rb-mem-who" }, s.who.map((n) => h("button", { type: "button", class: "rb-mem-link", onClick: () => goPerson(n), "aria-label": `${n} 폴더 열기` }, avatar(n), n))) : null,
      h("div", { class: "rb-mem-sact" }, env.backend?.id === "local" ? btn(s.when ? "날짜 고치기" : "날짜 넣기", { size: "sm", onClick: () => editSceneWhen(env, s.id, s.when) }) : null, s.at != null ? btn("여기서 새 채팅", { size: "sm", onClick: () => newChatFrom(env, s.at) }) : null,
        s.at != null ? btn("여기까지로 새 봇 만들기", { size: "sm", onClick: () => { m.compose = { keys: Object.keys(folder.people).filter((k) => visibleRecords(folder.people[k]).some((r) => r.sit === s.id)), to: s.at + 1 }; m.ctab = "compose"; env.ctx.go("cards"); } }) : null));
    return card;
  });
  replace(host, h("div", { class: "rb-mem-tools" }, btn(m.sceneDesc ? "최근순" : "오래된순", { size: "sm", onClick: () => { m.sceneDesc = !m.sceneDesc; env.redraw(); } })), h("div", { class: "rb-mem-timeline" }, cards));
  if (m.focusScene) { const el = host.querySelector("#scene-" + CSS.escape(m.focusScene)); el?.scrollIntoView?.({ block: "center" }); m.focusScene = ""; }
}
