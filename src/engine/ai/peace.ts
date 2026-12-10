/**
 * The peaceful side of a rival's play (PLAN.md, section 0.6, stage C5):
 * its government, its wonders and its caravans.
 *
 * - Government. Every rival becomes a kingdom when it can, and then a
 *   republic or a democracy if, as things stand, that would bring in a
 *   tenth more than it makes now: tax and science, less the keep of its
 *   units. A nation never goes back to a government it has left behind.
 * - Wonders. A city with nothing else to build works on the oldest wonder
 *   the nation could build: one city at a time, the one that makes most.
 * - Caravans. While a wonder is in work, other cities with nothing to build
 *   send caravans to help it. With no wonder in work a caravan opens a
 *   trade route to another of the nation's cities. (Caravans are out of
 *   the game for now: no city can be set to build one, so none is ordered.)
 */

import { Government } from '../../data/governments.ts'
import { Soldier } from '../../data/soldiers.ts'
import { WONDERS } from '../../data/wonders.ts'
import { orderBar } from '../city/build.ts'
import { budgetOf, outputOf, townsOf } from '../city/city.ts'
import { chosenGovernment, governmentsOf, revolutionOf, startRevolution } from '../city/government.ts'
import type { BuildOrder, GameState, Ground, Town } from '../game/game.ts'
import { gridDistance } from '../hex/grid.ts'
import { routeBar } from '../units/errands.ts'
import { isCaravan } from '../units/unit.ts'
import type { Unit } from '../units/unit.ts'
import { playbookOf } from './playbook.ts'

/** Caravans a nation keeps on the road at once, and has in work: this many, or one for every so many cities if that is more. */
export const MOST_CARAVANS = 2
export const CITIES_PER_CARAVAN = 3

const LADDER: readonly number[] = [Government.Chiefdom, Government.Kingdom, Government.Republic, Government.Democracy]

/** What a nation would make each turn under a government, as things stand: tax and science. */
export function worthUnder(ground: Ground, game: GameState, nation: number, government: number): number {
  const ruled: GameState = {
    ...game,
    government: game.government.map((had, owner) => (owner === nation ? government : had)),
    revolution: game.revolution.map((one, owner) => (owner === nation ? null : one)),
  }
  const budget = budgetOf(ground, ruled, nation)
  return budget.tax + budget.science
}

/** How much more a republic or a democracy must bring in to be worth a revolution, in percent. */
export const REVOLUTION_GAIN = 10

/** The government a nation should change to now, or -1 to stay as it is. */
export function governmentFor(ground: Ground, game: GameState, nation: number): number {
  if (revolutionOf(game, nation)) return -1
  const ladder = LADDER
  const now = ladder.indexOf(chosenGovernment(game, nation).id)
  const known = governmentsOf(game, nation).map((one) => one.id)
  let having = -1
  for (let step = ladder.length - 1; step > now; step--) {
    const to = ladder[step]
    if (!known.includes(to)) continue
    // A kingdom only adds to what it had. The others give and take: it counts first.
    if (to === Government.Kingdom) return to
    if (having < 0) having = worthUnder(ground, game, nation, chosenGovernment(game, nation).id)
    if (worthUnder(ground, game, nation, to) * 100 >= having * (100 + playbookOf(game, nation).revolutionGain) && worthUnder(ground, game, nation, to) > having) return to
  }
  return -1
}

/** Start the revolution the nation should have, if any. */
export function runGovernment(ground: Ground, game: GameState, nation: number): GameState {
  const to = governmentFor(ground, game, nation)
  return to < 0 ? game : (startRevolution(game, nation, to) ?? game)
}

/** The city of its own nation a caravan should open a trade route to: the nearest it can. -1 for none. */
export function routePartner(ground: Ground, game: GameState, unit: Unit): number {
  let best = -1
  let least = Infinity
  for (const city of game.cities[unit.owner] ?? []) {
    if (routeBar(ground, game, unit, city) !== '') continue
    const far = gridDistance(ground.map, unit.hex, city)
    if (far < least) {
      least = far
      best = city
    }
  }
  return best
}

/** What a nation's cities with nothing else to build should turn to. */
export interface PeacePlan {
  /** The city that works on a wonder, and the wonder. -1 for none. */
  readonly wonderCity: number
  readonly wonder: number
}

const CARAVAN: BuildOrder = { kind: 'unit', soldier: Soldier.Caravan, weapon: null }

function inWork(game: GameState, nation: number, soldier: number): number {
  return townsOf(game, nation).filter((town) => town.build?.kind === 'unit' && town.build.soldier === soldier).length
}

export function peacePlan(ground: Ground, game: GameState, nation: number): PeacePlan {
  const towns = townsOf(game, nation)
  // The wonder in work stays where it is; otherwise the oldest it could build, in the city that makes most.
  const working = towns.find((town) => town.build?.kind === 'wonder')
  let wonderCity = working?.hex ?? -1
  let wonder = working?.build?.kind === 'wonder' ? working.build.wonder : -1
  if (!working && towns.length > 0) {
    const best = [...towns].sort((a, b) => outputOf(ground, game, b).production - outputOf(ground, game, a).production || a.hex - b.hex)[0]
    const next = WONDERS.find((one) => orderBar(game, nation, best.hex, { kind: 'wonder', wonder: one.id }) === '')
    if (next) {
      wonderCity = best.hex
      wonder = next.id
    }
  }
  return { wonderCity, wonder }
}

/**
 * What a city with nothing else to build turns to, or null. A caravan is
 * a unit to keep, so it is ordered only while the nation has money to
 * spare.
 */
export function peaceOrder(ground: Ground, game: GameState, nation: number, town: Town, plan: PeacePlan, spare: number): BuildOrder | null {
  const can = (order: BuildOrder): boolean => orderBar(game, nation, town.hex, order) === ''
  if (plan.wonderCity === town.hex && plan.wonder >= 0) {
    const order: BuildOrder = { kind: 'wonder', wonder: plan.wonder }
    if (town.build?.kind === 'wonder' || can(order)) return town.build?.kind === 'wonder' ? town.build : order
  }
  // Keep at what is already in work.
  if (town.build?.kind === 'unit' && town.build.soldier === Soldier.Caravan && spare >= 0 && can(town.build)) return town.build
  if (spare < 0) return null
  const caravans = game.units.filter((unit) => unit.owner === nation && isCaravan(unit)).length + inWork(game, nation, Soldier.Caravan)
  const book = playbookOf(game, nation)
  const most = Math.max(book.mostCaravans, Math.floor((game.cities[nation]?.length ?? 0) / book.citiesPerCaravan))
  if (caravans >= most || !can(CARAVAN)) return null
  // A caravan for the wonder, or for a trade route to another of its cities.
  if (plan.wonderCity >= 0 && plan.wonderCity !== town.hex) return CARAVAN
  const probe = { owner: nation, home: town.hex, hex: town.hex } as Unit
  return routePartner(ground, game, probe) >= 0 ? CARAVAN : null
}
