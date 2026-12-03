// 2.4.0 가칭 인물 규칙 글(기록기 지침). 무거운 합치기 모듈 없이 본체 프롬프트에서 쓰려고 따로 둔다(engine/tempname.js 참고).
// 알려진 인물 중 가칭([T#])이 있을 때만 규칙을 붙인다(없으면 지침 글자 그대로 — 보조 모델 캐시·길이 영향 없음)
export const hasTempName = (known) => (known ?? []).some((k) => /\[T\d{1,4}\]/.test(typeof k === "string" ? k : `${k?.name ?? ""} ${(k?.aliases ?? []).join(" ")}`));
export const TEMP_RULE = "A known name ending in a code like `[T1]` is a placeholder (real name unknown): keep using it as is; once the real name is revealed, write `RealName [T1]` once. Never invent codes.";
