/**
 * What people have built on a world: its cities, roads, railroads and
 * improved land.
 *
 * A `Development` is a snapshot for one year. It sits beside the `GameMap`
 * and never changes it: the land is the land, and this is what stands on it.
 * Arrays have one entry per hex, in index order (row * width + col).
 */

import { CITY_WORK_RADIUS } from '../../data/cities.ts'
import type { CitySizeId, IndustryId } from '../../data/cities.ts'
import { Improvement, IMPROVEMENTS, improvementDef } from '../../data/improvements.ts'
import { Route } from '../../data/routes.ts'
import { TERRAIN } from '../../data/terrain.ts'
import { forEachWithin } from '../hex/regions.ts'
import type { GameMap } from './types.ts'

export interface City {
  /** Its position in the list of cities. */
  readonly id: number
  readonly name: string
  /** The hex it stands on. */
  readonly hex: number
  /** One of the few great seats of power the nations will be built around. */
  readonly capital: boolean
  /** Which part of the world it belongs to: the number of its nearest capital. */
  readonly region: number
  /** Thousands of people. */
  readonly population: number
  readonly size: CitySizeId
  readonly industry: IndustryId
  /** Stands beside the open sea. */
  readonly port: boolean
  /** The direction of the water its harbor faces, or -1 with no harbor. */
  readonly harbor: number
  /** Has a river along one of its sides. */
  readonly river: boolean
}

export interface Development {
  /** The year this is a picture of. */
  readonly year: number
  readonly cities: readonly City[]
  /** The id of the city on each hex, or -1. */
  readonly cityAt: Int16Array
  /** The id of the city that works each hex, or -1. A city works its own hex. */
  readonly workedBy: Int16Array
  /**
   * Roads and railroads. Bit d is set when a route leaves the hex toward its
   * neighbor in direction d (0 = E, 1 = NE, 2 = NW, 3 = W, 4 = SW, 5 = SE).
   * Both hexes carry the bit, each for its own side. A hex has a road when
   * any of its bits is set, and a city always has one. Neighboring hexes
   * that both have a road are always linked (see joinRoutes).
   */
  readonly roads: Uint8Array
  /** The same, for the links that are railroads. A railroad is always also a road. */
  readonly rails: Uint8Array
  /** The improvement on each hex (see src/data/improvements.ts). */
  readonly improvements: Uint8Array
}

/** A world with nothing built on it. */
export function emptyDevelopment(map: GameMap, year = 1800): Development {
  const n = map.width * map.height
  return {
    year,
    cities: [],
    cityAt: new Int16Array(n).fill(-1),
    workedBy: new Int16Array(n).fill(-1),
    roads: new Uint8Array(n),
    rails: new Uint8Array(n),
    improvements: new Uint8Array(n),
  }
}

/** The route leaving a hex in a direction: none, a road or a railroad. */
export function routeAt(development: Development, hex: number, direction: number): number {
  const bit = 1 << direction
  if ((development.rails[hex] & bit) !== 0) return Route.Railroad
  return (development.roads[hex] & bit) !== 0 ? Route.Road : Route.None
}

/**
 * Join up the routes, as in Civilization: a hex either has a road or it has
 * not, and two neighboring hexes that both have one are linked without
 * anyone having to order it. Nothing keeps them apart: where a river runs
 * between them, the link is a bridge. A city always has a road, so a road
 * that passes beside one runs into it. Railroads work the same way, and a
 * railroad hex beside a road hex is joined to it by road.
 *
 * Sets the missing links in `roads` and `rails` in place. Call it whenever a
 * road or railroad is added.
 */
export function joinRoutes(
  neighbors: Int32Array,
  cityAt: Int16Array,
  roads: Uint8Array,
  rails: Uint8Array,
): void {
  // Joining never gives a road to a hex that had none, so who has one is settled before any link is set.
  const hasRoad = new Uint8Array(roads.length)
  const hasRail = new Uint8Array(roads.length)
  for (let hex = 0; hex < roads.length; hex++) {
    if (roads[hex] !== 0 || cityAt[hex] >= 0) hasRoad[hex] = 1
    if (rails[hex] !== 0) hasRail[hex] = 1
  }
  for (let hex = 0; hex < roads.length; hex++) {
    if (hasRoad[hex] === 0) continue
    // East, north-east and north-west: each pair of neighbors is looked at once.
    for (let d = 0; d < 3; d++) {
      const other = neighbors[hex * 6 + d]
      if (other < 0 || hasRoad[other] === 0) continue
      const bit = 1 << d
      const back = 1 << (d + 3)
      roads[hex] |= bit
      roads[other] |= back
      if (hasRail[hex] === 1 && hasRail[other] === 1) {
        rails[hex] |= bit
        rails[other] |= back
      }
    }
  }
}

/** What a Wreck order would destroy on a hex. */
export type Wreckable = 'improvement' | 'railroad' | 'road'

