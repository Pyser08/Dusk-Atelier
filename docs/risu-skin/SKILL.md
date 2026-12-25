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

리스는 세 가지가 있다: **리스 본가, 포켓리스(PocketRisu), 리스바드(RisuBard)**. 파일은 한 벌만 만든다. Dusk가 지금 쓰는 리스를 알아보고 그 화면에 맞게 옮겨 입힌다. 그래서 `css`에는 이 문서에 있는 이름표(`.ui-…`)만 쓰고, 리스 본가의 이름(`.risu-…`)을 직접 적지 않는다.

캐릭터에 따라 답 끝에 `호감도: 35`나 `| 기분 | 설렘 |` 같은 상태 글을 붙이기도 한다. 그 값을 읽어 막대나 하트로 보여 줄 수 있다.

## 1. 일하는 순서

1. 사용자의 말에서 **느낌**(색·분위기)과 **필요한 화면**(무엇을 보고 싶은지)을 나눈다.
   그다음 4번의 방법으로 **소재가 되는 물건 하나**를 정하고, 채팅부터 설정까지 모든 화면을 그 물건으로 짓는다. 색만 바꾼 파일은 완성이 아니다.
2. 상태 값을 보여 달라고 했는데 답에 어떤 이름으로 나오는지 모르면 **한 번만** 묻는다. "답 끝에 상태가 어떻게 나오는지 한 줄 붙여 주세요." 값이 대화에 안 나오면 `my`(직접 바꾸는 값)로 만든다. 그 밖에는 묻지 말고 알아서 정한다.
3. 아래 형식대로 파일을 만든다. 파일을 만들 수 있으면 `이름.json`으로 저장하고, 없으면 ```json 상자 하나에 전부 적는다. 줄이거나 "…나머지는 같음"이라고 쓰지 않는다.
4. 8번의 확인 목록을 스스로 점검한다.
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
  "mark": "petal", "screens": { … 4번 … },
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
- **screens**: 화면마다의 생김새. **꼭 적는다.** 안 적으면 색만 다른 똑같은 화면이 나온다. 4번에서 설명한다.
- **mark**: images에 넣은 작은 그림 하나의 이름. 스위치 손잡이, 말 사이 장식, 메뉴 그림의 바탕, 얼굴이나 보내기 버튼의 모양으로 쓰인다. 가운데가 비지 않은 한 덩어리 모양으로, 24×24 칸을 꽉 채워 한두 가지 색으로 그린다.
- **backdrop**: 채팅 뒤 배경 그림. `fit`은 `cover`(꽉) `bottom`(바닥에 깔기) `tile`(무늬). `dim`은 0~0.95, 클수록 그림이 옅다. 글을 읽는 화면이니 `cover`는 0.5 이상으로.
- **fall**: 천천히 떨어지는 장식(꽃잎·눈·별). 그림 하나, `count` 1~16.

## 4. screens — 모든 화면을 이 주제만의 모양으로

### 먼저 물건을 정한다

"판타지", "학교", "로맨스" 같은 갈래로 고르면 누가 만들어도 같은 화면이 나온다. 갈래 말고 **물건**에서 시작한다.

1. 사용자의 말과 캐릭터의 사는 곳·직업·시대에서 손에 잡히는 물건을 세 개 떠올린다. 그중 **맨 처음 떠오른 뻔한 것은 버린다**(판타지의 수첩·양피지, 연애의 하트, 미래의 파란 홀로그램).
2. 고른 물건이 **실제로 어떻게 생겼는지** 묻는다. 여러 개를 어떻게 늘어놓는가? 가장자리는 어떻게 생겼는가? 제목은 어디에 어떻게 찍혀 있는가? 고른 것은 어떻게 표시하는가? 어떤 종이·천·쇠인가?
3. **그 물건은 손으로 어떻게 다루는가**도 묻는다. 손잡이를 당기는가, 레버를 내리는가, 표를 뜯는가? 누르는 곳은 어디에 모여 있는가? 답이 버튼의 모양과 **자리**가 된다.
4. 그 답을 아래 재료로 옮긴다. 일곱 묶음(settings chat input side home window control)을 **모두** 적는다. 색과 테두리만 바꾸고 버튼이 늘 있던 자리에 그대로 있으면 다른 꾸미기와 똑같아 보인다. **자리 재료**(아래에서 ◆ 표시) 가운데 넷 이상을 기본값(목록의 맨 앞)이 아닌 것으로 고른다.
5. 물건에 없는 말은 쓰지 않는다. `heading`, `number`, `notes`, `say`에 그 물건의 말을 적으면 설정 화면까지 이야기의 일부가 된다.

이 설명서의 예나 견본에 나온 조합을 그대로 옮기지 않는다. 같은 사용자가 두 번째 파일을 부탁하면 `item` 그림, `flow`, `frame`, `title`이 첫 파일과 모두 다르게 한다.

**정해진 이름보다 직접 그린 그림이 먼저다.** 아래 재료에 이름이 붙은 모양(`ticket`, `stitch` …)은 물건과 정말 똑같을 때만 쓴다. "그나마 비슷한 것"을 고르면 어울리지 않는다. 실패를 떠올려 놓고 책 모양을 고르는 식이다. 딱 맞는 것이 없으면 `image:이름`으로 그린다.

### 재료

```json
"screens": {
  "settings": { "flow": "grid", "cols": 2, "wide": 140, "tall": 96, "gap": 10, "item": ["image:piece-a", "image:piece-b"], "on": "image:piece-on", "text": "bottom", "ink": "#2a1d14", "heading": "물건의 말로", "tone": "#22303a", "frame": "image:edge", "title": "line", "open": "slide" },
  "chat": { "char": "none", "me": "ticket", "face": "square", "name": "line", "split": "dots", "tools": "wide", "head": "side" },
  "input": { "frame": "box", "send": "square", "say": "출발", "place": "wide", "menu": "strip" },
  "side": { "frame": "line", "gap": 8, "edge": "bite", "head": "image:eave", "headTall": 56, "strip": "card", "face": "square", "row": "image:slat", "chosen": "image:slat-on", "ink": "#2a1d14", "inkOn": "#fff3df", "rail": "top", "tools": "below" },
  "home": { "card": "ticket", "title": "line", "place": "list" },
  "window": { "frame": "line", "title": "tag", "open": "slide", "buttons": "joined" },
  "control": { "button": "point", "tool": "frame", "icon": "sharp", "field": "line", "switch": "thin", "tabs": "chips", "row": "dotted", "bar": "cells" }
}
```

**settings** — 리스 설정 화면. 메뉴 열두 개쯤과 그 내용이 나온다. 메뉴의 모양은 **정해진 것이 없다. 이 물건의 조각을 그려서 메뉴 하나하나로 쓴다.** 꼭 `item`을 그린다.

먼저 정한다: 이 물건에서 "여러 개가 나란히 있고, 그중 하나를 집는 것"은 무엇인가? 반짇고리면 실패, 열쇠 가게면 고리에 걸린 열쇠, 약방이면 약 이름이 적힌 봉지, 아파트면 불 켜진 창. 그것 하나를 SVG로 그리면 메뉴 전체가 그 모양이 된다. (이 네 가지는 생각하는 법을 보인 것이니 그대로 쓰지 않는다.)

- `item` 메뉴 하나의 그림. `"image:이름"` 하나나 여섯 장까지의 목록. 목록이면 차례로 돌아가며 쓰여 색이나 모양이 조금씩 다른 조각이 섞인다
- `on` 고른 메뉴의 그림. 같은 물건이 집혔을 때의 모습(불이 켜짐, 뚜껑이 열림, 앞으로 나옴). 크기와 이름 자리는 `item`과 같게. 없으면 `item`에 빛이 둘러진다
- `flow` 놓는 법: `list` 세로 한 줄, `grid` 여러 칸, `row` 위나 아래에 가로 한 줄(폰에서는 저절로 여러 줄이 된다)
- `at` 자리: `left` `right`. `row`면 `top` `bottom`
- `cols` grid의 칸 수 2~4 · `wide` 하나의 폭 48~300(row는 56~100이 알맞다) · `tall` 높이 44~200 · `gap` 사이 0~32 · `step` 0~40, 하나 걸러 어긋나게 놓는 거리
- `draw` 그림을 놓는 법: `fill` 모양 그대로 가운데에(병·열쇠처럼 찌그러지면 안 되는 물건. 그림의 viewBox를 `wide`×`tall`과 같게 그린다), `edge` 아홉 칸으로 나눠 늘리기(이름표·널빤지처럼 폭에 맞춰 늘어나도 되는 것. `list`는 거의 이것. 아래 '직접 그린 테두리'처럼 그리되 가운데도 칠한다)
- `text` 이름 자리: 그림 위의 `center` `left` `bottom`, 세로로 쓰는 `down`(길쭉한 물건), 그림 밖의 `below` 아래, `side` 오른쪽(`list`나 두 칸에서). 열쇠처럼 글 쓸 자리가 없는 물건은 `below`나 `side`로 한다
- `pad` 이름이 들어갈 자리: 그림 가장자리에서 위·오른쪽·아래·왼쪽으로 띄울 거리 `[28, 4, 40, 4]`(0~80). 그림에서 글이 놓일 곳을 비워 두고 거기에 맞춘다. 가장 긴 이름은 "소리 및 디스플레이"라 두 줄이 되기도 한다. 작은 그림까지 놓으려면 높이가 66px 넘게 남아야 한다(모자라면 이름만 나온다). `down`이면 세로로 104px쯤 비운다
- `ink` 그림 위 이름의 색, `inkOn` 고른 것의 이름 색. 그림의 글 자리와 뚜렷이 구별되는 색으로 꼭 적는다. 그림이 여러 색이면 모두 밝게(또는 모두 어둡게) 맞춘다
- `board` 메뉴 뒤의 받침. 한 칸씩 그려서 옆 칸과 이어진다(걸이 막대, 이어지는 실, 레일). 왼쪽 끝과 오른쪽 끝의 높이를 같게 그리고 svg에 `preserveAspectRatio='none'`을 넣는다
- `icon` 메뉴의 작은 그림: `show` `hide` · `number` 번호 글(12자): `"{n}"`이 숫자 자리, 짧게. 적으면 그림 대신 번호가 나온다 · `count` 숫자 모양: `1` `01` `I` `A` `가` `一`
- `heading` 메뉴 위의 말(14자). "설정" 대신 그 물건의 말로
- `notes` 메뉴마다 한 줄 설명(24자). 이름: bot(AI 모델과 프롬프트) persona(이야기 속의 나) other(기억·음성·그림 AI) screen(화면) lang(언어) access(접근성) module(모듈) plugin(플러그인) account(계정·백업) key(단축키) advanced(고급) thanks(후원자). 무슨 메뉴인지 짐작되는 말로 쓴다. `text`가 `left`나 `side`일 때만 보인다
- `line` `list`의 줄 사이: `none` `thin` `dotted` `dashed` `double`
- `chosen` 고른 것의 표시. 직접 그린 메뉴에서는 `glow`(빛)와 `lift`(떠오름)만 `on` 그림과 함께 쓰이고, 나머지는 옆 목록용이다: `fill` 칠하기, `ribbon` 끝이 갈라진 띠, `outline` 테두리, `underline` 밑줄, `bar` 옆 막대, `glow` 빛, `lift` 떠오름, `marker` 형광펜
- `wrap` 테두리가 감싸는 것: `page` 내용만(메뉴는 바깥 바탕 위에), `all` 메뉴까지 한 장으로
- `tone` 메뉴가 놓이는 바깥 바탕색 `#rrggbb`. 내용과 다른 색을 주면 어두운 책상 위의 밝은 종이처럼 된다. 글자색은 알아서 읽히게 바뀐다
- `point` `tone`을 준 곳에서 쓸 강조색 `#rrggbb`. settings·input·side·window에 쓴다. 안 적으면 `accent`를 읽히게 밝히거나 어둡게 하는데, 짙은 초록 위의 빨강은 분홍이 되는 식으로 색이 달라진다. 짙은 판에는 노랑·크림처럼 그 위에서 원래 잘 보이는 색을 직접 고른다
- `frame` `paper` `title` `open`: 아래 공통 재료

