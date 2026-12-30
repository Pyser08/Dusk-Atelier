// 인물 합치기(미리보기 포함): 남길 인물과 합칠 인물을 고르면, 인물 문서가 둘 다 있을 때는 리수폿 통합 규칙으로 변경안을 만들고
// 충돌 항목마다 남길 쪽을 고르게 한다. 사건 기록·별칭은 Dusk 쪽도 함께 합친다.
import { h, replace } from "../../dom.js";
import { btn, modal, note, confirmDialog } from "../../kit.js";
import { fail } from "./common.js";
import { mergeEntries, planEntryMerge, applyEntryMerge, duskMerge, alignDocTitles } from "../../../engine/peoplemerge.js";
import { duplicateGroups, mergeAllDuplicates } from "../../../engine/peopledupe.js";
import { linkChanges, undoLinks } from "../../../engine/mergeundo.js";
import { diagnoseWiki, linkDocs } from "../../../engine/wikihealth.js";
import { mergeIntoPersona, undoPersonaMerge } from "../../../engine/personamerge.js";

const show = (v) => v == null || v === "" ? "없음" : Array.isArray(v) ? v.map(show).join(" · ") : typeof v === "object" ? Object.values(v).map(show).join(" / ") : String(v);
const OPT = { keep: "남길 인물 값", source: "합칠 인물 값", exclude: "이 항목 제외" };

export { duskMerge };

// 합치면서 바뀐 관계·감정 기록도 백업에 덧붙인다(되돌리기용)
const mergeFolder = async (env, snap, fn) => {
  const M = env.ctx.memory; let links = [];
  await M.store.updateFolder(env.bot.id, env.chatItem.id, (f) => { const before = JSON.parse(JSON.stringify({ ...f, people: null, wiki: null })); fn(f); links = linkChanges(before, f); });
  await M.store.updateIndex((i) => { const s = (i.mergeBackups ?? []).find((x) => x.at === snap.at); if (s) s.links = links; });
};

