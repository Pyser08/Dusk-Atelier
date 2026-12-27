// 성인 프로필의 체위·장소·플레이 첫 목록을 프로그램이 고른다(순수, AI 호출 없음).
// 12-27 사용자: 이 목록을 AI에게 물으면 요청문이 가장 노골적이라 검열로 자주 막혔다 → AI에게는 수치만 받고, 수치·성격·성적 욕망 글에 맞춰 준비된 목록에서 뽑는다.
// 그 뒤 이야기에서 드러난 취향은 예전처럼 쌓인다(applyNsfwReports·usesToPrefs). AI가 프로필을 만들어 준 인물에게만 쓴다(거절된 인물은 비워 둔다).
import { seededRandom } from "./adultseed.js";
import { isCharacterOverviewSection } from "./pot/relationship-mode.js";

// 성향 글자: i 관심 · s 즉흥성 · o 개방성 · m 추진력 · l 주도성 · p 공개성 · x 극단성 · d 직접성 (−는 낮을수록)
// [이름, 성향 무게, 성적 욕망·이상성향 글에 이 말이 있으면 더함, 시대(now = 현대만, old = 옛날·판타지만)]
const POSITION = [
  ["정상위", { x: -.5, o: -.3 }, /다정|느리|눈을 맞|로맨|분위기/], ["마주 앉아서", { d: .2, x: -.3 }, /다정|눈을 맞|가까이|안/], ["옆으로 누워서", { m: -.6, x: -.4 }, /느리|다정|편안/], ["기승위", { l: .8, d: .3 }, /주도|이끌|지배|애태/],
  ["역기승위", { l: .5, o: .6 }, /주도|시선/], ["후배위", { l: -.3, m: .5, x: .4 }, /거칠|격렬|이끌려|복종/], ["엎드려서", { l: -.6, m: .2 }, /이끌려|복종|순응/], ["선 채로", { s: .7, m: .3 }, /급|들킬|스릴|격렬/], ["무릎 꿇고", { l: -.5, o: .4 }, /복종|헌신|순응/],
  ["69", { o: .8 }, /만족시키|함께/], ["들어 올려서", { m: .7, x: .3 }, /힘|격렬|거칠/]];
const PLACE = [
  ["침대", { x: -.5, p: -.4, s: -.3 }, /편안|분위기|다정/], ["소파", { s: .4 }, null], ["욕조", { x: -.2, m: -.2 }, /느리|향|물/], ["창가", { p: .7, o: .3 }, /들킬|노출|시선/], ["야외", { p: .8, x: .5 }, /들킬|노출|스릴/],
  ["샤워실", { s: .4, o: .2 }, null, "now"], ["부엌", { s: .7 }, /일상|급/, "now"], ["사무실", { p: .4, s: .4, x: .3 }, /들킬|제복|스릴/, "now"], ["차 안", { s: .6, p: .3 }, /들킬|스릴/, "now"], ["호텔", { p: -.3, d: .1 }, /분위기|로맨|야경/, "now"],
  ["온천", { x: -.2, o: .2 }, /느리|분위기/, "old"], ["여관방", { p: -.3 }, /분위기/, "old"], ["마차 안", { s: .6, p: .3 }, /들킬|스릴/, "old"], ["천막 안", { s: .4, x: .2 }, null, "old"], ["서재", { p: .2, s: .3 }, /들킬|스릴/, "old"]];
