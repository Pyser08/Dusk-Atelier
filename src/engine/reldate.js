// 상대 날짜 풀이(순수 함수): 그 말을 한 날의 이야기 날짜를 기준으로 "어제·지난 토요일" 뒤에 실제 날짜를 덧붙인다. 원래 말은 남긴다.
// 날짜가 YYYY-MM-DD(또는 YYYY년 M월 D일)로 확실할 때만 한다. 가상의 달력·"Day 3"은 손대지 않는다 — 틀린 날짜는 없는 것보다 나쁘다.
const WD = "일월화수목금토", NUM = { 하루: 1, 이틀: 2, 사흘: 3, 나흘: 4, 닷새: 5, 엿새: 6, 이레: 7, 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5 };
const num = (s) => NUM[s] ?? Number(s);
export function parseDay(s) {
  const m = String(s ?? "").match(/(?<!\d)(\d{4})-(\d{1,2})-(\d{1,2})(?!\d)/) ?? String(s ?? "").match(/(?<!\d)(\d{4})년 ?(\d{1,2})월 ?(\d{1,2})일/);
  if (!m) return null;
  const [y, mo, d] = m.slice(1).map(Number), t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d ? t : null;
}
const iso = (t) => t.toISOString().slice(0, 10);
const plus = (t, n) => new Date(t.getTime() + n * 864e5);
const ym = (t, n) => iso(new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + n, 1))).slice(0, 7);
const monday = (t) => plus(t, -((t.getUTCDay() + 6) % 7));
const week = (t, w) => `${iso(plus(monday(t), w * 7))}~${iso(plus(monday(t), w * 7 + 6))}`;
const weekend = (t, w) => `${iso(plus(monday(t), w * 7 + 5))}~${iso(plus(monday(t), w * 7 + 6))}`;
const DAY = "하루|이틀|사흘|나흘|닷새|엿새|이레|\\d{1,3} ?일", CNT = "\\d{1,3}|한|두|세|네|다섯";
const n1 = (s) => num(String(s).replace(/ ?일$/, ""));
// [정규식, (기준날, 잡힌 것) → 괄호 안 글]. 앞의 것(긴 말)이 먼저 잡힌다. 지난 주말은 오늘이 주말이면 그 앞 주말
// 지난 계절: 봄 3~5 여름 6~8 가을 9~11 겨울 12~2. 그 계절이 이미 끝났으면 올해 것, 진행 중이거나 아직이면 작년 것(겨울은 해를 걸친다)
function lastSeason(t, s) {
  const y = t.getUTCFullYear(), mo = t.getUTCMonth() + 1;
  if (s === "겨울") { const e = mo >= 3 ? y : y - 1; return `${e - 1}~${e}년 겨울`; }   // 1·2월·12월(진행 중)에는 그 앞 겨울
  const end = { 봄: 5, 여름: 8, 가을: 11 }[s];
  return `${mo > end ? y : y - 1}년 ${s}`;
}
const RULES = [
  [`(?:지난|저번|다음) ?주 ?[${WD}]요일`, () => ""],   // 주말에 말하면 어느 주인지 갈린다 → 건드리지 않는다
  [`(지난|저번) ?([${WD}])요일`, (t, m) => iso(plus(t, -(((t.getUTCDay() - WD.indexOf(m[2]) + 7) % 7) || 7)))],
  [`(지난|저번) ?(?:주 ?)?주말`, (t) => weekend(t, -1)],
  [`다음 ?(?:주 ?)?주말`, (t) => weekend(t, 1)],
  [`(지난|저번) ?주(?![가-힣]*말)(?=[^가-힣]|에|의|는|부터|까지|$)`, (t) => week(t, -1)],
  [`다음 ?주(?=[^가-힣]|에|의|는|부터|까지|$)`, (t) => week(t, 1)],
  [`(지난|저번) ?달`, (t) => ym(t, -1)], [`다음 ?달`, (t) => ym(t, 1)],
  [`(?:지난 ?해|작년)`, (t) => String(t.getUTCFullYear() - 1)], [`재작년`, (t) => String(t.getUTCFullYear() - 2)], [`내년`, (t) => String(t.getUTCFullYear() + 1)],
  [`(${DAY}) ?전`, (t, m) => iso(plus(t, -n1(m[1])))],
  [`(${CNT}) ?주(?:일)? ?전`, (t, m) => week(t, -num(m[1]))],
  [`(${CNT}) ?(?:달|개월) ?전`, (t, m) => ym(t, -num(m[1]))],
  [`(${CNT}) ?년 ?전`, (t, m) => String(t.getUTCFullYear() - num(m[1]))],
  [`그저께|그제|엊그제`, (t) => iso(plus(t, -2))], [`어제(?!오늘)`, (t) => iso(plus(t, -1))],
  [`내일(?!모레)`, (t) => iso(plus(t, 1))], [`모레`, (t) => iso(plus(t, 2))]
  // 애매한 말은 기준을 앞에 적는다(세 번째 값 true): ‘며칠 전(2023-05-24 기준)’은 그날 일어난 일로 읽혔다
  , [`(?:요즘|요새|최근)(?=$|[^가-힣]|에|의|들어|까지)`, (t) => `${iso(t).slice(0, 7)} 무렵의 `, true],
  [`며칠 ?전`, (t) => `${iso(t)} 기준 `, true], [`몇 ?주 ?전`, (t) => `${iso(t)} 기준 `, true], [`몇 ?(?:달|개월) ?전`, (t) => `${iso(t).slice(0, 7)} 기준 `, true], [`몇 ?년 ?전`, (t) => `${t.getUTCFullYear()} 기준 `, true],
  [`(?:지난|저번) ?(봄|여름|가을|겨울)(?=$|[^가-힣]|에|의|방학|동안|내내)`, (t, m) => lastSeason(t, m[1])]
].map(([s, f, before]) => [new RegExp(`(?<![가-힣\\d])(?:${s})`, "u"), f, before === true]);
// 12-31 영어·일본어 본문: 한국어와 같은 규칙. 하루로 못 박을 수 없는 말(last week's Friday · 先週の金曜日 · the other day)은 붙이지 않는다
const EN_WD = "sunday|monday|tuesday|wednesday|thursday|friday|saturday", EN_N = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 }, EN_CNT = `\\d{1,3}|${Object.keys(EN_N).join("|")}`;
const en = (s) => EN_N[String(s).toLowerCase()] ?? Number(s);
const JA_N = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 }, JA_CNT = "\\d{1,3}|[一二三四五六七八九十]", ja = (s) => JA_N[s] ?? Number(s);
RULES.push(...[
  [`(?:last|next) week(?:'s|’s)? (?:on )?(?:${EN_WD})|(?:${EN_WD}) (?:of )?(?:last|next) week`, () => ""],
  [`last (${EN_WD})(?! (?:week|month|year))`, (t, m) => iso(plus(t, -(((t.getUTCDay() - EN_WD.split("|").indexOf(m[1].toLowerCase()) + 7) % 7) || 7)))],
  [`last weekend`, (t) => weekend(t, -1)], [`next weekend`, (t) => weekend(t, 1)],
  [`last week`, (t) => week(t, -1)], [`next week`, (t) => week(t, 1)],
  [`last month`, (t) => ym(t, -1)], [`next month`, (t) => ym(t, 1)],
  [`last year`, (t) => String(t.getUTCFullYear() - 1)], [`next year`, (t) => String(t.getUTCFullYear() + 1)],
  [`(${EN_CNT}) days? ago`, (t, m) => iso(plus(t, -en(m[1])))], [`(${EN_CNT}) weeks? ago`, (t, m) => week(t, -en(m[1]))],
  [`(${EN_CNT}) months? ago`, (t, m) => ym(t, -en(m[1]))], [`(${EN_CNT}) years? ago`, (t, m) => String(t.getUTCFullYear() - en(m[1]))],
  [`the day before yesterday`, (t) => iso(plus(t, -2))], [`the day after tomorrow`, (t) => iso(plus(t, 2))],
  [`yesterday`, (t) => iso(plus(t, -1))], [`tomorrow`, (t) => iso(plus(t, 1))]
].map(([s, f]) => [new RegExp(`(?<![\\w'’-])(?:${s})(?![\\w-])`, "iu"), f, false]), ...[
  [`(?:先週|来週)の?(?:[日月火水木金土]曜)`, () => ""],
  [`先週末`, (t) => weekend(t, -1)], [`先週(?!末)`, (t) => week(t, -1)], [`来週(?!末)`, (t) => week(t, 1)],
  [`先月`, (t) => ym(t, -1)], [`来月`, (t) => ym(t, 1)],
  [`去年|昨年`, (t) => String(t.getUTCFullYear() - 1)], [`一昨年|おととし`, (t) => String(t.getUTCFullYear() - 2)], [`来年(?!度)`, (t) => String(t.getUTCFullYear() + 1)],
  [`(${JA_CNT})日前`, (t, m) => iso(plus(t, -ja(m[1])))], [`(${JA_CNT})週間前`, (t, m) => week(t, -ja(m[1]))],
  [`(${JA_CNT})[かヶカケ]月前`, (t, m) => ym(t, -ja(m[1]))], [`(${JA_CNT})年前`, (t, m) => String(t.getUTCFullYear() - ja(m[1]))],
  [`一昨日|おととい`, (t) => iso(plus(t, -2))], [`昨日`, (t) => iso(plus(t, -1))],
  [`明日(?![香菜奈美葉花華加翔夏佳])`, (t) => iso(plus(t, 1))], [`明後日|あさって`, (t) => iso(plus(t, 2))]   // 明日香·明日菜 같은 이름은 빼고
].map(([s, f]) => [new RegExp(`(?<![\\d一二三四五六七八九十月])(?:${s})`, "u"), f, false]));
const CUT = RULES.map(([r]) => r);
export function annotateDates(text, when) {
  const t = parseDay(when), src = String(text ?? ""); if (!t) return src;
  let out = "", rest = src, prev = "";
  for (;;) {
    let best = null;
    for (let i = 0; i < RULES.length; i++) { const m = CUT[i].exec(rest); if (m && (!best || m.index < best.m.index || (m.index === best.m.index && m[0].length > best.m[0].length))) best = { m, f: RULES[i][1], before: RULES[i][2] }; }
    if (!best) return out + rest;
    const end = best.m.index + best.m[0].length;
    const v = best.f(t, best.m), word = best.m[0];
    const head = rest.slice(0, best.m.index), bad = !v || /NaN|Invalid/.test(v);
    if (best.before) out += head + (bad || /(?:기준|무렵의) $/.test(out + head) ? "" : v) + word;
    else out += rest.slice(0, end) + (bad || rest[end] === "(" ? "" : `(${v})`);
    prev = word; rest = rest.slice(end);
  }
}
// 기억 블록에서 날짜가 적힌 줄("- [날짜] …", "Current scene [날짜]: …")만 그 날짜로 푼다. "[일어난 때; told 말한 때]"는 말한 때가 기준
export function annotateBlock(text) {
  return String(text ?? "").split("\n").map((l) => {
    const m = l.match(/^((?:- |Current scene )\[([^\]]*)\]:? ?)(.*)$/s); if (!m) return l;
    const told = m[2].split("; told ")[1];
    return m[1] + annotateDates(m[3], told ?? m[2]);
  }).join("\n");
}
