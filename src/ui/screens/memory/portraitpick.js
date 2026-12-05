// 2.4.0 인물 위키 초상 고르기: 이 봇의 이미지를 에셋 관리 '목록 보기'와 같은 방식(캐릭터별 → 복장별)으로 묶어 보여 준다.
// 그 인물 묶음을 맨 위에 펼쳐 두고, 나머지는 접어 둔다. 반환: {p, n} 고름 · "auto" 자동으로 되돌림 · null 취소
import { h } from "../../dom.js";
import { btn, modal } from "../../kit.js";
import { charAssetList, autoPortrait } from "../../../data/charimg.js";
import { isImageExt } from "../../assets.js";

const nk = (v) => String(v ?? "").normalize("NFKC").toLowerCase().replace(/\s+/g, "");

export async function openPortraitPicker(ctx, character, names, current = null) {
  const { groupAssetsByChar } = await import("../assetmgr.js");   // 에셋 관리 화면 모듈은 고르기 창을 열 때만(무거움)
  const list = charAssetList(character).filter((a) => isImageExt(a[2]) && !/gif|svg/i.test(a[2]));
  const keys = names.map(nk).filter(Boolean);
  const mineGroup = (g) => keys.some((k) => nk(g.label).includes(k) || k.includes(nk(g.label)));
  const groups = groupAssetsByChar(list).sort((a, b) => (mineGroup(b) ? 1 : 0) - (mineGroup(a) ? 1 : 0));
  const auto = autoPortrait(character, names), anyMine = groups.some(mineGroup);
  // 신고 #97: 예전엔 스크롤되지 않는 안쪽 상자(body)를 '보이는 영역' 기준으로 넘겨, 펼친 묶음의 이미지가 처음부터 전부 보이는 것으로 판정돼 한꺼번에 읽혔다
  // (이름이 안 맞으면 묶음을 전부 펼쳐 봇 이미지 전체 — 1,000장 넘는 봇은 휴대폰 탭이 죽음). → 실제로 스크롤되는 상자를 기준으로, 처음엔 한 묶음만 펼친다.
  // 어떤 방법으로 닫든(바깥 누르기·뒤로·Esc) 불러오기를 멈추고, 이 창에서 만든 썸네일은 풀어 준다(고른 것·지금 초상은 남김).
  let io = null; const made = new Set();
  const res = await modal(ctx.win, (done) => {
    const body = h("div", { class: "rb-pp-body" });
    const scroller = list.length ? h("div", { class: "rb-pp-scroll", style: "overflow:auto;min-height:0;flex:1" }, body) : null;
    io = scroller ? ctx.assets?.lazy?.(scroller) ?? null : null;
    const tile = (a) => {
      const img = h("img", { alt: "", loading: "lazy", decoding: "async", dataset: { path: a[1], ext: a[2] }, draggable: "false" });
      made.add(a[1]); queueMicrotask(() => io?.observe(img));
      return h("button", { type: "button", class: ["rb-pp-tile", (current?.p ?? auto?.p) === a[1] && "on"], title: a[0], onClick: () => { io?.disconnect(); done({ p: a[1], n: a[0] }); } },
        h("span", { class: "ph" }, img), h("small", null, a[0]));   // 신고 #97: 휴대폰에서 이미지가 길쭉하게 늘어나던 것 — 3:4 틀 안에 고정
    };
    const grid = (items) => h("div", { class: "rb-pp-grid" }, items.map(tile));
    let first = true;
    for (const g of groups) {
      const open = mineGroup(g) || (!anyMine && first);   // 이름이 안 맞으면(한글 위키 이름 · 영어 에셋 이름 등) 첫 묶음만 펼친다(예전엔 전부 → 이미지 전체를 읽음)
      first = false;
      body.append(h("details", { class: "rb-pp-g", open },
        h("summary", null, h("b", null, g.label), h("small", null, ` ${g.items.length}`), mineGroup(g) ? h("em", null, "이 인물") : null),
        g.subs?.length ? g.subs.map((sg) => h("div", { class: "rb-pp-sub" }, h("small", { class: "rb-pp-sh" }, sg.label ?? sg.key ?? "기본"), grid(sg.items))) : grid(g.items)));
    }
    return h("div", { class: "rb-dialog rb-pp", role: "dialog", "aria-modal": "true", "aria-label": "초상 이미지 고르기", style: "width:min(760px,96vw);max-width:96vw;max-height:88vh;display:flex;flex-direction:column;gap:10px" },
      h("h3", { class: "rb-h3" }, `${names[0] ?? ""} 초상 고르기`),
      h("p", { class: "rb-muted", style: "margin:0" }, `봇 이미지를 캐릭터별·복장별로 묶었어요. 자동은 이 인물 에셋 중 ‘default’가 들어간 이름이 가장 짧은 것이에요${auto?.n ? ` (지금: ${auto.n})` : ""}.`),
      scroller ?? h("p", { class: "rb-muted" }, "이 봇에는 고를 이미지가 없어요."),
      h("div", { class: "rb-dialog-actions" }, btn("자동으로", { onClick: () => { io?.disconnect(); done("auto"); } }), btn("닫기", { kind: "primary", onClick: () => { io?.disconnect(); done(null); } })));
  });
  io?.disconnect();
  const keep = new Set([res?.p, current?.p, auto?.p].filter(Boolean));
  for (const p of made) if (!keep.has(p)) { try { ctx.assets?.forget?.(p); } catch { /* 정리만 */ } }
  return res;
}

export const PORTRAIT_CSS = `
.rb-pp-g{border:1px solid var(--rb-line2);border-radius:14px;padding:6px 10px;margin-bottom:8px;background:var(--rb-surf2)}
.rb-pp-g>summary{cursor:pointer;display:flex;align-items:center;gap:6px;padding:4px 0;list-style:none}.rb-pp-g>summary::-webkit-details-marker{display:none}
.rb-pp-g>summary em{font-style:normal;font-size:11px;font-weight:700;padding:1px 8px;border-radius:999px;background:var(--rb-acc-soft,rgba(150,120,255,.2));color:var(--rb-text)}
.rb-pp-sub{margin:6px 0}.rb-pp-sh{display:block;margin:2px 2px 4px;color:var(--rb-mute);font-weight:700}
.rb-pp-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px}
.rb-pp-tile{display:flex;flex-direction:column;gap:4px;padding:4px;border-radius:12px;border:2px solid transparent;background:var(--rb-surf);cursor:pointer;color:inherit;font:inherit;min-width:0}
.rb-pp-tile .ph{position:relative;display:block;width:100%;padding-top:133%;border-radius:9px;overflow:hidden;background:var(--rb-line)}
.rb-pp-tile img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.rb-pp-tile small{font-size:11px;color:var(--rb-mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rb-pp-tile:hover{border-color:var(--rb-line3)}.rb-pp-tile.on{border-color:var(--rb-acc)}
.rb-pb-por{cursor:pointer;border:0;padding:0;font:inherit;color:inherit}
.rb-pb-por .src{position:absolute;left:8px;top:8px;z-index:1;font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:rgba(0,0,0,.45);color:#fff;max-width:calc(100% - 16px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rb-pb-por .chg{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);z-index:1;font-size:12px;font-weight:700;padding:4px 10px;border-radius:999px;background:rgba(0,0,0,.5);color:#fff;opacity:0;transition:opacity .2s}
.rb-pb-por:hover .chg,.rb-pb-por:focus-visible .chg{opacity:1}
`;
