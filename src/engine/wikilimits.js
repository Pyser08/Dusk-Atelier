// 인물 위키의 '아는 것·비밀' 항목 상한과 중요도(순수, 다른 모듈을 부르지 않는다 — 위키 정리와 답변에 싣는 글이 같이 쓴다).
// 12-27 30·15 → 45·20(사용자): 이야기 중간에 적은 것이 먼저 빠져 기억이 비어 보였다
export const PRUNE_LIMITS = Object.freeze({ "core.knowledge": 45, "perception.secret": 20 });
// 인물 문서 하나의 항목은 모두 합쳐 128개까지다(wiki-schema, 넘으면 그 인물 저장이 통째로 실패한다).
// 다른 칸이 많아 합계가 SAFE_TOTAL을 넘으면 두 칸을 예전 상한(PRUNE_FLOORS)까지만 더 줄여 자리를 비운다
export const PRUNE_FLOORS = Object.freeze({ "core.knowledge": 30, "perception.secret": 15 });
export const SAFE_TOTAL = 112;
const KEY_RE = /이름|가족|부모|엄마|아빠|형제|자매|동생|언니|오빠|누나|약속|비밀|사건|과거|죽|사망|임신|결혼|이혼|애인|연인|고백|생일|직업|주소|집|학교|회사|돈|빚|병|상처|트라우마|알레르기|능력|정체|목표|계획|좋아|싫어|두려|무서/;
const nk = (s) => String(s ?? "").normalize("NFKC").toLowerCase().replace(/[\s.,!?·~"'()[\]-]+/g, "");
// 두 글이 거의 같은지(2글자 조각 겹침 비율)
export function similar(a, b) {
  const g = (s) => { const t = nk(s), out = new Set(); for (let i = 0; i < t.length - 1; i++) out.add(t.slice(i, i + 2)); return out; };
  const A = g(a), B = g(b); if (!A.size || !B.size) return 0;
  let n = 0; for (const x of A) if (B.has(x)) n++;
  return n / Math.min(A.size, B.size);
}
// 항목 점수(높을수록 남김). i: 오래된 순 위치, n: 전체 수
export function importance(sec, i, n, earlier = []) {
  const t = String(sec?.body ?? sec?.text ?? "");
  let s = (i / Math.max(1, n - 1)) * 4;                       // 최근 0~4
  if (KEY_RE.test(t)) s += 3;
  if ((sec?.provenance?.targetRefs ?? []).length) s += 2;
  if (t.length >= 40) s += 1; if (t.length < 10) s -= 1;
  if (earlier.some((e) => similar(e, t) >= 0.8)) s -= 5;      // 이미 비슷한 글이 있음
  return s;
}
// 사용자가 직접 쓰거나 고친 항목
export const userMade = (s) => { const p = s?.provenance ?? {}; return p.manualEdited === true || /manual/i.test(String(p.entryRef ?? "")) || (p.evidenceRefs ?? []).includes("source:manual_input"); };
// 답변에 싣는 위키 글이 전체 한도를 넘을 때: 예전엔 인물마다 앞의 8개만 남겨 거의 다 사라졌다 → '아는 것·비밀'을 덜 중요한 것부터 단계로 뺀다.
// steps[i] = [아는 것, 비밀] 최대 수. slotOf(항목) → 칸 이름
export const FIT_STEPS = Object.freeze([[30, 15], [22, 11], [15, 8], [10, 5], [6, 3]]);
export function trimSections(sections, [know, secret], slotOf = (s) => s?.provenance?.slotId) {
  const drop = new Set();
  for (const [slot, max] of [["core.knowledge", know], ["perception.secret", secret]]) {
    const list = (sections ?? []).filter((s) => slotOf(s) === slot); if (list.length <= max) continue;
    const bodies = list.map((x) => x.body);
    list.map((s, i) => ({ s, score: importance(s, i, list.length, bodies.slice(0, i)) + (userMade(s) ? 100 : 0) })).sort((a, b) => a.score - b.score).slice(0, list.length - max).forEach((x) => drop.add(x.s));
  }
  return drop.size ? sections.filter((s) => !drop.has(s)) : sections;
}