// pair(12-12 관계도에서 열 때): { items, a, b } — a는 누른 인물, b는 상대(없으면 고르기). 남길 쪽은 두 사람 중 하나를 누른다. 합쳤으면 남긴 항목을 돌려준다
export async function openMerge(env, people, pair = null) {
  const { ctx } = env, M = ctx.memory;
  const shown = new Set(people.map(([, p]) => p));  // 목록에 보이는 인물 + 어떤 인물과도 이어지지 않은 위키 문서(중복)
  const items = pair?.items ?? mergeEntries(env.folder, { visible: (p) => shown.has(p) });
  if (items.length < 2) return ctx.toast("합칠 인물이 둘 이상 있어야 해요.");
  const slots = (() => { try { return JSON.parse(M.lib.base.slots).slots; } catch { return []; } })();
  return modal(ctx.win, (done) => {
    let keepK = pair?.a ?? items[0].id, srcK = pair ? (pair.b ?? items.find((i) => i.id !== pair.a).id) : items[1].id, plan = null, choices = {}, err = "";
    const body = h("div"), entry = (id) => items.find((i) => i.id === id), docOf = (id) => env.folder.wiki?.documents?.[entry(id)?.docId] ?? null;
    const pick = (label, get, set) => h("label", { class: "rb-mem-field" }, h("span", null, label), h("select", { class: "rb-input", "aria-label": label, onChange: (e) => { set(e.target.value); plan = null; choices = {}; err = ""; paint(); } }, items.map((i) => h("option", { value: i.id, selected: i.id === get() }, i.name + (i.pk ? "" : " (위키 문서만)")))));
    // 관계도용: 상대 고르기 + 둘 중 남길 쪽 고르기. 이름만 남은 기록(ghost)은 남길 수 없다
    let pa = keepK, pb = srcK;
    const reset = () => { plan = null; choices = {}; err = ""; };
    const recsOf = (e) => (e.pk ? env.folder.people?.[e.pk]?.records?.length : 0) ?? 0;
    const setKeep = (id) => { keepK = id; srcK = id === pa ? pb : pa; };
    const guess = () => { const A = entry(pa), B = entry(pb); setKeep(!!A.ghost !== !!B.ghost ? (A.ghost ? pb : pa) : recsOf(B) > recsOf(A) ? pb : pa); };
    const pairPick = () => h("div", null,
      h("label", { class: "rb-mem-field" }, h("span", null, `‘${entry(pa).name}’와(과) 합칠 상대`), h("select", { class: "rb-input", id: "rb-merge-other", "aria-label": "합칠 상대", onChange: (e) => { pb = e.target.value; reset(); guess(); paint(); } }, items.filter((i) => i.id !== pa).map((i) => h("option", { value: i.id, selected: i.id === pb }, i.name + (i.ghost ? " (이름만 남은 기록)" : i.pk ? "" : " (위키 문서만)"))))),
      h("fieldset", { class: "rb-mem-chats", style: "border:0;padding:0;margin:10px 0" }, h("legend", null, "누구를 남길까요?"), [pa, pb].map((id) => { const e = entry(id), off = !!e.ghost && !entry(id === pa ? pb : pa).ghost;
        return h("label", { class: "rb-mem-check" }, h("input", { type: "radio", name: "rb-merge-keep", value: id, checked: id === keepK, disabled: off || null, onChange: () => { setKeep(id); reset(); paint(); } }), `${e.name} · ${e.ghost ? "이름만 남은 기록" : `기록 ${recsOf(e)}개`}`); })));
    if (pair) guess();
    const make = () => {
      err = ""; plan = null; choices = {};
      try {
        plan = planEntryMerge(env.folder, entry(keepK), entry(srcK), { slotDefinitions: slots });
        if (plan) for (const c of plan.conflicts) choices[c.id] = c.options[0];
      } catch (e) { err = e?.message ?? String(e); }
      paint();
    };
    const apply = async () => {
      try {
        // 합치기 전 백업: 두 인물과 두 위키 문서를 그대로 보관(최근 5건). 인물 메뉴 ‘합치기 되돌리기’로 복원한다.
        const ek = entry(keepK), es = entry(srcK), a = docOf(keepK), b = docOf(srcK), clone = (v) => v == null ? null : JSON.parse(JSON.stringify(v));
        const snap = { at: Date.now(), botId: env.bot.id, chatId: env.chatItem.id, keepK: ek.pk, srcK: es.pk, keepName: ek.name, srcName: es.name,
          people: Object.fromEntries([ek.pk, es.pk].filter((k) => k && env.folder.people[k]).map((k) => [k, clone(env.folder.people[k])])), docs: { [a?.id ?? ""]: clone(a), [b?.id ?? ""]: clone(b) } };
        delete snap.docs[""];
        await M.store.updateIndex((i) => { i.mergeBackups = [snap, ...(i.mergeBackups ?? [])].slice(0, 5); });
        await mergeFolder(env, snap, (f) => applyEntryMerge(f, ek, es, plan, choices));
        ctx.toast("합쳤어요."); done(pair ? ek : null); env.redraw();
      } catch (e) { err = e?.message ?? String(e); paint(); }
    };
    // 신고 #376: 막힌 때 ‘합치기’를 눌러도 아무 일이 없었다 → 무엇이 막는지 알리고 그 자리로 옮긴다
    const stuck = () => { ctx.toast(`아직 합칠 수 없어요. ${plan.blockers[0].label}: ${plan.blockers[0].message}`, { error: true }); body.querySelector(".rb-merge-stop")?.scrollIntoView?.({ block: "center" }); };
    const paint = () => {
      const a = docOf(keepK), b = docOf(srcK), both = !!(a && b && a.id !== b.id);
      replace(body,
        h("p", { class: "rb-muted" }, "합칠 인물은 사라지고, 이름은 별칭으로 남아요. 합치기 전에 변경 내용을 먼저 보여 드려요."),
        ...(pair ? [pairPick()] : [pick("남길 인물", () => keepK, (v) => { keepK = v; }), pick("합칠 인물", () => srcK, (v) => { srcK = v; })]),
        keepK === srcK ? note("warn", "서로 다른 인물을 골라 주세요.") : null,
        !both ? note("info", "인물 문서가 둘 다 있을 때만 위키 항목까지 합쳐요. 지금은 사건 기록과 별칭만 합쳐져요.") : null,
        err ? note("err", err) : null,
        both && !plan && keepK !== srcK ? btn("합치기 변경 내용 보기", { onClick: make }) : null,
        plan ? h("div", null,
          plan.blockers?.length ? h("div", { class: "rb-merge-stop" }, note("err", plan.blockers.map((x) => `${x.label}: ${x.message}`).join("\n"))) : null,
          plan.preview?.length ? h("details", { class: "rb-mem-man", open: true }, h("summary", null, `합쳐지는 내용 ${plan.preview.length}개`), h("ul", null, plan.preview.slice(0, 40).map((x) => h("li", null, typeof x === "string" ? x : x.label ?? show(x))))) : null,
          plan.conflicts.length ? h("div", null, h("h4", null, "겹치는 항목 — 남길 쪽을 골라 주세요"), plan.conflicts.map((c) => h("article", { class: "rb-card rb-mem-chg" }, h("b", null, c.label),
            h("div", { class: "rb-mem-diff" }, h("div", null, h("small", { class: "rb-muted" }, "남길 인물"), h("pre", { class: "rb-mem-pre" }, show(c.keepValue))), h("div", null, h("small", { class: "rb-muted" }, "합칠 인물"), h("pre", { class: "rb-mem-pre" }, show(c.sourceValue)))),
            h("div", { class: "rb-mem-chats" }, c.options.map((o) => h("label", { class: "rb-mem-check" }, h("input", { type: "radio", name: c.id, checked: choices[c.id] === o, onChange: () => { choices[c.id] = o; } }), OPT[o] ?? o)))))) : null) : null);
    };
    paint();
    return h("div", { class: "rb-dialog", role: "dialog", "aria-modal": "true", style: "width:min(680px,96vw);max-height:90vh;overflow:auto" }, h("h3", null, "인물 합치기"), body,
      h("div", { class: "rb-dialog-actions" }, btn("취소", { onClick: () => done(null) }), btn("합치기", { kind: "primary", onClick: () => { if (keepK === srcK) return; const a = docOf(keepK), b = docOf(srcK), both = a && b && a.id !== b.id; if (both && !plan) return make(); if (plan?.blockers?.length) return stuck(); apply(); } })));
  });
}

