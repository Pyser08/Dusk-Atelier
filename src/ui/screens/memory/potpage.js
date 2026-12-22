// 장기 기억 → 리수폿 화면(2.0.0): Erosync 화면처럼 위에 상태·켜기, 아래에 탭(개요·설정·자동 기록·고급).
// 예전엔 리수폿 설정이 장기 기억 고급의 '세부 설정'·'자동 기록 · 인물 추적'·'리수폿 고급 설정'에 흩어져 있었다.
import { h, replace } from "../../dom.js";
import { pageHead, segmented, loading, note, statusCard } from "../../kit.js";
import { mem, fail } from "./common.js";
import { potOverview, advancedPot } from "../pot.js";
import { flowSections } from "./flowsettings.js";
import { autoTrackingBox } from "./autotrackingbox.js";
import { eroSettingsNodes } from "./erosyncpage.js";

export const POT_TABS = [["home", "개요"], ["settings", "설정"], ["adv", "고급"]];   // 2.2.0: 예전 자동 기록·고급 칸은 ‘고급’ 하나로(사용자)

export async function renderMemoryPot(ctx, host, { redraw }) {
  const m = mem(ctx);
  const back = { label: "장기 기억으로", onClick: () => { m.page = "home"; redraw(); } };
  // 12-21(사용자): 새 화면은 ‘개요’ 없이 설정·고급만. 개요에 있던 것: 지금 기록·캐릭터별 사용 → 고급(자동 기록 · 인물 추적 칸), AI로 빈칸 채우기 → 인물 위키 화면, 위키 보기 → 장기 기억 홈
  const lean = !globalThis.__duskOldUI && !!ctx.ui2?.memIntro;
  // 12-21(사용자 '인물위키랑 nsfw 설정은 하나로 · 고급은 장기설정의 고급 설정쪽으로'): 새 화면은 탭 없이
  //   설정 = ‘인물 위키 · NSFW 설정’ 한 장(인물 위키 + NSFW), 고급 = ‘인물 위키 고급 설정’(장기 기억 설정 › 고급 설정에서 연다). 뒤로 = 장기 기억 설정
  if (lean) { back.label = "설정"; back.onClick = () => { m.homeSub = "settings"; m.page = "home"; redraw(); }; }
  const TABS_NOW = lean ? POT_TABS.slice(1) : POT_TABS;
  const tab = TABS_NOW.some(([k]) => k === m.potTab) ? m.potTab : TABS_NOW[0][0];
  const M = ctx.memory;
  // Erosync 화면과 같은 짜임: 머리(뒤로) → 큰 카드(이름·상태·켜기·설명) → 탭 → 내용. 머리·카드·탭을 먼저 그려서 개요가 늦거나 실패해도 켜기·설정은 쓴다.
  // 2.2.0: 인물 위키는 늘 켬(켜기 스위치 없음). 꺼져 있으면 열 때 켜 둔다.
  let allOn = true; try { if (!(await M.switches.potAllOn())) await M.switches.setPotAll(true); } catch { /* 켜짐으로 표시 */ }
  const stateBox = h("div", { id: "rb-pot-state" }, statusCard(allOn ? "prep" : "off", allOn ? "켜져 있어요. 상태를 읽는 중…" : "꺼져 있어요. 켜면 응답마다 인물 위키를 자동으로 쌓아요."));
  const hero = h("section", { class: "rb-card rb-mem-sec", id: "rb-pot-hero", style: "display:grid;gap:10px" },
    h("h3", null, "인물 위키 (자동 기록)"),   // 2.2.0: 켜기 스위치는 뺌(인물 위키는 늘 쓰는 기능 — 사용자)
    stateBox,
    h("p", { class: "rb-muted", style: "white-space:normal;margin:0" }, "응답이 끝날 때마다 등장한 인물의 성격·관계·최근 일을 인물별 위키 문서로 정리해 두고, 다음 응답에서 관련된 인물만 골라 넣어요. 무엇을 얼마나 자세히 기억할지는 ‘설정’ 탭에서 정해요."),
    h("p", { class: "rb-muted", style: "white-space:normal;margin:0" }, "AI 호출: 응답마다 정리용으로 1~3번 더 들어가요. ‘고급’ 탭에서 쓸 모델을 고를 수 있어요."));
  const seg = segmented(TABS_NOW, tab, (v) => { m.potTab = v; redraw(); }, "인물 위키 항목");
  const tabs = h("div", { style: "overflow-x:auto;padding-bottom:2px", id: "rb-pot-tabs" }, seg);
  const pane = h("div", { class: "rb-pot-pane", style: "display:grid;gap:12px", "data-pot-tab": tab }, loading("불러오는 중", { rows: 3 }));
  replace(host, h("div", { class: "rb-me rb-pot-page", id: "rb-mem-pot", style: "display:grid;gap:12px" }, (ctx.ui2?.memIntro?.("pot", { label: !lean ? "인물 위키 설정" : tab === "adv" ? "인물 위키 고급 설정" : "인물 위키 · NSFW 설정", back: { label: lean ? "설정" : "장기 기억", run: back.onClick }, when: "", help: [] })   /* 12-21 사용자: 설정 화면엔 안내 칸 없이 제목만 */ ?? pageHead("인물 위키 설정", { back })), lean ? null : hero, lean ? null : tabs, pane));
  let ov = { nodes: [] };
  try { ov = await potOverview(ctx, redraw); }
  catch (e) { console.log("[Dusk Atelier] 인물 위키 개요 오류", e); if (tab !== "settings") return replace(pane, note("err", `인물 위키 개요를 그리지 못했어요: ${e?.message ?? e}`)); }
  // 큰 카드의 상태: 채팅이 열려 있으면 그 채팅 위키 상태(문서 수·마지막 기록), 아니면 켜짐/꺼짐만
  // 꺼져 있을 땐 상태 칸에 '켜기' 버튼을 두지 않는다(바로 아래 스위치와 겹침 — Erosync와 같게)
  if (lean) { /* 상태 카드 없음 */ }
  else if (ov.status && allOn) stateBox.replaceChildren(ov.status);
  else if (allOn) stateBox.replaceChildren(statusCard("on", "켜져 있어요. 채팅을 열면 그 채팅의 위키 상태를 보여 줘요."));
  const { env, cur, idx } = ov;
  const guide = h("section", { class: "rb-card rb-mem-sec", id: "rb-pot-guide" }, h("h3", null, "어디서 봐요?"),
    h("ul", { class: "rb-muted", style: "white-space:normal;padding-left:18px;margin:0" },
      h("li", null, "인물 위키: 인물마다 쌓인 문서 · 직접 고치기 · AI로 빈칸 채우기·요약 정리"),
      h("li", null, "인물 관계도: 위키의 관계를 선으로 · 가운데가 나"),
      h("li", null, "설정 탭: 무엇을 얼마나 자세히 기억할지 · 기억 방식"),
      h("li", null, "고급 탭: AI 모델 · 세부 기능(추가 프롬프트·실행 기록) · 새 인물 자동 추적 · 저장 위치 · 되돌리기")));
  if (tab === "home") return replace(pane, ...(ov.nodes ?? []), guide);
  // 설정(무엇을 기억할지·AI 모델 등)은 전체 설정이라 채팅이 없어도 바꾼다
  if (tab === "settings" && lean) {
    const grp = (title, id) => h("div", { class: "rb-setgrp-h", id }, h("b", null, title));
    const wiki = h("div", { class: "rb-pot-wikiset", style: "display:grid;gap:12px" }, loading("불러오는 중", { rows: 3 }));
    replace(pane, grp("인물 위키", "rb-pot-h-wiki"), wiki, grp("NSFW", "rb-pot-h-nsfw"), ...eroSettingsNodes(ctx, redraw));
    return flowSections(ctx, wiki, { redraw, part: "basic", noAdult: true }).catch(fail(ctx));
  }
  if (tab === "settings") {
    replace(pane, loading("불러오는 중", { rows: 3 }));
    return flowSections(ctx, pane, { redraw, part: "basic" }).catch(fail(ctx));
  }
  // 고급 = 세부 기능(예전 설정 탭 ‘고급 모드’, 늘 보임) + 예전 ‘자동 기록’(인물 추적) + ‘고급’(저장·기록 시점·되돌리기, 채팅마다)
  const globalAdv = h("div", { class: "rb-pot-advglobal", style: "display:grid;gap:12px" }, loading("불러오는 중", { rows: 2 }));
  replace(pane, globalAdv, ...(env ? [await autoTrackingBox(env, { noAdvanced: true, lean }), ...advancedPot(ctx, env, cur, idx, redraw)] : [note("info", "인물 추적·저장 위치·되돌리기는 채팅마다 달라서, 채팅을 열면 여기에 보여요.")]));
  return flowSections(ctx, globalAdv, { redraw, part: "adv" }).catch(fail(ctx));
}
