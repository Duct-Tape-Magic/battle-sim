#!/bin/zsh
# The tech tournament of 8 December: only when discoveries are made for, and the few numbers that go with what they bring.
cd "$(dirname "$0")/../../.."
NIGHT_ONLY=tech NIGHT_NUDGE=0.35 node tools/night.ts 55 10 experiments/day-6/tech players/day-6-final.json > experiments/day-6/tech.log 2>&1
echo "tech round done $(date)"
