/**
 * How good a unit is in battle, as one number: what the military power
 * graph counts (the user, 17 December 2026). It goes by what the unit can
 * do, not by what it costs to build.
 *
 * - Its Attack for every attack it makes in a turn, and its Defense. Both
 *   count for less the higher they go (to the power 0.8): a tank beats a
 *   club no more surely with 160 than with 120.
 * - An attack that costs the unit nothing when it fails, an aircraft's or
 *   a destroyer's, counts twice.
 * - A howitzer's counts half as much again: a city or a fort is no help
 *   against it.
 * - A gun made against aircraft counts twice, for what it does to them.
 * - A tenth more for each point of Movement above 2, and a tenth less below.
 * - Something for each place aboard, for what it can carry to a fight.
 *
 * Defenders with clubs come to 3 and an attack helicopter to 284.
 */

import { attacksOf, isFlak, shellsOf } from '../../data/weapons.ts'
import { hangarOf, isUnarmed, numbersOf, unitWeapon, withCargo } from './unit.ts'
import type { Unit } from './unit.ts'

/** What higher Attack and Defense are raised to. */
const FALLING_OFF = 0.8
/** A howitzer's Attack counts for this many times itself. */
const SIEGE_WORTH = 1.5
/** A place aboard a ship, a support plane or a carrier counts for this much. */
const PLACE_WORTH = 10

/** What one unit is worth in battle, without what it carries: 0 for one that is unarmed. */
export function unitWorth(unit: Unit): number {
  const weapon = unitWeapon(unit)
  if (!weapon || isUnarmed(unit)) return 0
  const { attack, defense, movement } = numbersOf(unit)
  const safe = weapon.travel === 'air' || shellsOf(weapon) > 0 ? 2 : 1
  const siege = weapon.key === 'howitzer' ? SIEGE_WORTH : 1
  const strikes = attack > 0 ? attack ** FALLING_OFF * Math.max(1, attacksOf(weapon)) * safe * siege : 0
  const reach = Math.max(0.5, 1 + (movement - 2) / 10)
  const places = weapon.carries + (weapon.seats ?? 0) + hangarOf(unit)
  return Math.max(1, Math.round((strikes + defense ** FALLING_OFF) * (isFlak(weapon) ? 2 : 1) * reach + places * PLACE_WORTH))
}

/** What every unit of each nation is worth in battle, those aboard others too. */
export function militaryWorth(units: readonly Unit[], nations: number): number[] {
  const sum = new Array<number>(nations).fill(0)
  for (const unit of withCargo(units)) if (unit.owner >= 0) sum[unit.owner] += unitWorth(unit)
  return sum
}
