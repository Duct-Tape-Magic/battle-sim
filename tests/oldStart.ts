/**
 * The start of the game as it was before the civilization course: a world
 * with its cities already built, each nation in a capital with a small army
 * and three officials, and every other city free. The game itself no longer
 * starts this way (see src/engine/game/start.ts); the tests of marching,
 * fighting, the cabinet and diplomacy still play on it, because it puts
 * armies and cities next to one another from the first turn.
 */

import { BUILDINGS } from '../src/data/buildings.ts'
import { START_TAX, START_TREASURY } from '../src/data/economy.ts'
import { MOST_NATIONS } from '../src/data/nations.ts'
import { SKIRMISH_SETUP } from '../src/engine/game/start.ts'
import type { GameSetup } from '../src/engine/game/start.ts'
import { Soldier } from '../src/data/soldiers.ts'
import type { SoldierId } from '../src/data/soldiers.ts'
import { terrainDef } from '../src/data/terrain.ts'
import { weaponByKey } from '../src/data/weapons.ts'
import { EMPTY_CABINET, startCabinet } from '../src/engine/cabinet/cabinet.ts'
import { openMarket } from '../src/engine/city/market.ts'
import { seedFromString } from '../src/engine/core/rng.ts'
import { gridDistance } from '../src/engine/hex/grid.ts'
import { HexPathfinder } from '../src/engine/hex/path.ts'
import { stepCost } from '../src/engine/units/movement.ts'
import { FRESH, mobilityOf, numbersOf } from '../src/engine/units/unit.ts'
import type { Unit } from '../src/engine/units/unit.ts'
import { allRelations, EMPTY_MARKET, LONG_AGO, Relation, STACK_LIMIT } from '../src/engine/game/game.ts'
import type { GameState, Ground, Town } from '../src/engine/game/game.ts'
import { explore } from '../src/engine/game/sight.ts'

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

/**
 * The capitals a game's nations start from, in order: the pair of
 * `skirmishBases`, then, one at a time, the capital that is the shortest
 * march from any already chosen. A capital that cannot be marched to comes
 * only when no other is left, the nearest as the crow flies first. There
 * may be fewer than were asked for: a world has only so many capitals.
 */
export function basesFor(ground: Ground, count: number): number[] {
  const pair = skirmishBases(ground)
  if (!pair) return []
  const bases = [pair[0], pair[1]]
  const { map, development } = ground
  const capitals = development.cities.filter((city) => city.capital).map((city) => city.hex)
  if (count <= 2 || capitals.length <= 2) return bases.slice(0, Math.max(0, count))
  const finder = new HexPathfinder(map, ground.neighbors)
  const onFoot = (from: number, to: number, direction: number): number => stepCost(ground, 'foot', from, to, direction)
  const costs = new Map<number, Float64Array>()
  const costFrom = (hex: number): Float64Array => {
    let cost = costs.get(hex)
    if (!cost) {
      cost = finder.spread(hex, onFoot)
      costs.set(hex, cost)
    }
    return cost
  }
  while (bases.length < count) {
    let best = -1
    let bestMarch = Infinity
    let bestFlight = Infinity
    for (const capital of capitals) {
      if (bases.includes(capital)) continue
      let march = Infinity
      let flight = Infinity
      for (const base of bases) {
        march = Math.min(march, costFrom(base)[capital])
        flight = Math.min(flight, gridDistance(map, base, capital))
      }
      if (march < bestMarch || (march === bestMarch && flight < bestFlight)) {
        best = capital
        bestMarch = march
        bestFlight = flight
      }
    }
    if (best < 0) break
    bases.push(best)
  }
  return bases
}

/** How many nations a world has capitals for: at least the two of a skirmish, at most the roster. */
export function mostNations(ground: Ground): number {
  const capitals = ground.development.cities.filter((city) => city.capital).length
  return Math.max(2, Math.min(MOST_NATIONS, capitals))
}

/** A skirmish: two nations in place and at war, the player to move. */
export function startSkirmish(ground: Ground): GameState {
  return startGame(ground, SKIRMISH_SETUP)
}

/**
 * A new game: every nation in place, the player to move. A nation the world
 * has no capital for is left out, the last of the list first.
 */
export function startGame(ground: Ground, setup: GameSetup): GameState {
  const units: Unit[] = []
  const bases = basesFor(ground, setup.nations.length)
  // A world with no two cities joined by land still gets its two nations, with nothing: there is no game on it.
  const nations = bases.length >= 2 ? setup.nations.slice(0, bases.length) : setup.nations.slice(0, 2)
  bases.forEach((base, owner) => {
    for (const unit of placeArmy(ground, base, owner, units)) units.push(unit)
  })
  const n = ground.map.width * ground.map.height
  // You find the land as you go. The computer's nations know the land from the
  // start, as they did in Civilization; they still see your units only by sight.
  const explored = nations.map((_, nation) =>
    nation === setup.player
      ? explore(
          ground,
          new Uint8Array(n),
          units.filter((unit) => unit.owner === nation).map((unit) => unit.hex),
        )
      : new Uint8Array(n).fill(1),
  )
  const game: GameState = {
    nations,
    player: setup.player,
    units,
    turn: 0,
    rng: seedFromString(`${ground.map.seed}/skirmish`),
    explored,
    home: nations.map((_, nation) => bases[nation] ?? -1),
    cities: nations.map((_, nation) => (bases[nation] === undefined ? [] : [bases[nation]])),
    towns: startingTowns(ground),
    treasury: nations.map(() => START_TREASURY),
    tax: nations.map(() => START_TAX),
    orders: [],
    changes: [],
    nextId: units.length,
    cabinets: nations.map(() => EMPTY_CABINET),
    nextOfficial: 0,
    offers: [],
    relations: allRelations(nations.length, setup.war ? Relation.War : Relation.Unmet),
    spoke: allRelations(nations.length, 0),
    talks: [],
    difficulty: setup.difficulty,
  }
  // Each nation starts with an inventor, a general and an advocate, and candidates to choose from.
  // Who they are comes from luck of its own, so that it does not shift the luck of the fights.
  const people = { ...game, rng: seedFromString(`${ground.map.seed}/cabinet`) }
  const staffed = nations.reduce((now, _, nation) => startCabinet(now, nation), people)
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
