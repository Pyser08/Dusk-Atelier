// 12-12 성인 칸을 만들거나 고치기 전 나이 확인. 카드·로어북(이름이 그 인물인 것)과 위키 기본 정보로 본다. 읽지 못하면 unknown(= 만들지 않음).
import { peopleMetricAdultEvidence, AGE_BLOCK_TEXT } from "../engine/adultage.js";
import { USER_NSFW_ID } from "../engine/usernsfw.js";

const str = (v) => (typeof v === "string" ? v : "");
// 지금 봇의 카드·로어북 → { ref: {label, content} }
export async function ageReferences(api) {
  const refs = {};
  try {
    const c = await api?.getCharacter?.();
    const content = [c?.desc ?? c?.description, c?.personality, c?.scenario].map(str).filter(Boolean).join("\n");
    if (c?.name && content) refs["source:card"] = { label: c.name, content };
  } catch { /* 카드를 못 읽음 */ }
  try {
    (await api?.getCurrentLorebookEntries?.() ?? []).forEach((e, i) => {
      const content = str(e?.content) || str(e?.prompt) || str(e?.text), label = str(e?.comment) || str(e?.name) || str(e?.displayName);
      if (content && label) refs[`source:lore_${i}`] = { label, content };
    });
  } catch { /* 로어북을 못 읽음 */ }
  return refs;
}
// docs: 위키 인물 문서들. userAge: 유저 칸(actor:user)의 페르소나 설명. 반환 { id: "adult"|"minor"|"unknown" }
export async function adultStatuses(api, docs, { userAge = "" } = {}) {
  const refs = await ageReferences(api), out = {};
  for (const d of docs ?? []) {
    if (!d?.id) continue;
    const doc = d.id === USER_NSFW_ID ? { ...d, type: "Character", sections: [{ heading: "나이", body: userAge }] } : d;
    out[d.id] = peopleMetricAdultEvidence(doc, d.id === USER_NSFW_ID ? {} : refs).status;
  }
  return out;
}
export const ageBlockText = (status) => AGE_BLOCK_TEXT[status] ?? AGE_BLOCK_TEXT.unknown;