const PLAY = [
  ["깊은 키스", { i: .4, x: -.2 }, /키스|다정|로맨/], ["목 애무", { i: .3 }, /목|스킨십/], ["귓불 깨물기", { s: .2 }, /귀|귓|속삭/], ["가슴 애무", { i: .3, o: .1 }, null], ["서로 씻겨 주기", { x: -.4, m: -.3 }, /다정|챙기/], ["마사지", { m: -.4, x: -.3 }, /느리|헌신|만족시키/],
  ["칭찬하기", { x: -.3, d: .3 }, /칭찬/], ["애태우기", { l: .6, m: -.2 }, /애태|밀고 당/], ["더티 토크", { d: .7, o: .4 }, /말로|속삭|말로 하는/], ["거울 앞", { p: .5, o: .5 }, /시선|노출|지켜보|거울/], ["옷 입은 채로", { s: .5, x: .1 }, /제복|스타킹|옷차림/], ["자국 남기기", { l: .3, x: .4 }, /자국|질투|집착/],
  ["눈 가리기", { o: .5, l: -.2 }, /구속|감각/], ["손목 묶기", { x: .6, o: .4 }, /구속|묶|지배|복종/], ["역할극", { o: .7, d: .2 }, /역할/], ["스팽킹", { x: .7, o: .3 }, /거칠|격렬|지배|복종/], ["핑거링", { i: .4, o: .2 }, null], ["도구 쓰기", { o: .8, x: .3 }, /도구|장난감/]];
export const PICK_LISTS = Object.freeze({ position: POSITION, place: PLACE, play: PLAY });
const COUNT = { position: [3, 1], place: [3, 2], play: [4, 2] };   // [좋아함, 싫어함] — 모두 15개

const OLD_RE = /마법|마왕|왕국|제국|황제|황녀|공작|백작|영지|기사단|용사|드래곤|엘프|던전|무림|강호|조선|중세|궁궐|모험가/g, NOW_RE = /스마트폰|휴대폰|핸드폰|지하철|편의점|회사|카페|아파트|자동차|인터넷|유튜브|버스|노트북|택시/g;
export const eraOf = (t) => { const s = String(t ?? ""), a = (s.match(OLD_RE) ?? []).length, b = (s.match(NOW_RE) ?? []).length; return a >= 2 && a > b * 2 ? "old" : "now"; };

// 기록에 미성년이나 학생으로 적힌 인물에게는 고르지 않는다. 예전엔 AI가 거절해서 걸러졌는데, 프로그램이 고르면 그 거름이 없어지기 때문이다.
// 성인 프로필 자체를 막거나 나이를 묻는 기능이 아니라 이 고르기만의 조건이다. 애매하면(학생·소녀인데 어른이라는 말이 없음) 비워 둔다
const AGE = /(?<![\d.,])(\d{1,4})\s*(?:살|세(?!기|대|트|계|상|력|면))(?!\s*(?:때|적|무렵|시절|부터|까지|에|이전|이후|연상|연하|차이|터울|위|아래|많|어린|어리|더))|\b(\d{1,4})[\s-]*years?[\s-]*old\b|\bage[d:]?\s*:?\s*(\d{1,3})\b|나이\s*[:：은는]?\s*(\d{1,4})(?!\s*(?:차|살 (?:연|차)))/gi;
const YOUNG = /미성년|초등학생|중학생|고등학생|여고생|남고생|여중생|남중생|(?:초등학교|중학교|고등학교|여고|남고|여중|남중)\s*(?:\d\s*학년|재학|에 다니|학생)|(?<![가-힣])[초중고][1-6](?![가-힣\d])|(?<!\d)10대(?!\s*(?:때|시절))|십대|열(?:한|두|세|네|다섯|여섯|일곱)\s*살|어린\s?(?:소녀|소년|아이)|꼬마|아동|유아|\b(?:minor|underage|preteen|teenager?|high[\s-]?school(?:er| student)|middle[\s-]?school(?:er)?|elementary[\s-]?school(?:er)?|loli|shota)\b/i;
const UNSURE = /학생|학년|소녀|소년|학원|교복|\b(?:student|schoolgirl|schoolboy|girl|boy)\b/i, GROWN = /대학(?:생|원생|교\s*\d\s*학년)|성인(?!식|이\s*(?:아|되|안|못))|직장인|회사원|기혼|유부|[2-9]0대|스물|스무\s*살|서른|마흔|\b(?:an adult|adult (?:wo)?man|adult (?:fe)?male|(?:college|university) student|undergraduate)\b/i;
export function maybeMinor(text) {
  const s = String(text ?? ""), ages = [...s.matchAll(AGE)].map((m) => Number(m[1] ?? m[2] ?? m[3] ?? m[4])).filter((n) => n > 0);
  if (ages.some((n) => n < 18) || YOUNG.test(s)) return true;
  return UNSURE.test(s) && !ages.length && !GROWN.test(s);
}
// 위키 문서에서 그 인물 자신을 적은 글(이름·태그·기본정보)과 성격 요약
export function aboutOf(doc, profile = null, extra = "") {
  const secs = (doc?.sections ?? []).filter((s) => { try { return s?.provenance?.slotId === "core.identity" || isCharacterOverviewSection(s); } catch { return false; } }).map((s) => s.body ?? "");
  return [doc?.title, (doc?.tags ?? []).join(", "), ...secs, profile?.overview, profile?.summary, extra].filter(Boolean).join("\n");
}
export const worldOf = (scope) => Object.values(scope?.documents ?? {}).slice(0, 40).map((d) => aboutOf(d).slice(0, 400)).join("\n");

