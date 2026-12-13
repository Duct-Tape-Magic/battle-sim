/**
 * A way to watch what a nation does with its units, one deed at a time, with
 * the game as it stood before each: for the tools that teach a net to play
 * as a coded rival does (tools/net). Nobody watches in a game a person
 * plays, and then this costs one look at `watching.deed`.
 */

import type { Build } from '../units/unit.ts'
import type { Errand } from '../units/errands.ts'
import type { GameState, Ground } from './game.ts'

export type Deed =
  | { readonly kind: 'move'; readonly unit: number; readonly path: readonly number[] }
  | { readonly kind: 'attack' | 'bomb'; readonly unit: number; readonly hex: number }
  | { readonly kind: 'found' | 'wreck' | 'rehome' | 'disband'; readonly unit: number }
  | { readonly kind: 'work'; readonly unit: number; readonly build: Build }
  | { readonly kind: 'errand'; readonly unit: number; readonly errand: Errand; readonly city: number }
  | { readonly kind: 'rearm'; readonly unit: number; readonly weapon: number }
  | { readonly kind: 'buy'; readonly city: number }

export const watching: { deed: ((ground: Ground | null, before: GameState, deed: Deed) => void) | null; depth: number } = { deed: null, depth: 0 }

/** Do a deed, and tell whoever watches of it if it was done and was not part of another. */
export function watched<T>(ground: Ground | null, before: GameState, run: () => T, deed: (done: NonNullable<T>) => Deed): T {
  if (!watching.deed) return run()
  watching.depth++
  let done: T
  try {
    done = run()
  } finally {
    watching.depth--
  }
  if (done !== null && done !== undefined && watching.depth === 0) watching.deed(ground, before, deed(done as NonNullable<T>))
  return done
}
