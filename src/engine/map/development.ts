/**
 * What people have built on a world: its cities, roads, railroads and
 * improved land.
 *
 * A game starts on a world with nothing built on it (`emptyDevelopment`),
 * and everything here is put there in play. A `Development` sits beside the
 * `GameMap` and never changes it: the land is the land, and this is what
 * stands on it.
 * Arrays have one entry per hex, in index order (row * width + col).
 */

import { CITY_WORK_RADIUS, CitySize, Industry, SITE_ON } from '../../data/cities.ts'
import type { CitySizeId, IndustryId } from '../../data/cities.ts'
import { Improvement, IMPROVEMENTS, improvementDef } from '../../data/improvements.ts'
import { Route } from '../../data/routes.ts'
import { TERRAIN } from '../../data/terrain.ts'
import { gridDistance } from '../hex/grid.ts'
import { forEachWithin } from '../hex/regions.ts'
import { improvedAs } from './types.ts'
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
  /** Has a river running through its hex. */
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
 * anyone having to order it. Nothing keeps them apart. A city always has a
 * road, so a road that passes beside one runs into it. Railroads work the same way, and a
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
 * every link it had. A neighbor left with no link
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

/**
 * One thing a game has done to the land: a unit wrecked what it stood on,
 * Settlers finished an improvement, a stretch of road or of railroad, or
 * founded a city, or a city was bombed off the map.
 * A game keeps the list of them in order; the land as it stands is the world
 * it started on with every change carried out (see `landAfter`).
 */
export type LandChange =
  | { readonly kind: 'wreck'; readonly hex: number }
  | { readonly kind: 'improve'; readonly hex: number; readonly improvement: number }
  | { readonly kind: 'road'; readonly hex: number }
  | { readonly kind: 'rail'; readonly hex: number }
  | { readonly kind: 'raze'; readonly hex: number }
  /** Settlers changed the land itself: cleared it, drained it or planted a forest. */
  | { readonly kind: 'terrain'; readonly hex: number; readonly terrain: number }
  /**
   * Hexes go to the city on `city`, which puts citizens on them: hexes
   * within its reach that another city had and was not working (see
   * `workBar` in city/city.ts for when a city may take one).
   */
  | { readonly kind: 'land'; readonly city: number; readonly hexes: readonly number[] }
  | {
      readonly kind: 'city'
      readonly hex: number
      readonly name: string
      /** The first city of its nation. */
      readonly capital?: boolean
      /** The nation that founded it: its cities are named and roofed alike. */
      readonly region?: number
    }

/**
 * Can a road be laid on a hex? A road is its links to the roads beside it,
 * so a new stretch has to start from a road or a city next door.
 */
export function canTakeRoad(map: GameMap, development: Development, neighbors: Int32Array, hex: number): boolean {
  if (TERRAIN[map.terrain[hex]].water || development.cityAt[hex] >= 0 || development.roads[hex] !== 0) return false
  for (let d = 0; d < 6; d++) {
    const other = neighbors[hex * 6 + d]
    if (other >= 0 && (development.roads[other] !== 0 || development.cityAt[other] >= 0)) return true
  }
  return false
}

/** The world with a road on a hex, joined to every road and city beside it. */
export function roadAt(development: Development, neighbors: Int32Array, hex: number): Development {
  const roads = development.roads.slice()
  for (let d = 0; d < 6; d++) {
    const other = neighbors[hex * 6 + d]
    if (other < 0 || (development.roads[other] === 0 && development.cityAt[other] < 0)) continue
    roads[hex] |= 1 << d
    roads[other] |= 1 << ((d + 3) % 6)
  }
  return { ...development, roads }
}

/**
 * Can a railroad be laid on a hex? It goes over a road, and like a road it
 * has to start from a railroad or a city next door.
 */
export function canTakeRail(development: Development, neighbors: Int32Array, hex: number): boolean {
  if (development.cityAt[hex] >= 0 || development.roads[hex] === 0 || development.rails[hex] !== 0) return false
  for (let d = 0; d < 6; d++) {
    const other = neighbors[hex * 6 + d]
    if (other >= 0 && (development.rails[other] !== 0 || development.cityAt[other] >= 0)) return true
  }
  return false
}

/** The world with a railroad on a hex, joined to every railroad and city beside it. */
export function railAt(development: Development, neighbors: Int32Array, hex: number): Development {
  const rails = development.rails.slice()
  for (let d = 0; d < 6; d++) {
    const other = neighbors[hex * 6 + d]
    if (other < 0 || (development.rails[other] === 0 && development.cityAt[other] < 0)) continue
    rails[hex] |= 1 << d
    rails[other] |= 1 << ((d + 3) % 6)
  }
  return { ...development, rails }
}

