// 그룹 개요(기억·관리·작업실, 1.8.3 목업 1): 한 줄 안내 → (기억) 상태 카드 → 목록형 행(이름·한 줄 요약·개수).
// 작업실은 자주 쓰는 둘(프로바이더·AI로 봇 만들기)만 큰 카드, 나머지는 '더 보기' 목록. 위 칩 줄은 숨긴다(app.js rb-on-hub).
import { h, replace } from '../dom.js';
import { icon } from '../icons.js';
import { statusCard } from '../kit.js';
import { TABS, SECTION_NAMES, tabHidden } from '../tabs.js';
import { usageOf, recentOf } from '../../engine/memoryusage.js';
import { dbRead } from '../../data/dbcache.js';
import { ago, drawWork, readStatus, togglePin, workOrder } from './workhome.js';
import { mountWorkHub } from '../../ui2/screens/work/index.jsx';
import { mountMemHub } from '../../ui2/screens/memhub/index.jsx';
import { mountManHub } from '../../ui2/screens/manage/index.jsx';
import { promptDialog } from '../kit.js';
import { createBotAndEdit } from './newbot.js';

// 목록 줄의 한 줄 요약 (개수는 읽을 수 있을 때만 붙인다)
var LINE = {
  memory: "인물별 기억을 보고 고쳐요", relmap: "인물 관계를 한눈에 봐요", cocoa: "AI에게 줄 추가 지침", cards: "기억을 카드로 묶어 봐요",
  characters: "폴더로 정리하고 에셋·로어북 다듬기", modules: "켜고 끄고 순서 정하기", plugins: "모아 보고 업데이트 확인",
  look: "색·글꼴·메뉴 위치", provider: "키·모델·용도별 설정, 리스 모델 목록에 추가", aibot: "말로 요청해 만들기", personabuilder: "내 페르소나를 AI와 함께", tools: "로어북·에셋 태그 고치기 등", settings: "화면 모드·저장·백업"
};
var BIG = { work: ["provider", "aibot"] };

async function readCounts(ctx, section) {
  const out = {};
  const safe = async (k, f) => { try { const v = await Promise.race([f(), new Promise((r) => setTimeout(() => r(null), 1500))]); if (v !== null && v !== undefined) out[k] = v; } catch { /* 개수 없이 그린다 */ } };
  if (section === "memory" && ctx.memory?.switches) {
    await safe("_mem", async () => {
      const cur = await ctx.memory.switches.currentChat();
      if (!cur) return { cur: null };
      const [sw, folder] = await Promise.all([ctx.memory.switches.state(cur.chaId), ctx.memory.store.getFolder(cur.chaId, cur.chatId).catch(() => null)]);
      const people = Object.values(folder?.people ?? {});
      return { cur, on: !!sw?.memory?.on, total: usageOf(folder).total, people: people.length, recent: recentOf(folder, 4), name: [cur.botName || '이름 없는 봇', cur.chatName ? ` · ${cur.chatName}` : ''].join('') };
    });
    if (out._mem?.cur) { out.memory = `저장 ${out._mem.total}건`; out.relmap = `인물 ${out._mem.people}명`; }
  }
  if (section === "manage") {
    await safe("_db", () => dbRead(ctx.api, ["characters", "modules", "plugins"], { characters: ["name", "creator", "trashTime"], modules: ["name", "description"], plugins: ["name", "displayName", "version"] }));
    const db = out._db;
    delete out._db;
    if (Array.isArray(db?.characters)) out.characters = db.characters.length;
    if (Array.isArray(db?.modules)) out.modules = db.modules.length;
    if (Array.isArray(db?.plugins)) out.plugins = db.plugins.length;
    out._names = {
      characters: (db?.characters ?? []).filter((c) => c && !c.trashTime).map((c) => ({ n: c.name ?? "", d: c.creator ? `제작자 ${c.creator}` : "" })),
      modules: (db?.modules ?? []).map((m) => ({ n: m?.name ?? "", d: (m?.description ?? "").slice(0, 60) })),
      plugins: (db?.plugins ?? []).map((p) => ({ n: p?.displayName || p?.name || "", d: p?.version ? `v${p.version}` : "" }))
    };
    if (ctx.protlink?.on?.()) await safe("_pl", async () => (await ctx.protlink.list()).items);
    if (Array.isArray(out._pl)) { out.protlink = out._pl.length; out._plNew = out._pl.filter((x) => x.update).length; }
  }
  return out;
}

