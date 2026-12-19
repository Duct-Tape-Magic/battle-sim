#!/bin/sh
# The training of the three bots, in rounds of two hours. Each round starts from the champion of the one before, and
# ends with its own check: the champion against the table the round started from, and against the old rivals' best
# table, on 150 worlds each (see tools/bots.ts). Use: sh experiments/day-7/scripts/rounds.sh <rounds> [workers]
cd "$(dirname "$0")/../../.." || exit 1
rounds="${1:-6}"
workers="${2:-14}"
start=players/bots-first.json
round=1
while [ "$round" -le "$rounds" ]; do
  node tools/bots.ts 120 "$workers" "experiments/day-7/round-$round" "$start" players/day-6-final.json > "experiments/day-7/round-$round.log" 2>&1
  start="experiments/day-7/round-$round/final.json"
  round=$((round + 1))
done
