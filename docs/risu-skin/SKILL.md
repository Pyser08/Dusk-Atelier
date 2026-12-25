---
name: risu-skin
description: 리스(RisuAI) 채팅 화면의 색·글꼴·배경·버튼 자리를 바꾸고 상태창·대시보드 같은 새 화면을 더하는 "꾸미기 파일"(JSON 한 장)을 만들거나 고칠 때 사용. "내 리스를 벚꽃 느낌으로", "호감도 창 만들어 줘", "리스 테마" 같은 요청에 쓴다.
---

# 리스 꾸미기 파일 만들기

사용자가 말한 느낌을 **JSON 파일 한 장**으로 만들어 준다. 사용자는 그 파일을 Dusk Atelier(리스 플러그인)에 불러와 바로 쓴다. 코드는 쓰지 않는다. 파일에 적는 것은 "무엇을 어디에 보여 주고, 누르면 무엇을 할지"뿐이고 실제 동작은 Dusk가 한다.

## 0. 리스가 무엇인지

리스(RisuAI)는 AI 캐릭터와 이야기를 나누는 채팅 앱이다. 화면은 이렇게 생겼다.

- **채팅**: 가운데에 캐릭터의 답과 내 말이 위에서 아래로 쌓인다. 답은 소설처럼 길다(보통 300~1500자). 오래 읽는 화면이다.
- **입력 줄**: 맨 아래에 ＋ 메뉴, 글 쓰는 칸, 보내기 버튼이 있다.
- **옆 목록**: PC는 왼쪽에 늘 보이고, 폰은 버튼을 눌러 연다. 캐릭터와 채팅 목록이 있다.
- **홈**: 캐릭터를 고르기 전 첫 화면.

절반이 넘는 사람이 폰(가로 360~430px)으로 쓴다. 폰을 먼저 생각한다.

캐릭터에 따라 답 끝에 `호감도: 35`나 `| 기분 | 설렘 |` 같은 상태 글을 붙이기도 한다. 그 값을 읽어 막대나 하트로 보여 줄 수 있다.

## 1. 일하는 순서

