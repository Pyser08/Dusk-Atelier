#!/bin/bash
# A: 회상 천장 재기 — 원문 조각 12개/1500토큰 → 24개/3000토큰. 대화 0번 기록(c0-base)을 복사해 답하기만 다시 한다.
[ -f "$HOME/.config/dusk-locomo.env" ] && set -a && . "$HOME/.config/dusk-locomo.env" && set +a   # 키 파일(있으면): OPENROUTER_API_KEY=… / VOYAGE_API_KEY=…
# 1) 근거 포함률(hitOnly, 임베딩만) 기준선·넓힘  2) 넓힘으로 실제 답하기·채점
cd "$(dirname "$0")/../.." || exit 1
R=tools/locomo/runs; BASE='{"saver":false}'; WIDE='{"saver":false,"rawPicks":24,"rawTokens":3000}'
COMMON="--data ../locomo10.json --conv 0 --lang ko --memOnly 1 --embed 1 --skipBase 1 --phase qa"
for n in hit-base hit-wide wide; do rm -rf $R/c0-$n; cp -r $R/c0-base $R/c0-$n; rm -f $R/c0-$n/summary-0.json $R/c0-$n/qa-0.json; done
NODE_USE_ENV_PROXY=1 node tools/locomo/run.mjs $COMMON --out $R/c0-hit-base --hitOnly 1 --inject "$BASE" || exit 1
NODE_USE_ENV_PROXY=1 node tools/locomo/run.mjs $COMMON --out $R/c0-hit-wide --hitOnly 1 --inject "$WIDE" || exit 1
NODE_USE_ENV_PROXY=1 node tools/locomo/run.mjs $COMMON --out $R/c0-wide --inject "$WIDE" || exit 1
