/**
 * One number of a table changed at a time, each change played against the table itself:
 *
 *   node experiments/day-6/scripts/sweep.ts <table json> [games] [workers] [only these numbers, comma separated]
 *
 * Small worlds, four nations, two seats each, to turn 600. Prints a line for each change: its score against the table
 * (0.500 is even), its wins, the table's wins and the average length of the games.
 */

import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

declare const process: { argv: string[]; stdout: { write(text: string): void } }

const file = process.argv[2]
const games = process.argv[3] ?? '200'
const workers = process.argv[4] ?? '14'
const only = process.argv[5] ? process.argv[5].split(',') : null

const base = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>

/** The values each number is tried at; the table's own value is left out. */
const TRIED: readonly (readonly [name: string, standing: number, values: readonly number[]])[] = [
  ['taxRate', 0, [0, 10, 20, 30, 50]],
  ['luxuryRate', 0, [0, 10, 20, 30]],
  ['stackMost', 3, [2, 3, 4, 5, 6, 8]],
  ['unitsOver', 40, [4, 10, 20, 40]],
  ['farmingAfter', 4, [0, 1, 2, 3]],
  ['miningAfter', 4, [0, 1, 2, 3]],
  ['kingdomAfter', 4, [0, 1, 2, 4]],
  ['republicAfter', 4, [0, 1, 2, 3, 4]],
  ['democracyAfter', 4, [1, 2, 3, 4]],
  ['courthouseAt', 3, [1, 3, 6, 20]],
]

const folder = new URL('../sweep/', import.meta.url)
mkdirSync(folder, { recursive: true })

console.log(`${file}: one number changed at a time, ${games} games each against the table itself.`)
for (const [name, standing, values] of TRIED) {
  if (only && !only.includes(name)) continue
  const own = (base[name] as number | undefined) ?? standing
  for (const value of values) {
    if (value === own) continue
    const path = fileURLToPath(new URL(`${name}-${value}.json`, folder))
    writeFileSync(path, JSON.stringify({ ...base, [name]: value }))
    const out = spawnSync('node', ['tools/duel.ts', path, file, games, workers, 'small', '4'], { encoding: 'utf8' }).stdout
    const score = /: (\d\.\d+) \(0\.500 is even\)/.exec(out)?.[1] ?? '?'
    const wins = /won (\d+) \((\d+)%\),.* won (\d+) \((\d+)%\)/.exec(out)
    const turns = /(\d+) turns each/.exec(out)?.[1] ?? '?'
    console.log(`  ${`${name} ${own} to ${value}`.padEnd(28)} ${score}   won ${wins?.[1] ?? '?'}, the table ${wins?.[3] ?? '?'}; ${turns} turns`)
  }
}
