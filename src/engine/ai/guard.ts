/**
 * The light tactics of a rival: how many Defenders each of its cities
 * wants now, which of the enemy's units it sees, and how much of its field
 * army is Defenders. Each is switched by a number of its playbook, and with
 * the numbers left out a rival plays as it did without them.
 */

import { atWar } from '../game/game.ts'
import type { GameState, Ground } from '../game/game.ts'
import { seesUnit, sightOf } from '../game/sight.ts'
import { gridDistance } from '../hex/grid.ts'
import { Soldier } from '../../data/soldiers.ts'
import { isLandUnit, isUnarmed } from '../units/unit.ts'
import type { Unit } from '../units/unit.ts'
import { personalityOf, playbookOf } from './playbook.ts'

/**
 * A rival keeps at most this many of its land units, of its ships and of its
 * aircraft on one hex, unless its playbook says another number
 * (`stackMost`). The game once allowed no more to anyone; the rule is gone,
 * and this is the rivals' own habit: a stack that loses in the open falls
 * whole.
 */
export const RIVAL_STACK = 3

/** The most units of a kind the nation puts on one hex. */
export function stackOf(game: GameState, nation: number): number {
  return playbookOf(game, nation).stackMost ?? RIVAL_STACK
}

/** An enemy this near a city, in hexes, is near it. */
export const GUARD_SIGHT = 3

/** How far a Defender that its city can spare goes to a city that is short of them, in hexes. */
export const POST_REACH = 8

/** The armed units of the nations it is at war with that a nation sees now. */
export function foesSeen(ground: Ground, game: GameState, nation: number): Unit[] {
  const eyes = sightOf(ground, game, nation)
  return game.units.filter((unit) => unit.owner !== nation && atWar(game, nation, unit.owner) && !isUnarmed(unit) && seesUnit(ground, eyes, unit))
}

/**
 * How many Defenders each city of a nation wants now: what its personality
 * keeps in a city, more (`guardNear`) in a city that sees an enemy within
 * `GUARD_SIGHT` hexes, and fewer (`guardQuiet`) in one that sees none.
 * Never fewer than one, nor more than a city has room for.
 */
export function guardPlan(ground: Ground, game: GameState, nation: number): Map<number, number> {
  const book = playbookOf(game, nation)
  const base = personalityOf(game, nation).garrison
  const near = book.mixed ? 0 : (book.guardNear ?? 0)
  const quiet = book.mixed ? 0 : (book.guardQuiet ?? 0)
  const plan = new Map<number, number>()
  const cities = game.cities[nation] ?? []
  if (near === 0 && quiet === 0) {
    for (const city of cities) plan.set(city, base)
    return plan
  }
  const foes = foesSeen(ground, game, nation)
  const most = stackOf(game, nation)
  for (const city of cities) {
    const threatened = foes.some((unit) => gridDistance(ground.map, city, unit.hex) <= GUARD_SIGHT)
    plan.set(city, Math.max(1, Math.min(most, Math.round(base + (threatened ? near : -quiet)))))
  }
  return plan
}

/** A nation's field army: its armed land units that stand outside its cities, and how many of them are Defenders. */
export function fieldArmy(game: GameState, nation: number): { defenders: number; all: number } {
  const cities = new Set(game.cities[nation] ?? [])
  let defenders = 0
  let all = 0
  for (const unit of game.units) {
    if (unit.owner !== nation || isUnarmed(unit) || !isLandUnit(unit) || cities.has(unit.hex)) continue
    all++
    if (unit.soldier === Soldier.Defender) defenders++
  }
  return { defenders, all }
}

/** May the field army take one more Defender? Only while they stay within `fieldGuards` in a hundred of it. */
export function fieldTakesGuard(game: GameState, nation: number, army: { defenders: number; all: number }): boolean {
  const book = playbookOf(game, nation)
  const share = book.mixed ? 0 : (book.fieldGuards ?? 0)
  return share > 0 && (army.defenders + 1) * 100 <= share * (army.all + 1)
}
