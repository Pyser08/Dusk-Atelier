// 12-10 모든 기록 고치기 창 (사용자 요청): 장기기억이 이 채팅에 남긴 모든 칸을 인물별·칸별로 보고 고친다. 로직은 engine/editall.js(순수).
// 홈 도구 '기록 고치기'와 인물 위키(인물 화면 '기록 고치기' · 편집 모드의 카드별 ✎)에서 같은 창을 연다.
import { h } from "../../dom.js";
import { btn, modal, note, confirmDialog } from "../../kit.js";
import { categoriesOf, rowsOf, fieldsOf, mainKeyOf, applyEdit, toggleLock, deleteRow, addRow, blankOf, replaceRaw, peopleOf, involves, aliasesOf, matches, snapshot, restore, isLocked, labelOfField, GROUP_ORDER, USER } from "../../../engine/editall.js";
import { userNamesOf } from "./careui.js";

const CSS = `
.rb-dialog.rb-ea{width:min(1080px,97vw)!important;max-width:none!important;height:min(860px,92vh);max-height:100%!important;display:flex;flex-direction:column;gap:0!important;padding:0!important;overflow:hidden!important}
.rb-ea *{box-sizing:border-box}
.rb-ea-head{display:flex;align-items:center;gap:10px;padding:14px 18px 10px;flex-wrap:wrap}
.rb-ea-head h3{margin:0;font-size:17px;letter-spacing:-.02em}
.rb-ea-seg{display:inline-flex;padding:3px;border-radius:999px;background:var(--rb-surf2,#ffffff0d);border:1px solid var(--rb-line,#ffffff14)}
.rb-ea-seg button{border:0;background:none;color:var(--rb-sub,#bbb);font:inherit;font-size:12.5px;padding:5px 14px;border-radius:999px;cursor:pointer}
.rb-ea-seg button.on{background:var(--rb-acc,#8f7cff);color:#fff;font-weight:700}
.rb-ea-search{flex:1;min-width:150px;max-width:300px;margin-left:auto;padding:7px 12px;border-radius:999px;border:1px solid var(--rb-line2,#ffffff26);background:var(--rb-surf2,#ffffff0a);color:inherit;font:inherit}
.rb-ea-sub{flex-basis:100%;color:var(--rb-mute,#999);font-size:11.5px;line-height:1.5;margin:0}
.rb-ea-msg:empty{display:none}.rb-ea-msg{padding:0 18px 8px}
.rb-dialog.rb-ea>.rb-ea-body{flex:1 1 auto;min-height:0}
.rb-ea-body{display:grid;grid-template-columns:220px minmax(0,1fr);min-height:0;border-top:1px solid var(--rb-line,#ffffff14)}
.rb-ea-body.solo{grid-template-columns:minmax(0,1fr)}
.rb-ea-nav{border-right:1px solid var(--rb-line,#ffffff14);overflow:auto;padding:8px 8px 30px}
.rb-ea-nav h6{margin:14px 10px 5px;font-size:11px;color:var(--rb-mute,#999);font-weight:800;letter-spacing:.04em}
.rb-ea-nav button{display:flex;width:100%;align-items:center;gap:8px;text-align:left;border:0;background:none;color:var(--rb-sub,#ccc);font:inherit;font-size:12.5px;padding:7px 10px;border-radius:10px;cursor:pointer;min-height:34px}
.rb-ea-nav button:hover{background:#ffffff0a}
.rb-ea-nav button.on{background:var(--rb-acc-soft,#8f7cff26);color:var(--rb-text,#fff);font-weight:700}
.rb-ea-nav button em{margin-left:auto;font-style:normal;font-size:11px;color:var(--rb-mute,#999)}
.rb-ea-av{width:26px;height:26px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:12px;color:#1a1530;flex:none;background:hsl(var(--h,260) 70% 78%)}
.rb-ea-av.lg{width:48px;height:48px;font-size:19px}
.rb-ea-chips{display:none}
.rb-ea-main{overflow:auto;padding:14px 18px 40px}
.rb-ea-title{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 2px}
.rb-ea-title h4{margin:0;font-size:15px}
.rb-ea-desc{color:var(--rb-mute,#999);font-size:12px;margin:0 0 10px}
.rb-ea-list{display:flex;flex-direction:column;gap:6px}
.rb-ea-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;align-items:start;padding:9px 12px;border-radius:12px;border:1px solid var(--rb-line,#ffffff12);background:var(--rb-surf2,#ffffff06)}
.rb-ea-row:hover{border-color:var(--rb-line2,#ffffff2a)}
.rb-ea-row.locked{border-left:3px solid var(--rb-acc,#8f7cff)}
.rb-ea-row.open{border-color:var(--rb-acc,#8f7cff);background:color-mix(in srgb,var(--rb-acc,#8f7cff) 7%,transparent)}
.rb-ea-v{font-size:13.5px;line-height:1.55;word-break:break-word;white-space:pre-wrap}
.rb-ea-v.empty{color:var(--rb-mute,#999);font-style:italic}
.rb-ea-tags{display:flex;gap:5px;flex-wrap:wrap;margin-top:5px}
.rb-ea-tag{font-size:11px;padding:1px 8px;border-radius:999px;background:#ffffff0f;color:var(--rb-sub,#ccc);white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis}
.rb-ea-tag i{font-style:normal;color:var(--rb-mute,#999);margin-right:3px}
.rb-ea-tag.lock{background:color-mix(in srgb,var(--rb-acc,#8f7cff) 22%,transparent);color:var(--rb-text,#fff)}
.rb-ea-acts{display:flex;gap:2px;opacity:.4}
.rb-ea-row:hover .rb-ea-acts,.rb-ea-row.open .rb-ea-acts{opacity:1}
@media (hover:none){.rb-ea-acts{opacity:1}}
.rb-ea-ib{border:0;background:none;color:var(--rb-sub,#ccc);font-size:13px;width:30px;height:30px;border-radius:8px;cursor:pointer}
.rb-ea-ib:hover{background:#ffffff16}
.rb-ea-form{grid-column:1/-1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 12px;padding-top:10px;margin-top:4px;border-top:1px solid var(--rb-line,#ffffff14)}
.rb-ea-fl{display:flex;flex-direction:column;gap:4px;min-width:0}
.rb-ea-fl.w{grid-column:1/-1}
.rb-ea-fl label{font-size:11px;color:var(--rb-mute,#999);font-weight:600}
.rb-ea-fl input,.rb-ea-fl textarea{padding:7px 10px;border-radius:9px;border:1px solid var(--rb-line2,#ffffff26);background:var(--rb-bg,#0e0d14);color:inherit;font:inherit;font-size:13px;width:100%}
.rb-ea-fl input[type=checkbox]{width:auto}
.rb-ea-fl textarea{min-height:60px;resize:vertical;line-height:1.5}
.rb-ea-fl textarea.json{font:11.5px ui-monospace,Menlo,monospace;min-height:100px}
.rb-ea-ff{grid-column:1/-1;display:flex;gap:6px;justify-content:flex-end;align-items:center;flex-wrap:wrap}
.rb-ea-ff small{margin-right:auto;color:var(--rb-mute,#999);font-size:11px}
.rb-ea-add{width:100%;border:1px dashed var(--rb-line2,#ffffff30);background:none;color:var(--rb-sub,#ccc);font:inherit;font-size:12.5px;padding:8px;border-radius:12px;cursor:pointer;margin-top:6px}
.rb-ea-empty{padding:12px;border-radius:12px;border:1px dashed var(--rb-line,#ffffff1a);color:var(--rb-mute,#999);font-size:12px;text-align:center}
.rb-ea-raw{margin-top:16px}.rb-ea-raw summary{cursor:pointer;color:var(--rb-mute,#999);font-size:12px}
.rb-ea-raw textarea{width:100%;min-height:180px;margin-top:6px;font:11.5px ui-monospace,Menlo,monospace;padding:10px;border-radius:10px;border:1px solid var(--rb-line2,#ffffff26);background:var(--rb-bg,#0e0d14);color:inherit}
.rb-ea-ph{display:flex;gap:12px;align-items:center;padding:12px 14px;border-radius:16px;border:1px solid var(--rb-line,#ffffff14);background:linear-gradient(135deg,color-mix(in srgb,var(--rb-acc,#8f7cff) 14%,transparent),transparent 70%);margin-bottom:12px;flex-wrap:wrap}
.rb-ea-ph .n{flex:1;min-width:160px}.rb-ea-ph b{font-size:18px;display:block}.rb-ea-ph small{color:var(--rb-mute,#999);font-size:12px}
.rb-ea-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:12px;align-items:start}
.rb-ea-sec{border:1px solid var(--rb-line,#ffffff14);border-radius:16px;padding:12px 12px 10px;background:var(--rb-surf,#ffffff04)}
.rb-ea-sec h5{margin:0 0 8px;font-size:13px;display:flex;align-items:center;gap:6px}
.rb-ea-sec h5 em{font-style:normal;font-size:11px;color:var(--rb-mute,#999);font-weight:400}
.rb-ea-sec h5 .sp{flex:1}
.rb-ea-sec h5 button{border:0;background:none;color:var(--rb-acc,#b3a6ff);font:inherit;font-size:12px;cursor:pointer;padding:7px 8px;margin:-7px -8px -7px 0;border-radius:999px}
.rb-ea-gh{margin:16px 2px 8px;font-size:13.5px}
.rb-ea-foot{display:flex;gap:8px;align-items:center;padding:10px 18px;border-top:1px solid var(--rb-line,#ffffff14);font-size:12px;color:var(--rb-mute,#999)}
.rb-ea-foot .sp{flex:1}
@media (max-width:760px){
  .rb-ea{width:100vw;height:100dvh;border-radius:0!important}
  .rb-ea-search{max-width:none;flex-basis:100%;order:5}
  .rb-ea-body{grid-template-columns:minmax(0,1fr)}
  .rb-ea-nav{display:none}
  .rb-ea-chips{display:flex;gap:6px;overflow-x:auto;padding:8px 12px;border-top:1px solid var(--rb-line,#ffffff14)}
  .rb-ea-chips button{flex:none;border:1px solid var(--rb-line2,#ffffff26);background:none;color:var(--rb-sub,#ccc);font:inherit;font-size:12px;padding:5px 11px;border-radius:999px;min-height:32px}
  .rb-ea-chips button.on{background:var(--rb-text,#fff);color:var(--rb-win,#111);font-weight:700}
  .rb-ea-main{padding:12px}
  .rb-ea-form{grid-template-columns:minmax(0,1fr)}
  .rb-ea-grid{grid-template-columns:minmax(0,1fr)}
}`;
const shown = (n) => (n === USER ? "나" : n);
const hueOf = (t) => { let x = 0; for (const c of String(t)) x = (x * 31 + c.codePointAt(0)) % 360; return x; };
const av = (p, cls = "") => h("span", { class: `rb-ea-av ${cls}`, style: `--h:${hueOf(p)}`, "aria-hidden": "true" }, [...shown(p)][0] ?? "?");
const PERSON_FIELDS = ["who", "from", "a", "name", "title"];

