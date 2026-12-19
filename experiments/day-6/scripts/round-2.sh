#!/bin/zsh
# Round 2 of the night of 8 December: two lines from round 1's pikes-first champion, six cores each for two hours.
# One changes its numbers by the usual share of their range, the other by two and a half times as much.
cd "$(dirname "$0")/../../.."
node tools/night.ts 120 6 experiments/day-6/round-2-near experiments/day-6/round-1-pikes/final.json > experiments/day-6/round-2-near.log 2>&1 &
NIGHT_NUDGE=0.3 node tools/night.ts 120 6 experiments/day-6/round-2-wide experiments/day-6/round-1-pikes/final.json > experiments/day-6/round-2-wide.log 2>&1 &
wait
echo "round 2 done $(date)"
