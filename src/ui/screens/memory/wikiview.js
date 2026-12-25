// 인물 위키 화면: 리수폿의 배치(왼쪽 인물 목록 + 오른쪽 인물 문서)와 기능에 Dusk의 이야기 기록을 한 페이지로 합친다.
// 생김새는 Dusk 토큰·카드 스타일, 배치·항목 순서·수정 규칙(고정·편집 중 변경 거절)은 리수폿을 따른다.
import { memStore } from "./memstore.js";
import { relinkNames } from "../../../engine/memoryuser.js";
import { sortWikiRows, WIKI_SORTS } from "../../../engine/wikisort.js";
import { linkBox, goLink } from "./wikilinkui.js";
import { meVisible } from "../../../engine/medoc.js";
import { wkLayoutOf } from "./memaddoncss.js";
import { h, replace } from "../../dom.js";
import { icon } from "../../icons.js";
import { userLabel } from "./username.js";
import { loverPairs } from "../../../engine/lover.js";
import { btn, modal, promptDialog, confirmDialog, openMenu, note } from "../../kit.js";
import { mem, fail, avatar, visibleRecords, potOn } from "./common.js";
import { findDoc, cycleOf } from "../../../engine/personview.js";
import { fillPlan, planLine } from "../../../engine/peoplegaps.js";
import { RECORD_GROUPS, groupInfo, recordGroupOf, targetCandidates } from "../../../engine/personrecords.js";
import { sectionPinKey, metricPinKey, scopeKeyOf, isPaused, isPinned } from "../../../engine/personedit.js";
import { deletePersonItem } from "../../../engine/pot/people-records.js";
import { createEmptyWikiScope } from "../../../engine/pot/wiki-schema.js";
import { createBlankPerson, editDocMeta, removePerson, ensureProfile, editProfile, addMetric, listOf, PROFILE_AXES } from "../../../engine/wikiedit.js";
import { renderPeople, personDetail, wikiEditable, editMetric, editWikiText, pinBtn, policyOf, editFolder, pausePerson, peopleMenuItems, regressFrom, mergePerson } from "./people.js";
import { openRecords } from "./recordsui.js";
import { openAITools, openFieldAI, openImport, fillEmptyPeople, hookWhy } from "./aitools.js";
import { EMO_TAGS, EMO_LABEL, GAUGE_MAX } from "../../../engine/memoryemo.js";
import { gaugeRows } from "./gaugeui.js";
import { infoTab } from "./infotab.js";
import { wikiPanel } from "./wikipanel.js";
import { openWikiLog } from "./wikilog.js";
import { liveScope } from "./advanced.js";
import { castOfCard, modulesOf } from "../../../data/castlore.js";
import { strangers } from "../../../engine/castfilter.js";
import { personTabs } from "./personv2.js";
import { openEditAll, wikiEditMode, WIKI_EDIT_CSS } from "./editall.js";
import { AXIS_META, axisBand } from "../../../engine/axismeta.js";
import { removePairMemory, removePairWiki, promoteAlias } from "../../../engine/relremove.js";

const USER = "{{user}}";
// 12-04 성향 10축: 이름·설명은 axismeta 한 곳에서
const AXIS_LABEL = Object.fromEntries(AXIS_META.map((a) => [a.key, a.label]));
const band = (axis, v) => axisBand(axis, v);
// [슬롯, 카드 제목, 설명으로 보여 줄 글의 슬롯]
const METER_SLOTS = [["affinity.score", "호감도 상태", "affinity.current_appraisal"], ["affinity.taste_band", `상대별 첫인상 · ${USER}에 대해`, "affinity.appraisal"], ["openness.score", "음란도 상태", null], ["suspicion.score", "의심도 상태", null]];
const TEXT_FIELDS = [["emotionExpression", "감정 표현 방식"], ["defenseResponse", "방어 반응"], ["intimacyStyle", "친밀 표현 방식"]];
// 리수폿 화면 순서. emotion·npc는 ‘다른 NPC 간 감정·관계’ 한 칸으로 묶는다.
const ORDER = ["overview", "METRICS", "userRelationship", "appraisal", "PROFILE", "speech", "npc", "knowledge", "relationship", "behavior", "secret", "openness", "suspicion", "etc"];
const MEMBERS = { npc: ["emotion", "npc"] };
const ALWAYS = new Set(["overview", "userRelationship", "appraisal", "speech", "npc", "knowledge", "relationship", "behavior"]);
const LABEL = { overview: "인물 개요", userRelationship: `${USER}와의 관계`, appraisal: "상대별 첫인상 설명", speech: "대상별 말투", npc: "다른 NPC 간 감정·관계", knowledge: "알고 있는 정보", relationship: "관계 태도·인지 차이(심리의 실마리)", behavior: "행동 경향", secret: "비밀", openness: "음란도 태도·행동", suspicion: "불륜 의심", etc: "기타 항목" };
const SUB = { npc: "NPC가 다른 NPC에게 느끼는 감정·관계" };
const EMPTY = "아직 등록된 내용이 없습니다.";
// 자동 생성이 지금 어떤 상태인지 한 줄로: 안 만들어질 때 이유가 바로 보이게 한다.
export function autoStatusOf(M, wikiDocs = 0) {
  const rt = M.flow?.runtime?.();
  if (!rt?.auto) return { kind: "warn", text: "인물 위키가 아직 준비 중이라 위키가 자동으로 만들어지지 않아요. 장기 기억 → 설정 → 인물 위키 고급에서 상태를 확인해 주세요." };
  const st = rt.auto.status();
  if (!st.globalEnabled) return { kind: "warn", text: "기억이 꺼져 있어요. 켜면 다음 응답부터 위키가 만들어져요." };
  if (st.hook !== "ready") return { kind: "warn", text: `리스 연결이 아직 준비되지 않았어요(${st.hook || "대기"}). 이 채팅을 열고 새 응답을 한 번 받으면 연결돼요.` };
  if (!st.autoEnabled && !st.trackedCount) return { kind: "warn", text: "자동 기록이 꺼져 있고 추적할 인물도 없어서 위키가 자동으로 쌓이지 않아요. ‘더보기 → 추적 인물 고르기’에서 켜 주세요." };
  const base = st.autoEnabled ? "자동 생성 켜짐 · 새 응답마다 인물 문서를 갱신해요(관계 중심)" : `선택한 ${st.trackedCount}명만 자동 갱신`;
  const doing = st.phase && st.phase !== "idle" && st.phase !== "completed" ? ` · ${st.message || st.phase}` : st.message ? ` · ${st.message}` : "";
  return { kind: st.phase === "failed" ? "err" : wikiDocs ? "ok" : "info", text: base + doing + (wikiDocs ? "" : " · 아직 만들어진 인물이 없어요. 응답이 한 번 더 오면 생겨요.") };
}
const when = (iso) => { const t = Date.parse(iso); return t ? new Date(t).toLocaleString() : ""; };