**chat** — `char` 캐릭터 답의 테두리, `me` 내 말의 테두리(둘 다 frame 값. 긴 글을 읽는 곳이라 `none` `line`처럼 조용한 것이 좋을 때가 많다). `face` 얼굴 모양: `soft` `round` `square` `arch` 아치 창, `hex` 육각, `tilt` 비뚤게 붙인 사진, `ring` 고리, `mark` 내 그림 모양. `name` 이름: `plain` `tag` 이름표, `caps` 작고 넓게, `line` 밑줄, `big` 크게. `split` 말과 말 사이: `none` `line` `dots` `wave` `mark`. `paper` 바탕. `drop` true면 첫 글자를 크게(소설·동화)
- ◆ `tools` 말 아래 버튼(고치기·지우기·더 보기)의 자리: `left` `right` `center`, `wide` 폭 전체에 벌려 놓기, `head` 이름 옆, `rail` 글 옆에 세로로, `plate` 따로 붙인 판 위에
- ◆ `roll` 다시 뽑기 화살표 둘: `with` 다른 버튼 옆에, `apart` 반대쪽 끝에, `ends` 양 끝에 하나씩(책장 넘기기). `tools`가 `rail`이면 안 쓰인다
- ◆ `head` 얼굴과 이름: `row` 한 줄, `center` 가운데 크게, `end` 오른쪽, `side` 글 왼쪽에 얼굴만 따로