/**
 * The world with the city on a hex gone from the map. Its roads stay. The
 * cities that are left are numbered afresh and keep the land they have; the
 * lost city's land, its own hex too, goes to the nearest city that reaches
 * it, the older of two as near.
 */
export function razeAt(map: GameMap, development: Development, neighbors: Int32Array, hex: number): Development {
  const gone = development.cityAt[hex]
  if (gone < 0) return development
  const left = development.cities.filter((city) => city.id !== gone)
  const numbered = new Map(left.map((city, id) => [city.id, id]))
  const cities = left.map((city, id) => ({ ...city, id }))
  const cityAt = new Int16Array(development.cityAt.length).fill(-1)
  for (const city of cities) cityAt[city.hex] = city.id
  const workedBy = new Int16Array(development.workedBy.length).fill(-1)
  for (let j = 0; j < workedBy.length; j++) {
    const had = development.workedBy[j]
    if (had >= 0 && had !== gone) workedBy[j] = numbered.get(had) ?? -1
  }
  for (const city of cities) {
    forEachWithin(neighbors, city.hex, CITY_WORK_RADIUS, (j, distance) => {
      if (development.workedBy[j] !== gone) return
      const worker = cities[workedBy[j]]
      if (!worker || distance < gridDistance(map, j, worker.hex)) workedBy[j] = city.id
    })
  }
  return { ...development, cities, cityAt, workedBy }
}

/**
 * Why a city cannot be founded on a hex, in a few words, or '' if it can:
 * it needs land a city can stand on, with no city on it. Nothing keeps
 * cities apart: one may be founded on the hex beside another (PLAN.md,
 * decision 177).
 */
export function cityBar(map: GameMap, development: Development, hex: number): string {
  if (development.cityAt[hex] >= 0) return 'a city stands here'
  if (!(SITE_ON[map.terrain[hex]] > 0)) return 'no city can stand on this land'
  return ''
}

/** Can a city be founded on a hex? What `cityBar` says with no words. */
export function canFound(map: GameMap, development: Development, hex: number): boolean {
  return development.cityAt[hex] < 0 && SITE_ON[map.terrain[hex]] > 0
}

/**
 * Is there room round a hex: no city nearer to it than `gap` hexes? The
 * game asks this of nobody. The computer's nations ask it of themselves
 * before they found a city (PLAN.md, decision 178): the player's Settlers
 * found where they like. Kept hex by hex until a city is founded or lost.
 */
export function hasRoom(map: GameMap, development: Development, hex: number, gap: number): boolean {
  if (!(gap > 1)) return true
  let kept = ROOM.get(development.cities)
  if (!kept || kept.map !== map) {
    kept = { map, by: new Map() }
    ROOM.set(development.cities, kept)
  }
  let room = kept.by.get(gap)
  if (!room) {
    room = new Int8Array(map.width * map.height).fill(-1)
    kept.by.set(gap, room)
  }
  if (room[hex] < 0) room[hex] = development.cities.some((city) => gridDistance(map, hex, city.hex) < gap) ? 0 : 1
  return room[hex] === 1
}

/** For each gap and each hex asked about so far, whether there is room round it (1) or not (0), by the list of cities: -1 where nobody has asked. */
const ROOM = new WeakMap<readonly City[], { readonly map: GameMap; readonly by: Map<number, Int8Array> }>()

/**
 * The world with a new town on a hex. The town takes the land within reach
 * that no city works yet or that lies nearer to it than to the city that
 * does, clears whatever was improved under it, and joins the roads beside it.
 */
export function foundAt(
  map: GameMap,
  development: Development,
  neighbors: Int32Array,
  hex: number,
  name: string,
  capital = false,
  founder = -1,
): Development {
  const id = development.cities.length
  let region = Math.max(0, founder)
  if (founder < 0) {
    let nearest = Infinity
    for (const other of development.cities) {
      const distance = gridDistance(map, hex, other.hex)
      if (distance < nearest) {
        nearest = distance
        region = other.region
      }
    }
  }
  let harbor = -1
  for (let d = 0; d < 6 && harbor < 0; d++) {
    const other = neighbors[hex * 6 + d]
    if (other >= 0 && TERRAIN[map.terrain[other]].water) harbor = d
  }
  const city: City = {
    id,
    name,
    hex,
    capital,
    region,
    population: 5,
    size: CitySize.Town,
    industry: Industry.Farming,
    port: harbor >= 0,
    harbor,
    river: map.rivers[hex] !== 0,
  }
  const cities = [...development.cities, city]
  const where = development.cityAt.slice()
  where[hex] = id
  const improvements = development.improvements.slice()
  improvements[hex] = Improvement.None
  const workedBy = development.workedBy.slice()
  forEachWithin(neighbors, hex, CITY_WORK_RADIUS, (j, distance) => {
    if (where[j] >= 0 && j !== hex) return
    const worker = cities[workedBy[j]]
    if (!worker || distance < gridDistance(map, j, worker.hex)) workedBy[j] = id
  })
  const roads = development.roads.slice()
  const rails = development.rails.slice()
  joinRoutes(neighbors, where, roads, rails)
  return { ...development, cities, cityAt: where, workedBy, roads, rails, improvements }
}