const textModal = (ctx, title, value, hint) => modal(ctx.win, (done) => {
  const ta = h("textarea", { class: "rb-input", style: "min-height:160px;height:auto;padding:10px", "aria-label": title, "data-autofocus": "1" }); ta.value = value ?? "";
  return h("div", { class: "rb-dialog", role: "dialog", "aria-modal": "true", style: "width:min(560px,94vw)" }, h("h3", null, title), hint ? h("p", { class: "rb-muted" }, hint) : null, ta,
    h("div", { class: "rb-dialog-actions" }, btn("취소", { onClick: () => done(null) }), btn("저장", { kind: "primary", onClick: () => done(ta.value) })));
});

export async function renderPeopleTab(env, host) {
  const m = mem(env.ctx), wiki = env.folder.wiki, ctx = env.ctx, M = ctx.memory;
  // 위키를 직접 다루는 건 플러그인 저장소 모드뿐이다. BardWiki 모드는 기존 인물 화면을 그대로 쓴다.
  if (!(env.backend.id === "local" && env.caps.analyze)) return renderPeople(env, host);
  const people = env.folder.people ?? {}, docs = Object.values(wiki?.documents ?? {}).filter((d) => d?.type === "Character");
  const again = () => renderPeopleTab(env, host);
  // 위키를 고친다(저장 → 이 화면만 다시 그림). 위키가 아직 없으면 지금 열린 채팅의 범위로 새로 만든다.
  const commit = async (fn, ok) => { if (!env.folder.wiki?.documents && !liveScope(M, env.bot.id)) { try { if (!M.flow?.runtime?.()) await M.flow?.apply?.(); await M.flow?.runtime?.()?.wiki?.refresh?.(); } catch { /* 아래에서 안내 */ } } return commit0(fn, ok); };   // 11-22: 기억 흐름이 시작 때 못 켜졌으면 누를 때 다시
  const commit0 = (fn, ok) => M.store.updateFolder(env.bot.id, env.chatItem.id, (f) => {
    let w = f.wiki;
    if (!w?.documents) { const sc = liveScope(M, env.bot.id); if (!sc) throw new Error(M.flow?.runtime?.() ? "리스에서 이 봇의 이 채팅을 연 상태에서 쓸 수 있어요." : hookWhy(M.flow?.hookState?.())); w = createEmptyWikiScope({ characterId: sc.characterId, chatKey: sc.chatKey }); }
    f.wiki = fn(w);
  }).then(() => { if (ok) ctx.toast(ok); (env.redrawView ?? env.redraw)(); }).catch(fail(ctx));

  const addBlank = async () => {
    const v = await promptDialog(ctx.win, { title: "빈 인물 직접 추가", label: "인물 이름", ok: "추가" });
    if (v?.trim()) commit((w) => createBlankPerson(w, v), "인물을 추가했어요.");
  };
  // 장기기억이 알아본 인물 중 위키 문서가 없는 사람을 한꺼번에 빈 문서로 만든다(자동 Writer는 한 응답에서 두드러진 인물만 만들기 때문).
  // {{user}}(플레이어)는 따로 문서를 만들지 않는다.
  const ui = M.flow?.runtime?.()?.wiki?.userIdentity, userSet = new Set([ui?.title, ...(ui?.aliases ?? []), "{{user}}", "user", "유저"].filter(Boolean).map((x) => String(x).trim().toLowerCase()));
  const isUser = (name) => userSet.has(String(name ?? "").trim().toLowerCase());
  const missing = Object.entries(people).filter(([, p]) => p?.name && !isUser(p.name) && !findDoc(wiki, p) && (visibleRecords(p).length || p.digest));
  const plan = fillPlan(wiki, docs.filter((d) => !isUser(d.title)));  // 원래 위키 기능: 실제 빈칸만 골라 채움
  const askFill = async () => {
    const lines = [...plan.full, ...plan.metricOnly].slice(0, 12).map(planLine), more = plan.total > 12 ? `\n…외 ${plan.total - 12}명` : "";
    const ok = await confirmDialog(ctx.win, { title: `AI로 빈칸 채우기 · ${plan.total}명`, body: `${lines.join("\n")}${more}\n\n이미 있는 본문·성격은 고치지 않아요. 인물마다 AI 호출이 일어나요.`, ok: "채우기 시작" });
    if (ok) await fillEmptyPeople(env, plan);
  };
  const makeMissing = () => commit((w) => { let cur = w; for (const [, p] of missing) { try { cur = createBlankPerson(cur, p.name); } catch { /* 이미 있으면 건너뜀 */ } } return cur; }, `${missing.length}명의 위키 문서를 만들었어요. 수치·성격은 각 인물에서 ‘AI 작성’으로 채워요.`);
  // 로어북에 없는 인물 지우기: 예전에(또는 설정을 끈 동안) 위키에 생긴 엑스트라를 골라 지운다. 로어북은 누를 때 읽는다.
  const askStrangers = async () => {
    let ch = null; try { ch = await ctx.api.getCharacterFromIndex(env.bot.index); } catch { ch = null; }
    if (!ch) throw new Error("봇 정보를 읽지 못했어요.");
    const chat = ch.chats?.[env.chatItem.index] ?? env.chatItem.chat ?? null;
    const cast = castOfCard(ch, chat, await modulesOf(ctx.api, ch, chat));
    if (cast.empty) { ctx.toast("이 봇은 로어북이 비어 있어서 판단할 수 없어요."); return; }
    const list = strangers(docs, cast, isUser).filter((d) => !env.folder?.important?.[d.id]);   // 중요 인물은 지우기 후보에서 뺀다
    if (!list.length) { ctx.toast("로어북에 없는 인물이 없어요."); return; }
    const picked = new Set(list.map((d) => d.id));
    const ids = await modal(ctx.win, (done) => h("div", { class: "rb-dialog", role: "dialog", "aria-modal": "true", style: "width:min(520px,94vw)" },
      h("h3", null, `로어북에 없는 인물 ${list.length}명`),
      h("p", { class: "rb-muted" }, "봇 이름·설명이나 로어북(캐릭터·채팅·모듈)에 이름이 나오지 않는 인물이에요. 지울 인물을 고르세요. 위키 문서·기본 성격과 이 채팅의 장기 기억 기록이 함께 지워지고 되돌릴 수 없어요. 📌 고정한 항목이 있는 인물은 건너뛰어요."),
      h("div", { class: "rb-mem-chats", "data-strangers": "1" }, list.map((d) => h("label", { class: "rb-mem-check" }, h("input", { type: "checkbox", checked: true, "data-id": d.id, onChange: (e) => { e.target.checked ? picked.add(d.id) : picked.delete(d.id); } }), h("b", null, d.title), (d.aliases ?? []).length ? h("small", { class: "rb-muted" }, ` · ${d.aliases.join(", ")}`) : null))),
      h("div", { class: "rb-dialog-actions" }, btn("취소", { onClick: () => done(null) }), btn("고른 인물 지우기", { kind: "danger", onClick: () => done([...picked]) }))));
    if (!ids?.length) return;
    const gone = [], kept = [];
    await M.store.updateFolder(env.bot.id, env.chatItem.id, (f) => {
      let w = f.wiki; if (!w?.documents) return;
      for (const id of ids) { const doc = w.documents[id]; if (!doc) continue; try { w = removePerson(w, id); gone.push(doc); } catch { kept.push(doc.title); } }
      f.wiki = w;
      for (const doc of gone) { const k = keyOfDoc.get(doc.id); if (k && f.people?.[k]) delete f.people[k]; }   // 같은 인물의 장기 기억 기록도 지운다(안 지우면 '위키 문서 만들기'로 다시 떠오름)
    });
    ctx.toast(`${gone.length}명을 지웠어요.${kept.length ? ` 고정 항목이 있어 남긴 인물: ${kept.join(", ")}` : ""}`);
    m.wkSel = ""; (env.redrawView ?? env.redraw)();
  };
  const autoSt = autoStatusOf(M, docs.length);
  // 리수폿·인물 화면의 고유 기능을 기존 위키 UI 아래에 추가한다. 기존 위키 조작부는 교체하지 않는다.
  const strip = () => h("div", { class: "rb-wk-auto" }, note(autoSt.kind, autoSt.text), h("span", { class: "rb-mem-rowact" }, plan.total && wikiEditable(env) ? btn(`AI로 빈칸 채우기 (${plan.total}명)`, { size: "sm", kind: "primary", title: "비어 있는 수치(와 본문·성격까지 빈 인물)만 채워요. 실행 전에 대상을 보여 드려요.", onClick: () => askFill().catch(fail(ctx)) }) : null, missing.length && wikiEditable(env) ? btn(`위키 없는 인물 ${missing.length}명 만들기`, { size: "sm", kind: "primary", onClick: () => makeMissing() }) : null, btn("위키 기록·다시 시도", { size: "sm", onClick: () => openWikiLog(env).catch(fail(ctx)) })));
  // 개편 시안(목업): A·B·C면 위 도구줄을 한 줄로(인물 n명 · 추가 · ⋯ 도구), 자동 상태는 얇은 줄로
  const lay = wkLayoutOf(m);
  const lovers = loverPairs(env.folder), isLoverOf = (n) => lovers.some((x) => x.a === n || x.b === n);
  const toolsMenu = (e) => openMenu(ctx.win, e.currentTarget, [
    { label: "빈 인물 직접 추가", onClick: addBlank },
    docs.length && wikiEditable(env) ? { label: "로어북에 없는 인물 지우기", onClick: () => askStrangers().catch(fail(ctx)) } : null,
    ...peopleMenuItems(env, Object.entries(people).filter(([, p]) => visibleRecords(p).length || p.digest))].filter(Boolean));
  // 개편 머리: [인물 n · 검색] [인물 칩 띠] [추가 · ⋯] 한 줄, 자동 상태는 접힌 한 줄(누르면 설명·버튼)
  const stripMode = lay && !/^B[123]$/.test(lay);
  const statusLine = () => {
    const warn = autoSt.kind === "warn" || autoSt.kind === "danger";
    const fill = plan.total && wikiEditable(env);
    if (!warn && !fill) return null;
    return h("details", { class: ["rb-wk4-status", warn && "warn"] }, h("summary", null,
      h("span", { class: "dot", "aria-hidden": "true" }), h("span", { class: "t" }, warn ? "위키 자동 정리가 멈춰 있어요" : "빈칸이 있는 인물이 있어요"),
      fill ? h("small", { class: "rb-wk2-chip" }, `빈칸 ${plan.total}명`) : null, h("span", { style: "flex:1" }), h("small", { class: "rb-muted" }, "자세히")), strip());
  };
  const top3 = (n) => h("div", { class: "rb-wk4-top" },
    h("div", { class: "rb-wk4-bar" },
      h("div", { class: "rb-wk4-lead" }, h("b", { class: "t" }, "인물"), h("span", { class: "rb-wk-n" }, String(n)),
        h("label", { class: "rb-wk4-search" }, icon("search", 15), h("input", { type: "search", placeholder: "찾기", value: m.personSearch ?? "", "aria-label": "인물 검색", onChange: (e) => { m.personSearch = e.target.value; again(); } }))),
      stripMode ? h("div", { class: "rb-wk4-people" }, peopleList) : h("span", { style: "flex:1" }),
      h("div", { class: "rb-wk4-acts" }, btn("추가", { size: "sm", kind: "primary", icon: "plus", title: "인물 추가·가져오기", onClick: () => openImport(env).catch(fail(ctx)) }),
        h("button", { type: "button", class: "rb-btn sm rb-wk4-ico", title: "도구", "aria-label": "도구", onClick: toolsMenu }, icon("more", 16)))),
    statusLine());
  let peopleList = null;
  const top = (n) => lay ? top3(n) : h("div", { class: "rb-wk-headwrap" }, h("div", { class: "rb-wk-head" }, h("div", null, h("div", { class: "rb-wk-eyebrow rb-muted" }, "지금 채팅"), h("h2", null, "인물 문서")),
    h("span", { class: "rb-mem-rowact" }, h("span", { class: "rb-wk-n" }, `${n}명`), btn("인물 추가·가져오기", { size: "sm", onClick: () => openImport(env).catch(fail(ctx)) }), btn("빈 인물 직접 추가", { size: "sm", onClick: addBlank }),
      docs.length && wikiEditable(env) ? btn("로어북에 없는 인물 지우기", { size: "sm", title: "로어북·봇 설명에 이름이 없는 인물을 골라 지워요", onClick: () => askStrangers().catch(fail(ctx)) }) : null,
      btn("더보기", { size: "sm", icon: "more", onClick: (e) => openMenu(ctx.win, e.currentTarget, peopleMenuItems(env, Object.entries(people).filter(([, p]) => visibleRecords(p).length || p.digest))) }))), strip());

  const keyOfDoc = new Map();
  for (const [k, p] of Object.entries(people)) { const d = findDoc(wiki, p); if (d) keyOfDoc.set(d.id, k); }
  const rows = docs.map((d) => ({ id: d.id, name: d.title, doc: d, pk: keyOfDoc.get(d.id) ?? null }));
  for (const [k, p] of Object.entries(people)) if (!findDoc(wiki, p) && (visibleRecords(p).length || p.digest || meVisible(env.folder, p))) rows.push({ id: `p:${k}`, name: p.name, doc: null, pk: k });   // 11-22: 나 위키 문서(설정)

  if (!rows.length) {
    return replace(host, h("div", { class: "rb-wk" }, h("aside", { class: "rb-wk-side" }, h("div", { class: "rb-wk-count" }, "등록 인물 ", h("b", null, "0"))),
      h("div", { class: "rb-wk-main" }, top(0), h("div", { class: "rb-empty" }, icon("character", 24), h("div", null, "아직 기록된 인물이 없어요."), h("div", { class: "rb-muted" }, "인물을 추가하거나, 지난 대화를 분석해 인물을 쌓아 보세요."),
        h("div", { class: "rb-mem-sact" }, btn("인물 추가·가져오기", { kind: "primary", onClick: () => openImport(env).catch(fail(ctx)) }), btn("빈 인물 직접 추가", { onClick: addBlank }),
          btn("마지막 응답만 분석", { onClick: () => ctx.memory.runner.analyzeLatest(env.bot.index, env.chatItem.index).then(() => { ctx.toast("분석이 끝났어요."); env.redraw(); }).catch(fail(ctx)) }),
          btn("지난 대화 전체 분석", { onClick: () => { m.jump = "tools"; env.redraw(); } }))))));
  }

  const q = (m.personSearch ?? "").trim().toLowerCase();
  const shown = rows.filter((r) => !q || [r.name, ...(r.doc?.aliases ?? []), ...(r.doc?.tags ?? [])].some((n) => String(n).toLowerCase().includes(q)) || (r.doc?.sections ?? []).some((s) => String(s.body ?? "").toLowerCase().includes(q)));
  // 관계도·홈·나에 대한 기억에서 특정 인물로 들어오면(personKey) 그 인물을 연다. 한 번 쓰고 비워서, 이후엔 목록에서 고른 사람이 유지된다.
  if (m.personKey) {
    const k = String(m.personKey).toLowerCase().replace(/\s+/g, ""), want = rows.find((r) => r.pk === m.personKey || String(r.name).toLowerCase().replace(/\s+/g, "") === k || (r.doc?.aliases ?? []).some((a) => String(a).toLowerCase().replace(/\s+/g, "") === k));
    if (want) { m.wkSel = want.id; m.personKey = ""; }
  }
  const sel = rows.find((r) => r.id === m.wkSel) ?? shown[0] ?? rows[0];
  m.wkSel = sel.id;
  let main;
  const rowButtons = new Map();
  const selectRow = (r) => {
    m.wkSel = r.id;
    for (const [id, el] of rowButtons) el.setAttribute("aria-pressed", id === r.id ? "true" : "false");
    // 인물 전환은 오른쪽 문서만 교체한다. 목록·검색·상단 상태와 무거운 설정 조회는 다시 실행하지 않는다.
    replace(main, lay ? null : top(rows.length), personPage(env, r, docs, commit));   // addon-rebuild: 새 배치(lay)는 위에 인물 띠가 이미 있다 — 또 그리면 띠가 두 개가 되고 인물 칩이 아래로 옮겨 갔다
  };
  // 개편: 유저(플레이어)는 늘 맨 왼쪽, 따로 강조
  const meOf = (r) => isUser(r.name) || (r.doc?.aliases ?? []).some(isUser) || String(r.name).trim() === String(userLabel()).trim();
  // 12-09 신고 #123: 순서 고르기(나는 늘 맨 앞). 기록 수·마지막 등장은 이 채팅 기록, 만든 순은 문서 createdAt
  const recInfo = (r) => { const p = r.pk ? people[r.pk] : null, rs = p ? visibleRecords(p) : []; return { count: rs.length, last: rs.reduce((n, x) => Math.max(n, Number.isFinite(Number(x?.at)) ? Number(x.at) : -1), -1) }; };
  const ordered = sortWikiRows(shown, m.wkSort || "default", (r) => ({ me: lay ? meOf(r) : false, important: !!(r.doc && env.folder.important?.[r.doc.id]), ...recInfo(r), created: r.doc?.createdAt ? Date.parse(r.doc.createdAt) : undefined }));
  const sortPick = h("select", { class: "rb-input sm rb-wk-sort", style: "width:100%;margin:6px 0", "aria-label": "인물 순서", onChange: (e) => { m.wkSort = e.target.value; again(); } },
    ...WIKI_SORTS.map(([v, label]) => h("option", { value: v, selected: (m.wkSort || "default") === v }, label)));
  const list = h("div", { class: "rb-wk-list" }, ...ordered.map((r) => {
    const gk = (r.doc && env.folder.gender?.[r.doc.id]?.g) || env.folder.orient?.[String(r.name).toLowerCase().replace(/\s+/g, "")]?.g;   // 이 채팅에서 바뀐 성별 먼저   // 성별 색(Erosync에서 옮겨 온 값)
    const el = h("button", { type: "button", class: ["rb-wk-row", lay && meOf(r) && "me", lay && (gk === "f" || gk === "m") && `g-${gk}`], "aria-pressed": r.id === sel.id ? "true" : "false", onClick: () => selectRow(r) },
      avatar(r.name, ""), h("span", { class: "txt" }, h("span", { class: "name" }, r.name), h("small", { class: "rb-muted" }, r.doc ? "인물정보 등록됨" : "이야기 기록만")));
    rowButtons.set(r.id, el);
    return el;
  }));
  // 12-21 새 위키(새 코어): 인물 고르기 줄·도구·자동 정리 알림은 새 화면이 그린다. 여기선 값과 동작만 넘기고 고른 인물 문서만 그린다
  const NP = env.wikiNative?.people;
  if (NP) {
    const domActs = (el) => [...(el?.querySelectorAll?.("button") ?? [])].map((b) => ({ label: b.textContent.replace(/\s+/g, " ").trim(), title: b.title || "", primary: b.classList.contains("primary"), run: () => b.click() }));
    const warn = autoSt.kind === "warn" || autoSt.kind === "danger", fillN = plan.total && wikiEditable(env) ? plan.total : 0;
    const isMe = (r) => isUser(r.name) || (r.doc?.aliases ?? []).some(isUser) || String(r.name).trim() === String(userLabel()).trim();
    NP({
      n: rows.length, q: m.personSearch ?? "", search: (v) => { m.personSearch = v; again(); },
      sort: m.wkSort || "default", sorts: WIKI_SORTS.map(([v, l]) => ({ v, l })), setSort: (v) => { m.wkSort = v; again(); },
      rows: ordered.map((r) => { const gk = (r.doc && env.folder.gender?.[r.doc.id]?.g) || env.folder.orient?.[String(r.name).toLowerCase().replace(/\s+/g, "")]?.g;
        return { id: r.id, name: r.name, me: isMe(r), lover: isLoverOf(r.name), g: gk === "f" || gk === "m" ? gk : "", doc: !!r.doc, sel: r.id === sel.id, pick: () => { m.wkSel = r.id; again(); } }; }),
      add: () => openImport(env).catch(fail(ctx)),
      tools: [{ label: "빈 인물 직접 추가", run: addBlank }, docs.length && wikiEditable(env) ? { label: "로어북에 없는 인물 지우기", run: () => askStrangers().catch(fail(ctx)) } : null,
        ...peopleMenuItems(env, Object.entries(people).filter(([, p]) => visibleRecords(p).length || p.digest)).filter(Boolean).map((x) => ({ label: x.label, run: x.onClick }))].filter(Boolean),
      status: warn || fillN ? { warn, text: autoSt.text, fillN, acts: domActs(strip()) } : null,
    });
    return replace(host, h("div", { class: "rb-wk rb-wk-native", style: "display:block" }, personPage(env, sel, docs, commit)));
  }
  const side = h("aside", { class: "rb-wk-side" },
    h("label", { class: "rb-search" }, icon("search", 16), h("input", { type: "search", placeholder: "이름·별칭·태그·본문", value: m.personSearch ?? "", "aria-label": "인물 검색", onChange: (e) => { m.personSearch = e.target.value; again(); } })),
    h("div", { class: "rb-wk-count" }, "등록 인물 ", h("b", null, String(rows.length))), sortPick, list);
  main = h("div", { class: "rb-wk-main" }, lay ? null : top(rows.length), personPage(env, sel, docs, commit));
  if (lay) {   // 개편 시안: 위 도구줄 → 인물 띠(B는 왼쪽 목록) → 인물 화면
    for (const [id, el] of rowButtons) { const r = rows.find((x) => x.id === id); const lv = r && isLoverOf(r.name); if (lv) el.classList.add("lover"); }
    peopleList = list;
    return replace(host, h("div", { class: ["rb-wk", "rb-wk4", `lay-${lay.slice(0, 1)}`, `lay-${lay}`, stripMode && "strip"] }, top(rows.length), h("div", { class: "rb-wk4-body" }, stripMode ? null : h("aside", { class: "rb-wk-side" }, list), main)));
  }
  replace(host, h("div", { class: "rb-wk" }, side, main));
}