**input** — `frame`: `pill` `box` `line` 밑줄만, `dashed` `double` `hard` `neon`. `dock` true면 아래 전체가 판, `tone` 그 판만의 바탕색 `#rrggbb`, `fill` 글 쓰는 칸만의 바탕색(글자색은 알아서 읽히게 바뀐다). `send` 보내기 버튼 모양: `circle` `square` `cut` `mark`. `say` 화살표 대신 쓸 말(2자까지: "전송", "주문")
- ◆ `place` 보내기와 ＋의 자리: `inside` 칸 안 양 끝, `right` 둘 다 오른쪽, `swap` 좌우 바꿈, `outside` 칸 밖, `stack` 칸 아래에 버튼 줄, `crown` 칸 위 가운데에 걸친 큰 보내기, `wide` 칸 아래에 폭 전체 보내기(`say`와 잘 어울린다)
- ◆ `menu` ＋를 누르면 나오는 것: `list` 세로 목록, `grid` 그림 세 칸, `strip` 가로 한 줄, `sheet` 폭 전체 두 칸

**side** — 옆 목록(봇 얼굴 줄 + 채팅 목록 판). 늘 보이는 가장 큰 면이라 **판의 모양까지** 이 물건으로 만든다. 색만 바꾼 네모 판으로 두지 않는다. 먼저 정한다: 이 물건에서 "늘 옆에 세워 두고 이름을 찾아보는 것"은 무엇이고, 그것의 위·옆·아래 끝은 어떻게 생겼는가?
- `frame` 판의 테두리(frame 값, `image:이름`도 된다) · `gap` 화면 끝과 판 사이 0~28. 0이면 화면에 붙고, 띄우면 떠 있는 물건이 된다
- `edge` 채팅 쪽 옆선: `straight` `wave` 물결, `zigzag` 톱니, `bite` 오목하게 파임, `holes` 구멍 줄, `slant` 접힌 아래 모서리. 그림자도 함께 깎이니 `frame`은 `none` `line` `double`과 쓴다
- `head` `tail` 판의 **맨 위와 맨 아래에 놓이는 그림**(지붕, 걸이, 받침처럼 판의 윤곽을 바꾸는 것). 폭 전체에 펴지고 목록을 내려도 제자리에 있다. `headTall` `tailTall` 높이 24~140. 그림은 `viewBox='0 0 384 높이'`에 그리고 svg에 `preserveAspectRatio='none'`을 넣는다. 비워 둔 곳으로는 바깥 바탕이 보여서 위아래 끝이 네모가 아니게 된다. 폰에서는 저절로 낮아진다. `frame`이 `image:`면 안 쓰인다
- `heading` 목록 위의 말(14자)과 `title` 그 모양: `left` `center` `line` `band` `tag` `stamp` `huge`
- `strip` 얼굴 줄의 모양: `bar` 화면에 붙은 줄, `capsule` 떠 있는 알약, `card` 떠 있는 카드, `open` 바탕 없이, **`image:이름`** 직접 그린 테두리 · `stripTone` 얼굴 줄만의 바탕색 `#rrggbb`
- `row` 채팅 줄: `plain` `thin` `dotted` `card` `folder`, **`image:이름`** 직접 그린 줄(이름표·책등처럼. 아홉 칸으로 나눠 늘리니 가운데도 칠한다) · `chosen` 고른 줄: 위 `chosen` 값이나 `image:이름` · `ink` 줄 이름의 색, `inkOn` 고른 줄 이름의 색(그림을 쓰면 꼭 적는다)
- `face` 얼굴(chat과 같은 값) · `tone` 판의 바탕색 · `paper` · `open` 열릴 때
- 판의 폭은 정하지 않는다. 사람이 리스 설정에서 고른 폭이 그대로 쓰인다
- ◆ `rail` 봇 얼굴 줄: `left` `right` `top` `bottom`. `right`는 PC에서 목록과 채팅 사이에 끼어 어색하니 까닭이 있을 때만 · ◆ `new` 새 채팅 버튼: `top` `bottom` `corner` 작게 오른쪽 · ◆ `tabs` 채팅/캐릭터 탭: `top` `bottom` · ◆ `foot` 내보내기 줄과 토글: `bottom` `top` · ◆ `tools` 고른 채팅의 버튼: `inline` 이름 옆, `below` 이름 아래 한 줄

