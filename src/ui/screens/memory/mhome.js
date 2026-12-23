// 기억 화면 (1.8.3 목업 3): 상태 카드 하나(스위치·숫자 3·막대·범례) → 지난 대화 분석(큰 버튼) → 바로가기 4칸 → 기억 옵션 → 최근 기록.
import { readChat, readChar } from "../../../data/apiread.js";
import { featureGaps, needsManualFill, fillFeatures, botContext } from "../../../data/featurefill.js";
import { openCare } from "./careui.js";
import { openEditAll } from "./editall.js";
import { openAsk } from "./askui.js";
import { maybePromptIntro } from '../promptstab.js';
// 2.5.0 새 장기 기억 홈 화면은 이 애드온 안에 든다(예전엔 코어가 ctx.ui2.memoryHome으로 넘겨 줌)
import { mountMemoryHome } from "../../../ui2/screens/memhome/index.jsx";
import { moonExtra } from "./moonextra.js";
// 오른쪽(PC)·아래(모바일): (PC 고급) 기억 방식 바로 보임 → 설정 한 줄 목록 → 고급 묶음(한 줄씩 접음).
import { h, replace } from "../../dom.js";
import { icon } from "../../icons.js";
import { bfAttach, bfKey, bfRun, bfRunning, bfState, bfWatch } from "./bfprogress.js";
import { advFold, btn, confirmDialog, emptyState, modal, note, openMenu, pageHead, progressBar, promptDialog, segmented, statusCard, switchEl, setSwitch } from "../../kit.js";
import { LUST_MODES, lustMode } from "../../../engine/nsfwlife.js";
import { RACES } from "../../../engine/races.js";
import { injectReasonText } from "../../../engine/memoryinject.js";
import { USAGE_KINDS, castCount, injectLine, injectedCount, usageOf, recentOf } from "../../../engine/memoryusage.js";
import { mem, fail, gradeBadge, at } from "./common.js";
import { renderModeBar } from "./modebar.js";
import { advancedGroups } from "./madv.js";
import { organizeAdv } from "./advorganize.js";
import { loreEditor } from "./loreeditor.js";
import { defHint } from "../../defhint.js";
import { builders, renderGlobalSettings } from "./settings.js";
import { tracked, scopeChip } from "./settingstools.js";
import { writerDetails } from "./advanced.js";
import { openJevModal } from "./jevmodal.js";
import { openFailLog, openEventLog, ensureFailLogStyle } from "./faillog.js";
import { takePendingReason } from "../../../data/memlog.js";
import { openEmbedModal } from "./embedmodal.js";
import { embedBanner } from "./embedbanner.js";
import { maybeAskBardWiki } from "./modebar.js";
import { gaugeMultCard } from "./gaugemultui.js";
import { guidesRow, heartRow, quirkRow, romanceRow, recordKoRow, appendRow, liftPostRow, cacheFitRow, cacheBoxRow, cacheFxRow, cacheAllRow, autoFitRow, fixedFrontRow, keepAliveRow } from "./guidesui.js";
import { aiTag, aiLegend } from "./aicost.js";
import { ensureMemAddonCss } from "./memaddoncss.js";
import { adultSeedRow } from "./adultseedmodal.js";
import { genreLoreRow } from "./genremodal.js";
import { buildRelMap } from "../../../engine/relmap.js";
import { castAll } from "../../../engine/castall.js";
import { settingsGroups } from "./mhomeset.js";
import { colorOf, tonesOf } from "../../../engine/pcolor.js";
import { glanceStory } from "./plusui.js";
const FILLING = new Set();   // 빈칸 채우기가 도는 채팅(두 번 눌러도 한 번만)
const holdOf = (idx) => (idx?.settings?.confirm ?? "next") === "next" && idx?.settings?.autoRecord !== false;   // 12-11 #145: 맨 끝 응답은 다음 입력 때 기록 → 미분석으로 안 셈

const hhmm = (ms) => new Date(ms).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false });

export function usageCard(u) {
  if (!u.total) return h("section", { class: "rb-card rb-mem-usage" }, h("b", null, "저장된 기록"), h("p", { class: "rb-muted" }, "아직 쌓인 기록이 없어요."));
  const bar = h("div", { class: "rb-mbar", role: "img", "aria-label": USAGE_KINDS.map(([k, l]) => `${l} ${u[k]}건`).join(", ") },
    USAGE_KINDS.filter(([k]) => u[k]).map(([k]) => h("i", { class: `u-${k}`, style: `flex:${u[k]}` })));
  const legend = h("ul", { class: "rb-mbar-legend" }, USAGE_KINDS.map(([k, l]) => h("li", null, h("i", { class: `u-${k}` }), `${l} ${u[k]}`)));
  return h("section", { class: "rb-card rb-mem-usage" }, h("b", null, `저장된 기록 ${u.total}건`), bar, legend);
}

// 2.4.0 설정 칸: 줄들을 9개 묶음 상자로
function setPanel(memOptions, memorySettings, extra, adv, ctx = null) {
  // 12-20 사용자 '애드온 설정도 메인 설정처럼 깔끔하게': 새 코어(ctx.ui2.settingsPanel)면 새 설정과 같은 모양(묶음·접힌 요약·📌)으로 그린다.
  //   칸 정의·저장은 코어 설정 표(defs.js)와 같은 값이라 여기서 바꾸든 설정에서 바꾸든 같다. 장기 기억에만 있는 창(묘사 지침 조각·성인 항목 무작위·
  //   장르 로어·인물 위키·게이지 배수·고급)은 아래 '장기 기억에만 있는 것'에 짧게 둔다. 옛 코어면 아래 옛 상자 그대로.
  if (ctx?.ui2?.settingsPanel) {
    const host = h("div", { class: "rb-mem-set2", style: "display:block" });
    try { ctx.ui2.settingsPanel(host, { groups: ["memory", "devices", "cache"] }); } catch { return setPanel(memOptions, memorySettings, extra, adv); }
    const only = [...memOptions.querySelectorAll("[data-mem-only]")];
    for (const el of only) el.querySelectorAll('[role="switch"]').forEach((x) => { if (el.dataset.memOnly === "nosw") x.remove(); });
    const more = h("section", { class: "rb-card bordered rb-mem-onlyhere", "aria-label": "장기 기억 화면에만 있는 것" },
      h("h3", { class: "rb-h3", style: "margin:0 0 6px;font-size:14px" }, "장기 기억 화면에만 있는 것"),
      ...only, ...extra.filter(Boolean), adv);
    return h("div", { class: "rb-mem4-col rb-mem4-set rb-mem-options" }, host, more);
  }
  const pick = (sec) => [...(sec?.children ?? [])].filter((el) => !el.classList.contains("h") && !el.classList.contains("rb-ailegend"));
  const legend = memOptions.querySelector(".rb-ailegend");
  const el = settingsGroups([...pick(memOptions), ...pick(memorySettings), ...extra], { legend, adv });
  el.classList.add("rb-mem-integrated-settings");
  return h("div", { class: "rb-mem4-col rb-mem4-set" }, el);
}

