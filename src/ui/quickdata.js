// 홈 '빠른 설정' 줄의 데이터·저장(12-18 홈 2차). 옛 홈(quickset.js)과 새 홈(ui2/home2)이 같은 함수로 읽고 저장한다.
// 줄 하나 = { id, title, desc, kind: "switch"|"open", ... }
//  - switch: get() → 켜짐 여부, set(v) → 알림 글(저장 실패는 throw). 다른 줄도 바뀌면 { msg, also: { 줄id: 값 } }
//  - open:   value() → 오른쪽에 보일 글, open() → 옛 창을 연다(창을 닫은 뒤 끝남)
import { loadFairOn, loadDiceOn, DICE_KEY } from '../data/fairplay.js';
import { loadOutLen } from '../data/outlen.js';
import { loadStoryTimeOn } from '../data/storytime.js';
import { loadMemoryButtonOn, MEMORY_BUTTON_KEY } from '../data/memorybuttonkey.js';
import { loadDiceShow, loadCallShow, DICE_SHOW_KEY, CALL_SHOW_KEY, isBardHost } from '../data/turninfo.js';

const store = (ctx, key, v) => ctx.api.pluginStorage.setItem(key, v ? "on" : "off");
export const outLenText = (c) => (c?.wait ? "읽는 중" : c?.on ? [c.min ? `${c.min.toLocaleString()}자 이상` : "", c.max ? `${c.max.toLocaleString()}자 이하` : ""].filter(Boolean).join(" ") : "꺼짐");

// 지금 값 한 번에(옛 홈이 처음 그릴 때와 같은 기본값)
export async function quickValues(ctx) {
  await Promise.all([ctx.imgFix, ctx.outLen].map((x) => x?.ensure?.()));   // 막 켰을 때: 아직 읽는 중인 것을 '꺼짐'으로 보이지 않게(1.5초까지)
  const [fair, dice, story, diceShow, callShow, fab] = await Promise.all([
    loadFairOn(ctx.api).catch(() => false), loadDiceOn(ctx.api).catch(() => false), loadStoryTimeOn(ctx.api).catch(() => false),
    loadDiceShow(ctx.api).catch(() => false), loadCallShow(ctx.api).catch(() => false), loadMemoryButtonOn(ctx.api).catch(() => true),
  ]);
  return { fair: !!fair, dice: !!dice, story: !!story, diceShow: !!diceShow, callShow: !!callShow, fab: !!fab,
    personaFab: !!ctx.personaFab?.isOn?.(), imgFix: !!ctx.imgFix?.isOn?.(), imgHint: !!ctx.imgFix?.isHintOn?.(), outLen: ctx.outLen ? { ...ctx.outLen.get(), ...(ctx.outLen.ready?.() === false ? { wait: true } : {}) } : null };
}