**home** — `card`(frame 값) `title` `paper`. ◆ `place` 카드 놓기: `grid` `list` 한 줄에 하나, `three` 세 칸, `stagger` 엇갈리게

**window** — 확인 창과 메뉴, 내가 만든 판. `frame` `title` `tone` `paper` `open`. ◆ `buttons` 창의 버튼: `even` 반반, `stack` 위아래로, `end` 작게 오른쪽, `center` 작게 가운데, `joined` 붙여서

**control** — 모든 화면의 버튼과 칸. 내가 만든 부품에도 함께 입혀진다.
- `button`: **`image:이름`** 직접 그린 버튼 테두리가 먼저다(아래 '직접 그린 테두리'와 같은 법으로 그리되 장식을 굵고 단순하게). 물건의 버튼이 정말 그렇게 생겼을 때만: `flat` `outline` `pill` `raised` 눌리는 두께, `cut` 잘린 모서리, `ticket` 양옆이 파임, `bevel` 옛날 컴퓨터, `line`, `leaf` 나뭇잎처럼 두 모서리만 둥글게, `point` 양 끝이 뾰족하게, `stitch` 안쪽에 바느질, `bracket` 네 귀퉁이 꺾쇠, `double` 겹테, `slab` 왼쪽에 굵은 띠, `plate` 못 박은 쇠판, `tab` 위만 둥근 색인표
- `tool` 연필·휴지통·＋ 같은 **작은 그림 버튼의 바탕**: `bare` 없음, `dot` `square` `ring` `frame` `key` 자판, `diamond` 마름모, `mark` 내 그림, **`image:이름`** 직접 그린 것(정사각형. 가운데에 그림이 놓이니 가운데는 비운다)
- `icon` 그림의 선: `line` `thin` 가늘게, `bold` 굵게, `sharp` 각지게, `duo` 옅게 채워서, `dash` 끊어서
- `icons` **작은 버튼의 그림을 직접 그린 것으로** 바꾼다: `"icons": { "edit": "brush", "send": "crane" }`(버튼 이름: images의 이름). 24×24 칸에 한 덩어리로 또렷하게 그린다. 모양만 쓰이고 색은 글자색을 따른다. 무슨 버튼인지 알아볼 수 있어야 한다(연필 자리에 붓은 되지만 꽃은 안 된다). 버튼 이름: send plus list(옆 목록 열기) edit del more prev next copy trans tts mark branch marks(책갈피 목록) save load folder menu go shot file sug close, 설정 메뉴는 bot persona other screen access module plugin account key advanced thanks
- `field` 글 쓰는 칸: `fill` `line` `box` `dashed` `sunken` 파인 칸 · `switch`: `pill` `square` `thin` 얇은 레일, `lamp` 켜지는 불, `mark` 손잡이에 내 그림
- `tabs`: `pill` `line` `folder` `box` `chips` · `row` 켜고 끄는 줄: `card` `line` `dotted` `box` `plain` · `bar` 막대: `round` `square` `cells` 칸칸이, `stripe` 사선, `thin`

