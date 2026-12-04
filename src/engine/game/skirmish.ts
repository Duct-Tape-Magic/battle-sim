/**
 * Setting up a game: two nations on a generated world, each with its
 * capital, a small army and a little money.
 *
 * The two start at the two capitals that are the shortest march apart, so
 * they share a landmass and meet quickly. Every other city is free.
 * Everything here follows from the world alone: the same world always gives
 * the same start.
 */

import { BUILDINGS } from '../../data/buildings.ts'
import { START_TAX, START_TREASURY } from '../../data/economy.ts'
import { Soldier } from '../../data/soldiers.ts'
import type { SoldierId } from '../../data/soldiers.ts'
import { terrainDef } from '../../data/terrain.ts'
import { weaponByKey } from '../../data/weapons.ts'
import { EMPTY_CABINET, startCabinet } from '../cabinet/cabinet.ts'
import { openMarket } from '../city/market.ts'
import { seedFromString } from '../core/rng.ts'
import { HexPathfinder } from '../hex/path.ts'
import { stepCost } from '../units/movement.ts'
import { FRESH, mobilityOf, numbersOf } from '../units/unit.ts'
import type { Unit } from '../units/unit.ts'
import { EMPTY_MARKET, LONG_AGO, STACK_LIMIT } from './game.ts'
import type { GameState, Ground, Nation, Town } from './game.ts'
import { explore } from './sight.ts'

export const SKIRMISH_NATIONS: readonly Nation[] = [
  { name: 'Your army', color: 0x2e6fd6 },
  { name: 'Enemy army', color: 0xc0392b },
]

/**
 * What each side starts with, all of it weapons a nation has from the start.
 * The first three stand in the capital; the rest camp around it.
 */
export const SKIRMISH_ARMY: readonly (readonly [SoldierId, string])[] = [
  [Soldier.Infantry, 'musket'],
  [Soldier.Infantry, 'musket'],
  [Soldier.Gunners, 'field-gun'],
  [Soldier.Guards, 'musket'],
  [Soldier.Scouts, 'musket'],
  [Soldier.Cavalry, 'sabre-and-lance'],
  [Soldier.Cavalry, 'sabre-and-lance'],
]

/**
 * The two cities the armies start from: the pair of capitals the shortest
 * march apart on foot (any two cities if the capitals share no land), the
 * lower-numbered one first. Null on a world with no two cities joined by land.
 */
export function skirmishBases(ground: Ground): readonly [number, number] | null {
  const { map, development, neighbors } = ground
  const finder = new HexPathfinder(map, neighbors)
  const onFoot = (from: number, to: number, direction: number): number => stepCost(ground, 'foot', from, to, direction)
  const closestPair = (hexes: readonly number[]): readonly [number, number] | null => {
    let best: readonly [number, number] | null = null
    let bestCost = Infinity
    for (let a = 0; a < hexes.length - 1; a++) {
      const costs = finder.spread(hexes[a], onFoot)
      for (let b = a + 1; b < hexes.length; b++) {
        if (costs[hexes[b]] < bestCost) {
          bestCost = costs[hexes[b]]
          best = [hexes[a], hexes[b]]
        }
      }
    }
    return best
  }
  const capitals = development.cities.filter((city) => city.capital).map((city) => city.hex)
  return closestPair(capitals) ?? closestPair(development.cities.map((city) => city.hex))
}

/** A city's citizens on the first turn: 1 to 5, in step with the 3,000 to 25,000 people the world gave it. */
export function startingCitizens(population: number): number {
  return Math.min(5, Math.max(1, Math.ceil(population / 5)))
}

/**
 * Every city of a world as a game finds it: its first citizens, an empty
 * store, no buildings, on auto, and a market with all its recruits and its
 * normal stock of the weapons every nation starts with.
 */