function personPage(env, r, docs, commit) {
  const { ctx } = env, m = mem(ctx), wiki = env.folder.wiki, doc = r.doc, p = r.pk ? env.folder.people[r.pk] : null;
  const ed = !!doc && wikiEditable(env), st = { docId: doc?.id }, sk = scopeKeyOf(wiki);
  const closed = (m.wkClosed ??= {}), again = () => (env.redrawView ?? env.redraw)();
  const others = (docs ?? []).filter((d) => d.id !== doc?.id);
  const nameOf = (ref) => ref === "actor:user" ? USER : (docs.find((d) => d.id === ref)?.title ?? "");
  const badge = (n) => h("span", { class: "rb-wk-n" }, String(n));
  const run = (pr) => Promise.resolve(pr).catch(fail(ctx));
  const aiOpen = (tab) => run(openAITools(env, doc, p ?? { name: doc.title }, tab));

  // ---- 새 항목을 AI로: 종류·대상을 고르고 AI 작성 창을 연다
  const aiNew = async (g) => {
    if (g === "overview") { const ov = groups.overview?.[0]; return openFieldAI(env, doc, ov ? `section:${ov.id}` : "new:overview", "인물 개요 AI 작성"); }
    const info = groupInfo(g === "npc" ? "npc" : g); if (!info) return;
    const pick = await modal(ctx.win, (done) => {
      const slotSel = h("select", { class: "rb-input", "aria-label": "항목 종류" }, info.slots.map(([id, label]) => h("option", { value: id }, label)));
      const tgtSel = h("select", { class: "rb-input", "aria-label": "대상" });
      const fill = () => { const mode = info.slots.find(([id]) => id === slotSel.value)?.[2]; tgtSel.disabled = mode === "none" || mode === "user"; tgtSel.hidden = tgtSel.disabled; replace(tgtSel, ...(mode === "optional" ? [h("option", { value: "" }, "대상 없음")] : []), ...(mode === "npc" ? [] : [h("option", { value: "actor:user" }, USER)]), ...(mode === "user" ? [] : others.map((d) => h("option", { value: d.id }, d.title)))); };
      slotSel.addEventListener("change", fill); fill();
      return h("div", { class: "rb-dialog", role: "dialog", "aria-modal": "true", style: "width:min(460px,94vw)" }, h("h3", null, `${LABEL[g] ?? g} · AI 작성`), h("p", { class: "rb-muted" }, "어떤 항목을 쓸지 골라 주세요."), slotSel, tgtSel,
        h("div", { class: "rb-dialog-actions" }, btn("취소", { onClick: () => done(null) }), btn("작성", { kind: "primary", onClick: () => { const mode = info.slots.find(([id]) => id === slotSel.value)?.[2]; done({ slotId: slotSel.value, targetRef: mode === "user" ? "actor:user" : tgtSel.disabled ? "" : tgtSel.value }); } })));
    });
    if (pick) openFieldAI(env, doc, "new:record:" + encodeURIComponent(JSON.stringify({ group: info.id, slotId: pick.slotId, targetRef: pick.targetRef })), `${LABEL[g] ?? g} AI 작성`).catch(fail(ctx));
  };

  const section = (id, title, kids, count, extra, sub) => h("section", { class: "rb-wk-sec" },
    h("div", { class: "rb-wk-sh" }, h("div", null, h("h3", null, h("span", { class: "rb-muted" }, "# "), title), sub ? h("div", { class: "rb-wk-meta rb-muted" }, sub) : null), count != null ? badge(`${count}개`) : null, h("span", { style: "flex:1" }), extra ?? null,
      btn(closed[id] ? "펼치기" : "접기", { size: "sm", onClick: () => { closed[id] = !closed[id]; again(); } })),
    closed[id] ? null : kids);

  // ---- 수치 상태
  const addMetricFlow = async (slotId, label) => {
    const policy = policyOf(env, slotId); if (!policy) return ctx.toast("이 수치는 직접 지정할 수 없어요.", { error: true });
    const res = await modal(ctx.win, (done) => {
      const val = h("input", { class: "rb-input", type: "number", min: policy.minimum, max: policy.maximum, value: "0", "aria-label": "값" }), why = h("input", { class: "rb-input", placeholder: "이유 (비우면 ‘사용자 직접 지정’)", "aria-label": "이유" });
      const sus = slotId === "suspicion.score", sel = (a) => h("select", { class: "rb-input", "aria-label": a }, others.map((d) => h("option", { value: d.id }, d.title)));
      const a = sus ? sel("관계 상대") : null, b = sus ? sel("의심 상대") : null;
      return h("div", { class: "rb-dialog", role: "dialog", "aria-modal": "true", style: "width:min(460px,94vw)" }, h("h3", null, `${label} 직접 지정`),
        h("p", { class: "rb-muted" }, `값 ${policy.minimum}~${policy.maximum}${slotId.startsWith("affinity.") ? ` · 대상은 ${USER}예요.` : ""}${sus ? " · 관계 상대와 의심 상대를 골라 주세요." : ""}`), val, why, a, b,
        h("div", { class: "rb-dialog-actions" }, btn("취소", { onClick: () => done(null) }), btn("지정", { kind: "primary", onClick: () => done({ value: Number(val.value), reason: why.value, targetRefs: sus ? [a.value, b.value] : slotId.startsWith("affinity.") ? ["actor:user"] : [] }) })));
    });
    if (res) commit((w) => addMetric(w, doc.id, { slotId, ...res }, policy), "수치를 지정했어요.");
  };
  const groups = {};
  for (const s of doc?.sections ?? []) { if (!s?.body?.trim()) continue; (groups[recordGroupOf(s) ?? "etc"] ??= []).push(s); }

  // ---- 기본 성격(프로필)
  const profile = wiki?.people?.profiles?.[doc?.id];
  const editProfileAll = async () => {
    const res = await modal(ctx.win, (done) => {
      const ta = (v, rows) => { const t = h("textarea", { class: "rb-input", rows, style: "height:auto;padding:10px" }); t.value = v ?? ""; return t; };
      const f = { summary: ta(profile.summary, 4), coreTraits: ta((profile.coreTraits ?? []).join(", "), 2), values: ta((profile.values ?? []).join(", "), 2), emotionExpression: ta(profile.emotionExpression, 3), defenseResponse: ta(profile.defenseResponse, 3), intimacyStyle: ta(profile.intimacyStyle, 3) };
      const ax = Object.fromEntries(PROFILE_AXES.map((a) => [a, h("input", { type: "number", min: 0, max: 100, class: "rb-input", value: String(profile.axes?.[a] ?? 50), "aria-label": AXIS_LABEL[a] })]));
      const fld = (label, el) => h("label", { class: "rb-mem-field" }, h("span", null, label), el);
      return h("div", { class: "rb-dialog", role: "dialog", "aria-modal": "true", style: "width:min(640px,96vw);max-height:90vh;overflow:auto" }, h("h3", null, "기본 성격 직접 수정"), h("p", { class: "rb-muted" }, "📌 고정한 칸은 고쳐도 그대로 남아요. 기질·가치는 쉼표로 나눠 적어요."),
        fld("성격 요약", f.summary), fld("핵심 기질", f.coreTraits), fld("중요 가치", f.values), fld("감정 표현 방식", f.emotionExpression), fld("방어 반응", f.defenseResponse), fld("친밀 표현 방식", f.intimacyStyle),
        h("div", { class: "rb-wk-grid" }, PROFILE_AXES.map((a) => fld(`${AXIS_LABEL[a]} (0~100)`, ax[a]))),
        h("div", { class: "rb-dialog-actions" }, btn("취소", { onClick: () => done(null) }), btn("저장", { kind: "primary", onClick: () => done({ summary: f.summary.value, coreTraits: listOf(f.coreTraits.value), values: listOf(f.values.value), emotionExpression: f.emotionExpression.value, defenseResponse: f.defenseResponse.value, intimacyStyle: f.intimacyStyle.value, axes: Object.fromEntries(PROFILE_AXES.map((a) => [a, Math.max(0, Math.min(100, Math.round(Number(ax[a].value) || 0)))])) }) })));
    });
    if (res) commit((w) => editProfile(w, doc.id, res), "고쳤어요.");
  };
  // ---- 문서 관리: 이름 · 별칭 · 태그 · 연결 문서 (+ Dusk 포함 방식·기록 쉬기)
  const manage = () => {
    const nm = h("input", { class: "rb-input", value: doc?.title ?? r.name, "aria-label": "이름" }), al = h("input", { class: "rb-input", value: (doc?.aliases ?? p?.aliases ?? []).join(", "), "aria-label": "별칭" }), tg = h("input", { class: "rb-input", value: (doc?.tags ?? []).join(", "), "aria-label": "태그" });
    const linked = new Set(doc?.links ?? []), checks = others.map((d) => ({ d, el: h("input", { type: "checkbox", checked: linked.has(d.id) }) }));
    const extra = (doc?.links ?? []).filter((l) => !others.some((d) => d.id === l));
    const fld = (label, el) => h("label", { class: "rb-mem-field" }, h("span", null, label), el);
    return h("details", { class: "rb-wk-manage", open: !!m.wkManage, onToggle: (e) => { m.wkManage = e.target.open; } }, h("summary", null, h("b", null, "문서 관리"), h("span", { class: "rb-muted" }, " 이름 · 별칭 · 태그 · 연결 문서")),
      h("div", { class: "rb-wk-mbody" },
        doc ? h("div", { class: "rb-wk-form" }, fld("이름", nm), fld("별칭 (쉼표로 구분)", al), fld("태그 (쉼표로 구분)", tg),
          others.length ? h("div", { class: "rb-mem-field" }, h("span", null, "연결 문서"), h("div", { class: "rb-mem-chats" }, checks.map(({ d, el }) => h("label", { class: "rb-mem-check" }, el, d.title)))) : null,
          h("div", { class: "rb-mem-sact" }, btn("문서 정보 저장", { kind: "primary", disabled: !ed, onClick: () => commit((w) => editDocMeta(w, doc.id, { title: nm.value, aliases: listOf(al.value), tags: listOf(tg.value), links: [...checks.filter((c) => c.el.checked).map((c) => c.d.id), ...extra] }), "저장했어요.") })))
          : h("div", null, h("p", { class: "rb-muted" }, "이 인물은 아직 위키 문서가 없어요."), btn("위키 문서 만들기", { kind: "primary", onClick: () => commit((w) => createBlankPerson(w, r.name), "위키 문서를 만들었어요.") })),
        p ? h("div", { class: "rb-mem-sact" },
          btn(p.pinned ? "고정됨" : "고정", { size: "sm", onClick: () => editFolder(env, (f) => { f.people[r.pk].pinned = !f.people[r.pk].pinned; }) }),
          btn({ always: "항상 포함", never: "제외", auto: "자동(관련 시)" }[p.ctx ?? (p.pinned ? "always" : "auto")], { size: "sm", title: "프롬프트 포함 방식: 자동 → 항상 → 제외", onClick: () => editFolder(env, (f) => { const q = f.people[r.pk], c = q.ctx ?? (q.pinned ? "always" : "auto"); q.ctx = { auto: "always", always: "never", never: "auto" }[c]; }) }),
          btn(isPaused(env.idx.bots?.[env.bot.id]?.ignore, p) ? "⏸ 기록 쉬는 중" : "⏸ 기록 쉬기", { size: "sm", onClick: () => pausePerson(env, p) }),
          btn("이 인물로 새 봇 만들기", { size: "sm", onClick: () => { m.compose = { keys: [r.pk] }; m.ctab = "compose"; ctx.go("cards"); } })) : null));
  };

  const story = p ? h("div", { class: "rb-wk-story" }) : null;
  // 2.2.22 성능: 기록 목록은 ‘기록’ 탭을 처음 열 때 만든다(인물을 고를 때마다 요소 천 개 넘게 미리 만들고 대부분 버렸다)
  let storyBuilt = false; const buildStory = () => { if (p && !storyBuilt) { storyBuilt = true; personDetail(env, story, r.pk, true); } };

  // 신고 #32(2.2.68): 인물 삭제는 위키 문서와 이 채팅의 장기 기억 기록을 함께 지운다(기록이 남으면 ‘위키 없는 인물 만들기’로 다시 떠올랐다). 기록만 있는 인물도 지울 수 있다.
  const delBtn = (doc ? ed : !!(p && r.pk)) ? btn("인물 삭제", { size: "sm", kind: "danger", onClick: async () => {
    if (!(await confirmDialog(ctx.win, { title: `${r.name} 인물을 지울까요?`, body: `${doc ? "인물 문서·기본 성격과 " : ""}이 채팅의 장기 기억 기록이 함께 지워지고 되돌릴 수 없어요(기억 백업으로만). 합치기와 달리 다른 인물 기록은 건드리지 않아요.${doc ? " 📌 고정한 항목이 남아 있으면 먼저 풀어야 해요." : ""}`, ok: "삭제", danger: true }))) return;
    m.wkSel = "";
    await memStore(ctx).updateFolder(env.bot.id, env.chatItem.id, (f) => {
      if (doc && f.wiki?.documents?.[doc.id]) f.wiki = removePerson(f.wiki, doc.id);
      if (r.pk && f.people?.[r.pk]) delete f.people[r.pk];
    }).then(() => { ctx.toast(`${r.name}을(를) 지웠어요.`); (env.redrawView ?? env.redraw)(); }).catch(fail(ctx));
  } }) : null;
  // v1.8.3 개편: 탭(요약 / 관계 / 상세 정보 / 기록). 기존 블록은 상세 정보·기록 탭으로 그대로 옮긴다.
  const actions = ed ? h("span", { class: "rb-mem-rowact" }, btn("요약 정리", { size: "sm", onClick: () => aiOpen("refresh") }), btn("직접 지시하기", { size: "sm", onClick: () => aiOpen("command") }),
    delBtn) : (p && r.pk ? h("span", { class: "rb-mem-rowact" }, delBtn) : null);
  const slotLabel = Object.fromEntries(METER_SLOTS.map(([s, l]) => [s, l]));
  const metrics = (doc?.metrics ?? []).map((x) => ({ label: slotLabel[x.slotId] ?? x.slotId, slot: x.slotId, value: x.value, min: x.minimum ?? 0, max: x.maximum ?? 100, stage: x.stageLabel ?? "", targets: (x.targetRefs ?? []).map(nameOf).filter(Boolean) }));
  // addon-rebuild 수동 고치기: 이름·별칭(별칭을 대표 이름으로 올리기 포함), 두 사람 사이 관계 지우기
  const nkey = (x) => String(x ?? "").toLowerCase().replace(/\s+/g, "");
  const renameDialog = async () => {
    if (!doc || !ed) return;
    const nm = h("input", { class: "rb-input", value: doc.title, "aria-label": "대표 이름" }), al = h("input", { class: "rb-input", value: (doc.aliases ?? []).join(", "), "aria-label": "별칭" });
    const chipsBox = h("div", { class: "rb-wk2-chips" });
    const paintChips = () => replace(chipsBox, listOf(al.value).map((a) => h("button", { type: "button", class: "rb-wk2-chip", title: "이 별칭을 대표 이름으로", onClick: () => { const r2 = promoteAlias(nm.value, listOf(al.value), a); nm.value = r2.title; al.value = r2.aliases.join(", "); paintChips(); } }, `${a} → 대표 이름`)));
    al.addEventListener("input", paintChips); paintChips();
    const res = await modal(ctx.win, (done) => h("div", { class: "rb-dialog", role: "dialog", "aria-modal": "true", "aria-label": "이름·별칭 고치기", style: "max-width:520px;display:flex;flex-direction:column;gap:10px" },
      h("b", null, "이름·별칭 고치기"), h("p", { class: "rb-muted", style: "margin:0;white-space:normal" }, "풀네임을 대표 이름으로 두고 애칭은 별칭으로 두면, 대화에서 애칭으로 불러도 같은 인물로 기록해요."),
      h("label", { class: "rb-mem-field" }, h("span", null, "대표 이름"), nm), h("label", { class: "rb-mem-field" }, h("span", null, "별칭 (쉼표로 구분)"), al),
      h("small", { class: "rb-muted" }, "별칭을 눌러 대표 이름으로 바꿀 수 있어요(지금 이름은 별칭으로 내려가요)."), chipsBox,
      h("div", { class: "rb-dialog-actions" }, btn("취소", { onClick: () => done(null) }), btn("저장", { kind: "primary", onClick: () => done({ title: nm.value.trim(), aliases: listOf(al.value) }) }))));
    if (!res?.title) return;
    await commit((w) => editDocMeta(w, doc.id, { title: res.title, aliases: res.aliases }), "이름·별칭을 고쳤어요.");
    // 12-15 신고 #206: 위키 제목만 바꾸면 기록할 때마다 이름 맞추기(alignDocTitles)가 장기기억 인물 이름으로 되돌렸다 → 인물 이름도 같이 바꾸고 옛 이름은 별칭으로(페르소나는 제외)
    if (p) await editFolder(env, (f) => { const q = f.people?.[r.pk]; if (!q) return; const old = q.name;
      if (res.title && !/^\{\{user\}\}$/i.test(String(old ?? "").trim())) q.name = res.title;
      q.aliases = [...new Set([...(q.aliases ?? []), old, res.title, ...res.aliases].filter((x) => x && nkey(x) !== nkey(q.name)))];
      if (old && nkey(old) !== nkey(q.name)) relinkNames(f, [old], q.name); });
  };
  // 신고 #81 중요 인물: 로어북에 없어도 로어북 인물처럼 강조해 기록한다(이름이 나오면 꼭 묻고, 먼저, 혼자 자세히). ‘로어북에 없는 인물 지우기’에서도 빠진다.
  const importantBtn = () => {
    const on = !!env.folder?.important?.[doc.id];
    return btn(on ? "⭐ 중요 인물" : "☆ 중요 인물로", { size: "sm", kind: on ? "primary" : "",
      title: on ? "중요 인물이에요 — 로어북 인물처럼 자세히 기록해요. 누르면 풀어요" : "로어북에 없어도 로어북 인물처럼 자세히 기록해요",
      onClick: () => editFolder(env, (f) => { f.important ??= {}; if (f.important[doc.id]) delete f.important[doc.id]; else f.important[doc.id] = true; })
        .then(() => ctx.toast(on ? `${r.name}을(를) 중요 인물에서 뺐어요.` : `${r.name}을(를) 중요 인물로 정했어요. 다음 기록부터 자세히 남겨요.`)).catch(fail(ctx)) });
  };
  const removeRelation = async (other) => {
    if (!(await confirmDialog(ctx.win, { title: `${r.name} ↔ ${other} 관계를 지울까요?`, body: "두 사람 사이의 감정·관계 종류·관계 변화 기록과, 위키에서 서로를 대상으로 적힌 항목을 지워요. 두 인물과 다른 관계는 그대로예요. 대화에서 다시 엮이면 새로 기록될 수 있어요.", ok: "지우기", danger: true }))) return;
    const odoc = Object.values(wiki?.documents ?? {}).find((d) => d?.type === "Character" && [d.title, ...(d.aliases ?? [])].some((n) => nkey(n) === nkey(other)));
    const selfNames = [r.name, doc?.title, ...(doc?.aliases ?? []), ...(p?.aliases ?? [])], otherNames = [other, odoc?.title, ...(odoc?.aliases ?? [])];
    await editFolder(env, (f) => { removePairMemory(f, selfNames, otherNames); });
    if (ed && doc && odoc) await commit((w) => removePairWiki(w, doc.id, odoc.id).scope, "관계를 지웠어요.");
    else again();
  };
  // 2.4.0 위키 연결: 이 인물과 엮인 인물·장소·물건·세력·목표·소문
  // 2.4.0 목업: 연결 상자는 캐릭터 카드 위가 아니라 인물 위키 › 목표 탭 '🔗 연결된 항목'(같은 내용). 예전 배치(B4 아님)에서만 위에 둔다
  const links = wkLayoutOf(mem(ctx)) === "B4" ? null : linkBox(env.folder, "person", doc?.title ?? r.name, (x) => goLink(ctx, x, { redraw: env.redraw }));
  // 12-10 기록 고치기(사용자 요청): 이 인물이 들어간 모든 기록을 한 창에서 · 편집 모드를 켜면 카드마다 그 카드 기록 고치기
  const editCur = { chaId: env.bot.id, chatId: env.chatItem.id };
  const openEdit = (cats, title) => openEditAll(ctx, ctx.memory, editCur, { person: r.name, cats, title: cats ? `기록 고치기 · ${title}` : undefined }).then(() => (env.redrawView ?? env.redraw)()).catch(fail(ctx));
  const mm = mem(ctx), editOn = !!mm.wkEdit && env.backend?.id === "local";
  const editBtns = env.backend?.id === "local" ? [btn("✎ 기록 고치기", { size: "sm", id: "rb-wk-editall", title: "이 인물이 들어간 모든 기록(감정·호칭·추억·갈등·목표·몸 상태·위키 문서…)을 한 창에서 고쳐요", onClick: () => openEdit(null) }),
    btn(editOn ? "편집 모드 끄기" : "편집 모드", { size: "sm", kind: editOn ? "primary" : undefined, id: "rb-wk-editmode", title: "켜면 카드마다 ‘기록 고치기’ 버튼이 생겨 그 카드에 쓰인 기록을 바로 고쳐요", onClick: () => { mm.wkEdit = !editOn; (env.redrawView ?? env.redraw)(); } })] : [];
  const page = h("div", { class: "rb-wk-page" }, editOn ? h("style", null, WIKI_EDIT_CSS) : null, links, personTabs(env, { r, doc, p, removeRelation, header: h("span", { class: "rb-mem-rowact" }, ...editBtns, doc && ed ? importantBtn() : null, ed ? btn("이름·별칭 고치기", { size: "sm", id: "rb-wk-rename", title: "대표 이름을 풀네임으로 바꾸거나 별칭을 고쳐요", onClick: () => renameDialog().catch(fail(ctx)) }) : null, p && env.backend?.id === "local" ? btn("⏳ 회귀·채팅 이사", { size: "sm", title: "이 인물만 기억을 안고 처음으로 돌아가거나, 기억만 들고 새 채팅으로 옮겨요(새 채팅을 만들어요)", onClick: () => regressFrom(env, r.pk).catch(fail(ctx)) }) : null,
      env.caps?.analyze && env.backend?.id === "local" ? btn("인물 합치기", { size: "sm", id: "rb-wk-merge", title: "이름이 달라 둘로 나뉜 같은 사람을 하나로 합쳐요. 합치기 전에 바뀔 내용을 보여 줘요", onClick: () => mergePerson(env, { pk: r.pk, docId: doc?.id ?? null, name: r.name }).catch(fail(ctx)) }) : null,
      doc && env.backend?.id === "local" ? btn("📔 일기", { size: "sm", title: "이 인물의 시점으로 최근 일을 한 단락 써서 마지막 응답 맨 아래에 붙여요(AI 1번)", onClick: () => import("./extracards.js").then((x) => x.diaryFromWiki(env, doc)).catch(fail(ctx)) }) : null,
      doc && env.backend?.id === "local" ? btn("↗ 다른 봇으로", { size: "sm", title: "이 인물을 다른 봇의 채팅 기억으로 복사해요", onClick: () => import("./extracards.js").then((x) => x.openMovePerson(env, doc)).catch(fail(ctx)) }) : null, actions), metrics, gauges: () => gaugeRows(env, doc, p),
    info: (go) => infoTab(env, { doc, p, r, ed, profile, groups, commit, nameOf, aiNew, addMetricFlow, editProfileAll, go,
      K: { ORDER, MEMBERS, ALWAYS, LABEL, SUB, AXES: PROFILE_AXES, AXIS_LABEL, band, METER_SLOTS, TEXT_FIELDS },
      makeProfile: () => commit((w) => ensureProfile(w, doc.id), "만들었어요. 이제 직접 수정이나 AI 작성을 쓸 수 있어요."),
      makeDoc: () => commit((w) => createBlankPerson(w, r.name), "위키 문서를 만들었어요."),
      plan: doc ? fillPlan(wiki, [doc]) : null, askFill: async () => { const plan = fillPlan(wiki, [doc]); if (plan.total && await confirmDialog(ctx.win, { title: `AI로 빈칸 채우기 · ${doc.title}`, body: `${[...plan.full, ...plan.metricOnly].map(planLine).join("\n")}\n\n이미 있는 본문·성격은 고치지 않아요. AI 호출이 일어나요.`, ok: "채우기 시작" })) await fillEmptyPeople(env, plan); },
      gauges: () => gaugeRows(env, doc, p), panel: ed && env.advanced ? wikiPanel(env, doc) : null }),
    adult: { cyc: env.cycleOn && doc ? cycleOf(doc) : null, panel: ed && env.advanced && doc ? wikiPanel(env, doc, { adult: true }) : null },
    onLog: buildStory, logBlocks: [manage(), story ? section("story", "이야기 기록", story, null, null, "사건 · 관계 · 상태 · 약속을 한 목록으로 봐요. 항목 오른쪽 ‘수정’으로 고치거나 지워요.") : null] }));
  if (editOn) wikiEditMode(page, { open: openEdit });
  return page;
}
