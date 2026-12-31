// 빠른 설정 묶음 (1.8.3): 홈 '빠른 설정' 카드. 채팅 입력창 옆 메뉴의 토글은 data/chatmenu.js가 따로 맡는다.
import { h } from './dom.js';
import { switchEl, setSwitch, modal, btn, segmented } from './kit.js';
import { loadFabLook, saveFabLook, FAB_SIZES, FAB_LOOK_DEFAULT } from '../data/floatbtn.js';
import { loadFairOn, loadDiceOn } from '../data/fairplay.js';
import { loadStoryTimeOn } from '../data/storytime.js';
import { diceRow } from './dicedetail.js';
import { loadMemoryButtonOn } from '../data/memorybuttonkey.js';
import { loadDiceShow, loadCallShow, isBardHost } from '../data/turninfo.js';
import { outLenText, setFair as setFairQ, setDice as setDiceQ, setDiceShow as setDiceShowQ, setCallShow as setCallShowQ, setImgFix as setImgFixQ, setImgHint as setImgHintQ, setStory as setStoryQ, setPersonaFab, setFabShown } from './quickdata.js';

export function qsFade(card) {   // 12-11 캐시·PDF 상자도 같이 쓴다
  const more = h("button", { type: "button", class: "rb-qs-hint", "aria-label": "아래 설정 더 보기", onClick: () => card.scrollBy({ top: Math.max(120, card.clientHeight * 0.7), behavior: "smooth" }) }, "아래에 설정이 더 있어요 ⌄");
  const upd = () => { const m = card.scrollHeight - card.scrollTop - card.clientHeight > 4; card.classList.toggle("rb-qs-more", m); more.hidden = !m; };
  card.addEventListener("scroll", upd, { passive: true });
  try { new (card.ownerDocument.defaultView?.ResizeObserver ?? ResizeObserver)(upd).observe(card); } catch { /* 없으면 스크롤 때만 */ }
  setTimeout(upd, 0);
  return h("div", { class: "rb-qs-wrap" }, card, more);
}