export async function renderSectionHome(ctx) {
  const section = TABS.find((t) => t.id === ctx.state.tab)?.section;
  const tabs = TABS.filter((t) => t.section === section && !t.id.endsWith('-home') && !tabHidden(t, ctx.prefs.ui) && (!t.dev || ctx.prefs.ui?.devMode));
  // 12-21 기억 개요 새 UI 시안: 미리보기에서만(globalThis.__duskMemHubDraft). 사용자 OK가 나면 새 코어에서 늘 쓰게 바꾼다
  if (section === 'memory' && globalThis.__duskMemHubDraft !== false) return renderMemHub(ctx, tabs);
  if (section === 'manage' && !globalThis.__duskOldUI) return renderManHub(ctx, tabs);   // 12-21 관리 개요 새 UI(사용자 승인). 미리보기 '원래' 단추만 옛 화면   // 12-21 4안 승인: 새 기억 개요가 기본(미리보기 ?old만 원래 화면)
  if (section === 'work' && !globalThis.__duskOldUI) return renderWorkHub(ctx, tabs);   // 2.5.7 작업실 개요 새 UI(사용자 12-22). 미리보기 '원래' 단추만 옛 화면
  const listHost = h('div', { class: 'rb-hub-body' });
  const host = h('div', { class: 'rb-section rb-scroll rb-hub', 'data-section': section ?? '' },
    h('div', { class: 'rb-section-head' },
      // 안내 한 줄은 위쪽 도움말 줄(? 버튼 옆)에 이미 있으므로 여기서는 제목만
      h('h1', { class: 'rb-h2' }, SECTION_NAMES[section] ?? '기능')
    ),
    listHost
  );
  replace(ctx.main, host);
  const token = ctx.state.tab;
  const draw = (counts) => {
    if (section === 'memory') return drawMemory(ctx, listHost, tabs, counts);
    if (section === 'work') return drawWork(ctx, listHost, tabs);
    if (section === 'manage') return drawManage(ctx, listHost, tabs, counts);
    const row = (t) => h('button', { type: 'button', class: 'rb-hubrow', onClick: () => ctx.go(t.id), 'aria-label': t.label, dataset: { tab: t.id } },
      h('span', { class: 'ico' }, icon(t.icon, 20)),
      h('span', { class: 't' }, h('b', null, t.label), h('small', null, [LINE[t.id] ?? t.card ?? '', counts[t.id] !== undefined ? ` · ${counts[t.id]}${typeof counts[t.id] === 'number' ? '개' : ''}` : ''].join(''))),
      h('span', { class: 'go', 'aria-hidden': 'true' }, icon('chevron', 16)));
    const big = (t) => h('button', { type: 'button', class: 'rb-htile rb-section-tile rb-hubbig', onClick: () => ctx.go(t.id), 'aria-label': t.label, dataset: { tab: t.id } },
      h('span', { class: 'ico' }, icon(t.icon, 22)), h('span', { class: 't' }, h('b', null, t.label), h('small', null, LINE[t.id] ?? t.card ?? '')));
    const bigIds = section === 'work' ? (ctx.prefs.ui?.experimental ? ['provider', 'aibot'] : ['look', 'aibot']) : (BIG[section] ?? []);
    const memCard = section === 'memory' && counts._mem ? h('section', { class: 'rb-card bordered rb-hubstat' },
      counts._mem.cur ? statusCard(counts._mem.on ? 'on' : 'off', `이 채팅 · 기억 ${counts._mem.total}건`) : statusCard('off', '채팅을 열면 기억 상태가 보여요.')) : null;
    replace(listHost,
      memCard,
      bigIds.length ? h('div', { class: 'rb-hub-big' }, tabs.filter((t) => bigIds.includes(t.id)).map(big)) : null,
      h('section', { class: 'rb-hub-list' }, h('h2', null, bigIds.length ? '더 보기' : '기능'), h('div', { class: 'rb-card bordered' }, tabs.filter((t) => !bigIds.includes(t.id)).map(row))));
  };
  draw({});
  const counts = await readCounts(ctx, section);
  if (ctx.state.tab === token && host.isConnected) draw(counts);
}