1. 사용자의 말에서 **느낌**(색·분위기)과 **필요한 화면**(무엇을 보고 싶은지)을 나눈다.
2. 상태 값을 보여 달라고 했는데 답에 어떤 이름으로 나오는지 모르면 **한 번만** 묻는다. "답 끝에 상태가 어떻게 나오는지 한 줄 붙여 주세요." 값이 대화에 안 나오면 `my`(직접 바꾸는 값)로 만든다. 그 밖에는 묻지 말고 알아서 정한다.
3. 아래 형식대로 파일을 만든다. 파일을 만들 수 있으면 `이름.json`으로 저장하고, 없으면 ```json 상자 하나에 전부 적는다. 줄이거나 "…나머지는 같음"이라고 쓰지 않는다.
4. 7번의 확인 목록을 스스로 점검한다.
5. 무엇이 바뀌는지 쉬운 말로 세 줄 안에 알려 준다.

사용자가 오류 글을 붙여 넣으면 적힌 자리만 고쳐 **파일 전체**를 다시 준다.

## 2. 파일의 뼈대

```json
{
  "risukit": 1,
  "name": "이름(40자까지)",
  "by": "만든 사람(선택)",
  "about": "한 줄 설명(선택)",
  "look": {},
  "layout": {},
  "images": {},
  "read": {},
  "my": {},
  "parts": [],
  "css": ""
}
```

`risukit`과 `name`만 꼭 필요하다. 나머지는 쓰는 것만 적는다. 없는 항목 이름을 지어내지 않는다.

## 3. look — 느낌

```json
"look": {
  "colors": { "bg": "#141019", "text": "#f1eaf6", "accent": "#e9a6c1" },
  "alt": { "bg": "#fdf6f8", "text": "#2b2026", "accent": "#b03a68" },
  "font": "serif", "size": 17, "width": 720, "shape": "round", "talk": "novel",
  "settings": "album", "mark": "petal",
  "backdrop": { "image": "sky", "fit": "bottom", "dim": 0.4 },
  "fall": { "image": "petal", "count": 8, "size": 18, "speed": "slow" }
}
```

- **colors**: `bg`(바탕) `text`(글자) `accent`(강조) 세 개만 정해도 나머지는 어울리게 채워진다. 더 정하고 싶으면 `panel`(옆 목록·판 바탕) `raise`(칸·버튼 바탕) `high`(고른 것 바탕) `sub`(흐린 글자) `line`(선) `on`(강조색 위의 글자) `me`(내 말풍선) `meText` `say`(“대사” 글자) `act`(*행동* 글자). 값은 `#rrggbb`만. 글자가 바탕과 비슷하면 읽히는 색으로 자동으로 바뀐다.
- **alt**: 두 번째 색 한 벌(낮/밤). `look` 동작으로 바꿀 수 있다. 쓰면 바꾸는 버튼도 하나 넣는다.
- **font**: `sans` `serif`(명조) `round` `mono`. 바깥 글꼴은 못 쓴다.
- **size** 14~22(보통 16), **width** 560~960(읽는 폭, 보통 720).
- **shape**: `round` `soft` `sharp`(각진).
- **talk**: `bubble`(내 말만 말풍선) `both`(둘 다 말풍선, 메신저) `novel`(얼굴 없이 책처럼) `card`(답마다 카드).
- **settings**: 리스 설정 화면의 틀. `list`(보통) `album`(그림 단추 앨범과 편지지) `book`(펼친 수첩: 왼쪽 목차, 오른쪽 책장) `chat`(설정 하나하나가 대화방인 메신저). 테마의 소재에 맞는 것을 고른다. 책·판타지·탐험·추리는 `book`, 현대·SNS·연락은 `chat`, 꽃·음식·동물·인형처럼 그림이 귀여운 소재는 `album`.
- **mark**: images에 넣은 작은 그림 하나의 이름. 설정 화면의 무늬로 쓴다. `album`에서는 이 모양대로 단추가 오려지므로 가운데가 비지 않은 한 덩어리 모양(꽃·별·발자국·나뭇잎)으로, 칸을 꽉 채워 그린다. `book`에서는 책장 구석의 도장, `chat`에서는 위쪽 얼굴 자리에 들어간다.
- **backdrop**: 채팅 뒤 배경 그림. `fit`은 `cover`(꽉) `bottom`(바닥에 깔기) `tile`(무늬). `dim`은 0~0.95, 클수록 그림이 옅다. 글을 읽는 화면이니 `cover`는 0.5 이상으로.
- **fall**: 천천히 떨어지는 장식(꽃잎·눈·별). 그림 하나, `count` 1~16.

## 4. layout — 원래 버튼의 자리와 순서

```json
"layout": { "hand": "right", "hide": { "msg": ["branch"] }, "order": { "menu": ["roll", "go"] } }
```

- **hand**: `basic` `left`(왼손) `right`(오른손).
- **order**: 적은 것이 앞으로 온다. **hide**: 숨긴다. 묶음과 이름:
  - `menu`(＋ 메뉴): auto 자동 진행, tts, go 응답 계속, chats, easy, plug 플러그인, mem 기억, trans 번역, shot 스크린샷, file 파일, sug 자동 제안, mod 모듈, guide, roll 다시 뽑기
  - `msg`(말마다 있는 버튼): trans, edit, copy, tts, del, more, mark, branch, off, cut
  - `row`(채팅 목록 줄): more, name, save, del
  - `foot`(채팅 목록 아래): save, load, edit, branch, mark, dir
  - `pop`(옆 목록 메뉴): set 설정, home, play, plug, all
- 사용자가 자리나 순서를 말하지 않았으면 `layout`을 적지 않는다. 적으면 사용자가 직접 맞춰 둔 자리를 덮어쓴다.

## 5. images — 그림

이름(영어 소문자·숫자·-)에 **SVG 글**이나 `data:image/png;base64,…`(jpeg·webp·gif·avif도)를 적는다. 인터넷 주소는 못 쓴다. SVG는 직접 그려 넣으면 된다.

- SVG는 `<svg viewBox="…">…</svg>` 안에 도형·path·그라데이션만. `script` `style` `image` `use` `a` 움직임 태그는 못 쓴다. `url(#아이디)`는 된다.
- JSON 안이라 속성 따옴표는 홑따옴표로 쓰면 편하다: `"<svg viewBox='0 0 24 24'><path fill='#f7b9c8' d='…'/></svg>"`
- 12장까지, 한 장 400KB, 모두 1000KB까지. 배경 SVG는 점과 도형을 줄여 가볍게.

