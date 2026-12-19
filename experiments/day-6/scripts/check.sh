#!/bin/zsh
# The check after a round of the night of 8 December 2026. Four nations only.
#   zsh experiments/day-6/scripts/check.sh <label> <final table> <the table it started from> [workers]
cd "$(dirname "$0")/../../.."
label=$1; final=$2; start=$3; w=${4:-14}
score() { tail -2 | sed 's/^ *//' }
{
  echo "=== $final against the table it started from ($start), 400 games"
  node tools/duel.ts $final $start 400 $w small 4 | score
  for other in players/day-6-pikes.json players/day-6-rush.json experiments/day-4/final.json players/day-6-held-4.json; do
    [[ $other == $start ]] && continue
    echo "=== against $other, 200 games"
    node tools/duel.ts $final $other 200 $w small 4 | score
  done
  echo "=== when and with what weapons its games end, every seat the same, 120 games"
  node experiments/day-6/scripts/eras.ts 120 $w $final
  echo "=== what its nations look like, every seat the same, 42 games"
  node experiments/day-6/scripts/now.ts $final 42 $w
} > experiments/day-6/check-$label.txt 2>&1
echo "check $label done $(date)"
