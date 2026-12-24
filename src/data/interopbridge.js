// 12-16 RisuNest 호환: RisuNest는 pluginStorage를 플러그인마다 따로 둔다(리스는 모든 플러그인이 함께 씀).
// DA Interop(Risu64 등 연동)은 공용 저장소의 da_interop:* 키로 주고받으므로, RisuNest에선 서로의 키가 안 보여 연동이 끊긴다.
// → 공용 저장소를 흉내 낸다: 상대가 쓴 키는 플러그인 채널(da-interop)로 받아 내 저장소에 적고, 내가 상대 몫 키를 쓰면 채널로 보내 준다.
//   상대 스니펫도 같은 일을 한다(interopSnippet.js). 기존 읽기·기다리기 코드는 그대로 돈다. 리스에선 아무것도 하지 않는다.
export const BRIDGE_CHANNEL = "da-interop", PREFIX = "da_interop:";
const BIND_KEY = "dusk-interop-bind";   // 연동 id → 보낸 플러그인 이름(처음 본 쪽만 믿는다)
// 상대가 쓰는 키(reg·call)와 Dusk가 쓰는 키(patch·action·reply·dusk)
const THEIRS = /^da_interop:(reg|call):([a-z0-9][a-z0-9._-]{1,63})$/, MINE = /^da_interop:(patch|action|reply):([a-z0-9][a-z0-9._-]{1,63})$/, INFO = "da_interop:dusk";
export async function isolatedStorage(api) {
  try { const r = await api?.getRuntimeInfo?.(); const id = String(r?.app?.id ?? ""); if (id) globalThis.__duskHostApp = id.slice(0, 20); if (typeof r?.platform === "string" && /^[a-z]{2,12}$/.test(r.platform)) globalThis.__duskHostPlatform = r.platform; return id === "risunest"; } catch { return false; }
}
export async function startInteropBridge(api, { log = () => {}, isolated = null } = {}) {
  const ps = api?.pluginStorage;
  if (!ps?.setItem || typeof api?.addPluginChannelListener !== "function" || typeof api?.postPluginChannelMessage !== "function") return false;
  if (!(isolated ?? await isolatedStorage(api))) return false;
  let bind = {}; try { const raw = await ps.getItem(BIND_KEY); bind = raw ? (typeof raw === "string" ? JSON.parse(raw) : raw) : {}; } catch { bind = {}; }
  const saveBind = () => ps.setItem(BIND_KEY, JSON.stringify(bind)).catch?.(() => {});
  const rawSet = ps.setItem.bind(ps);
  const post = (to, k, v) => Promise.resolve(api.postPluginChannelMessage(to, BRIDGE_CHANNEL, { k, v })).catch(() => {});
  // 상대 → 나: 상대 몫 키만, 그 id를 처음 등록한 플러그인이 보낸 것만 적는다(다른 플러그인이 남의 연동을 흉내 내지 못하게)
  await api.addPluginChannelListener(BRIDGE_CHANNEL, async (m, info) => {
    try {
      const sender = String(info?.sender ?? ""), k = String(m?.k ?? ""), t = THEIRS.exec(k); if (!sender || !t) return;
      const id = t[2]; if (bind[id] && bind[id] !== sender) return;
      if (!bind[id]) { bind[id] = sender; saveBind(); log(`RisuNest: ${sender} 연동(${id})을 이었어요`); const info0 = await ps.getItem(INFO); if (info0 != null) post(sender, INFO, info0); }
      if (typeof m.v !== "string" || m.v.length > 2_000_000) return;
      await rawSet(k, m.v);
    } catch (e) { log("RisuNest 연동 받기 실패", e?.message ?? e); }
  });
  // 나 → 상대: Dusk가 상대 몫 키를 쓰면 그 플러그인에 보내 준다. 메서드 목록(INFO)은 이은 모두에게
  ps.setItem = async (k, v) => {
    const out = await rawSet(k, v);
    try {
      const key = String(k), mine = MINE.exec(key), val = typeof v === "string" ? v : JSON.stringify(v);
      if (mine && bind[mine[2]]) post(bind[mine[2]], key, val);
      else if (key === INFO) for (const to of new Set(Object.values(bind))) post(to, key, val);
    } catch { /* 보내기만 실패 */ }
    return out;
  };
  log("RisuNest: 저장소가 플러그인마다 따로라 연동(DA Interop)은 플러그인 채널로 이어요");
  return true;
}
