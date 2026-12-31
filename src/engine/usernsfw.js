// 유저({{user}}) NSFW 칸(순수): 리수폿은 유저용 인물 문서를 만들지 않아서, 문서 id로 저장하는 성인 프로필·성감대·몸 상태가 유저에게만 생기지 않았다.
// 위키 문서가 없으면 고정 키(actor:user)로 된 가짜 인물 문서를 하나 더해, 같은 저장 칸(folder.nsfw·folder.life)을 쓰게 한다. 위키에는 넣지 않는다.
import { userKeySet } from "./memoryuser.js";
import { userAdultList, userAdultText } from "./useradult.js";

export const USER_NSFW_ID = "actor:user";
let names = [];   // 지금 페르소나 이름들(화면·턴 처리 때 넣어 줌, 저장 안 함)
export function setUserNsfwNames(list) { names = [...new Set((list ?? []).map((n) => String(n ?? "").trim()).filter(Boolean))]; }
const key = (n) => String(n ?? "").toLowerCase().replace(/\s+/g, "");

export function userNsfwDoc(extra = []) {
  const all = [...new Set([...names, ...extra].filter((n) => n && n !== "{{user}}"))];
  return { id: USER_NSFW_ID, type: "Character", title: all[0] || "{{user}}", aliases: ["{{user}}", "user", "유저", ...all.slice(1)], sections: [], virtual: true };
}
export const isUserNsfwDoc = (d) => d?.id === USER_NSFW_ID;
const charDocs = (f) => Object.values(f?.wiki?.documents ?? {}).filter((d) => d?.type === "Character");
// 위키에 있는 나의 인물 문서(설정 ‘나 위키 문서’): 이름이 지금 페르소나·‘나의 다른 이름’·{{user}}인 것
export function myDocs(f) {
  const set = userKeySet([...names, ...(f?.userAliases ?? [])]); set.add(key("{{user}}"));
  return charDocs(f).filter((d) => [d.title, ...(d.aliases ?? [])].some((n) => set.has(key(n))));
}
// 위키 인물 문서 + (유저 문서가 위키에 없으면) 유저 칸
export function characterDocs(f) {
  // 11-22: 위키에 나의 인물 문서가 있어도(설정 ‘나 위키 문서’) 성인·몸 칸은 유저 칸 하나로 — NPC 목록(장면 계획·주입)에 나를 넣지 않는다
  const mine = myDocs(f);
  return [...charDocs(f).filter((d) => !mine.includes(d)), userNsfwDoc(mine.flatMap((d) => [d.title, ...(d.aliases ?? [])]))];
}
// 신고 #382: 화면은 유저 칸(actor:user)을 보여 주고 고치는데, 요청에는 내 위키 문서에 따로 자동 생성된 값이 들어갔다(고쳐도 늘 같은 값).
//   → 요청 글을 만들 때는 내 문서 자리에 유저 칸을 끼운 사본을 쓴다(저장된 것은 그대로). 내 위키 문서가 없으면 전처럼 넣지 않되, 직접 고친 값이 있으면 넣는다.
export function adultView(f) {
  const mine = myDocs(f), own = f?.nsfw?.[USER_NSFW_ID], me = userNsfwDoc(mine.flatMap((d) => [d.title, ...(d.aliases ?? [])]));
  const byHand = own?.by === "user" || own?.tags?.likes?.length || own?.tags?.limits?.length || userAdultList(f).some((x) => x.src === "manual");
  if (!mine.length && (!byHand || me.title === "{{user}}")) return f;
  const cut = new Set(mine.map((d) => d.id)), drop = (o) => Object.fromEntries(Object.entries(o ?? {}).filter(([id]) => !cut.has(id))), one = (axis) => ({ text: userAdultText(f, axis).split("\n").filter(Boolean).join(", ") });
  const people = f.wiki?.people ?? {}, title = mine.map((d) => d.title).find((n) => n && n !== "{{user}}") ?? me.title;
  const doc = { ...me, title, aliases: [me.title, ...me.aliases].filter((n) => n !== "user" && n !== "유저" && n !== title) };   // 흔한 낱말로 장면에 있다고 보지 않게
  return { ...f, nsfw: drop(f.nsfw), wiki: { ...f.wiki, documents: { ...drop(f.wiki?.documents), [USER_NSFW_ID]: doc }, people: { ...people, candidates: Object.fromEntries(Object.entries(people.candidates ?? {}).filter(([, c]) => !cut.has(c?.documentId))), profiles: { ...drop(people.profiles), [USER_NSFW_ID]: { sexualDesire: one("sexual_desire"), paraphilia: one("paraphilia") } } } } };
}
// 위키에 있는 인물 문서만(유저 칸 빼고) — 장면 계획·주입처럼 유저를 움직이면 안 되는 곳
export const npcDocs = (f) => characterDocs(f).filter((d) => !isUserNsfwDoc(d));
