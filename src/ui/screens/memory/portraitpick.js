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
  return modal(ctx.win, (done) => {
    const body = h("div", { class: "rb-pp-body" });
    const io = ctx.assets?.lazy?.(body) ?? null;
    const tile = (a) => {
      const img = h("img", { alt: "", loading: "lazy", decoding: "async", dataset: { path: a[1], ext: a[2] }, draggable: "false" });
      queueMicrotask(() => io?.observe(img));
      return h("button", { type: "button", class: ["rb-pp-tile", (current?.p ?? auto?.p) === a[1] && "on"], title: a[0], onClick: () => { io?.disconnect(); done({ p: a[1], n: a[0] }); } },
        img, h("small", null, a[0]));
    };
    const grid = (items) => h("div", { class: "rb-pp-grid" }, items.map(tile));
    for (const g of groups) {
      const open = mineGroup(g) || !anyMine;   // 이름이 안 맞으면(한글 위키 이름 · 영어 에셋 이름 등) 전부 펼쳐 둔다
      body.append(h("details", { class: "rb-pp-g", open },
        h("summary", null, h("b", null, g.label), h("small", null, ` ${g.items.length}`), mineGroup(g) ? h("em", null, "이 인물") : null),
        g.subs?.length ? g.subs.map((sg) => h("div", { class: "rb-pp-sub" }, h("small", { class: "rb-pp-sh" }, sg.label ?? sg.key ?? "기본"), grid(sg.items))) : grid(g.items)));
    }
    return h("div", { class: "rb-dialog rb-pp", role: "dialog", "aria-modal": "true", "aria-label": "초상 이미지 고르기", style: "width:min(760px,96vw);max-width:96vw;max-height:88vh;display:flex;flex-direction:column;gap:10px" },
      h("h3", { class: "rb-h3" }, `${names[0] ?? ""} 초상 고르기`),
      h("p", { class: "rb-muted", style: "margin:0" }, `봇 이미지를 캐릭터별·복장별로 묶었어요. 자동은 이 인물 에셋 중 ‘default’가 들어간 이름이 가장 짧은 것이에요${auto?.n ? ` (지금: ${auto.n})` : ""}.`),
      list.length ? h("div", { style: "overflow:auto;min-height:0;flex:1" }, body) : h("p", { class: "rb-muted" }, "이 봇에는 고를 이미지가 없어요."),
      h("div", { class: "rb-dialog-actions" }, btn("자동으로", { onClick: () => { io?.disconnect(); done("auto"); } }), btn("닫기", { kind: "primary", onClick: () => { io?.disconnect(); done(null); } })));
  });
}

export const PORTRAIT_CSS = `
.rb-pp-g{border:1px solid var(--rb-line2);border-radius:14px;padding:6px 10px;margin-bottom:8px;background:var(--rb-surf2)}
.rb-pp-g>summary{cursor:pointer;display:flex;align-items:center;gap:6px;padding:4px 0;list-style:none}.rb-pp-g>summary::-webkit-details-marker{display:none}
.rb-pp-g>summary em{font-style:normal;font-size:11px;font-weight:700;padding:1px 8px;border-radius:999px;background:var(--rb-acc-soft,rgba(150,120,255,.2));color:var(--rb-text)}
.rb-pp-sub{margin:6px 0}.rb-pp-sh{display:block;margin:2px 2px 4px;color:var(--rb-mute);font-weight:700}
.rb-pp-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px}
.rb-pp-tile{display:flex;flex-direction:column;gap:4px;padding:4px;border-radius:12px;border:2px solid transparent;background:var(--rb-surf);cursor:pointer;color:inherit;font:inherit;min-width:0}
.rb-pp-tile img{width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:9px;background:var(--rb-line)}
.rb-pp-tile small{font-size:11px;color:var(--rb-mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rb-pp-tile:hover{border-color:var(--rb-line3)}.rb-pp-tile.on{border-color:var(--rb-acc)}
.rb-pb-por{cursor:pointer;border:0;padding:0;font:inherit;color:inherit}
.rb-pb-por .src{position:absolute;left:8px;top:8px;z-index:1;font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:rgba(0,0,0,.45);color:#fff;max-width:calc(100% - 16px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rb-pb-por .chg{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);z-index:1;font-size:12px;font-weight:700;padding:4px 10px;border-radius:999px;background:rgba(0,0,0,.5);color:#fff;opacity:0;transition:opacity .2s}
.rb-pb-por:hover .chg,.rb-pb-por:focus-visible .chg{opacity:1}
`;