const WHY = { i: ["성적 관심이 높음", "성적 관심이 낮음"], s: ["즉흥적임", "즉흥적이지 않음"], o: ["개방적임", "개방적이지 않음"], m: ["추진력이 강함", "추진력이 약함"], l: ["주도적임", "이끌리는 편"], p: ["남의 눈을 신경 쓰지 않음", "남의 눈을 신경 씀"], x: ["강한 쪽을 좋아함", "부드러운 쪽을 좋아함"], d: ["직접적임", "돌려 말하는 편"] };
const nk = (s) => String(s ?? "").normalize("NFKC").toLowerCase().replace(/\s+/g, "");
// n: normalizeNsfw 결과. 이미 목록이 있거나, 직접 고쳤거나, AI가 준 수치가 없거나, 미성년으로 보이면 그대로 돌려준다
export function fillPositions(n, { seed = "", about = "", world = "", taste = "", limits = [] } = {}) {
  if (!n || n.by === "user" || (n.positions ?? []).length || !Object.keys(n.sexual ?? {}).length || maybeMinor(about)) return n;
  const S = n.sexual, A = n.axes ?? {}, g = (v) => (Number.isFinite(v) ? (v - 50) / 50 : 0);
  const v = { i: g(S.eroticInterest), s: g(S.sexualSpontaneity), o: g(S.sexualOpenness), m: g(S.sexualMomentum), l: g(A.initiative), p: g(A.publicOpenness), x: g(A.extremity), d: g(A.directness) };
  const era = eraOf(`${world}\n${about}`), no = (limits ?? []).map(nk).filter(Boolean), text = String(taste ?? ""), out = [];
  for (const [kind, list] of Object.entries(PICK_LISTS)) {
    const rows = list.filter(([label, , , when]) => (!when || when === era) && !no.some((x) => nk(label).includes(x) || x.includes(nk(label)))).map(([label, w, re]) => {
      const parts = Object.entries(w).map(([k, a]) => [k, a * v[k]]), top = parts.reduce((a, b) => (Math.abs(b[1]) > Math.abs(a[1]) ? b : a)), at = text.indexOf(label);
      let sc = parts.reduce((a, [, x]) => a + x, 0) + (seededRandom(`dusk-pos:${seed}:${label}`)() - .5) * .9, why = Math.abs(top[1]) >= .15 ? WHY[top[0]][v[top[0]] > 0 ? 0 : 1] : "성격과 수치";
      if (at >= 0) { const bad = /싫|꺼|거부|못 견/.test(text.slice(at, at + label.length + 14)); sc += bad ? -4 : 4; why = "성적 욕망 글"; } else if (re?.test(text)) { sc += .9; why = "성적 욕망 글"; }
      return { label, sc, why };
    }).sort((a, b) => b.sc - a.sc), [good, bad] = COUNT[kind];
    out.push(...rows.slice(0, good).map((r) => ({ label: r.label, preference: "preferred", kind, reason: `${r.why} · 자동으로 고름` })), ...rows.slice(good).slice(-bad).map((r) => ({ label: r.label, preference: "disliked", kind, reason: `${r.why === "성적 욕망 글" ? "성격과 수치" : r.why} · 자동으로 고름` })));
  }
  return { ...n, positions: out };
}
