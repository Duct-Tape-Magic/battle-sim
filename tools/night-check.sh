#!/bin/zsh
# The check after a round of the night trainer (tools/night.ts):
#
#   zsh tools/night-check.sh <folder of the round> <the table the round started from> [the first table of the run]
#
# It prints the round's report, then sets the round's final table against
# the table it started from, the run's first table (the night's, unless
# another is named) and the old Marshal, with four nations and with six;
# against itself with the light tactics and the readiness to attack stacks
# switched off; and counts where its units stand.

cd "$(dirname "$0")/.."
folder=$1
start=$2
final=$folder/final.json
first=${3:-players/night-start.json}
score() { tail -3 | sed -n '2p;3p' | sed 's/^ *//' }

echo "=== THE REPORT"
cat $folder/report.txt

echo
echo "=== THE FINAL TABLE AGAINST THE TABLE IT STARTED FROM, 400 games, four nations"
node tools/duel.ts $final $start 400 14 | score
if [[ $start != $first ]]; then
  echo "=== AGAINST THE RUN'S FIRST TABLE, 400 games, four nations"
  node tools/duel.ts $final $first 400 14 | score
fi
echo "=== AGAINST THE RUN'S FIRST TABLE, 120 games, six nations on standard worlds"
node tools/duel.ts $final $first 120 14 standard 6 | score
echo "=== AGAINST THE MARSHAL, 400 games, four nations"
node tools/duel.ts $final marshal 400 14 | score
echo "=== AGAINST THE MARSHAL, 120 games, six nations on standard worlds"
node tools/duel.ts $final marshal 120 14 standard 6 | score

echo
echo "=== THE FINAL TABLE AGAINST ITSELF WITH ONE LIGHT TACTIC OFF, 400 games each (above 0.500: the tactic helps)"
for off in fieldGuards guardNear+guardQuiet stackShy settlersShy boldAtStack all; do
  node -e "
    const fs = require('node:fs')
    const book = JSON.parse(fs.readFileSync('$final', 'utf8'))
    const names = '$off' === 'all' ? ['fieldGuards', 'guardNear', 'guardQuiet', 'stackShy', 'settlersShy', 'boldAtStack'] : '$off'.split('+')
    for (const name of names) book[name] = 0
    fs.writeFileSync('$folder/without.json', JSON.stringify(book))
  "
  echo "--- without $off"
  node tools/duel.ts $final $folder/without.json 400 14 | score
done

echo
echo "=== WHERE ITS UNITS STAND"
node tools/roles.ts $final 24