function renderWorkHub(ctx, tabs) {
  const host = document.createElement('div');
  ctx.main.replaceChildren(host);
  let st = {}, ui = null;
  const list = workOrder(tabs).map((t) => ({ id: t.id, label: t.label, desc: t.card }));
  const acts = [
    { id: 'history', label: '되돌리기', sub: '실수로 바꾼 봇·모듈을 전으로', run: () => ctx.go('settings', 'history') },
    { id: 'presets', label: '프리셋', sub: '모듈 조합을 저장해 두고 꺼내 써요', run: () => ctx.go('tools', 'presets') },
    { id: 'lorelog', label: '로어북 로그', sub: '답에 어떤 로어북이 들어갔는지 봐요', run: () => ctx.go('tools', 'lorelog') },
    { id: 'sizemeter', label: '용량 측정', sub: '느려지는 원인을 찾아요', run: () => ctx.go('tools', 'sizemeter') }];
  const data = () => ({ tabs: list, st, acts, pins: ctx.prefs.ui?.workPins ?? [], recent: (ctx.prefs.ui?.recentTabs ?? []).filter((r) => list.some((t) => t.id === r?.id)).slice(0, 4).map((r) => ({ id: r.id, ago: ago(r.t) })),
    go: (id) => ctx.go(id),
    togglePin: (id) => { const next = togglePin(ctx.prefs.ui?.workPins, id); if (ctx.prefs.ui) ctx.prefs.ui.workPins = next; ctx.prefs.saveUi?.({ workPins: next })?.catch?.(() => {}); ui.update(data()); } });
  ui = mountWorkHub(ctx, host, data());
  readStatus(ctx).then((s) => { st = s; if (host.isConnected) ui.update(data()); }).catch(() => {});
}

async function renderManHub(ctx, tabs) {
  const host = document.createElement('div');
  ctx.main.replaceChildren(host);
  const st = (ctx.state.manHub ??= { q: "" });
  const go = (id) => ctx.go(id);
  const open = (tab, q) => { ctx.state.searchNext = q; ctx.go(tab); };
  const has = (id) => tabs.some((t) => t.id === id);
  const acts = [
    has('characters') && ctx.ext?.get?.('svc', 'aibuild') ? { id: 'aibot', label: 'AI로 봇 만들기', sub: '말로 설명하면 봇을 만들어요', main: true, run: () => createBotAndEdit(ctx, { tab: 'ai' }) } : null,
    has('characters') ? { id: 'newbot', label: '새 봇', sub: '빈 봇에서 직접 시작해요', run: async () => { const name = await promptDialog(ctx.win, { title: '새 봇', label: '봇 이름', value: '새 봇' }); if (name?.trim()) createBotAndEdit(ctx, { name }); } } : null,
    { id: 'import', label: '파일 가져오기', sub: '봇·모듈 파일을 넣어요', run: () => ctx.legacy?.open?.() },
    has('plugins') ? { id: 'plugupd', label: '플러그인 업데이트 확인', sub: '새 버전을 찾아봐요', run: () => { ctx.state.pluginCheckNext = true; ctx.state.pluginView = 'list'; ctx.go('plugins'); } } : null
  ].filter(Boolean);
  const upd = () => Object.values(ctx.state.pluginUpd ?? {}).filter((u) => u?.hasUpdate).length;
  const base = { tabs: tabs.map((t) => ({ id: t.id, label: t.label, desc: t.card })), counts: null, names: null, go, open, acts, q: st.q, setQ: (v) => { st.q = v; }, plugNew: upd() };
  const ui = mountManHub(ctx, host, base);
  const token = ctx.state.tab;
  const c = await readCounts(ctx, 'manage');
  if (ctx.state.tab !== token || !host.isConnected) return;
  const { _names, _plNew, _pl, ...counts } = c;
  ui.update({ ...base, counts, names: _names ?? { characters: [], modules: [], plugins: [] }, plNew: _plNew ?? 0, plugNew: upd() });
}