**공통 재료**
- `frame` 테두리: `none` `sheet` 둥글게 떠 있는 종이, `line` `double` `bracket` 네 귀퉁이 꺾쇠, `hard` 굵은 테두리와 딱딱한 그림자, `window` 위에 색 띠, `stack` 겹친 종이, `neon` `cut` 잘린 모서리, `ticket` 양옆 구멍, `scallop` 물결 가장자리, `torn` 뜯긴 가장자리, **`image:이름`** 직접 그린 테두리
- `paper` 바탕 무늬: `plain` `lines` 줄 노트, `grid` 모눈, `dots` `stripes` `check`, **`image:이름`** 직접 그린 무늬(이어 붙여도 어색하지 않은 정사각형)
- `title` 제목: `left` `center` `rule` 양옆 선과 mark, `line` 밑줄, `band` 띠, `tag` 꼬리표, `stamp` 비스듬한 도장, `huge` 아주 크게
- `open` 열릴 때: `rise` `slide` `turn` 책장, `drop` `zoom` `unfold` `fade` `none`

**직접 그린 테두리**가 가장 세상에 하나뿐인 모양이 된다. 물건의 가장자리가 위 목록에 없으면 그린다. `<svg viewBox='0 0 90 90'>`을 가로세로 셋으로 나눈다고 생각하고, 모서리 네 칸(30×30)에는 장식, 변의 네 칸에는 이어 붙일 무늬를 그리고, 가운데 칸은 비운다. 밧줄, 자개, 필름 구멍, 덩굴, 못 박은 철판이 모두 된다.

