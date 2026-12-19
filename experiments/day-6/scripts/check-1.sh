#!/bin/zsh
# Check 1 of the night of 8 December: each round 1 final against its start and the panel, then the two finals against each other.
cd "$(dirname "$0")/../../.."
zsh experiments/day-6/scripts/check.sh round-1-pikes experiments/day-6/round-1-pikes/final.json players/day-6-pikes.json
zsh experiments/day-6/scripts/check.sh round-1-rush experiments/day-6/round-1-rush/final.json players/day-6-rush.json
{
  echo "ROUND 1 FINALS: pikes line (first) against rush line (second), 400 games, small, 4 nations"
  node tools/duel.ts experiments/day-6/round-1-pikes/final.json experiments/day-6/round-1-rush/final.json 400 14 small 4 | tail -2
} > experiments/day-6/check-round-1-finals.txt 2>&1
