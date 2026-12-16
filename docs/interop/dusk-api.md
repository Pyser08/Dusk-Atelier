# Dusk Atelier 연동 안내 (본체 2.2.72 · 장기기억 0.3.75)

다른 플러그인·애드온이 Dusk Atelier(이하 Dusk)의 정보와 기능을 쓰는 길을 모두 모은 문서예요.
길은 네 가지이고, 무엇을 만드느냐에 따라 고르면 돼요.

| 만드는 것 | 쓰는 길 | 할 수 있는 것 |
|---|---|---|
| 다른 리스 플러그인 (따로 설치하는 .js) | **① DA Interop 부르기** (`createDuskClient`) | Dusk·장기기억 정보 읽기, 기억 찾기·묻기, 쓰기(사용자 허용), AI 요청, 화면 열기 |
| 다른 리스 플러그인이 Dusk 화면에 설정·버튼을 두고 싶을 때 | **② DA Interop 등록** (`registerInterop`) | Dusk의 플러그인 설정 화면에 내 플러그인 칸·프리셋·동작 버튼 |
| 다른 리스 플러그인이 Dusk의 모델 설정으로 AI만 부르고 싶을 때 | **③ 모델 우편함** | 프로바이더 애드온의 키·재시도·대체 사슬로 모델 호출 |
| Dusk 애드온 (Dusk 안에서 도는 .dka·애드온) | **④ 애드온 창구** (`ctx.ext`) | 장기기억 연동 창구(memoryApi), 떠 있는 막대 칸, 연동 메서드 추가 |

프로바이더 플러그인이 실제 모델·캐시 토큰을 Dusk 캐시 상자에 알려 주는 길은 따로 있어요 → [프로바이더 사용량 훅](provider-usage.md).

모든 길은 리스 공식 플러그인 API(`pluginStorage` 등)만 써요. 샌드박스를 우회하거나 남의 코드를 실행하지 않아요.

---

## ① DA Interop 부르기 — 다른 플러그인에서 Dusk 기능 쓰기

