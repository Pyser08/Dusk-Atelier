// 2.4.0 기본 성격을 메인 요청에 직접: 예전엔 인물 위키 기본 성격(요약·핵심 기질·중요 가치·성향 6축)이 정리 노트(Director) 단계를 거칠 때만
// 들어가서, 보조 모델이 빼면 메인 모델이 성격을 못 봤다(사용자 제보: 성향이 전달 안 되는 것 같다). 장면 인물만, 짧게, 바뀔 때만 글이 바뀐다.
import { changeOf } from "./arc.js";
const nk = (v) => String(v ?? "").normalize("NFKC").toLowerCase().replace(/\s+/g, "");
const clean = (v, n) => String(v ?? "").replace(/<추정>|미확인/g, "").replace(/\s+/g, " ").trim().slice(0, n);
export const AXIS_ENDS = Object.freeze({ relationalInitiative: ["follows", "leads"], expressionDirectness: ["indirect", "blunt"], emotionalExpressiveness: ["hides feelings", "shows feelings"], guardedness: ["trusting", "guarded"], impulsivity: ["deliberate", "impulsive"], relationshipPersistence: ["casual", "devoted"],
  selfAssurance: ["assumes being disliked", "assumes being liked"], perceptiveness: ["slow to read feelings", "reads feelings fast"], playfulness: ["earnest", "teasing"], warmth: ["aloof", "caring"] });   // 12-04 10축
// 50에서 많이 떨어진 축만(뚜렷한 성향만) — 보통(35~65)은 안 적는다
function axisWords(axes) {
  const out = [];
  for (const [k, [lo, hi]] of Object.entries(AXIS_ENDS)) {
    const v = Number(axes?.[k]); if (!Number.isFinite(v) || (v > 35 && v < 65)) continue;
    out.push(`${v >= 65 ? hi : lo}${v >= 85 || v <= 15 ? " (strongly)" : ""}`);
  }
  return out;
}
export const CORE_TITLE = "[Character core — personality to keep consistent; show it, never state it]";
export const CORE_CHANGED = "[Character core — show it, never state it. CHANGED / CHANGING / CRACKED marks what story events did to them: it overrides the older traits here and in the character card]";
export function coreSection(folder, present = [], { max = 4, arc = true } = {}) {
  const docs = Object.values(folder?.wiki?.documents ?? {}).filter((d) => d?.type === "Character"), profiles = folder?.wiki?.people?.profiles ?? {};
  const here = new Set(present.map(nk)), lines = []; let moved = false;
  for (const d of docs) {
    if (![d.title, ...(d.aliases ?? [])].some((n) => here.has(nk(n)))) continue;
    if ([d.title, ...(d.aliases ?? [])].some((n) => /^\{\{user\}\}$/i.test(String(n ?? "").trim()))) continue;   // 유저는 넣지 않는다
    const p = profiles[d.id]; if (!p) continue;
    const parts = [clean(p.summary, 160), (p.coreTraits ?? []).length && `traits: ${p.coreTraits.slice(0, 5).map((x) => clean(x, 20)).join(", ")}`, (p.values ?? []).length && `values: ${p.values.slice(0, 3).map((x) => clean(x, 20)).join(", ")}`,
      axisWords(p.axes).length && `tendency: ${axisWords(p.axes).join(", ")}`, clean(p.emotionExpression, 80) && `shows emotion: ${clean(p.emotionExpression, 80)}`, clean(p.defenseResponse, 80) && `when hurt: ${clean(p.defenseResponse, 80)}`].filter(Boolean);
    const ch = arc ? changeOf(folder, d.title) : ""; if (ch) { parts.push(ch); moved = true; }   // 사건으로 달라진 성격(engine/arc.js)
    if (parts.length) lines.push(`- ${d.title}: ${parts.join(" / ")}`);
    if (lines.length >= max) break;
  }
  return lines.length ? [moved ? CORE_CHANGED : CORE_TITLE, ...lines].join("\n") : "";
}
