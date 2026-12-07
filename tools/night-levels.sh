#!/bin/zsh
# Tables for difficulty levels between the 1.0 table and a champion of the
# night trainer, and how each does against today's levels:
#
#   zsh tools/night-levels.sh <the champion's table> <folder for the tables>
#
# It makes the candidates below with tools/blend.ts and sets each against
# today's level 3 and the Marshal (level 5), with four nations and with six.
# Which five become the levels is chosen from that by hand.

cd "$(dirname "$0")/.."
champion=$1
folder=$2
mkdir -p $folder
score() { grep -o 'held: [0-9.]*' | tail -1 | cut -c7- }

# The candidates: the numbers part of the way from the 1.0 table, without the weapons it makes for...
node tools/blend.ts base $champion 0.35 $folder/numbers-35.json plain
node tools/blend.ts base $champion 0.7 $folder/numbers-70.json plain
node tools/blend.ts base $champion 1 $folder/numbers-100.json plain
# ...and all the numbers with a shorter list of weapons.
node -e "
  const fs = require('node:fs')
  const book = JSON.parse(fs.readFileSync('$champion', 'utf8'))
  const goals = book.goals ?? []
  fs.writeFileSync('$folder/goals-1.json', JSON.stringify({ ...book, goals: ['lance'] }, null, 2))
  fs.writeFileSync('$folder/goals-2.json', JSON.stringify({ ...book, goals: goals.slice(0, 2) }, null, 2))
  fs.writeFileSync('$folder/champion.json', JSON.stringify(book, null, 2))
"

echo
echo "TABLE                 against level 3     against the Marshal     level 3, six nations     the Marshal, six nations"
for name in numbers-35 numbers-70 numbers-100 goals-1 goals-2 champion; do
  a=$(node tools/duel.ts $folder/$name.json 3 400 14 | score)
  b=$(node tools/duel.ts $folder/$name.json marshal 400 14 | score)
  c=$(node tools/duel.ts $folder/$name.json 3 120 14 standard 6 | score)
  d=$(node tools/duel.ts $folder/$name.json marshal 120 14 standard 6 | score)
  printf "%-22s%-20s%-24s%-25s%s\n" $name $a $b $c $d
done
echo "(400 games with four nations on small worlds, 120 with six on standard worlds. 0.500 is even.)"
