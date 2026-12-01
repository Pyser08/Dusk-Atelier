#!/bin/bash
# LoCoMo 기준선 + 충분성 검사(--followup) 비교. 대화 0·1, 한국어, 기억 블록만 답하기, 토큰 절약 끔(지난 82.8%와 같은 조건)
cd "$(dirname "$0")/../.." || exit 1
mkdir -p tools/locomo/runs
for c in 0 1; do
  NODE_USE_ENV_PROXY=1 node tools/locomo/run.mjs --data ../locomo10.json --out tools/locomo/runs/c$c-base --conv $c --lang ko --memOnly 1 --embed 1 --skipBase 1 --inject '{"saver":false}' || exit 1
  rm -rf tools/locomo/runs/c$c-fu && cp -r tools/locomo/runs/c$c-base tools/locomo/runs/c$c-fu
  NODE_USE_ENV_PROXY=1 node tools/locomo/run.mjs --data ../locomo10.json --out tools/locomo/runs/c$c-fu --conv $c --lang ko --memOnly 1 --embed 1 --skipBase 1 --phase qa --followup 1 --inject '{"saver":false}' || exit 1
done