### 준비
[DA Interop 스니펫](https://github.com/Pyser08/dusk-atelier-interop/blob/main/interop-snippet.js)을 플러그인 맨 위에 붙여 넣으세요(Dusk ‘플러그인 만들기’ 화면의 템플릿에도 들어 있어요). 스니펫 맨 아래의 `createDuskClient`를 써요.

```js
const dusk = createDuskClient('my-plugin');            // id: 소문자·숫자·._- 2~64자
if (await dusk.available()) {
  const list = await dusk.methods();                  // [{ name, kind, desc, params?, returns? }]
  const people = await dusk.call('memory.people');    // 지금 열린 채팅의 인물
  const hits = await dusk.call('memory.search', { query: '리나와 처음 싸운 날' });
  const { answer, sources } = await dusk.call('memory.ask', { question: '리나가 요즘 나를 어떻게 생각해?' }, { timeoutMs: 180000 });
}
```

### 규칙
- **허용**: 처음 부를 때 리스 화면 오른쪽 위에 허용 알림이 떠요. 누르면 기억해요. 그냥 지나가면 그 요청만 `denied`예요.
- **쓰기**(`kind: "write"`) 메서드는 부를 때마다 사용자에게 물어요. 사용자는 설정 → 플러그인 연동에서 허용을 지울 수 있어요.
- **한 줄로**: 같은 id의 호출은 하나씩 차례로 처리돼요. 기본 제한시간 60초, `ai` 종류(`ai.run`, `memory.ask`)는 길게 주세요(3분 권장).
- **오래된 요청**: 30초가 지난 요청은 처리하지 않아요(`expired`).
- **결과 크기**: 8MiB까지(`result too large`).
- **실패**: `Error('[DA Interop] 이유')` — `denied`, `expired`, `unknown method: …`, `timeout`, 또는 메서드가 던진 글.
- **채팅 고르기**: `memory.*`는 `{ chaId, chatId }`를 주면 그 채팅, 안 주면 지금 리스에서 열린 채팅이에요. 목록은 `memory.chats`.
- **출처 확인 없음**: `pluginStorage`에는 누가 썼는지 확인할 방법이 없어서 id는 자기 신고예요. 민감한 쓰기는 그래서 매번 사용자에게 물어요.

### 메서드 — 본체
| 이름 | 종류 | params → 결과 |
|---|---|---|
| `dusk.info` | 읽기 | → `{ version, methods }` |
| `dusk.addons` | 읽기 | → `[{ id, version, on }]` 설치된 애드온 |
| `memory.current` | 읽기 | → 지금 채팅 `{ ci, ti, chaId, chatId, botName, chatName }` |
| `memory.index` | 읽기 | → 장기기억 색인(봇·채팅 목록, 설정) |
| `memory.folder` | 읽기 | `{ chaId, chatId }` → 기억 폴더 원본 전체 |
| `memory.patch` | 쓰기 | `{ chaId, chatId, path:[…], value }` → `true` (value 생략 = 지우기) |
| `storage.keys` / `storage.get` | 읽기 | Dusk 키(`dusk.*`, `rbm:*`, `risupot.*`)만 |
| `storage.set` | 쓰기 | `{ key, value }` |
| `lore.settings` / `lore.saveSettings` | 읽기/쓰기 | 로어북 규칙 설정 |
| `ai.run` | AI | `{ messages \| prompt, mode?: 'submodel' \| 'model' }` → 답 글 (Dusk 모델 설정·생성 중지 적용) |
| `ui.open` / `ui.toast` | 화면 | `{ tab? }` / `{ text }` |

### 메서드 — 장기기억 애드온 0.3.75 (켜져 있을 때만)
모두 `{ chaId?, chatId? }`를 더 받을 수 있어요(아래 표에서는 뺐어요).

| 이름 | 종류 | params → 결과 |
|---|---|---|
| `memory.chats` | 읽기 | → `[{ chaId, name, chats:[chatId…] }]` 기억이 있는 봇·채팅 |
| `memory.people` | 읽기 | → `[{ name, aliases, docId, records }]` |
| `memory.person` | 읽기 | `{ name }` → `{ doc, records, profile, adult, race, outfit }` 한 인물의 모든 것 |
| `memory.wiki` | 읽기 | → 인물 위키 전체(문서·프로필·고정핀) |
| `memory.scenes` | 읽기 | `{ limit? }` → 장면 요약(최근 것부터, 기본 100·최대 500) |
| `memory.relations` | 읽기 | → 관계도 `{ nodes, edges }` |
| `memory.feelings` | 읽기 | → `{ emo, talk, faces, ties, bonds, beliefs, rifts, lovers }` 감정·호칭·태도·관계 종류·추억·오해·갈등·애인 |
| `memory.adult` | 읽기 | `{ name }` → `{ life, profile }` 성인 기록·프로필 |
| `memory.world` | 읽기 | → 종족·옷차림·기후·날씨·상태이상 등 |
| `memory.gauges` | 읽기 | → `{ defs, values }` 직접 만든 게이지 |
| `memory.personas` | 읽기 | → `{ current, past }` |
| `memory.search` | 읽기 | `{ query, limit? }` → `[{ kind: 기록·장면·위키·추억, id, text, s }]` (임베딩이 켜져 있으면 의미로도) |
| `memory.ask` | AI | `{ question, mode?: 'memory' \| 'free' }` → `{ answer, sources }` 루네 말투 대답 |
| `memory.block` | 읽기 | → `{ text, manifest, … }` 다음 요청에 들어갈 기억 블록 미리 보기 |
| `memory.health` | 읽기 | → `{ items, splits, candidates }` 기억 건강 검진 |
| `memory.candidates` | 읽기 | → 로어북 밖 인물 후보 `[{ k, name, n, quote, ignored? }]` |
| `memory.candidate` | 쓰기 | `{ k, action: 'make' \| 'ignore' \| 'unignore' }` — make는 빈 인물 문서를 만들어요 |
| `memory.mergeSplits` | 쓰기 | → 합친 묶음 수 (같은 사람 기록 합치기) |
| `memory.retry` | 쓰기 | → 다시 기록한 수 (기록 못 한 응답) |
| `memory.fails` | 읽기 | `{ limit? }` → 이 기기의 실패 기록 |
| `memory.events` | 읽기 | `{ limit? }` → 이 기기의 동작 기록 |
| `memory.settings` | 읽기 | → 장기기억 설정(키 제외) |
| `memory.status` | 읽기 | → 자동 기록 상태 `{ phase, message, … }` (폴링용) |

새 응답이 기록됐는지 알고 싶으면 `memory.status`나 `memory.scenes`를 몇 초 간격으로 읽어 비교하세요(푸시 알림 길은 아직 없어요).

### 저장 위치 (pluginStorage, 모든 플러그인 공용)
| 키 | 쓰는 쪽 | 내용 |
|---|---|---|
| `da_interop:dusk` | Dusk | `{ spec:1, version, methods, at }` — 메서드 목록. 있으면 Dusk가 켜져 있어요 |
| `da_interop:call:<id>` | 부르는 플러그인 | `{ rev, method, params, at }` |
| `da_interop:reply:<id>` | Dusk | `{ rev, ok, result, error, at }` |

스니펫 없이 직접 구현해도 돼요: `rev`를 1씩 올려 `call` 키에 쓰고, `reply` 키의 `rev`가 같아질 때까지 기다리면 돼요. Dusk는 요청이 있으면 1초, 없으면 최대 5초 간격으로 확인해요(화면이 숨겨지면 쉬어요).

---

## ② DA Interop 등록 — Dusk 화면에 내 플러그인 칸 두기
같은 스니펫의 `registerInterop({...})`을 부르면 Dusk의 플러그인 설정 화면에 내 플러그인이 나타나요.

```js
await registerInterop({
  id: 'my-plugin', name: '내 플러그인', version: '1.0.0',
  fields: [{ key: 'speed', label: '속도', type: 'number', default: 1, min: 0, max: 3 }],
  presets: [{ name: '느리게', values: { speed: 0.5 } }],
  apply: async (values) => { /* Dusk에서 사용자가 바꾼 값 적용 */ },
  getValues: async () => ({ speed: currentSpeed }),
  actions: [{ key: 'open', label: '화면 열기', run: async (args) => { /* … */ return { ok: true }; } }],
});
```
- 키: `da_interop:reg:<id>`(내가 등록) · `da_interop:patch:<id>`(Dusk가 값을 씀) · `da_interop:action:<id>`(Dusk가 동작을 부탁, 15초 지나면 무시)
- Dusk의 모델 요청을 가로채 고치는 동작 예시는 [risu64-obfuscate.md](risu64-obfuscate.md)를 보세요.

---

## ③ 모델 우편함 — Dusk 모델 설정으로 AI 부르기
프로바이더 애드온의 키·재시도·대체 사슬·예산을 빌려 모델만 부르는 길이에요. 사용자가 프로바이더 → 확장 → ‘다른 플러그인 창구’를 켜야 해요.
자세한 규칙과 예제는 [../IPC-provider.md](../IPC-provider.md). (AI 한 번만 필요하면 ①의 `ai.run`이 더 간단해요.)

---

## ④ 애드온 창구 — Dusk 애드온에서
Dusk 애드온은 같은 화면 안에서 돌아서 함수로 바로 불러요. 장기기억 내부 파일을 import하지 말고 아래 창구만 쓰세요(안쪽을 고쳐도 창구 이름·모양은 유지해요).

```js
const M = ctx.ext.get('svc', 'memoryApi');      // 장기기억이 없거나 오래되면 null 또는 version < 1
if (M?.version >= 1) {
  const cur = await M.currentChat();            // { chaId, chatId } | null
  const f = await M.folder();                   // 지금 채팅 기억 폴더(읽기용)
  await M.update((f) => { f.extra ??= {}; f.extra.myAddon = { … }; });   // 고치기
  const people = await M.people(); const rel = await M.relations(); const adult = await M.adult('리나');
  const off = M.onTurn(({ rp, people }) => { /* 응답 기록이 끝날 때마다 */ });
}
```

**떠 있는 막대에 칸 붙이기** (코어 2.2.66+): `globalThis.__duskFab.add({ key, title, open, icon?, order? })` → 떼기 함수(막대를 못 그리면 `null`). 순서: 장기기억 10·20·25, Dusk Saga 30·40.

**연동 메서드 더하기** (코어 2.2.72+): 내 애드온 기능을 ①의 외부 플러그인에게도 열어 줄 수 있어요.
```js
const off = globalThis.__duskBridge?.addMethod('myaddon.stats', {
  kind: 'read',                 // read | write(매번 사용자 허용) | ai | ui
  desc: '내 애드온 통계', params: '{ day? }', returns: '{ count }',
  run: async (params, { id }) => ({ count: 3 }),   // id = 부른 플러그인
});
dusk.onCleanup(off);           // 애드온을 끌 때 떼기
```
이름은 `소문자.이름` 꼴이어야 하고 본체 메서드 이름은 덮어쓸 수 없어요. 붙이거나 떼면 `da_interop:dusk` 목록이 곧 갱신돼요.

---

## 지키는 것
- 대화 원문·봇 카드·API 키는 연동 결과에 넣지 않아요. `memory.folder`·`memory.wiki`는 기억 기록(요약)이고, 키는 어디에도 없어요.
- 쓰기는 늘 사용자 허용을 거쳐요. 지운 허용은 다시 물어요.
- 이름·모양을 바꿀 때는 이 문서와 `memoryApi.version`을 올리고, 옛 이름도 한동안 남겨요.

## RisuNest에서 (12-16)

RisuNest는 `pluginStorage`를 플러그인마다 따로 둬요(리스는 모든 플러그인이 함께 써요). 그래서 저장소로 주고받는 ①·②·③(DA Interop)이 그대로는 안 이어져요.

- Dusk는 RisuNest에서 `da-interop` 플러그인 채널로 연동 키를 서로 옮겨 적어요(`src/data/interopbridge.js`). 기존 읽기·기다리기는 그대로 돌아요.
- 새 스니펫(이 저장소 `src/data/interopSnippet.js`)도 같은 일을 해요. **연동 플러그인은 새 스니펫으로 바꾸고, 헤더에 `//@allowed-ipc dusk_atelier`를 넣어야** RisuNest에서 이어져요. 리스에서는 아무것도 하지 않아요.
- 한 연동 id는 처음 등록한 플러그인 이름에 묶어요. 다른 플러그인이 같은 id로 보내면 받지 않아요.
