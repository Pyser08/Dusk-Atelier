// 12-04 인물 위키 › 관계 › (상대 고른 뒤) 연애·모순 묶음 — 목업 docs/mockups/_app/romance-contra.html ②
// 호감 사다리(양쪽 값·둘 사이 상태·이번 응답 지침) · 이 사람 앞에서의 성격 · 착각 · 모순(단계) · 너한테만 · 상황과의 모순 · 처음들 · 하지 못한 말/기억해 둔 것/농담 · 몸의 신호.
// 값이 없는 칸은 상자를 만들지 않고 맨 아래 한 줄에 이름만 모은다. 항목은 ✕로 지울 수 있다(folder.romance를 고침).
import { h } from "../../dom.js";
import { romPair, romPerson, exceptCount, CSTAGES, interruptChance } from "../../../engine/romancerec.js";
import { pairState, towardMods, STAGE10 } from "../../../engine/romancestyle.js";
import { romanceLines } from "../../../engine/romancecue.js";
import { axisLabel } from "../../../engine/axismeta.js";

const key = (n) => String(n ?? "").toLowerCase().replace(/\s+/g, "");
export const STAGE_KO = Object.freeze(["의식", "눈길", "궁금함", "호감", "설렘", "끌림", "좋아함", "빠져듦", "사랑", "깊은 사랑"]);
const CDIR_KO = ["아직 겉으로 드러나지 않게", "살짝 새어 나와도 돼요 · 아직 들키면 안 돼요", "주변 인물이 먼저 알아챌 수 있어요", "맞닥뜨리면 피하거나 인정해요 · 한 턴에 풀지 않아요", "받아들였거나 무너진 뒤의 모습"];
const STATE_ORDER = ["oneSided", "pulled", "crossed", "mutual", "loversNew", "loversSettle", "loversSteady", "loversRough"];
const STATE_LABEL = { oneSided: "짝사랑", pulled: "짝사랑(상대가 더)", crossed: "엇갈림", mutual: "서로", loversNew: "연인 · 설렘", loversSettle: "연인 · 익숙", loversSteady: "연인 · 안정", loversRough: "연인 · 권태" };