// 설정 카드(한 줄 요약 목록 + 기억 옵션 3개). 열린 채팅이 없어도 쓸 수 있게 따로 뺐다(전체 설정이라 채팅과 무관).
async function settingsCards(ctx, M, idx, redraw, cur = null, sw = null) {
  let embedLine = "뜻이 비슷한 기억 찾기", jevLine = "원문 회상 후보를 골라 토큰 줄이기 · 비싼 모델용";
  try { if (M.jev) { await M.jev.load(); const j = M.jev.status(); jevLine += j.on ? (j.hasKey ? " · 켜짐" : " · 키 없음") : " · 꺼짐"; } } catch { /* 요약 없이 */ }
  try { if (M.embedder) { await M.embedder.load(); embedLine += M.embedder.status().on ? " · 켜짐" : " · 꺼짐"; } } catch { /* 요약 없이 */ }
  const srow = (title, sub, onClick, extra = {}) => h("button", { type: "button", class: "rb-srow", onClick, ...extra }, h("span", { class: "t" }, title, h("small", null, sub)), h("span", { class: "go", "aria-hidden": "true" }, icon("chevron", 16)));
  const memorySettings = h("section", { class: "rb-card bordered rb-scard rb-mem-integrated-settings" },
    h("span", { class: "h" }, "설정"),
    srow("기억·인물 위키 프롬프트", "앞·중간·뒤에 덧붙일 프롬프트", () => ctx.go("settings", "prompts")),
    srow(h("span", null, "임베딩 (의미 검색)", aiTag("embed")), embedLine, () => { if (M.embedder) openEmbedModal(ctx); else ctx.toast("기억 기능을 쓸 수 없는 상태예요.", { error: true }); }, { "data-tour": "mem-embed" }),
    // 2.2.0 자동 기록 세부(인물 위키 설정 값): 임베딩 아래 줄 → 누르면 창으로
    M.flow ? srow("자동 기록 세부", "장면 정리 역할 · 최근 대화 턴 · 서사관계 전용 모드", () => openWriterDetails(ctx).catch(fail(ctx)), { id: "rb-mem-writer-row" }) : null,
    M.jev ? srow(h("span", null, "Jev 재정렬 (선택)", aiTag("jev")), jevLine, () => openJevModal(ctx).catch(fail(ctx)), { id: "rb-mem-jev-row" }) : null);

  // 기억 옵션 3개(고급 모드 '대화에 넣기'와 같은 설정)
  const { S, save, saveQuiet, num } = builders(ctx, idx, redraw, "");
  const inj = S.inject ?? {};
  // 2.2.22: 누른 줄만 바꾼다(전체 다시 그리기 X). 화면 구성이 바뀌는 것(세계 탭)만 cost 뒤 full=true로 다시 그린다
  const orow = (title, text, v0, set, cost, full = false) => h("div", { class: "rb-srow" }, h("span", { class: "t" }, h("span", null, title, cost ? aiTag(cost) : null), h("small", null, text)),
    switchEl(v0, { label: title, onChange: (v, el) => { setSwitch(el, v); const fn = (st) => { st.inject ??= {}; set(st.inject, v); }; full ? save(fn) : saveQuiet(fn, el, v); } }));
  const orowS = (title, text, v0, set, cost, full = false) => h("div", { class: "rb-srow" }, h("span", { class: "t" }, h("span", null, title, cost ? aiTag(cost) : null), h("small", null, text)),
    switchEl(v0, { label: title, onChange: (v, el) => { setSwitch(el, v); full ? save((st) => set(st, v)) : saveQuiet((st) => set(st, v), el, v); } }));
  ensureMemAddonCss(ctx);
  const memOptions = h("section", { class: "rb-card bordered rb-scard rb-mem-options" }, h("span", { class: "h" }, "기억 옵션"), aiLegend(),
    orow("사람다운 기억", "관계 종류·호칭·말투·둘만의 추억 등을 기억해요.", inj.human !== false, (o, v) => { o.human = v; }, "human"),
    orow("감정이 시간이 지나면 식어요", "적대·두려움은 빨리, 애정은 천천히 누그러져요.", inj.cool !== false, (o, v) => { o.cool = v; }, "cool"),
    orow("거짓말·오해 추적", "누가 무엇을 잘못 믿는지 기억해요. 분석 모델이 약하면 틀릴 수 있어요.", inj.beliefs === true, (o, v) => { o.beliefs = v; }, "beliefs"));
  memOptions.append(orow("나 위키 문서 자동 만들기", "모든 채팅의 인물 위키에 ‘나’ 문서를 자동으로 만들고, 대화에서 드러난 성격·수치·감정을 기록해요.", inj.meDoc === true, (o, v) => { o.meDoc = v; if (v) setTimeout(() => ctx.memory?.meDoc?.sync?.({ force: true }).catch?.(() => {}), 300); }, "meDoc"));
  memOptions.append(orow("바꾼 페르소나를 로어북에", "채팅 도중 페르소나를 바꾸면 이전 페르소나 설명을 이 봇의 로어북에 인물 항목으로 저장해요.", inj.personaLore === true, (o, v) => { o.personaLore = v; }, "personaLore"));
  memOptions.append(orow("세계 탭 (장소·물건·세력·목표·소문)", "응답에 나온 장소·물건·세력, 인물 목표, 누가 누구에게 무엇을 들었는지 기록해 ‘세계’ 탭에 모으고 장면에 맞는 것만 넣어요.", inj.world === true, (o, v) => { o.world = v; }, "world", true));
  // 2.4.0 새 기능(목표·전개 묶음): 이야기 뒤에서 · 목표대로 행동 · 주사위 · 모순 풀기 · 사람다움 더하기
  { const segRow = (title, text, v0, opts, set, cost) => h("div", { class: "rb-srow rb-sg-seg" }, h("span", { class: "t" }, h("span", null, title, cost ? aiTag(cost) : null), h("small", null, text)),
      h("select", { class: "rb-input", "aria-label": title, style: "width:auto", onChange: (e) => saveQuiet((st) => { st.inject ??= {}; set(st.inject, e.target.value); }, e.target, e.target.value) }, opts.map(([v, l]) => h("option", { value: v, selected: v === v0 }, l))));
    memOptions.append(
      segRow("이야기 뒤에서 (뒷이야기)", "유저가 없는 자리에서 인물이 한 일·속마음을 기록해요. 유저가 모를 일은 흐리게 보여요.", inj.behind ?? "some", [["off", "끔"], ["some", "가끔"], ["often", "자주"]], (o, v) => { o.behind = v; }, "behind"),
      orow("뒷이야기를 복선으로 넣기", "켜면 장면 인물의 뒷이야기를 요청에 넣어 은근히 복선으로 써요. 끄면 화면에서 ‘복선으로’ 켠 것만 넣어요.", inj.behindHint === true, (o, v) => { o.behindHint = v; }, "behind"),
      segRow("목표대로 행동하기", "인물이 품은 목표와 다음 행동을 대화에 반영해 스스로 움직이게 해요.", inj.goalAct ?? "normal", [["off", "끔"], ["weak", "약하게"], ["normal", "보통"], ["strong", "강하게"]], (o, v) => { o.goalAct = v; }, "plusgoal"),
      orow("좌절과 전환점", "큰 좌절이나 사건을 겪은 인물이 성격대로 대응하거나 성향이 변하고, 그 변화가 대화에 반영돼요.", inj.arc !== false, (o, v) => { o.arc = v; }, "arc"),
      orow("화면 밖 계획", "장면에 없는 적대 인물 한 명이 뒤에서 움직이고, 유저에게는 가끔 흔적만 보여요. ‘좌절과 전환점’이 켜져 있어야 해요.", inj.offscreen !== false, (o, v) => { o.offscreen = v; }, "offscreen"),
      orow("사건의 여파", "불탄 가게, 오른 물가, 바뀐 분위기처럼 사건이 세상에 남긴 변화를 기억하고 이야기 날짜를 따라 서서히 회복시켜요. 장기기억 › 세계 › 여파에서 보고 지울 수 있어요.", inj.ripple !== false, (o, v) => { o.ripple = v; }, "ripple"),
      orow("인물의 하루", "인물이 시간대마다 하던 일을 기억해요. 새로 만나거나 시간이 건너뛰면 하던 일이 있는 모습으로 나와요. 장기기억 › 세계 › 일과에서 보고 지울 수 있어요.", inj.routine !== false, (o, v) => { o.routine = v; }, "routine"),
      segRow("우연한 일", "유저와 상관없는 작은 일이 가끔 배경에서 일어나요. 싸움·고백·성인 장면과 큰 사건 직후에는 쉬어요.", inj.chance ?? "weak", [["off", "끄기"], ["weak", "드물게"], ["normal", "가끔"], ["strong", "자주"]], (o, v) => { o.chance = v; }, "chance"),
      segRow("이번 판의 결", "새 채팅마다 인물의 작은 성향 차이·고민·초반 사건을 무작위로 정해 그 채팅 내내 유지해요(봇 설정 우선).", inj.grain ?? "normal", [["off", "끔"], ["weak", "약하게"], ["normal", "보통"], ["strong", "강하게"]], (o, v) => { o.grain = v; }, "grain"),
      orow("목표 주사위", "유저와 무관한 인물 행동의 성패를 무작위 주사위로 정해요.", inj.dice !== false, (o, v) => { o.dice = v; }),
      segRow("주사위 난이도", "후하게일수록 잘 성공해요.", inj.diceLevel ?? "normal", [["weak", "후하게"], ["normal", "보통"], ["strong", "엄격하게"]], (o, v) => { o.diceLevel = v; }),
      segRow("이야기 모순 풀기", "앞뒤가 안 맞는 기록이 생기면 어떻게 할지 골라요. 기본은 기록을 몰래 고치지 않고 인물 성격에 맞는 이유로 이야기 안에서 풀어요.", inj.conflict ?? "character", [["character", "성격대로 풀기"], ["fix", "기록 고치기(확신 높은 쪽)"], ["keep", "그냥 두기"], ["ask", "물어보기"]], (o, v) => { o.conflict = v; }, "conflict"),
      orow("사람다움 더하기", "기분·피로, 말과 속마음, 약속, 곱씹기, 취향 변화, 넘지 않는 선을 기록해 장면 인물에게 반영해요. 피로가 쌓이면 ‘탈진’ 상태이상이 생겨요.", inj.human2 !== false, (o, v) => { o.human2 = v; }, "human2"));
  }
  // 12-04 연애·모순(설계 HandOff/ROMANCE-CONTRA.md 6장): 켜기 · 속도 · '하필 그때' · 성인 장면 · 세부 장치 7개
  { const C = inj.contra ?? {}, setC = (fn) => (o, v) => { o.contra = { ...(o.contra ?? {}) }; fn(o.contra, v); };
    const sel = (title, text, v0, opts, set) => h("div", { class: "rb-srow rb-sg-seg" }, h("span", { class: "t" }, h("span", null, title), h("small", null, text)),
      h("select", { class: "rb-input", "aria-label": title, style: "width:auto", onChange: (e) => saveQuiet((st) => { st.inject ??= {}; set(st.inject, e.target.value); }, e.target, e.target.value) }, opts.map(([v, l]) => h("option", { value: v, selected: v === v0 }, l))));
    const intNow = C.interrupt?.mode === "off" ? "off" : C.interrupt?.mode === "manual" ? `m${C.interrupt.pct ?? 15}` : "auto";
    const DEV = [["guess", "마음 온도차·착각"], ["tell", "몸의 신호"], ["unsaid", "하지 못한 말·다음 날 어색함"], ["firsts", "처음들·속도"], ["noted", "사소한 기억·우리끼리"], ["eyes", "주변의 눈"], ["world", "세계의 방해·장면의 긴장"]];
    const off = new Set(C.off ?? []);
    // 줄 묶음 하나(id rb-mem-contra)로 넣어 설정 칸 '관계·감정' 상자로 함께 옮겨지게(mhomeset BY_ID)
    memOptions.append(h("div", { class: "rb-mem-contra", id: "rb-mem-contra" }, h("div", { class: "rb-srow rb-mem-contra-h" }, h("span", { class: "t" }, h("b", null, "💘 연애·모순"), h("small", null, "‘평소엔 안 그런데 너한테만’처럼 성격·관계·상황의 어긋남을 장면에 살려요."))),
      orow("연애·모순 쓰기", "끄면 예전 호감 지침만 써요. 저장된 기록은 그대로 남아요.", C.on !== false, setC((c, v) => { c.on = v; })),
      sel("속도", "단계를 건너뛰지는 않아요. 한 단계에 머무는 시간만 달라져요.", C.pace ?? "slow", [["slow", "느리게 (기본)"], ["normal", "보통"], ["fast", "빠르게"]], setC((c, v) => { c.pace = v; })),
      sel("‘하필 그때’ 세계 방해", "분위기가 무르익었을 때 제3자가 들어오거나 전화가 오는 방해 이벤트를 넣어요(내 행동은 정하지 않아요).", intNow, [["auto", "자동 (긴장·단계로)"], ["m5", "드물게 5%"], ["m15", "가끔 15%"], ["m30", "자주 30%"], ["off", "끔"]], setC((c, v) => { c.interrupt = v === "auto" ? { mode: "auto" } : v === "off" ? { mode: "off" } : { mode: "manual", pct: Number(v.slice(1)) }; })),
      orow("성인 장면에도 적용", "수줍은데 대담함 · 처음의 서투름 · 다음 날 아침. 이 채팅에 성인 프로필이 있을 때만 넣어요.", C.adult !== false, setC((c, v) => { c.adult = v; })),
      h("details", { class: "rb-srow rb-mem-contra-dev" }, h("summary", null, "세부 장치 7개"), h("div", { class: "rb-mem-contra-devs" }, DEV.map(([k, l]) => orow(l, "", !off.has(k), setC((c, v) => { const o = new Set(c.off ?? []); if (v) o.delete(k); else o.add(k); c.off = [...o]; })))))));
  }
  { const host = h("div", { class: "rb-seg-nowrap" });   // 12-13 사용자 요청: 성욕 90↑일 때 무조건 이벤트가 나던 것을 한 줄에서 고르게
    let now = lustMode(inj.lustMax);
    const draw = () => host.replaceChildren(segmented(LUST_MODES, now, (v) => { const old = now; now = v; saveQuiet((st) => { st.inject ??= {}; st.inject.lustMax = v; }, null, v, () => { now = old; draw(); }); }, "성욕이 가득 찼을 때")); draw();
    memOptions.append(h("div", { class: "rb-srow", id: "rb-mem-lustmax", style: "flex-direction:column;align-items:stretch;gap:8px" }, h("span", { class: "t" }, h("span", null, "성욕이 가득 찼을 때", aiTag("lustmax")),
      h("small", null, "인물의 성욕 게이지가 90을 넘었을 때예요. 끄기: 게이지만 기록하고 응답에는 안 알려요. 간접적으로 전달(기본): 시선·말투 같은 작은 신호로만 비쳐요. 이벤트 발생: 인물이 먼저 다가가요.")), host)); }
  { const g = guidesRow(ctx, idx, save); g.dataset.memOnly = "nosw"; memOptions.append(g); }   // 새 모양에선 켜기는 위 표에, 조각 고치기만 아래에
  memOptions.append(heartRow(idx, save));
  memOptions.append(quirkRow(idx, save));
  memOptions.append(romanceRow(idx, save));
  memOptions.append(recordKoRow(idx, save));
  memOptions.append(cacheAllRow(idx, save, ctx, { details: [cacheFitRow(ctx), autoFitRow(idx, save, ctx), appendRow(idx, save, ctx), fixedFrontRow(idx, save, ctx), liftPostRow(idx, save, ctx)] }));   // 12-16 캐싱 토글 하나로
  memOptions.append(keepAliveRow(idx, save, ctx));   // 12-18 캐시 유지
  { const boxRow = cacheBoxRow(ctx); if (boxRow) memOptions.append(boxRow); }
  { const fxRow = cacheFxRow(ctx); if (fxRow) memOptions.append(fxRow); }   // 12-16 캐시 적중 이펙트
  memOptions.append(orow("상태이상", "취함·부상·감기·최음제·수면 부족처럼 인물에게 생긴 상태를 기록하고, 나을 때까지(또는 정한 날만큼) 행동에 반영해요. 인물 위키와 이름 상태창에 보여요.", inj.status !== false, (o, v) => { o.status = v; }, "status"));
  memOptions.append(orow("옷차림·액세서리", "인물이 부위별로 입은 옷과 액세서리를 기록해요(간단히 + 삽화용 상세). 장면에 넣고 캐릭터 상태창·인물 위키에서 봐요.", inj.outfit !== false, (o, v) => { o.outfit = v; }, "outfit"));
  memOptions.append(orow("종족", "인물의 종족(엘프·수인 등)을 기록해 체질·발정기·임신·성감대에 반영해요.", inj.race !== false, (o, v) => { o.race = v; }, "race"));
  memOptions.append(orow("캐릭터 상태창 (본문 이름 링크)", "응답 본문에 나온 인물 이름을 누르면 그 인물의 캐릭터 상태창(사진·수치·상태·옷차림·요약·NSFW)이 떠요. 끄면 이름이 그대로 보여요.", inj.nameLinks !== false, (o, v) => { o.nameLinks = v; }, "namelinks"));
  memOptions.append(orow("장면 상태창 (응답 아래)", "응답 아래에 날짜·시간·장소·날씨·등장인물 상태창을 움직이는 배경으로 보여 줘요.", inj.scenePanel !== false, (o, v) => { o.scenePanel = v; }, "scenepanel"));
  memOptions.append(orow("분기한 채팅에 기억 이어받기", "채팅을 분기·복사하면 갈라지기 전까지의 기억을 자동으로 이어받아요.", inj.forkInherit !== false, (o, v) => { o.forkInherit = v; }, "fork"));
  // 요약된 옛 대화 빼고 보내기(2.0.1): 하이파처럼 전체 문맥을 줄인다. 기본 켜짐(끈 사람만 false)
  memOptions.append(orow("옛 대화 자르기", "대화 기록이 한도를 넘으면 이미 정리된 옛 대화를 한꺼번에 잘라 최근 20%만 보내요. 조금씩 자를 때보다 캐시 효율이 높아 비용이 줄어요.", inj.trimOld !== false, (o, v) => { o.trimOld = v; }, "trim"));
  memOptions.append(orowS("지난 대화 분석에 함께 기록", "지난 대화 분석 때 인물 위키도 함께 채워요. 묶음마다 AI 호출이 1번쯤 더 들어요.", S.backfillExtras !== false, (st, v) => { st.backfillExtras = v; }, "backfill"));
  // 2.2.11 지난 대화 분석 속도: 묶음 크기(한 번에 묻는 AI 응답 수)·동시 처리(요청 한도가 나면 자동으로 줄임)
  const selS = (label, v0, opts, set) => h("select", { class: "rb-input", "aria-label": label, style: "width:auto", onChange: (e) => save((st) => set(st, Number(e.target.value))) }, opts.map(([v, l]) => h("option", { value: v, selected: v === v0 }, l)));
  memOptions.append(h("div", { class: "rb-srow", id: "rb-mem-bfspeed" }, h("span", { class: "t" }, "지난 대화 분석 속도", h("small", null, "묶음을 크게 하면 호출 수가 줄고, 동시에 2~3개를 보내면 빨라져요. 요청 한도(429)가 나면 동시 처리를 자동으로 줄여요. 동시 처리는 앞 묶음 결과를 모른 채 읽어 기록이 조금 덜 이어질 수 있어요.")),
    h("div", { class: "rb-bfsel" },
      selS("묶음 크기", Number(S.backfillBatch) || 3, [[1, "1개씩"], [2, "2개씩"], [3, "3개씩(기본)"], [5, "5개씩"], [8, "8개씩"]], (st, v) => { st.backfillBatch = v; }),
      selS("동시 처리", Number(S.backfillParallel) || 1, [[1, "하나씩(기본)"], [2, "2개 동시"], [3, "3개 동시"]], (st, v) => { st.backfillParallel = v; }))));
  // 12-11 인물 프로필(기본 성격·일반 칸·성인 칸) 호출 하나에 넣는 인물 수(사용자, 기본 5). 호출은 턴마다 종류별 1번이라 남은 인물은 다음 턴에
  memOptions.append(h("div", { class: "rb-srow", id: "rb-mem-profbatch" }, h("span", { class: "t" }, "인물 프로필 묶음", h("small", null, "프로필을 만들 때 한 번의 호출로 처리할 인물 수예요. 크게 하면 빨리 채워지지만 응답이 잘리거나 거절될 수 있어요.")),
    selS("인물 프로필 묶음", Number(S.profileBatch) || 5, [[1, "1명씩"], [2, "2명씩"], [3, "3명씩"], [4, "4명씩"], [5, "5명씩(기본)"], [6, "6명씩"], [8, "8명씩"], [10, "10명씩"]], (st, v) => { st.profileBatch = v; })));
  // addon-rebuild: ‘지난 대화 분석에 Erosync도’는 뺐다 — 성인 프로필은 장기기억이 기본 성격과 함께 만든다
  // 신고 #71: '월경·임신 기록'이 인물 위키 설정 깊숙이 있어 꺼진 줄 몰랐다 → 성인 묶음에 바로(인물 위키 설정 값을 그대로 바꿈)
  { const cycRow = h("div", { class: "rb-srow", id: "rb-mem-cycle-row", hidden: true }); memOptions.append(cycRow);
    if (M.flow) (async () => {
      const st = tracked(ctx, await M.flow.settings()); if (st.status().blocked) return;
      const raw = st.rawSnapshot(), on0 = raw?.sexualDesireEnabled === true && raw?.features?.openness?.cycle === true;
      replace(cycRow, h("span", { class: "t" }, h("span", null, "월경·임신 기록", aiTag("cycle")), h("small", null, "여성 인물의 월경 주기를 이야기 날짜로 추적하고, 피임 없는 관계 시 임신 여부를 계산해 인물 위키 성인 탭에 기록해요.")),
        switchEl(on0, { label: "월경·임신 기록", onChange: (v, el) => { setSwitch(el, v); try { st.update((x) => { x.features ??= {}; x.features.openness ??= {}; x.features.openness.cycle = v; if (v) x.sexualDesireEnabled = true; }); ctx.toast(v ? "월경·임신 기록을 켰어요. 다음 응답부터 따라가요." : "월경·임신 기록을 껐어요."); } catch (e) { fail(ctx)(e); } } }));
      cycRow.hidden = false;
    })().catch(() => {}); }
  { const r = adultSeedRow(ctx); if (r) r.dataset.memOnly = "1"; memOptions.append(r); }   // 2.2.6 처음 등장 때 성인 항목 무작위로(누르면 설정 창, 기본 꺼짐)
  { const r = genreLoreRow(ctx); if (r) r.dataset.memOnly = "1"; memOptions.append(r); }   // 0.4.0 성적 취향 장르 로어
  // 숫자 칸(기억 넣기 토큰·대화 기록 한도)은 맨 아래(2.1.5). 리수폿 일괄 사용은 리수폿 화면에 있어 여기선 뺐다.
  memOptions.append(h("div", { class: "rb-srow rb-mem-tokens", id: "rb-mem-tokens" }, h("span", { class: "t" }, "기억 넣기 토큰", h("small", null, "응답마다 넣는 기억의 양이에요. ‘인물 기억’은 등장인물 몫, ‘전체 상한’은 부가 정보까지 합친 최대치예요. 너무 크면 비용이 늘고 앞내용을 놓칠 수 있어요.")),
    h("div", { class: "rb-mem-tokpair", style: "display:flex;gap:8px;flex-wrap:wrap" },
      num("인물 기억", () => inj.targetTokens ?? 2000, (s, v) => { s.inject ??= {}; s.inject.targetTokens = v; if ((s.inject.capTokens ?? 0) < v) s.inject.capTokens = v; }, { min: 200, max: 100000, step: 100, def: 2000 }),
      num("전체 상한", () => inj.capTokens ?? 8000, (s, v) => { s.inject ??= {}; s.inject.capTokens = Math.max(v, s.inject.targetTokens ?? 0); }, { min: 200, max: 100000, step: 100, def: 8000 }))));
  // 2.2.0 자동 기록 입력 예산(인물 위키 설정 값 writerInputBudgetTokens)은 ‘기억 넣기 토큰’ 바로 밑. 인물 위키 설정을 읽을 수 있을 때만 보인다.
  const budgetRow = h("div", { class: "rb-srow rb-mem-wbudget", id: "rb-mem-wbudget", hidden: true });
  memOptions.append(budgetRow);
  if (M.flow) (async () => {
    const st = tracked(ctx, await M.flow.settings());
    if (st.status().blocked) return;
    const inp = h("input", { class: "rb-input", type: "number", min: 1000, max: 1000000, step: 1000, value: st.rawSnapshot().writerInputBudgetTokens ?? 48000, "aria-label": "자동 기록 입력 예산(토큰)", style: "width:120px",
      onChange: (e) => { const n = Math.min(1000000, Math.max(1000, Math.round(Number(e.target.value) || 48000))); e.target.value = n; try { st.update((x) => { x.writerInputBudgetTokens = n; }); } catch (er) { fail(ctx)(er); } } });
    replace(budgetRow, h("span", { class: "t" }, "자동 기록 입력 예산", defHint(96000, "토큰"), h("small", null, "인물 위키 자동 기록이 한 번에 읽는 글의 양(토큰)이에요. 기본값이면 충분해요.")), inp);
    budgetRow.hidden = false;
  })().catch(() => {});
  memOptions.append(h("div", { class: "rb-srow rb-mem-trimlimit", id: "rb-mem-trimlimit" }, h("span", { class: "t" }, "대화 기록 한도", h("small", null, "‘옛 대화 자르기’가 작동하는 기준(토큰)이에요. 리스 최대 컨텍스트가 더 작으면 리스 한도를 따라요.")),
    num("토큰", () => inj.trimLimit ?? 120000, (s, v) => { s.inject ??= {}; s.inject.trimLimit = v; }, { min: 8000, max: 2000000, step: 1000, def: 120000 })));
  memOptions.append(    orow("자른 자리에 줄거리 남기기", "자른 옛 대화 자리에 장면 요약을 시간순으로 넣어 줄거리를 이어 줘요.", inj.trimStory !== false, (i, v) => { i.trimStory = v; }));

  return { memorySettings, memOptions };
}

