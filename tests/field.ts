/** A small world, units and games for the tests of moving and fighting. */

import { Soldier } from '../src/data/soldiers.ts'
import type { SoldierId } from '../src/data/soldiers.ts'
import { Terrain } from '../src/data/terrain.ts'
import { weaponByKey } from '../src/data/weapons.ts'
import { seedFromString } from '../src/engine/core/rng.ts'
import { BUILDINGS } from '../src/data/buildings.ts'
import { EMPTY_CABINET } from '../src/engine/cabinet/cabinet.ts'
import type { Cabinet } from '../src/engine/cabinet/cabinet.ts'
import { groundOf, LONG_AGO } from '../src/engine/game/game.ts'
import type { GameState, Ground, Town } from '../src/engine/game/game.ts'
import { emptyDevelopment } from '../src/engine/map/development.ts'
import type { City } from '../src/engine/map/development.ts'
import type { GameMap } from '../src/engine/map/types.ts'
import { FRESH, numbersOf } from '../src/engine/units/unit.ts'
import type { Unit } from '../src/engine/units/unit.ts'

export const SIZE = 9
export const at = (col: number, row: number): number => row * SIZE + col
export const MIDDLE = at(4, 4)

/** A small flat world of grassland with nothing built on it. `change` can reshape it. */
export function field(change?: (map: { terrain: Uint8Array; rivers: Uint8Array }) => void): Ground {
  const n = SIZE * SIZE
  const map: GameMap = {
    width: SIZE,
    height: SIZE,
    wrap: false,
    seed: 'test',
    terrain: new Uint8Array(n).fill(Terrain.Grassland),
    rivers: new Uint8Array(n),
    elevation: new Float32Array(n),
    temperature: new Float32Array(n),
    moisture: new Float32Array(n),
  }
  change?.(map)
  return groundOf(map, emptyDevelopment(map))
}

/** The same ground with a town on each of these hexes. */
export function settle(ground: Ground, ...hexes: number[]): Ground {
  const cityAt = ground.development.cityAt.slice()
  const cities: City[] = [...ground.development.cities]
  for (const hex of hexes) {
    cityAt[hex] = cities.length
    cities.push({
      id: cities.length,
      name: `Town ${cities.length + 1}`,
      hex,
      capital: false,
      region: 0,
      population: 5,
      size: 0,
      industry: 0,
      port: false,
      harbor: -1,
      river: false,
    })
  }
  return { ...ground, development: { ...ground.development, cities, cityAt } }
}

/** A unit with all its Movement, not dug in. */
export function unit(
  id: number,
  owner: number,
  hex: number,
  soldier: SoldierId = Soldier.Infantry,
  weapon = 'musket',
): Unit {
  const made: Unit = { ...FRESH, id, owner, hex, soldier, weapon: weaponByKey(weapon).id, movesLeft: 0 }
  return { ...made, movesLeft: numbersOf(made).movement }
}

/** A cabinet with nobody in it and no candidates on the way. */
export const NO_CABINET: Cabinet = { ...EMPTY_CABINET, refreshAt: 1_000_000 }

/** A game on the small world in which both sides know all the land. */
export function game(...units: Unit[]): GameState {
  const known = new Uint8Array(SIZE * SIZE).fill(1)
  return {
    nations: [
      { name: 'A', color: 0x2e6fd6, leader: '', personality: 2 },
      { name: 'B', color: 0xc0392b, leader: '', personality: 2 },
    ],
    player: 0,
    units,
    turn: 0,
    rng: seedFromString('test'),
    explored: [known, known],
    home: [-1, -1],
    cities: [[], []],
    towns: [],
    treasury: [10000, 10000],
    tax: [30, 30],
    orders: [],
    changes: [],
    nextId: units.reduce((most, one) => Math.max(most, one.id + 1), 0),
    // Empty cabinets, to which nobody comes forward: a test that wants officials seats them itself.
    cabinets: [NO_CABINET, NO_CABINET],
    nextOfficial: 0,
    offers: [],
    // The two have met and are at war: a test of talks and treaties sets its own.
    relations: [
      [1, 1],
      [1, 1],
    ],
    spoke: [
      [0, 0],
      [0, 0],
    ],
    talks: [],
    difficulty: 2,
  }
}

/** More recruits and weapons than any test will use up: nothing is scarce, so everything costs its price. */
export const PLENTY = 1000

/**
 * A city as the game knows it, with this many citizens and nothing else. Its
 * market has plenty of recruits and of every weapon a nation starts with, so
 * that a test of something else never runs short; a test of the market sets
 * its own stock.
 */
export function town(hex: number, citizens = 3): Town {
  return {
    hex,
    citizens,
    food: 0,
    buildings: BUILDINGS.map(() => 0),
    auto: true,
    worked: [],
    taken: LONG_AGO,
    bought: LONG_AGO,
    recruits: PLENTY,
    materials: 0,
    stock: ['musket', 'sabre-and-lance', 'field-gun'].map((key) => ({ weapon: weaponByKey(key).id, quirk: 0, count: PLENTY })),
    depot: [],
  }
}

/** The same city with plenty of one more weapon in its market, of a design with this quirk. */
export function stocked(place: Town, weapon: string, quirk = 0, count = PLENTY): Town {
  return { ...place, stock: [...place.stock, { weapon: weaponByKey(weapon).id, quirk, count }] }
}

/** Settlers with all their Movement. */
export function settlers(id: number, owner: number, hex: number): Unit {
  return { ...FRESH, id, owner, hex, soldier: Soldier.Settlers, weapon: null, movesLeft: 2 }
}

/** The neighbor of a hex in a direction. */
export function toward(ground: Ground, hex: number, direction: number): number {
  return ground.neighbors[hex * 6 + direction]
}
