#!/bin/zsh
# Make a variant of the base level 5 table and play it against the base. Use: tools/war/try.sh <games> <name> [key=value ...]
# A key is a military number; with g. or c. before it, a government or a cities number. Every variant has invade=1 unless it says otherwise.
games=$1; name=$2; shift 2
python3 - "$name" "$@" <<'PY'
import json, sys
name = sys.argv[1]
import os
h = open(os.environ.get('START', 'players/day-13-level-5.json')); t = json.load(h); h.close()
t['military']['invade'] = 1
for pair in sys.argv[2:]:
    k, v = pair.split('=')
    part = 'military'
    if k.startswith('g.'): part, k = 'government', k[2:]
    elif k.startswith('c.'): part, k = 'cities', k[2:]
    t[part][k] = float(v)
h = open(f'experiments/day-13/{name}.json', 'w'); json.dump(t, h); h.close()
PY
line=$(node tools/duel.ts experiments/day-13/$name.json experiments/day-13/base.json $games 14 ${SIZE:-small} ${NATIONS:-4} ${FROM:-0} 2>&1 | tail -2 | tr '\n' ' ' | sed -e 's/day-13\///g' -e 's/, by points (2 for a win before turn 600 ends, 1 for a win when it ends)//' -e 's/ (0.500 is even)//')
echo "$(date +%H:%M) $name [$*] ${games}g ${SIZE:-small}/${NATIONS:-4}: $line" | tee -a experiments/day-13/results.txt
