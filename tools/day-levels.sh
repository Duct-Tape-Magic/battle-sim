#!/bin/zsh
# Candidates for the medium player, between the 1.0 table (the easy player)
# and a champion of the trainer (the hard player), and how each stands
# between the two:
#
#   zsh tools/day-levels.sh <the hard player's table> <folder for the tables>
#
# It makes the candidates with tools/blend.ts (the numbers part of the way
# from the 1.0 table to the champion, with no weapons to make for or with
# lances only) and adds earlier stages of the training: the old Marshal, the
# table the night started from and the champion of the night's first round.
# Each plays the easy player and the hard player, 400 games with four
# nations. The medium player is chosen from that by hand: about as far
# ahead of the easy one as it is behind the hard one.

cd "$(dirname "$0")/.."
hard=$1
folder=$2
mkdir -p $folder
score() { grep -o 'held: [0-9.]*' | tail -1 | cut -c7- }

for share in 35 50 60 70 85; do
  node tools/blend.ts base $hard 0.$share $folder/numbers-$share.json plain
  node -e "
    const fs = require('node:fs')
    const book = JSON.parse(fs.readFileSync('$folder/numbers-$share.json', 'utf8'))
    fs.writeFileSync('$folder/numbers-$share-lance.json', JSON.stringify({ ...book, goals: ['lance'] }, null, 2))
  "
done
node tools/blend.ts marshal marshal 1 $folder/old-marshal.json
cp players/night-start.json $folder/night-start.json
cp experiments/night-1/final.json $folder/night-1.json

echo "TABLE                 against the easy player     the hard player against it"
for name in numbers-35 numbers-35-lance numbers-50 numbers-50-lance numbers-60 numbers-60-lance numbers-70 numbers-70-lance numbers-85 numbers-85-lance old-marshal night-start night-1; do
  a=$(node tools/duel.ts $folder/$name.json base 400 14 | score)
  b=$(node tools/duel.ts $hard $folder/$name.json 400 14 | score)
  printf "%-22s%-28s%s\n" $name $a $b
done
echo "The hard player against the easy player: $(node tools/duel.ts $hard base 400 14 | score)"
echo "(400 games with four nations on small worlds. 0.500 is even.)"