// 12-15 신고 #201: 페르소나(나)와 합치기 — 나와 같은 사람인데 따로 생긴 인물을 나에게 합친다. 되돌리기는 인물 메뉴 ‘합치기 되돌리기’
export async function mergeWithPersona(env, entry) {
  const { ctx } = env, M = ctx.memory;
  if (!entry) return false;
  if (!(await confirmDialog(ctx.win, { title: `‘${entry.name}’을(를) 나(페르소나)와 합칠까요?`, body: `‘${entry.name}’은(는) 사라지고 이름은 ‘나의 다른 이름’으로 남아요. 다음부터 기억·위키 기록이 이 이름을 나로 봐요.\n· 사건 기록은 나에게 합쳐져요\n· 위키 인물 문서는 지우고, 다른 인물 문서에서 이 사람을 가리키던 관계·수치는 나를 가리키게 바꿔요\n\n합친 뒤 인물 메뉴의 ‘합치기 되돌리기’로 돌릴 수 있어요(바로 되돌릴 때만 — 그 뒤 나에게 쌓인 기록은 사라져요).`, ok: "나와 합치기" }))) return false;
  let r = null, links = [];
  await M.store.updateFolder(env.bot.id, env.chatItem.id, (f) => { const before = JSON.parse(JSON.stringify({ ...f, people: null, wiki: null })); r = mergeIntoPersona(f, entry); links = linkChanges(before, f); });
  const snap = { at: Date.now(), kind: "persona", botId: env.bot.id, chatId: env.chatItem.id, keepK: null, srcK: entry.pk, keepName: "나(페르소나)", srcName: entry.name, people: {}, docs: {}, persona: r.backup, links };
  await M.store.updateIndex((i) => { i.mergeBackups = [snap, ...(i.mergeBackups ?? [])].slice(0, 5); });
  ctx.toast(`‘${entry.name}’을(를) 나와 합쳤어요.`); env.redraw(); return true;
}

