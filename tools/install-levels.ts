/**
 * Writes the two trained players into the game: the medium one and the
 * hard one, which with the 1.0 table (the easy one) make up the rivals of
 * every difficulty level (LEVEL_RIVALS in src/data/nations.ts):
 *
 *   node tools/install-levels.ts <medium.json> <hard.json> [a line on where they come from]
 *
 * It writes src/engine/ai/trained.ts.
 */

import { readFileSync, writeFileSync } from 'node:fs'

declare const process: { readonly argv: readonly string[]; exit(code: number): never }

const [mediumFile, hardFile, ...note] = process.argv.slice(2)
if (!mediumFile || !hardFile) {
  console.error('Use: node tools/install-levels.ts <medium.json> <hard.json> [a line on where they come from]')
  process.exit(1)
}
const medium = JSON.parse(readFileSync(mediumFile, 'utf8')) as unknown
const hard = JSON.parse(readFileSync(hardFile, 'utf8')) as unknown
const out: string[] = []
out.push('/**')
out.push(' * The two trained players: the medium one and the hard one. With the 1.0')
out.push(' * table (the easy one) they are the rivals of every difficulty level.')
out.push(' * Written by tools/install-levels.ts: do not change it by hand.')
out.push(' *')
out.push(` * The medium one is ${mediumFile}, the hard one ${hardFile}.`)
if (note.length > 0) out.push(` * ${note.join(' ')}`)
out.push(' */')
out.push('')
out.push("import type { Playbook } from './playbook.ts'")
out.push('')
out.push(`export const TRAINED_PLAYERS: readonly Playbook[] = ${JSON.stringify([medium, hard], null, 2)}`)
writeFileSync(new URL('../src/engine/ai/trained.ts', import.meta.url), `${out.join('\n')}\n`)
console.log('Wrote src/engine/ai/trained.ts')
