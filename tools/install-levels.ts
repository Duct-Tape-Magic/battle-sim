/**
 * Writes the tables the trainer found into the game, as the playbooks of
 * difficulty levels 2 to 5:
 *
 *   node tools/install-levels.ts
 *
 * It reads training/result.json and writes src/engine/ai/trained.ts.
 */

import { readFileSync, writeFileSync } from 'node:fs'

interface Result {
  readonly generations: number
  readonly games: number
  readonly shares: readonly number[]
  readonly levels: readonly unknown[]
  readonly scores: readonly ({ readonly score: number; readonly error: number; readonly games: number } | null)[]
}

const result = JSON.parse(readFileSync(new URL('../training/result.json', import.meta.url), 'utf8')) as Result
const out: string[] = []
out.push('/**')
out.push(' * The playbooks of difficulty levels 2 to 5, found by tournament (tools/train.ts).')
out.push(' * Written by tools/install-levels.ts from training/result.json: do not change it by hand.')
out.push(' *')
out.push(` * The run: ${result.generations} generations, ${result.games} games. Each table's score against the 1.0 playbook`)
out.push(' * on worlds never used in training, where 0.5 is even:')
result.levels.slice(1).forEach((_, k) => {
  const tried = result.scores[k + 1]
  const share = Math.round((result.shares[k + 1] ?? 0) * 100)
  out.push(` *   level ${k + 2}: ${tried ? tried.score.toFixed(3) : '?'} (${share}% of the way to the final table)`)
})
out.push(' */')
out.push('')
out.push("import type { Playbook } from './playbook.ts'")
out.push('')
out.push(`export const TRAINED_PLAYBOOKS: readonly Playbook[] = ${JSON.stringify(result.levels.slice(1), null, 2)}`)
out.push('')
out.push('/** What each of them scored against the 1.0 playbook. */')
out.push(`export const TRAINED_SCORES: readonly number[] = ${JSON.stringify(result.scores.slice(1).map((one) => (one ? Math.round(one.score * 1000) / 1000 : 0.5)))}`)
writeFileSync(new URL('../src/engine/ai/trained.ts', import.meta.url), `${out.join('\n')}\n`)
console.log('Wrote src/engine/ai/trained.ts')
