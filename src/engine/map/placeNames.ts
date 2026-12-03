/**
 * Invents city names from the roots and endings in src/data/placeNames.ts.
 */

import { NAME_STYLES } from '../../data/placeNames.ts'
import type { NameStyle } from '../../data/placeNames.ts'
import type { Rng } from '../core/rng.ts'

/** What kind of place the city is, which steers the ending of its name. */
export interface PlaceKind {
  readonly coast: boolean
  readonly river: boolean
  readonly high: boolean
  readonly woods: boolean
}

function isVowel(letter: string): boolean {
  return 'aeiouy'.includes(letter)
}

/** Join a root and an ending so the seam reads naturally. */
function join(root: string, tail: string, link: string): string {
  const head = root.toLowerCase()
  let end = tail
  // "Garr" + "ridge" keeps one r; "Brae" + "ach" keeps both vowels.
  if (!isVowel(end[0]) && head.endsWith(end[0])) end = end.slice(1)
  if (isVowel(end[0]) && isVowel(head[head.length - 1]) && head.endsWith(end[0])) end = end.slice(1)
  // Too many consonants in a row at the seam: slip a vowel in.
  let run = 0
  for (let k = head.length - 1; k >= 0 && !isVowel(head[k]); k--) run++
  for (let k = 0; k < end.length && !isVowel(end[k]); k++) run++
  const middle = run >= 4 ? link : ''
  const word = head + middle + end
  return word[0].toUpperCase() + word.slice(1)
}

/** One name in a style, for a kind of place. It may repeat an earlier name. */
export function inventName(style: NameStyle, kind: PlaceKind, rng: Rng): string {
  const root = rng.pick(style.roots)
  // The rolls are always taken, so the same style and kind use the same amount of luck.
  const special = rng.float()
  const withWord = rng.float()
  let tails = style.tails
  if (kind.coast && style.coast.length > 0 && special < 0.5) tails = style.coast
  else if (kind.river && style.river.length > 0 && special < 0.45) tails = style.river
  else if (kind.high && style.high.length > 0 && special < 0.5) tails = style.high
  else if (kind.woods && style.woods.length > 0 && special < 0.4) tails = style.woods
  const name = join(root, rng.pick(tails), style.link)
  if (kind.coast && style.portWord !== '' && tails === style.tails && withWord < 0.3) {
    return `${style.portWord} ${name}`
  }
  return name
}

/** Hands out names, never the same one twice. */
export class NameBook {
  private readonly taken = new Set<string>()

  /** A fresh name in the style with the given number (any whole number will do). */
  next(styleNumber: number, kind: PlaceKind, rng: Rng): string {
    const style = NAME_STYLES[((styleNumber % NAME_STYLES.length) + NAME_STYLES.length) % NAME_STYLES.length]
    for (let attempt = 0; attempt < 60; attempt++) {
      const name = inventName(style, kind, rng)
      if (!this.taken.has(name)) {
        this.taken.add(name)
        return name
      }
    }
    // Every likely name is taken, which needs a very crowded world: number them.
    for (let number = 2; ; number++) {
      const name = `${inventName(style, kind, rng)} ${number}`
      if (!this.taken.has(name)) {
        this.taken.add(name)
        return name
      }
    }
  }
}