// opts: { person, cats(칸 키 목록 — 주면 그 칸만, 위키 카드에서), title }
export async function openEditAll(ctx, M, cur, opts = {}) {
  const store = M?.store ?? ctx?.memory?.store; if (!store) throw new Error("장기 기억이 다시 켜지는 중이에요. 잠시 뒤 다시 눌러 주세요.");
  let scoped = Array.isArray(opts.cats) && opts.cats.length ? new Set(opts.cats) : null;
  let folder = await store.getFolder(cur.chaId, cur.chatId);
  if (!folder) throw new Error("이 채팅에는 아직 기억이 없어요.");
  const inScope = (k) => !scoped || [...scoped].some((s) => k === s || k.startsWith(s + "."));
  if (scoped && !categoriesOf(folder, { withEmpty: true }).some((c) => inScope(c.key))) scoped = null;   // 이 카드의 칸이 아직 없으면 그 인물 전체로
  const st = { mode: opts.person || scoped ? "person" : "person", person: opts.person ?? null, cat: null, editing: null, q: "", undo: null, last: "" };
  const users = () => userNamesOf(folder);
  const msg = h("div", { class: "rb-ea-msg" }), nav = h("nav", { class: "rb-ea-nav" }), chips = h("div", { class: "rb-ea-chips" }), main = h("main", { class: "rb-ea-main" });
  const seg = h("span", { class: "rb-ea-seg" }), foot = h("span"), undoBtn = btn("↶ 되돌리기", { size: "sm", disabled: true, onClick: () => undo() });
  const say = (kind, t) => msg.replaceChildren(t ? note(kind, t) : "");
  const cats = () => categoriesOf(folder, { withEmpty: true }).filter((c) => inScope(c.key));
  const people = () => peopleOf(folder);
  if (!st.person) st.person = people()[0] ?? USER;
  const nameOpts = (p) => ({ aliases: aliasesOf(folder, p), userNames: users() });

  // 저장: 칸 하나를 바꾸기 전 모습을 되돌리기용으로 남긴다
  async function save(catKey, label, fn) {
    let out;
    try {
      await store.updateFolder(cur.chaId, cur.chatId, (fo) => { const snap = snapshot(fo, catKey); out = fn(fo); if (out?.ok === false) throw Object.assign(new Error(out.why), { soft: true }); st.undo = { catKey, snap, label }; });
      folder = await store.getFolder(cur.chaId, cur.chatId) ?? folder; st.last = label; say("", ""); return out;
    } catch (e) { say("err", e?.message ?? String(e)); return null; }
    finally { paint(); }
  }
  async function undo() {
    const u = st.undo; if (!u) return;
    await store.updateFolder(cur.chaId, cur.chatId, (fo) => restore(fo, u.catKey, u.snap)).catch((e) => say("err", e?.message ?? e));
    folder = await store.getFolder(cur.chaId, cur.chatId) ?? folder; st.undo = null; st.last = `되돌림 · ${u.label}`; paint();
  }

  const tagsOf = (cat, row, ctxPerson) => {
    const it = row.item, out = [];
    if (row.person && row.person !== ctxPerson) out.push(h("span", { class: "rb-ea-tag" }, h("i", null, "인물"), row.person));
    if (row.key && cat.shape === "map" && cat.key !== "people") out.push(h("span", { class: "rb-ea-tag" }, h("i", null, "항목"), String(row.key).replaceAll(USER, "나")));
    for (const f of fieldsOf(it, cat.key)) {
      if (f.type === "json" || f.type === "area" || f.value === "" || f.value == null || f.value === false) continue;
      if (String(f.value) === row.main) continue;
      if (ctxPerson && PERSON_FIELDS.includes(f.path) && (f.value === ctxPerson)) continue;
      out.push(h("span", { class: "rb-ea-tag", title: String(f.value) }, h("i", null, f.label), f.type === "bool" ? "예" : String(f.value).replaceAll(USER, "나")));
      if (out.length > 7) break;
    }
    if (isLocked(it)) out.push(h("span", { class: "rb-ea-tag lock" }, "🔒 잠김"));
    return out;
  };
  const formOf = (cat, row, isNew) => {
    const item = isNew ? blankOf(folder, cat.key) : row.item, mk = mainKeyOf(item), fs = fieldsOf(item, cat.key).filter((f) => !(isNew && f.ro)).sort((x, y) => (y.path === mk) - (x.path === mk) || (x.ro - y.ro));
    if (isNew && st.person && st.mode === "person") for (const f of fs) if (PERSON_FIELDS.includes(f.path) && !f.value) { f.value = st.person; break; }
    const needKey = isNew && cat.shape === "map";
    const ins = [];
    const box = h("div", { class: "rb-ea-form" },
      needKey ? h("div", { class: "rb-ea-fl w" }, h("label", null, "항목 이름(키) — 예: 시로코>{{user}}"), h("input", { type: "text", "data-key": "1", value: "" })) : null,
      ...fs.map((f) => { let el;
        if (f.type === "area" || f.type === "json") el = h("textarea", { class: f.type === "json" ? "json" : "", disabled: f.ro, spellcheck: f.type === "json" ? "false" : null }, String(f.value ?? ""));
        else if (f.type === "bool") el = h("input", { type: "checkbox", checked: !!f.value, disabled: f.ro });
        else el = h("input", { type: f.type === "num" ? "number" : "text", value: String(f.value ?? ""), disabled: f.ro, step: f.type === "num" ? "any" : null, placeholder: f.type === "list" ? "쉼표로 나눠 적어요" : null });
        ins.push([f, el]);
        return h("div", { class: ["rb-ea-fl", (f.type === "area" || f.type === "json") && "w"] }, h("label", null, f.label + (f.ro ? " (고칠 수 없음)" : "")), el); }),
      !fs.length && !needKey ? note("info", "고칠 글이 없는 항목이에요. 아래 원본(JSON)으로 고쳐 주세요.") : null,
      h("div", { class: "rb-ea-ff" }, h("small", null, isNew ? "직접 더한 항목은 잠겨 자동 기록이 지우지 않아요" : "저장하면 🔒 잠겨 자동 기록이 덮지 않아요"),
        btn("취소", { size: "sm", onClick: () => { st.editing = null; paint(); } }),
        btn(isNew ? "더하기" : "저장", { size: "sm", kind: "primary", onClick: async () => {
          const values = Object.fromEntries(ins.filter(([f]) => !f.ro).map(([f, el]) => [f.path, f.type === "bool" ? el.checked : el.value]));
          const key = box.querySelector("[data-key]")?.value ?? "";
          const fromTo = values.from && values.to ? `${values.from}>${values.to}` : "";
          const r = await save(cat.key, `${cat.label} ${isNew ? "더함" : "고침"}`, (fo) => isNew ? addRow(fo, cat.key, values, { key: key || fromTo, person: st.person }) : applyEdit(fo, cat.key, row.id, values));
          if (r) st.editing = null; paint(); } })));
    return box;
  };
  const rowEl = (cat, row, ctxPerson) => {
    const id = `${cat.key}|${row.id}`, open = st.editing === id, locked = isLocked(row.item), canLock = !["single", "plist"].includes(cat.shape) && !String(cat.key).startsWith("wiki.");   // 12-10 위키 문서는 잠그지 않는다(리수폿 규칙)
    return h("div", { class: ["rb-ea-row", locked && "locked", open && "open"] },
      h("div", null, h("div", { class: ["rb-ea-v", !row.main && "empty"] }, String(row.main || "(내용 없음)").replaceAll(USER, "나")), h("div", { class: "rb-ea-tags" }, tagsOf(cat, row, ctxPerson))),
      h("div", { class: "rb-ea-acts" },
        h("button", { type: "button", class: "rb-ea-ib", title: "고치기", "aria-label": "고치기", onClick: () => { st.editing = open ? null : id; paint(); } }, "✎"),
        canLock ? h("button", { type: "button", class: "rb-ea-ib", title: locked ? "잠금 풀기(다시 자동 기록)" : "잠그기(자동 기록이 안 덮음)", "aria-label": locked ? "잠금 풀기" : "잠그기", onClick: () => save(cat.key, `${cat.label} 잠금`, (fo) => { toggleLock(fo, cat.key, row.id); }) }, locked ? "🔒" : "🔓") : null,
        cat.shape !== "single" ? h("button", { type: "button", class: "rb-ea-ib", title: "지우기", "aria-label": "지우기", onClick: async () => {
          if (!(await confirmDialog(ctx.win, { title: "이 항목을 지울까요?", body: `‘${String(row.main).slice(0, 60)}’ — 바로 아래 ‘되돌리기’로 한 번은 되살릴 수 있어요.`, ok: "지우기", danger: true }))) return;
          save(cat.key, `${cat.label} 지움`, (fo) => { if (!deleteRow(fo, cat.key, row.id)) return { ok: false, why: "지우려던 항목이 그 사이 바뀌었어요." }; }); } }, "✕") : null),
      open ? formOf(cat, row, false) : null);
  };
  // 12-10 위키 문서는 인물 위키 화면에서 더한다(위키 규칙에 맞는 모양이 필요)
  const addEl = (cat) => cat.shape === "single" || String(cat.key).startsWith("wiki.") ? null : st.editing === `${cat.key}|new` ? h("div", { class: "rb-ea-row open" }, formOf(cat, null, true)) : h("button", { type: "button", class: "rb-ea-add", onClick: () => { st.editing = `${cat.key}|new`; paint(); } }, `+ ${cat.label} 더하기`);

  function catPage() {
    const cat = cats().find((c) => c.key === st.cat) ?? cats()[0]; if (!cat) return [h("div", { class: "rb-ea-empty" }, "고칠 기록이 없어요.")];
    st.cat = cat.key;
    const rows = rowsOf(folder, cat.key).filter((r) => matches(r, st.q));
    const raw = h("textarea", { spellcheck: "false" }, JSON.stringify(snapshot(folder, cat.key), null, 2));
    return [h("div", { class: "rb-ea-title" }, h("h4", null, cat.label), h("span", { class: "rb-muted", style: "font-size:11.5px" }, `${rows.length}개 · ${cat.group}`)),
      h("p", { class: "rb-ea-desc" }, "고친 항목은 잠겨 자동 기록이 덮지 않아요. 잠금을 풀면 다음 기록부터 다시 자동으로 바뀌어요."),
      h("div", { class: "rb-ea-list" }, rows.length ? rows.slice(0, 400).map((r) => rowEl(cat, r)) : h("div", { class: "rb-ea-empty" }, st.q ? "찾는 글이 없어요." : "아직 기록된 것이 없어요.")),
      rows.length > 400 ? note("info", `처음 400개만 보여요. 찾기로 좁혀 주세요.`) : null, addEl(cat),
      cat.key === "people.records" ? null : h("details", { class: "rb-ea-raw" }, h("summary", null, "원본(JSON)으로 보기·고치기 — 위에 안 보이는 값까지 모두"), raw,
        h("div", { style: "display:flex;gap:6px;justify-content:flex-end;align-items:center;margin-top:6px" }, h("small", { class: "rb-muted", style: "margin-right:auto" }, "모양(목록/묶음)은 그대로 두고 값만 고쳐 주세요. 틀리면 저장하지 않아요."),
          btn("원본 저장", { size: "sm", onClick: () => save(cat.key, `${cat.label} 원본 고침`, (fo) => replaceRaw(fo, cat.key, raw.value)) })))];
  }
  function personPage() {
    const p = st.person, opt = nameOpts(p);
    const secs = cats().map((c) => ({ c, rows: rowsOf(folder, c.key).filter((r) => involves(r, c.key, p, opt) && matches(r, st.q)) })).filter((x) => x.rows.length || scoped);
    const n = secs.reduce((s, x) => s + x.rows.length, 0);
    const addable = cats().filter((c) => !["single", "plist"].includes(c.shape) && !secs.some((x) => x.c.key === c.key));
    const pick = addable.length ? h("select", { class: "rb-ea-search", style: "max-width:240px;margin:0", "aria-label": "이 인물에 다른 칸 더하기", onChange: (e) => { const k = e.target.value; if (!k) return; st.editing = `${k}|new`; st.extra = k; paint(); } }, h("option", { value: "" }, "+ 다른 칸에 이 인물 항목 더하기"), ...addable.map((c) => h("option", { value: c.key }, `${c.group} · ${c.label}`))) : null;
    if (st.extra && !secs.some((x) => x.c.key === st.extra)) { const c = cats().find((x) => x.key === st.extra); if (c) secs.push({ c, rows: [] }); }
    const groups = GROUP_ORDER.map((g) => [g, secs.filter((x) => x.c.group === g)]).filter(([, l]) => l.length);
    return [h("div", { class: "rb-ea-ph" }, av(p, "lg"), h("div", { class: "n" }, h("b", null, shown(p)), h("small", null, `${n}개 항목 · ${secs.length}칸${opt.aliases.length ? ` · 다른 이름 ${opt.aliases.join(", ")}` : ""}`)), scoped ? null : pick),
      ...(groups.length ? groups.flatMap(([g, l]) => [h("h4", { class: "rb-ea-gh" }, g), h("div", { class: "rb-ea-grid" }, l.map(({ c, rows }) =>
        h("section", { class: "rb-ea-sec" }, h("h5", null, c.label, h("em", null, String(rows.length)), h("span", { class: "sp" }), scoped ? null : h("button", { type: "button", title: "이 칸 전체 보기", onClick: () => { st.mode = "cat"; st.cat = c.key; st.editing = null; paint(); } }, "전체 ›")),
          h("div", { class: "rb-ea-list" }, rows.length ? rows.map((r) => rowEl(c, r, p)) : h("div", { class: "rb-ea-empty", style: "padding:8px" }, "없음")), addEl(c))))]) : [h("div", { class: "rb-ea-empty" }, st.q ? "찾는 글이 없어요." : "이 인물이 들어간 기록이 아직 없어요.")])];
  }
  function paint() {
    seg.hidden = !!scoped;
    seg.replaceChildren(...(scoped ? [] : [["person", "인물별"], ["cat", "칸별"]].map(([k, l]) => h("button", { type: "button", class: st.mode === k ? "on" : "", onClick: () => { st.mode = k; st.editing = null; paint(); } }, l))));
    const cs = cats(), counts = (c) => c.count;
    if (st.mode === "person") {
      nav.replaceChildren(h("h6", null, "인물"), ...people().map((p) => h("button", { type: "button", class: p === st.person ? "on" : "", onClick: () => { st.person = p; st.editing = null; st.extra = null; paint(); main.scrollTop = 0; } }, av(p), shown(p))),
        ...(scoped ? [] : [h("h6", null, "채팅 전체"), ...["scenes", "open", "rels", "ignore"].map((k) => cs.find((c) => c.key === k)).filter(Boolean).map((c) => h("button", { type: "button", onClick: () => { st.mode = "cat"; st.cat = c.key; st.editing = null; paint(); } }, c.label, h("em", null, String(counts(c)))))]));
      chips.replaceChildren(...people().map((p) => h("button", { type: "button", class: p === st.person ? "on" : "", onClick: () => { st.person = p; st.editing = null; paint(); } }, shown(p))));
      main.replaceChildren(...personPage());
    } else {
      let g = ""; const items = [];
      for (const c of cs) { if (c.group !== g) { g = c.group; items.push(h("h6", null, g)); } items.push(h("button", { type: "button", class: c.key === st.cat ? "on" : "", onClick: () => { st.cat = c.key; st.editing = null; paint(); main.scrollTop = 0; } }, c.label, h("em", null, String(counts(c))))); }
      nav.replaceChildren(...items);
      chips.replaceChildren(...cs.map((c) => h("button", { type: "button", class: c.key === st.cat ? "on" : "", onClick: () => { st.cat = c.key; st.editing = null; paint(); } }, `${c.label} ${counts(c)}`)));
      main.replaceChildren(...catPage().filter(Boolean));
    }
    foot.textContent = st.last ? `마지막: ${st.last}` : "고친 항목은 바로 저장돼요.";
    undoBtn.disabled = !st.undo;
  }
  paint();
  const search = h("input", { "data-ime": "live", type: "search", class: "rb-ea-search", placeholder: "모든 기록에서 찾기", "aria-label": "기록 찾기", onInput: (e) => { st.q = e.target.value.trim(); paint(); } });
  return modal(ctx.win, (done) => h("div", { class: "rb-dialog rb-ea", role: "dialog", "aria-modal": "true", "aria-label": "기록 고치기" },
    h("style", null, CSS),
    h("div", { class: "rb-ea-head" }, h("h3", null, opts.title ?? "기록 고치기"), seg, search, btn("닫기", { size: "sm", onClick: () => done(true) }),
      h("p", { class: "rb-ea-sub" }, scoped ? `${shown(st.person)}의 이 카드에 쓰인 기록이에요. 고친 항목은 🔒 잠겨 자동 기록이 덮지 않아요.` : "장기기억이 이 채팅에 남긴 모든 기록을 고쳐요. 고친 항목은 🔒 잠겨 자동 기록이 덮지 않고, 잠금을 풀면 다시 자동으로 바뀌어요.")),
    msg, chips, h("div", { class: ["rb-ea-body", scoped && "solo"] }, scoped ? null : nav, main),
    h("div", { class: "rb-ea-foot" }, foot, h("span", { class: "sp" }), undoBtn)));
}
export { labelOfField };

