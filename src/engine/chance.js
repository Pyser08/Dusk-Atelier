// 우연한 일(순수, 저장·호출 없음): 드물게, 유저와 상관없는 작은 일 하나. 채팅 씨앗과 메시지 수로 계산하므로 리롤해도 같은 일이 나온다.
// 캐시: 한 턴만 한 줄(기억 블록 안). 이어붙이기에선 앞 줄이 요청에 남으므로 이름표에 'this reply only'를 넣고 늘 같게 둔다(다음 일이 앞 줄을 대신함).
// 위험 막기: 싸움·고백·슬픔·성인 장면, 큰 사건 직후에는 코드가 건너뛴다(미루지 않음). 위협·새 주요 인물·복선은 못 만들게 적는다.
import { hashOf } from "./grain.js";
export const CHANCE_LEVELS = ["off", "weak", "normal", "strong"], CHANCE_GAP = { weak: 32, normal: 20, strong: 12 }, CHANCE_FROM = 8;   // 메시지 수(2 = 한 턴)
export const chanceLevel = (v) => (CHANCE_LEVELS.includes(v) ? v : "weak");
// 어느 세계관에도 맞게 — 구체적인 모습은 모델이 배경에 맞춘다
export const ANY = ["a stranger asks someone nearby for directions", "two people nearby bicker over something petty", "a familiar place has changed one small thing", "someone is carrying far too much and drops part of it", "an animal wanders in and ignores everyone", "someone is celebrating something of their own", "a message meant for someone else turns up", "a tool or everyday thing stops working", "someone is moving in or moving out", "a child asks a question nobody can answer", "an old acquaintance of a bystander shows up", "something runs out just before it is needed", "a smell of cooking or smoke drifts over from somewhere ordinary", "someone practices something badly and keeps at it", "a worker finishes a long job and sits down", "a bystander is looking for something they lost", "people are lining up for something", "someone gives away something they no longer need", "a song or sound from nearby catches attention", "someone mistakes a person for somebody else", "a delivery arrives late or at the wrong place", "someone is quietly repairing something", "a small wager is going on nearby", "someone leaves in a hurry and forgets a thing"];
const IF = [
  [(c) => /비|폭우|천둥/.test(c.weather), ["someone shelters from the rain beside strangers", "a leak has to be caught with whatever is at hand"]],
  [(c) => /눈/.test(c.weather), ["someone is clearing snow and it keeps coming back", "footprints in the snow lead somewhere ordinary"]],
  [(c) => /안개/.test(c.weather), ["someone calls out in the fog to find their companion"]],
  [(c) => /바람/.test(c.weather), ["the wind carries off something light and someone chases it"]],
  [(c) => c.part === "night", ["one window is still lit and someone is working late", "someone who cannot sleep is out for air"]],
  [(c) => c.part === "morning", ["someone is late and trying not to look it", "the first customer or visitor of the day is an odd one"]],
];
// 건너뛸 장면
const TENSE = /비명|피가|피를|피투성이|칼날|검을|검이|총을|총성|폭발|습격|전투|결투|싸움|싸우|때리|맞서|죽이|죽어|죽었|죽음|시체|장례|유언|흐느|오열|눈물|울음|울먹|고백|사랑해|사랑한|청혼|프러포즈|이별|헤어지|배신|도망|추격|쫓기|scream|blood|battle|funeral|confess/i;
export const isTense = (t) => TENSE.test(String(t ?? ""));
export function chanceAt(seed, count, level = "weak") {
  const gap = CHANCE_GAP[level]; if (!gap || count < CHANCE_FROM) return -1;
  const n = count - CHANCE_FROM, k = Math.floor(n / gap), at = 2 * (hashOf(`${seed}|at|${k}`) % (gap / 2 - 1)), d = n % gap - at;
  return d >= 0 && d < 2 ? k : -1;
}
// 같은 채팅에선 한 바퀴를 다 돌 때까지 같은 일이 안 나온다
const order = (seed, list, tag) => list.map((x) => [hashOf(`${seed}|${tag}|${x}`), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
export function chancePick(seed, k, ctx = {}) {
  if (k % 3 === 2) { const fit = IF.filter(([ok]) => ok(ctx)).flatMap((x) => x[1]); if (fit.length) return order(seed, fit, "if")[Math.floor(k / 3) % fit.length]; }
  const list = order(seed, ANY, `any${Math.floor(k / ANY.length)}`); return list[k % ANY.length];
}
export const CHANCE_TITLE = "[Dusk Small event — the world goes on without {{user}}]";
export function chanceSection({ seed = "", count = 0, level = "weak", recent = "", hot = false, busy = false, weather = "", part = "" } = {}) {
  const k = chanceAt(seed, count, level); if (k < 0 || hot || busy || isTense(recent)) return "";
  return `${CHANCE_TITLE}\n- Small event, this reply only: ${chancePick(seed, k, { weather, part })}. It happens once, right now; in any later reply it is already over. Make it concrete and natural for this exact place and setting, one or two sentences in the background. It is ordinary: not a threat, a clue, a new main character or a reason to drop the current conversation. Skip it if it cannot happen here.`;
}