// 합치기 되돌리기: 이 채팅에서 가장 최근에 합친 것을 합치기 전 상태로 되돌린다(그 뒤 두 인물에 쌓인 기록은 사라진다).
export async function restoreLastMerge(env) {
  const { ctx } = env, M = ctx.memory, idx = await M.store.getIndex();
  const snap = (idx.mergeBackups ?? []).find((x) => String(x.botId) === String(env.bot.id) && String(x.chatId) === String(env.chatItem.id));
  if (!snap) return ctx.toast("되돌릴 합치기 기록이 없어요.");
  if (!(await confirmDialog(ctx.win, { title: "합치기를 되돌릴까요?", body: `‘${snap.srcName}’을(를) ‘${snap.keepName}’에 합치기 전(${new Date(snap.at).toLocaleString()})으로 돌려요. 그 뒤에 두 인물에 쌓인 기록은 사라져요.`, ok: "되돌리기", danger: true }))) return;
  await M.store.updateFolder(env.bot.id, env.chatItem.id, (f) => {
    if (snap.kind === "persona") { undoPersonaMerge(f, snap.persona, { pk: snap.srcK }); undoLinks(f, snap.links); return; }   // 12-15 페르소나와 합치기
    for (const [k, v] of Object.entries(snap.people)) f.people[k] = v;
    if (f.wiki?.documents) for (const [id, d] of Object.entries(snap.docs)) f.wiki.documents[id] = d;
    undoLinks(f, snap.links);   // 12-12: 관계·감정·관계 종류도 합치기 전으로(예전 백업엔 없음 → 그대로)
  });
  await M.store.updateIndex((i) => { i.mergeBackups = (i.mergeBackups ?? []).filter((x) => x !== snap && x.at !== snap.at); });
  ctx.toast("합치기 전으로 되돌렸어요."); env.redraw(); return true;
}

// 같은 이름 인물 한 번에 합치기: 이름이 같은 항목을 묶어 보여 주고, 확인하면 한꺼번에 합친다(겹치는 값은 남길 쪽). 합치기 되돌리기로 복원할 수 있다.
// group(12-13 기억 돌보기): 그 묶음만 묻고 합친다. 합쳤으면 true
export async function mergeSameNames(env, people, group = null) {
  const { ctx } = env, M = ctx.memory, shown = new Set(people.map(([, p]) => p));
  const groups = group ? [group] : duplicateGroups(env.folder, { visible: (p) => shown.has(p) });
  if (!groups.length) return ctx.toast("이름이 같은 인물이 없어요.");
  const list = groups.slice(0, 12).map((g) => `· ${[...new Set(g.map((e) => e.name))].join(" ← ")}${new Set(g.map((e) => e.name)).size === 1 ? ` ×${g.length}` : ""}`).join("\n") + (groups.length > 12 ? `\n… 외 ${groups.length - 12}묶음` : "");
  if (!(await confirmDialog(ctx.win, { title: group ? "같은 사람으로 합칠까요?" : "같은 이름 인물을 합칠까요?", body: `${groups.length}묶음, 모두 ${groups.reduce((n, g) => n + g.length - 1, 0)}명이 사라지고 이름은 별칭으로 남아요.\n겹치는 항목은 내용이 많은 쪽 값을 써요.\n\n${list}\n\n합친 뒤 인물 메뉴의 ‘합치기 되돌리기’로 돌릴 수 있어요.`, ok: "합치기" }))) return;
  const slots = (() => { try { return JSON.parse(M.lib.base.slots).slots; } catch { return []; } })();
  const clone = (v) => v == null ? null : JSON.parse(JSON.stringify(v)), ents = groups.flat();
  const snap = { at: Date.now(), botId: env.bot.id, chatId: env.chatItem.id, keepK: groups[0][0].pk, srcK: groups[0][1].pk, keepName: groups[0][0].name, srcName: `같은 이름 ${groups.length}묶음`,
    people: Object.fromEntries(ents.filter((e) => e.pk && env.folder.people[e.pk]).map((e) => [e.pk, clone(env.folder.people[e.pk])])), docs: Object.fromEntries(ents.filter((e) => e.docId && env.folder.wiki?.documents?.[e.docId]).map((e) => [e.docId, clone(env.folder.wiki.documents[e.docId])])) };
  await M.store.updateIndex((i) => { i.mergeBackups = [snap, ...(i.mergeBackups ?? [])].slice(0, 5); });
  let res = { merged: 0, skipped: [] };
  await mergeFolder(env, snap, (f) => { res = mergeAllDuplicates(f, { slotDefinitions: slots, ...(group ? { only: group.map((e) => e.id), visible: (p) => !/^\{\{user\}\}$/i.test(String(p?.name ?? "").trim()) } : {}) }); });
  ctx.toast(res.skipped.length ? `${res.merged}명을 합쳤어요. ${res.skipped.length}명은 충돌이 있어 건너뛰었어요(${res.skipped.slice(0, 3).join(", ")}). 직접 합쳐 주세요.` : `${res.merged}명을 합쳤어요.`);
  env.redraw(); return res.merged > 0;
}

