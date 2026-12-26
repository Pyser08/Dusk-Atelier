// 버그 신고 · 기능 건의 창(2.2.46, 건의는 2.2.68): 무슨 일이 있었는지 적고, 보낼 내용을 전부 미리 본 뒤 보낸다. 받은 번호를 알려 준다.
import { h } from '../dom.js';
import { btn, modal, note, segmented } from '../kit.js';
import { packShot, SHOT_LIMIT } from '../shotpack.js';
import { REPORT_MAX } from '../../data/hub.js';

// 건의는 허브 형식을 바꾸지 않고 글 앞에 표시를 붙여 보낸다(허브 목록에서 바로 구분)
export const SUGGEST_TAG = "[기능 건의] ";
export const tagReport = (kind, text) => (kind === "idea" ? SUGGEST_TAG : "") + String(text ?? "");

export async function openBugReport(ctx, { text: preset = "" } = {}) {
  const hub = ctx.hub;
  if (!hub || !(await hub.configured())) { ctx.toast("신고·건의 서버가 아직 준비되지 않았어요. GitHub 이슈로 알려 주세요.", { seconds: 6 }); return null; }
  return modal(ctx.win, (done) => {
    let kind = "bug";
    const PH = { bug: "무엇을 하다가 어떤 일이 있었나요? (예: 장기기억 탭을 열면 빈 화면이 떠요)", idea: "있으면 좋겠는 기능이나 바뀌면 좋겠는 점을 적어 주세요 (예: 로어북 여러 개에 확률을 한 번에 넣고 싶어요)" };
    const text = h("textarea", { class: "rb-input", rows: 6, placeholder: PH.bug, style: "width:100%;flex:none;min-height:8em", "data-autofocus": true });
    if (preset) text.value = preset;   // 신고 #108: 글자 크게·키보드로 창이 낮아지면 세로 flex에서 입력칸만 0으로 줄었다
    const kindSeg = segmented([["bug", "버그 신고"], ["idea", "기능 건의"]], kind, (v) => { kind = v; text.placeholder = PH[v]; withLogs.checked = v === "bug"; if (runeRow) runeRow.hidden = v !== "bug"; }, "보낼 종류");
    // 신고 #352: 긴 글이 4,000자에서 말없이 잘렸다. 한도에 가까워지면 남은 글자를 보이고, 넘으면 자르지 않고 보내기 전에 알린다
    const count = h("small", { class: "rb-muted rb-rcount", "aria-live": "polite", hidden: true }), won = (n) => n.toLocaleString("ko-KR"), size = () => tagReport(kind, text.value).length;
    const paintCount = () => { const n = size(), over = n > REPORT_MAX; count.hidden = n < REPORT_MAX * 0.8; count.classList.toggle("over", over); count.textContent = over ? `${won(n - REPORT_MAX)}자가 넘쳐요. 줄이거나 두 번에 나눠 보내 주세요.` : `${won(REPORT_MAX - n)}자 더 쓸 수 있어요.`; };
    text.addEventListener("input", paintCount);
    const contact = h("input", { class: "rb-input", placeholder: "연락받을 곳 (선택 · 아카 닉네임, 디스코드 등)", style: "width:100%;flex:none" });
    const withLogs = h("input", { type: "checkbox", checked: true });
    const preview = h("pre", { class: "rb-muted", style: "display:none;max-height:240px;overflow:auto;white-space:pre-wrap;word-break:break-all;font-size:11px;margin:0;padding:10px 12px;border-radius:8px;background:rgba(127,127,127,.12)" });
    const status = h("div");
    // 2.2.71 사진 첨부(3장까지, 보내기 전에 기기에서 줄임). 고르기·붙여넣기 둘 다
    const shots = [], thumbs = h("div", { style: "display:flex;gap:8px;flex-wrap:wrap" });
    const kb = (n) => `${Math.max(1, Math.round(n / 1024))}KB`;
    const paint = () => thumbs.replaceChildren(...shots.map((s, i) => h("span", { style: "position:relative;display:inline-block" },
      h("img", { src: `data:${s.type};base64,${s.data}`, alt: `사진 ${i + 1}`, style: "width:84px;height:84px;object-fit:cover;border-radius:8px;border:1px solid rgba(127,127,127,.3)" }),
      h("small", { class: "rb-muted", style: "display:block;text-align:center;font-size:11px" }, kb(s.size)),
      h("button", { type: "button", class: "rb-btn sm", "aria-label": `사진 ${i + 1} 빼기`, style: "position:absolute;top:2px;right:2px;padding:0 6px", onClick: () => { shots.splice(i, 1); paint(); } }, "✕"))));
    const addFiles = async (files) => {
      for (const f of [...files].filter((x) => /^image\//.test(x.type))) {
        if (shots.length >= SHOT_LIMIT) { status.replaceChildren(note("warn", `사진은 ${SHOT_LIMIT}장까지 붙일 수 있어요.`)); break; }
        status.replaceChildren(note("info", "사진을 줄이는 중이에요…"));
        try { const sh = await packShot(ctx.win, f); shots.push(sh); status.replaceChildren(sh.h / sh.w > 3 && sh.w < 500 ? note("warn", "아주 긴 캡처라 글씨가 작아졌어요. 읽기 어려우면 짧게 나눠 찍어 주세요.") : ""); } catch (e) { status.replaceChildren(note("err", e?.message ?? String(e))); }
      }
      paint();
    };
    const pick = h("input", { type: "file", accept: "image/*", multiple: true, style: "display:none", onChange: (e) => { addFiles(e.target.files ?? []); e.target.value = ""; } });
    const shotRow = h("div", { style: "display:flex;flex-direction:column;gap:6px" },
      h("div", { style: "display:flex;gap:8px;align-items:center;flex-wrap:wrap" }, btn("사진 붙이기", { size: "sm", onClick: () => pick.click() }), pick,
        h("small", { class: "rb-muted" }, `화면 사진 ${SHOT_LIMIT}장까지(합쳐 1MB) · 붙여넣기도 돼요 · 자동으로 줄여 보내요. 보이면 안 되는 내용은 가리고 올려 주세요.`)), thumbs);
    text.addEventListener("paste", (e) => { const fs = [...(e.clipboardData?.files ?? [])]; if (fs.length) { e.preventDefault(); addFiles(fs); } });
    let report = null;
    const build = async () => { report = await hub.buildReport({ text: tagReport(kind, text.value), contact: contact.value, withLogs: withLogs.checked }); preview.textContent = JSON.stringify(report, null, 2); return report; };
    const showBtn = btn("보낼 내용 보기", { onClick: async () => { await build(); preview.style.display = preview.style.display === "none" ? "block" : "none"; } });
    const sendBtn = btn("보내기", { kind: "primary", onClick: async () => {
      if (text.value.trim().length < 4) { status.replaceChildren(note("warn", kind === "idea" ? "바라는 점을 한 줄이라도 적어 주세요." : "무슨 일이 있었는지 한 줄이라도 적어 주세요.")); return; }
      if (size() > REPORT_MAX) { paintCount(); status.replaceChildren(note("warn", `글이 ${won(size() - REPORT_MAX)}자 넘쳐서 보내지 않았어요. 줄이거나 두 번에 나눠 보내 주세요.`)); text.focus(); return; }
      sendBtn.disabled = true; status.replaceChildren(note("info", "보내는 중이에요…"));
      try {
        const rep = await build(); if (shots.length) rep.shots = shots.length;
        const no = await hub.sendReport(rep);
        let lost = 0;
        if (no && shots.length) for (const [i, s] of shots.entries()) { status.replaceChildren(note("info", `사진 보내는 중이에요… (${i + 1}/${shots.length})`)); try { await hub.sendShot(no, s); } catch { lost++; } }
        if (lost) { status.replaceChildren(note("warn", `신고는 보냈어요(#${no}). 사진 ${lost}장은 보내지 못했어요.`)); sendBtn.remove(); return; }
        status.replaceChildren(note("ok", no ? `보냈어요. ${kind === "idea" ? "건의" : "신고"} 번호는 #${no} 이에요. 해결되면 연락받고 싶다면 아카에 다른 내용 없이 #${no} 리폿했다고만 남겨 주세요.` : "보냈어요. 고마워요!"));
        sendBtn.remove();
      } catch (e) { sendBtn.disabled = false; status.replaceChildren(note("err", e?.message ?? String(e))); }
    } });
    // 12-10 루네 점검(사용자 요청: 신고 창에서 분석할지 제보할지 고르게): 보내기 전에 루네가 리스·Dusk 상태를 보고 원인과 고칠 것을 알려 준다.
    // 고쳐지면 신고할 필요가 없고, 그래도 신고하면 루네 정리를 글 끝에 붙인다
    const runeBtn = ctx.openRuneDoctor ? btn("루네가 먼저 분석", { onClick: () => ctx.openRuneDoctor({ focus: "report", question: text.value.trim(), title: "루네 점검 · 신고 전에", onReport: (t) => { text.value = [text.value.trim(), "", t].filter((x, i) => x || i === 1).join("\n").trim(); paintCount(); status.replaceChildren(note("info", "루네 정리를 신고 글 끝에 붙였어요. 확인하고 보내 주세요.")); } }) }) : null;
    const runeRow = runeBtn ? h("div", { style: "display:flex;gap:8px;align-items:center;flex-wrap:wrap" }, runeBtn, h("small", { class: "rb-muted" }, "보내기 전에 루네가 설정·로어북·요청 기록을 보고 원인을 찾아요. 설정으로 고칠 수 있으면 바로 고칠 수 있어요.")) : null;
    return h("div", { class: "rb-dialog", role: "dialog", "aria-label": "버그 신고 · 기능 건의", style: "max-width:560px;display:flex;flex-direction:column;gap:10px" },
      h("h3", { class: "rb-h3" }, "버그 신고 · 기능 건의"),
      h("p", { class: "rb-muted", style: "margin:0" }, "개발자 서버로 바로 보내요. 대화 내용·봇·API 키는 보내지 않고, 키처럼 보이는 글은 가려요."),
      h("p", { class: "rb-muted", style: "margin:0" }, "보낸 뒤 아카에 다른 내용 없이 #(번호)만 적어 리폿했다고 남겨 주시면, 해결한 뒤 연락받을 수 있어요. 번호는 보내면 알려 드려요."),
      kindSeg, text, count, runeRow, shotRow, contact,
      h("label", { style: "display:flex;gap:8px;align-items:center" }, withLogs, h("span", null, "버전·애드온·환경과 최근 오류·실패 기록, 동작 기록, 모델 설정 요약(키·주소 제외)을 함께 보내기 (원인 찾기에 큰 도움이 돼요)")),
      preview, status,
      h("div", { class: "btns" }, showBtn, btn("닫기", { onClick: () => done(null) }), sendBtn));
  });
}
