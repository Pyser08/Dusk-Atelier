/** @jsxRuntime automatic */
// 옛 안내 카드(간단 모드 안내·캐시 통계 동의·다음에 맛볼 기능)를 새 모양으로 다시 그린다(12-18 홈 4차).
// 글과 버튼은 옛 카드에서 그대로 읽고, 버튼을 누르면 옛 버튼을 누른다 → 저장·이동·받기가 옛 홈과 똑같다.
// 옛 카드가 글을 바꾸면(받는 중…·오류) 따라 바뀐다.
import { useEffect, useState } from "react";
import { Info, Sparkles } from "lucide-react";
import { Button, cn } from "../../../../ui-kit/index.js";

const read = (el) => {
  const btns = [...el.querySelectorAll("button")];
  const texts = [...el.querySelectorAll("b, span:not(:has(*)), small")].filter((n) => !n.closest("button")).map((n) => n.textContent.trim()).filter(Boolean);
  return {
    id: el.id, kind: el.dataset.discover ? "discover" : "note",
    kicker: el.dataset.discover ? "이런 기능도 있어요" : "",
    title: el.querySelector("b")?.textContent.trim() ?? "",
    text: texts.filter((s) => s !== el.querySelector("b")?.textContent.trim() && s !== "이런 기능도 있어요").join(" "),
    actions: btns.map((b, i) => ({ i, label: b.textContent.trim(), id: b.id || undefined, title: b.title || undefined,
      primary: b.classList.contains("primary") || /primary/.test(b.className), ghost: /ghost/.test(b.className) })),
  };
};

export function DomCard({ el }) {
  const [d, setD] = useState(() => read(el));
  useEffect(() => {
    const mo = new MutationObserver(() => setD(read(el)));
    mo.observe(el, { subtree: true, childList: true, characterData: true });
    return () => mo.disconnect();
  }, [el]);
  const press = async (a) => { el.querySelectorAll("button")[a.i]?.click(); };
  const disc = d.kind === "discover";
  return (
    <section id={d.id} role="note" aria-label={d.kicker || d.title} data-enter=""
      className={cn("dk-glass dk-depth dk-spot relative flex gap-3 overflow-hidden rounded-xl border p-4", disc ? "border-accent/30" : "border-line")}>
      <span className={cn("grid size-10 shrink-0 place-items-center rounded-lg ring-1 ring-inset ring-line [&_svg]:size-5", disc ? "bg-accent-soft text-accent" : "bg-raised text-sub")}>{disc ? <Sparkles /> : <Info />}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {d.kicker ? <small className="text-xs font-semibold text-accent">{d.kicker}</small> : null}
        <b className="text-[15px] font-bold">{d.title}</b>
        <p className="text-xs leading-5 text-sub">{d.text}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {d.actions.map((a) => <Button key={a.i} id={a.id} title={a.title} size="sm" variant={a.primary || (a.i === 0 && !disc) ? "tinted" : a.ghost ? "ghost" : "secondary"} onClick={() => press(a)}>{a.label}</Button>)}
        </div>
      </div>
    </section>
  );
}