// 위키 점검: 중복 이름·빈 문서·끊어진 연결을 보여 준다. 중복이 있으면 바로 한 번에 합치기로 이어진다. 진단만 하고 자동으로 고치지는 않는다.
export async function openWikiHealth(env, people) {
  const { ctx } = env, shown = new Set(people.map(([, p]) => p));
  const r = diagnoseWiki(env.folder, { visible: (p) => shown.has(p) });
  const rows = [["문서", `${r.documents}개 (인물 ${r.characters}명)`], ["같은 이름", r.duplicates.length ? r.duplicates.slice(0, 8).map((x) => `${x.name} ×${x.count}`).join(", ") + (r.duplicates.length > 8 ? ` 외 ${r.duplicates.length - 8}` : "") : "없음"],
    ["내용 없는 인물 문서", r.empty.length ? r.empty.slice(0, 8).join(", ") + (r.empty.length > 8 ? ` 외 ${r.empty.length - 8}` : "") : "없음"],
    ["인물 이름과 다른 제목의 문서", r.misnamed.length ? r.misnamed.slice(0, 6).map((x) => `${x.person} ← ‘${x.doc}’`).join(", ") + (r.misnamed.length > 6 ? ` 외 ${r.misnamed.length - 6}` : "") : "없음"],
    ["Dusk 기록과 이어지지 않은 문서", r.unlinked.length ? `${r.unlinked.length}개: ${r.unlinked.slice(0, 8).join(", ")}${r.unlinked.length > 8 ? ` 외 ${r.unlinked.length - 8}` : ""}` : "없음"], ["끊어진 연결", r.broken.length ? r.broken.slice(0, 5).join(", ") + (r.broken.length > 5 ? ` 외 ${r.broken.length - 5}` : "") : "없음"]];
  const again = await modal(ctx.win, (done) => h("div", { class: "rb-dialog", role: "dialog", "aria-modal": "true", style: "width:min(560px,96vw);max-height:90vh;overflow:auto" },
    h("h3", null, "위키 점검"), r.ok && !r.unlinked.length ? note("info", "눈에 띄는 문제가 없어요.") : null,
    h("div", { style: "display:flex;flex-direction:column;gap:8px;margin:10px 0" }, rows.map(([k, v]) => h("div", null, h("small", { class: "rb-muted" }, k), h("div", null, v)))),
    h("div", { class: "rb-dialog-actions" }, r.unlinked.length ? btn("Dusk 기록과 잇기", { onClick: () => done("link") }) : null, r.misnamed.length ? btn("문서 이름을 인물 이름으로 맞추기", { onClick: () => done("align") }) : null, r.duplicates.length ? btn("같은 이름 한 번에 합치기", { kind: "primary", onClick: () => done(true) }) : null, btn("닫기", { onClick: () => done(null) }))));
  if (again === "link") {
    let res = { linked: [], skipped: [] };
    await ctx.memory.store.updateFolder(env.bot.id, env.chatItem.id, (f) => { res = linkDocs(f); });
    ctx.toast(`${res.linked.length}개 문서를 Dusk 기록과 이었어요.${res.skipped.length ? ` 이름이 겹치는 ${res.skipped.length}개(${res.skipped.slice(0, 3).join(", ")})는 ‘인물 합치기’에서 합쳐 주세요.` : ""}`);
    return env.redraw();
  }
  if (again === "align") {   // 2.2.2: 합치기 뒤 옛 이름으로 남은 문서를 인물 이름으로(옛 이름은 별칭으로). 위키 호감도와 관계도가 같은 인물을 가리키게 된다
    let fixed = [];
    await ctx.memory.store.updateFolder(env.bot.id, env.chatItem.id, (f) => { fixed = alignDocTitles(f); });
    ctx.toast(fixed.length ? `${fixed.length}개 문서 이름을 맞췄어요: ${fixed.slice(0, 3).map((x) => `${x.from} → ${x.to}`).join(", ")}` : "맞출 문서가 없어요.");
    return env.redraw();
  }
  if (again) await mergeSameNames(env, people);
}
