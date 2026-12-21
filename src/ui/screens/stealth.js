// 더스크 스텔스 화면: 켜기 토글 · 모양 고르면 바로 적용 · 세부 설정/진단은 접기.
import { h, replace } from "../dom.js";
import { icon } from "../icons.js";
import { btn, segmented, note, toggleRow, confirmDialog } from "../kit.js";
import { PRESETS, PRESET_IDS, mergeLabels } from "../../data/stealth.js";
import { loadStealth, saveStealth, enableStealth, disableStealth, runDiagnosis } from "../../data/stealth-apply.js";
import { syncShell, setDuskOpen } from "../../data/stealth-shell.js";
import { introOf } from './intro.js';

// 진단 결과는 화면 밖에 둔다: '5초 뒤 진단'은 창을 닫았다 다시 여는데, 다시 열면 이 화면을 새로 그려 결과가 사라졌다
let diag = "", redraw = null;
const openFolds = {};   // 세부 설정·진단 접기 열림 상태   // redraw: 지금 떠 있는 화면의 다시 그리기(진단이 끝났을 때 새로 연 화면에 보이게)
// 플러그인 iframe에서는 clipboard API가 막히는 판이 있다 → 숨긴 글상자를 골라 복사 명령으로 한 번 더
async function copyText(win, text) {
  try { await win.navigator.clipboard.writeText(text); return true; } catch { /* 아래로 */ }
  const d = win.document, ta = d.createElement("textarea");
  ta.value = text; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;width:1px;height:1px";
  d.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
  try { return d.execCommand("copy"); } catch { return false; } finally { ta.remove(); }
}

// 머리 아이콘: 고른 그림을 64px PNG로 줄여 data 주소로(기기에만 저장). 큰 그림이 저장소를 채우지 않게
async function shrinkIcon(file, size = 64) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("그림을 읽지 못했어요")); i.src = url; });
    const c = document.createElement("canvas"); c.width = c.height = size;
    const k = Math.min(size / img.width, size / img.height), w = img.width * k, hh = img.height * k;
    c.getContext("2d").drawImage(img, (size - w) / 2, (size - hh) / 2, w, hh);
    return c.toDataURL("image/png");
  } finally { URL.revokeObjectURL(url); }
}
var LABEL_FIELDS = [["title", "상단 제목 (비우면 봇 이름)"], ["sub", "상단 제목 뒤 글"], ["model", "입력창 옆 문구"], ["left", "입력창 왼쪽 아래 문구"], ["note", "화면 아래 안내 글"], ["tool", "답변 앞 작업 줄"], ["think", "생성 중 문구"], ["user", "사이드바 사용자 이름 (비우면 페르소나)"], ["plan", "사이드바 요금제 글"]];