// 플로팅 버튼 설정 창(옛 창 — 새 홈도 이걸 연다). onShown(v): 보이기를 바꿨을 때
export async function openFab(ctx, { onShown = () => {}, fail = () => {} } = {}) {
  let fabCur = await loadMemoryButtonOn(ctx.api).catch(() => true);
    let look = await loadFabLook(ctx.api);
    const apply = async (next) => { look = await saveFabLook(ctx.api, { ...look, ...next }); await ctx.memoryButton?.setLook?.(look)?.catch?.(() => {}); draw(); };
    const prev = h("span", { "aria-hidden": "true", style: "display:grid;place-items:center;border-radius:50%;color:#fff;border:1px solid rgba(255,255,255,.3);background:radial-gradient(circle at 32% 24%,rgba(255,255,255,.42),rgba(255,255,255,0) 58%),color-mix(in srgb,var(--rb-acc,#7c5cf0) 60%,transparent);box-shadow:0 4px 12px rgba(0,0,0,.25);transition:all .15s" }, "◎");
    const opIn = h("input", { type: "range", min: "20", max: "100", step: "5", style: "flex:1", "aria-label": "불투명도" });
    const opVal = h("b", { style: "min-width:44px;text-align:right" });
    const sizeHost = h("div");
    const sw = switchEl(fabCur, { label: "플로팅 버튼 보이기", onChange: async (v, el) => { el.setAttribute("aria-checked", v ? "true" : "false"); fabCur = v; onShown(v); try { ctx.toast(await setFabShown(ctx, v)); } catch (e) { fail(e); } } });
    function draw() {
      Object.assign(prev.style, { width: `${look.size}px`, height: `${look.size}px`, opacity: String(look.opacity), fontSize: `${Math.round(look.size * 0.42)}px` });
      opIn.value = String(Math.round(look.opacity * 100)); opVal.textContent = `${Math.round(look.opacity * 100)}%`;
      sizeHost.replaceChildren(segmented(FAB_SIZES.map(([n, l]) => [String(n), l]), String(FAB_SIZES.some(([n]) => n === look.size) ? look.size : FAB_LOOK_DEFAULT.size), (v) => apply({ size: Number(v) }), "버튼 크기"));
    }
    let opT = null;
    opIn.addEventListener("input", () => { look = { ...look, opacity: Number(opIn.value) / 100 }; draw(); clearTimeout(opT); opT = setTimeout(() => apply({ opacity: look.opacity }), 150); });
    draw();
    const row = (title, sub, ...right) => h("div", { style: "display:flex;gap:12px;align-items:center;padding:12px 0;border-top:1px solid var(--rb-line,rgba(127,127,127,.15))" }, h("div", { style: "flex:1;min-width:0" }, h("b", null, title), sub ? h("div", { class: "rb-muted", style: "font-size:12px" }, sub) : null), ...right);
    return modal(ctx.win, (done) => h("div", { class: "rb-dialog", role: "dialog", "aria-label": "플로팅 버튼 설정", style: "max-width:440px" },
      h("h3", { class: "rb-h3" }, "플로팅 버튼 설정"),
      h("p", { class: "rb-muted", style: "margin:0 0 6px" }, "채팅 위에 떠 있는 동그란 인물 관계도 버튼이에요. 끌어서 옮겨요."),
      h("div", { style: "display:grid;place-items:center;height:92px;margin:6px 0 4px;border-radius:14px;background:rgba(127,127,127,.12)" }, prev),
      row("보이기", "끄면 채팅 위 버튼이 사라져요. 관계도는 채팅 메뉴에서도 열 수 있어요.", sw),
      ctx.personaFab ? row("페르소나 칸", "막대에 '페르소나(봇 맞춤)' 칸 — 봇마다 페르소나를 정하고 그 봇에 맞게 고친 설명을 써요.",
        btn("열기", { size: "sm", onClick: () => { done(null); ctx.personaFab.open(); } }),
        switchEl(ctx.personaFab.isOn(), { label: "페르소나 칸 보이기", onChange: async (v, el) => { el.setAttribute("aria-checked", v ? "true" : "false"); const ok = await ctx.personaFab.set(v); ctx.toast(v ? (ok ? "페르소나 칸을 붙였어요." : "저장했어요. 리스 화면 권한이 있으면 붙어요.") : "페르소나 칸을 뗐어요."); } })) : null,
      h("div", { style: "padding:12px 0;border-top:1px solid var(--rb-line,rgba(127,127,127,.15))" }, h("b", null, "크기"), h("div", { style: "margin-top:8px" }, sizeHost)),
      h("div", { style: "padding:12px 0;border-top:1px solid var(--rb-line,rgba(127,127,127,.15))" }, h("b", null, "불투명도"), h("div", { class: "rb-muted", style: "font-size:12px" }, "평소 보이는 정도예요. 누르거나 마우스를 올리면 또렷해져요."), h("div", { style: "display:flex;gap:10px;align-items:center;margin-top:8px" }, opIn, opVal)),
      h("div", { class: "btns" }, btn("기본값으로", { onClick: () => apply({ ...FAB_LOOK_DEFAULT }) }), btn("닫기", { kind: "primary", onClick: () => done(null) }))));
  }