async function renderMemHub(ctx, tabs) {
  const host = document.createElement('div');
  ctx.main.replaceChildren(host);
  const goAnalyze = () => { ctx.go('memory'); setTimeout(() => ctx.win?.querySelector?.('#rb-mem-analyze')?.scrollIntoView?.({ block: 'center' }), 600); };
  const hhmm = (ms) => { const d = new Date(ms); return Number.isFinite(d.getTime()) ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : ''; };
  const base = { m: null, tabs: tabs.map((t) => ({ id: t.id, label: t.label, desc: t.card })), counts: {}, go: (id) => ctx.go(id), analyze: goAnalyze,
    otherChats: () => { if (ctx.state.mem) ctx.state.mem.page = 'bots'; ctx.go('memory'); }, hhmm };
  const ui = mountMemHub(ctx, host, base);
  const token = ctx.state.tab;
  const counts = await readCounts(ctx, 'memory');
  if (ctx.state.tab === token && host.isConnected) ui.update({ ...base, m: counts._mem ?? { cur: null }, counts: { memory: counts.memory, relmap: counts.relmap } });
}

// 2.2.0 기억 개요(6번 안): 상태 줄 → 기능 타일 2×2 → 최근 기록. 타일은 .rb-hubrow를 유지(바로가기·시험 호환).
var MDESC = { memory: "응답마다 인물별 기억을 쌓고 필요할 때 꺼내요.", relmap: "인물 사이 거리·관계를 한눈에 봐요.", cocoa: "정리 노트·기록하기에 붙는 스킬.", cards: "기억을 카드로 만들어 새 봇으로 이어 가요." };
function drawMemory(ctx, listHost, tabs, counts) {
  const m = counts._mem;
  const goAnalyze = () => { ctx.go('memory'); setTimeout(() => ctx.win?.querySelector?.('#rb-mem-analyze')?.scrollIntoView?.({ block: 'center' }), 600); };
  const stat = h('section', { class: ['rb-mhub-stat', 'rb-hubstat', !(m?.cur && m.on) && 'off'] },
    h('span', { class: 'dot', 'aria-hidden': 'true' }),
    m?.cur ? h('span', { class: 'who' }, m.name || '지금 채팅') : null,
    h('span', { class: 'line' }, !m ? '기억 상태를 읽는 중이에요.' : !m.cur ? '채팅을 열면 기억 상태가 보여요.' : `장기 기억 ${m.on ? '사용 중' : '꺼짐'} · 기억 ${m.total}건`),
    m?.cur ? h('button', { type: 'button', class: 'rb-mhub-go', onClick: goAnalyze }, '지난 대화 분석')
      : m ? h('button', { type: 'button', class: 'rb-mhub-go', onClick: () => { if (ctx.state.mem) ctx.state.mem.page = 'bots'; ctx.go('memory'); } }, '다른 채팅 보기') : null);
  const tile = (t) => h('button', { type: 'button', class: ['rb-hubrow', 'rb-mtile', `k-${t.id}`], onClick: () => ctx.go(t.id), 'aria-label': t.label, dataset: { tab: t.id } },
    h('span', { class: 'ico' }, icon(t.icon, 20)),
    h('span', { class: 't' }, h('b', null, t.label), counts[t.id] !== undefined ? h('span', { class: 'chip' }, String(counts[t.id])) : null, h('small', null, MDESC[t.id] ?? LINE[t.id] ?? t.card ?? '')),
    h('span', { class: 'go', 'aria-hidden': 'true' }, icon('chevron', 16)));
  // 최근 기록은 늘 자리를 둔다(채팅이 없거나 아직 없으면 안내 한 줄)
  const rec = h('section', { class: 'rb-mhub-rec' },
    h('div', { class: 'head' }, h('b', null, '최근 기록'), m?.recent?.length ? h('button', { type: 'button', class: 'rb-textlink', onClick: () => ctx.go('memory') }, '전체 보기') : null),
    m?.recent?.length ? h('ul', null, m.recent.map((r) => h('li', null, h('span', { class: 'who' }, r.who), h('span', { class: 't' }, r.act ?? ''))))
      : h('p', { class: 'rb-mhub-empty' }, !m ? '불러오는 중이에요.' : m.cur ? '아직 쌓인 기록이 없어요. 기억을 켜고 대화하면 여기에 모여요.' : '채팅을 열면 그 채팅의 최근 기록이 보여요.'));
  listHost.closest?.('.rb-hub')?.classList.add('rb-mhub');
  replace(listHost, stat, h('div', { class: 'rb-mhub-tiles' }, tabs.map(tile)), rec);
}

