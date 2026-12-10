/**
 * Writes the three trained bot tables into the game: the easy, the medium
 * and the hard player, which make up the rivals of every difficulty level
 * (LEVEL_RIVALS in src/data/nations.ts):
 *
 *   node tools/install-bots.ts <easy.json> <medium.json> <hard.json> [a line on where they come from]
 *
 * It writes src/engine/bots/trained.ts.
 */

import { readFileSync, writeFileSync } from 'node:fs'
import { isBotTable, wholeTable } from '../src/engine/bots/table.ts'

declare const process: { readonly argv: readonly string[]; exit(code: number): never }

const [easyFile, mediumFile, hardFile, ...note] = process.argv.slice(2)
if (!easyFile || !mediumFile || !hardFile) {
  console.error('Use: node tools/install-bots.ts <easy.json> <medium.json> <hard.json> [a line on where they come from]')
  process.exit(1)
}
const tables = [easyFile, mediumFile, hardFile].map((file) => {
  const table = JSON.parse(readFileSync(file, 'utf8')) as unknown
  if (!isBotTable(table)) {
    console.error(`${file} is not a table for the three bots.`)
    process.exit(1)
  }
  return wholeTable(table)
})
const out: string[] = []
out.push('/**')
out.push(' * The three trained players of the three bots: the easy, the medium and')
out.push(' * the hard one, by their grade. They are the rivals of every difficulty')
out.push(' * level. Written by tools/install-bots.ts: do not change it by hand.')
out.push(' *')
out.push(` * The easy one is ${easyFile}, the medium one ${mediumFile}, the hard one ${hardFile}.`)
if (note.length > 0) out.push(` * ${note.join(' ')}`)
out.push(' */')
out.push('')
out.push("import type { BotTable } from './table.ts'")
out.push('')
out.push(`export const TRAINED_BOTS: readonly BotTable[] = ${JSON.stringify(tables, null, 2)}`)
writeFileSync(new URL('../src/engine/bots/trained.ts', import.meta.url), `${out.join('\n')}\n`)
console.log('Wrote src/engine/bots/trained.ts')
