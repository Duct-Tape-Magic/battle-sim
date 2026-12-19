#!/bin/zsh
# Round 3 of the night of 8 December: one line from round 2's champion, eight cores, 85 minutes.
cd "$(dirname "$0")/../../.."
node tools/night.ts 85 8 experiments/day-6/round-3 experiments/day-6/round-2-near/final.json > experiments/day-6/round-3.log 2>&1
echo "round 3 done $(date)"
