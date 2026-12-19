#!/bin/zsh
# Round 1 of the night of 8 December 2026: two lines side by side, seven workers each, two hours.
cd "$(dirname "$0")/../../.."
node tools/night.ts 120 7 experiments/day-6/round-1-pikes players/day-6-pikes.json > experiments/day-6/round-1-pikes.log 2>&1 &
node tools/night.ts 120 7 experiments/day-6/round-1-rush players/day-6-rush.json > experiments/day-6/round-1-rush.log 2>&1 &
wait
echo "round 1 done $(date)"