## 6. parts — 새 화면

부품은 10개까지. 각각 놓을 자리(`where`)가 있다.

| where | 어디 | PC | 폰 | 꼭 필요한 것 |
|---|---|---|---|---|
| `top` | 채팅 위쪽 띠 | 늘 보임 | 늘 보임 | 높이가 작다: size s 56px, m 88px, l 128px. 넘친 것은 잘린다 |
| `right` `left` | 채팅 옆 판 | 넓으면 늘 보임 | 버튼을 누르면 아래에서 올라옴 | title, icon. size s 240 / m 288 / l 336px |
| `screen` | 전체 화면 | 눌러서 엶 | 눌러서 엶 | title, 그리고 여는 버튼(`open`) |
| `float` | 떠 있는 동그란 단추 | 늘 보임 | 늘 보임 | title, icon, do, corner(tl tr bl br). items 없음 |
| `home` | 홈 화면 맨 위 | 홈에서만 | 홈에서만 | |

`top` `left` `right` `home`은 하나씩만 놓을 수 있다.

```json
{ "id": "love", "where": "right", "title": "{char.name}", "icon": "heart", "size": "m", "items": [ …블록… ] }
```

### 블록

모든 블록에 `t`(종류)를 적는다. 함께 쓸 수 있는 것: `when`(보이는 조건) `class`(css용 이름) `grow`(true면 남은 폭을 채움).

| t | 항목 (굵은 것은 필수) |
|---|---|
| `text` | **text**, size xs s m l xl xxl, weight normal bold, align left center right, tone main sub accent, lines(줄 수 제한) |
| `stat` | **label**, **value** — 이름은 왼쪽, 값은 오른쪽 |
| `bar` | **value**, max(보통 100), label, show(false면 숫자 숨김) |
| `ring` | **value**, max, label, size 48~200 |
| `hearts` | **value**(찬 개수), max 1~10, label |
| `face` | who char user, size 24~240 — 캐릭터·내 그림 |
| `image` | **image**(images 이름), height 8~400, fit cover contain, alt |
| `button` | **label**, **do**, icon, kind fill soft plain |
| `toggle` | **label**, **key** — my 값을 켜고 끔 |
| `step` | **label**, **key**, min, max, by — my 숫자를 − ＋로 바꿈 |
| `pick` | **key**, **options**(2~6개 글), label — my 값을 고름 |
| `tabs` | **key**(my), **tabs** `[{ "label": "", "items": [] }]` 2~5개. 처음 값은 0 |
| `list` | **from** `chats`(이 캐릭터의 채팅들) `vars`(채팅 변수), **items**(한 줄 모양, `{item.…}` 사용), do, empty, max |
| `row` `col` `card` | **items**, gap 0 4 8 12 16 24, align start center end between |
| `grid` | **items**, cols 2~4, gap |
| `line` `space` | space는 height 4~64 |

블록은 모두 220개, 겹치기는 7겹까지.

### 값 넣기: `{…}`

글 어디에나 쓸 수 있다. 값이 없을 때 보일 글은 `|` 뒤에: `{read.love|아직 몰라요}`

- `{char.name}` `{user.name}` `{chat.name}` `{chat.count}`(말 수) `{chat.index}`
- `{now.time}`(오후 3:20) `{now.date}`(12월 25일 금요일) `{now.part}`(새벽 아침 낮 저녁 밤) `{now.hour}`
- `{last}` 마지막 말 전체(길다. lines로 줄인다)
- `{read.이름}` 대화에서 읽은 값, `{my.이름}` 기억해 둔 값, `{var.이름}` 봇이 쓰는 채팅 변수
- list 안에서만: chats는 `{item.name}` `{item.count}` `{item.index}`, vars는 `{item.key}` `{item.value}`

계산식은 없다. `{read.a} + 1` 같은 것은 그대로 글로 보인다.

### read — 대화에서 값 읽기