// f: 장기기억 폴더, names: 이 인물의 이름들, other: 상대, profile: 이 인물 위키 프로필, shown(n): 화면 이름, now: 메시지 수
// mutate(fn, ok): 폴더를 고치고 다시 그림, contra: 연애·모순 설정
export function romanceCards({ f, names, other, profile = null, otherProfile = null, shown = (n) => n, now = null, mutate = null, contra = null }) {
  const me = names.find((n) => romPair(f, n, other) || f?.emo?.[`${key(n)}>${key(other)}`]) ?? names[0];
  if (contra?.on === false) return [];
  const P = romPair(f, me, other), Pb = romPair(f, other, me), I = romPerson(f, me);
  const att = (a, b) => Math.round(f?.emo?.[`${key(a)}>${key(b)}`]?.tags?.attraction ?? 0);
  const x = att(me, other), y = att(other, me);
  const empty = [], cards = [];
  const card = (title, sub, kids, cls = "") => h("section", { class: ["rb-wk2-card", "rb-rc-card", cls] }, h("div", { class: "rb-wk2-ch" }, h("b", null, title)), sub ? h("p", { class: "rb-muted rb-pb-boxsub" }, sub) : null, kids);
  const del = (label, fn) => (mutate ? h("button", { type: "button", class: "rb-rc-x", title: `${label} 지우기`, "aria-label": `${label} 지우기`, onClick: () => mutate(fn, "지웠어요.") }) : null);
  const pairList = (k) => (fo) => { const q = romPair(fo, me, other); if (q?.[k]) return q; return null; };
  const rmFrom = (k, i) => (fo) => { const q = pairList(k)(fo); if (q) { q[k].splice(i, 1); if (k === "except") q.exceptN = Math.max(q.except.length, (q.exceptN ?? 1) - 1); } };

  // 1) 호감 사다리
  if (x || y) {
    const st = pairState(f, me, other, { now, axes: profile?.axes ?? null });
    const cells = h("div", { class: "rb-rc-cells" }, STAGE_KO.map((_, i) => h("i", { class: [i < x && "me", i < Math.min(x, y) && "both", i === x - 1 && "now"], title: `${i + 1} ${STAGE_KO[i]}` })));
    const mk = (cls, who, v) => (v ? h("span", { class: ["rb-rc-mk", cls], style: { left: `${(v - 0.5) * 10}%` } }, `${shown(who)} → ${shown(who === me ? other : me)} `, h("b", null, `${v} ${STAGE_KO[v - 1]}`)) : null);
    const guide = (() => {   // 이번 응답에 넣는 지침(이 쌍만). 확률 줄('하필 그때')은 그 턴에만 붙어서 여기선 뺀다
      try {
        const all = romanceLines(f, { relevant: new Set([key(me), key(other)]), contra: { ...(contra ?? {}), interrupt: { mode: "off" } }, messageCount: now, now });
        const i = all.findIndex((l) => l.startsWith(`- ${me} → ${other}:`)); if (i < 0) return [];
        const out = [all[i]]; for (let j = i + 1; j < all.length && all[j].startsWith("  "); j++) out.push(all[j].trim());
        return out;
      } catch { return []; }
    })();
    cards.push(card("💗 호감 사다리", "0~10 · 양쪽 값을 같이 봐요 · 단계를 건너뛰지 않아요", [
      h("div", { class: "rb-rc-states" }, STATE_ORDER.filter((k) => !k.startsWith("lovers") || st.key.startsWith("lovers")).map((k) => h("span", { class: ["rb-rc-badge", k === st.key && "on"] }, STATE_LABEL[k]))),
      h("div", { class: "rb-rc-lad" }, mk("top", me, x), cells, h("div", { class: "rb-rc-nums" }, STAGE_KO.map((s, i) => h("span", { class: i === x - 1 ? "cur" : "" }, String(i + 1), h("em", null, ` ${s}`)))), mk("bot", other, y)),
      h("p", { class: "rb-rc-hint" }, `온도차 ${Math.abs(x - y)}칸 · ${x > y ? `${shown(me)} 쪽이 더 앞서요` : x < y ? `${shown(other)} 쪽이 더 앞서요` : "같아요"}`),
      guide.length ? h("details", { class: "rb-rc-fold" }, h("summary", null, "이번 응답에 넣는 지침"), h("pre", null, guide.join("\n"))) : null]));
  } else empty.push("호감 사다리");

  // 2) 이 사람 앞에서의 성격
  const mods = towardMods(f, profile, me, other, now);
  if (mods.length) cards.push(card(`🪞 ${shown(other)} 앞에서의 성격`, "기본 수치 + 이 관계 보정 · 인물 자체 성격은 그대로예요",
    h("div", { class: "rb-rc-mods" }, mods.map((m) => { const lo = Math.min(m.from, m.to), hi = Math.max(m.from, m.to);
      return h("div", { class: "rb-rc-mod" }, h("span", null, axisLabel(m.key)), h("span", { class: "tr" }, h("s", { style: { left: `${lo}%`, width: `${hi - lo}%` } }), h("i", { class: "base", style: { left: `${m.from}%` } }), h("i", { class: "adj", style: { left: `${m.to}%` } })),
        h("em", null, `${m.from} → `, h("b", null, String(m.to)), h("span", null, m.why))); }))));

  // 3) 착각
  if (P?.guess) cards.push(card("🎭 착각", `${shown(me)}이(가) 믿는 것과 실제`, h("div", { class: "rb-rc-vs" },
    h("div", null, h("small", null, `${shown(me)}가 믿는 것 · ${shown(other)}는 나를`), h("b", null, P.guess.text), del("착각", (fo) => { const q = romPair(fo, me, other); if (q) q.guess = null; })),
    h("div", { class: "real" }, h("small", null, `실제 · ${shown(other)} → ${shown(me)}`), h("b", null, `${y} · ${STAGE_KO[y - 1] ?? "없음"}`)))));
  else empty.push("착각");

  // 4) 모순
  const C = I?.contra ?? {};
  if (C.look || C.want) {
    const cs = P?.cs?.s;
    const pair = (t, a, b, l1, l2) => h("div", { class: "rb-rc-pairbox" }, h("span", { class: "rb-rc-type" }, t), h("div", { class: "rb-rc-pair" }, h("div", null, h("small", null, l1), a), h("i", null, "↔"), h("div", null, h("small", null, l2), b)));
    cards.push(card("🧩 모순", Number.isInteger(cs) ? `겉과 속이 어긋나는 곳 · ${shown(other)}에 대해 지금 ${CSTAGES[cs]}` : "겉과 속이 어긋나는 곳", [
      C.look ? pair("겉 ↔ 속", C.look.surf, C.look.deep, "겉", "속") : null, C.look?.when ? h("p", { class: "rb-rc-hint" }, `드러나는 계기 · ${C.look.when}`) : null,
      C.want ? pair("신념 ↔ 욕망", C.want.surf, C.want.deep, "신념", "욕망") : null,
      Number.isInteger(cs) ? h("div", { class: "rb-rc-steps" }, CSTAGES.map((s, i) => h("span", { class: [i < cs && "done", i === cs && "cur"] }, s))) : null,
      Number.isInteger(cs) ? h("p", { class: "rb-rc-hint" }, "장면 방향 · ", h("b", null, CDIR_KO[cs]), P.cs.by ? ` · ${shown(P.cs.by)}이(가) 눈치챘어요` : "", cs === 4 && P.cs.end ? ` · ${P.cs.end === "accept" ? "받아들임" : "무너짐"}` : "") : null,
      mutate ? h("div", { class: "rb-wk2-acts" }, ...["look", "want"].filter((t) => C[t]).map((t) => h("button", { type: "button", class: "rb-btn sm", onClick: () => mutate((fo) => { const pp = romPerson(fo, me); if (pp?.contra) delete pp.contra[t]; }, "지웠어요.") }, `${t === "look" ? "겉 ↔ 속" : "신념 ↔ 욕망"} 지우기`))) : null]));
  } else empty.push("모순");

  // 5) 너한테만
  const n = exceptCount(f, me, other);
  if (n) cards.push(card(`✨ ‘${shown(other)}한테만’`, `자기 성향과 반대로 한 일 · ${n}번째${n >= 3 ? " · 본인도 의식하기 시작" : ""}`,
    h("ul", { class: "rb-rc-ul" }, (P.except ?? []).map((e, i) => h("li", null, h("span", { class: ["rb-rc-cnt", n - (P.except.length - 1 - i) >= 3 && "hot"] }, String(n - (P.except.length - 1 - i))), h("span", { class: "t" }, h("b", null, e.did), e.q ? h("q", null, e.q) : null, h("small", null, `평소: ${e.usual}`)), Number.isInteger(e.at) ? h("span", { class: "n" }, `#${e.at + 1}`) : null, del("이 기록", rmFrom("except", i)))).reverse())));
  else empty.push("너한테만");

  // 6) 상황과의 모순
  {
    const sc = (f?.scenes ?? []).filter((s) => !s.orphan).at(-1), who = (sc?.who ?? []).map(key), here = who.includes(key(me)) && who.includes(key(other));
    const pct = Math.round(interruptChance(f, me, other, { mode: contra?.interrupt?.mode ?? "auto", pct: contra?.interrupt?.pct }) * 100);
    const awk = P?.awk && sc?.id === P.awk.scene ? P.awk.why : "";
    const others = here ? (sc.who ?? []).filter((w) => key(w) !== key(me) && key(w) !== key(other)) : [];
    if (here && (pct || awk || others.length || P?.cs?.by)) cards.push(card("🌧️ 상황과의 모순", "장면 조건과 마음이 부딪히는 곳", [
      others.length ? h("p", { class: "rb-rc-hint" }, `👀 지금 장면에 ${others.map(shown).join(", ")} — 가까워지고 싶어도 참아야 해요`) : null,
      h("div", { class: "rb-rc-world" }, h("span", { class: "t" }, h("b", null, "‘하필 그때’"), h("small", null, pct ? "무르익었을 때 누가 들어오거나 전화가 오는 일 · 다시 요청해도 같은 결과" : "아직 무르익지 않았어요"), h("small", null, contra?.interrupt?.mode === "manual" ? "직접 정한 확률" : contra?.interrupt?.mode === "off" ? "꺼짐" : "자동 · 단계와 긴장으로 정해요")), h("span", { class: "rb-rc-pct" }, `${pct}%`, h("small", null, " 이번 장면"))),
      awk ? h("p", { class: "rb-rc-hint" }, `😳 다음 날 어색함 · ‘${awk}’ 뒤 첫 장면`) : null]));
  }

  // 7) 처음들
  if ((P?.firsts ?? []).length) cards.push(card("🌱 처음들", "인물이 기억해요 · 단계를 건너뛰지 않게 막아요",
    h("ol", { class: "rb-rc-tl" }, P.firsts.map((e, i) => h("li", null, e.what, Number.isInteger(e.at) ? h("small", null, `#${e.at + 1}`) : null, e.q ? h("small", null, `“${e.q}”`) : null, del("이 처음", rmFrom("firsts", i)))))));
  else empty.push("처음들");

  // 8) 하지 못한 말 · 기억해 둔 것 · 우리끼리 농담
  const jokes = [...(P?.jokes ?? []).map((j, i) => [j, "jokes", i, me, other]), ...(Pb?.jokes ?? []).map((j, i) => [j, "jokes", i, other, me])];
  if ((P?.unsaid ?? []).length || (P?.noted ?? []).length || jokes.length) cards.push(card("💬 하지 못한 말 · 기억해 둔 것", "", [
    (P?.unsaid ?? []).length ? h("ul", { class: "rb-rc-ul" }, P.unsaid.map((u, i) => h("li", null, h("span", { class: "t" }, h("q", null, u.text), h("small", null, "삼킨 말")), Number.isInteger(u.at) ? h("span", { class: "n" }, `#${u.at + 1}`) : null, del("이 말", rmFrom("unsaid", i))))) : null,
    (P?.noted ?? []).length ? h("div", { class: "rb-rc-tags" }, h("span", { class: "rb-rc-type" }, "기억해 둔 것"), P.noted.map((x2, i) => h("span", { class: "rb-rc-tag" }, x2.text, del("이 기억", rmFrom("noted", i))))) : null,
    jokes.length ? h("div", { class: "rb-rc-tags" }, h("span", { class: "rb-rc-type" }, "우리끼리 농담"), jokes.map(([j, k, i, a, b]) => h("span", { class: "rb-rc-tag" }, j.text, del("이 농담", (fo) => { const q = romPair(fo, a, b); q?.[k]?.splice(i, 1); })))) : null]));
  else empty.push("하지 못한 말·기억해 둔 것");

  // 9) 몸의 신호
  if ((I?.tells ?? []).length) cards.push(card("👂 몸의 신호", "새어 나옴 단계에서 장면에 써요", h("div", { class: "rb-rc-tags" }, I.tells.map((t, i) => h("span", { class: "rb-rc-tag" }, t.text, h("small", null, ` 관찰 ${t.n ?? 1}번`), del("이 신호", (fo) => { romPerson(fo, me)?.tells?.splice(i, 1); }))))));
  else empty.push("몸의 신호");

  if (empty.length) cards.push(h("p", { class: "rb-muted rb-rc-empty" }, `연애·모순 · 아직 없는 칸: ${empty.join(" · ")} — 대화에서 드러나면 채워져요.`));
  return cards;
}

