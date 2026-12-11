/**
 * Which of the player's units wait for orders, and which one to go to next.
 *
 * As in Civilization, the game goes from unit to unit until each has been
 * given something to do. A unit waits for orders while it has Movement left
 * and nothing keeps it: it is not fortified (or on sentry), not at work, not
 * on auto, and has not been told "no orders this turn".
 */

import { gridDistance } from '../engine/hex/grid.ts'
import { ownsCity } from '../engine/game/game.ts'
import type { GameState, Ground } from '../engine/game/game.ts'
import { SPENT } from '../engine/units/movement.ts'
import type { Unit } from '../engine/units/unit.ts'

/**
 * Is this unit fortified (or on sentry) inside a city of its nation? Such a
 * unit is inside the city: it is not selected or given orders from the map.
 * To wake it the player opens the city and clicks it there (PLAN.md,
 * decision 202).
 */
export function heldInCity(game: GameState, unit: Unit): boolean {
  return unit.fortified && ownsCity(game, unit.owner, unit.hex)
}

/** Would this unit be gone to for orders, if it has not been passed over this turn? */
export function awaitsOrders(unit: Unit): boolean {
  return unit.movesLeft >= SPENT && !unit.fortified && unit.job === null && unit.tends < 0
}

/** The player's units that wait for orders. `passed` holds the ids of those told "no orders this turn". */
export function waitingUnits(game: GameState, passed: ReadonlySet<number>): Unit[] {
  return game.units.filter((unit) => unit.owner === game.player && awaitsOrders(unit) && !passed.has(unit.id))
}

/**
 * The unit to go to next: the nearest one to a hex that waits for orders
 * (the lowest id among equals, or simply the lowest id when there is no
 * hex to measure from). Units told to wait come after all the others, in
 * the order they were told. Null when nobody waits.
 */
export function nextWaiting(
  ground: Ground,
  game: GameState,
  passed: ReadonlySet<number>,
  later: readonly number[],
  from: number,
): Unit | null {
  const waiting = waitingUnits(game, passed)
  const fresh = waiting.filter((unit) => !later.includes(unit.id))
  if (fresh.length === 0) {
    for (const id of later) {
      const unit = waiting.find((one) => one.id === id)
      if (unit) return unit
    }
    return null
  }
  let best = fresh[0]
  let nearest = from >= 0 ? gridDistance(ground.map, from, best.hex) : 0
  for (const unit of fresh) {
    const far = from >= 0 ? gridDistance(ground.map, from, unit.hex) : 0
    if (far < nearest) {
      nearest = far
      best = unit
    }
  }
  return best
}