// Erosync 한 줄 카드: 인물 관계도 줄과 같은 모양. 누르면 켜기·설정 화면(page "erosync")
// 장기 기억 머리(파일 내보내기·불러오기는 인물 위키의 ‘더보기’로 옮겼다)
function memHead() {
  return pageHead("장기 기억");
}

// 리수폿 한 줄 카드(2.0.0): Erosync 줄과 같은 모양. 누르면 리수폿 화면(page "pot": 개요·설정·자동 기록·고급)
function potRow(ctx, m, redraw) {
  return h("button", { type: "button", class: "rb-card bordered rb-srow rb-me-entry", id: "rb-mem-go-pot", "data-tour": "mem-pot", onClick: () => { m.page = "pot"; redraw(); } },
    h("span", { class: "rb-mem-av rb-me-av sm", "aria-hidden": "true" }, icon("book", 18)),
    h("span", { class: "t" }, "인물 위키 설정", h("small", null, "응답마다 인물 위키를 자동으로 쌓아요. 무엇을 얼마나 자세히 기억할지(추적 수준·기능 카드)는 ‘설정’ 탭, 기록에 쓸 AI 모델·인물 추적·저장 위치·되돌리기는 ‘고급’ 탭에서 바꿔요.")),
    h("span", { class: "go", "aria-hidden": "true" }, icon("chevron", 16)));
}
function erosyncRow(ctx, m, redraw) {
  if (!ctx.erosync) return null;
  return h("button", { type: "button", class: "rb-card bordered rb-srow rb-me-entry", id: "rb-mem-go-erosync", onClick: () => { m.page = "erosync"; redraw(); } },
    h("span", { class: "rb-mem-av rb-me-av sm", "aria-hidden": "true" }, icon("shield", 18)),
    h("span", { class: "t" }, "NSFW 설정", h("small", null, `${ctx.erosync.on() ? "켜져 있어요." : "꺼져 있어요."} 인물의 성향·관계·목표를 분석해 다음 응답의 장면 계획을 세워요.`)),
    h("span", { class: "go", "aria-hidden": "true" }, icon("chevron", 16)));
}

