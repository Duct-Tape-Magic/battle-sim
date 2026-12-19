/**
 * Other lists of weapons to make for, each played against the table itself:
 *
 *   node experiments/day-6/scripts/goals.ts <table json> [games] [workers]
 *
 * Small worlds, four nations, two seats each, to turn 600. A line for each list: its score against the table
 * (0.500 is even), its wins, the table's wins and the average length of the games.
 */

import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

declare const process: { argv: string[] }

const file = process.argv[2]
const games = process.argv[3] ?? '200'
const workers = process.argv[4] ?? '3'
const base = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>

const PIKE = 'city=defender:pike'
const LISTS: readonly (readonly [name: string, goals: readonly string[]])[] = [
  ['no-javelin', [PIKE, 'lance', 'rifle', 'tank']],
  ['no-lance', [PIKE, 'horse-and-javelin', 'rifle', 'tank']],
  ['chariot-first', [PIKE, 'chariot', 'horse-and-javelin', 'lance', 'rifle', 'tank']],
  ['javelin-before-pike', ['horse-and-javelin', PIKE, 'lance', 'rifle', 'tank']],
  ['sword-then-lance', [PIKE, 'sword', 'lance', 'rifle', 'tank']],
  ['musket-in-cities', [PIKE, 'horse-and-javelin', 'lance', 'city=defender:musket', 'rifle', 'tank']],
  ['sabre-after-lance', [PIKE, 'horse-and-javelin', 'lance', 'sabre-and-pistol', 'rifle', 'tank']],
  ['cannon-after-lance', [PIKE, 'horse-and-javelin', 'lance', 'cannon', 'rifle', 'tank']],
  ['machine-gun-in-cities', [PIKE, 'horse-and-javelin', 'lance', 'rifle', 'city=defender:machine-gun', 'tank']],
  ['modern-tank-last', [PIKE, 'horse-and-javelin', 'lance', 'rifle', 'tank', 'modern-tank']],
  ['no-rifle', [PIKE, 'horse-and-javelin', 'lance', 'tank']],
  ['stop-at-rifle', [PIKE, 'horse-and-javelin', 'lance', 'rifle']],
]

const folder = new URL('../goals/', import.meta.url)
mkdirSync(folder, { recursive: true })

console.log(`${file}: other lists of goals, ${games} games each against the table itself (its list: ${(base.goals as string[]).join(', ')}).`)
for (const [name, goals] of LISTS) {
  const path = fileURLToPath(new URL(`${name}.json`, folder))
  writeFileSync(path, JSON.stringify({ ...base, goals }))
  const out = spawnSync('node', ['tools/duel.ts', path, file, games, workers, 'small', '4'], { encoding: 'utf8' }).stdout
  const score = /: (\d\.\d+) \(0\.500 is even\)/.exec(out)?.[1] ?? '?'
  const wins = /won (\d+) \((\d+)%\),.* won (\d+) \((\d+)%\)/.exec(out)
  const turns = /(\d+) turns each/.exec(out)?.[1] ?? '?'
  console.log(`  ${name.padEnd(24)} ${score}   won ${wins?.[1] ?? '?'}, the table ${wins?.[3] ?? '?'}; ${turns} turns   (${goals.join(', ')})`)
}
