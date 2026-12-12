// 12-12 나이 확인: 성인으로 확인된 인물만 성인 칸을 만들고 고친다(직접 만들기·불러오기·다시 뽑기·직접 쓰기·성감대).
import { adultStatuses, ageBlockText } from "../../../data/adultgate.js";
import { personaInfo } from "../../../data/profileseed.js";
import { isUserNsfwDoc } from "../../../engine/usernsfw.js";

export async function adultAllowed(env, doc) {
  const api = env.ctx.api ?? env.api, me = isUserNsfwDoc(doc);
  const userAge = me ? (await personaInfo(api, env.chatItem).catch(() => null))?.desc ?? "" : "";
  const full = env.folder?.wiki?.documents?.[doc.id] ?? doc, st = (await adultStatuses(api, [full], { userAge }))[doc.id];
  if (st === "adult") return true;
  env.ctx.toast?.(`${ageBlockText(st)}.`, { error: true }); return false;
}