// 출력량 창(옛 창 — 새 홈도 이걸 연다). onSaved(c): 저장 뒤
export async function openOutLen(ctx, { onSaved = () => {}, fail = () => {} } = {}) {
    if (await ctx.outLen.ensure?.(5000) === false) throw new Error("맞춰 둔 출력량을 아직 읽지 못했어요. 잠시 뒤 다시 열어 주세요.");
    const cur = ctx.outLen.get();
    let on = cur.on;
    const num = (v, label) => h("input", { type: "number", min: "0", step: "100", value: String(v || ""), placeholder: "제한 없음", "aria-label": label, style: "width:110px" });
    const minIn = num(cur.min, "최소 글자 수"), maxIn = num(cur.max, "최대 글자 수");
    const sw = switchEl(on, { label: "출력량 켜기", onChange: (v, el) => { el.setAttribute("aria-checked", v ? "true" : "false"); on = v; } });
    const line = (...k) => h("div", { style: "display:flex;gap:10px;align-items:center;padding:10px 0;border-top:1px solid var(--rb-line,rgba(127,127,127,.15))" }, ...k);
    // 12-10 응답 최대 토큰이 작으면 글자 수를 맞추기 전에 잘린다(한국어는 1자에 0.5~1토큰, 추론도 이 안에서 쓰는 모델이 많다)
    const tokWarn = h("p", { class: "rb-muted", style: "margin:0 0 6px;color:var(--rb-warn,#c77700);display:none" });
    let maxTok = 0; try { maxTok = Number((await ctx.api.getDatabase?.(["maxResponse"]))?.maxResponse) || 0; } catch { maxTok = 0; }
    const checkTok = () => { const want = Number(maxIn.value) || Number(minIn.value) || 0; const bad = maxTok > 0 && want > 0 && maxTok < want; tokWarn.style.display = bad ? "" : "none"; if (bad) tokWarn.textContent = `리스의 응답 최대 토큰이 ${maxTok.toLocaleString()}이라 ${want.toLocaleString()}자를 다 쓰기 전에 잘릴 수 있어요. 추론까지 쓰는 모델이면 ${(want * 2).toLocaleString()} 이상으로 올려 주세요.`; };
    minIn.addEventListener("input", checkTok); maxIn.addEventListener("input", checkTok); checkTok();
    return modal(ctx.win, (done) => h("div", { class: "rb-dialog", role: "dialog", "aria-label": "출력량", style: "max-width:420px" },
      h("h3", { class: "rb-h3" }, "출력량"),
      h("p", { class: "rb-muted", style: "margin:0 0 6px" }, "요청 맨 앞에 ‘본문을 몇 자 이상 몇 자 이하로(추론 제외, 띄어쓰기 포함)’ 지침을 넣고, 마지막 내 말 바로 앞에 한 번 더 알려요. 직전 응답이 범위를 벗어났으면 실제 글자 수도 같이 알려 줘요. 한쪽을 비우면 그쪽은 제한 없어요. 캐시는 깨지 않아요."),
      tokWarn,
      line(h("b", { style: "flex:1" }, "켜기"), sw),
      line(h("span", { style: "flex:1" }, "최소 글자 수"), minIn),
      line(h("span", { style: "flex:1" }, "최대 글자 수"), maxIn),
      h("div", { class: "btns" }, btn("닫기", { onClick: () => done(null) }), btn("저장", { kind: "primary", onClick: async () => {
        try {
          const c = await ctx.outLen.save({ on, min: minIn.value, max: maxIn.value });
          onSaved(c); done(null);
          ctx.toast(c.on ? `출력량을 ${outLenText(c)}로 맞춰요. 다음 요청부터 적용돼요.` : on ? "글자 수를 넣어야 켤 수 있어요." : "출력량을 껐어요.");
        } catch (e) { fail(e); }
      } }))));
  }

