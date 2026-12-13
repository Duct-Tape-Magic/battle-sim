/**
 * What a nation the three bots play knows of the world: what a player in
 * its place sees on the map, and nothing else (the user's rule of 11
 * December 2026: "The rival should see the exact same thing as a human
 * player").
 *
 * - **The land.** Only what it has explored (`game.explored`): it plans no
 *   way over land or water it has not seen, and reckons a place for a city
 *   by the land it has seen round it.
 * - **Cities.** Those that stand on land it has explored, as the map shows
 *   them to a player.
 * - **Units.** Its own, and those of others that it sees now.
 *
 * Until then a rival knew the whole map and every city from the first
 * turn. A table with `military.seesAll` at 1 still does: for the tools, to
 * measure what the rule costs, and never trained.
 */

import { SITE_NEAR, SITE_ON, SITE_RIVER, SITE_SPECIAL } from '../../data/cities.ts'
import { SPECIALS } from '../../data/land.ts'
import type { GameState, Ground } from '../game/game.ts'
import { explore, seesUnit, sightOf } from '../game/sight.ts'
import { landsOf } from '../ai/navy.ts'
import { siteWorth } from '../game/start.ts'
import { gridDistance } from '../hex/grid.ts'
import type { Spread } from '../hex/path.ts'
import { forEachWithin } from '../hex/regions.ts'
import { SPECIAL_RESOURCE } from '../map/types.ts'
import { isWater, routeTo } from '../units/movement.ts'
import type { Mobility } from '../units/unit.ts'
import type { BotTable } from './table.ts'

export interface Known {
  /** True for a nation that knows everything (a table of the tools). */
  readonly all: boolean
  /** 1 on every hex it has explored. */
  readonly explored: Uint8Array
  /** 1 on every hex it has not: no way it plans leads through one. Nothing for a nation that knows everything. */
  readonly closed: Uint8Array | undefined
  /** A short name for what is closed, as `routeTo` tells one search from another. */
  readonly key: string
}

const KEPT = new WeakMap<Uint8Array, Known>()
const EVERYTHING = new Map<number, Known>()
let serial = 0

/** What a nation knows of the land now. The answer is kept for what it has explored: nobody may change it. */
export function knownOf(ground: Ground, game: GameState, nation: number): Known {
  const explored = game.explored[nation]
  const hexes = ground.map.width * ground.map.height
  if (!explored || explored.length !== hexes || (game.bots?.[nation]?.military.seesAll ?? 0) >= 0.5) {
    let all = EVERYTHING.get(hexes)
    if (!all) {
      all = { all: true, explored: new Uint8Array(hexes).fill(1), closed: undefined, key: '' }
      EVERYTHING.set(hexes, all)
    }
    return all
  }
  let known = KEPT.get(explored)
  if (!known) {
    const closed = new Uint8Array(hexes)
    for (let hex = 0; hex < hexes; hex++) closed[hex] = explored[hex] === 1 ? 0 : 1
    known = { all: false, explored, closed, key: ` x${++serial}` }
    KEPT.set(explored, known)
  }
  return known
}

/** What it costs a kind of unit to get to a hex from everywhere else, by the land the nation knows. */
export function knownRoute(ground: Ground, mobility: Mobility, target: number, known: Known): Spread {
  return known.closed ? routeTo(ground, mobility, target, known.closed, known.key) : routeTo(ground, mobility, target)
}

/** The cities the nation knows of: those on land it has explored. */
export function knownCities(ground: Ground, known: Known): readonly number[] {
  const cities = ground.development.cities
  if (known.all) return cities.map((city) => city.hex)
  const list: number[] = []
  for (const city of cities) if (known.explored[city.hex] === 1) list.push(city.hex)
  return list
}

const SEEN = new WeakMap<GameState['units'], Map<number, Set<number>>>()