/** The world after one change. A change that no longer fits the land leaves it as it was. */
export function changeLand(
  map: GameMap,
  development: Development,
  neighbors: Int32Array,
  change: LandChange,
): Development {
  switch (change.kind) {
    case 'wreck':
      return wreckAt(development, neighbors, change.hex)
    case 'improve': {
      if (development.cityAt[change.hex] >= 0) return development
      const improvements = development.improvements.slice()
      improvements[change.hex] = change.improvement
      return { ...development, improvements }
    }
    case 'road':
      return canTakeRoad(map, development, neighbors, change.hex) ? roadAt(development, neighbors, change.hex) : development
    case 'rail':
      return canTakeRail(development, neighbors, change.hex) ? railAt(development, neighbors, change.hex) : development
    case 'raze':
      return razeAt(map, development, neighbors, change.hex)
    case 'terrain': {
      // What stood on the hex goes if the new land cannot hold it.
      const standing = development.improvements[change.hex]
      if (standing === Improvement.None || improvementDef(standing).terrains.includes(change.terrain)) return development
      const improvements = development.improvements.slice()
      improvements[change.hex] = Improvement.None
      return { ...development, improvements }
    }
    case 'land': {
      const id = development.cityAt[change.city]
      if (id < 0) return development
      let workedBy: Int16Array | null = null
      for (const hex of change.hexes) {
        if (development.cityAt[hex] >= 0 || development.workedBy[hex] === id || gridDistance(map, hex, change.city) > CITY_WORK_RADIUS) continue
        workedBy ??= development.workedBy.slice()
        workedBy[hex] = id
      }
      return workedBy ? { ...development, workedBy } : development
    }
    case 'city':
      return development.cityAt[change.hex] >= 0
        ? development
        : foundAt(map, development, neighbors, change.hex, change.name, change.capital ?? false, change.region ?? -1)
  }
}

/** The map after one change: the same map, unless Settlers changed the land of a hex. */
export function mapAfter(map: GameMap, change: LandChange): GameMap {
  if (change.kind !== 'terrain' || map.terrain[change.hex] === change.terrain) return map
  const terrain = map.terrain.slice()
  terrain[change.hex] = change.terrain
  return { ...map, terrain }
}

/** The world with every change of a game carried out on it, in order: the land itself, and what stands on it. */
export function worldAfter(
  map: GameMap,
  development: Development,
  neighbors: Int32Array,
  changes: readonly LandChange[],
): { map: GameMap; development: Development } {
  let land = map
  let now = development
  for (const change of changes) {
    land = mapAfter(land, change)
    now = changeLand(land, now, neighbors, change)
  }
  return { map: land, development: now }
}

/** What stands on the world with every change of a game carried out on it, in order. */
export function landAfter(
  map: GameMap,
  development: Development,
  neighbors: Int32Array,
  changes: readonly LandChange[],
): Development {
  return worldAfter(map, development, neighbors, changes).development
}

/**
 * Does a hex have water, as farmland needs? Water is a river through the
 * hex or through one beside it, a lake or the sea beside it, a city beside
 * it, or a neighboring hex of the same improvement that has water itself.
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
      if (TERRAIN[map.terrain[next]].water || map.rivers[next] !== 0 || development.cityAt[next] >= 0) return true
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
  // Gold in hills is farmed and mined as in mountains; a fort goes by the land itself.
  const land = improvement === Improvement.Fort ? map.terrain[hex] : improvedAs(map, hex)
  if (!def.terrains.includes(land)) return 'wrong kind of land'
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
}

export function cityLand(development: Development, neighbors: Int32Array, cityId: number): CityLand {
  const counts = IMPROVEMENTS.map(() => 0)
  let worked = 0
  const city = development.cities[cityId]
  if (city) {
    forEachWithin(neighbors, city.hex, CITY_WORK_RADIUS, (hex) => {
      if (development.workedBy[hex] !== cityId) return
      worked++
      counts[development.improvements[hex]]++
    })
  }
  return { worked, counts }
}