// 2.2.0 B안 칸 단추 + 패널. 고른 칸은 m.memTab에 기억(없는 칸이면 첫 칸).
function memTabs(m, list, panels) {
  const cur = list.some(([k]) => k === m.memTab) ? m.memTab : list[0][0];   // 채팅 없을 때 '기록'을 골라 뒀어도 기억은 그대로 둔다
  const btns = list.map(([k, l]) => h("button", { type: "button", role: "tab", id: `rb-mem-tab-${k}`, class: "rb-mem4-tab", "aria-selected": String(cur === k), onClick: () => pick(k) }, l));
  const pick = (k) => { m.memTab = k; btns.forEach((b, i) => b.setAttribute("aria-selected", String(list[i][0] === k))); for (const [id, el] of Object.entries(panels)) el.hidden = id !== k; };
  for (const [id, el] of Object.entries(panels)) { el.setAttribute("role", "tabpanel"); el.dataset.memtab = id; el.hidden = id !== cur; }
  return { tabs: h("div", { class: "rb-mem4-tabs", role: "tablist", "aria-label": "장기 기억 칸" }, ...btns), panels: Object.values(panels) };
}

export async function renderMemoryHome(ctx, host, { redraw, startSub = null }) {
  const m = mem(ctx), M = ctx.memory;
  // 열린 채팅 확인(호스트 왕복)을 안내·모드 막대 읽기와 동시에 시작한다(1.8.3 속도). 위치가 같으면 직전 값을 바로 쓴다.
  const curP = Promise.resolve().then(() => (M.switches.peekCurrent ? M.switches.peekCurrent({ onChange: () => { if (ctx.state.tab === "memory" && mem(ctx) === m) redraw(); } }) : M.switches.currentChat()));
  curP.catch(() => {});
  await maybeAskBardWiki(ctx).catch(() => {});
  const modeHost = h("div");
  await renderModeBar(ctx, modeHost, { redraw });  // 간단 모드에서는 저장소를 자동으로 맞추기만 한다
  const cur = await curP;
  const embedBar = await embedBanner(ctx, redraw).catch(() => null);
  if (!cur) {
    if (m.openLore) { m.openLore = false; ctx.toast("주입 로어는 채팅마다 따로예요. 고칠 채팅을 먼저 열어 주세요."); }
    m.detailJump = null; m.homeSub = null;   // 채팅이 없으면 찾기에서 고른 안쪽 화면은 버린다(나중에 엉뚱하게 열리지 않게)
    // 열린 채팅이 없어도 전체 설정(기억 옵션·임베딩·프롬프트·고급)은 바꿀 수 있다
    const idx0 = await M.store.getIndex();
  const { memorySettings, memOptions } = await settingsCards(ctx, M, idx0, redraw);
    const gHost = h("div");
    if (ctx.prefs.advanced) {
      const body = h("div");
      await renderGlobalSettings(ctx, body, { redraw, bare: true }).catch(() => {});
      organizeAdv(body);
      gHost.append(h("section", { class: "rb-mem-folds", "aria-label": "고급" }, h("h3", { class: "rb-h3" }, "고급"),
        h("details", { class: ["rb-card", "bordered", "rb-mem-grp"], dataset: { g: "store" } }, h("summary", null, h("span", { class: "t" }, h("b", null, "고급: 기록·기억 넣기 세부 설정"), h("small", null, "저장소·분석·넣기·임베딩·가져오기")), h("span", { class: "go", "aria-hidden": "true" }, icon("chevron", 16))), h("div", { class: "rb-mem-foldbody" }, body))));
    }
    // 2.2.0: 채팅이 없어도 같은 칸 나누기(한눈에·옵션·설정). 기록 칸은 채팅이 있어야 해서 뺀다.
    const empty = emptyState({ icon: "brain", title: "열린 채팅이 없어요", text: "채팅을 열면 그 채팅의 기억을 보여 줘요. 설정은 채팅 없이도 바꿀 수 있어요.",
      actions: [{ label: "다른 채팅 보기", icon: "list", onClick: () => { m.page = "bots"; redraw(); } }] });
    if (ctx.ui2) { const kit = h("div", { class: "rb-mem-kit" }); replace(host, kit); mountMemoryHome(ctx, kit, { empty: true, otherChats: () => { m.page = "bots"; redraw(); } }); return; }
    const { tabs: tabRow, panels: panelEls } = memTabs(m, [["glance", "한눈에"], ["opt", "설정"]], {
      glance: h("div", { class: "rb-mem4-col" }, empty),
      opt: setPanel(memOptions, memorySettings, [potRow(ctx, m, redraw), erosyncRow(ctx, m, redraw), gaugeMultCard(ctx)], ctx.prefs.advanced ? gHost : advFold(ctx, "memory", true), ctx),
    });
    return replace(host, h("div", { class: "rb-mem3 rb-mem4-wrap" }, h("div", { class: "rb-mem2-main rb-mem4" }, memHead(ctx, redraw), embedBar, tabRow, ...panelEls)));
  }
  // 찾기에서 위키·세계·상황·시간선을 골랐으면(crail.js → index.js가 m.detailJump로 넘김) 지금 채팅의 그 칸으로 바로 간다(2.5.0)
  if (m.detailJump) {
    // 세계 기록이 꺼져 있어도 세계로 간다: 캘린더·여파·일과는 그대로 보이고, 켜는 곳(설정 열기)도 거기 있다. 예전엔 말없이 인물로 보냈다
    const tab = m.detailJump; m.detailJump = null;
    m.botId = cur.chaId; m.chatIndex = cur.ti; m.tab = tab; m.personKey = ""; m.page = "detail";
    return redraw();
  }
  // 채팅 본문은 느릴 수 있으므로 화면을 먼저 그리고, 백필 분석용 데이터는 백그라운드에서 읽는다.
  const cacheKey = `${cur.chaId}:${cur.chatId}:${cur.ci}:${cur.ti}`;
  const hasCachedPlan = m.homeChatPlan?.key === cacheKey && Date.now() - m.homeChatPlan.t < 20000;
  const cachedPlan = hasCachedPlan ? m.homeChatPlan.plan : null;
  let chatPromise = Promise.resolve(null);
  if (!hasCachedPlan) {
    if (m.homeChatPromise?.key === cacheKey) chatPromise = m.homeChatPromise.promise;
    else {
      chatPromise = readChat(ctx.api, cur.ci, cur.ti).catch(() => null);
      m.homeChatPromise = { key: cacheKey, promise: chatPromise };
    }
  }
  const [sw, idx, folder] = await Promise.all([M.switches.state(cur.chaId, cur.chatId), M.store.getIndex(), M.store.getFolder(cur.chaId, cur.chatId).catch(() => null)]);
  const caps = M.capabilities(M.backend(idx.settings).id), msgs = [];
  if (!hasCachedPlan) chatPromise.then((loaded) => {
    if (!loaded) return;
    const loadedMsgs = loaded.message ?? [];
    const nextPlan = caps.analyze && M.runner ? M.runner.planBackfill(loadedMsgs, { from: 0, to: Math.max(0, loadedMsgs.length - 1), size: idx.settings?.backfillBatch, holdLast: holdOf(idx) }, folder) : null;
    m.homeChatPlan = { key: cacheKey, plan: nextPlan, t: Date.now() };
    if (m.homeChatPromise?.key === cacheKey) m.homeChatPromise = null;
    if (!(ctx.state.tab === "memory" && mem(ctx) === m)) return;
    // 2.2.23 성능: 개수가 나오면 그 숫자·버튼 글자만 바꾼다(예전엔 화면 전체를 한 번 더 그렸다). 자리를 못 찾으면 예전처럼 다시 그린다
    const nb = ctx.win?.querySelector?.('[data-num="todo"] b'), ab = ctx.win?.querySelector?.("#rb-mem-analyze > span");
    // 2.4.0: 할 일 줄이 '다 됨'인데 미처리가 나오면(또는 그 반대) 줄 전체가 바뀌어야 해서 다시 그린다
    const okLine = ctx.win?.querySelector?.(".rb-mh-todo.is-ok, .rb-mh-todo.is-info");
    if (okLine && okLine.classList.contains("is-ok") === !!nextPlan?.todo) return redraw();
    if (nb && ab && nextPlan) { nb.textContent = String(nextPlan.todo); if (!ab.closest(".rb-mem-fill")) ab.textContent = nextPlan.todo ? `지난 대화 분석 · ${nextPlan.todo}개` : "다시 분석"; } else redraw();
  }).catch(() => {});
  const botCfg = idx.bots[cur.chaId] ?? {}, last = M.injector?.lastRequest?.() ?? null;
  const on = sw.memory.on;

  const setOn = async (v) => {
    try { await M.switches.setMemory(cur.chaId, v, cur.chatId); if (v) await M.store.updateIndex((i) => { const b = i.bots[cur.chaId]; if (b) { b.paused = false; b.fails = 0; } }); if (v) maybePromptIntro(ctx); ctx.toast(v ? "이 채팅에서 기억을 켰어요. 다음 응답부터 기록돼요." : "이 채팅에서 기억을 껐어요."); } catch (e) { fail(ctx)(e); }
    redraw();
  };
  // 상태 카드: 꺼짐 / 문제(연속 실패로 멈춤) / 준비 중(아직 요청 없음·안 넣음) / 사용 중
  let status;
  const chatLabel = `${cur.botName || "이름 없는 캐릭터"} · ${cur.chatName || "이 채팅"}`;
  if (!on) status = statusCard("off", `${chatLabel} · ${sw.memory.reason === "chat-off" ? "이 채팅에서는 꺼 두었어요." : sw.memory.reason === "bot-off" ? "이 봇의 모든 채팅에서 꺼 두었어요." : "기억이 꺼져 있어요."}`);
  else if (botCfg.paused) status = statusCard("err", "연속으로 실패해서 자동 기록이 멈췄어요.", { label: "다시 켜기", kind: "primary", onClick: () => setOn(true) });
  else {
    const line = injectLine(last, last ? hhmm(last.at) : "", injectReasonText(last?.reason));
    status = statusCard(last?.injected ? "on" : "prep", line);   // 2.4.0: 채팅 이름은 머리 카드 제목에
  }

  // 지난 대화 분석 (미처리만)
  const plan = caps.analyze && M.runner ? cachedPlan : null;
  const prog = h("div"); bfAttach(bfKey(cur.ci, cur.ti), prog);   // 분석 중에 화면을 다시 열어도 진행 표시를 잇는다
  const bfk = bfKey(cur.ci, cur.ti);
  const busyNote = () => { if (!bfRunning(bfk)) return false; ctx.toast("이미 분석하고 있어요. 진행 칸에서 일시정지하거나 취소할 수 있어요."); return true; };
  const analyze = async () => {
    if (busyNote()) return;   // 신고 #320-3: 도는 중에 또 누르면 같은 구간을 두 번 분석했다
    let activeChat = null, activeMsgs = [], activePlan = plan;
    if (!activePlan || !activePlan.todo) {
      activeChat = await chatPromise;
      if (!activeChat) activeChat = await readChat(ctx.api, cur.ci, cur.ti).catch(() => null);
      activeMsgs = activeChat?.message ?? [];
      activePlan = activeChat && M.runner ? M.runner.planBackfill(activeMsgs, { from: 0, to: Math.max(0, activeMsgs.length - 1), size: idx.settings?.backfillBatch, holdLast: holdOf(idx) }, folder) : activePlan;
    } else {
      activeChat = await readChat(ctx.api, cur.ci, cur.ti).catch(() => null);
      activeMsgs = activeChat?.message ?? [];
    }
    let redo = false;
    if (!activePlan?.todo) {
      // 새로 분석할 응답이 없어도, 눌렀다면 처음부터 다시 분석할지 묻는다
      const all = activeMsgs.length && M.runner ? M.runner.planBackfill(activeMsgs, { from: 0, to: Math.max(0, activeMsgs.length - 1), all: true, size: idx.settings?.backfillBatch }, folder) : null;
      if (!all?.total) return ctx.toast("분석할 AI 응답이 없어요.");
      const again = await confirmDialog(ctx.win, { title: "미분석 응답이 없어요", body: `AI 응답 ${all.total}개가 모두 분석돼 있어서 전체를 다시 분석해요. 호출 ${all.calls}회 · 대략 ${all.tokens.toLocaleString()} 토큰이 들어요. 기존 기록은 지워지지 않고, 새로 확인된 내용이 더해지거나 바뀔 수 있어요.`, ok: "전체 분석" });
      if (!again) return;
      redo = true;
    } else {
      const ok = await confirmDialog(ctx.win, { title: "지난 대화 분석", body: `아직 기억에 없는 답변 ${activePlan.todo}개를 AI가 읽고 기억으로 정리해요. 이미 쌓인 기억은 그대로예요. AI를 ${activePlan.calls}번 부르고, 약 ${activePlan.tokens.toLocaleString()} 토큰을 써요.`, ok: "분석하기" });
      if (!ok) return;
    }
    if (busyNote()) return;   // 확인 창을 띄운 사이 다른 단추로 시작했을 때
    const ctrl = new AbortController(), manualStep = false;
    try {
      const r = await bfRun(bfKey(cur.ci, cur.ti), ctrl, prog, (onProgress, control) => M.runner.backfill(cur.ci, cur.ti, { from: 0, to: Math.max(0, activeMsgs.length - 1) }, { signal: ctrl.signal, redo, onProgress, control }), { step: manualStep });
      ctx.toast(`지난 대화 분석이 끝났어요${r.server ? " (서버)" : ""} (${r.total - r.failed.length}/${r.total}).${r.reasons?.length ? ` 실패 이유: ${r.reasons[0]}` : ""}${r.failed.length ? " 다시 분석하면 실패한 것만 이어서 해요." : ""}`, r.failed.length ? { error: true } : undefined);
    } catch (e) { fail(ctx)(e); }
    redraw();
  };
  const openDetail = (tab = "people") => { m.botId = cur.chaId; m.chatIndex = cur.ti; m.tab = tab; m.personKey = ""; m.page = "detail"; redraw(); };
  const u = usageOf(folder, last?.manifest);

  // ── 2.4.0 머리 카드: 채팅 이름·사용 스위치·숫자 4개(인물·저장된 기록·이번에 넣음·미처리)·할 일 줄 ──
  const onSw = switchEl(on, { label: "이 채팅에서 사용", onChange: (v, el) => { setSwitch(el, v); setOn(v); } });
  const rel = castAll(folder ?? {});   // 12-23: 12명에서 자르지 않고 전부
  const num = (n, lab, key) => h("div", { class: "rb-hnum", "data-num": key }, h("small", null, lab), h("b", null, String(n)));
  const uSum = USAGE_KINDS.reduce((n, [k]) => n + u[k], 0);
  const bar = uSum ? h("div", { class: "rb-mbar", role: "img", title: USAGE_KINDS.filter(([k]) => u[k]).map(([k, l]) => `${l} ${u[k]}`).join(" · "), "aria-label": USAGE_KINDS.map(([k, l]) => `${l} ${u[k]}건`).join(", ") }, USAGE_KINDS.filter(([k]) => u[k]).map(([k]) => h("i", { class: `u-${k}`, style: `flex:${u[k]}` }))) : null;

  // ── 큰 버튼 하나 + 바로가기 4칸 ──
  // 2.2.25: 새 기능(종족·기후·옷차림 등)이 생기기 전에 기록한 채팅이면 버튼을 노랗게 — 누르면 AI 한 번으로 빈칸을 채우고, 미처리 기록이 있으면 이어서 분석
  const gaps = folder && needsManualFill(cur.chaId, cur.chatId, idx.settings?.inject ?? {}) ? featureGaps(folder, idx.settings?.inject ?? {}) : [];   // 2.5.7 저절로 채우니, 그게 실패했거나 꺼졌을 때만 할 일로 띄운다
  const fillGaps = async () => {
    if (busyNote() || FILLING.has(bfk)) return;
    FILLING.add(bfk);
    try {
      ctx.toast(`빈칸 채우는 중 · ${gaps.map((g) => g.label).join("·")}`);
      const chat = await readChat(ctx.api, cur.ci, cur.ti).catch(() => null), ch = await readChar(ctx.api, cur.ci, cur.ti).catch(() => null);
      const changed = await fillFeatures(ctx.api, M.store, { chaId: cur.chaId, chatId: cur.chatId, chat, folder, gaps, bot: botContext(ch, Object.values(folder?.wiki?.documents ?? {}).filter((d) => d?.type === "Character")) });
      ctx.toast(changed.length ? `채웠어요 · ${changed.slice(0, 6).join(", ")}${changed.length > 6 ? " …" : ""}` : "이야기에서 찾을 만한 게 없었어요. 다음 응답부터 기록돼요.");
      M.nameLinks?.invalidate?.(); FILLING.delete(bfk);
      if (plan?.todo > 0) return analyze(); redraw();
    } catch (e) { fail(ctx)(e); } finally { FILLING.delete(bfk); }
  };
  const bigAct = caps.analyze && M.runner && gaps.length
    ? (() => { const b = btn(plan?.todo ? `빈칸 채우고 분석 · ${plan.todo}개` : "빈칸 채우기", { kind: "primary", icon: "sparkle", onClick: fillGaps, id: "rb-mem-analyze", title: "비어 있는 칸을 지금까지의 이야기로 채워요(AI 1번)" }); b.classList.add("rb-mem-fill"); return b; })()
    : caps.analyze && M.runner
    ? btn(plan?.todo ? `지난 대화 분석 · ${plan.todo}개` : "다시 분석", { kind: "primary", icon: "sparkle", onClick: analyze, id: "rb-mem-analyze" })
    : btn("기록 보기", { kind: "primary", icon: "brain", onClick: () => openDetail(), id: "rb-mem-analyze" });
  bigAct.classList.add("rb-mh-act");
  // 할 일 줄: 꺼짐 > 멈춤 > 새 기능 빈칸 > 미처리 > 다 됨
  const todoKind = !on ? "off" : botCfg.paused ? "err" : gaps.length ? "warn" : plan?.todo ? "info" : "ok";
  const todoText = { off: "기억이 꺼져 있어요. 켜면 다음 응답부터 기록해요.", err: "연속으로 실패해서 자동 기록이 멈췄어요.", warn: `${gaps.map((g) => g.label).join("·")} 칸을 저절로 채우지 못했어요. 눌러서 채울 수 있어요.`, info: `아직 기억으로 옮기지 않은 답변이 ${plan?.todo ?? 0}개 있어요. 누르면 AI가 읽고 정리해요.`, ok: plan ? "모든 응답이 분석됐어요." : "응답마다 자동으로 기록해요." }[todoKind];
  const todoAct = todoKind === "err" ? btn("다시 켜기", { kind: "primary", onClick: () => setOn(true) }) : todoKind === "off" ? null : bigAct;
  const statusBox = h("section", { class: "rb-card bordered rb-mem-statuscard rb-mh" },
    h("div", { class: "rb-mh-l" },
      h("small", { class: "rb-mh-k" }, "지금 채팅"),
      h("h2", { class: "rb-mh-title" }, cur.botName || "이름 없는 캐릭터", h("span", null, ` · ${cur.chatName || "이 채팅"}`)),
      h("div", { class: "rb-mem-statushead rb-mh-stat" }, status, onSw)),
    h("div", { class: "rb-mh-r" },
      h("div", { class: "rb-hnums rb-mem-nums rb-mh-nums" }, num(rel.length, "인물", "people"), num(u.total, "저장된 기록"), num(last?.injected ? u.used : 0, "이번에 넣음"), num(plan ? plan.todo : "–", "미처리", "todo")),
      bar,
      h("div", { class: `rb-mh-todo is-${todoKind}` }, h("i", { class: "rb-mh-dot", "aria-hidden": "true" }), h("span", { class: "t" }, todoText), todoAct),
      embedBar ? (embedBar.classList.add("rb-mh-embed"), embedBar) : null));

  ensureFailLogStyle();
  let failCount = 0, failLast = "";
  try { const fl = M.failLog ? await M.failLog.list() : []; failCount = fl.length; failLast = fl[0] ? `${fl[0].area} · ${fl[0].title}` : ""; } catch { /* 목록 없이 */ }
  // 도구 6개(2.4.0): 흩어진 버튼을 한곳에. 실패·전체 기록은 '기록 로그' 하나로(메뉴에서 고름)
  const toolList = [], entList = [];   // 12-20 새 UI(ctx.ui2.memoryHome)에 넘길 데이터
  const tool = (ic, k, name, sub, onClick, id, badge) => (toolList.push({ icon: ic, name, sub, open: onClick, id, badge }), h("button", { type: "button", class: "rb-card bordered rb-mh-tool", style: `--k:${k}`, onClick, id }, h("span", { class: "ico", "aria-hidden": "true" }, icon(ic, 18)), h("span", { class: "t" }, h("b", null, name), h("small", null, sub)), badge ? h("span", { class: "rb-mem-failn" }, String(badge)) : null));
  let logsBtn = null;
  const openLogs = (e) => {
    if (!M.eventLog) return openFailLog(ctx).then(() => redraw()).catch(fail(ctx));
    openMenu(ctx.win, (e?.currentTarget?.isConnected ? e.currentTarget : null) ?? logsBtn, [
      { label: `실패 기록${failCount ? ` · ${failCount}건` : ""}`, icon: "alert", onClick: () => openFailLog(ctx).then(() => redraw()).catch(fail(ctx)) },
      { label: "전체 기록 (디버깅)", icon: "list", onClick: () => openEventLog(ctx).catch(fail(ctx)) }]);
  };
  logsBtn = M.failLog ? tool("alert", "#ff6b81", "기록 로그", failCount ? `실패 ${failCount}건 · ${failLast}` : "기억이 안 쌓일 때 이유 보기", openLogs, "rb-mem-failbtn", failCount) : null;
  const shortcuts = h("section", { class: "rb-mem-short rb-mh-tools", "aria-label": "도구" },
    tool("list", "#6f9dff", "상황 기록", "장면마다 누가·어디서", () => openDetail("scenes"), "rb-mem-go-detail"),
    tool("edit", "#b48cff", "기록 고치기", "틀린 기억을 고치거나 지우기", () => openEditAll(ctx, M, cur).then(redraw).catch(fail(ctx)), "rb-mem-go-editall"),
    tool("split", "#3fcfa6", "갈래 보기", "나눠진 채팅끼리 비교", () => ctx.go("branches"), "rb-mem-go-branches"),
    tool("image", "#e98bd6", "카드로 만들기", "기억 카드로 내보내기", () => ctx.go("cards"), "rb-mem-go-cards"),
    tool("message", "#ff8a5c", "다른 채팅", "다른 봇·채팅의 기억 보기", () => { m.page = "bots"; redraw(); }, "rb-mem-go-bots"),
    tool("sparkle", "#f5c451", "기억 돌보기", "겹친 기억·빈칸 정리", () => openCare(ctx, M, cur).then(redraw).catch(fail(ctx)), "rb-mem-go-care"),
    ctx.openRuneDoctor ? tool("search", "#7fd1ff", "루네 점검", "잘 안 될 때 AI가 원인 찾기", () => ctx.openRuneDoctor({ focus: "general" }).catch(fail(ctx)), "rb-mem-go-rune") : null,   // 12-10
    logsBtn ?? tool("help", "#9b8cff", "루네에게 묻기", "기억에 대해 묻기", () => openAsk(ctx).catch(fail(ctx)), "rb-mem-go-ask"));

  // 인물 카드(호감 막대). 누르면 그 인물 위키로
  const openPerson = (name) => { m.botId = cur.chaId; m.chatIndex = cur.ti; m.tab = "people"; m.personKey = String(name).toLowerCase().replace(/\s+/g, ""); m.page = "detail"; redraw(); };
  const hue = (t) => { const pc = tonesOf(colorOf(folder, t)?.c); if (pc) return pc.hue; let x = 0; for (const c of String(t)) x = (x * 31 + c.codePointAt(0)) % 360; return x; };   // 2.4.0 퍼스널 컬러가 있으면 그 색
  const pcard = (n) => h("button", { type: "button", class: "rb-card bordered rb-mh-pp", onClick: () => openPerson(n.name), title: n.sum || n.name },
    h("span", { class: "a", "aria-hidden": "true", style: `--h:${hue(n.name)}` }, [...String(n.name)][0] ?? "?"),
    h("b", null, n.name), h("small", null, `${String(n.uLabel || "").split(" · ")[0]} · ${n.aff}`),
    h("span", { class: "rb-mh-gb", role: "img", "aria-label": `호감 ${n.aff}` }, h("i", { style: `width:${Math.max(0, Math.min(100, n.aff))}%` })));
  const peopleCards = (list) => list.length ? h("div", { class: "rb-mh-ppl" }, list.map(pcard)) : h("p", { class: "rb-muted rb-mh-empty" }, "인물이 쌓이면 여기에 보여요.");
  // 이 채팅 빠른 설정(전체 설정 값) — 자주 바꾸는 세 개
  const { S: QS, save: qSave, saveQuiet: qQuiet } = builders(ctx, idx, redraw, "");
  const qi = QS.inject ?? {};
  const qrow = (title, v0, set, full = false) => h("div", { class: "rb-mh-q" }, h("span", { class: "t" }, title),
    switchEl(v0, { label: title, onChange: (v, el) => { setSwitch(el, v); const fn = (st) => { st.inject ??= {}; set(st.inject, v); }; full ? qSave(fn) : qQuiet(fn, el, v); } }));
  const quick = h("section", { class: "rb-card bordered rb-mh-card rb-mh-qs" }, h("h3", null, "빠른 설정"),
    qrow("장면 상태창 (응답 아래)", qi.scenePanel !== false, (o, v) => { o.scenePanel = v; }),
    qrow("캐릭터 상태창 (이름 누르기)", qi.nameLinks !== false, (o, v) => { o.nameLinks = v; }),
    qrow("세계 탭", qi.world === true, (o, v) => { o.world = v; }, true));

  // 2.4.0: 위키 칸 입구 — 인물 위키는 크게(강조색), 나머지는 아이콘 단추
  const wgo = (ic, k, name, sub, onClick, id, off = false) => (entList.push({ icon: ic, name, sub: off ? "설정에서 ‘세계 탭’을 켜면 모여요" : sub, open: onClick, id, off }), h("button", { type: "button", class: ["rb-card", "bordered", "rb-mh-wbtn", off && "is-off"], style: `--k:${k}`, onClick, id },
    h("span", { class: "ico", "aria-hidden": "true" }, icon(ic, 20)), h("span", { class: "t" }, h("b", null, name), h("small", null, off ? "설정에서 ‘세계 탭’을 켜면 모여요" : sub)), h("span", { class: "go", "aria-hidden": "true" }, icon("chevron", 16))));
  // '나' 한 줄 카드 (1.8.3): 다른 인물들이 나를 어떻게 기억하는지
  const meRow = wgo("character", "#ff8a5c", "나에 대한 기억", "다른 인물이 나를 보고 부르는 법", () => { m.page = "me"; redraw(); }, "rb-mem-go-me");

  // 인물 위키 들어가기(인물 칸 맨 앞)
  const wikiRow = h("button", { type: "button", class: "rb-mh-wiki", id: "rb-mem-go-wiki", onClick: () => openDetail("people") },
    h("span", { class: "ico", "aria-hidden": "true" }, icon("character", 26)),
    h("span", { class: "t" }, h("b", null, "인물 위키 열기"), h("small", null, `인물 ${rel.length}명 · 성격·마음·관계·목표·기억을 문서로 봐요`)),
    h("span", { class: "go", "aria-hidden": "true" }, icon("chevron", 20)));

  // 인물 관계도 한 줄 카드 (1.9.3): '나에 대한 기억' 바로 아래. 누르면 관계도 탭으로 바로
  const npcN = Object.values(folder?.people ?? {}).filter((p) => p && String(p.name).toLowerCase().replace(/\s+/g, "") !== "{{user}}" && (p.records ?? []).some((r) => !r.orphan)).length;
  const mapRow = wgo("network", "#e98bd6", "인물 관계도", npcN ? `${npcN}명의 거리와 관계` : "인물이 쌓이면 보여요", () => ctx.go("relmap"), "rb-mem-go-relmap-row");

  const { memorySettings, memOptions } = await settingsCards(ctx, M, idx, redraw, cur, sw);

  // ── 고급: 한 줄씩 접은 묶음. PC에서는 기억 방식을 접지 않고 오른쪽 맨 위에 둔다 ──
  const wide = (ctx.win?.ownerDocument?.defaultView?.innerWidth ?? 1280) >= 1000;
  const fold = (g) => h("details", { class: ["rb-card", "bordered", "rb-mem-grp", g.danger && "is-danger"], dataset: { g: g.id }, onToggle: (e) => { if (e.target.open) g.onOpen?.(); } },
    h("summary", null, h("span", { class: "t" }, h("b", null, g.title), h("small", null, g.sub)), h("span", { class: "go", "aria-hidden": "true" }, icon("chevron", 16))), h("div", { class: "rb-mem-foldbody" }, ...g.kids));
  // 2.2.0: 설정 칸을 옵션 칸으로 합침. 기억 방식은 플러그인 기본(화면에서 뺌, renderModeBar는 저장소 맞추기만),
  // 자동 기록·인물 추적은 리수폿에 있어 뺌, 저장·기록·대화에 넣기 + 세부 설정은 ‘고급: 기록·기억 넣기 세부 설정’ 하나로.
  // 신고 #320-18: 간단 모드에서 ‘기록·기억 넣기 세부’를 누르면 거의 빈 창이 떴다 → 누를 때 만들어 어느 모드에서나 내용을 보인다(화면을 그릴 때마다 만들지도 않는다)
  const makeAdv = () => {
    const gs = advancedGroups(ctx, { cur, idx, redraw }), by = Object.fromEntries(gs.map((g) => [g.id, g]));
    const merged = { id: "store", title: "고급: 기록·기억 넣기 세부 설정", sub: "분석 시점·모델·넣는 항목·로어·추적 수준·기능 카드", kids: [...(by.store?.kids ?? []), ...(by.more?.kids ?? [])], onOpen: by.more?.onOpen };
    const el = h("section", { class: "rb-mem-folds", "aria-label": "고급" }, h("h3", { class: "rb-h3" }, "고급"), ...[merged, by.diag, by.danger].filter(Boolean).map(fold));
    const sb = el.querySelector(".rb-mem-grp[data-g=store] .rb-mem-foldbody"); if (sb) organizeAdv(sb);
    return el;
  };
  void modeHost; void wide;

  // 2.2.0 B안: 상태·분석은 늘 위, 아래는 [한눈에 · 기록 · 옵션 · 설정] 칸. 리수폿·Erosync는 옵션 칸.
  const recAll = recentOf(folder, 12);
  // 오른쪽 아래 알림의 '이유 보기'로 열렸으면 그 항목을 바로 띄운다
  const pendingReason = takePendingReason();
  if (pendingReason) setTimeout(() => openFailLog(ctx, { focus: pendingReason }).catch(() => {}), 80);
  const recFull = h("section", { class: "rb-card bordered rb-mem-recentbox rb-mem-recfull" }, h("div", { class: "rb-mem-rechead" }, h("b", null, "최근 기록"), recAll.length ? h("button", { type: "button", class: "rb-textlink", onClick: () => openDetail() }, "전체 보기") : null),
    h("ul", { class: "rb-mem-reclist rb-mem-recent" }, recAll.length
      ? recAll.map((r) => h("li", { class: "rb-mem-rec" }, h("div", { class: "txt" }, h("div", null, h("b", null, r.who), " ", r.act), h("div", { class: "rb-muted" }, at(r.at))), gradeBadge(r.g),
          // 신고 #49: 최근 기록에서 바로 고치기(인물 화면의 '수정'과 같은 저장)
          r.id ? h("button", { type: "button", class: "rb-textlink", "data-rec-edit": r.id, onClick: async () => {
            const v = await promptDialog(ctx.win, { title: "기록 수정", label: "행동 (80자)", value: r.act, ok: "저장" }); if (!v) return;
            try { await M.store.updateFolder(cur.chaId, cur.chatId, (f) => { const p = Object.values(f.people ?? {}).find((x) => (x.key ?? x.name) === r.key); const x = p?.records?.find((y) => y.id === r.id); if (x) { x.act = String(v).slice(0, 80); x.user = true; } }); ctx.toast("고쳤어요."); } catch (e) { fail(ctx)(e); }
            redraw(); } }, "수정") : null))
      : h("li", { class: "rb-muted" }, "아직 쌓인 기록이 없어요.")));
  // 12-20 애드온 리뉴얼(시안): 새 코어면 장기 기억 홈을 새 UI(ctx.ui2.memoryHome)로 그린다. 데이터·동작은 위에서 만든 것 그대로
  if (ctx.ui2) {
    const gl = glanceStory(folder ?? {}, { seenAt: m.plusSeen?.[cacheKey] ?? null, onAll: () => {} });
    const goalSec = gl.find((x) => /노리는/.test(x.querySelector("h3")?.textContent ?? "")), behindSec = gl.find((x) => x !== goalSec);
    const goals = [...(goalSec?.querySelectorAll(".row") ?? [])].map((r) => ({ who: r.querySelector("b")?.textContent ?? "", text: [...r.children].slice(1).map((c) => c.textContent).join(" · ") }));
    const behind = [...(behindSec?.querySelectorAll(".rb-bh-row") ?? [])].map((r) => r.textContent.replace(/\s+/g, " ").trim());
    const editRec = (r) => async () => {
      const v = await promptDialog(ctx.win, { title: "기록 수정", label: "행동 (80자)", value: r.act, ok: "저장" }); if (!v) return;
      try { await M.store.updateFolder(cur.chaId, cur.chatId, (f) => { const p = Object.values(f.people ?? {}).find((x) => (x.key ?? x.name) === r.key); const x = p?.records?.find((y) => y.id === r.id); if (x) { x.act = String(v).slice(0, 80); x.user = true; } }); } catch (e) { fail(ctx)(e); }
      redraw();
    };
    const dummy = () => h("button");
    const askWorld = async () => { if (await confirmDialog(ctx.win, { title: "세계 기록을 켤까요?", body: "장소·물건·세력·소문도 기억해요. AI가 읽고 쓰는 양이 조금 늘어요. 설정에서 언제든 끌 수 있어요.", ok: "켜기" })) { await qSave((st) => { st.inject ??= {}; st.inject.world = true; }); openDetail("world"); } };
    const qset = (set, full) => (v) => { const fn = (st) => { st.inject ??= {}; set(st.inject, v); }; return full ? qSave(fn) : qQuiet(fn, dummy(), v); };
    const ENT = ["rb-mem-go-world", "rb-mem-go-scenes", "rb-mem-go-timeline", "rb-mem-go-relmap-row", "rb-mem-go-me"];
    const rowOf = (el, icon, fallback) => el ? { name: (el.querySelector(".t")?.firstChild?.textContent ?? fallback).trim() || fallback, sub: el.querySelector("small")?.textContent ?? "", icon, open: () => el.querySelector("button#rb-guides-open")?.click() ?? el.click() } : null;
    const inModal = (title, el) => () => modal(ctx.win, (done) => h("div", { class: "rb-dialog", role: "dialog", "aria-modal": "true", "aria-label": title, style: "width:min(640px,94vw);max-height:86vh;overflow:auto" }, h("h3", { class: "rb-h3" }, title), el, h("div", { class: "btns" }, btn("닫기", { kind: "primary", onClick: () => done(null) }))));
    const onlyEls = [...memOptions.querySelectorAll("[data-mem-only]")];
    const gauge = gaugeMultCard(ctx);
    const model = {
      bot: cur.botName || "이름 없는 캐릭터", chat: cur.chatName || "이 채팅", on, setOn,
      status: { kind: !on ? "off" : botCfg.paused ? "err" : last?.injected ? "on" : "prep", text: status.textContent.replace(/\s+/g, " ").trim() },
      nums: [{ key: "people", label: "인물", n: castCount(folder) }, { key: "rec", label: "저장된 기록", n: u.total }, { key: "used", label: "이번에 넣음", n: injectedCount(last) }, { key: "todo", label: "아직 안 옮긴 답변", n: plan ? plan.todo : null }],
      usage: USAGE_KINDS.filter(([k]) => u[k]).map(([key, label]) => ({ key, label, n: u[key] })),
      todo: { kind: todoKind, text: todoText ?? "", act: todoAct ? { label: todoAct.textContent.trim(), run: () => todoAct.click(), primary: true } : null },
      analyze: caps.analyze && M.runner ? { run: analyze, inAct: todoKind === "info", todo: plan?.todo ?? 0 } : null,   // 2.5.7 첫 화면에 늘 보이는 ‘지난 대화 분석’(할 일 단추가 바로 그 분석일 때만 숨김)
      progress: { read: () => bfState(bfk), watch: bfWatch }, notice: !caps.analyze ? "이 저장소에서는 분석을 BardWiki가 해요. ‘상황 기록’에서 보기만 할 수 있어요." : null,
      races: RACES.map((r) => ({ label: r.label, gen: r.gen })),   // 12-21 새 위키 종족 고르기(한 줄 설명)
      castN: castCount(folder),
      people: rel.map((n) => ({ name: n.name, hue: hue(n.name), label: String(n.uLabel || "").split(" · ")[0], aff: n.aff, sum: n.sum, open: () => openPerson(n.name) })),
      ...moonExtra(ctx, { cur, folder, last, openDetail, redraw }),   // 12-23 '달' 첫 화면: 지금 장면·안 풀린 이야기·채팅 이사
      goals, behind, behindTitle: behindSec?.querySelector("h3")?.textContent?.replace(/^\S+\s/, "") ?? null,
      openGoals: () => { m.worldSec = "goals"; openDetail("world"); }, openBehind: () => openDetail("behind"), openRelmap: () => ctx.go("relmap"), openRecords: () => openDetail("scenes"),
      recent: recAll.map((r) => ({ id: r.id, who: r.who, act: r.act, at: at(r.at), turn: r.at, grade: gradeBadge(r.g)?.textContent ?? "", edit: r.id ? editRec(r) : null })),
      relmap: (() => { try { const mp = buildRelMap(folder ?? {}, { max: 12 }); return { nodes: mp.nodes.filter((n) => !n.persona), edges: mp.edges }; } catch { return { nodes: [], edges: [] }; } })(),
      personOpen: (name) => openPerson(name),
      tools: [...(caps.analyze && M.runner ? [{ icon: "sparkle", id: "rb-mem-go-analyze", name: "지난 대화 분석", sub: !plan ? "지난 응답을 읽어 기억으로" : plan.todo ? `아직 안 옮긴 답변 ${plan.todo}개` : "모두 분석했어요 · 다시 할 수도 있어요", open: analyze }] : []), ...toolList],
      quick: [{ title: "장면 상태창 (응답 아래)", on: qi.scenePanel !== false, set: qset((o, v) => { o.scenePanel = v; }) }, { title: "캐릭터 상태창 (이름 누르기)", on: qi.nameLinks !== false, set: qset((o, v) => { o.nameLinks = v; }) }, { title: "세계 탭", on: qi.world === true, set: qset((o, v) => { o.world = v; }, true) }],
      wiki: { open: () => openDetail("people"), sub: `인물 ${rel.length}명 · 성격·마음·관계·목표·기억을 문서로 봐요` },
      entrances: [{ icon: "globe", name: "세계", sub: idx.settings?.inject?.world === true ? "장소·물건·세력·목표·소문" : "꺼져 있어요 · 눌러서 켜기", open: () => (idx.settings?.inject?.world === true ? openDetail("world") : askWorld()), id: "rb-mem-go-world", off: idx.settings?.inject?.world !== true },
        { icon: "clock", name: "시간선", sub: "이야기 속 날짜 순서", open: () => openDetail("timeline"), id: "rb-mem-go-timeline" },
        ...entList].sort((a, b) => !!a.off - !!b.off || ENT.indexOf(a.id) - ENT.indexOf(b.id)),
      // 12-21(사용자): 설정 화면 = ‘장기설정’(인물 위키 · NSFW 설정을 하나로 크게 + 장기 기억에만 있는 창) · ‘고급 설정’(인물 위키·NSFW 고급 + 기록·기억 넣기 세부 + 자세한 설정)
      feature: { name: "인물 위키 · NSFW 설정", sub: "무엇을 얼마나 자세히 기억할지 · 성인 항목과 수위", open: () => { m.homeSub = "settings"; m.page = "pot"; m.potTab = "settings"; redraw(); } },
      onlyHere: [...onlyEls.map((el) => rowOf(el, "sparkle", "설정")),
        gauge ? { name: "게이지 배수", sub: "호감·성욕 같은 게이지가 오르내리는 빠르기", icon: "sparkle", open: inModal("게이지 배수", gauge) } : null].filter(Boolean),
      advHere: [{ name: "인물 위키 고급", sub: "AI 모델 · 인물 추적 · 직접 기록 · 저장 위치 · 되돌리기", icon: "book", id: "rb-mem-go-potadv", open: () => { m.homeSub = "settings"; m.page = "pot"; m.potTab = "adv"; redraw(); } },
        ctx.erosync ? { name: "NSFW 고급", sub: "매 턴 계산 · 출발값 만들기 · 결과 검토 · 프롬프트 · 데이터", icon: "alert", id: "rb-mem-go-eroadv", open: () => { m.homeSub = "settings"; m.page = "erosync"; m.eroTab = "manage"; redraw(); } } : null,
        { name: "기록·기억 넣기 세부", sub: "분석 시점 · 넣는 항목 · 로어 · 진단 · 위험 구역", icon: "brain", open: () => inModal("기록·기억 넣기 세부", makeAdv())() }].filter(Boolean),
      startPage: startSub ?? m.homeSub ?? null,
      onPage: (id) => { m.inner = id; m.homeSub = null; ctx.headDesc?.(!id); },   // 화면이 실제로 뜬 뒤에 비운다(잇달아 두 번 그리면 첫 번째가 지워 버려 첫 화면으로 갔다)   // ? 안내가 지금 안쪽 화면을 알게(screentours.js)
      tab: { glance: "glance", people: "wiki", opt: "set" }[m.memTab] ?? "glance", onTab: (t) => { m.memTab = { glance: "glance", wiki: "people", set: "opt" }[t]; },
    };
    const kit = h("div", { class: "rb-mem-kit" });
    replace(host, kit);
    mountMemoryHome(ctx, kit, model);
    // 신고 #317: 간단 모드에서도 바로 열리게 접힌 고급 설정을 거치지 않고 편집 칸만 창으로 띄운다
    if (m.openLore) { m.openLore = false; (ctx.state.loreEd ??= { open: true }).openBox = true; inModal("주입 로어 편집", loreEditor(ctx, cur))(); }
    (m.plusSeen ??= {})[cacheKey] = Number.isInteger(folder?.cursor?.at) ? folder.cursor.at : null;
    return;
  }
  const TABS4 = [["glance", "한눈에"], ["people", "위키"], ["opt", "설정"]];
  const panels = {
    // 기록 칸은 없앰: 한눈에 위쪽 = 바로가기 | 나·관계도, 아래 = 최근 기록(12건) 전체 폭
    // 나·관계도는 바로가기와 같은 칸 모양(조금 더 넓게, 설명 읽기)
    // 2.4.0 한눈에: 왼쪽 = 인물 카드·최근 기록, 오른쪽 = 도구 6개·빠른 설정
    glance: h("div", { class: "rb-mh-grid" },
      h("div", { class: "rb-mem4-col" },
        h("div", { class: "rb-mh-h" }, h("span", null, "인물"), h("button", { type: "button", class: "rb-textlink", id: "rb-mem-go-relmap", onClick: () => ctx.go("relmap") }, "인물 관계도 →")),
        peopleCards(rel.slice(0, 5)),
        // 2.4.0 🎯 인물들이 노리는 것 · 🎭 그동안 뒤에서는(이 세션에서 마지막으로 연 뒤 쌓인 것)
        ...glanceStory(folder ?? {}, { seenAt: m.plusSeen?.[cacheKey] ?? null, onAll: (k) => { if (k === "goal") { m.worldSec = "goals"; openDetail("world"); } else openDetail("behind"); } }),
        recFull),
      h("div", { class: "rb-mem4-col" }, h("div", { class: "rb-mh-h" }, h("span", null, "도구")), shortcuts, quick)),
    // 인물: 인물 위키 B안(작업 4) 전까지는 모든 인물 카드 + 나·관계도·위키 들어가기
    // 2.4.0 위키 칸: 큰 입구 단추(인물 위키·세계·상황·시간선·관계도·나) + 인물 카드
    people: h("div", { class: "rb-mem4-col" },
      h("div", { class: "rb-mh-wgo" }, wikiRow,
        wgo("globe", "#3fcfa6", "세계", "장소·물건·세력·목표·소문", () => openDetail(idx.settings?.inject?.world === true ? "world" : "people"), "rb-mem-go-world", idx.settings?.inject?.world !== true),
        wgo("list", "#6f9dff", "상황", "장면마다 누가·어디서", () => openDetail("scenes"), "rb-mem-go-scenes"),
        wgo("clock", "#f5c451", "시간선", "이야기 속 날짜 순서", () => openDetail("timeline"), "rb-mem-go-timeline"),
        mapRow, meRow),
      h("div", { class: "rb-mh-h" }, h("span", null, `인물 ${rel.length}명`)), peopleCards(rel)),
    opt: setPanel(memOptions, memorySettings, [potRow(ctx, m, redraw), erosyncRow(ctx, m, redraw), gaugeMultCard(ctx)], ctx.prefs.advanced ? makeAdv() : advFold(ctx, "memory", true), ctx),
  };
  const { tabs: tabRow, panels: panelEls } = memTabs(m, TABS4, panels);
  const main = h("div", { class: "rb-mem2-main rb-mem4" },
    memHead(ctx, redraw),
    statusBox, prog,
    !caps.analyze ? note("warn", "이 저장소에서는 분석을 BardWiki가 해요. ‘상황 기록’에서 보기만 할 수 있어요.") : null,
    tabRow, ...panelEls);
  replace(host, h("div", { class: "rb-mem3 rb-mem4-wrap" }, main));
  (m.plusSeen ??= {})[cacheKey] = Number.isInteger(folder?.cursor?.at) ? folder.cursor.at : null;   // 다음에 열 때 '새로 n개' 기준
  // 1.8.3: 임베딩 안내 창은 자동으로 띄우지 않는다(시작 안내 3단계에서 설정, 필요하면 설정 줄의 '임베딩'에서)
}

// 2.2.0 자동 기록 세부 창(장기 기억 → 설정 → 임베딩 아래 줄)
async function openWriterDetails(ctx) {
  const st = tracked(ctx, await ctx.memory.flow.settings());
  if (st.status().blocked) return ctx.toast("인물 위키 설정을 읽지 못했어요.", { error: true });
  await modal(ctx.win, (done) => h("div", { class: "rb-dialog", role: "dialog", "aria-modal": "true", "aria-label": "자동 기록 세부", id: "rb-mem-writer", style: "width:min(620px,94vw);max-height:86vh;overflow:auto" },
    h("h3", { class: "rb-h3" }, "자동 기록 세부", scopeChip("all")),
    h("p", { class: "rb-muted" }, "기본값이면 충분해요. 바꾸면 바로 저장되고 다음 응답부터 적용돼요."),
    writerDetails(ctx, st),
    h("div", { class: "btns" }, btn("닫기", { kind: "primary", onClick: () => done(null) }))));
}