### 서로 어울리게

- 한 물건에서 나온 것끼리 섞는다. 찢어진 종이(`torn`)와 네온(`neon`)이 한 파일에 있으면 물건이 둘이라는 뜻이다.
- 자리도 한 물건에서 나와야 한다. 책이면 책장 넘기는 화살표가 양 끝에(`roll: ends`), 계기판이면 버튼이 아래 판에 모여 있다(`tools: plate`, `place: stack`). 이유 없이 섞지 않는다.
- 같은 테두리를 일곱 군데에 다 쓰지 않는다. 가장 특별한 것은 설정이나 창에 한 번, 나머지는 그보다 조용하게.
- `huge`, `band`, `stamp`처럼 센 제목은 한 종류만.

## 5. layout — 원래 버튼의 자리와 순서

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
- 버튼의 자리는 4번의 ◆ 재료로 정한다. `layout`은 사용자가 왼손·오른손이나 순서, 숨기기를 말했을 때만 적는다. `hand`와 `input.place`를 함께 쓰면 `place`가 이긴다.

## 6. images — 그림

이름(영어 소문자·숫자·-)에 **SVG 글**이나 `data:image/png;base64,…`(jpeg·webp·gif·avif도)를 적는다. 인터넷 주소는 못 쓴다. SVG는 직접 그려 넣으면 된다.

- SVG는 `<svg viewBox="…">…</svg>` 안에 도형·path·그라데이션만. `script` `style` `image` `use` `a` 움직임 태그는 못 쓴다. `url(#아이디)`는 된다.
- JSON 안이라 속성 따옴표는 홑따옴표로 쓰면 편하다: `"<svg viewBox='0 0 24 24'><path fill='#f7b9c8' d='…'/></svg>"`
- 40장까지, 한 장 400KB, 모두 1000KB까지. 배경 SVG는 점과 도형을 줄여 가볍게.

## 7. parts — 새 화면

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

screens로 안 되는 이 주제만의 장식을 더한다. 짧게. 색은 변수로 쓴다: `--dn-ac` 강조, `--dn-on` 강조 위 글자, `--dn-c` 판, `--dn-r` 칸, `--dn-hi` 고른 것, `--dn-s` 흐린 글자, `--risu-theme-bgcolor` 바탕, `--risu-theme-textcolor` 글자, `--risu-theme-borderc` 선, `--dk-img-이름` 그림, `--dk-rad` 모서리.

- 내가 만든 블록: `class`에 `ticket`이라고 적었으면 `.dk-x-ticket`
- 리스 화면은 이름표로 부른다. `:hover` `:active` `::before` `::after`를 붙일 수 있다:
  설정 `.ui-set` `.ui-set-box` `.ui-set-menu` `.ui-set-item` `.ui-set-on`(고른 것) `.ui-set-icon` `.ui-set-page` `.ui-set-title` `.ui-set-label` · 공통 `.ui-field` `.ui-button` `.ui-tabs` `.ui-tab` `.ui-tab-on` `.ui-switch` `.ui-switch-on` `.ui-row` `.ui-fold` `.ui-panel` · 채팅 `.ui-char` `.ui-me` `.ui-bubble` `.ui-face` `.ui-name` `.ui-text` `.ui-tool` · 입력 `.ui-bar` `.ui-input` `.ui-send` `.ui-plus` · 메뉴 `.ui-menu` `.ui-menu-item` · 옆 목록 `.ui-side` `.ui-side-list`(목록 판) `.ui-side-rail` `.ui-side-face` `.ui-side-new` `.ui-side-row` `.ui-side-on` · 홈과 창 `.ui-home` `.ui-home-title` `.ui-card` `.ui-window` `.ui-window-title`
