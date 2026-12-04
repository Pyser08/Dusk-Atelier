// 12-04 성향 빈 축 추정(마지막 단계): 기록기·묶음 생성으로도 못 채운 축을 기질 낱말·요약 글에서 어림한다(AI 호출 없음).
// 맞는 낱말이 없으면 50(보통). 결과는 '추정'으로 표시되고, 관찰(trait 줄)이나 나중 출발값이 들어오면 바로 바뀐다.
const KW = {
  relationalInitiative: { hi: ["적극", "주도", "먼저 다가", "리더", "이끄", "추진력"], lo: ["수동", "소극", "기다리", "따르는", "따라가"] },
  expressionDirectness: { hi: ["직설", "솔직", "단도직입", "거침없", "직선적"], lo: ["돌려 말", "완곡", "에둘러", "말을 아끼", "우회"] },
  emotionalExpressiveness: { hi: ["감정적", "표정이 풍부", "잘 웃", "눈물이 많", "다혈질", "감정이 드러", "밝고"], lo: ["무표정", "무뚝뚝", "과묵", "냉정", "감정을 숨", "포커페이스", "감정 표현이 적", "티를 안"] },
  guardedness: { hi: ["경계", "의심", "폐쇄", "냉담", "마음을 열지", "벽을"], lo: ["순진", "잘 믿", "개방적", "붙임성", "사교적", "친화"] },
  impulsivity: { hi: ["충동", "즉흥", "성급", "저돌", "다혈질", "욱하"], lo: ["신중", "침착", "계획적", "이성적", "냉철", "참을성"] },
  relationshipPersistence: { hi: ["헌신", "한결같", "집착", "의리", "충성", "일편단심", "끈기"], lo: ["자유분방", "바람기", "쉽게 질", "얽매이지", "미련 없"] },
  selfAssurance: { hi: ["자신만만", "자신감이 넘", "당당", "오만", "나르시", "자기애"], lo: ["소심", "자존감이 낮", "자신감이 없", "자신감 없", "열등감", "위축", "자기비하"] },
  perceptiveness: { hi: ["눈치가 빠", "눈치 빠", "예리", "통찰", "관찰력", "섬세"], lo: ["둔감", "눈치가 없", "눈치 없", "둔하", "천연"] },
  playfulness: { hi: ["장난", "짓궂", "유쾌", "능청", "익살", "놀리"], lo: ["진지", "엄격", "고지식", "딱딱", "농담을 안"] },
  warmth: { hi: ["다정", "상냥", "배려", "따뜻", "자상", "챙기", "헌신적"], lo: ["무심", "이기적", "무관심", "차갑", "냉혹"] },
};
const textOf = (p) => [p?.summary, ...(p?.coreTraits ?? []), ...(p?.values ?? []), p?.emotionExpression, p?.defenseResponse, p?.intimacyStyle, ...(p?.longTermPatterns ?? [])]
  .filter((x) => typeof x === "string" && !/^\s*(미확인|<추정>)?\s*$/.test(x)).join(" \n ");
// profile의 keys(빈 축)만 어림 → {축: 0~100}
export function guessAxes(profile, keys) {
  const base = textOf(profile), out = {};
  for (const k of keys ?? []) {
    const kw = KW[k]; if (!kw) continue;
    let t = base, lo = 0, hi = 0;
    for (const w of kw.lo) { const n = t.split(w).length - 1; if (n) { lo += n; t = t.split(w).join(" "); } }   // '자신감이 없'을 먼저 지워 '자신감'으로 잘못 세지 않게
    for (const w of kw.hi) hi += t.split(w).length - 1;
    out[k] = hi > lo ? (hi - lo >= 2 ? 80 : 70) : lo > hi ? (lo - hi >= 2 ? 20 : 30) : 50;
  }
  return out;
}
