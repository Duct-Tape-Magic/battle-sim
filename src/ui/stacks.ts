/**
 * What the map draws on each hex that holds units.
 *
 * One picture stands for all the units on a hex: the selected unit if it is
 * there, or else a ship at sea, or else the first unit that is not
 * fortified. A fortified unit is drawn greyed, unless it is at work: Settlers
 * building a road are busy, not on sentry, whoever's they are (a rival's
 * count as fortified, for a rival fortifies every unit that did not move).
 * In a city, fortified units
 * are inside it and are not drawn: the city shows, with only a mark for how
 * many they are, unless one of them is selected.
 *
 * The aircraft in the air over a hex are a stack of their own, drawn above
 * whatever stands on it.
 */

import type { Ground } from '../engine/game/game.ts'
import { isWater } from '../engine/units/movement.ts'
import { isAloft, isShip } from '../engine/units/unit.ts'
import type { Unit } from '../engine/units/unit.ts'
import type { BattleReport } from '../engine/units/battle.ts'

/**
 * Who is shown on the hex attacked while a fight plays, and how many stand
 * with it: always the unit that is really fought, not the first that stands
 * there. An aircraft in the air, or one that came up from another base, is
 * alone.
 */
export function shownDefender(report: Pick<BattleReport, 'defender' | 'stack' | 'intercepted'>): { readonly unit: Unit; readonly count: number } {
  return { unit: report.defender, count: report.intercepted ? 1 : Math.max(1, report.stack.length) }
}

export interface DrawnStack {
  readonly hex: number
  /** The unit whose picture is drawn, or null for a city with everyone in it fortified. */
  readonly top: Unit | null
  /** How many units stand on the hex. */
  readonly count: number
  /** The picture is greyed: the unit drawn is fortified, and at no work. */
  readonly faded: boolean
  /** These are aircraft in the air over the hex. */
  readonly aloft: boolean
}

/** One entry for each hex that holds any of these units. `selectedId` is the selected unit, or -1. */
export function drawnStacks(ground: Ground, units: readonly Unit[], selectedId: number): DrawnStack[] {
  const stacks = new Map<number, Unit[]>()
  const flights = new Map<number, Unit[]>()
  for (const unit of units) {
    const places = isAloft(unit) ? flights : stacks
    const stack = places.get(unit.hex)
    if (stack) stack.push(unit)
    else places.set(unit.hex, [unit])
  }
  const list: DrawnStack[] = []
  for (const [hex, stack] of stacks) {
    const inCity = ground.development.cityAt[hex] >= 0
    const top =
      stack.find((unit) => unit.id === selectedId) ??
      // At sea the ship is shown, not the soldiers aboard it.
      (isWater(ground, hex) ? stack.find(isShip) : undefined) ??
      stack.find((unit) => !unit.fortified || !!unit.job) ??
      (inCity ? null : stack[0])
    list.push({ hex, top, count: stack.length, faded: top !== null && top.fortified && !top.job, aloft: false })
  }
  // The aircraft in the air come last: they are drawn over the rest.
  for (const [hex, flight] of flights) {
    const top = flight.find((unit) => unit.id === selectedId) ?? flight[0]
    list.push({ hex, top, count: flight.length, faded: false, aloft: true })
  }
  return list
}

/**
 * The units of a hex in the order clicks take them. At sea the ship comes
 * first, always, and then those aboard it: a click on a loaded ship is an
 * order for the ship. Anywhere else, as they stand.
 */
export function tapOrder(ground: Ground, hex: number, units: readonly Unit[]): Unit[] {
  if (hex < 0 || !isWater(ground, hex)) return [...units]
  return [...units.filter(isShip), ...units.filter((unit) => !isShip(unit))]
}

/** The ship a click at sea takes before anyone aboard it: the first ship among these units, if the hex is water. */
export function shipTaken(ground: Ground, hex: number, units: readonly Unit[]): Unit | undefined {
  return hex >= 0 && isWater(ground, hex) ? units.find(isShip) : undefined
}