- 이름표에는 색·배경·테두리·그림자·글자·모서리(border-radius)·`padding`(60px까지)·`transition`과 작은 `transform`(기울이기 12deg, 옮기기 16px, 크기 0.85~1.2)만 쓴다. 자리와 크기, 숨기기, `clip-path`, `mask`, `animation`은 안 된다. `::before`와 `::after`는 자유롭게 꾸민다(그림은 `background: var(--dk-img-이름)`). 다만 번호·한 줄 설명·보내기 말이 거기에 그려지니 `content`를 덮어쓰지 않게 조심한다.
- 예: `.ui-set-title::after{content:"";display:block;height:12px;background:var(--dk-img-rope) 0 50%/48px repeat-x}` `.ui-set-item:hover{transform:rotate(-1.5deg)}`
- 채팅을 더 자세히: `.dn-char`(답) `.dn-user`(내 말) 안의 `.dn-h`(이름 줄) `.dn-a`(얼굴) `.dn-n`(이름) `.dn-b`(글 상자) `.chattext`(글)
- 입력 칸 `.risu-chat-input-bar>textarea`, 옆 목록 `.sidebar-layout-slot`
- 렉이 안 생기게: `:has(...)`와 `*`는 되도록 쓰지 않는다. 특히 채팅을 감싸는 큰 칸에 `:has`를 걸면 답이 한 글자 늘 때마다 화면 전체를 다시 계산한다. `backdrop-filter`와 끝없이 도는 움직임도 한두 곳만.

못 쓰는 것(파일이 통째로 거절된다): `url()` `@import` `@font-face`, 규칙 안의 규칙, 리스 화면을 숨기거나(`display:none`, `opacity:0`) 못 누르게 하는 것, css로 리스 버튼 옮기기. 자기가 만든 `.dk-x-…`는 자유롭게 쓴다.

## 8. 보기 좋고 편하게 — 내기 전에 확인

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

**세상에 하나뿐인가**
- 색을 모두 회색으로 바꿔도 무슨 주제인지 보이는가? 안 보이면 색만 바꾼 것이다. `item`과 `frame`을 다시 그린다.
- 설정 메뉴가 고른 물건으로 보이는가? 이름을 가려도 무엇인지 알아볼 수 있고, `heading`의 말과 그림이 같은 물건인가.
- ◆ 자리 재료를 넷 이상 기본값이 아닌 것으로 골랐는가. 화면에서 글자를 모두 지워도 버튼이 놓인 모습만으로 다른 꾸미기와 구별되는가.
- `control`에 `button`과 `tool`을 모두 적었는가. `icons`로 직접 그린 그림을 셋 이상 넣었는가.
- `screens`의 일곱 묶음을 모두 적었는가. 그중 직접 그린 그림(`mark`나 `image:`)이 적어도 하나 쓰였는가.
- "이 갈래면 다들 이렇게 하지" 싶은 조합인가? 그러면 물건을 바꾼다.

**마지막 점검**
- JSON이 맞는가(끝 쉼표·주석 없음). `do`의 id, `key`, `{read.…}`, `{my.…}`, 그림 이름이 모두 파일 안에 있는가. `screen`마다 여는 버튼이 있는가.

## 9. 짧은 예

"비 오는 밤 느낌. 호감도랑 기분이 옆에 보이고 메모도 하고 싶어. 답 끝에 `호감도: 35 / 기분: 설렘`이라고 나와."