// 2.2.0 관리 개요(4번: 통합 검색 + 숫자 타일): 위 검색창은 캐릭터·모듈·플러그인 이름을 함께 찾고, 결과를 누르면 그 탭에서 검색한 채로 열어요.
// 타일은 .rb-hubrow를 유지(바로가기·시험 호환). 검색창은 다시 그리지 않아 한글 조합이 끊기지 않는다.
var MANDESC = { characters: "폴더로 정리하고 에셋·로어북 다듬기", modules: "켜고 끄고 순서 정하기", plugins: "모아 보고 업데이트 확인", protlink: "Proton Drive 링크로 새 파일 받기" };
var MANUNIT = { characters: "명", modules: "개", plugins: "개", protlink: "개" };
function drawManage(ctx, listHost, tabs, counts) {
  listHost.closest?.('.rb-hub')?.classList.add('rb-manhub');
  const st = (ctx.state.manHub ??= { q: "" });
  const old = listHost.querySelector('#rb-man-search');
  const res = old ? listHost.querySelector('#rb-man-results') : h('div', { class: 'rb-manres', id: 'rb-man-results', role: 'list' });
  const input = old ?? h('input', { class: 'rb-input rb-mansearch', id: 'rb-man-search', type: 'search', placeholder: '캐릭터·모듈·플러그인 한 번에 찾기', value: st.q, 'aria-label': '관리 통합 검색', autocomplete: 'off' });
  const open = (tab, q) => { ctx.state.searchNext = q; ctx.go(tab); };
  const paint = () => {
    const q = st.q.trim().toLowerCase();
    if (!q) return replace(res);
    const names = counts._names;
    if (!names) return replace(res, h('p', { class: 'rb-muted' }, '목록을 읽는 중이에요.'));
    const hits = [];
    for (const k of ['characters', 'modules', 'plugins']) for (const x of names[k] ?? []) if (`${x.n} ${x.d}`.toLowerCase().includes(q)) hits.push([k, x]);
    replace(res, hits.length ? hits.slice(0, 30).map(([k, x]) => h('button', { type: 'button', class: ['rb-manhit', `k-${k}`], role: 'listitem', onClick: () => open(k, x.n) },
      h('span', { class: 'ico', 'aria-hidden': 'true' }, icon(TABS.find((t) => t.id === k)?.icon ?? 'box', 16)),
      h('span', { class: 't' }, h('b', null, x.n || '(이름 없음)'), x.d ? h('small', null, x.d) : null),
      h('span', { class: 'kind' }, TABS.find((t) => t.id === k)?.label ?? k)))
      : h('p', { class: 'rb-muted', style: 'margin:4px 2px' }, '찾는 항목이 없어요.'));
  };
  input.oninput = (e) => { st.q = input.value; if (!e.isComposing) paint(); };
  input.oncompositionend = () => { st.q = input.value; paint(); };
  input.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) res.querySelector('button')?.click(); };
  const tile = (t) => {
    const n = counts[t.id];
    const warn = t.id === 'protlink' && counts._plNew ? `새 파일 ${counts._plNew}` : null;
    return h('button', { type: 'button', class: ['rb-hubrow', 'rb-mantile', `k-${t.id}`], onClick: () => ctx.go(t.id), 'aria-label': t.label, dataset: { tab: t.id } },
      h('span', { class: 'hd' }, h('span', { class: 'ico' }, icon(t.icon, 20)), h('b', null, t.label), h('span', { class: 'go', 'aria-hidden': 'true' }, icon('chevron', 16))),
      h('span', { class: 'big' }, n === undefined ? '–' : String(n), n === undefined ? null : h('small', null, MANUNIT[t.id] ?? '개')),
      h('small', { class: 'd' }, MANDESC[t.id] ?? t.card ?? ''),
      warn ? h('span', { class: 'warn' }, warn) : null);
  };
  if (old) { replace(listHost.querySelector('.rb-mantiles'), ...tabs.map(tile)); paint(); return; }
  replace(listHost, h('section', { class: 'rb-manbar' }, h('span', { class: 'ico', 'aria-hidden': 'true' }, icon('search', 18)), input), res, h('div', { class: 'rb-mantiles' }, tabs.map(tile)));
  paint();
}
