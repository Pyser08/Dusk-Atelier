/* ═══ 성공 확률과 판정 기록 ═══ 값과 기록은 dicefeed.js 것(신고 #361: 견본만 있고 앱에 이어지지 않았다) */
const DCF = H.dice; let dcD = null, dcL = null; W.q.dc9s ??= "chat";
const dcPut = (d) => { dcD = d; d.pct.forEach((v, i) => { W.q["dc9" + i] = v; }); W.q.dc9n = d.count; dcLv(d.level); }, dcLog = async () => { dcL = await DCF.log(W.q.dc9s); panRe?.(); };
/* 직접 정한 확률을 쓰는 동안에만 세기 막대에 '직접'이 생긴다(없으면 막대가 '꺼짐' 자리에 섰다) */
const dcLv = (lv) => { const r = ROW.get("story.dice"), has = r.o.some((x) => x[0] === "custom"); if (lv === "custom" && !has) { r.o = [...r.o, ["custom", "직접"]]; delete tkC["story.dice"]; $$('[data-dl="story.dice"]').forEach((e) => { e.outerHTML = dial(r, e.classList.contains("vt")); }); } if (lv && cfg["story.dice"] !== "off" && cfg["story.dice"] !== lv) { cfg["story.dice"] = lv; syncCfg("story.dice"); } };
DICE.custom = "직접 정한 확률로 정해요.";
const dcWhen = (t) => { const d = new Date(t); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
const dcRow = (x) => ui(x.rolls.map(([, t]) => t).join(", "), esc([dcWhen(x.at), x.bot, x.chat].filter(Boolean).join(", ")), "", `<span class="dc9lg">${x.rolls.map(([v, , k]) => dieS(v, k, 30)).join("")}</span>`);
const dcRec = () => !dcL ? `<p class="none">기록을 불러오고 있어요</p>` : (dcL.here ? qCh("dc9s", "chat", [["chat", "이 채팅"], ["all", "전체"]], "보기 범위") : "") + (dcL.n ? `<p style="margin-top:12px"><b>${dcL.n}번 굴려서 ${dcL.good}% 성공했어요</b></p><p class="sub">평균 ${dcL.avg}. 모두 ‘보통’ 난이도로 본 결과예요.</p>` + UL(dcL.L.map(dcRow)) : `<p class="none">${dcL.here && W.q.dc9s === "chat" ? "이 채팅에서 굴린 기록이 아직 없어요." : "아직 굴린 기록이 없어요."}</p>`) + (dcL.total ? `<div class="acts">${sBtn("dc9x", "기록 지우기", "dan")}</div>` : "");
FX.dset9 = async (_, b) => { dcL = null; if (await doB(b, "불러오는 중", "불러오지 못했어요", async () => dcPut(await DCF.load())) === null) return; PW("성공 확률과 판정 기록", () => `<h4>성공 확률</h4>${RW(DLV.map(([n], i) => qNu("dc9" + i, dcD.pct[i], n, { u: "%", max: 100 })).join("") + qNu("dc9n", dcD.count, "주사위 개수", { max: dcD.max, u: "개", ic: "dices" }))}<h4>최근 판정 기록</h4>${dcRec()}`, b); doB(null, "", "기록을 불러오지 못했어요", dcLog); };
const dcSv = (f) => { doB(null, "", "저장하지 못했어요", async () => { dcPut(await f()); panRe?.(); }); };
EDH.push([/^w\.q\.dc9([0-3]|n)$/, (p, v) => { const k = p.slice(7); dcSv(() => (k === "n" ? DCF.setCount(v) : DCF.setPct(+k, v))); return "바꿨어요. 다음 답변부터 적용돼요"; }]);
QH.dc9s = () => { doB(null, "", "기록을 불러오지 못했어요", dcLog); };
FX.dc9x = async (_, b) => { const r = await doB(b, "지우는 중", "지우지 못했어요", () => DCF.clear()); if (r === null) return; await dcLog(); toast(`기록 ${r.n}개를 지웠어요`, ["되돌리기", async () => { await doB(null, "", "되돌리지 못했어요", () => r.undo()); await dcLog(); }]); };
OPENFX["story.dice.set"] = "dset9";
{ const s0 = syncDial; syncDial = (id) => { if (id === "story.dice" && cfg[id] === "custom") dcLv("custom"); s0(id); }; }
