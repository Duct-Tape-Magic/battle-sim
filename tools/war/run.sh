#!/bin/zsh
# Play games between two tables in 12 parts at once and write experiments/day-13/<name>-<part>.json.
# Use: tools/war/run.sh <name> <first.json> <second.json> <games> [size] [nations]
name=$1; first=$2; second=$3; games=$4; size=${5:-small}; nations=${6:-4}
parts=12
each=$(( (games + parts - 1) / parts ))
rm -f experiments/day-13/$name-*.json
for part in $(seq 0 $((parts - 1))); do
  node tools/war/watch.ts $first $second $each $((part * each)) $size $nations > experiments/day-13/$name-$part.json &
done
wait
