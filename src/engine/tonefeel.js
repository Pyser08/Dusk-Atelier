// 12-23 말투와 속마음 나누기(순수, 호출 없음): 약한 모델이 츤데레·무뚝뚝한 인물의 까칠한 말투를 적대감으로 읽던 것(사용자 제보).
// 지침(memorylines·memoryprompt)이 먼저 막고, 그래도 새는 약한 신호를 여기서 한 번 더 거른다. 해치거나 배신한 큰 사건은 그대로 지나간다.
// 장기기억 애드온 전용(코어 모듈의 export 이름은 늘리지 않는다).
const nk = (s) => String(s ?? "").toLowerCase().replace(/\s+/g, "");
// 성격 글에 이런 말이 있으면 ‘말투가 거친 인물’
const ROUGH = /츤데레|새침|툴툴|투덜|틱틱|까칠|퉁명|무뚝뚝|쌀쌀맞|독설|입이 험|말이 거칠|가시 돋|tsundere|prickly|gruff|curt|grumpy|sharp[- ]tongued|foul[- ]mouthed|brusque|abrasive/i;
// 근거 글이 이런 말이면 말투·부끄러움이지 미움이 아니다
const TONE_WHY = /부끄|쑥스|민망|수줍|얼굴.{0,4}(붉|빨개|달아)|툴툴|투덜|틱틱|티격|놀리|놀림|장난|농담|괜히|embarrass|blush|fluster|teas|grumbl|banter|playful|jok(e|ing)/i;
// 진짜 상처·위협이면 말투로 보지 않는다
const REAL_WHY = /배신|협박|위협|폭행|때려|찔|죽이|증오|혐오|경멸|원한|복수|betray|threat|stab|kill|hate|despis|revenge/i;

const profileOf = (folder, name) => {
  const docs = folder?.wiki?.documents ?? {}, profs = folder?.wiki?.people?.profiles ?? {}, k = nk(name);
  for (const [id, d] of Object.entries(docs)) if (d?.type === "Character" && [d.title, ...(d.aliases ?? [])].some((x) => x && nk(x) === k)) return { doc: d, prof: profs[id] ?? null };
  return null;
};
// 말투가 거칠 뿐인 인물인가: 성격 글이나 성향(경계 높음 + 챙김 높음 = 츤데레)로 본다. 상대가 정해진 글(관계·평가)은 남의 이야기가 섞여서 안 본다
export function isRoughTongue(folder, name) {
  const hit = profileOf(folder, name); if (!hit) return false;
  const { doc, prof } = hit, a = prof?.axes ?? {};
  if (Number(a.guardedness) >= 70 && Number(a.warmth) >= 65) return true;
  const own = (doc.sections ?? []).filter((s) => !(s?.provenance?.targetRefs ?? []).length).map((s) => s?.body ?? "").join("\n");
  const { sexualDesire, paraphilia, ...rest } = prof ?? {};
  return ROUGH.test(own) || ROUGH.test(JSON.stringify(rest));
}

// emos: validateEmo·fromStage2가 낸 [{from,to,t,why}] → 말투 때문에 오른 적대감·깎인 호감만 뺀 새 목록
export function tameTone(folder, emos) {
  const memo = new Map(), rough = (n) => { const k = nk(n); if (!memo.has(k)) memo.set(k, isRoughTongue(folder, n)); return memo.get(k); };
  return (emos ?? []).map((e) => {
    const t = e?.t; if (!t || !((t.hostility ?? 0) > 0 || (t.affection ?? 0) < 0)) return e;
    const real = (t.trust ?? 0) <= -2 || (t.fear ?? 0) >= 2 || REAL_WHY.test(e.why ?? "");
    if (real) return e;
    const warm = (t.affection ?? 0) > 0 || (t.attraction ?? 0) > 0 || (t.trust ?? 0) > 0, tone = TONE_WHY.test(e.why ?? ""), r = rough(e.from);
    if (!warm && !tone && !r) return e;
    if (warm && !tone && !r) { if (t.hostility !== 1) return e; const { hostility, ...rest } = t; return { ...e, t: rest }; }   // 애증처럼 큰 신호가 같이 온 것은 그대로 둔다
    const n = { ...t };
    // 부끄러워 툴툴댄 것은 0으로. 말투가 거친 인물의 큰 신호(+2·+3)는 한 칸 낮춰 약하게만
    if ((n.hostility ?? 0) > 0) n.hostility = tone || n.hostility === 1 ? 0 : n.hostility - 1;
    if ((n.affection ?? 0) < 0) n.affection = tone || n.affection === -1 ? 0 : n.affection + 1;
    for (const k of ["hostility", "affection"]) if (k in n && !n[k]) delete n[k];
    return { ...e, t: n };
  }).filter((e) => e && (Object.keys(e.t ?? {}).length || e.deed));
}