export const ROMANCEUI_CSS = `
.rb-rc-card{min-width:0}
.rb-rc-states{display:flex;flex-wrap:wrap;gap:6px}
.rb-rc-badge{display:inline-flex;align-items:center;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:700;border:1px solid var(--rb-line2);color:var(--rb-mute)}
.rb-rc-badge.on{color:var(--rb-on-acc);background:var(--rb-acc-grad);border-color:transparent}
.rb-rc-lad{position:relative;margin:34px 0 34px}
.rb-rc-cells{display:grid;grid-template-columns:repeat(10,minmax(0,1fr));gap:4px}
.rb-rc-cells i{height:16px;border-radius:5px;background:var(--rb-line)}
.rb-rc-cells i.me{background:linear-gradient(90deg,#ff9ac9,#ff6b9d)}
.rb-rc-cells i.both{box-shadow:inset 0 -4px 0 #7fb8ff}
.rb-rc-cells i.now{outline:2px solid var(--rb-text);outline-offset:1px}
.rb-rc-nums{display:grid;grid-template-columns:repeat(10,minmax(0,1fr));gap:4px;margin-top:5px;font-size:10.5px;color:var(--rb-mute);text-align:center}
.rb-rc-nums span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rb-rc-nums em{font-style:normal}
.rb-rc-nums .cur{color:var(--rb-text);font-weight:700}
.rb-rc-mk{position:absolute;transform:translateX(-50%);font-size:11.5px;white-space:nowrap}
.rb-rc-mk.top{top:-26px}.rb-rc-mk.bot{bottom:-28px}
.rb-rc-hint{margin:6px 0 0;font-size:12.5px;color:var(--rb-sub);white-space:normal}
.rb-rc-fold summary{cursor:pointer;font-size:12.5px;color:var(--rb-sub);min-height:32px;display:flex;align-items:center}
.rb-rc-fold pre{margin:6px 0 0;padding:10px 12px;border-radius:10px;background:var(--rb-surf2,transparent);border:1px solid var(--rb-line);font:12px/1.6 ui-monospace,SFMono-Regular,Menlo,monospace;white-space:pre-wrap;color:var(--rb-sub);overflow-x:auto}
.rb-rc-mods{display:flex;flex-direction:column;gap:8px;margin-top:6px}
.rb-rc-mod{display:grid;grid-template-columns:78px minmax(0,1fr) 168px;gap:10px;align-items:center;font-size:12.5px}
.rb-rc-mod .tr{position:relative;height:6px;border-radius:4px;background:var(--rb-line)}
.rb-rc-mod .tr i{position:absolute;top:-3px;width:12px;height:12px;border-radius:50%;transform:translateX(-50%)}
.rb-rc-mod .tr i.base{background:var(--rb-line3)}
.rb-rc-mod .tr i.adj{background:var(--rb-acc);box-shadow:0 0 8px var(--rb-acc)}
.rb-rc-mod .tr s{position:absolute;top:0;height:6px;background:var(--rb-acc-soft);border-radius:4px}
.rb-rc-mod em{font-style:normal;font-size:11.5px;color:var(--rb-sub);line-height:1.35}
.rb-rc-mod em span{display:block;font-size:10.5px;color:var(--rb-mute)}
.rb-rc-vs{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px;margin-top:6px}
.rb-rc-vs>div{position:relative;padding:12px 14px;border-radius:10px;border:1px solid var(--rb-line);background:var(--rb-surf2,transparent)}
.rb-rc-vs small{display:block;font-size:10.5px;color:var(--rb-mute)}
.rb-rc-vs .real{border-color:color-mix(in srgb,#7fb8ff 50%,var(--rb-line))}
.rb-rc-pairbox{margin-top:8px}
.rb-rc-type{display:inline-block;font-size:10.5px;font-weight:700;padding:1px 8px;border-radius:999px;background:var(--rb-surf2,transparent);border:1px solid var(--rb-line);color:var(--rb-sub)}
.rb-rc-pair{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:8px;align-items:stretch;margin-top:6px}
.rb-rc-pair>div{padding:10px 12px;border-radius:10px;background:var(--rb-surf2,transparent);border:1px solid var(--rb-line);font-size:13px;min-width:0}
.rb-rc-pair small{display:block;font-size:10.5px;color:var(--rb-mute)}
.rb-rc-pair>i{align-self:center;font-style:normal;color:var(--rb-mute)}
.rb-rc-steps{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;margin:12px 0 4px}
.rb-rc-steps span{position:relative;text-align:center;font-size:11.5px;padding:18px 2px 0;color:var(--rb-mute)}
.rb-rc-steps span::before{content:"";position:absolute;top:4px;left:0;right:0;height:6px;border-radius:4px;background:var(--rb-line)}
.rb-rc-steps span.done::before{background:linear-gradient(90deg,#c7b2ff,#9a7cff)}
.rb-rc-steps span.cur{color:var(--rb-text);font-weight:800}
.rb-rc-steps span.cur::before{background:linear-gradient(90deg,#9a7cff,#ff8cc0)}
.rb-rc-ul{list-style:none;margin:6px 0 0;padding:0;display:flex;flex-direction:column}
.rb-rc-ul li{display:flex;align-items:flex-start;gap:10px;padding:9px 0;border-bottom:1px solid var(--rb-line);font-size:13px}
.rb-rc-ul li:last-child{border:0}
.rb-rc-ul .t{flex:1;min-width:0}
.rb-rc-ul q{color:var(--rb-sub);margin-left:4px}
.rb-rc-ul small{display:block;color:var(--rb-mute);font-size:11.5px;margin-top:2px}
.rb-rc-ul .n{flex:none;font-size:11px;color:var(--rb-mute)}
.rb-rc-cnt{flex:none;min-width:22px;height:22px;border-radius:11px;display:grid;place-items:center;font-size:11px;font-weight:800;background:var(--rb-surf2,transparent);border:1px solid var(--rb-line2)}
.rb-rc-cnt.hot{background:var(--rb-acc-grad);color:var(--rb-on-acc);border-color:transparent}
.rb-rc-tl{list-style:none;margin:8px 0 0;padding:0 0 0 14px;border-left:2px solid var(--rb-line2)}
.rb-rc-tl li{position:relative;padding:4px 0 9px 6px;font-size:13px}
.rb-rc-tl li::before{content:"";position:absolute;left:-21px;top:8px;width:10px;height:10px;border-radius:50%;background:var(--rb-acc)}
.rb-rc-tl small{color:var(--rb-mute);font-size:11px;margin-left:6px}
.rb-rc-tags{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:10px}
.rb-rc-tag{display:inline-flex;align-items:center;gap:4px;padding:5px 10px;border-radius:10px;font-size:12.5px;background:var(--rb-surf2,transparent);border:1px solid var(--rb-line)}
.rb-rc-tag small{color:var(--rb-mute);font-size:10.5px}
.rb-rc-world{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:8px;padding:12px 14px;border-radius:10px;border:1px dashed var(--rb-line2)}
.rb-rc-world .t{flex:1;min-width:200px;font-size:13px}
.rb-rc-world small{display:block;color:var(--rb-mute);font-size:11.5px}
.rb-rc-pct{font-size:22px;font-weight:800}
.rb-rc-pct small{font-size:11px;color:var(--rb-mute);font-weight:400}
.rb-rc-x{flex:none;border:0;background:none;color:var(--rb-mute);cursor:pointer;font-size:12px;padding:0 4px;min-width:24px;min-height:24px}
.rb-rc-x::before{content:"✕"}
@media (hover:hover){.rb-rc-x:hover{color:var(--rb-danger)}}
.rb-rc-vs .rb-rc-x{position:absolute;top:6px;right:6px}
.rb-rc-empty{font-size:12px;margin:0;white-space:normal}
@media (max-width:640px){.rb-rc-nums em{display:none}.rb-rc-vs,.rb-rc-pair{grid-template-columns:minmax(0,1fr)}.rb-rc-pair>i{display:none}.rb-rc-mod{grid-template-columns:70px minmax(0,1fr)}.rb-rc-mod em{grid-column:1/-1}}
`;
