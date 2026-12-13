/**
 * Wrecking: a unit destroys what is built on the hex it stands on (PLAN.md,
 * sections 3.2 and 3.5).
 *
 * One order wrecks one thing and uses up the unit's Movement for the turn,
 * as pillaging does in Civilization. A unit may not wreck the land of a
 * nation its own is at peace with. What goes first is settled by
 * `wreckableAt`. The game records the order; the land as it stands is worked
 * out from the game's list of changes (see `landAfter`), so the caller builds
 * the new ground before anything else is done on it.
 */

import { watched } from '../game/watch.ts'
import { atWar, holderOf, unitById } from '../game/game.ts'
import type { GameState, Ground } from '../game/game.ts'
import { wreckableAt } from '../map/development.ts'
import type { Wreckable } from '../map/development.ts'
import { SPENT } from './movement.ts'
import type { Unit } from './unit.ts'

/**
 * What the unit would wreck where it stands, or null if it cannot wreck:
 * nothing there, no Movement left, or, with the game, land that a city of a
 * nation at peace with its own lives on.
 */
export function wreckTarget(ground: Ground, unit: Unit, game?: GameState): Wreckable | null {
  if (unit.movesLeft < SPENT) return null
  if (game) {
    const city = ground.development.cities[ground.development.workedBy[unit.hex]]
    const holder = city ? holderOf(game, city.hex) : -1
    if (holder >= 0 && holder !== unit.owner && !atWar(game, unit.owner, holder)) return null
  }
  return wreckableAt(ground.development, unit.hex)
}

/**
 * Wreck what the unit stands on. Returns the game with the order recorded
 * and the unit's Movement spent, or null, changing nothing, if it cannot.
 */
function wreckNow(ground: Ground, game: GameState, unitId: number): GameState | null {
  const unit = unitById(game, unitId)
  if (!unit || wreckTarget(ground, unit, game) === null) return null
  return {
    ...game,
    units: game.units.map((other) => (other.id === unitId ? { ...other, movesLeft: 0, fortified: false, dugIn: false, job: null } : other)),
    changes: [...game.changes, { kind: 'wreck', hex: unit.hex }],
  }
}

/** `wreck`, told to whoever watches (game/watch.ts). */
export function wreck(ground: Ground, game: GameState, unitId: number): GameState | null {
  return watched(ground, game, () => wreckNow(ground, game, unitId), () => ({ kind: 'wreck', unit: unitId }))
}
