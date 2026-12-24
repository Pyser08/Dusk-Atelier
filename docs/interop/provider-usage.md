# 프로바이더 사용량 훅 `provider-usage` (규격 1)

리스의 프로바이더 플러그인이 **요청을 끝낼 때마다 실제 모델·토큰을 Dusk에 알려 주는** 창구예요.
플러그인 프로바이더로 보낸 요청은 앱에 따라 리스 요청 기록에 받은 답과 토큰 수가 남지 않아(원본 리스 웹 등), Dusk가 캐시가 걸렸는지 볼 수 없을 때가 있어요. 이 값을 보내 주면 Dusk 캐시 상자에 실제 값이 나와요.

- Dusk는 이 값을 **표시에만** 써요. 보내는 요청이나 프로바이더 설정은 바꾸지 않아요.
- 보내지 않거나 실패해도 답변에는 영향이 없어요.

## 1. 헤더
리스는 양쪽이 서로를 허락해야 메시지를 전달해요. 프로바이더 헤더에 이 줄을 넣어 주세요.

```
//@allowed-ipc dusk_atelier
```

그리고 프로바이더의 `//@name` 값을 Dusk에 알려 주세요. Dusk 허용 목록에 넣어야 받을 수 있어요(지금: `maru-provider-hub`. 유미·컵케이크는 아래 자기 규격으로 받아요).

## 2. 보내기
리스가 프로바이더를 부른 요청이 끝나면(스트리밍은 **끝까지 받은 뒤**) 한 번 보내요.

```js
async function reportUsage(u) {
  try {
    await risuai.postPluginChannelMessage("dusk_atelier", "provider-usage", {
      requestId: u.requestId,             // 요청마다 다른 값
      step: u.step ?? 1,                  // 도구 때문에 다시 보냈으면 2, 3… (requestId는 같게)
      startedAt: u.startedAt,             // 보낸 시각, 밀리초 (Date.now())
      endedAt: Date.now(),                // 끝난 시각, 밀리초
      mode: u.mode,                       // 리스가 넘겨준 arg.mode 그대로 (본 답변은 "model")
      model: u.model,                     // 실제로 부른 모델 ID
      inputTokens: u.inputTokens,         // 캐시를 포함한 입력 전체
      cachedTokens: u.cachedTokens,       // 그중 캐시에서 읽은 것
      cacheWriteTokens: u.cacheWrite ?? null,
      outputTokens: u.outputTokens ?? null,
      ok: u.ok !== false,                 // 실패·중단이면 false
      serviceTier: u.serviceTier ?? null, // (선택, 12-18) 요금 등급. "flex"면 Dusk가 표준가의 절반으로 계산
      costUsd: u.costUsd ?? null,         // (선택, 12-18) 프로바이더가 계산한 실제 값(달러). 있으면 이 값을 그대로 보여 줌
    });
  } catch { /* 예전 리스거나 Dusk가 없음 — 무시 */ }
}
```

## 3. 지켜 주세요
- **모르는 값은 `null`**, 캐시가 정말 0이면 `0`. `cachedTokens`나 `inputTokens`가 `null`이면 Dusk는 그 요청을 표시하지 않아요.
- Claude는 `input_tokens`에 캐시가 빠져 있으니 `input_tokens + cache_read_input_tokens + cache_creation_input_tokens`를 `inputTokens`로 보내 주세요.
- Gemini는 캐시가 0이면 `cachedContentTokenCount` 칸이 없어요. 응답에 `promptTokenCount`가 있으면 `0`으로 보내 주세요.
- 도구를 써서 여러 번 요청했다면 합치지 말고 **요청마다 따로** 보내 주세요. 캐시 판정에는 첫 요청의 값을 써요.
- 숫자는 숫자로 보내 주세요. 글자(`"123"`)는 버려요.
- **대화 글·API 키는 보내지 마세요.** 위에 없는 칸은 Dusk가 저장하지 않고 버려요.
- `startedAt`은 리스가 프로바이더를 부른 뒤 실제로 보낸 시각이에요. 부른 지 15초가 넘어 보낸 요청은 어느 답변인지 확실하지 않아 쓰지 않아요.

## 4. 확인
Dusk가 처음 받으면 콘솔에 `○○에서 사용량을 받고 있어요`가, 모양이 다르면 `○○가 보낸 사용량의 모양이 규격과 달라 쓰지 않았어요`가 한 번 떠요. 둘 다 없으면 허용 헤더나 이름을 확인해 주세요.

## 유미(Provider Manager) — 유미 규격으로 받기 (12-16)

유미는 자기 훅 규격(hook-ipc v1)을 써요. Dusk가 시작할 때 유미에 **메타데이터 훅** `dusk_cache_usage`를 등록해요(`src/data/providerhook.js` `startPmHook`).

