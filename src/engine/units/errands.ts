/**
 * What a caravan does (PLAN.md, section 0.6, stage C5). Each errand uses
 * the unit up. Caravans are out of the game for now (see `SHELVED` in
 * data/soldiers.ts): no city can build one, and these rules wait for them.
 *
 * A caravan acts on a city it stands in or beside. To a city of its own
 * nation that is building a wonder it adds the Production it cost. Or it
 * opens a trade route between the city that built it and this one, its
 * own nation's or one of a nation at peace. The two cities must
 * be at least six hexes apart, a city has at most three routes, and each
 * gives both cities Trade every turn while their holders are not at war.
 */

import { watched } from '../game/watch.ts'
import { MOST_ROUTES, ROUTE_DISTANCE } from '../../data/economy.ts'
import { Soldier } from '../../data/soldiers.ts'
import { orderCost } from '../city/build.ts'
import { holderOf, ownsCity, Relation, relationOf, townAt, unitById } from '../game/game.ts'
import type { GameState, Ground, Town } from '../game/game.ts'
import { gridDistance } from '../hex/grid.ts'
import { isCaravan } from './unit.ts'
import type { Unit } from './unit.ts'

export type Errand = 'help' | 'route'

/** Something a caravan could do where it stands. */
export interface ErrandChoice {
  readonly errand: Errand
  /** The city it is done to. */
  readonly city: number
  /** Why it cannot be done, in a few words, or '' if it can. */
  readonly bar: string
  /** The money it costs. */
  readonly price: number
}

/** The Production a caravan adds to a wonder: what the caravan cost its nation. */
export function caravanWorth(game: GameState, nation: number): number {
  return orderCost(game, nation, { kind: 'unit', soldier: Soldier.Caravan, weapon: null })
}

/** The cities a unit stands beside. */
function citiesBeside(ground: Ground, hex: number): number[] {
  const list: number[] = []
  for (let d = 0; d < 6; d++) {
    const next = ground.neighbors[hex * 6 + d]
    if (next >= 0 && ground.development.cityAt[next] >= 0) list.push(next)
  }
  return list
}

/** Why a caravan cannot open a trade route to a city, or '' if it can (once it is there). */
export function routeBar(ground: Ground, game: GameState, unit: Unit, city: number): string {
  const home = townAt(game, unit.home)
  const other = townAt(game, city)
  if (!home || !ownsCity(game, unit.owner, unit.home)) return 'the city that built it is lost'
  if (!other) return 'no city there'
  if (city === unit.home) return 'this is the city that built it'
  const holder = holderOf(game, city)
  if (holder < 0) return 'a free city trades with nobody'
  if (holder !== unit.owner && relationOf(game, unit.owner, holder) !== Relation.Peace) return 'no trade with a nation you are at war with'
  if (home.routes.includes(city)) return 'the two cities trade already'
  if (gridDistance(ground.map, unit.home, city) < ROUTE_DISTANCE) return `too near the city that built it: ${ROUTE_DISTANCE} hexes or more`
  if (home.routes.length >= MOST_ROUTES) return `the city that built it has ${MOST_ROUTES} routes already`
  if (other.routes.length >= MOST_ROUTES) return `this city has ${MOST_ROUTES} routes already`
  return ''
}

/** Everything a caravan could do where it stands, with what stands in the way of each. */
export function errandsOf(ground: Ground, game: GameState, unit: Unit): ErrandChoice[] {
  const choices: ErrandChoice[] = []
  const add = (errand: Errand, city: number, bar: string, price = 0): void => {
    choices.push({ errand, city, bar, price })
  }
  if (isCaravan(unit)) {
    const here = ground.development.cityAt[unit.hex] >= 0 ? [unit.hex] : []
    for (const city of [...here, ...citiesBeside(ground, unit.hex)]) {
      const holder = holderOf(game, city)
      if (holder < 0) continue
      if (holder === unit.owner) add('help', city, townAt(game, city)?.build?.kind === 'wonder' ? '' : 'the city is building no wonder')
      add('route', city, routeBar(ground, game, unit, city))
    }
  }
  return choices
}

/** Send a caravan on an errand. The unit is used up. Null, changing nothing, if it cannot. */
function runErrandNow(ground: Ground, game: GameState, unitId: number, errand: Errand, city: number): GameState | null {
  const unit = unitById(game, unitId)
  if (!unit) return null
  const choice = errandsOf(ground, game, unit).find((one) => one.errand === errand && one.city === city)
  const town = townAt(game, city)
  if (!choice || choice.bar !== '' || !town) return null
  const after: GameState = { ...game, units: game.units.filter((other) => other.id !== unitId) }
  const withTowns = (change: (one: Town) => Town): GameState => ({ ...after, towns: after.towns.map(change) })
  if (errand === 'help') {
    const worth = caravanWorth(game, unit.owner)
    return withTowns((one) => (one.hex === city ? { ...one, shields: one.shields + worth } : one))
  }
  return withTowns((one) =>
    one.hex === city ? { ...one, routes: [...one.routes, unit.home] } : one.hex === unit.home ? { ...one, routes: [...one.routes, city] } : one,
  )
}

/** `runErrand`, told to whoever watches (game/watch.ts). */
export function runErrand(ground: Ground, game: GameState, unitId: number, errand: Errand, city: number): GameState | null {
  return watched(ground, game, () => runErrandNow(ground, game, unitId, errand, city), () => ({ kind: 'errand', unit: unitId, errand, city }))
}
