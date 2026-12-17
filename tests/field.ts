/** A small world, units and games for the tests of moving and fighting. */

import { SPECIAL_SHIELD } from '../src/engine/map/types.ts'
import { Soldier } from '../src/data/soldiers.ts'
import type { SoldierId } from '../src/data/soldiers.ts'
import { Terrain } from '../src/data/terrain.ts'
import { weaponByKey } from '../src/data/weapons.ts'
import { seedFromString } from '../src/engine/core/rng.ts'
import { BUILDINGS } from '../src/data/buildings.ts'
import { START_RATES } from '../src/data/economy.ts'
import { DISCOVERIES } from '../src/data/discoveries.ts'
import type { Science } from '../src/engine/game/game.ts'
import { freshRule, groundOf } from '../src/engine/game/game.ts'
import type { GameState, Ground, Town } from '../src/engine/game/game.ts'
import type { PowerRecord } from '../src/engine/game/power.ts'
import { emptyDevelopment } from '../src/engine/map/development.ts'
import type { City } from '../src/engine/map/development.ts'
import type { GameMap } from '../src/engine/map/types.ts'
import { FRESH, numbersOf } from '../src/engine/units/unit.ts'
import type { Unit } from '../src/engine/units/unit.ts'

export const SIZE = 9
export const at = (col: number, row: number): number => row * SIZE + col
export const MIDDLE = at(4, 4)

/**
 * A small flat world of grassland with nothing built on it. All of it has
 * rich soil, so a hex gives 2 Food and 1 Production. `change` can reshape it.
 */
export function field(change?: (map: { terrain: Uint8Array; rivers: Uint8Array; specials: Uint8Array }) => void): Ground {
  const n = SIZE * SIZE
  const map: GameMap = {
    width: SIZE,
    height: SIZE,
    wrap: false,
    seed: 'test',
    terrain: new Uint8Array(n).fill(Terrain.Grassland),
    rivers: new Uint8Array(n),
    specials: new Uint8Array(n).fill(SPECIAL_SHIELD),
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

/** The power graphs of nations that hold so much each, the same on all three, as one turn has ended. */
export function graphs(...held: number[]): PowerRecord {
  const lines = held.map((one) => [one])
  return { from: 0, military: lines, tech: lines, civil: lines }
}

/** A unit with all its Movement, not dug in. */
export function unit(
  id: number,
  owner: number,
  hex: number,
  soldier: SoldierId = Soldier.Attacker,
  weapon = 'musket',
): Unit {
  const made: Unit = { ...FRESH, id, owner, hex, soldier, weapon: weaponByKey(weapon).id, movesLeft: 0 }
  return { ...made, movesLeft: numbersOf(made).movement }
}

/**
 * What a nation in a test knows unless the test says otherwise: the first
 * three ages and the first firearms, so that it can raise muskets, sabres
 * and cannon. (A real game starts knowing nothing.)
 */
export const KNOWN: Science = {
  known: DISCOVERIES.filter((one) => one.age < 4 || ['gunpowder', 'cannon-founding', 'light-horse'].includes(one.key)).map((one) => one.key),
  researching: null,
  beakers: 0,
}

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
    rates: [START_RATES, START_RATES],
    science: [KNOWN, KNOWN],
    changes: [],
    nextId: units.reduce((most, one) => Math.max(most, one.id + 1), 0),
    // Both nations train Defenders, as every nation does at the start.
    drills: [Soldier.Defender, Soldier.Defender],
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
    // The first level: the rivals play by the 1.0 playbook.
    difficulty: 0,
    ...freshRule(2),
  }
}

/** A city as the game knows it, with this many citizens and nothing else: no order, no buildings, on auto. */
export function town(hex: number, citizens = 3): Town {
  return {
    hex,
    citizens,
    food: 0,
    shields: 0,
    build: null,
    buildings: BUILDINGS.map(() => 0),
    auto: true,
    worked: [],
    taxmen: 0,
    scientists: 0,
    port: false,
    routes: [],
  }
}

/** Settlers with all their Movement. */
export function settlers(id: number, owner: number, hex: number): Unit {
  return { ...FRESH, id, owner, hex, soldier: Soldier.Settlers, weapon: null, movesLeft: 2 }
}

/** The neighbor of a hex in a direction. */
export function toward(ground: Ground, hex: number, direction: number): number {
  return ground.neighbors[hex * 6 + direction]
}
