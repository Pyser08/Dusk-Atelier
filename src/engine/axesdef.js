// 12-04 성향 10축 정의(의존성 없는 잎 모듈): people-profile·axismeta가 같이 쓴다. 이 파일은 아무것도 import하지 않는다(코어 번들에 위키 엔진이 딸려 오지 않게).
export const LEGACY_AXES=Object.freeze(['relationalInitiative','expressionDirectness','emotionalExpressiveness','guardedness','impulsivity','relationshipPersistence']);
export const NEW_AXES=Object.freeze(['selfAssurance','perceptiveness','playfulness','warmth']);
export const PERSONALITY_AXES=Object.freeze([...LEGACY_AXES,...NEW_AXES]);
export const PERSONALITY_AXIS_LABELS=Object.freeze({relationalInitiative:'관계 주도성',expressionDirectness:'표현 직접성',emotionalExpressiveness:'감정 표출성',guardedness:'경계 성향',impulsivity:'충동성',relationshipPersistence:'관계 지속성',selfAssurance:'자신감',perceptiveness:'눈치',playfulness:'장난기',warmth:'다정함'});
export const PERSONALITY_AXIS_BANDS=Object.freeze({
  relationalInitiative:['관계를 거의 먼저 시작하지 않음','상대가 이끌 때 주로 반응함','상황에 따라 주도와 반응을 오감','필요하면 먼저 다가가 관계를 이끔','지속적으로 관계의 방향을 주도함'],
  expressionDirectness:['뜻을 거의 직접 말하지 않음','돌려 말하거나 암시를 선호함','상황에 따라 직접성과 완곡함을 조절함','의도와 요구를 비교적 분명히 말함','생각과 의도를 매우 직접적으로 표현함'],
  emotionalExpressiveness:['감정을 거의 겉으로 드러내지 않음','감정 단서가 작고 제한적임','상황에 따라 감정을 보이거나 감춤','감정이 말과 행동에 자주 드러남','감정을 매우 선명하고 즉각적으로 표출함'],
  guardedness:['타인을 쉽게 믿고 경계를 거의 세우지 않음','초기 경계가 낮고 비교적 빨리 마음을 엶','신뢰와 경계를 상황에 맞춰 조절함','쉽게 속내를 보이지 않고 경계를 유지함','강한 경계로 접근과 자기 공개를 엄격히 제한함'],
  impulsivity:['충동을 강하게 억제하고 숙고함','대체로 생각한 뒤 행동함','상황에 따라 숙고와 즉흥 행동이 섞임','감정과 욕구에 따라 빠르게 행동함','결과를 따지기 전에 매우 충동적으로 행동함'],
  relationshipPersistence:['관계를 쉽게 놓고 오래 유지하려 하지 않음','갈등이나 거리가 생기면 물러나기 쉬움','관계 가치에 따라 유지 여부를 판단함','어려움이 있어도 관계를 오래 지키려 함','관계를 매우 끈질기게 유지하고 회복하려 함'],
  selfAssurance:['호의를 받아도 자기를 싫어한다고 여김','호의를 ‘그냥 친절’로 낮춰 읽음','상대 마음을 있는 그대로 받아들이려 함','호의를 자기 매력 덕으로 여기기 쉬움','상대가 자기를 좋아한다고 쉽게 확신함'],
  perceptiveness:['상대 마음을 끝까지 알아채지 못함','남의 신호를 늦게 알아챔','분명한 신호는 알아챔','작은 변화도 금방 눈치챔','말하지 않은 마음까지 빠르게 읽음'],
  playfulness:['농담 없이 늘 진지함','농담은 드물고 할 때도 담백함','분위기에 따라 장난을 침','장난과 놀림을 자주 섞음','상대를 놀리고 장난치는 걸 즐김'],
  warmth:['남의 일에 거의 무심함','챙기는 일이 드묾','필요할 때는 챙김','사소한 걸 기억해 행동으로 챙김','늘 먼저 살피고 아낌없이 챙김'],
});
export function peopleAxisBandDescription(axis,value){const bands=PERSONALITY_AXIS_BANDS[axis];if(!bands)return'';const score=Math.max(0,Math.min(100,Math.round(Number(value)||0))),index=score<=20?0:score<=40?1:score<=60?2:score<=80?3:4;return bands[index];}
