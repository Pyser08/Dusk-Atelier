// 12-04 성향 10축 — 화면·한 줄 요약이 같이 쓰는 표(순수 함수).
// 축 이름·양끝 낱말·묶음(관계·표현 / 마음·태도), 뚜렷함 판정, 성격 한 줄 조합표(AI 호출 없음, 같은 수치면 같은 글).
// 설계: HandOff/ROMANCE-CONTRA.md 1장 · 목업 docs/mockups/_app/romance-contra.html
import { PERSONALITY_AXES, peopleAxisBandDescription } from "./axesdef.js";   // 잎 모듈만(코어 번들 크기)

// 레이더·칩 순서 = 이 순서(묶음 0 다섯 개 → 묶음 1 다섯 개)
export const AXIS_META = Object.freeze([
  { key: "relationalInitiative", label: "관계 주도성", lo: "따라감", hi: "이끎", group: 0 },
  { key: "expressionDirectness", label: "표현 직접성", lo: "돌려 말함", hi: "직설", group: 0 },
  { key: "emotionalExpressiveness", label: "감정 표현", lo: "티 안 남", hi: "다 보임", group: 0 },
  { key: "playfulness", label: "장난기", lo: "진지함", hi: "놀리기 좋아함", group: 0 },
  { key: "warmth", label: "다정함", lo: "무심함", hi: "잘 챙김", group: 0 },
  { key: "guardedness", label: "경계심", lo: "쉽게 믿음", hi: "벽이 높음", group: 1 },
  { key: "impulsivity", label: "충동성", lo: "신중", hi: "확 저지름", group: 1 },
  { key: "relationshipPersistence", label: "관계 지속성", lo: "쉽게 놓음", hi: "끝까지 붙듦", group: 1 },
  { key: "selfAssurance", label: "자신감", lo: "‘날 싫어하나’", hi: "‘날 좋아하네’", group: 1 },
  { key: "perceptiveness", label: "눈치", lo: "끝까지 모름", hi: "금방 알아챔", group: 1 },
]);
export const AXIS_GROUPS = Object.freeze(["관계·표현", "마음·태도"]);
export const NEW_AXIS_KEYS = Object.freeze(["selfAssurance", "perceptiveness", "playfulness", "warmth"]);
export const axisMeta = (key) => AXIS_META.find((a) => a.key === key) ?? null;
export const axisLabel = (key) => axisMeta(key)?.label ?? key;
export const axisBand = (key, v) => peopleAxisBandDescription(key, v);
export const isStrong = (v) => Number(v) <= 30 || Number(v) >= 70;
// 기운 쪽 낱말: 70↑/30↓ 그대로, 60~69/31~40은 '약간', 나머지 '보통'
export function axisPole(key, v) {
  const a = axisMeta(key); if (!a) return "";
  const n = Number(v);
  return n >= 70 ? a.hi : n <= 30 ? a.lo : n >= 60 ? `약간 ${a.hi}` : n <= 40 ? `약간 ${a.lo}` : "보통";
}
if (AXIS_META.length !== PERSONALITY_AXES.length || !PERSONALITY_AXES.every((k) => axisMeta(k))) throw new Error("axismeta: 성향 축 표가 PERSONALITY_AXES와 다릅니다");

