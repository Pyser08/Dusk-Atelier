// 부품 보기용 예시 데이터 — engine/relmap.js buildRelMap()이 내는 것과 같은 모양({ nodes, edges }).
// 실제 화면에선 이 자리에 buildRelMap(folderAt(folder, at), { mode })를 넣는다.
const P = (id, name, o) => ({ id, name, g: "f", faction: "", status: "", aff: 50, imp: 50, thisTurn: false, records: 10, sum: "", rec: [], uLabel: "", uStrength: .5, uSpecial: false, uRecent: false, ...o });
const E = (a, b, w, s, label, o = {}) => ({ id: `${a}~${b}`, k: `${a}>${b}`, a, b, w, s, sp: 0, rc: 0, label, items: [], ...o });

function at(t) {   // t: 0(처음) · 1(중간) · 2(지금)
  const nodes = [
    P("shiroko", "시로코", { faction: "대책위원회", aff: [55, 70, 86][t], imp: 92, thisTurn: t === 2, records: 48, uLabel: "제자 · 친밀도 8 · 선생님이라고 부름", sum: "자전거 훈련 뒤 처음으로 고맙다고 말했다.", rec: [["#212", "선생님에게 자전거 뒤에 타라고 했다"], ["#205", "은행 강도 계획을 다시 꺼냈다"], ["#198", "몰래 도시락을 놓고 갔다"]] }),
    P("hoshino", "호시노", { faction: "대책위원회", aff: [60, 58, 64][t], imp: 80, records: 31, uLabel: "제자 · 친밀도 6", uSpecial: t >= 1, sum: "밤마다 혼자 순찰을 나간다는 걸 숨겼다.", rec: [["#209", "졸린 척하며 질문을 피했다"], ["#190", "옛 선배 이야기에 말이 없어졌다"]] }),
    P("serika", "세리카", { faction: "대책위원회", aff: [30, 45, 52][t], imp: 60, records: 19, uLabel: "제자 · 친밀도 4", sum: "아르바이트를 그만두려 한다.", rec: [["#200", "라멘 가게 일이 끝나고 투덜댔다"]] }),
    P("nonomi", "노노미", { faction: "대책위원회", aff: [72, 75, 78][t], imp: 55, records: 17, uLabel: "제자 · 친밀도 6", sum: "모두에게 선물을 돌렸다." }),
    P("ayane", "아야네", { faction: "대책위원회", aff: [48, 50, 57][t], imp: 40, records: 9, uLabel: "제자 · 친밀도 3" }),
    P("hina", "히나", { faction: "선도부", aff: [20, 35, 48][t], imp: 58, records: 14, uLabel: "친밀도 3", thisTurn: t === 2, sum: "선도부 일로 아비도스를 찾아왔다." }),
    P("iori", "이오리", { faction: "선도부", g: "f", aff: 28, imp: 35, records: 6, uLabel: "친밀도 2" }),
    P("kurokami", "검은 양복", { faction: "게마트리아", g: "m", aff: [15, 12, 8][t], imp: 66, records: 12, uLabel: "적대 · 친밀도 0", status: t === 2 ? "missing" : "", uSpecial: true, sum: "계약서를 내밀고 사라졌다." }),
    P("unknown", "가면 쓴 사람", { faction: "게마트리아", g: "", aff: 40, imp: 30, records: 3, uLabel: "친밀도 0", status: "unknown" }),
  ];
  const edges = [
    E("shiroko", "hoshino", .8, .9, "선후배"), E("shiroko", "serika", .4, .6, "동급생"), E("serika", "ayane", .6, .5, "단짝"),
    E("nonomi", "ayane", .5, .45, "친구"), E("hoshino", "nonomi", .3, .4, "같은 반"),
    E("hoshino", "kurokami", -.8, t ? .8 : .5, "계약", { rc: t === 2 ? 1 : 0 }), E("hina", "iori", .7, .7, "선도부"),
    E("hina", "hoshino", t ? .2 : -.3, .5, t ? "옛 인연" : "경계", { rc: t === 1 ? 1 : 0 }),
    ...(t === 2 ? [E("shiroko", "hina", -.4, .35, "신경 쓰임", { rc: 1 })] : []),
  ];
  return { nodes, edges, nowAt: [120, 180, 212][t] };
}
function romanceAt(t) {
  const m = at(t);
  const love = { shiroko: [30, 55, 78][t], hoshino: 25, serika: [10, 30, 46][t], nonomi: 35, ayane: 12, hina: [5, 20, 40][t], iori: 0, kurokami: 0, unknown: 0 };
  m.nodes.forEach((n) => { n.aff = love[n.id]; n.uLabel = n.id === "shiroko" && t === 2 ? "💗 애인 · 끌림 8" : `끌림 ${Math.round(n.aff / 10)}`; n.uLover = n.id === "shiroko" && t === 2; n.uSpecial = false; });
  m.edges = [
    { ...E("serika", "shiroko", .6, .6, "짝사랑"), sp: 1, unrequited: true },
    ...(t === 2 ? [{ ...E("hina", "shiroko", -.8, .6, "연적 · 선생님"), sp: 1, rival: true }] : []),
    { ...E("nonomi", "ayane", .5, .4, "서로 끌림") },
  ];
  return { ...m, romance: true };
}
export const DEMO_TURNS = [119, 179, 211];
export const DEMO_MAPS = { affinity: [0, 1, 2].map(at), romance: [0, 1, 2].map(romanceAt) };