```json
{
  "risukit": 1,
  "name": "비 오는 창가",
  "look": {
    "colors": { "bg": "#10161c", "text": "#e6edf2", "accent": "#f0b567" },
    "font": "serif", "size": 17, "talk": "novel", "shape": "soft", "mark": "drop",
    "screens": {
      "settings": { "flow": "grid", "cols": 2, "at": "right", "wide": 132, "tall": 104, "gap": 12, "item": "image:dark", "on": "image:lit", "text": "bottom", "pad": [10, 8, 20, 8], "ink": "#dce7ef", "inkOn": "#2b1a05", "heading": "불 켜진 창", "tone": "#0b1015", "frame": "image:pane", "title": "line", "open": "fade" },
      "chat": { "char": "none", "me": "line", "face": "arch", "name": "caps", "split": "mark", "head": "center", "tools": "center" },
      "input": { "frame": "line", "send": "mark", "place": "outside", "menu": "sheet" },
      "side": { "frame": "image:pane", "gap": 10, "heading": "불 켜진 방들", "title": "center", "strip": "open", "face": "arch", "row": "thin", "chosen": "bar", "tone": "#0b1015", "rail": "bottom" },
      "home": { "card": "line", "title": "line", "place": "list" },
      "window": { "frame": "image:pane", "title": "center", "open": "fade", "buttons": "stack" },
      "control": { "button": "image:pane", "tool": "ring", "icon": "thin", "icons": { "list": "sash", "plus": "drip", "more": "beads" }, "field": "line", "switch": "lamp", "tabs": "line", "row": "line", "bar": "thin" }
    },
    "fall": { "image": "rain", "count": 10, "size": 22, "speed": "fast" }
  },
  "images": {
    "dark": "<svg viewBox='0 0 132 104'><path fill='#3a4a58' d='M8 2h116v92H8z'/><path fill='#1b2833' d='M14 8h104v80H14z'/><path stroke='#3a4a58' stroke-width='3' d='M66 8v34M14 42h104'/><path fill='#54687a' d='M2 92h128v10H2z'/></svg>",
    "lit": "<svg viewBox='0 0 132 104'><path fill='#3a4a58' d='M8 2h116v92H8z'/><path fill='#ffd48a' d='M14 8h104v80H14z'/><path stroke='#c98f3c' stroke-width='3' d='M66 8v34M14 42h104'/><path fill='#54687a' d='M2 92h128v10H2z'/></svg>",
    "sash": "<svg viewBox='0 0 24 24'><path d='M3 2h18v20H3zM6 5v6h5V5zM13 5v6h5V5zM6 13v6h5v-6zM13 13v6h5v-6z' fill-rule='evenodd'/></svg>",
    "drip": "<svg viewBox='0 0 24 24'><path d='M10.5 3h3v7.5H21v3h-7.5V21h-3v-7.5H3v-3h7.5z'/></svg>",
    "beads": "<svg viewBox='0 0 24 24'><path d='M12 2q4 5 0 6-4-1 0-6zM12 9q4 5 0 6-4-1 0-6zM12 16q4 5 0 6-4-1 0-6z'/></svg>",
    "drop": "<svg viewBox='0 0 24 24'><path fill='#f0b567' d='M12 1c5 7 8 10 8 14a8 8 0 0 1-16 0c0-4 3-7 8-14z'/></svg>",
    "pane": "<svg viewBox='0 0 90 90'><path fill='#2a3743' d='M0 0h90v90H0zM22 22v46h46V22z' fill-rule='evenodd'/><path fill='none' stroke='#6f8596' stroke-width='2' d='M5 5h80v80H5zM18 18h54v54H18z'/><path fill='#f0b567' d='M9 9h6v6H9zM75 9h6v6h-6zM9 75h6v6H9zM75 75h6v6h-6z'/></svg>",
    "rain": "<svg viewBox='0 0 24 24'><path d='M12 2v20' stroke='#8fb0c8' stroke-width='1' stroke-linecap='round' opacity='.6'/></svg>"
  },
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

비 오는 밤에서 맨 처음 떠오르는 우산과 구름은 버리고 **불 켜진 창틀**을 물건으로 골랐다. 그래서 테두리는 직접 그린 창틀이고, 설정 메뉴는 건물의 창문이고, 고른 창에만 불이 켜진다. 창문을 여닫듯 보내기와 ＋는 칸 밖 양옆에 서 있다. 이 조합은 이 예만의 것이니 옮겨 쓰지 않는다.

`mood`를 text로 읽을 때 `기분: 설렘`이 줄의 끝이어야 "설렘"만 읽힌다. 뒤에 다른 값이 이어지면 그 글까지 함께 읽힌다.
