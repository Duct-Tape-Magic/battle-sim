/**
 * What caravans and envoys do (PLAN.md, section 0.6, stage C5). Each errand
 * uses the unit up.
 *
 * A caravan acts on a city it stands in or beside. To a city of its own
 * nation that is building a wonder it adds the Production it cost. Or it
 * opens a trade route between the city that built it and this one, its
 * own nation's or one of a nation at peace. The two cities must
 * be at least six hexes apart, a city has at most three routes, and each
 * gives both cities Trade every turn while their holders are not at war.
 *
 * An envoy, beside a city of another nation, opens an embassy (the Nations
 * screen then shows that nation's figures), tries to steal a discovery, or
 * pays to stir the city up: it is in disorder for three turns.
 */

import {
  MOST_ROUTES,
  ROUTE_DISTANCE,
  STEAL_PERCENT,
  STIR_MONEY_PER_CITIZEN,
  STIR_TURNS,
} from '../../data/economy.ts'
import { Soldier } from '../../data/soldiers.ts'
import { orderCost } from '../city/build.ts'
import { chosenGovernment } from '../city/government.ts'
import { nextUint32 } from '../core/rng.ts'
import { holderOf, ownsCity, Relation, relationOf, townAt, unitById } from '../game/game.ts'
import type { GameState, Ground, Town } from '../game/game.ts'
import { gridDistance } from '../hex/grid.ts'
import { learn, scienceOf } from '../science/science.ts'
import { isCaravan, isEnvoy } from './unit.ts'
import type { Unit } from './unit.ts'

export type Errand = 'help' | 'route' | 'embassy' | 'steal' | 'stir'

/** Something a caravan or an envoy could do where it stands. */
export interface ErrandChoice {
  readonly errand: Errand
  /** The city it is done to. */
  readonly city: number
  /** Why it cannot be done, in a few words, or '' if it can. */
  readonly bar: string
  /** The money it costs. */
  readonly price: number
}

/** Does nation a have an embassy with nation b? */
export function hasEmbassy(game: GameState, a: number, b: number): boolean {
  return (game.embassies?.[a]?.[b] ?? 0) > 0
}

/** The discoveries a nation could steal from another: what the other knows and it does not. */
export function stealable(game: GameState, nation: number, from: number): string[] {
  const known = scienceOf(game, nation).known
  return scienceOf(game, from).known.filter((key) => !known.includes(key))
}

/** What it costs to stir a city up. */
export function stirPrice(town: Town): number {
  return town.citizens * STIR_MONEY_PER_CITIZEN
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

/** Everything a caravan or an envoy could do where it stands, with what stands in the way of each. */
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
  if (isEnvoy(unit)) {
    for (const city of citiesBeside(ground, unit.hex)) {
      const holder = holderOf(game, city)
      const town = townAt(game, city)
      if (holder < 0 || holder === unit.owner || !town) continue
      add('embassy', city, hasEmbassy(game, unit.owner, holder) ? 'you have an embassy with them already' : '')
      add('steal', city, stealable(game, unit.owner, holder).length > 0 ? '' : 'they know nothing you do not')
      const price = stirPrice(town)
      const bar = chosenGovernment(game, holder).steady
        ? 'the people of a democracy cannot be stirred up'
        : game.home[holder] === city
          ? 'a capital cannot be stirred up'
          : town.stirred > 0
            ? 'it is stirred up already'
            : (game.treasury[unit.owner] ?? 0) < price
              ? 'not enough money'
              : ''
      add('stir', city, bar, price)
    }
  }
  return choices
}

export interface ErrandDone {
  readonly game: GameState
  /** For a theft: the key of the discovery stolen, or null when the envoy was caught. */
  readonly stolen: string | null
}

/** Send a caravan or an envoy on an errand. The unit is used up. Null, changing nothing, if it cannot. */
export function runErrand(ground: Ground, game: GameState, unitId: number, errand: Errand, city: number): ErrandDone | null {
  const unit = unitById(game, unitId)
  if (!unit) return null
  const choice = errandsOf(ground, game, unit).find((one) => one.errand === errand && one.city === city)
  const town = townAt(game, city)
  if (!choice || choice.bar !== '' || !town) return null
  const owner = unit.owner
  let after: GameState = { ...game, units: game.units.filter((other) => other.id !== unitId) }
  const withTowns = (change: (one: Town) => Town): GameState => ({ ...after, towns: after.towns.map(change) })
  let stolen: string | null = null
  if (errand === 'help') {
    const worth = caravanWorth(game, owner)
    after = withTowns((one) => (one.hex === city ? { ...one, shields: one.shields + worth } : one))
  } else if (errand === 'route') {
    after = withTowns((one) =>
      one.hex === city ? { ...one, routes: [...one.routes, unit.home] } : one.hex === unit.home ? { ...one, routes: [...one.routes, city] } : one,
    )
  } else if (errand === 'embassy') {
    const with_ = holderOf(game, city)
    after = { ...after, embassies: after.embassies.map((row, a) => (a === owner ? row.map((had, b) => (b === with_ ? 1 : had)) : row)) }
  } else if (errand === 'steal') {
    const from = holderOf(game, city)
    const rng = { ...game.rng }
    const caught = (nextUint32(rng) / 4294967296) * 100 >= STEAL_PERCENT
    const open = stealable(game, owner, from)
    const pick = open[Math.floor((nextUint32(rng) / 4294967296) * open.length)]
    after = { ...after, rng }
    if (!caught && pick !== undefined) {
      after = learn(after, owner, pick)
      stolen = pick
    }
  } else {
    after = withTowns((one) => (one.hex === city ? { ...one, stirred: STIR_TURNS } : one))
    after = { ...after, treasury: after.treasury.map((money, nation) => (nation === owner ? money - choice.price : money)) }
  }
  return { game: after, stolen }
}
