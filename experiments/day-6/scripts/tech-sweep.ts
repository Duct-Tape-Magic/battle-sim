/**
 * Each discovery a table may make for, one at a time, played against the table itself:
 *
 *   node experiments/day-6/scripts/tech-sweep.ts <table json> [games] [workers]
 *
 * Tried after no weapon goal (0) and after the first (1). Small worlds, four nations, to turn 600. 0.500 is even.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

declare const process: { argv: string[] }

const file = process.argv[2]
const games = process.argv[3] ?? '160'
const workers = process.argv[4] ?? '4'
const base = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>
const TECHS = ['coinage', 'writing', 'laws', 'rites', 'masonry', 'trade', 'philosophy', 'engineering', 'guilds', 'compass', 'scholarship', 'banking', 'standing-army', 'factory-system', 'railroad']
const folder = new URL('../sweep/', import.meta.url)
mkdirSync(folder, { recursive: true })
console.log(`${file}: one discovery made for early at a time, ${games} games each against the table itself.`)
for (const after of [1, 0]) {
  for (const key of TECHS) {
    const path = fileURLToPath(new URL(`learn-${key}-${after}.json`, folder))
    writeFileSync(path, JSON.stringify({ ...base, learnAfter: { ...((base.learnAfter as Record<string, number> | undefined) ?? {}), [key]: after } }))
    const out = spawnSync('node', ['tools/duel.ts', path, file, games, workers, 'small', '4'], { encoding: 'utf8' }).stdout
    const score = /: (\d\.\d+) \(0\.500 is even\)/.exec(out)?.[1] ?? '?'
    const wins = /won (\d+) \((\d+)%\),.* won (\d+) \((\d+)%\)/.exec(out)
    const turns = /(\d+) turns each/.exec(out)?.[1] ?? '?'
    console.log(`  ${`${key} after ${after}`.padEnd(26)} ${score}   won ${wins?.[1] ?? '?'}, the table ${wins?.[3] ?? '?'}; ${turns} turns`)
  }
}