/** The hexes where units of other nations stand that the nation sees now. */
export function othersSeen(ground: Ground, game: GameState, nation: number): Set<number> {
  let kept = SEEN.get(game.units)
  if (!kept) {
    kept = new Map()
    SEEN.set(game.units, kept)
  }
  let seen = kept.get(nation)
  if (!seen) {
    seen = new Set()
    const all = knownOf(ground, game, nation).all
    const sight = all ? null : sightOf(ground, game, nation)
    for (const unit of game.units) {
      if (unit.owner === nation) continue
      if (!sight || (sight.visible[unit.hex] === 1 && seesUnit(ground, sight, unit))) seen.add(unit.hex)
    }
    kept.set(nation, seen)
  }
  return seen
}

const WORTHS = new WeakMap<Uint8Array, Float64Array>()

/**
 * How good a place a hex is for a city as far as the nation knows: as
 * `siteWorth` counts it, with nothing for the land round it that it has
 * not seen. A hex it has not explored is worth nothing.
 */
export function knownWorth(ground: Ground, known: Known, hex: number): number {
  if (known.all) return siteWorth(ground, hex)
  if (known.explored[hex] !== 1) return 0
  let kept = WORTHS.get(known.explored)
  if (!kept) {
    kept = new Float64Array(known.explored.length).fill(NaN)
    WORTHS.set(known.explored, kept)
  }
  const had = kept[hex]
  if (had === had) return had
  const { map } = ground
  let worth = SITE_ON[map.terrain[hex]] ?? 0
  forEachWithin(ground.neighbors, hex, 2, (other, distance) => {
    if (known.explored[other] !== 1) return
    if (distance > 0) worth += SITE_NEAR[map.terrain[other]] ?? 0
    if ((map.specials[other] & SPECIAL_RESOURCE) !== 0 && SPECIALS[map.terrain[other]]) worth += SITE_SPECIAL
    if (map.rivers[other] !== 0) worth += SITE_RIVER
  })
  kept[hex] = worth
  return worth
}

/** Is a hex at least `gap` hexes from every city the nation knows of? (`hasRoom`, by what it knows.) */
export function roomKnown(ground: Ground, known: Known, hex: number, gap: number): boolean {
  if (!(gap > 1)) return true
  for (const city of ground.development.cities) {
    if ((known.all || known.explored[city.hex] === 1) && gridDistance(ground.map, hex, city.hex) < gap) return false
  }
  return true
}

const SEAS = new WeakMap<Uint8Array, { readonly ports: readonly number[]; readonly sea: Uint8Array }>()

/**
 * The water the nation knows a way over from its ports: 1 on every hex of
 * water it has explored that a ship could reach from a port of its own
 * without leaving explored water. `ports` are its ports on open sea.
 */
export function knownSea(ground: Ground, known: Known, ports: readonly number[]): Uint8Array {
  const kept = SEAS.get(known.explored)
  if (kept && kept.ports.length === ports.length && kept.ports.every((port, at) => port === ports[at])) return kept.sea
  const sea = new Uint8Array(known.explored.length)
  const queue: number[] = []
  const take = (hex: number): void => {
    if (hex < 0 || sea[hex] === 1 || known.explored[hex] !== 1 || !isWater(ground, hex)) return
    sea[hex] = 1
    queue.push(hex)
  }
  for (const port of ports) for (let d = 0; d < 6; d++) take(ground.neighbors[port * 6 + d])
  for (let at = 0; at < queue.length; at++) for (let d = 0; d < 6; d++) take(ground.neighbors[queue[at] * 6 + d])
  SEAS.set(known.explored, { ports: ports.slice(), sea })
  return sea
}

/** Does the nation know a way by sea from its ports to water within `reach` hexes of a hex? */
export function knowsShore(ground: Ground, known: Known, ports: readonly number[], hex: number, reach: number): boolean {
  if (known.all) return true
  const sea = knownSea(ground, known, ports)
  let found = false
  forEachWithin(ground.neighbors, hex, reach, (near) => {
    if (sea[near] === 1) found = true
  })
  return found
}

/** Has a hex the nation has explored a neighbor it has not? The edge of what it knows. */
export function onEdge(ground: Ground, known: Known, hex: number): boolean {
  if (known.all || known.explored[hex] !== 1) return false
  for (let d = 0; d < 6; d++) {
    const beside = ground.neighbors[hex * 6 + d]
    if (beside >= 0 && known.explored[beside] !== 1) return true
  }
  return false
}

