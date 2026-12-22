/**
 * The results of the player's battles (PLAN.md, decision 210): how many
 * units of each kind the player has lost in battle, and how many of each
 * rival nation's the player has destroyed. The rules never read it: it is
 * for the Battle results page of the encyclopedia.
 *
 * Every unit a fight destroys counts: the loser, the rest of a stack that
 * falls with it, and what was aboard a plane or a ship that is lost. A unit
 * disbanded, or lost to anything but a fight, does not.
 */

import type { GameState } from '../game/game.ts'
import { withCargo } from './unit.ts'
import type { Unit } from './unit.ts'

/** How many units of one kind one nation has lost to another in battle. */
export interface BattleLoss {
  /** The nation that lost them. */
  readonly owner: number
  /** The nation that destroyed them. */
  readonly by: number
  readonly soldier: number
  /** The weapon's id, or null for soldiers who carry none. */
  readonly weapon: number | null
  readonly count: number
}

/** The game with these units, destroyed in a fight between two nations, added to the player's battle results. The same game comes back if the player was not in it. */
export function withResults(game: GameState, a: number, b: number, destroyed: readonly Unit[]): GameState {
  if (destroyed.length === 0 || a === b || (a !== game.player && b !== game.player)) return game
  const results = [...(game.battles ?? [])]
  for (const { owner, soldier, weapon } of withCargo(destroyed)) {
    if (owner !== a && owner !== b) continue
    const by = owner === a ? b : a
    const at = results.findIndex((one) => one.owner === owner && one.by === by && one.soldier === soldier && one.weapon === weapon)
    if (at >= 0) results[at] = { ...results[at], count: results[at].count + 1 }
    else results.push({ owner, by, soldier, weapon, count: 1 })
  }
  return { ...game, battles: results }
}