// ── 성격 한 줄 조합표 ──
// 축·방향마다 [이어지는 말, 끝맺는 말, 꾸미는 말]. 손으로 쓴 유형이 없을 때 이것으로 조립한다.
const CLAUSE = {
  relationalInitiative: { hi: ["먼저 다가가고", "먼저 다가가요", "먼저 다가가는"], lo: ["기다리는 편이고", "먼저 다가가지 않아요", "기다리는"] },
  expressionDirectness: { hi: ["할 말은 바로 하고", "할 말은 바로 해요", "직설적인"], lo: ["돌려 말하고", "말은 돌려 해요", "돌려 말하는"] },
  emotionalExpressiveness: { hi: ["감정이 얼굴에 다 보이고", "감정이 얼굴에 다 보여요", "감정이 다 보이는"], lo: ["티를 잘 안 내고", "티를 잘 안 내요", "티 안 나는"] },
  playfulness: { hi: ["장난을 잘 치고", "장난을 자주 쳐요", "장난스러운"], lo: ["늘 진지하고", "농담은 드물어요", "진지한"] },
  warmth: { hi: ["사소한 걸 챙기고", "말 대신 챙겨 줘요", "다정한"], lo: ["남 일엔 무심하고", "남 일엔 무심해요", "무심한"] },
  guardedness: { hi: ["벽이 높고", "쉽게 곁을 안 내줘요", "벽 높은"], lo: ["사람을 쉽게 믿고", "사람을 쉽게 믿어요", "잘 믿는"] },
  impulsivity: { hi: ["충동적이고", "생각보다 몸이 먼저 나가요", "즉흥적인"], lo: ["신중하고", "늘 한 번 더 생각해요", "신중한"] },
  relationshipPersistence: { hi: ["한번 정한 사람은 안 놓고", "한번 정한 사람은 안 놓아요", "한결같은"], lo: ["관계에 매달리지 않고", "관계에 오래 매달리지 않아요", "가벼운"] },
  selfAssurance: { hi: ["사랑받는다고 믿고", "호의를 받으면 ‘날 좋아하네’ 해요", "자신만만한"], lo: ["미움받을까 걱정하고", "호의도 ‘그냥 친절’로 읽어요", "소심한"] },
  perceptiveness: { hi: ["눈치가 빠르고", "남의 마음을 금방 알아채요", "눈치 빠른"], lo: ["눈치가 없고", "남의 마음을 늦게 알아채요", "둔한"] },
};
// 손으로 쓴 유형: when = {축: "hi"|"lo"} 모두 맞아야, parts = [글, 축|null]
const E = "emotionalExpressiveness", P = "relationshipPersistence", I = "relationalInitiative", D = "expressionDirectness", S = "selfAssurance", PL = "playfulness", W = "warmth", G = "guardedness", PC = "perceptiveness", IM = "impulsivity";
export const PERSONA_TYPES = Object.freeze([
  { name: "숨기는 순정파", when: { [E]: "lo", [P]: "hi" }, parts: [["티는 안 나는데", E], [", 한번 마음 주면 ", null], ["안 떠나는", P], [" 타입.", null]] },
  { name: "직진형", when: { [I]: "hi", [D]: "hi" }, parts: [["먼저 다가가서", I], [" ", null], ["좋으면 좋다고 말하는", D], [" 직진형.", null]] },
  { name: "소심한 짝사랑형", when: { [I]: "lo", [S]: "lo" }, parts: [["먼저 다가가지 못하고", I], [" ", null], ["‘날 싫어하면 어쩌지’ 걱정하는", S], [" 타입.", null]] },
  { name: "장난으로 숨기는 타입", when: { [PL]: "hi", [E]: "lo" }, parts: [["속마음은 감추고", E], [" ", null], ["장난으로 넘기는", PL], [" 타입.", null]] },
  { name: "말 대신 챙기는 타입", when: { [W]: "hi", [D]: "lo" }, parts: [["말은 돌려 하면서", D], [" ", null], ["행동으로 챙기는", W], [" 타입.", null]] },
  { name: "숨기는데 다 보이는 타입", when: { [G]: "hi", [E]: "hi" }, parts: [["벽을 세우는데", G], [" ", null], ["얼굴에 다 드러나는", E], [" 타입.", null]] },
  { name: "츤데레", when: { [G]: "hi", [W]: "hi" }, parts: [["가시 돋친 말 뒤로", G], [" ", null], ["몰래 챙겨 주는", W], [" 타입.", null]] },
  { name: "둔감한 다정파", when: { [PC]: "lo", [W]: "hi" }, parts: [["남의 마음은 잘 못 읽어도", PC], [" ", null], ["다정하게 챙기는", W], [" 타입.", null]] },
  { name: "눈치 빠른 밀당형", when: { [PC]: "hi", [PL]: "hi" }, parts: [["상대 마음을 금방 읽고", PC], [" ", null], ["놀리며 밀고 당기는", PL], [" 타입.", null]] },
  { name: "착각 많은 자신만만형", when: { [S]: "hi", [PC]: "lo" }, parts: [["상대가 자기를 좋아한다고 믿고", S], [" ", null], ["진짜 마음은 못 알아채는", PC], [" 타입.", null]] },
  { name: "확 저지르는 열정파", when: { [IM]: "hi", [E]: "hi" }, parts: [["감정이 다 드러나고", E], [" ", null], ["참지 못하고 확 움직이는", IM], [" 타입.", null]] },
  { name: "참다가 터지는 타입", when: { [IM]: "hi", [E]: "lo" }, parts: [["꾹 참고 안 드러내다가", E], [" ", null], ["한 번에 확 터뜨리는", IM], [" 타입.", null]] },
  { name: "벽 높은 외톨이", when: { [G]: "hi", [I]: "lo" }, parts: [["쉽게 곁을 내주지 않고", G], [" ", null], ["먼저 다가가지도 않는", I], [" 타입.", null]] },
  { name: "가볍게 머무는 자유인", when: { [P]: "lo", [PL]: "hi" }, parts: [["장난스럽게 다가오지만", PL], [" ", null], ["오래 붙잡지 않는", P], [" 타입.", null]] },
  { name: "신중한 수호자", when: { [IM]: "lo", [P]: "hi" }, parts: [["서두르지 않고", IM], [" ", null], ["한번 지킨 사람은 끝까지 지키는", P], [" 타입.", null]] },
  { name: "쉽게 믿는 해바라기", when: { [G]: "lo", [W]: "hi" }, parts: [["사람을 쉽게 믿고", G], [" ", null], ["아낌없이 챙겨 주는", W], [" 타입.", null]] },
  { name: "무심한 직설가", when: { [W]: "lo", [D]: "hi" }, parts: [["남 일엔 무심하고", W], [" ", null], ["말은 칼같이 하는", D], [" 타입.", null]] },
  { name: "진지한 둔감파", when: { [PL]: "lo", [PC]: "lo" }, parts: [["농담 없이 진지하고", PL], [" ", null], ["남의 마음엔 둔한", PC], [" 타입.", null]] },
]);
const side = (v) => (v >= 70 ? "hi" : v <= 30 ? "lo" : "");
// axes: {축: 0~100}, empty: 아직 모르는 축(뚜렷한 축에서 뺀다)
// → { name, parts:[[글, 축|null]], keys:[쓰인 뚜렷한 축] } — 같은 값이면 늘 같은 결과
export function personaLine(axes, empty = []) {
  const skip = new Set(empty ?? []);
  const strong = AXIS_META.map((a) => a.key).filter((k) => !skip.has(k) && side(Number(axes?.[k] ?? 50)))
    .sort((x, y) => Math.abs(Number(axes[y]) - 50) - Math.abs(Number(axes[x]) - 50) || PERSONALITY_AXES.indexOf(x) - PERSONALITY_AXES.indexOf(y));
  if (!strong.length) return { name: "균형 잡힌 타입", parts: [["상황에 따라 그때그때 달라요.", null]], keys: [] };
  const dist = (t) => Object.keys(t.when).reduce((n, k) => n + Math.abs(Number(axes[k]) - 50), 0);
  const fit = PERSONA_TYPES.filter((t) => Object.entries(t.when).every(([k, s]) => strong.includes(k) && side(Number(axes[k])) === s))
    .sort((a, b) => dist(b) - dist(a) || PERSONA_TYPES.indexOf(a) - PERSONA_TYPES.indexOf(b))[0];
  if (fit) {
    const used = Object.keys(fit.when), extra = strong.find((k) => !used.includes(k));
    const parts = fit.parts.map((p) => [...p]);
    if (extra) parts.push([" ", null], [CLAUSE[extra][side(Number(axes[extra]))][1], extra], [".", null]);
    return { name: fit.name, parts, keys: extra ? [...used, extra] : used };
  }
  const top = strong.slice(0, 3), parts = [];
  top.forEach((k, i) => { const c = CLAUSE[k][side(Number(axes[k]))]; if (i) parts.push([", ", null]); parts.push([i === top.length - 1 ? c[1] : c[0], k]); });
  parts.push([".", null]);
  return { name: `${CLAUSE[top[0]][side(Number(axes[top[0]]))][2]} 타입`, parts, keys: top };
}
export const personaText = (line) => (line?.parts ?? []).map((p) => p[0]).join("");
