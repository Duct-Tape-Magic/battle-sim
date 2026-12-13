#!/bin/zsh
# Play a list of variants from a copy of the source as it stands now, so the source can be edited meanwhile.
# Use: tools/war/batch.sh <copy-name> <games> "<name> key=value ..." ["<name> ..." ...]      (SIZE and NATIONS as in try.sh)
root=$(pwd); snap=${TMPDIR:-/tmp}/battle-sim-snap-$1; games=$2; shift 2
rm -rf $snap; mkdir -p $snap
cp -R src tools players package.json tsconfig*.json $snap/ 2>/dev/null
ln -s $root/node_modules $snap/node_modules; ln -s $root/day-13 $snap/day-13
cd $snap
for line in "$@"; do tools/war/try.sh $games ${=line}; done