/**
 * What a unit standing on a hex would wreck, or null if nothing there can
 * be. One thing goes at a time, as in Civilization: the improvement first (a
 * fort is one), then the railroad, which leaves its road, then the road.
 * Nothing in a city can be wrecked.
 */
export function wreckableAt(development: Development, hex: number): Wreckable | null {
  if (development.cityAt[hex] >= 0) return null
  if (development.improvements[hex] !== Improvement.None) return 'improvement'
  if (development.rails[hex] !== 0) return 'railroad'
  return development.roads[hex] !== 0 ? 'road' : null
}

/**
 * The world after one Wreck order on a hex: a new snapshot, or the same one
 * if nothing there can be wrecked. What is wrecked is simply gone.
 *
 * A road is its links to the roads beside it, so wrecking a hex's road cuts
 * every link it had, and the bridges with them. A neighbor left with no link
 * at all has no road any more: a stretch cut off on every side leads nowhere.
 * A city keeps its road whatever happens next to it.
 */
export function wreckAt(development: Development, neighbors: Int32Array, hex: number): Development {
  const what = wreckableAt(development, hex)
  if (what === null) return development
  if (what === 'improvement') {
    const improvements = development.improvements.slice()
    improvements[hex] = Improvement.None
    return { ...development, improvements }
  }
  const cut = (links: Uint8Array): Uint8Array => {
    const next = links.slice()
    for (let d = 0; d < 6; d++) {
      const other = neighbors[hex * 6 + d]
      if (other >= 0) next[other] &= ~(1 << ((d + 3) % 6))
    }
    next[hex] = 0
    return next
  }
  if (what === 'railroad') return { ...development, rails: cut(development.rails) }
  return { ...development, roads: cut(development.roads) }
}

/** The world with every Wreck order of a game carried out on it, in order. */
export function wreckedDevelopment(
  development: Development,
  neighbors: Int32Array,
  wrecks: readonly number[],
): Development {
  let now = development
  for (const hex of wrecks) now = wreckAt(now, neighbors, hex)
  return now
}

/**
 * Does a hex have water next door, as farmland needs? Water is a river along
 * one of its sides, a lake or the sea beside it, a city beside it, or a
 * neighboring hex of the same improvement that has water itself.
 */
export function hasWaterNextDoor(
  map: GameMap,
  development: Development,
  neighbors: Int32Array,
  hex: number,
  improvement: number = Improvement.Farmland,
): boolean {
  // Follow the chain of improved hexes outward until one of them has water of its own.
  const seen = new Set([hex])
  const queue = [hex]
  for (let k = 0; k < queue.length; k++) {
    const here = queue[k]
    if (map.rivers[here] !== 0) return true
    for (let d = 0; d < 6; d++) {
      const next = neighbors[here * 6 + d]
      if (next < 0) continue
      if (TERRAIN[map.terrain[next]].water || development.cityAt[next] >= 0) return true
      if (development.improvements[next] === improvement && !seen.has(next)) {
        seen.add(next)
        queue.push(next)
      }
    }
  }
  return false
}

/**
 * Why an improvement cannot go on a hex, in a few words, or '' if it can.
 * Checks the land and the water, not who would pay for it.
 */
export function improvementBar(
  map: GameMap,
  development: Development,
  neighbors: Int32Array,
  hex: number,
  improvement: number,
): string {
  const def = improvementDef(improvement)
  if (development.cityAt[hex] >= 0) return 'a city stands here'
  if (!def.terrains.includes(map.terrain[hex])) return 'wrong kind of land'
  if (def.needsWater && !hasWaterNextDoor(map, development, neighbors, hex, improvement)) {
    return 'no water next door'
  }
  return ''
}

/** The improvements a hex could take as things stand, by id. */
export function possibleImprovements(
  map: GameMap,
  development: Development,
  neighbors: Int32Array,
  hex: number,
): number[] {
  const out: number[] = []
  for (const def of IMPROVEMENTS) {
    if (def.id === Improvement.None) continue
    if (improvementBar(map, development, neighbors, hex, def.id) === '') out.push(def.id)
  }
  return out
}

/** What a city gets from the land it works. */
export interface CityLand {
  /** Hexes of land the city works, its own included. */
  readonly worked: number
  /** How many of each improvement, by improvement id. */
  readonly counts: number[]
  readonly food: number
  readonly materials: number
}

export function cityLand(development: Development, neighbors: Int32Array, cityId: number): CityLand {
  const counts = IMPROVEMENTS.map(() => 0)
  let worked = 0
  let food = 0
  let materials = 0
  const city = development.cities[cityId]
  if (city) {
    forEachWithin(neighbors, city.hex, CITY_WORK_RADIUS, (hex) => {
      if (development.workedBy[hex] !== cityId) return
      worked++
      const def = improvementDef(development.improvements[hex])
      counts[def.id]++
      food += def.food
      materials += def.materials
    })
  }
  return { worked, counts, food, materials }
}
