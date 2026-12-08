/**
 * Training by the turn.
 *
 * A nation trains one of the four fighting types at a time: Defenders,
 * Attackers, Rangers or Operators. Each of its turns, every unit of that
 * type that is not yet Elite has trained one turn more, and after
 * `TRAIN_TURNS` of them it rises a level: Conscripts to Regulars, Regulars
 * to Veterans, Veterans to Elite. A unit keeps the turns it has when the
 * nation turns to another type, and takes them up again when it turns back.
 * Fights won raise a unit as well (battle.ts); the two are counted apart.
 * Training costs nothing.
 */

import { FIGHTERS_FOUR, Soldier, SPECIAL_OPS_TURNS, SPECIAL_OPS_WINS, TRAIN_TURNS, Training } from '../../data/soldiers.ts'
import type { GameState } from '../game/game.ts'
import type { Unit } from './unit.ts'

/** The type a nation trains now. */
export function drillOf(game: GameState, nation: number): number {
  return game.drills?.[nation] ?? Soldier.Defender
}

/** Turn a nation's training to another of the four types. Anything else changes nothing. */
export function setDrill(game: GameState, nation: number, soldier: number): GameState {
  if (!FIGHTERS_FOUR.some((one) => one === soldier) || drillOf(game, nation) === soldier) return game
  return { ...game, drills: game.nations.map((_, owner) => (owner === nation ? soldier : drillOf(game, owner))) }
}

/** The turns of training a unit still needs to rise a level, or 0 for one that is Elite. */
export function drillLeft(unit: Unit): number {
  return unit.training >= Training.Elite ? 0 : Math.max(1, TRAIN_TURNS - (unit.drilled ?? 0))
}

/**
 * Elite Operators that have trained and won enough become Special Ops
 * (see SPECIAL_OPS_TURNS). Any other unit comes back as it is.
 */
export function withSpecialOps(unit: Unit): Unit {
  if (unit.soldier !== Soldier.Operator || unit.training !== Training.Elite) return unit
  if ((unit.served ?? 0) < SPECIAL_OPS_TURNS || (unit.beaten ?? 0) < SPECIAL_OPS_WINS) return unit
  return { ...unit, training: Training.SpecialOps, wins: 0, drilled: 0 }
}

/**
 * One turn of training for a nation: its units of the type it trains, and
 * those that rose a level, as they are now. Operators count the turn
 * toward Special Ops as well, Elite or not; one that becomes Special Ops
 * is not among those reported.
 */
export function runDrill(game: GameState, nation: number): { game: GameState; promoted: Unit[] } {
  const type = drillOf(game, nation)
  const promoted: Unit[] = []
  let changed = false
  const units = game.units.map((unit) => {
    if (unit.owner !== nation || unit.soldier !== type || unit.weapon === null || unit.training >= Training.SpecialOps) return unit
    const operators = type === Soldier.Operator
    if (!operators && unit.training >= Training.Elite) return unit
    changed = true
    let now: Unit = operators ? { ...unit, served: (unit.served ?? 0) + 1 } : unit
    if (now.training < Training.Elite) {
      const drilled = (now.drilled ?? 0) + 1
      if (drilled < TRAIN_TURNS) now = { ...now, drilled }
      else {
        now = { ...now, training: now.training + 1, drilled: 0 }
        promoted.push(now)
      }
    }
    return withSpecialOps(now)
  })
  return { game: changed ? { ...game, units } : game, promoted }
}