export async function renderStealth(ctx) {
  setDuskOpen(true);   // 이 화면은 Dusk 창 안 → 닫힐 때(hideContainer) 다시 보인다
  let st = await loadStealth(ctx.api);
  let pick = st.active ?? "claude";
  const wrap = h("div", { class: "rb-section rb-scroll", style: "flex:1;min-height:0;gap:12px" });   // rb-main은 넘치는 걸 자르므로 화면 자체가 스크롤 상자여야 한다
  const persist = () => saveStealth(ctx.api, st).catch((e) => ctx.toast(`저장하지 못했어요: ${e?.message ?? e}`, { error: true }));
  const run = async (fn, okMsg) => {
    try { st = await fn(); await persist(); await syncShell(ctx.api, st).catch(() => {}); if (okMsg) ctx.toast(okMsg); }
    catch (e) { ctx.toast(`적용하지 못했어요: ${e?.message ?? e}`, { error: true }); }
    draw();
  };
  const refresh = () => st.active && run(() => enableStealth(ctx.api, st.active, st));   // 켜진 상태에서 옵션을 바꾸면 바로 다시 적용
  const turnOn = (id) => run(() => enableStealth(ctx.api, id, st), `${PRESETS[id].label} 모양을 켰어요. 안 바뀌면 새로고침해 주세요`);
  const turnOff = () => run(() => disableStealth(ctx.api, st), "원래 모양으로 되돌렸어요");
  const restore = async () => {
    if (!await confirmDialog(ctx.win, { title: "원래 테마로 되돌리기", body: "리스 설정의 커스텀 CSS·채팅 HTML을 스텔스를 켜기 전 값으로 되돌려요.", ok: "되돌리기" })) return;
    turnOff();
  };

  const diagnose = async (delay = 0) => {
    openFolds.diag = true;
    diag = delay ? `${delay}초 뒤 진단해요 — 지금 Dusk 창을 닫고 채팅 화면을 보여 주세요. 끝나면 다시 열어 결과를 확인하세요.` : "진단 중…"; redraw?.();
    if (delay) await new Promise((r) => setTimeout(r, delay * 1000));
    try {
      const r = await runDiagnosis(ctx.api);
      diag = [`계열: ${r.target ?? "알 수 없음"}`, ...Object.entries(r.counts).map(([k, v]) => `${k}: ${v}`), ...(r.db ? [`리스 설정: 채팅 테마 ${r.db.theme || "(없음)"}, 커스텀 CSS ${r.db.cssLen}자, 채팅 HTML ${r.db.htmlLen}자`] : []), "", ...r.lines, ...(r.db?.fold ? ["", ...r.db.fold] : []), ...(r.db?.layout ? ["", ...r.db.layout] : [])].join("\n");
    } catch (e) { diag = `진단하지 못했어요: ${e?.message ?? e}`; }
    redraw?.();
  };
  const fold = (key, title, hint, ...kids) => {   // 원하는 사람만 여는 접기(열림 상태는 다시 그려도 유지)
    const d = h("details", { class: "rb-fold wide", open: !!openFolds[key], "data-fold": key }, h("summary", null, h("span", { class: "t" }, title), h("span", { class: "h" }, hint), icon("down", 16)), h("div", { class: "rb-fold-body" }, ...kids));
    d.addEventListener("toggle", () => { openFolds[key] = d.open; });
    return d;
  };
  function draw() {
    const L = mergeLabels(pick, st.labels?.[pick]);
    const choose = (id) => { if (id === pick && st.active === id) return; pick = id; if (st.active) turnOn(id); else draw(); };   // 켜져 있으면 누르는 즉시 그 모양으로
    const idx = PRESET_IDS.indexOf(pick), step = (d) => choose(PRESET_IDS[(idx + d + PRESET_IDS.length) % PRESET_IDS.length]);
    const chips = PRESET_IDS.map((id) => h("button", { type: "button", class: "rb-stx-chip", "aria-pressed": id === pick ? "true" : "false", "data-preset": id, onClick: () => choose(id) }, PRESETS[id].label + (st.active === id ? "  ● 켜짐" : "")));
    const stage = h("div", { class: "rb-stx" },
      h("div", { class: "rb-stx-top" }, h("b", null, PRESETS[pick].label), h("span", { class: "rb-muted" }, `${idx + 1} / ${PRESET_IDS.length}`), st.active === pick ? h("span", { class: "rb-stx-on" }, "켜짐") : null),
      h("div", { class: "rb-stx-view" },
        h("button", { type: "button", class: "rb-stx-nav", "aria-label": "이전 모양", onClick: () => step(-1) }, icon("back", 18)),
        stealthPreview(pick, st.scheme === "auto" ? ctx.state.mode : st.scheme),
        h("button", { type: "button", class: "rb-stx-nav next", "aria-label": "다음 모양", onClick: () => step(1) }, icon("back", 18))),
      h("small", { class: "rb-muted rb-stx-desc" }, PRESETS[pick].desc),
      h("div", { class: "rb-stx-chips", role: "group", "aria-label": "모양" }, ...chips));
    const fields = LABEL_FIELDS.map(([k, name]) => {
      const inp = h("input", { type: "text", class: "rb-input", value: L[k], maxlength: 80, placeholder: "비우면 이 장식을 빼요", "aria-label": name });
      inp.addEventListener("change", () => { st.labels = { ...st.labels, [pick]: { ...st.labels?.[pick], [k]: inp.value } }; persist(); if (st.active === pick) refresh(); });
      return h("label", { class: "rb-lfield" }, h("b", null, name), inp);
    });
    // 12-21 새 UI: 새 머리(이럴 때·처음이라면). 옛 코어·'원래 UI'면 원래 제목·설명
    const head = introOf(ctx, "stealth", { help: ["양옆 화살표나 아래 이름(클로드·GPT 등)으로 모양을 골라요. 위 그림이 바로 바뀌어요.", "'더스크 스텔스 켜기'를 켜면 리스 채팅에 그 모양이 입혀져요. 리스의 커스텀 CSS·채팅 HTML 칸을 써요.", "끄면 켜기 전 값으로 되돌려요. 이상하면 '원래 테마로 되돌리기'를 눌러요."] });
    replace(wrap,
      head ?? h("h3", { class: "rb-h3" }, "더스크 스텔스"),
      head ? null : h("p", { class: "rb-muted" }, "리스 채팅을 다른 AI 채팅 앱처럼 보이게 해요. 켜면 리스의 커스텀 CSS·채팅 HTML 칸을 쓰고, 끄면 원래 값으로 되돌려요."),
      stage,
      toggleRow("더스크 스텔스 켜기", st.active ? `지금 ${PRESETS[st.active].label} 모양이에요. 위에서 다른 모양을 누르면 바로 바뀌어요` : "켜면 위에서 고른 모양이 바로 적용돼요", !!st.active, (v) => v ? turnOn(pick) : turnOff()),
      toggleRow("홈 화면도 바꾸기", "끄면 채팅 화면만 바꾸고 리스 홈(채팅 밖)은 원래대로 둬요", !!st.changeHome, (v) => { st.changeHome = v; persist(); refresh(); }),
      h("div", { class: "rb-row", style: "display:flex;gap:8px" }, btn("원래 테마로 되돌리기", { onClick: restore })),   // 꺼진 것으로 보여도 리스 설정에 스텔스가 남을 수 있어 늘 보인다
      segmented([["auto", "기기 설정 따라"], ["light", "항상 밝게"], ["dark", "항상 어둡게"]], st.scheme, (v) => { st.scheme = v; persist(); refresh(); }, "밝기"),
      fold("detail", "세부 설정", "이미지 접기·사이드바·아이콘·문구",
        toggleRow("이미지 접기", "답변의 큰 이미지를 ‘파일 N개 읽음, 명령어 N개 실행함’ 줄 아래로 접어요. 누르면 펼쳐져요", st.hideImages, (v) => { st.hideImages = v; persist(); refresh(); }),
        toggleRow("사이드바 아바타 흐리게", "캐릭터 얼굴이 작게 보여도 알아보기 어렵게 해요", st.blurAvatars, (v) => { st.blurAvatars = v; persist(); refresh(); }),
        toggleRow("사이드바 숨기기", "왼쪽 목록을 통째로 숨겨요", st.hideSidebar, (v) => { st.hideSidebar = v; persist(); refresh(); }),
        h("h4", { class: "rb-h4" }, `${PRESETS[pick].label} 머리 아이콘`),
        iconRow(),
        h("h4", { class: "rb-h4" }, `${PRESETS[pick].label} 문구`),
        ...fields),
      fold("diag", "진단", "화면이 이상할 때 원인 찾기",
        toggleRow("최소 모드 (스크롤 문제 점검용)", "화면 전체·입력창 꾸밈을 빼고 말풍선만 꾸며요. 스크롤이 되는지 알려 주세요", !!st.minimal, (v) => { st.minimal = v; persist(); refresh(); }),
        h("div", { class: "rb-row", style: "display:flex;gap:8px;flex-wrap:wrap" }, btn("화면 진단", { onClick: () => diagnose(0) }), btn("5초 뒤 진단", { onClick: () => diagnose(5) }), diag && !/중…|뒤 진단해요/.test(diag) ? btn("결과 복사", { onClick: async () => { if (await copyText(globalThis, diag)) ctx.toast("진단 결과를 복사했어요"); else ctx.toast("복사하지 못했어요. 결과 글을 길게 눌러 복사해 주세요.", { error: true }); } }) : null),
        diag ? h("pre", { class: "rb-muted", style: "white-space:pre-wrap;font-size:12px;margin:0;user-select:text" }, diag) : null,
        note("info", "화면에 안 바뀌면 리스를 새로고침해 주세요. 리스 업데이트로 화면 구조가 바뀌면 일부가 어긋날 수 있어요."))
    );
  }
  function iconRow() {   // 사이드바 이름 앞 작은 그림. 비우면 기본값(SHELL_KINDS.icon, 지금은 없음)
    const cur = st.icons?.[pick];
    const file = h("input", { type: "file", accept: "image/png,image/jpeg,image/webp,image/gif,image/svg+xml", style: "display:none" });
    file.addEventListener("change", async () => {
      const f = file.files?.[0]; if (!f) return;
      try { st.icons = { ...st.icons, [pick]: await shrinkIcon(f) }; await persist(); await syncShell(ctx.api, st).catch(() => {}); ctx.toast("머리 아이콘을 바꿨어요"); draw(); }
      catch (e) { ctx.toast(`그림을 넣지 못했어요: ${e?.message ?? e}`, { error: true }); }
    });
    return h("div", { class: "rb-row", style: "display:flex;align-items:center;gap:10px" },
      cur ? h("span", { style: `width:28px;height:28px;flex:none;border-radius:6px;background:center/contain no-repeat url('${cur}')`, "aria-label": "지금 아이콘" }) : h("small", { class: "rb-muted" }, "그림 없음"),
      btn(cur ? "다른 그림 고르기" : "그림 고르기", { size: "sm", onClick: () => file.click() }),
      cur ? btn("지우기", { size: "sm", onClick: async () => { const n = { ...st.icons }; delete n[pick]; st.icons = n; await persist(); await syncShell(ctx.api, st).catch(() => {}); draw(); } }) : null,
      file, h("small", { class: "rb-muted" }, "고른 그림은 이 기기에만 저장돼요"));
  }
  redraw = draw;
  draw();
  replace(ctx.main, wrap);
}

// 모양 미리보기: 프리셋 색(밝게/어둡게)으로 그린 작은 채팅 화면. 실제 적용 CSS와 같은 색 값을 쓴다.
function stealthPreview(id, mode) {
  const p = PRESETS[id], c = (mode === "light" ? p.light : p.dark) ?? p.dark;
  return h("div", { class: "rb-stx-prev", "aria-label": `${p.label} 미리보기`, style: { background: c.bg, color: c.fg, fontFamily: p.font, "--r": `${p.radius ?? 16}px`, "--ir": `${p.input ?? 24}px` } },
    h("div", { class: "u", style: { background: c.bubble } }, "오늘 숲 속 오두막에 도착했어."),
    h("div", { class: "a" }, "문을 열자 장작 타는 냄새가 났다. 리아는 젖은 망토를 벗으며 난로 쪽으로 손짓했다."),
    h("div", { class: "in", style: { background: c.inputBg, borderColor: c.line2 } }, h("span", { style: { color: c.dim } }, "메시지 입력…"), h("i", { style: { background: p.accent } })));
}