// ── 인물 위키 편집 모드: 카드마다 '✎ 이 카드 기록 고치기'(그 카드에 쓰이는 칸만 열림) ──
// 카드 제목 → 칸(앞부분이 같으면 그 아래 칸 모두). 못 찾으면 그 인물 전체
const CARD_CATS = [
  [/호칭|말투/, ["talk"]], [/표정|버릇/, ["faces"]], [/추억/, ["bonds"]], [/갈등/, ["rifts"]], [/오해|착각/, ["beliefs"]], [/애인/, ["lovers"]],
  [/연표|전환/, ["tlUser", "rels"]], [/처음/, ["romance"]], [/감정|마음 흐름|호감/, ["emo", "romance"]], [/기대/, ["exp"]], [/관계/, ["extra.ties", "rels", "talk"]],
  [/순간|기록|이야기/, ["people.records", "scenes", "open"]], [/일기/, ["extra.diary"]], [/목표|노리는/, ["extra.goals"]], [/소문/, ["extra.rumors"]],
  [/흔적/, ["extra.marks"]], [/상태이상/, ["extra.status"]], [/옷차림|액세서리/, ["extra.outfit", "extra.outfits"]], [/종족/, ["extra.race"]],
  [/성감대|잠자리|욕망|성향|선호|금기|궁합|성인/, ["nsfw", "life", "drive"]], [/몸 상태|지금 상태/, ["life", "nsfw", "drive"]],
  [/수치|게이지/, ["gauge", "wiki.documents"]], [/신상|성격|성향|문서/, ["wiki.documents", "people"]], [/사람다움/, ["faces", "beliefs", "rifts", "bonds"]],
];
export function catsForCard(title) { for (const [re, ks] of CARD_CATS) if (re.test(title)) return ks; return null; }
const CARD = ".rb-wk2-card, .rb-wk3-card, .rb-life, .rb-rc-card, .rb-pb-face, .rb-wk2-moments";
export function wikiEditMode(page, { open }) {
  const mark = () => {
    for (const card of page.querySelectorAll(CARD)) {
      if (card.parentElement?.closest(CARD) || card.querySelector(":scope > .rb-ea-cardbtn")) continue;
      const head = card.querySelector("h3, h4, .rb-wk2-ch, b"), t0 = head?.querySelector("b, strong") ?? head;
      const title = String([...(t0?.childNodes ?? [])].map((n) => n.nodeType === 3 || n.tagName === "B" || n.tagName === "SPAN" && !n.className ? n.textContent : "").join("") || t0?.textContent || "").split(/\n|\+|고치기|다시 뽑기|직접 추가|·/)[0].replace(/^[^\p{L}]+/u, "").trim().slice(0, 24);
      const b = h("button", { type: "button", class: "rb-ea-cardbtn", title: `${title || "이 카드"}에 쓰인 기록을 고쳐요`, onClick: (e) => { e.stopPropagation(); open(catsForCard(title), title || "이 카드"); } }, "✎ 이 카드 기록 고치기");
      card.appendChild(b);
    }
  };
  mark();
  new MutationObserver(() => mark()).observe(page, { childList: true, subtree: true });
}
export const WIKI_EDIT_CSS = `.rb-ea-cardbtn{display:block;margin:10px 0 0 auto;border:1px dashed var(--rb-acc,#8f7cff);background:color-mix(in srgb,var(--rb-acc,#8f7cff) 8%,transparent);color:var(--rb-text,#fff);font:inherit;font-size:12px;padding:5px 12px;border-radius:999px;cursor:pointer}
.rb-ea-cardbtn:hover{background:color-mix(in srgb,var(--rb-acc,#8f7cff) 20%,transparent)}`;
