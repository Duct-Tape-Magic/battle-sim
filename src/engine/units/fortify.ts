/**
 * Fortifying, as in Civilization: a unit told to fortify stays where it is
 * until it gets another order. A fortified land unit that neither moved nor
 * attacked in its last turn defends better (DUG_IN_PERCENT). A ship, an
 * aircraft or an unarmed unit told the same stands on sentry: it waits, and
 * gets nothing for it.
 */

import { ownsCity, unitById } from '../game/game.ts'
import type { GameState } from '../game/game.ts'
import { isLandUnit, numbersOf } from './unit.ts'

/**
 * Tell a unit to fortify, or wake it. Fortifying costs no Movement. Waking
 * is an order like any other: what the unit had from fortifying is gone.
 * Settlers at work cannot fortify: their work is their order.
 */
export function setFortified(game: GameState, unitId: number, on: boolean): GameState {
  const unit = unitById(game, unitId)
  if (!unit || unit.fortified === on || (on && unit.job !== null)) return game
  return {
    ...game,
    units: game.units.map((other) =>
      other.id === unitId ? { ...other, fortified: on, dugIn: on ? other.dugIn : false, tends: on ? -1 : other.tends } : other,
    ),
  }
}

/**
 * The computer's way: every land unit of a nation that has spent no Movement
 * this turn fortifies where it stands, and so does every one that ends the
 * turn in a city of its nation, even if it marched in this turn (the +50%
 * still waits until it has stood a turn). It is the last thing a rival does
 * in its turn.
 */
export function fortifyRested(game: GameState, nation: number): GameState {
  let changed = false
  const units = game.units.map((unit) => {
    if (unit.owner !== nation || unit.fortified || !isLandUnit(unit)) return unit
    if (unit.movesLeft < numbersOf(unit).movement && !ownsCity(game, nation, unit.hex)) return unit
    changed = true
    return { ...unit, fortified: true }
  })
  return changed ? { ...game, units } : game
}