```json
"read": { "love": { "label": "호감도", "kind": "number", "init": "0" }, "mood": { "label": "기분", "kind": "text", "init": "알 수 없음" } }
```

캐릭터의 최근 답에서 `label` 글자를 찾아 바로 뒤의 값을 읽는다. `호감도: 35` `**호감도**: 35/100` `| 기분 | 설렘 |` 모양을 읽는다. 표의 제목 줄과 값 줄이 따로 있는 모양은 못 읽는다. label은 답에 나오는 글자와 똑같아야 한다.

### my — 기억해 둘 값

```json
"my": { "memo": { "init": "" }, "coin": { "init": 10 }, "tab": { "init": 0, "per": "all" } }
```

`per`: `chat`(채팅마다 따로, 기본) `all`(모든 채팅이 함께). 버튼·toggle·step·pick·tabs에 쓸 이름은 먼저 여기 적는다.

### do — 누르면 할 일

하나면 `{ }`, 여러 개면 `[ ]`로 4개까지. 한 묶음에 하나씩만 적는다.

- `{ "open": "부품id" }` `{ "close": true }` `{ "toggle": "부품id" }`
- `{ "set": ["mood", "기쁨"] }` `{ "add": ["coin", -1] }` `{ "flip": "이름" }`
- `{ "ask": "memo", "label": "메모" }` 글 쓰는 창을 띄워 my에 저장
- `{ "dice": { "sides": 20, "key": "d20" } }` 주사위를 굴려 my에 저장
- `{ "chat": "{item.index}" }` 이 캐릭터의 다른 채팅으로 이동
- `{ "look": "flip" }` colors와 alt를 바꿈
- `{ "toast": "짧은 알림" }` `{ "dusk": true }` Dusk 창 열기
- `{ "setVar": ["변수", "값"] }` 봇이 쓰는 채팅 변수를 바꿈. 사용자가 원할 때만 쓴다. 이야기에 영향을 준다.

### when — 보이는 조건

`{ "value": "{read.love}", "gte": 80 }` — `eq` `ne` `gte` `lte` `has` 중 하나. 부품에도, 블록에도 쓸 수 있다.

### 아이콘

heart heart-crack star sparkles sparkle moon moon-star sun sunrise sunset cloud cloud-rain cloud-snow cloud-lightning snowflake wind umbrella flower flower-2 leaf trees mountain waves flame droplet map map-pin compass navigation house castle tent store school train-front car plane ship footprints clock calendar calendar-heart hourglass bell book book-open book-heart notebook-pen scroll-text feather pencil bookmark library mail message-circle messages-square phone camera image music headphones mic gamepad-2 dices swords sword shield crown gem coins wallet shopping-bag backpack key lock gift cake coffee utensils wine pill activity heart-pulse brain user users user-round smile laugh frown angry meh cat dog bird fish rabbit paw-print ghost skull bot zap target trophy medal flag eye search settings palette sliders-horizontal list layout-grid menu plus minus check x chevron-right chevron-left chevron-down arrow-right rotate-ccw refresh-ccw info wand-sparkles rocket orbit telescope

### css — 마지막 손질(선택)

look으로 안 되는 것만 짧게. 색은 변수로 쓴다: `--dn-ac` 강조, `--dn-on` 강조 위 글자, `--dn-c` 판, `--dn-r` 칸, `--dn-hi` 고른 것, `--dn-s` 흐린 글자, `--risu-theme-bgcolor` 바탕, `--risu-theme-textcolor` 글자, `--risu-theme-borderc` 선, `--dk-img-이름` 그림, `--dk-rad` 모서리.

- 내가 만든 블록: `class`에 `ticket`이라고 적었으면 `.dk-x-ticket`
- 채팅: `.dn-char`(답) `.dn-user`(내 말) 안의 `.dn-h`(이름 줄) `.dn-a`(얼굴) `.dn-n`(이름) `.dn-b`(글 상자) `.chattext`(글)
- 입력 칸 `.risu-chat-input-bar>textarea`, 옆 목록 `.sidebar-layout-slot`, 설정 `.rs-setting-cont-4`, 알림 창 `.z-1100>div`

