/**
 * Makes a playbook part of the way from one to another, for a difficulty
 * level between them:
 *
 *   node tools/blend.ts <from> <to> <share> <out.json> [plain]
 *
 * A playbook is named `base` (version 1.0), `2` to `5` (a level of the first tournament),
 * `marshal` (level 5) or a `.json` file. Every number is taken that share
 * of the way from the first to the second: 0 is the first, 1 the second. A
 * number one of them leaves out counts as 0. What is not a number (the
 * weapons it makes for) is the second's, or with `plain` is left out.
 */

import { readFileSync, writeFileSync } from 'node:fs'
import { DEFAULT_PLAYBOOK } from '../src/engine/ai/playbook.ts'
import { LEVEL_PLAYBOOKS } from './old-levels.ts'
import type { Playbook } from '../src/engine/ai/playbook.ts'

declare const process: { readonly argv: readonly string[]; exit(code: number): never }

function bookOf(name: string): Playbook {
  if (name === 'base') return DEFAULT_PLAYBOOK
  if (name === 'marshal') return LEVEL_PLAYBOOKS[4]
  if (/^[1-5]$/.test(name)) return LEVEL_PLAYBOOKS[Number(name) - 1]
  return JSON.parse(readFileSync(name, 'utf8')) as Playbook
}

const [fromName, toName, shareWord, out, how] = process.argv.slice(2)
if (!fromName || !toName || !shareWord || !out) {
  console.error('Use: node tools/blend.ts <from> <to> <share> <out.json> [plain]')
  process.exit(1)
}
const share = Number(shareWord)
const from = bookOf(fromName) as unknown as Record<string, unknown>
const to = bookOf(toName) as unknown as Record<string, unknown>

/** The numbers that are not whole: the chance at which a unit attacks, and the dislike of stacks. */
const FINE = new Set(['fairChance', 'stackShy'])

function between(name: string, a: number, b: number): number {
  const value = a + share * (b - a)
  if (FINE.has(name)) return Math.round(value * 1000) / 1000
  // Science goes in tens of points.
  if (name === 'science') return Math.round(value / 10) * 10
  return Math.round(value)
}

const book: Record<string, unknown> = {}
for (const name of new Set([...Object.keys(from), ...Object.keys(to)])) {
  const a = from[name]
  const b = to[name]
  if (name === 'minds') {
    const first = a as Record<string, number>[]
    const second = b as Record<string, number>[]
    book.minds = first.map((one, id) => Object.fromEntries(Object.keys(one).map((key) => [key, between(key, one[key], second[id][key])])))
  } else if (typeof a === 'number' || typeof b === 'number') {
    book[name] = between(name, typeof a === 'number' ? a : 0, typeof b === 'number' ? b : 0)
  } else if (how !== 'plain' && b !== undefined) {
    book[name] = b
  }
}
writeFileSync(out, `${JSON.stringify(book, null, 2)}\n`)
console.log(`Wrote ${out}: ${Math.round(share * 100)}% of the way from ${fromName} to ${toName}${how === 'plain' ? ', with nothing but the numbers' : ''}.`)