export function startingTowns(ground: Ground): Town[] {
  return ground.development.cities.map((city) =>
    openMarket(ground, {
      hex: city.hex,
      citizens: startingCitizens(city.population),
      food: 0,
      buildings: BUILDINGS.map(() => 0),
      auto: true,
      worked: [],
      taken: LONG_AGO,
      bought: LONG_AGO,
      ...EMPTY_MARKET,
    }),
  )
}

/** A new game: both nations in place, the player to move. */
export function startSkirmish(ground: Ground): GameState {
  const units: Unit[] = []
  const bases = skirmishBases(ground)
  if (bases) {
    bases.forEach((base, owner) => {
      for (const unit of placeArmy(ground, base, owner, units)) units.push(unit)
    })
  }
  const n = ground.map.width * ground.map.height
  // You find the land as you go. The computer's army knows the land from the
  // start, as it did in Civilization; it still sees your units only by sight.
  const explored = SKIRMISH_NATIONS.map((_, nation) =>
    nation === 0
      ? explore(
          ground,
          new Uint8Array(n),
          units.filter((unit) => unit.owner === nation).map((unit) => unit.hex),
        )
      : new Uint8Array(n).fill(1),
  )
  const game: GameState = {
    nations: SKIRMISH_NATIONS,
    player: 0,
    units,
    turn: 0,
    rng: seedFromString(`${ground.map.seed}/skirmish`),
    explored,
    home: SKIRMISH_NATIONS.map((_, nation) => (bases ? bases[nation] : -1)),
    cities: SKIRMISH_NATIONS.map((_, nation) => (bases ? [bases[nation]] : [])),
    towns: startingTowns(ground),
    treasury: SKIRMISH_NATIONS.map(() => START_TREASURY),
    tax: SKIRMISH_NATIONS.map(() => START_TAX),
    orders: [],
    changes: [],
    nextId: units.length,
    cabinets: SKIRMISH_NATIONS.map(() => EMPTY_CABINET),
    nextOfficial: 0,
    offers: [],
  }
  // Each nation starts with an inventor, a general and an advocate, and candidates to choose from.
  // Who they are comes from luck of its own, so that it does not shift the luck of the fights.
  const people = { ...game, rng: seedFromString(`${ground.map.seed}/cabinet`) }
  const staffed = SKIRMISH_NATIONS.reduce((now, _, nation) => startCabinet(now, nation), people)
  return { ...staffed, rng: game.rng }
}

function placeArmy(ground: Ground, base: number, owner: number, placed: readonly Unit[]): Unit[] {
  const { map, neighbors } = ground
  const army: Unit[] = []
  const count = (hex: number): number =>
    placed.filter((unit) => unit.hex === hex).length + army.filter((unit) => unit.hex === hex).length
  const heldByOther = (hex: number): boolean => placed.some((unit) => unit.hex === hex && unit.owner !== owner)

  // The base, then the hexes around it, then the hexes around those.
  const spots = [base]
  for (let ring = 0; ring < 2; ring++) {
    for (const hex of [...spots]) {
      for (let d = 0; d < 6; d++) {
        const next = neighbors[hex * 6 + d]
        if (next >= 0 && !spots.includes(next)) spots.push(next)
      }
    }
  }

  SKIRMISH_ARMY.forEach(([soldier, weaponKey], index) => {
    const unit: Unit = {
      ...FRESH,
      id: placed.length + army.length,
      owner,
      hex: base,
      soldier,
      weapon: weaponByKey(weaponKey).id,
      movesLeft: 0,
    }
    const mobility = mobilityOf(unit)
    const fits = (hex: number): boolean =>
      mobility !== null && terrainDef(map.terrain[hex]).moveCost[mobility] !== null && !heldByOther(hex)
    // Three in the base; after that, a hex of its own if there is one, or else any hex with room.
    const hex =
      (index < STACK_LIMIT ? undefined : spots.find((spot) => spot !== base && fits(spot) && count(spot) === 0)) ??
      spots.find((spot) => fits(spot) && count(spot) < STACK_LIMIT)
    if (hex === undefined) return
    army.push({ ...unit, hex, movesLeft: numbersOf(unit).movement })
  })
  return army
}