/**
 * The hex on the edge of what the nation knows that a unit can get to
 * soonest, or -1: land for a unit on land, water for a ship. `cost` is what
 * it costs the unit to get everywhere from where it stands, by the land the
 * nation knows.
 */
export function nearestEdge(ground: Ground, known: Known, cost: Spread, water: boolean, from: number, fits?: (hex: number) => boolean): number {
  if (known.all) return -1
  let best = -1
  let least = Infinity
  const hexes = known.explored.length
  for (let hex = 0; hex < hexes; hex++) {
    if (hex === from || known.explored[hex] !== 1 || isWater(ground, hex) !== water || ground.development.cityAt[hex] >= 0 || !onEdge(ground, known, hex)) continue
    if (fits && !fits(hex)) continue
    const far = cost.at(hex)
    if (far < least) {
      least = far
      best = hex
    }
  }
  return best
}

const LANDS = new WeakMap<Uint8Array, Int32Array>()

/**
 * The lands as the nation knows them: for each hex a number, the same for
 * two hexes of land with a way between them over land it has explored, and
 * -1 for water and for land it has not seen. Two shores it has seen with
 * unexplored country between them are two lands to it, until it has seen
 * the way. A nation that knows everything has the landmasses of the map.
 */
export function landsKnown(ground: Ground, known: Known): Int32Array {
  if (known.all) return landsOf(ground).label
  let label = LANDS.get(known.explored)
  if (!label) {
    const hexes = known.explored.length
    label = new Int32Array(hexes).fill(-1)
    const queue: number[] = []
    for (let start = 0; start < hexes; start++) {
      if (label[start] >= 0 || known.explored[start] !== 1 || isWater(ground, start)) continue
      label[start] = start
      queue.length = 0
      queue.push(start)
      for (let at = 0; at < queue.length; at++) {
        for (let d = 0; d < 6; d++) {
          const next = ground.neighbors[queue[at] * 6 + d]
          if (next < 0 || label[next] >= 0 || known.explored[next] !== 1 || isWater(ground, next)) continue
          label[next] = start
          queue.push(next)
        }
      }
    }
    LANDS.set(known.explored, label)
  }
  return label
}

const EDGE_LANDS = new WeakMap<Uint8Array, Set<number>>()

/** The lands, as the nation knows them (`landsKnown`), that have land on the edge of what it knows: where there is something for a unit on foot to explore. */
export function landsWithEdge(ground: Ground, known: Known): Set<number> {
  let lands = EDGE_LANDS.get(known.explored)
  if (!lands) {
    lands = new Set()
    if (!known.all) {
      const label = landsKnown(ground, known)
      for (let hex = 0; hex < label.length; hex++) if (label[hex] >= 0 && !lands.has(label[hex]) && onEdge(ground, known, hex)) lands.add(label[hex])
    }
    EDGE_LANDS.set(known.explored, lands)
  }
  return lands
}

/** Is there water on the edge of what the nation knows that it knows a way to by sea from its ports? */
export function seaEdge(ground: Ground, known: Known, ports: readonly number[]): boolean {
  if (known.all || ports.length === 0) return false
  const sea = knownSea(ground, known, ports)
  for (let hex = 0; hex < sea.length; hex++) if (sea[hex] === 1 && onEdge(ground, known, hex)) return true
  return false
}

/**
 * A game that has just been started, with these tables for its nations
 * (null for a nation the three bots do not play): each nation they play
 * knows only what its units see, as in a game the app starts. For the
 * tools and the tests, which start a game and then seat the players.
 */
export function withBots(ground: Ground, game: GameState, tables: readonly (BotTable | null)[]): GameState {
  const hexes = ground.map.width * ground.map.height
  const explored = game.explored.map((had, nation) => {
    const table = tables[nation]
    if (!table || (table.military.seesAll ?? 0) >= 0.5) return had
    return explore(ground, new Uint8Array(hexes), game.units.filter((unit) => unit.owner === nation).map((unit) => unit.hex))
  })
  return { ...game, bots: tables, explored }
}
