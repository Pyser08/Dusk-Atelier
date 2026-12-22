# 디자인 지침

Dusk Atelier만이 아니라 화면을 만드는 모든 프로젝트에 쓰는 공통 기준이에요. Dusk 전용 규칙(`HandOff/UI-STYLE.md` 등)과 다르면 Dusk 규칙이 우선이에요.

- [DESIGN-GUIDE.md](DESIGN-GUIDE.md): 기본 디자인 지침. 간격, 화면 모양, 글자, 색, 움직임, 확인 목록
- [skills/ios-motion](skills/ios-motion/SKILL.md): iOS다운 움직임을 만드는 Claude Code 스킬. Emil Kowalski의 `apple-design`과 `choreograph`(MIT)를 합치고 고쳤어요. 원저작자 표시는 [LICENSE](skills/ios-motion/LICENSE)에 있어요.

## 스킬 설치

저장소 맨 위 폴더에서 실행해요.

```bash
mkdir -p ~/.claude/skills && cp -R docs/design/skills/ios-motion ~/.claude/skills/
```

## 화면 작업에 항상 쓰는 것

| 할 일 | 쓰는 것 |
|---|---|
| 움직임, 손동작, 재질 | ios-motion, [motion](https://github.com/motiondivision/motion) |
| 기본 부품과 아이콘 | [shadcn/ui](https://github.com/shadcn-ui/ui), [radix](https://github.com/radix-ui/primitives), [lucide](https://github.com/lucide-icons/lucide) |
| 중요한 순간의 효과 | [magicui](https://github.com/magicuidesign/magicui) |
| 소개 페이지 구성 | [taste-skill](https://github.com/Leonxlnx/taste-skill) |
| 다듬기와 확인 | [impeccable](https://github.com/pbakaus/impeccable), [playwright](https://github.com/microsoft/playwright) |

React를 쓰지 않는 화면에는 부품 대신 모양과 원칙만 옮겨요.