export async function quickSettingsCard(ctx) {
  const [fairOn, diceOn, stOn, diceShowOn, callShowOn, fabOn] = await Promise.all([
    loadFairOn(ctx.api).catch(() => false),
    loadDiceOn(ctx.api).catch(() => false),
    loadStoryTimeOn(ctx.api).catch(() => false),
    loadDiceShow(ctx.api).catch(() => false),
    loadCallShow(ctx.api).catch(() => false),
    loadMemoryButtonOn(ctx.api).catch(() => true)
  ]);
  const failStory = (e) => ctx.toast(`저장하지 못했어요: ${e?.message ?? e}`, { error: true });
  // 유저 편향 없애기는 공정한 전개 위에서만 작동 → 공정한 전개가 꺼져 있으면 함께 켜고 이유를 알린다
  let fairCur = !!fairOn, fairSw = null;
  const run = (f) => async (v) => { try { ctx.toast(await f(ctx, v)); } catch (e) { failStory(e); } };
  const setFair = async (v) => { try { ctx.toast(await setFairQ(ctx, v)); fairCur = !!v; } catch (e) { failStory(e); } };
  const setDice = async (v) => {
    try { const r = await setDiceQ(ctx, v, fairCur); if (r.also?.fair) { fairCur = true; if (fairSw) setSwitch(fairSw, true); } ctx.toast(r.msg); }
    catch (e) { failStory(e); if (e && typeof e === "object") e.shown = true; throw e; }   // 상세 창이 실패한 값을 '켜짐'으로 바꾸지 않게 다시 던진다
  };
  const setDiceShow = run(setDiceShowQ), setCallShow = run(setCallShowQ), setImgFix = run(setImgFixQ), setImgHint = run(setImgHintQ), setStory = run(setStoryQ);
  const storyRow = (title, text, on, onChange) => h("div", { class: "rb-srow" },
    h("span", { class: "t" }, title, h("small", null, text)),
    switchEl(on, { label: title, onChange: (v, el) => {
      el.setAttribute("aria-checked", v ? "true" : "false");
      onChange(v);
    } })
  );
  // 11-22: 설정이 길어 스크롤되면 아래쪽을 살짝 흐리게 해 더 있다는 걸 보여준다(끝까지 내리면 사라짐)
  // 11-23: 흐림만으론 스크롤되는 줄 모른다 → 아래에 ‘아래에 더 있어요’ 버튼(누르면 내려감)과 늘 보이는 얇은 스크롤 막대
  // 2.2.50: 플로팅 버튼 설정(맨 위) — 켜기·끄기, 크기, 투명도를 한 창에서
  const fabVal = h("span", { class: "val" }, fabOn ? "켜짐" : "꺼짐");
  // 12-07 출력량: 요청 맨 앞에 '본문 몇 자 이상 몇 자 이하(추론 제외)' 지침 + 12-10 마지막 내 말 앞 다짐·직전 응답 글자 수
  const olText = outLenText;
  const olNow = () => (ctx.outLen?.ready?.() === false ? "읽는 중" : olText(ctx.outLen?.get?.())), olVal = h("span", { class: "val" }, olNow());
  if (ctx.outLen?.ready?.() === false) { ctx.outLen.onLoaded(() => { olVal.textContent = olNow(); }); ctx.outLen.ensure(); }
  const outLenRow = ctx.outLen ? h("button", { type: "button", class: "rb-srow", id: "rb-qs-outlen", onClick: () => openOutLen(ctx, { onSaved: (c) => { olVal.textContent = olText(c); }, fail: failStory }).catch(failStory) },
    h("span", { class: "t" }, "출력량", h("small", null, "응답 본문 글자 수를 몇 자 이상·이하로(추론 제외)")), olVal, h("span", { class: "go", "aria-hidden": "true" }, "›")) : null;
  const fabRow = h("button", { type: "button", class: "rb-srow", id: "rb-qs-fab", onClick: () => openFab(ctx, { onShown: (v) => { fabVal.textContent = v ? "켜짐" : "꺼짐"; }, fail: failStory }).catch(failStory) },
    h("span", { class: "t" }, "플로팅 버튼 설정", h("small", null, "채팅 위 동그란 관계도 버튼 · 켜기·크기·불투명도")), fabVal, h("span", { class: "go", "aria-hidden": "true" }, "›"));

  return qsFade(h("section", { class: "rb-card bordered rb-story-helper rb-qs-scroll" },
    ...(ctx.ext?.render?.("slot", "home.quick.top", ctx) ?? []),   // 12-06 애드온이 맨 위에 붙이는 줄(장기기억의 Gemini 3 PDF 모드)
    outLenRow,   // 12-07 출력량은 PDF 토글 바로 아래(사용자 지시)
    fabRow,
    // 12-07 플로팅 버튼의 페르소나 칸을 빠른 설정에서 바로 켜고 끈다(기본 꺼짐)
    ctx.personaFab ? storyRow("플로팅 버튼 페르소나 칸", "떠 있는 막대에 ‘페르소나(봇 맞춤)’ 칸을 보여줘요.", ctx.personaFab.isOn(), run(setPersonaFab)) : null,
    (() => { const row = storyRow("공정한 전개", "내 뜻대로만 흐르지 않게 해요.", fairOn, setFair); fairSw = row.querySelector("[role=switch]"); return row; })(),
    diceRow(ctx, { on: diceOn, setOn: setDice, fail: failStory }),
    storyRow("주사위 결과 표시", "응답 아래에 굴린 값과 판정을 보여줘요.", diceShowOn, setDiceShow),
    isBardHost(ctx.api) ? null : storyRow("모델 호출 표시", "모델·걸린 시간·토큰·들어간 로어북을 보여줘요.", callShowOn, setCallShow),
    storyRow("이야기 시간 자동 삽입", "이야기 속 시각을 AI에게 알려줘요.", stOn, setStory),
    ctx.imgFix ? storyRow("이미지 태그 자동 교정", "AI가 틀리게 쓴 에셋 이미지 태그를 이 봇의 실제 에셋 이름으로 고쳐요.", ctx.imgFix.isOn(), setImgFix) : null,
    ctx.imgFix ? storyRow("이미지 태그 상황 알림", "직전 옷·동작과 쓸 수 있는 태그를 AI에게 다시 알려줘요.", ctx.imgFix.isHintOn(), setImgHint) : null,
    ...(ctx.ext?.render?.("slot", "home.quick", ctx) ?? [])   // 2.2.21 애드온이 빠른 설정 줄을 더하는 자리(예: 장기기억의 캐릭터·장면 상태창)
  ));
}
