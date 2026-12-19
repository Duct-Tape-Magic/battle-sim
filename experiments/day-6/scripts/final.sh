#!/bin/zsh
# The last checks of the night of 8 December: round 3's final table against round 2's and the panel, against round 1's,
# and whether the nation that gets ahead stays ahead.
cd "$(dirname "$0")/../../.."
zsh experiments/day-6/scripts/check.sh round-3 experiments/day-6/round-3/final.json experiments/day-6/round-2-near/final.json 14
{
  echo "ROUND 3 FINAL against round 1's champion, 400 games, small, 4 nations"
  node tools/duel.ts experiments/day-6/round-3/final.json experiments/day-6/round-1-pikes/final.json 400 14 small 4 | tail -2
  echo "THE LEADER, round 3's final table in every seat"
  node experiments/day-6/scripts/lead.ts experiments/day-6/round-3/final.json 42 14
} > experiments/day-6/check-final.txt 2>&1
echo "final checks done $(date)"
