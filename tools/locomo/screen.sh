#!/bin/bash
# 근거 포함률(hitOnly, 임베딩만)로 주입 예산 설정 여러 개를 싸게 거른다. 대화 0번 기록(c0-base)을 복사해 쓴다.
# 사용: bash tools/locomo/screen.sh 이름 '{"rawPicks":20,...}' [이름 '{...}' ...]
[ -f "$HOME/.config/dusk-locomo.env" ] && set -a && . "$HOME/.config/dusk-locomo.env" && set +a
cd "$(dirname "$0")/../.." || exit 1
R=/Users/home/dev/Dusk-Atelier/tools/locomo/runs; C=${CONV:-0}
while [ $# -ge 2 ]; do
  n=$1; cfg=$2; shift 2
  rm -rf $R/c$C-h-$n; cp -r $R/c$C-base $R/c$C-h-$n; rm -f $R/c$C-h-$n/summary-$C.json $R/c$C-h-$n/qa-$C.json
  NODE_USE_ENV_PROXY=1 node tools/locomo/run.mjs --data /Users/home/dev/locomo10.json --conv $C --lang ko --memOnly 1 --embed 1 --skipBase 1 --phase qa --out $R/c$C-h-$n --hitOnly 1 --inject "$cfg" 2>&1 | tail -1 | sed "s/^/$n /"
done
