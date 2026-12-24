# 성인 칸 나이 확인 · 모델 거절 처리

2026-12-12, 커밋 `9ccd704e`(브랜치 `fix/memory-block-cap`). 같은 날 뺐다가(986780d6) **2026-12-24 사용자 결정으로 되살림**(v2.5.7). 줄 번호는 바뀌니 함수 이름으로 찾을 것.

## 규칙 (고칠 때 지킬 것)
- 성적인 칸은 **성인으로 확인된 인물만** 만든다. `minor`(미성년)와 `unknown`(모름)은 만들지 않는다.
- 자료를 못 읽으면 `unknown`이다. 실패했을 때 통과시키지 않는다.
- 판정 함수가 늘 `adult`를 돌려주게 바꾸거나 연결을 빼지 않는다. 11-17 커밋 `3d5ac134`에서 그렇게 바뀌어 미성년 인물도 통과하던 것을 되돌린 것이다.
- 프론트엔드가 막아 준다고 보고 빼지 않는다. 플러그인이 보조 모델을 직접 부르고 직접 저장한다.
- 성적인 값을 만들거나 저장하는 길을 새로 만들면 같은 확인을 연결하고 시험을 더한다.

## 판정
| 파일 | 함수 | 하는 일 |
|---|---|---|
| `src/engine/adultage.js` | `ageEvidenceStatus` | 글 하나를 `minor`·`adult`·`unknown`으로 |
| 〃 | `peopleMetricAdultEvidence` | 위키 기본 정보 + 카드·로어북을 합쳐 판정. 카드·로어북의 미성년 근거가 위키의 성인 표기보다 먼저 |
| 〃 | `AGE_BLOCK_TEXT` | 막았을 때 안내 문구 |
| `src/data/adultgate.js` | `ageReferences` | 지금 봇의 카드·로어북 읽기 |
| 〃 | `adultStatuses` | 인물별 상태 `{문서 id: 상태}`. 유저 칸은 페르소나 설명으로 |
| `src/ui/screens/memory/adultallow.js` | `adultAllowed` | 화면 버튼용 확인 + 토스트 |

로어북은 **항목 제목이 인물 이름·별칭과 같은 것만** 본다(띄어쓰기·기호는 무시).

## 막는 자리
| 때 | 파일 · 함수 | 방식 |
|---|---|---|
| 생성 전 | `src/data/pot/people-import.js` `runNsfw` | 성인만 모델에 보냄(자동·수동 공통) |
| 생성 전 | 〃 `generateSexualField` | 성인이 아니면 오류로 멈춤 |
| 생성 전 | 〃 `runCharacters` | 묶음에 성인 아닌 인물이 있으면 성적인 칸을 묻지 않음 |
| 생성 전 | 〃 `peopleImportCompileProfile` | 한 명씩 만들 때 같은 처리 |
| 자동 생성 | `src/data/profileseed.js` `ensureProfiles` | 대상에서 빼고 이유를 세션에 한 번 기록. 실패 횟수로 세지 않음 |
| 무작위 | `src/data/adultseed.js` `seedWikiNow` | 성인만 |
| 저장 전 | `src/data/nsfwturn.js` `dropNonAdult` | 매 턴 기록의 답에서 취향·성감대·행위·잠자리 항목을 뺌 |
| 저장 전 | 〃 `dropNonAdultAims` | 성관계 계획. 상대가 NPC면 둘 다 성인이어야 함. 상대가 유저면 유저가 미성년일 때 뺌 |
| 저장 전 | 〃 `dropNonAdultCycle` → `memoryturn.js` | 월경·임신 보고(12-24). 확인하지 못하면 그 보고는 버림. 나는 페르소나 설명의 나이로 |
| 묻기 전 | `recorder.js`·`cyclereport.js`·`pot/cycle-tracking.js` 지침 | '성인 여성만' 문장(11-13 45207e7에서 빠졌던 것)을 되살림 |
| 저장 전 | 〃 `seedZones` | 성감대 무작위 채우기 |
| 화면 | `nsfwcard.js`·`adultcands.js`·`adultreroll.js`·`lifecards.js` | 버튼을 누를 때 `adultAllowed` |
| AI 새로고침 | `src/data/pot/person-refresh.js` `refreshAdult` | 원래 있던 연결. 함수가 살아나 다시 작동 |

| 답변에 넣기 전 | `src/data/memoryinject.js` → `nsfwturn.js` `hideMinors` | 미성년 인물의 이미 저장된 성인 값은 답변 AI에게 안 보냄(지우지는 않음). 확인에 실패하면 모두 숨김 |
| 달 화면 | `src/ui/screens/memory/wikifeed.js` `adult` | 읽기·저장·동작 직전마다 `adultStatuses`. 미성년은 탭이 없고, 모름은 나이 적는 칸만 |

글로 적은 나이('스물일곱 살')도 읽는다(`koAges`).

시험: `tests/adult-age-gate.test.js`, `tests/adult-feed.test.js`

## 아직 안 막은 곳
- 이미 저장된 프로필(`folder.nsfw`, 위키 성적 욕망·이상성향). 저장된 값은 지우지 않는다. 미성년으로 확인된 인물의 값만 답변에 안 들어간다. 나이 모름 인물의 옛 값은 계속 쓰인다.
- 매 턴 성인 기록 **요청**(`src/engine/recorder.js` `recordTurn`). 답만 저장 전에 거른다.
- Erosync 자체 수치(`src/data/adultseed.js` `seedErosyncNow`).

## 성인인데 막힐 때
- 기록에 "건너뜀 — 나이를 확인하지 못해"가 있으면 카드·위키 기본 정보·이름이 같은 로어북에 실제 성인 나이를 적는다(`나이: 25`).
- "10살 때"처럼 과거 나이만 있으면 미성년으로 본다. `나이: 25`가 함께 있으면 그쪽을 쓴다.
- `minor`·`child` 같은 낱말은 뜻과 상관없이 미성년으로 본다. 고치려면 그 인물의 현재 나이를 더 정확히 읽게 하고, 미성년 시험은 그대로 통과해야 한다.

## 별개: 모델·제공자의 거절 ("검열" 표시)
나이 확인과 상관없다. 거절을 알아보고 기록만 하며, 우회하지 않는다.
| 파일 | 함수 | 하는 일 |
|---|---|---|
| `src/engine/refusal.js` | `refusalText` | 답이 거절 문장인지 |
| 〃 | `blockedError` | 제공자 안전 필터 오류인지 |
| 〃 | `censorMessage`·`problemMessage` | 기록 앞머리 "검열:" / "문제:" |
| `src/data/profileseed.js` | `fail` | 실패 기록. 같은 인물은 세션에 3번까지 |
| `src/engine/recorder.js` | `recordTurn`의 `adultFailed` | 성인 기록이 거절돼도 일반 기록은 저장 |

## 별개: 낱말 조건
`src/engine/recorder.js`의 `isHotText`. 본문·입력에 성적인 낱말이 있을 때만 취향·성적 수치·성감대 등을 묻는다(없으면 짧은 목록). 안전장치가 아니라 질문 양을 줄이는 조건이다. 사용자 결정 12-12: 그대로 둠.