export const setFair = async (ctx, v) => {
  if (ctx.fairPlay) await ctx.fairPlay.set(v); else await store(ctx, "dusk.ui.fairPlay", v);
  return v ? "공정한 전개를 켰어요. 다음 요청부터 적용돼요." : "공정한 전개를 껐어요.";
};
// 유저 편향 없애기는 공정한 전개 위에서만 작동 → 공정한 전개가 꺼져 있으면 함께 켠다
export const setDice = async (ctx, v, fairNow) => {
  if (ctx.fairPlay) await ctx.fairPlay.setDice(v); else await ctx.api.pluginStorage.setItem(DICE_KEY, v ? "on" : "off");
  if (v && !fairNow) {
    if (ctx.fairPlay) await ctx.fairPlay.set(true); else await store(ctx, "dusk.ui.fairPlay", true);
    return { msg: "유저 편향 없애기를 켰어요. 공정한 전개 위에서 작동해서 공정한 전개도 함께 켰어요.", also: { fair: true } };
  }
  return { msg: v ? "유저 편향 없애기를 켰어요. 다음 요청부터 적용돼요." : "유저 편향 없애기를 껐어요." };
};
export const setDiceShow = async (ctx, v) => { if (ctx.turnInfo) await ctx.turnInfo.setDiceShow(v); else await store(ctx, DICE_SHOW_KEY, v); return v ? "주사위 결과 표시를 켰어요. 다음 응답부터 아래에 보여요." : "주사위 결과 표시를 껐어요."; };
export const setCallShow = async (ctx, v) => { if (ctx.turnInfo) await ctx.turnInfo.setCallShow(v); else await store(ctx, CALL_SHOW_KEY, v); return v ? "모델 호출 표시를 켰어요. 다음 요청부터 보여요." : "모델 호출 표시를 껐어요."; };
export const setImgFix = async (ctx, v) => { if (!ctx.imgFix) throw new Error("이 환경에서는 쓸 수 없어요."); await ctx.imgFix.set(v); return v ? "이미지 태그 교정을 켰어요. 다음 응답부터 적용돼요." : "이미지 태그 교정을 껐어요."; };
export const setImgHint = async (ctx, v) => { if (!ctx.imgFix) throw new Error("이 환경에서는 쓸 수 없어요."); await ctx.imgFix.setHint(v); return v ? "이미지 태그 알림을 켰어요. 다음 요청부터 적용돼요." : "이미지 태그 알림을 껐어요."; };
export const setStory = async (ctx, v) => { if (ctx.storyTime) await ctx.storyTime.set(v); else await store(ctx, "dusk.ui.storyTime", v); return v ? "이야기 시간 삽입을 켰어요. 다음 요청부터 적용돼요." : "이야기 시간 삽입을 껐어요."; };
export const setPersonaFab = async (ctx, v) => { const ok = await ctx.personaFab.set(v); return v ? (ok ? "페르소나 칸을 켰어요." : "페르소나 칸을 붙이지 못했어요.") : "페르소나 칸을 껐어요."; };
// 떠 있는 버튼(인물 관계도) 보이기. 장기기억 애드온이 꺼져 있으면 설정값만 저장(켜질 때 따름)
export const setFabShown = async (ctx, show) => {
  const fab = ctx.memoryButton; const ok = fab?.set ? await fab.set(show) : (await store(ctx, MEMORY_BUTTON_KEY, show), true);
  return !show ? (ok === false ? "저장했어요. 다음 실행부터 버튼이 안 보여요." : "떠 있는 버튼을 없앴어요.") : "떠 있는 버튼을 다시 보여줘요.";
};

// 새 홈이 그릴 줄 목록(옛 홈과 같은 순서). 이 환경에 없는 기능은 빠진다.
export function quickRowDefs(ctx) {
  return [
    ctx.outLen ? { id: "outLen", domId: "rb-qs-outlen", kind: "open", title: "출력량", desc: "응답 본문 글자 수를 몇 자 이상·이하로(추론 제외)" } : null,
    { id: "fab", domId: "rb-qs-fab", kind: "open", title: "플로팅 버튼 설정", desc: "채팅 위 동그란 관계도 버튼 · 켜기·크기·불투명도" },
    ctx.personaFab ? { id: "personaFab", kind: "switch", title: "플로팅 버튼 페르소나 칸", desc: "떠 있는 막대에 ‘페르소나(봇 맞춤)’ 칸을 보여줘요.", set: setPersonaFab } : null,
    { id: "fair", kind: "switch", title: "공정한 전개", desc: "내 뜻대로만 흐르지 않게 해요.", set: setFair },
    { id: "dice", domId: "rb-dice-row", kind: "open", title: "유저 편향 없애기", desc: "캐릭터가 나만 편들지 않게 해요." },
    { id: "diceShow", kind: "switch", title: "주사위 결과 표시", desc: "응답 아래에 굴린 값과 판정을 보여줘요.", set: setDiceShow },
    isBardHost(ctx.api) ? null : { id: "callShow", kind: "switch", title: "모델 호출 표시", desc: "모델·걸린 시간·토큰·들어간 로어북을 보여줘요.", set: setCallShow },
    { id: "story", kind: "switch", title: "이야기 시간 자동 삽입", desc: "이야기 속 시각을 AI에게 알려줘요.", set: setStory },
    ctx.imgFix ? { id: "imgFix", kind: "switch", title: "이미지 태그 자동 교정", desc: "AI가 틀리게 쓴 에셋 이미지 태그를 이 봇의 실제 에셋 이름으로 고쳐요.", set: setImgFix } : null,
    ctx.imgFix ? { id: "imgHint", kind: "switch", title: "이미지 태그 상황 알림", desc: "직전 옷·동작과 쓸 수 있는 태그를 AI에게 다시 알려줘요.", set: setImgHint } : null,
  ].filter(Boolean);
}
export { loadOutLen };
