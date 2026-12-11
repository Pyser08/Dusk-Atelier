// 기억 블록 전체 상한(애드온 전용 — engine/memoryinject.js는 코어와 같이 쓰는 모듈이라 건드리지 않는다).
// 12-11 신고: '기억 넣기 토큰' 상한을 200·500으로 낮춰도 블록 뒤에 붙는 성인 프로필·몸 상태·종족·지침 같은 칸은
// 상한 밖이라 요청 끝에 6k 토큰 넘게 그대로 남았다(Dusk를 꺼야만 사라짐). 상한은 기억 줄 + 이 칸들을 합친 전체에 건다.
// 넘치면 덜 중요한 칸부터 뺀다(작은 칸은 남을 수 있음). 남긴 칸은 원래 순서 그대로.
import { estimateTokens } from "./tokens.js";

// 앞쪽일수록 먼저 남긴다
export const PART_ORDER = ["scope", "drive", "nsfw", "core", "life", "human", "extra", "heart", "story", "fertility", "cycle", "quirk", "guide", "genre", "weather", "cal", "race"];
export const PART_NAMES = { scope: "연애 범위", drive: "장면 계획", nsfw: "성인 프로필", core: "기본 성격", life: "몸·마음 상태", human: "사람다움", extra: "상태·옷차림·소문", heart: "마음 충돌", story: "새 기능(복선·주사위)", fertility: "임신·피임", cycle: "내 주기", quirk: "버릇 교정", guide: "묘사 지침", genre: "장르 로어", weather: "날씨", cal: "달력", race: "종족 체질" };
const rank = (id) => { const i = PART_ORDER.indexOf(id); return i < 0 ? PART_ORDER.length : i; };

// base: 기억 줄(이미 상한 안). parts: [{ id, text }] 넣은 순서. cap: 전체 상한(토큰, 숫자가 아니면 상한 없음)
export function capBlock(base, parts, cap) {
  const list = (parts ?? []).filter((p) => p && typeof p.text === "string" && p.text.trim());
  const join = (keep) => [base, ...keep.map((p) => p.text)].filter(Boolean).join("\n");
  const limit = Number(cap);
  if (!(limit > 0) || !list.length) { const text = join(list); return { text, dropped: [], tokens: estimateTokens(text) }; }
  let used = base ? estimateTokens(base) : 0;
  const keep = new Set(), dropped = [];
  for (const p of [...list].sort((a, b) => rank(a.id) - rank(b.id))) {
    const t = estimateTokens(p.text) + 1;
    if (used + t <= limit) { keep.add(p); used += t; } else dropped.push({ id: p.id, tokens: t - 1 });
  }
  const text = join(list.filter((p) => keep.has(p)));
  return { text, dropped, tokens: estimateTokens(text) };
}
