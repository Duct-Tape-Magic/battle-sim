/**
 * Colonies over the sea (see table.ts for the three bots).
 *
 * - **The place.** The best land a city can stand on that the nation
 *   cannot walk to from any city of its own, but that its ships can land
 *   beside: good enough for its table (`siteWorth`), with nobody else's
 *   unit near, and no further from a port of its own on open sea than
 *   `colonyReach`. A better place is worth a longer way.
 * - **Who goes.** Settlers with no place to found a city on their own
 *   land, when a city over the sea is worth more to the city bot than the
 *   land they could still improve (`colonies` beside `settle` and
 *   `improve`). They walk to the port nearest the place and board a ship
 *   that lies off it; set down on the far shore they found the city as
 *   any Settlers do.
 * - **The ship.** While Settlers wait for one, the military bot keeps one
 *   ship that carries (fleet.ts), and sails it (military.ts): it lies off
 *   the port where they wait, and lands them on the shore nearest the
 *   place.
 */

import { ferryFor, onReach, seaPorts, seaReach } from '../ai/navy.ts'
import type { SeaReach } from '../ai/navy.ts'
import type { GameState, Ground } from '../game/game.ts'
import { siteWorth } from '../game/start.ts'
import { gridDistance } from '../hex/grid.ts'
import { forEachWithin } from '../hex/regions.ts'
import { canFound, hasRoom } from '../map/development.ts'
import { knownOf, knownWorth, knowsShore, landsKnown, othersSeen, roomKnown } from './knows.ts'
import { cityGapOf } from './table.ts'
import type { BotTable } from './table.ts'

/** A place for a city counts only if a ship can land within this many hexes of it, on its own land. */
export const SHORE_REACH = 3
/** Nobody else's unit stands this near a place it would send Settlers to. */
const CLEAR_REACH = 2
/** What a hex of the way over the sea takes off a place's worth. */
const FAR_WEIGHT = 1 / 6

/** The place last found for each nation, and what it was found from. */
const KEPT: ({ cities: GameState['cities']; units: GameState['units']; science: GameState['science'][number]; table: BotTable; ground: Ground; site: number; explored: Uint8Array } | undefined)[] = []

/** Is there a shore within reach of a hex, on the same land, that the nation's ships can lie beside? */
function shoreNear(ground: Ground, reach: SeaReach, land: Int32Array, hex: number): boolean {
  let found = false
  forEachWithin(ground.neighbors, hex, SHORE_REACH, (near) => {
    if (!found && land[near] === land[hex] && onReach(ground, reach, near)) found = true
  })
  return found
}

/** The places a city could be founded now that are worth at least so much: what each is worth (no number elsewhere), and the hexes, lowest first. */
export interface Sites {
  readonly worth: Float64Array
  readonly hexes: Int32Array
}

/**
 * Every place a city could be founded on that is worth at least `least` as
 * a site. It comes of the land and of where the cities stand, so it is
 * worked out once for those as they are. Nobody may change it.
 */
export function sitesFor(ground: Ground, least: number, gap: number): Sites {
  const { map, development, neighbors } = ground
  if (!sitesKept || sitesKept.cities !== development.cities || sitesKept.cityAt !== development.cityAt || sitesKept.map !== map || sitesKept.neighbors !== neighbors) {
    sitesKept = { cities: development.cities, cityAt: development.cityAt, map, neighbors, of: new Map() }
  }
  // One list for each pair of numbers asked about: few tables play a game.
  const key = least * 64 + gap
  let sites = sitesKept.of.get(key)
  if (!sites) {
    const n = map.width * map.height
    const worth = new Float64Array(n).fill(NaN)
    const hexes: number[] = []
    for (let hex = 0; hex < n; hex++) {
      if (!canFound(map, development, hex) || !hasRoom(map, development, hex, gap)) continue
      const one = siteWorth(ground, hex)
      if (one < least) continue
      worth[hex] = one
      hexes.push(hex)
    }
    sites = { worth, hexes: Int32Array.from(hexes) }
    sitesKept.of.set(key, sites)
  }
  return sites
}
let sitesKept: { readonly cities: Ground['development']['cities']; readonly cityAt: Int16Array; readonly map: Ground['map']; readonly neighbors: Int32Array; readonly of: Map<number, Sites> } | null = null

/** The place over the sea a nation would found a city on, or -1. */
export function colonySite(ground: Ground, game: GameState, nation: number, table: BotTable): number {
  const numbers = table.cities
  if (numbers.colonies <= 0) return -1
  const known = knownOf(ground, game, nation)
  const kept = KEPT[nation]
  if (kept && kept.cities === game.cities && kept.units === game.units && kept.science === game.science[nation] && kept.table === table && kept.ground === ground && kept.explored === known.explored) return kept.site
  let site = -1
  const ports = seaPorts(ground, game, nation)
  const reach = ports.length > 0 && ferryFor(game, nation) ? seaReach(ground, game, nation) : null
  if (reach) {
    const land = landsKnown(ground, knownOf(ground, game, nation))
    const home = new Set((game.cities[nation] ?? []).map((city) => land[city]))
    // The units of others that it sees: a place with one near is left alone.
    const others = [...othersSeen(ground, game, nation)]
    let most = -Infinity
    const gap = cityGapOf(table)
    // Only the places a city could stand on that are worth enough are looked at: the same as looking at every hex. A nation that has
    // not seen everything counts each by the land it has seen, keeps its distance from the cities it knows of, and must know a way
    // there by sea (knows.ts).
    const sites = sitesFor(ground, numbers.siteWorth, known.all ? gap : 1)
    for (const hex of sites.hexes) {
      if (land[hex] < 0 || home.has(land[hex])) continue
      const worth = known.all ? sites.worth[hex] : knownWorth(ground, known, hex)
      if (!known.all && (!(worth >= numbers.siteWorth) || !roomKnown(ground, known, hex, gap))) continue
      let far = Infinity
      for (const port of ports) far = Math.min(far, gridDistance(ground.map, port, hex))
      if (far > numbers.colonyReach) continue
      const score = worth - far * FAR_WEIGHT
      if (score <= most) continue
      if (others.some((other) => gridDistance(ground.map, other, hex) <= CLEAR_REACH) || !shoreNear(ground, reach, land, hex)) continue
      if (!knowsShore(ground, known, ports, hex, SHORE_REACH + 1)) continue
      most = score
      site = hex
    }
  }
  KEPT[nation] = { cities: game.cities, units: game.units, science: game.science[nation], table, ground, site, explored: known.explored }
  return site
}

/** The port of the nation on open sea that Settlers standing on a hex would sail from for a place: the nearest the place they can walk to, or -1. */
export function colonyPort(ground: Ground, game: GameState, nation: number, from: number, site: number): number {
  const land = landsKnown(ground, knownOf(ground, game, nation))
  let best = -1
  for (const port of seaPorts(ground, game, nation)) {
    if (land[port] !== land[from]) continue
    if (best < 0 || gridDistance(ground.map, port, site) < gridDistance(ground.map, best, site)) best = port
  }
  return best
}
