// 12-23 신고 #327·#328: 화면 훅(메시지를 그릴 때마다 도는 처리)이 저장소·봇 읽기를 끝까지 기다려, 읽기 하나가 늦으면 보이는 답이 모두 몇 초씩 비어 있었다.
//  → 훅은 LATE_MS만큼만 기다린다. 그 안에 끝나면 예전과 같다. 늦으면 글을 먼저 돌려주고 끝에 빈 자리를 남겼다가, 다 읽은 뒤 그 자리에만 상자를 채운다.
// 늦은 뒤에도 안쪽 일은 끝까지 돈다. 그래서 화면에 붙었다고 믿고 하는 일(이름 링크 찾기·주사위 가져가기)은 ctx.late를 보고 하지 않는다.
// ctx: { late: 글을 이미 보냈나, html: [이 답에 붙일 상자들(붙이는 순서대로)], after: [나중에 채운 뒤 할 일] } — 상자를 만드는 쪽은 바로 붙이든 늦든 ctx.html에도 넣는다.
// doc(): 리스 화면에 닿는 길 { denied(): 권한이 없다고 정해졌나, wait(ms): 화면 문서|null } — 여기서 권한을 묻지 않는다(묻는 것은 원래 쓰는 기능이 한다).
export const LATE_MS = 300, NO_DOC_MS = 3000;   // 화면 권한이 없으면 나중에 채울 수 없다 → 3초까지는 기다린다(상자가 안 빠지게)
const RETRY = [0, 300, 900, 2000, 4000, 8000];   // 리스가 답을 그려 화면에 놓을 때까지
let seq = 0;
const sleep = (ms) => new Promise((r) => { const t = setTimeout(r, ms); t?.unref?.(); });
export const lateClass = (id) => `dusk-late-${id}`;
export const lateHtml = (id) => `\n\n<div class="${lateClass(id)}" x-dusk="late"></div>`;
export const pushBox = (ctx, html) => { if (html && ctx?.html) ctx.html.push(html); return html; };

export function createLateBox({ doc = null, waitMs = LATE_MS, noDocMs = NO_DOC_MS, retry = RETRY, log = () => {}, perf = null } = {}) {
  const canLate = () => { try { const d = doc?.(); return !!d && !d.denied?.(); } catch { return false; } };
  async function fill(id, ctx) {
    const d = await doc?.()?.wait?.(5000); if (!d) return false;
    const c = lateClass(id), html = ctx.html.join("").trim();
    for (const ms of retry) {
      if (ms) await sleep(ms);
      const el = await d.querySelector(`.${c}, .x-risu-${c}`);
      if (el) { await el.setInnerHTML(html); for (const f of ctx.after) { try { f(); } catch { /* 상자는 이미 붙었다 */ } } return true; }
    }
    return false;   // 그 사이 다른 채팅으로 옮겼거나 다시 그려졌다(다시 그릴 때는 읽어 둔 값으로 바로 붙는다)
  }
  // work(ctx) → 상자까지 붙인 글. place(text, html) → 빈 자리를 놓을 곳(봇 패널 밖)
  async function run(text, work, place = (t, h) => t + h) {
    const ctx = { late: false, html: [], after: [] }, LATE = {};
    const job = Promise.resolve().then(() => work(ctx)).catch((e) => { log("화면 상자 만들기 실패", e?.message ?? e); return text; });
    if (typeof text !== "string" || !text) return job;
    const until = (ms) => { let t; return Promise.race([job, new Promise((ok) => { t = setTimeout(() => ok(LATE), ms); })]).finally(() => clearTimeout(t)); };
    let r = await until(waitMs); if (r !== LATE) return r;
    if (!canLate()) { r = await until(noDocMs - waitMs); if (r !== LATE) return r; }
    ctx.late = true; try { perf?.add?.("display:글 먼저 보임", waitMs); } catch { /* 재기만 */ }
    const id = Date.now().toString(36) + (seq++).toString(36);
    job.then(() => (ctx.html.length ? fill(id, ctx) : false)).catch((e) => log("늦은 상자 채우기 실패", e?.message ?? e));
    try { return await place(text, lateHtml(id)); } catch { return text + lateHtml(id); }
  }
  return { run };
}