- 사용자가 유미 설정 → 훅 탭에서 ‘Dusk 캐시 상자 사용량’을 켜야 이벤트가 와요(새 훅은 기본 꺼짐).
- 유미 머리말 `//@allowed-ipc`에 `dusk_atelier`가 있어야 해요(1.22.3에서 확인, 1.22.0엔 없음). 유미가 늦게 뜨면 등록을 되풀이하고, 요청을 보낼 때도 다시 등록해요.
- 받는 것: 요청 종류(main·auxiliary·ipc), 모델 이름, 입력·캐시·출력 토큰, 성공 여부, 요금 등급(`pricing.serviceTier`·`serviceTier`·`pricingTier` — 12-18 플렉스 표시)과 `usage.costUsd`(있으면). 프롬프트·응답 글·키는 오지 않아요. 요청·응답은 바꾸지 않아요.
- 메인 채팅 요청(`kind: "main"`)만 캐시 상자의 본 답변 값으로 써요.
- 양쪽 `//@allowed-ipc`에 서로의 이름이 있어야 해요. Dusk 헤더에는 `provider-manager`와 자기 이름 `dusk_atelier`(리스 v2026.4.181 이하 버그 대응)를 넣었어요.


## 컵케이크 프로바이더 매니저(CPM) — CPM 규격으로 받기 (12-19)

CPM은 자기 규격(`cpm:metadata-subscribe` 구독 → `cpm:request-metadata` 알림, CPM 1.102.110 이상)을 써요. 안내: github.com/ruyari-cupcake/cupcake-provider-manager-ipc. Dusk가 시작할 때 구독하고(`src/data/providerhook.js` `startCpmHook`), 첫 답까지 3초마다, 그 뒤엔 1분마다 다시 신청해요(CPM을 다시 불러오면 구독이 풀려서). Dusk를 끌 때 구독을 풀어요.

- 사용자가 CPM 설정 → 글로벌 탭 → ‘플러그인 요청 정보 공유’에서 ‘요청이 끝나면 구독한 플러그인에 정보 보내기’를 켜야 알림이 와요(처음엔 꺼짐). 구독 답의 `enabled`가 false면 캐시 상자에 켜는 곳을 안내해요.
- 받는 것: `kind`(main·aux), `model.apiModelId`, `usage.input`(캐시 포함 전체)·`cacheRead`·`cacheWrite`·`output`·`reasoning`, `cost.usd`, `status`, `startedAt`·`durationMs`, `serviceTier`. 출력은 `output + reasoning`으로 셈해요(핑 출력 과다 판정이 추론까지 보게). 메인 채팅(`kind: "main"`)만 본 답변 값으로 쓰고, 답으로 안 쓴 동시 보조 요청(`selected: false`)은 버려요.
- CPM은 제공 업체가 알려 주지 않은 토큰 칸을 빼고 보내요. 캐시 칸이 없으면 Dusk는 그 요청을 표시하지 않아요(추측 안 함).
- 헤더 `//@allowed-ipc`에 `Cupcake_Provider_Manager`를 넣었어요. CPM 쪽 허용 목록에는 이미 `dusk_atelier`가 있어요.
- `dusk-keepalive` 알림도 `Cupcake_Provider_Manager`에 보내지만, 지금 CPM은 이 채널을 받지 않아요. 그래도 12-23부터는 아래 부록처럼 리스의 ‘최대 응답’을 낮춰 부르므로, 리스가 넘기는 `max_tokens`를 따르는 프로바이더면 짧게 나가요(실제 CPM으로는 확인 전).

## 부록. 캐시 유지 핑 알림 `dusk-keepalive` (12-18, 선택)
Dusk의 ‘캐시 유지’를 켜면, 쉬는 동안 정한 분마다 직전 본 요청의 최종 메시지를 `runLLMModel({ mode: "model", allowPlugins: true })`로 **그대로 다시** 보내 Gemini 캐시를 데워요.
리스는 이 호출에 출력 길이를 따로 넘길 수 없어요. 그래서 12-23부터 Dusk는 부르는 순간만 리스의 ‘최대 응답’(`maxResponse`)을 16으로 낮췄다가 바로 되돌려요. 리스가 이 값을 플러그인에 `max_tokens`로 넘기니, **그 값을 최대 출력으로 쓰는 프로바이더는 따로 할 일이 없어요.** 아래 알림은 그 값을 안 쓰는 프로바이더를 위한 거예요.

```js
// Dusk → 프로바이더 (보내는 곳: maru-provider-hub, provider-manager, Cupcake_Provider_Manager, "*")
{ type: "ping", maxTokens: 16, at: 1766000000000 }   // at: Dusk가 호출하기 직전 시각(밀리초)
```

- 받으면 **at 뒤 몇 초 안에 들어오는 mode "model" 요청 한 번만** 최대 출력 토큰을 `maxTokens`로 줄여 주세요. 다른 것(메시지·도구·온도·안전 설정)은 그대로 두어야 캐시가 이어져요.
- **추론 설정은 바꾸지 마세요**(12-23, 예전 `thinking: "least"`는 없앴어요). Gemini는 추론 설정이 달라지면 앞부분 캐시를 못 써서, 핑이 캐시를 데우지 못해요. 추론까지 최대 출력 토큰으로 묶어 주세요.
- 출력 제한을 전혀 안 따르면 첫 핑 하나는 평소 길이로 나갈 수 있어요. 그다음은 아래처럼 쉬어요.
- 이 요청의 `provider-usage` 알림도 평소처럼 보내 주세요. Dusk가 그 값으로 캐시가 이어졌는지 보고, 안 이어졌으면 핑을 멈춰요. 출력(추론 포함)이 200토큰을 넘으면 제한이 안 걸리는 연결로 보고 6시간 동안 핑을 쉬어요(12-23, 껐다 켜면 다시 해 봐요).