못 쓰는 것(파일이 통째로 거절된다): `url()` `@import` `@font-face`, 규칙 안의 규칙, 리스 화면을 숨기거나(`display:none`, `opacity:0`) 못 누르게 하는 것, css로 리스 버튼 옮기기. 자기가 만든 `.dk-x-…`는 자유롭게 쓴다.

## 7. 보기 좋고 편하게 — 내기 전에 확인

**느낌**
- 사용자가 말한 것에서 구체적인 물건·장소·빛을 떠올려 색과 그림을 고른다. "판타지"면 "양피지 지도와 청동 나침반"처럼. 아무 데나 어울리는 보라 그라데이션, 유리 상자, 이모지 나열은 쓰지 않는다.
- 강조색은 하나. 눈에 띄어야 할 곳에만 쓴다. `button`의 `kind: "fill"`은 한 화면에 하나.
- 배경 그림과 떨어지는 장식은 글 읽기를 방해하지 않을 만큼만.

**편하게**
- 가장 자주 보는 값 1~3개만 `top`이나 판의 맨 위에. 나머지는 아래나 `screen`으로.
- 같은 값을 두 번 보여 주지 않는다. 카드 안에 카드를 넣지 않는다.
- 글은 짧게. 사용법 설명을 화면에 적지 않는다. 버튼 이름은 "메모 쓰기"처럼 하는 일을 적는다.
- `top`의 size s에는 한 줄만 들어간다. 폰 폭 360px에서 오른쪽에 여는 버튼이 하나 겹치니 짧은 값 두 개쯤이 알맞다.
- 값 바로 뒤에 은/는, 이/가, 와/과를 붙이지 않는다. 이름에 따라 틀린다. "{char.name}와의 대화" 대신 "{char.name} · 대화"처럼 쓴다.
- 값이 아직 없을 때도 이상하지 않게 `init`이나 `|`를 적는다.

**정직하게**
- 안 되는 것은 안 된다고 말한다: 다른 캐릭터로 바로 이동, 화면 속 칸에 바로 글쓰기(대신 `ask`), 메시지를 대신 보내기, AI에게 물어보기, 인터넷에서 가져오기, 소리, 계산식. 이런 기능이 필요하면 "Dusk 애드온"으로 만들어야 한다고 알려 준다.

**마지막 점검**
- JSON이 맞는가(끝 쉼표·주석 없음). `do`의 id, `key`, `{read.…}`, `{my.…}`, 그림 이름이 모두 파일 안에 있는가. `screen`마다 여는 버튼이 있는가.

## 8. 짧은 예

"비 오는 밤 느낌. 호감도랑 기분이 옆에 보이고 메모도 하고 싶어. 답 끝에 `호감도: 35 / 기분: 설렘`이라고 나와."

```json
{
  "risukit": 1,
  "name": "비 오는 창가",
  "look": {
    "colors": { "bg": "#10161c", "text": "#e6edf2", "accent": "#f0b567" },
    "font": "serif", "size": 17, "talk": "novel", "shape": "soft",
    "fall": { "image": "rain", "count": 10, "size": 22, "speed": "fast" }
  },
  "images": { "rain": "<svg viewBox='0 0 24 24'><path d='M12 2v20' stroke='#8fb0c8' stroke-width='1' stroke-linecap='round' opacity='.6'/></svg>" },
  "read": {
    "love": { "label": "호감도", "kind": "number", "init": "0" },
    "mood": { "label": "기분", "kind": "text" }
  },
  "my": { "memo": { "init": "" } },
  "parts": [
    { "id": "side", "where": "right", "title": "{char.name}", "icon": "heart", "items": [
      { "t": "face", "size": 96 },
      { "t": "bar", "label": "호감도", "value": "{read.love}" },
      { "t": "stat", "label": "기분", "value": "{read.mood|아직 몰라요}" },
      { "t": "line" },
      { "t": "text", "text": "{my.memo|아직 적은 메모가 없어요}", "tone": "sub" },
      { "t": "button", "label": "메모 쓰기", "icon": "pencil", "do": { "ask": "memo", "label": "메모" } }
    ] }
  ]
}
```

`mood`를 text로 읽을 때 `기분: 설렘`이 줄의 끝이어야 "설렘"만 읽힌다. 뒤에 다른 값이 이어지면 그 글까지 함께 읽힌다.
